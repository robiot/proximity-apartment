import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { Group, Texture, Vector3 } from 'three'
import { Character, createRig, fitRig } from '../src/human/character.js'
import { unpack, withDetail } from '../src/human/data.js'
import { gestureFrame, flightPose } from '../src/gestures.js'
import { Gait } from '../src/human/gait.js'
import { readStyles } from '../src/human/hair.js'
import { project, readProject } from '../src/human/project.js'
import {
  defaults,
  keys,
  bounds,
  decodeLook,
  encodeLook,
  palettes,
  validLook,
} from '../src/human/settings.js'
import { emotes, profile, packPose, flightTime } from '../src/protocol.js'
import { runSpeed, walkSpeed } from '../src/world.js'

function unpackFile(name) {
  const bytes = gunzipSync(readFileSync(new URL('../public/model/' + name + '.bin', import.meta.url)))
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}
const data = withDetail(unpack(unpackFile('character')), unpackFile('detail'))

test('only bounded Forma settings can join and they stay out of pose packets', () => {
  const values = encodeLook(defaults)
  assert.deepEqual(decodeLook(values), defaults)
  assert.equal(keys.length, 33)
  for (const [i, key] of keys.entries()) {
    const [low, high] = bounds(key)
    assert.ok(validLook(values.with(i, low)))
    assert.ok(validLook(values.with(i, high)))
    for (const invalid of [low - 1, high + 1, low + 0.5, null, '1', NaN]) {
      assert.equal(profile('Player', 0, values.with(i, invalid)), null, key)
    }
  }
  assert.equal(validLook([...values, 0]), false)
  assert.equal(validLook(defaults), false)
  const human = profile('Player', 0, values)
  values[0]++
  assert.equal(human.human[0], defaults.faceFat)
  assert.ok(JSON.stringify(human.human).length < 150)
  assert.equal(packPose({ ...human, x: 1, z: 0, yaw: 0 }).byteLength, 8)
})

test('Forma JSON and GLB reopen the same parameters, invalid files fail', async () => {
  const record = project('Studio', { ...defaults, eyeTone: 3, height: 167 })
  const json = (value) => new Blob([JSON.stringify(value)])
  assert.deepEqual(await readProject(json(record)), record)
  let chunk = JSON.stringify({ scenes: [{}, { extras: record }], scene: 1 })
  while (chunk.length % 4) chunk += ' '
  const header = new Uint32Array([0x46546c67, 2, 20 + chunk.length, chunk.length, 0x4e4f534a])
  assert.deepEqual(await readProject(new Blob([header, chunk])), record)
  await assert.rejects(readProject(new Blob([header, chunk.slice(1)])))
  await assert.rejects(readProject(json({ formaVersion: 1, model: {} })))
  await assert.rejects(readProject(json({ ...record, formaVersion: 2 })))
})

function createAssets() {
  const maps = Object.fromEntries(
    'skin locks groom pores lashes brows eye outfit folds sneakers'
      .split(' ')
      .map((key) => [key, new Texture()]),
  )
  maps.irises = palettes.eyeTone.map(() => new Texture())
  const styles = readStyles(unpackFile('styles'))
  return { maps, styles }
}

test('players share textures and hair, but their skin, poses and clothing stay independent', () => {
  const { maps, styles } = createAssets()
  const one = new Character(data, maps, styles)
  const two = new Character(data, maps, styles)
  one.apply(defaults)
  const skin = one.parts.find((p) => p.data.name === 'skin')
  const saved = skin.position.array.slice()
  two.apply({ ...defaults, height: 150, shoulders: 100, shirtTone: 4 })
  assert.equal(one.hair.geometry, two.hair.geometry)
  assert.equal(one.materials.all.skin.map, two.materials.all.skin.map)
  assert.notEqual(one.skeleton, two.skeleton)
  assert.notEqual(one.materials.all.shirt.color.getHex(), two.materials.all.shirt.color.getHex())
  two.setDetail(2)
  two.gait.pose(500, 1 / 60, walkSpeed / 60, 0, 0)
  assert.equal(one.detail, 0)
  assert.equal(one.gait.amount, 0)
  assert.ok(two.gait.amount > 0)
  assert.deepEqual(skin.position.array, saved)
  two.dispose()
  one.apply({ ...defaults, height: 183 })
  assert.ok(skin.position.array.some((value, i) => value !== saved[i]))
  one.dispose()
  styles.dispose()
})

