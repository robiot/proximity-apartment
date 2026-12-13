import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../worker/room.js'
import {
  packPose,
  unpackPose,
  profile,
  emotes,
  emoteDelay,
  flightTime,
  throwDelay,
} from '../src/protocol.js'
import { spawns } from '../src/world.js'
import { defaults, encodeLook, shirtIndex } from '../src/human/settings.js'

class Member {
  readyState = 1
  messages = []
  serializeAttachment(value) {
    this.attachment = structuredClone(value)
  }
  deserializeAttachment() {
    return structuredClone(this.attachment)
  }
  send(data) {
    this.messages.push(typeof data === 'string' ? JSON.parse(data) : unpackPose(data))
  }
  close(code) {
    this.code = code
    this.readyState = 3
  }
  emit(room, payload) {
    room.message(this, JSON.stringify(payload))
  }
  constructor(room, name, resume, human) {
    this.emit(room, { type: 'join', name, color: 0, resume, human })
    this.welcome = this.messages.shift()
    this.player = this.welcome?.player
  }
}

test('robots and customized humans see the same outfits across a room wake', () => {
  const room = new Room()
  const a = new Member(room, 'Robot')
  const human = encodeLook({ ...defaults, hairStyle: 2, height: 155, shirtTone: 6 })
  const b = new Member(room, 'Human', undefined, human)
  assert.equal('human' in b.welcome.others[0], false)
  assert.deepEqual(b.player.human, human)
  assert.deepEqual(a.messages.pop().player.human, human)
  human[shirtIndex] = 4
  const change = { type: 'profile', name: 'New name', color: 0, human }
  b.emit(room, change)
  assert.deepEqual(a.messages.pop(), { ...change, id: b.player.id })
  b.emit(room, change)
  b.emit(room, { ...change, human: encodeLook({ ...defaults, height: 200 }) })
  b.emit(room, { ...change, human: null })
  a.emit(room, change)
  assert.equal(a.messages.length + b.messages.length, 0)
  const restored = new Room([a, b])
  const c = new Member(restored, 'Late arrival')
  assert.deepEqual(c.welcome.others.find((p) => p.id === b.player.id).human, human)
  assert.equal(new Member(restored, 'Invalid', undefined, human.slice(1)).code, 4000)
  assert.equal(restored.members.size, 3)
})

test('20 humans can all enable voice and retain their calls through hibernation', () => {
  const room = new Room()
  const human = encodeLook(defaults)
  const members = Array.from({ length: 20 }, (_, i) => new Member(room, 'Player ' + i, undefined, human))
  for (const member of members) member.emit(room, { type: 'mic', on: true })
  const restored = new Room(members)
  assert.equal(restored.members.size, 20)
  for (const socket of members) {
    const member = restored.members.get(socket)
    assert.deepEqual(member.player.human, human)
    assert.ok(member.player.mic)
    assert.equal(Object.keys(member.calls).length, 19)
    assert.deepEqual(member.calls, socket.attachment.calls)
    assert.ok(Buffer.byteLength(JSON.stringify(socket.attachment)) < 2048)
  }
})

test('simultaneous voice setup for 19 peers leaves the gameplay message budget intact', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 100000 })
  const room = new Room()
  const speaker = new Member(room, 'Speaker')
  const listeners = Array.from({ length: 19 }, (_, i) => new Member(room, 'Listener ' + i))
  speaker.emit(room, { type: 'mic', on: true })
  for (const listener of listeners) {
    const to = listener.player.id
    const call = speaker.attachment.calls[to]
    for (let i = 0; i < 10; i++) {
      speaker.emit(room, { type: 'signal', to, call, data: { candidate: i } })
    }
    assert.equal(listener.messages.filter((msg) => msg.type === 'signal').length, 10)
  }
  room.message(speaker, packPose({ ...speaker.player, x: 1.48 }))
  assert.equal(listeners[0].messages.at(-1).x, 1.48)
  assert.equal(speaker.readyState, 1)
  t.mock.timers.tick(1000)
  const to = listeners[0].player.id
  for (let i = 0; i < 100; i++) speaker.emit(room, { type: 'signal', to, call: 'stale' })
  assert.equal(speaker.readyState, 1)
  speaker.emit(room, { type: 'signal', to, call: 'stale' })
  assert.equal(speaker.code, 4002)
})

