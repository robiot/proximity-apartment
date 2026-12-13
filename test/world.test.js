import test from 'node:test'
import assert from 'node:assert/strict'
import { rooms, roomAt, doors } from '../src/apartment/layout.js'
import { canWalk, spawns, clearLine } from '../src/world.js'
import { findPath } from '../src/path.js'
import { bakeFloor } from '../scripts/floor.js'
import floor from '../src/floor.json' with { type: 'json' }

test('collision map matches the version 1 architecture and furniture', () => {
  assert.deepEqual(bakeFloor(), floor, 'Regenerate the collision map with npm run bake:floor')
})

test('all spawn points and doorway centres are walkable', () => {
  for (const p of spawns) assert.ok(canWalk(p.x, p.z), JSON.stringify(p))
  for (const d of doors) {
    const [x, z] = d.alongZ ? [d.wall, d.p] : [d.p, d.wall]
    assert.ok(canWalk(x, z), d.a.name + ' → ' + d.b.name)
  }
  for (const [x, z] of [
    [-2.28, -1.55],
    [2.35, 0.7],
    [8.46, 0.97],
    [-2.1, 3.7],
    [2, -9],
    [NaN, 0],
  ])
    assert.equal(canWalk(x, z), false)
})

test('continuous walking routes connect the spawn to all rooms', () => {
  for (const room of rooms) {
    let position = spawns[0]
    const path = findPath(position, room)
    assert.ok(path.length, room.name)
    for (const p of path) {
      assert.ok(canWalk(p.x, p.z) && clearLine(position, p), room.name)
      position = p
    }
    assert.equal(roomAt(position.x, position.z)?.name, room.name)
  }
})