test('detail levels preserve in-range vertices and deformation on a rotated character', () => {
  const { maps, styles } = createAssets()
  const character = new Character(data, maps, styles)
  character.group.rotation.y = 2.6
  character.group.position.set(3.4, 0, -1.8)
  character.apply(defaults)
  const skin = character.parts.find((p) => p.data.name === 'skin')
  const before = skin.position.array.slice()
  character.apply({ ...defaults, faceFat: 80 })
  assert.ok(before.some((n, i) => n !== skin.position.array[i]))
  const shapes = skin.position.version
  character.apply({ ...defaults, faceFat: 80, shirtTone: 4 })
  assert.equal(skin.position.version, shapes)
  const v = new Vector3()
  for (const part of character.parts) {
    const { index, attributes } = part.mesh.geometry
    assert.ok(index.array.every((i) => i < part.position.count))
    assert.ok(attributes.normal.array.every(Number.isFinite))
    assert.ok(attributes.skinIndex.array.every((i) => i < data.joints.length))
    const weights = attributes.skinWeight.array
    for (let i = 0; i < weights.length; i += 4)
      assert.equal(weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3], 255)
    for (let i = 0; i < part.position.count; i += 197) {
      const rest = v.fromBufferAttribute(part.position, i).clone()
      assert.ok(part.mesh.applyBoneTransform(i, v).distanceTo(rest) < 1e-5)
    }
  }
  for (const hairStyle of [0, 1, 2, 3]) {
    character.apply({ ...defaults, hairStyle })
    assert.equal(character.hair.visible, hairStyle < 2)
    let previous = Infinity
    for (const level of [0, 1, 2]) {
      character.setDetail(level)
      let count = character.parts.reduce((n, p) => n + p.mesh.geometry.drawRange.count, 0)
      if (character.hair.visible) {
        const { index, attributes } = character.hair.geometry
        assert.ok(index.array.every((i) => i < attributes.position.count))
        count += index.count
      }
      assert.ok(count < previous)
      previous = count
    }
    assert.ok(previous / 3 < 22000)
  }
  character.dispose()
  styles.dispose()
})

function rig(height) {
  const root = new Group()
  const links = createRig(data.joints, root)
  fitRig(links, data.joints, { ...defaults, height })
  for (const { bone, parent, start } of links.values()) {
    bone.position.copy(start)
    if (parent) bone.position.sub(links.get(parent).start)
  }
  const gait = new Gait(links)
  gait.fit()
  return { root, links, gait }
}

test('both arms and legs animate before the first wave and feet follow planted targets', () => {
  for (const height of [150, 178, 205]) {
    const { root, links, gait } = rig(height)
    const dt = 1 / 60
    let now = 0
    const pose = (speed, yaw = 0, wave = -Infinity) => {
      const active = gait.pose((now += 1000 * dt), dt, speed * dt, yaw, wave)
      root.updateMatrixWorld(true)
      for (const { bone } of links.values())
        assert.ok(bone.matrixWorld.elements.every(Number.isFinite), bone.name)
      return active
    }
    const points = new Vector3()
    const position = (bone) => points.setFromMatrixPosition(bone.matrixWorld)
    assert.equal(pose(0), false)
    for (const speed of [walkSpeed, runSpeed]) {
      const left = [],
        right = [],
        feet = []
      for (let i = 0; i < 120; i++) {
        assert.ok(pose(speed))
        for (const leg of gait.sides) {
          assert.ok(position(leg.foot.bone).distanceTo(leg.target) < 0.001)
          assert.ok(leg.target.y >= leg.foot.start.y)
          feet.push(leg.target.y - leg.foot.start.y)
          const hands = leg.sign === 1 ? left : right
          hands.push(position(leg.hand.bone).z)
        }
      }
      for (const hands of [left, right]) assert.ok(Math.max(...hands) - Math.min(...hands) > 0.2)
      assert.ok(feet.includes(0))
      assert.ok(Math.max(...feet) > (speed === runSpeed ? 0.2 : 0.1))
    }
    for (let i = 0; i < 60; i++) pose(0, i * 0.02)
    const start = now
    for (let i = 0; i < 32; i++) pose(0, 1.18, start)
    assert.ok(position(links.get('handR').bone).y > links.get('head').start.y)
    for (let i = 0; i < 100; i++) pose(0, 1.18, start)
    assert.equal(pose(0, 1.18, start), false)
    assert.equal(gait.amount, 0)
    assert.equal(gait.turn, 0)
  }
})

