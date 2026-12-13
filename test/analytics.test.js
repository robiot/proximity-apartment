import test from 'node:test'
import assert from 'node:assert/strict'
import { analytics } from '../worker/analytics.js'
import { Room } from '../worker/room.js'
import { ApartmentClient } from '../src/client.js'
import { spawns } from '../src/world.js'
import { defaults, encodeLook } from '../src/human/settings.js'

function setup(t) {
  const requests = []
  const pending = []
  const ctx = { waitUntil: (promise) => pending.push(promise) }
  const env = { POSTHOG_HOST: 'https://example.test', POSTHOG_PROJECT_TOKEN: 'test' }
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    const [event] = JSON.parse(options.body).batch
    requests.push({ event, url, headers: options.headers })
    return Response.json({ results: { [event.uuid]: { result: 'ok' } } })
  })
  return { requests, pending, mock, tracker: analytics(ctx, env) }
}

class Socket {
  readyState = 1
  serializeAttachment(value) {
    this.attachment = structuredClone(value)
  }
  deserializeAttachment() {
    return structuredClone(this.attachment)
  }
  send(wire) {
    const msg = JSON.parse(wire)
    if (msg.type === 'welcome') this.welcome = msg
  }
  close(code) {
    this.code = code
    this.readyState = 3
  }
}

function admit(room, visitId, name = 'Guest') {
  const socket = new Socket()
  room.message(socket, JSON.stringify({ type: 'join', name, color: 0, visitId }))
  return socket
}

test('a reconnect records one join and only connected seconds with the validated display name', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-01T23:59:50Z') })
  const { tracker, requests, pending } = setup(t)
  const room = new Room([], tracker)
  const first = admit(room, 'not a visit ID', '  Zoë   L\u200B  ')
  const id = first.welcome.visitId
  assert.match(id, /^[a-f0-9-]{36}$/)
  assert.equal(first.welcome.player.visitId, undefined)
  t.mock.timers.tick(15000)
  const waking = new Room([], tracker)
  waking.leave(first)
  waking.leave(first)
  t.mock.timers.tick(45000)
  const next = admit(waking, id, 'Zoë L')
  waking.message(next, JSON.stringify({ type: 'profile', name: '  Ivy  ', color: 0 }))
  waking.message(next, JSON.stringify({ type: 'profile', name: '   ', color: 0 }))
  const restored = new Room([next], tracker)
  t.mock.timers.tick(30000)
  restored.leave(next)
  await Promise.all(pending)
  const events = requests.map((r) => r.event)
  assert.deepEqual(
    events.map((e) => e.event),
    ['player_joined', 'player_playtime', 'player_playtime', 'player_playtime'],
  )
  assert.deepEqual(
    events.slice(1).map((e) => e.properties.playtime_seconds),
    [10, 5, 30],
  )
  assert.deepEqual(
    events.map((e) => e.properties.player_name),
    ['Zoë L', 'Zoë L', 'Zoë L', 'Ivy'],
  )
  assert.deepEqual(
    events.map((e) => e.timestamp.slice(8, 10)),
    ['01', '01', '02', '02'],
  )
  for (const { event, url, headers } of requests) {
    assert.equal(url, 'https://example.test/i/v1/analytics/events')
    assert.equal(headers.Authorization, 'Bearer test')
    assert.equal(event.distinct_id, id)
    assert.equal(event.options.process_person_profile, false)
    assert.equal(event.properties.$geoip_disable, true)
    const keys = ['$geoip_disable', 'player_name']
    if (event.event === 'player_playtime') keys.push('playtime_seconds')
    assert.deepEqual(Object.keys(event.properties).sort(), keys)
  }
})

test('rejections, restored sockets and disabled analytics never generate extra joins', async (t) => {
  const { tracker, requests, pending } = setup(t)
  assert.equal(analytics({}, {}), undefined)
  const room = new Room([], tracker)
  assert.equal(admit(room, undefined, '').code, 4000)
  const users = spawns.map(() => admit(room))
  assert.equal(admit(room).code, 4001)
  const restored = new Room(users, tracker)
  const human = encodeLook(defaults)
  for (const user of users) {
    restored.members.get(user).player.human = human
    restored.message(user, JSON.stringify({ type: 'mic', on: true }))
  }
  for (const user of users) {
    assert.ok(Buffer.byteLength(JSON.stringify(user.attachment)) < 2048)
    assert.ok(user.welcome.others.every((p) => !p.visitId))
  }
  await Promise.all(pending)
  assert.equal(requests.length, 20)
  assert.ok(requests.every((r) => r.event.properties.player_name === 'Guest'))
  assert.equal(new Set(requests.map((r) => r.event.distinct_id)).size, 20)
})

test('network failure retries the same event without blocking admission', async (t) => {
  const { tracker, pending, mock } = setup(t)
  mock.mock.mockImplementationOnce(async () => {
    throw new Error('Offline')
  })
  assert.ok(admit(new Room([], tracker)).welcome)
  await Promise.all(pending)
  const [first, second] = mock.mock.calls.map((c) => c.arguments[1])
  assert.equal(second.body, first.body)
  assert.equal(second.headers['PostHog-Request-Id'], first.headers['PostHog-Request-Id'])
  assert.equal(second.headers['PostHog-Attempt'], '2')
})

test('only automatic reconnects reuse the visit ID', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const original = {
    window: globalThis.window,
    document: globalThis.document,
    location: globalThis.location,
    WebSocket: globalThis.WebSocket,
  }
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.window = globalThis.document = new EventTarget()
  globalThis.location = new URL('https://example.test')
  const joins = []
  globalThis.WebSocket = class {
    send(wire) {
      joins.push(JSON.parse(wire))
    }
    close() {}
  }
  const client = new ApartmentClient({ message() {}, interrupted() {} })
  const profile = { name: 'Player', color: 0 }
  client.join(profile)
  client.socket.onopen()
  const visitId = crypto.randomUUID()
  client.socket.onmessage({ data: JSON.stringify({ type: 'welcome', player: spawns[0], visitId }) })
  client.socket.onclose({ code: 1006 })
  t.mock.timers.tick(1000)
  client.socket.onopen()
  client.disconnect()
  client.join(profile)
  client.socket.onopen()
  client.disconnect()
  assert.deepEqual(
    joins.map((msg) => msg.visitId),
    [undefined, visitId, undefined],
  )
})