test('names are plain, bounded text and the selected color is valid', () => {
  assert.equal(profile(' \u200B ', 0), null)
  assert.equal(profile({}, 1), null)
  assert.equal(profile('a'.repeat(21), 0), null)
  assert.equal(profile('Elliot', 7), null)
  assert.deepEqual(profile('  Zoë    Lind  ', 4), { name: 'Zoë Lind', color: 4 })
})

test('new arrivals see the latest pose and profile, including after hibernation', () => {
  const room = new Room()
  const a = new Member(room, 'Anna')
  const b = new Member(room, 'Bo')
  assert.equal(a.welcome.others.length, 0)
  assert.equal(b.welcome.others[0].name, 'Anna')
  assert.notEqual(a.player.id, b.player.id)
  assert.notEqual(a.player.x, b.player.x)
  assert.deepEqual(a.messages.pop(), { type: 'arrive', player: b.player })
  a.emit(room, { type: 'profile', name: 'Alex', color: 2 })
  assert.deepEqual(b.messages.pop(), { type: 'profile', id: a.player.id, name: 'Alex', color: 2 })
  const pose = { ...a.player, z: a.player.z - 0.18, yaw: -3.12 }
  room.message(a, packPose(pose, b.player.id))
  assert.deepEqual(b.messages.pop(), unpackPose(packPose(pose, a.player.id)))
  assert.equal(a.messages.length, 0)
  const restored = new Room([a, b])
  const c = new Member(restored, 'Cleo')
  assert.equal(c.welcome.others[0].name, 'Alex')
  assert.equal(c.welcome.others[0].z, pose.z)
  restored.leave(b)
  assert.deepEqual(c.messages.pop(), { type: 'depart', id: b.player.id })
  assert.equal(restored.members.size, 2)
})

test('movement stays in bounds, small, delta-only, and player IDs come from the socket', () => {
  const room = new Room()
  const a = new Member(room, 'Anna')
  const b = new Member(room, 'Bo')
  const packet = packPose({ ...a.player, x: 1.48 }, b.player.id)
  assert.equal(packet.byteLength, 8)
  room.message(a, packet)
  room.message(a, packet)
  assert.equal(b.messages.length, 1)
  assert.equal(b.messages[0].id, a.player.id)
  for (const x of [2.75, 14, 90]) {
    room.message(a, packPose({ ...a.player, x }))
    assert.equal(a.messages.pop().type, 'correct')
  }
  assert.equal(b.messages.length, 1)
  assert.equal(unpackPose(new ArrayBuffer(4)), null)
})

test('a short move into furniture is corrected at normal walking speed', () => {
  const room = new Room()
  const start = { x: 1.42, z: 0.75, yaw: 0 }
  const a = new Member(room, 'Anna', start)
  room.message(a, packPose({ ...start, x: 1.22 }))
  assert.deepEqual(a.messages.pop(), { type: 'correct', x: start.x, z: start.z })
})

test('the first close after hibernation clears calls and announces departure once', () => {
  const room = new Room()
  const a = new Member(room, 'Anna')
  const b = new Member(room, 'Bo')
  a.emit(room, { type: 'mic', on: true })
  assert.ok(b.attachment.calls[a.player.id])
  a.close(1000)
  const restored = new Room([b])
  restored.leave(a)
  restored.leave(a)
  assert.deepEqual(b.attachment.calls, {})
  assert.deepEqual(
    b.messages.filter((m) => m.type === 'depart'),
    [{ type: 'depart', id: a.player.id }],
  )
})

test('only nearby voice pairs exchange WebRTC signaling and muting tears down a pair', () => {
  let room = new Room()
  const a = new Member(room, 'A')
  const b = new Member(room, 'B')
  const c = new Member(room, 'C', { x: 8.925, z: 11.725, yaw: 0 })
  a.emit(room, { type: 'mic', on: true })
  const first = a.messages.at(-1)
  const second = b.messages.at(-1)
  assert.equal(first.type, 'call')
  assert.equal(first.call, second.call)
  assert.notEqual(first.offer, second.offer)
  assert.equal(c.messages.at(-1).type, 'mic')
  room = new Room([a, b, c])
  const data = { candidate: { candidate: 'candidate' } }
  const signal = { type: 'signal', to: b.player.id, call: first.call, data }
  c.emit(room, signal)
  a.emit(room, { ...signal, to: c.player.id })
  assert.equal(b.messages.at(-1).type, 'call')
  assert.equal(c.messages.at(-1).type, 'mic')
  a.emit(room, signal)
  assert.deepEqual(b.messages.pop(), { type: 'signal', id: a.player.id, call: first.call, data })
  b.emit(room, { type: 'mic', on: true })
  a.emit(room, { type: 'mic', on: false })
  assert.equal(b.messages.at(-1).type, 'mic')
  b.emit(room, { type: 'mic', on: false })
  assert.deepEqual(a.messages.at(-1), { type: 'end', id: b.player.id })
  a.emit(room, signal)
  assert.equal(b.messages.at(-1).type, 'end')
})