test('backwards and sideways movement are resolved relative to the facing direction', () => {
  const { gait } = rig(178)
  gait.travel(-1, 0, Math.PI / 2)
  assert.ok(gait.forward < -0.99)
  for (let i = 0; i < 60; i++) gait.pose(i * 16, 1 / 60, walkSpeed / 60, Math.PI / 2, -Infinity)
  gait.travel(0, -1, Math.PI / 2)
  assert.ok(gait.across > 0.99)
  const [left, right] = gait.sides
  for (let i = 0; i < 120; i++) {
    gait.pose(1000 + i * 16, 1 / 60, runSpeed / 60, Math.PI / 2, -Infinity)
    assert.ok(left.target.x > right.target.x)
  }
})

test('emotes animate distinct poses, blend with walking and return to idle', () => {
  const { root, links, gait } = rig(178)
  const poses = new Set()
  for (const name of emotes) {
    gait.reset()
    const action = { name, start: 0 }
    for (const speed of [0, walkSpeed]) {
      const frame = gestureFrame(action, 660)
      assert.ok(frame)
      assert.ok(gait.pose(660, 1 / 60, speed / 60, 0, name === 'wave' ? 0 : -Infinity, false, 0, frame))
      root.updateMatrixWorld(true)
      for (const { bone } of links.values())
        assert.ok(bone.matrixWorld.elements.every(Number.isFinite), name)
      if (!speed) poses.add(links.get('handR').bone.matrixWorld.elements.slice(12, 15).join(','))
    }
    assert.equal(gestureFrame(action, 5000), null)
    for (let i = 0; i < 75; i++) gait.pose(5000 + i * 16, 1 / 60, 0, 0, -Infinity)
    assert.equal(gait.pose(7000, 1 / 60, 0, 0, -Infinity), false)
  }
  assert.equal(poses.size, emotes.length)
})

test('face animation masks stay on the jaw and are shared across character proportions', () => {
  const { maps, styles } = createAssets()
  const one = new Character(data, maps, styles)
  const two = new Character(data, maps, styles)
  one.apply(defaults)
  two.apply({ ...defaults, height: 205, lipSize: 100, smile: 0 })
  const part = one.parts.find((p) => p.data.name === 'skin')
  const jaw = part.mesh.geometry.getAttribute('jaw')
  assert.equal(
    jaw.array,
    two.parts.find((p) => p.data.name === 'skin').mesh.geometry.getAttribute('jaw').array,
  )
  let moved = 0
  for (let i = 0; i < jaw.count; i++) {
    if (jaw.getX(i) === 0) continue
    const k = part.data.render[i] * 3
    const [x, y, z] = part.data.base.slice(k, k + 3)
    assert.ok(Math.abs(x) < 0.078 && y > 1.46 && y < 1.568 && z > 0.035)
    moved++
  }
  assert.ok(moved > 100)
  one.materials.speech.value = 1
  assert.equal(two.materials.speech.value, 0)
  one.dispose()
  two.dispose()
  styles.dispose()
})

test('the flight clears the outer railing before dropping below the balcony', () => {
  for (const height of [1.5, 1.77, 2.05]) {
    for (const start of [-6.075, -5.2, -3.825]) {
      const first = flightPose(0, height)
      assert.equal(first.y, 0)
      let crossed = false
      for (let ms = 0; ms < flightTime; ms += 5) {
        const { y, z, pitch, roll } = flightPose(ms, height)
        const centre = start + z + height * 0.52 * Math.sin(pitch) * Math.cos(roll)
        if (centre > -6.3) continue
        const lowest = y + Math.min(0, height * Math.cos(pitch) * Math.cos(roll))
        assert.ok(lowest > 1.14)
        crossed = true
        break
      }
      assert.ok(crossed)
      assert.ok(flightPose(flightTime, height).y < -2)
    }
  }
})
