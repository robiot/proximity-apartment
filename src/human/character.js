import * as THREE from 'three'
import { hairStyles, palettes, sameModel } from './settings.js'
import { fetchCharacter } from './data.js'
import { loadStyles, hairMaterial } from './hair.js'
import { loadMaps, makeMaterials } from './materials.js'
import { Gait } from './gait.js'

// Most of a height adjustment goes into the legs and torso.
function heightAt(y, height) {
  const t = THREE.MathUtils.clamp((y - 0.1) / 1.36, 0, 1)
  return y + 0.02 + (t * (height - 178)) / 100
}

function axis(joint, model) {
  const values = joint.axis.slice()
  for (const [key, offsets] of Object.entries(joint.shapes)) {
    const v = (model[key] - 50) / 50
    for (let i = 0; i < 6; i++) values[i] += offsets[i] * v
  }
  values[1] = heightAt(values[1], model.height)
  values[4] = heightAt(values[4], model.height)
  return values
}

export function createRig(joints, group) {
  const links = new Map()
  for (const { name, parent } of joints) {
    const bone = new THREE.Bone()
    bone.name = name
    links.set(name, { name, parent, bone, start: new THREE.Vector3(), end: new THREE.Vector3() })
    if (parent) links.get(parent).bone.add(bone)
    else group.add(bone)
  }
  return links
}

export function fitRig(links, joints, model) {
  for (const joint of joints) {
    const link = links.get(joint.name)
    const values = axis(joint, model)
    link.start.fromArray(values)
    link.end.fromArray(values, 3)
  }
}

// Locate the lip seam on the unedited Forma mesh. Weights stay attached
// to the same vertices through height, chin, smile and lip adjustments.
function jawWeights({ base, render }) {
  const smooth = THREE.MathUtils.smoothstep
  const mask = new Uint8Array(render.length * 4)
  for (let i = 0; i < render.length; i++) {
    const k = render[i] * 3
    const x = Math.abs(base[k]),
      y = base[k + 1],
      z = base[k + 2]
    // The model has an oral cavity behind the parted lips. Shade its
    // walls too, including the back surface visible from the front.
    if (
      x < 0.031 &&
      z > 0.042 &&
      z < 0.1545 - 22 * x * x &&
      Math.abs(y - 1.561) < (z < 0.117 ? 0.026 : 0.006)
    )
      mask[4 * i + 3] = 255
    if (y > 1.568) mask[4 * i + 1] = 255
    if (x > 0.078 || y > 1.568 || y < 1.46 || z < 0.035) continue
    const seam = 1.5611 + 0.0005 * Math.sin(x * 155) - 0.0014 * smooth(x, 0.016, 0.024)
    const jaw = smooth(z, 0.035, 0.148) * (1 - smooth(x, 0.015, 0.078)) * smooth(y, 1.46, 1.518)
    const lips = (1 - smooth(x, 0.006, 0.025)) * smooth(z, 0.125, 0.148)
    const width = 0.00053 + (1 - lips) * 0.006
    const lower = 1 - smooth(y, seam - width, seam + width)
    const chin = 1 - smooth(y, 1.533, 1.56)
    mask[4 * i] = Math.round(255 * lower * THREE.MathUtils.lerp(lips, jaw, chin))
    // Interpolate mouth coordinates in the shader. This keeps the
    // opening smooth even on the simplified triangles used from a distance.
    mask[4 * i + 1] = Math.round(255 * THREE.MathUtils.clamp(0.5 + (y - seam) / 0.04, 0, 1))
    mask[4 * i + 2] = Math.round(255 * Math.max(0, 1 - x / 0.024) * smooth(z, 0.11, 0.14))
  }
  return mask
}

// Static skinning data is identical for every player. A surface only owns
// its final positions and normals. Scratch space is reused across fits.
function prepareSurface(data) {
  const { render, base, triangles, occlusion, name } = data
  const bones = new Uint8Array(render.length * 4)
  const weights = new Uint8Array(bones.length)
  const colors = new THREE.BufferAttribute(new Uint8Array(render.length * 3), 3, true)
  for (let i = 0; i < render.length; i++) {
    const k = render[i]
    // Rounding individual influences can give a sum of 254 or 256.
    // Put the residual on the strongest joint, keeping packed bytes.
    let total = 0,
      strongest = i * 4
    for (let j = 0; j < 4; j++) {
      const w = data.weights[k * 4 + j]
      bones[i * 4 + j] = w ? data.bones[k * 4 + j] : 0
      weights[i * 4 + j] = w
      total += w
      if (w > weights[strongest]) strongest = i * 4 + j
    }
    weights[strongest] += 255 - total
    let shade = occlusion[k] / 255
    if (name === 'skin') {
      const ao = shade ** 1.4
      colors.setXYZ(i, ao, ao * shade ** 0.18, ao * shade ** 0.25)
    } else {
      if (name === 'eyes') shade = 0.3 + 0.7 * shade
      colors.setXYZ(i, shade, shade, shade)
    }
  }
  return {
    bones,
    weights,
    colors: colors.array,
    jaw: name === 'skin' ? jawWeights(data) : null,
    welded: triangles.map((i) => render[i]),
    points: new Float32Array(base.length),
    normals: new Float32Array(base.length),
  }
}