test('voice connections stay warm near the cutoff and get a fresh ID on return', () => {
  const room = new Room()
  const a = new Member(room, 'A')
  const b = new Member(room, 'B')
  a.emit(room, { type: 'mic', on: true })
  const call = a.messages.at(-1).call
  const member = room.members.get(b)
  const distance = (d) => {
    member.player.x = a.player.x + d
    member.player.z = a.player.z
    room.updateCalls(member)
    return member.calls[a.player.id]
  }
  assert.equal(distance(9.5), call)
  assert.equal(distance(10.1), undefined)
  assert.equal(distance(9.5), undefined)
  const next = distance(8.8)
  assert.ok(next && next !== call)
  a.emit(room, { type: 'signal', call, to: b.player.id, data: { restart: true } })
  assert.equal(b.messages.at(-1).type, 'call')
})

test('20 distinct spawns fill the apartment and player 21 must wait for a vacancy', () => {
  const room = new Room()
  const bad = new Member(room, ' ')
  assert.equal(bad.code, 4000)
  const players = spawns.map((_, i) => new Member(room, 'Player ' + i))
  assert.equal(room.members.size, 20)
  for (const [i, { player }] of players.entries()) {
    assert.equal(player.x, spawns[i].x)
    assert.equal(player.z, spawns[i].z)
  }
  assert.equal(new Member(room, 'Extra').code, 4001)
  room.leave(players[0])
  assert.equal(new Member(room, 'Next').welcome.others.length, spawns.length - 1)
})

test('either side can repair a stalled voice call after hibernation, once per call ID', () => {
  let room = new Room()
  const a = new Member(room, 'A')
  const b = new Member(room, 'B')
  const c = new Member(room, 'Other room', { x: 8.925, z: 11.725, yaw: 0 })
  a.emit(room, { type: 'mic', on: true })
  const old = a.messages.at(-1).call
  room = new Room([a, b, c])
  const retry = { type: 'retry', call: old, to: a.player.id }
  c.emit(room, retry)
  assert.equal(a.messages.at(-1).call, old)
  b.emit(room, retry)
  const next = a.messages.at(-1)
  assert.equal(next.type, 'call')
  assert.notEqual(next.call, old)
  assert.equal(b.messages.at(-1).call, next.call)
  assert.notEqual(b.messages.at(-1).offer, next.offer)
  assert.equal(a.attachment.calls[b.player.id], next.call)
  assert.equal(b.attachment.calls[a.player.id], next.call)
  assert.equal(room.members.get(b).player.mic, false)
  assert.equal(room.members.get(a).player.mic, true)
  const count = b.messages.length
  a.emit(room, { ...retry, to: b.player.id })
  a.emit(room, { ...retry, type: 'signal', to: b.player.id, data: { restart: true } })
  assert.equal(b.messages.length, count)
  a.emit(room, { type: 'mic', on: false })
  b.emit(room, { ...retry, call: next.call })
  assert.equal(b.messages.at(-1).type, 'end')
  assert.deepEqual(b.attachment.calls, {})
})

test('emotes are rate limited, attributed by the room and exclude internal poses', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 100000 })
  const room = new Room()
  const a = new Member(room, 'A')
  const b = new Member(room, 'B')
  for (const name of ['throw', 'fall', '__proto__', null, {}, 'spin']) {
    a.emit(room, { type: 'emote', name })
  }
  assert.equal(b.messages.length, 0)
  for (const name of emotes) {
    a.emit(room, { type: 'emote', name, id: b.player.id })
    a.emit(room, { type: 'wave' })
    const result = b.messages.shift()
    assert.equal(result.id, a.player.id)
    assert.equal(result.type === 'wave' ? 'wave' : result.name, name)
    assert.equal(b.messages.length, 0)
    t.mock.timers.tick(emoteDelay)
  }
})

