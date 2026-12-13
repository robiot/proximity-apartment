import assert from 'node:assert/strict'
import test from 'node:test'
import { VoiceChat } from '../src/voice.js'
import { voiceRange } from '../src/world.js'

test('an inaudible listener stops receiving microphone samples even with a warm connection', () => {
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
  assert.equal(sender.track, voice.track)
  assert.equal(peer.volume, 1)
  other.x = me.x + voiceRange
  voice.spatialize(me, others, 0)
  assert.equal(peer.volume, 0)
  assert.equal(sender.track, null)
  other.x = 2
  voice.spatialize(me, others, 0)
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