// Accumulate area-weighted normals before expanding UV seams. This uses
// the full surface so changing detail doesn't change the lighting.
function smoothNormals({ points: p, normals: n, welded }) {
  n.fill(0)
  for (let i = 0; i < welded.length; i += 3) {
    const a = welded[i] * 3,
      b = welded[i + 1] * 3,
      c = welded[i + 2] * 3
    const ux = p[b] - p[a],
      uy = p[b + 1] - p[a + 1],
      uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a],
      vy = p[c + 1] - p[a + 1],
      vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx
    for (let j = i; j < i + 3; j++) {
      const k = welded[j] * 3
      n[k] += x
      n[k + 1] += y
      n[k + 2] += z
    }
  }
}

class Surface {
  constructor(data, material) {
    this.data = data
    const { bones, weights, colors, jaw } = (data.layout ??= prepareSurface(data))
    const geometry = new THREE.BufferGeometry()
    const attribute = () =>
      new THREE.BufferAttribute(new Float32Array(data.render.length * 3), 3).setUsage(
        THREE.DynamicDrawUsage,
      )
    this.position = attribute()
    this.normal = attribute()
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1))
    geometry.setDrawRange(0, data.triangles.length)
    geometry.setAttribute('position', this.position)
    geometry.setAttribute('normal', this.normal)
    // Share the arrays but keep GPU lifetimes independent on disconnect.
    geometry.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2))
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4))
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true))
    if (jaw) geometry.setAttribute('jaw', new THREE.BufferAttribute(jaw, 4, true))
    this.mesh = new THREE.SkinnedMesh(geometry, material)
    this.mesh.name = data.name
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.24)
  }

  update(model, prev, links) {
    const { base, shapes, render, name } = this.data
    if (prev && prev.height === model.height && !shapes.some((s) => model[s.key] !== prev[s.key])) return
    const { points, normals } = this.data.layout
    points.set(base)
    for (const { key, indices, offsets } of shapes) {
      const amount = (model[key] - 50) / 5_000_000
      if (!amount) continue
      for (let i = 0; i < indices.length; i++) {
        const k = indices[i] * 3
        points[k] += offsets[3 * i] * amount
        points[k + 1] += offsets[3 * i + 1] * amount
        points[k + 2] += offsets[3 * i + 2] * amount
      }
    }
    if (name === 'skin') {
      // Multiple cheek and jaw controls can pull the same vertices in unison.
      // Ease their combined displacement at the limits of the lower face.
      for (let k = 0; k < base.length; k += 3) {
        if (base[k + 1] < 1.47 || base[k + 1] > 1.616 || base[k + 2] < 0.005) continue
        const shift = points[k] - base[k]
        const excess = Math.abs(shift) - 0.011
        if (excess > 0)
          points[k] = base[k] + Math.sign(shift) * (0.011 + 0.006 * Math.tanh(excess / 0.006))
      }
    }
    // The upper ends of the bare arms terminate inside the sleeves.
    // Taper those hidden rings toward the bone as the shoulder rotates.
    if (name === 'skin')
      for (let k = 0; k < base.length; k += 3) {
        if (base[k + 1] < 1.255 || base[k + 1] > 1.38) continue
        const { start, end } = links.get(base[k] < 0 ? 'armR' : 'armL')
        const t = (heightAt(points[k + 1], model.height) - start.y) / (end.y - start.y)
        const tuck = 0.32 * THREE.MathUtils.smoothstep(base[k + 1], 1.255, 1.325)
        points[k] = THREE.MathUtils.lerp(points[k], THREE.MathUtils.lerp(start.x, end.x, t), tuck)
        points[k + 2] = THREE.MathUtils.lerp(
          points[k + 2],
          THREE.MathUtils.lerp(start.z, end.z, t),
          tuck,
        )
      }
    for (let i = 1; i < points.length; i += 3) points[i] = heightAt(points[i], model.height)
    const n = this.normal
    const vec = new THREE.Vector3()
    if (name !== 'eyes') smoothNormals(this.data.layout)
    for (let i = 0; i < render.length; i++) {
      const k = render[i] * 3
      this.position.setXYZ(i, points[k], points[k + 1], points[k + 2])
      if (name !== 'eyes') {
        vec.fromArray(normals, k).normalize()
        n.setXYZ(i, vec.x, vec.y, vec.z)
      }
    }
    this.position.needsUpdate = true
    if (name === 'eyes') {
      // Light the iris through a smooth cornea, independent of its recessed geometry.
      const centers = [new THREE.Vector3(), new THREE.Vector3()]
      const count = [0, 0]
      for (let i = 0; i < render.length; i++) {
        vec.fromBufferAttribute(this.position, i)
        const side = vec.x < 0 ? 0 : 1
        centers[side].add(vec)
        count[side]++
      }
      centers.forEach((center, i) =>
        center.divideScalar(count[i]).add(new THREE.Vector3(i ? 0.0008 : -0.0008, -0.00065, -0.0062)),
      )
      for (let i = 0; i < render.length; i++) {
        vec.fromBufferAttribute(this.position, i)
        const center = centers[vec.x < 0 ? 0 : 1]
        vec.sub(center).normalize()
        n.setXYZ(i, vec.x, vec.y, vec.z)
      }
    }
    n.needsUpdate = true
  }
}

