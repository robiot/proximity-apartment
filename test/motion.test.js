import assert from 'node:assert/strict'
import test from 'node:test'
import { Motion, Remote } from '../src/motion.js'
import { acoustics } from '../src/acoustics.js'
import { walkSpeed, spawns, canWalk, voiceRange } from '../src/world.js'
import { rooms, roomAt } from '../src/apartment/layout.js'
import { findPath } from '../src/path.js'
import { packPose, unpackPose } from '../src/protocol.js'

test('frame rate and diagonal input do not change walking speed', () => {
  for (const fps of [20, 60, 144]) {
    const origin = { x: 2, z: 5, yaw: 0 }
    const mover = new Motion({ ...origin })
    for (let i = 0; i < fps / 2; i++) mover.step(1 / fps, { ahead: 1, across: -1 })
    const { x, z } = mover.player
    assert.ok(Math.abs(Math.hypot(x - origin.x, z - origin.z) - walkSpeed / 2) < 0.00001)
  }
})

test('route following reaches every room with valid millimetre positions', () => {
  const mover = new Motion({ ...spawns[0] })
  for (const room of rooms) {
    mover.path = findPath(mover.player, room)
    for (let i = 0; mover.path.length && i < 900; i++) {
      mover.step(1 / 30, {})
      const { x, z } = unpackPose(packPose(mover.player))
      assert.ok(canWalk(x, z), room.name)
    }
    assert.equal(roomAt(mover.player.x, mover.player.z)?.name, room.name)
  }
})

test('remote pose takes the shortest turn and settles on the last sample', () => {
  const remote = new Remote({ x: 0, z: 0, yaw: 3.1 })
  remote.push({ x: 1, z: 0, yaw: -3.1 }, 100)
  remote.interpolate(151)
  assert.ok(remote.x > 0.45 && remote.x < 0.55 && Math.abs(remote.yaw) > 3.1)
  remote.interpolate(300)
  assert.equal(remote.x, 1)
  assert.equal(remote.samples.length, 0)
  assert.equal(remote.interpolate(400), 0)
})

test('voices fade, pan with the view, and sound muffled across walls', () => {
  const me = { x: 1, z: 2 }
  const near = { x: 2, z: 2 }
  assert.equal(acoustics(me, near, 0).gain, 1)
  assert.ok(acoustics(me, near, 0).pan > 0)
  assert.ok(acoustics(me, near, Math.PI).pan < 0)
  assert.equal(acoustics(me, { x: 1 + voiceRange, z: 2 }, 0).gain, 0)
  const wall = acoustics({ x: 3.8, z: 2.8 }, { x: 5.1, z: 2.8 }, 0)
  assert.ok(wall.gain < 0.4 && wall.cutoff < 2000)
  const door = acoustics({ x: 3.8, z: 0 }, { x: 5.1, z: 0 }, 0)
  assert.equal(door.gain, 1)
  assert.ok(door.cutoff > 12000)
})
