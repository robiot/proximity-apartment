import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, releaseShapes } from '../src/apartment/model.js'

test('indexed furniture retains version 1 positions, normals and texture seams', () => {
  for (const [detail, radius] of [
    [1, 0.015],
    [3, 0.08],
  ]) {
    const original = new RoundedBoxGeometry(1.2, 0.24, 0.45, detail, radius)
    const group = new Group()
    const create = () => box(group, 0xffffff, 0, 0, 0, 1.2, 0.24, 0.45, radius).geometry
    const indexed = create()
    assert.equal(indexed, create())
    assert.ok(indexed.attributes.position.count < original.attributes.position.count * 0.3)
    const expanded = indexed.toNonIndexed()
    for (const name of ['position', 'normal', 'uv']) {
      assert.deepEqual(expanded.attributes[name].array, original.attributes[name].array)
    }
  }
  releaseShapes()
})
