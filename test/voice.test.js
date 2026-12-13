import assert from 'node:assert/strict'
import test from 'node:test'
import { VoiceChat } from '../src/voice.js'
import { Microphone } from '../src/microphone.js'
import { voiceRange } from '../src/world.js'

test('an inaudible listener stops receiving microphone samples even with a warm connection', async () => {
  const voice = new VoiceChat(() => {}, {})
  const sender = {
    track: null,
    async replaceTrack(track) {
      this.track = track
    },
  }
  const peer = { inRange: false, pc: { getSenders: () => [sender] } }
  const me = { x: 1, z: 2 }
  const other = { x: 2, z: 2 }
  const others = new Map([[2, other]])
  voice.context = {}
  voice.track = { kind: 'audio' }
  voice.peers.set(2, peer)
  voice.spatialize(me, others, 0)
  await peer.sending
  assert.equal(sender.track, voice.track)
  assert.equal(peer.volume, 1)
  other.x = me.x + voiceRange
  voice.spatialize(me, others, 0)
  await peer.sending
  assert.equal(peer.volume, 0)
  assert.equal(sender.track, null)
  other.x = 2
  voice.spatialize(me, others, 0)
  await peer.sending
  assert.equal(sender.track, voice.track)
})

test('a personal mute survives a dropped connection and clears when leaving', () => {
  const noop = () => {}
  const voice = new VoiceChat(noop, { mic: noop, speaking: noop, refresh: noop })
  voice.mute(7, true)
  voice.reset()
  assert.ok(voice.muted.has(7))
  voice.context = { close: noop }
  const peer = { inRange: true }
  voice.peers.set(7, peer)
  const others = new Map([[7, { x: 2, z: 2 }]])
  voice.spatialize({ x: 1, z: 2 }, others, 0)
  assert.equal(peer.volume, 0)
  voice.close()
  assert.equal(voice.muted.size, 0)
  assert.equal(voice.peers.size, 0)
})

function fakeMic() {
  const requests = []
  const media = {
    getUserMedia: (constraints) => {
      const track = {
        kind: 'audio',
        enabled: true,
        readyState: 'live',
        stop() {
          this.readyState = 'ended'
        },
      }
      const { promise, resolve, reject } = Promise.withResolvers()
      requests.push({
        constraints,
        track,
        open: () => resolve({ getAudioTracks: () => [track] }),
        reject,
      })
      return promise
    },
  }
  const mic = new Microphone(() => {}, media)
  return { mic, media, requests }
}

test('switching inputs preserves audio until the new device opens, including failed switches', async () => {
  const { mic, requests } = fakeMic()
  const first = mic.start('a')
  requests[0].open()
  await first
  const old = mic.track
  const bad = mic.select('bad')
  assert.equal(mic.track, old)
  requests[1].reject(new DOMException('Missing', 'OverconstrainedError'))
  await bad
  assert.equal(mic.track, old)
  assert.equal(mic.device, 'a')
  assert.ok(old.enabled)
  const change = mic.select('b')
  const next = requests[2]
  assert.deepEqual(next.constraints.audio.deviceId, { exact: 'b' })
  assert.equal(old.readyState, 'live')
  next.open()
  await change
  assert.equal(mic.track, next.track)
  assert.equal(old.readyState, 'ended')
  assert.equal(old.enabled, false)
  mic.stop()
})

test('late permission and device responses cannot undo a newer choice or manual mute', async () => {
  const { mic, requests } = fakeMic()
  const first = mic.start()
  const second = mic.select('second')
  requests[1].open()
  await second
  requests[0].open()
  await first
  assert.equal(mic.device, 'second')
  assert.equal(requests[0].track.readyState, 'ended')
  const last = mic.select('third')
  mic.stop()
  requests[2].open()
  await last
  assert.equal(mic.track, null)
  assert.equal(mic.wanted, false)
  assert.ok(requests.every((r) => r.track.readyState === 'ended'))
})

test('a disconnected mic retries the chosen input, and explicit mute cancels recovery', async () => {
  const { mic, requests } = fakeMic()
  const start = mic.start('usb')
  requests[0].open()
  await start
  const old = mic.track
  old.onended()
  assert.ok(mic.wanted)
  assert.equal(mic.track, null)
  const recovery = mic.retryNow()
  assert.deepEqual(requests[1].constraints.audio.deviceId, { exact: 'usb' })
  requests[1].open()
  await recovery
  assert.equal(mic.track, requests[1].track)
  mic.track.onended()
  mic.stop()
  mic.retryNow()
  assert.equal(requests.length, 2)
})

