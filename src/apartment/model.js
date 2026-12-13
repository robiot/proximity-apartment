import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const pi = Math.PI
export const sides = [-1, 1]
export const vec = (...p) => new T.Vector3(...p)
let seed = 131
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export const choose = (a) => a[Math.floor(random() * a.length)]
export const finish = (color, gloss = 0.03, map = 0, metal = 0, emit = 0) => ({
  color,
  gloss,
  map,
  metal,
  emit,
})
export const fabric = (color) => finish(color, 0, 3)
export const wood = (color) => finish(color, 0.21, 2)
export const lit = (color, strength = 1) => finish(color, 0, 0, 0, strength)
export const walnut = wood(0x815236),
  dark = wood(0x503323),
  ebony = finish(0x201a18, 0.45),
  brass = finish(0xe1a95a, 0.76, 0, 0.78),
  bronze = finish(0x906338, 0.58, 0, 0.55)
export const ivory = finish(0xffeed6, 0.2),
  stone = finish(0xfff9f2, 0.48, 4),
  ink = finish(0x262323, 0.5, 4),
  red = finish(0x912d20, 0.46, 2),
  black = finish(0x0d0c0b, 0.88)
// Device screens have individual map IDs in the surface shader.
export const device = { display: 10, laptop: 11, tv: 12, remote: 13 }
export const items = []
export const scene = new T.Scene()
export function group(p, x = 0, y = 0, z = 0, a = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = a
  p.add(g)
  return g
}
export function buildRoom(r) {
  r.root = group(scene)
  r.root.userData.room = r
  r.fixed = group(r.root)
  r.upper = group(r.root)
}
export function movable(r, name, x, z, w, d, a = 0) {
  const g = group(r.root, x, 0, z, a)
  g.name = name
  g.userData = { r, w, d, x, z, a }
  items.push(g)
  return g
}
export function light(g, x, y, z, power, color = 0xffb066, kind = 0) {
  let root = g
  while (!root.userData.room) root = root.parent
  root.userData.room.lights.push({
    g,
    position: vec(x, y, z),
    color: new T.Color(color).multiplyScalar(power),
    kind,
  })
}
function mesh(p, geo, mat, x, y, z) {
  const m = new T.Mesh(geo, null)
  m.userData.finish = typeof mat === 'number' ? finish(mat) : mat
  m.position.set(x, y, z)
  p.add(m)
  return m
}
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 24, 16),
  smallSphere = new T.SphereGeometry(1, 16, 10),
  bead = new T.SphereGeometry(1, 10, 8)

const roundedBoxes = new Map()
function roundedBox(w, h, d, radius) {
  const key = [w, h, d, radius].join('/')
  if (roundedBoxes.has(key)) return roundedBoxes.get(key)
  const detail = radius > 0.035 ? 3 : 1
  const rounded = new RoundedBoxGeometry(w, h, d, detail, radius)
  // RoundedBoxGeometry expands each face of a BoxGeometry into triangles.
  // Restore that index, retaining the independent UV seams on all six faces.
  const n = detail * 2 + 1
  const indexed = new T.BoxGeometry(w, h, d, n, n, n)
  const indices = indexed.index.array
  for (const name of ['position', 'normal', 'uv']) {
    const src = rounded.attributes[name],
      dest = indexed.attributes[name]
    for (let i = 0; i < indices.length; i++) dest.copyAt(indices[i], src, i)
  }
  roundedBoxes.set(key, indexed)
  return indexed
}

export function releaseShapes() {
  roundedBoxes.clear()
}
export function box(p, m, x, y, z, w, h, d, rad = 0) {
  if (rad) return mesh(p, roundedBox(w, h, d, rad), m, x, y, z)
  const b = mesh(p, cube, m, x, y, z)
  b.scale.set(w, h, d)
  return b
}
export function ball(p, m, x, y, z, rx, ry = rx, rz = rx) {
  const size = Math.max(rx, ry, rz)
  const b = mesh(p, size < 0.05 ? bead : size < 0.16 ? smallSphere : sphere, m, x, y, z)
  b.scale.set(rx, ry, rz)
  return b
}
export const cyl = (p, m, x, y, z, rt, h, rb = rt, n = Math.max(rt, rb) < 0.035 ? 16 : 32) =>
  mesh(p, new T.CylinderGeometry(rt, rb, h, n), m, x, y, z)