// Textures, rig data, hairstyles and indices are shared for the entire room.
let resources
const waiting = []
function nextFigure() {
  waiting.shift()()
  if (waiting.length) requestAnimationFrame(nextFigure)
}

export async function loadHuman(readLook, remote) {
  resources ??= Promise.all([fetchCharacter(), loadMaps(), loadStyles()]).catch((error) => {
    resources = null
    throw error
  })
  const [data, maps, styles] = await resources
  // Prepare one incoming player per frame on a busy room join. A local
  // preview takes priority and never waits behind arriving players.
  if (remote)
    await new Promise((resolve) => {
      if (waiting.push(resolve) === 1) requestAnimationFrame(nextFigure)
    })
  const model = readLook()
  if (!model) return
  const figure = new Character(data, maps, styles)
  figure.apply(model)
  return figure
}

export class Character {
  group = new THREE.Group()
  links
  parts
  materials
  joints
  skeleton
  model
  styles
  hair

  detail = 0

  constructor(data, maps, styles) {
    this.group.name = 'Forma'
    this.joints = data.joints
    this.materials = makeMaterials(maps)
    this.parts = data.parts.map((d) => new Surface(d, this.materials.all[d.name]))
    this.links = createRig(data.joints, this.group)
    this.gait = new Gait(this.links)
    this.styles = styles
    this.hair = new THREE.Mesh(undefined, hairMaterial(maps.locks))
    this.hair.position.set(0, -1.519, -0.036)
    this.hair.castShadow = true
    this.links.get('head').bone.add(this.hair)
    this.skeleton = new THREE.Skeleton(Array.from(this.links.values(), (j) => j.bone))
    for (const { mesh } of this.parts) {
      this.group.add(mesh)
      mesh.bind(this.skeleton, new THREE.Matrix4())
    }
  }

  apply(model) {
    if (this.model && sameModel(this.model, model)) return
    this.materials.apply(model)
    this.hair.material.color.set(palettes.hairTone[model.hairTone][1]).multiplyScalar(1.38)
    this.hair.visible = model.hairStyle < 2
    if (this.hair.visible) {
      this.hair.name = hairStyles[model.hairStyle]
      this.hair.geometry = this.styles.geometry(model.hairStyle, this.detail)
    }
    fitRig(this.links, this.joints, model)
    for (const part of this.parts) part.update(model, this.model, this.links)
    this.gait.fit()
    this.stand()
    // Bind in character space so editing a rotated preview or a player
    // across the room doesn't bake the camera/world transform into the rig.
    let i = 0
    for (const { start } of this.links.values()) {
      this.skeleton.boneInverses[i++].makeTranslation(-start.x, -start.y, -start.z)
    }
    this.model = { ...model }
  }

  setDetail(level) {
    if (this.detail === level) return
    this.detail = level
    for (const part of this.parts) {
      const range = part.data.ranges[level]
      part.mesh.visible = !!range.count
      part.mesh.geometry.setDrawRange(range.start, range.count)
    }
    if (this.hair.visible) this.hair.geometry = this.styles.geometry(this.model.hairStyle, level)
  }

  stand() {
    for (const { bone, start, parent } of this.links.values()) {
      bone.position.copy(start)
      if (parent) bone.position.sub(this.links.get(parent).start)
      bone.quaternion.identity()
    }
    this.group.updateMatrixWorld(true)
  }

  dispose() {
    this.parts.forEach(({ mesh }) => mesh.geometry.dispose())
    this.materials.dispose()
    this.hair.material.dispose()
    this.skeleton.dispose()
    this.group.removeFromParent()
  }
}