test('permission denial does not trigger another microphone prompt', async () => {
  const { mic, requests } = fakeMic()
  const start = mic.start()
  requests[0].reject(new DOMException('Blocked', 'NotAllowedError'))
  await start
  assert.equal(mic.wanted, false)
  assert.match(mic.problem, /Allow/)
  mic.retryNow()
  assert.equal(requests.length, 1)
})

test('sender handles a fast out-and-back movement while replaceTrack is pending', async () => {
  const voice = new VoiceChat(() => {}, {})
  const track = { kind: 'audio' }
  const pending = []
  const sender = {
    track,
    replaceTrack(next) {
      const { promise, resolve } = Promise.withResolvers()
      pending.push(() => {
        this.track = next
        resolve()
      })
      return promise
    },
  }
  const peer = { inRange: false, pc: { getSenders: () => [sender] } }
  voice.track = track
  const reattach = voice.updateSender(peer)
  peer.inRange = true
  voice.updateSender(peer)
  pending.shift()()
  await Promise.resolve()
  pending.shift()()
  await reattach
  assert.equal(sender.track, track)
  peer.inRange = false
  const detach = voice.updateSender(peer)
  peer.inRange = true
  voice.updateSender(peer)
  peer.inRange = false
  voice.updateSender(peer)
  pending.shift()()
  await detach
  assert.equal(sender.track, null)
  assert.equal(pending.length, 0)
})

test('a private test never advertises a mic or attaches it to a nearby peer', async () => {
  const messages = []
  const noop = () => {}
  const voice = new VoiceChat((m) => messages.push(m), { mic: noop, speaking: noop })
  voice.context = { state: 'running', close: noop }
  const sender = {
    track: null,
    async replaceTrack(t) {
      this.track = t
    },
  }
  const peer = { inRange: true, pc: { getSenders: () => [sender], close: noop } }
  voice.peers.set(1, peer)
  const { media, requests } = fakeMic()
  voice.input.media = media
  try {
    const start = voice.microphone(true, true)
    requests[0].open()
    await start
    assert.ok(voice.input.track)
    assert.equal(voice.track, null)
    assert.equal(sender.track, null)
    assert.deepEqual(messages, [])
    voice.microphone(false)
    const live = voice.microphone(true)
    requests[1].open()
    await live
    await peer.sending
    assert.equal(sender.track, voice.input.track)
    assert.deepEqual(messages, [{ type: 'mic', on: true }])
    voice.microphone(false)
    await peer.sending
    assert.equal(sender.track, null)
    assert.equal(requests[1].track.readyState, 'ended')
    assert.deepEqual(messages.at(-1), { type: 'mic', on: false })
  } finally {
    voice.close()
  }
})

test('transient disconnects get a grace period and ended calls cancel all recovery', async () => {
  const messages = []
  const noop = () => {}
  const voice = new VoiceChat((m) => messages.push(m), { speaking: noop, notify: noop })
  const pc = { connectionState: 'disconnected', close: noop }
  const peer = { pc, id: 9, call: 'first', attempts: 0 }
  voice.peers.set(9, peer)
  try {
    voice.checkConnection(peer)
    assert.ok(peer.timer)
    pc.connectionState = 'connected'
    voice.checkConnection(peer)
    assert.equal(peer.timer, null)
    peer.receiving = { muted: true }
    voice.watchReceiver(peer)
    assert.ok(!peer.stalled)
    peer.expectAudio = true
    voice.watchReceiver(peer)
    assert.ok(peer.stalled)
    peer.receiving.muted = false
    voice.watchReceiver(peer)
    assert.equal(peer.stalled, null)
    voice.retryCall(peer, 0, true)
    await new Promise((resolve) => setTimeout(resolve, 10))
    assert.deepEqual(messages, [{ type: 'retry', to: 9, call: 'first' }])
    voice.end(9)
    voice.retryCall(peer, 0, true)
    assert.equal(voice.peers.size, 0)
    assert.equal(messages.length, 1)
  } finally {
    voice.reset()
  }
})

test('mouth levels follow live speech only and reset on mute, private test or leaving range', () => {
  const events = []
  const voice = new VoiceChat(() => {}, { speaking: (...event) => events.push(event) })
  voice.localMeter = { active: true, sample: () => 0.42 }
  voice.track = { muted: false }
  const peer = { volume: 0.6, expectAudio: true, meter: { active: true, sample: () => 0.57 } }
  voice.peers.set(9, peer)
  voice.sampleLevels()
  assert.deepEqual(events.splice(0), [
    [0, true, 0.42],
    [9, true, 0.57],
  ])
  voice.track.muted = true
  peer.volume = 0
  voice.sampleLevels()
  assert.deepEqual(events.splice(0), [
    [0, false, 0],
    [9, false, 0],
  ])
  voice.testing = true
  voice.track = null
  voice.sampleLevels()
  assert.deepEqual(events.splice(0), [[0, false, 0]])
})