const terrace = { x: 9, z: -4.6, yaw: 0 }
const near = { x: 9.8, z: -5.1, yaw: 2 }
const doorway = { x: 9.15, z: -3.6, yaw: 0 }

test('a throw requires two distinct players within reach, both on the balcony', () => {
  for (const [from, to] of [
    [spawns[0], spawns[1]],
    [terrace, doorway],
    [doorway, terrace],
    [terrace, { x: 5.8, z: -5.9, yaw: 0 }],
  ]) {
    const room = new Room()
    const a = new Member(room, 'A', from)
    const b = new Member(room, 'B', to)
    for (const id of [a.player.id, b.player.id, 0, 'other', null]) {
      a.emit(room, { type: 'throw', to: id, x: terrace.x, z: terrace.z })
    }
    assert.ok(!room.members.get(b).flight)
    assert.equal(b.messages.length, 0)
  }
})

test('a balcony throw freezes movement, then respawns everyone’s copy and updates voice', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const room = new Room()
  const a = new Member(room, 'A', terrace)
  const b = new Member(room, 'B', near, encodeLook(defaults))
  const c = new Member(room, 'C', spawns[0])
  b.emit(room, { type: 'mic', on: true })
  assert.ok(b.attachment.calls[a.player.id])
  assert.ok(!b.attachment.calls[c.player.id])
  a.emit(room, { type: 'throw', to: b.player.id })
  const event = a.messages.at(-1)
  assert.deepEqual(event, { type: 'thrown', ...near, elapsed: 0, id: b.player.id, by: a.player.id })
  for (const player of [b, c]) assert.deepEqual(player.messages.at(-1), event)
  b.emit(room, { type: 'throw', to: a.player.id })
  b.emit(room, { type: 'wave' })
  room.message(b, packPose({ ...near, x: 9.7 }))
  assert.deepEqual(a.messages.at(-1), event)
  assert.equal(b.attachment.player.x, near.x)
  t.mock.timers.tick(800)
  const d = new Member(room, 'D', { ...terrace, x: 9.4 })
  assert.deepEqual(
    d.messages.find((m) => m.type === 'thrown'),
    { ...event, elapsed: 800 },
  )
  a.emit(room, { type: 'throw', to: d.player.id })
  assert.ok(!d.attachment.flight)
  t.mock.timers.tick(flightTime - 801)
  assert.ok(b.attachment.flight)
  t.mock.timers.tick(1)
  const spawn = spawns[1]
  for (const player of [a, b, c, d]) {
    assert.deepEqual(
      player.messages.find((m) => m.type === 'respawn'),
      { type: 'respawn', id: b.player.id, ...spawn },
    )
  }
  assert.deepEqual(b.attachment.player, { ...b.player, ...spawn, mic: true })
  assert.ok(!b.attachment.flight)
  assert.ok(b.attachment.calls[c.player.id])
  assert.ok(!b.attachment.calls[a.player.id])
  room.message(b, packPose({ ...spawn, x: spawn.x + 0.05 }))
  assert.equal(b.attachment.player.x, 0.57)
  t.mock.timers.tick(throwDelay - flightTime)
  a.emit(room, { type: 'throw', to: d.player.id })
  assert.ok(d.attachment.flight)
  room.leave(d)
  t.mock.timers.tick(flightTime)
  assert.equal(a.messages.filter((m) => m.type === 'respawn').length, 1)
})

test('a restored room finishes an airborne player’s remaining time once', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 })
  const room = new Room()
  const a = new Member(room, 'A', terrace)
  const b = new Member(room, 'B', near)
  const c = new Member(room, 'C', { ...terrace, x: 9.4 })
  a.emit(room, { type: 'throw', to: b.player.id })
  t.mock.timers.tick(900)
  clearTimeout(room.members.get(b).landing)
  const restored = new Room([a, b, c])
  a.emit(restored, { type: 'throw', to: c.player.id })
  assert.ok(!c.attachment.flight)
  t.mock.timers.tick(flightTime - 900)
  assert.equal(b.attachment.player.z, spawns[0].z)
  assert.equal(b.messages.filter((m) => m.type === 'respawn').length, 1)
})