export function rod(p, m, start, end, r1, r2 = r1, n = 10) {
  const a = vec(...start),
    b = vec(...end),
    mid = a.clone().lerp(b, 0.5)
  const c = cyl(p, m, ...mid, r2, a.distanceTo(b), r1, n)
  c.quaternion.setFromUnitVectors(vec(0, 1, 0), b.sub(a).normalize())
  return c
}
export function arc(p, m, points, r = 0.01, n = 24) {
  const curve = new T.CatmullRomCurve3(points.map((t) => vec(...t)))
  return mesh(p, new T.TubeGeometry(curve, n, r, 8, false), m, 0, 0, 0)
}
export function ring(p, m, x, y, z, r, t, n = 48) {
  const b = mesh(p, new T.TorusGeometry(r, t, 6, n), m, x, y, z)
  b.rotation.x = pi / 2
  return b
}
export const turn = (p, m, x, y, z, profile, n = 32) =>
  mesh(
    p,
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      n,
    ),
    m,
    x,
    y,
    z,
  )
export function slab(p, m, shape, y, h, bevel = 0.005) {
  const geo = new T.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 18,
  })
  geo.rotateX(-pi / 2)
  return mesh(p, geo, m, 0, y, 0)
}
export function surface(p, m, geo, x = 0, y = 0, z = 0) {
  return mesh(p, geo, m, x, y, z)
}
export function rect(p, m, x, y, z, w, h, t, d = t) {
  for (const s of sides) {
    box(p, m, x + (s * (w - t)) / 2, y, z, t, h, d)
    box(p, m, x, y + (s * (h - t)) / 2, z, w - 2 * t, t, d)
  }
}
export function pair(p, m, w, d, h, r, rt = r) {
  for (const x of sides) for (const z of sides) cyl(p, m, (x * w) / 2, h / 2, (z * d) / 2, rt, h, r, 12)
}

// Transform straight into one indexed buffer per layer. No cloned mesh list,
// and the GPU gets packed surface attributes instead of 10 floats per vertex.
export function bake(g) {
  g.updateWorldMatrix(true, true)
  const inverse = g.matrixWorld.clone().invert()
  const transform = new T.Matrix4(),
    normalMatrix = new T.Matrix3()
  const v = vec(),
    bounds = []
  let vertices = 0,
    indices = 0
  g.traverse((o) => {
    if (!o.isMesh) return
    const count = o.geometry.attributes.position.count
    vertices += count
    indices += o.geometry.index?.count ?? count
  })
  if (!vertices) return
  const position = new Float32Array(vertices * 3)
  const normal = new Int16Array(vertices * 3)
  const uv = new Float32Array(vertices * 2)
  const tint = new Uint8Array(vertices * 3)
  const params = new Uint8Array(vertices * 4)
  const index = vertices < 65535 ? new Uint16Array(indices) : new Uint32Array(indices)
  let offset = 0,
    cursor = 0
  g.traverse((o) => {
    if (!o.isMesh) return
    const { color, gloss, map, metal, emit } = o.userData.finish
    const { attributes: a, index: source } = o.geometry
    transform.multiplyMatrices(inverse, o.matrixWorld)
    normalMatrix.getNormalMatrix(transform)
    const box = new T.Box3()
    const count = a.position.count
    for (let i = 0; i < count; i++) {
      const k = offset + i
      v.fromBufferAttribute(a.position, i)
        .applyMatrix4(transform)
        .toArray(position, k * 3)
      box.expandByPoint(v)
      v.fromBufferAttribute(a.normal, i)
        .applyNormalMatrix(normalMatrix)
        .multiplyScalar(32767)
        .toArray(normal, k * 3)
      tint[k * 3] = color >> 16
      tint[k * 3 + 1] = color >> 8
      tint[k * 3 + 2] = color
      params[k * 4] = Math.round(gloss * 255)
      params[k * 4 + 1] = Math.round(metal * 255)
      params[k * 4 + 2] = map
      params[k * 4 + 3] = Math.round(emit * 64)
    }
    uv.set(a.uv.array, offset * 2)
    const size = box.getSize(v)
    if (
      !emit &&
      !o.userData.noShade &&
      size.x * size.y * size.z > 0.000105 &&
      Math.min(size.x, size.y, size.z) > 0.016
    )
      bounds.push(box)
    if (source) {
      for (let i = 0; i < source.count; i++) index[cursor++] = offset + source.array[i]
    } else {
      for (let i = 0; i < count; i++) index[cursor++] = offset + i
    }
    offset += count
  })
  for (const light of g.parent.userData.room.lights) {
    let node = light.g
    while (node && node !== g) node = node.parent
    if (node) {
      light.position.applyMatrix4(light.g.matrixWorld).applyMatrix4(inverse)
      light.g = g
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(position, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normal, 3, true))
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geo.setAttribute('tint', new T.BufferAttribute(tint, 3, true))
  geo.setAttribute('params', new T.BufferAttribute(params, 4))
  geo.setIndex(new T.BufferAttribute(index, 1))
  geo.computeBoundingSphere()
  const combined = new T.Mesh(geo, null)
  combined.userData.bounds = bounds
  g.clear()
  g.add(combined)
}
