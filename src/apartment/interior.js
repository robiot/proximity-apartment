import * as T from 'three'
import { H, salon, kitchen, hall, suite, bath, guest, main, lounge } from './layout.js'
import {
  box,
  ball,
  cyl,
  rod,
  ring,
  turn,
  group,
  rect,
  surface,
  pi,
  sides,
  finish,
  walnut,
  dark,
  brass,
  bronze,
  ivory,
  lit,
  light,
  fabric,
  stone,
  wood,
} from './model.js'

const trim = finish(0xf5e5cc, 0.12)
export function art(g, x, y, z, w, h, index = 6) {
  box(g, dark, x, y, z, w, h, 0.056)
  box(g, brass, x, y, z + 0.032, w - 0.04, h - 0.04, 0.02)
  box(g, 0xf0dabc, x, y, z + 0.045, w - 0.07, h - 0.07, 0.01)
  box(g, finish(0xffffff, 0, index), x, y, z + 0.054, w - 0.17, h - 0.19, 0.012)
  rect(g, bronze, x, y, z + 0.061, w - 0.15, h - 0.17, 0.012, 0.008)
}
function curtain(g, x, sign, m) {
  const geo = new T.PlaneGeometry(1, 1, 100, 22)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5,
      v = 0.5 - pos.getY(i)
    const phase = u * 10.5 * pi + 0.42 * Math.sin(v * 5 + u * 9) + 0.26 * Math.sin(u * 18)
    const f = Math.sin(phase) * 0.061 + Math.cos(phase * 2) * 0.014
    const width = 0.34 + 0.22 * Math.pow(v, 1.5)
    pos.setXYZ(
      i,
      (u - 0.5) * width + sign * 0.032 * Math.sin(v * 4),
      3.415 - v * 3.388 + 0.023 * Math.cos(phase) * Math.pow(v, 9),
      f * (1 + v * 0.32) + 0.024 * Math.sin(7 * v + u * 9),
    )
  }
  geo.computeVertexNormals()
  surface(g, m, geo, x, 0, 0.321)
  for (let i = 0; i < 6; i++)
    ring(g, brass, x + (i - 2.5) * 0.064, 3.43, 0.321, 0.036, 0.005, 12).rotation.z = pi / 2
}
function windowUnit(g, c, w, r) {
  const y = 1.88,
    h = 2.73
  const frame = wood(0x492b21)
  box(g, r.paint, c, 0.256, 0, w, 0.512, 0.18)
  box(g, r.paint, c, 3.523, 0, w, 0.554, 0.18)
  rect(g, trim, c, y, 0.102, w + 0.2, h + 0.19, 0.098, 0.056)
  rect(g, trim, c, y, 0.13, w + 0.165, h + 0.16, 0.021, 0.028)
  rect(g, frame, c, y, -0.028, w, h, 0.085, 0.145)
  rect(g, walnut, c, y, 0.046, w - 0.129, h - 0.13, 0.032, 0.022)
  box(g, frame, c, y, 0.004, 0.072, h, 0.114)
  box(g, frame, c, 2.51, 0.012, w, 0.09, 0.125)
  box(g, walnut, c, 2.51, 0.075, w, 0.021, 0.012)
  for (const s of sides) {
    box(g, frame, c + s * w * 0.25 + 0.002, 1.49, 0.017, 0.022, 1.99, 0.052)
    box(g, frame, c + s * w * 0.25, 2.85, 0.017, 0.022, 0.68, 0.052)
    box(g, bronze, c + s * 0.028, 1.48, 0.07, 0.025, 0.165, 0.015, 0.004)
    rod(g, brass, [c + s * 0.028, 1.54, 0.08], [c + s * 0.068, 1.48, 0.132], 0.009)
  }
  box(g, stone, c, 0.507, 0.061, w + 0.26, 0.055, 0.31, 0.009)
  box(g, trim, c, 0.439, 0.079, w + 0.145, 0.075, 0.121)
  rect(g, trim, c, 0.278, 0.1, w - 0.12, 0.21, 0.024, 0.032)
  rod(g, bronze, [c - w / 2 - 0.36, 3.445, 0.321], [c + w / 2 + 0.36, 3.445, 0.321], 0.016)
  const curtainMat = fabric(
    r === salon
      ? 0x9c4935
      : r === main
        ? 0xaf8268
        : r === guest
          ? 0xb85b3e
          : r === lounge
            ? 0xbd895d
            : r === kitchen
              ? 0xe2ceb0
              : 0xf1e7d4,
  )
  for (const s of sides) {
    ball(g, brass, c + s * (w / 2 + 0.364), 3.445, 0.321, 0.038)
    curtain(g, c + s * (w / 2 + 0.006), s, curtainMat)
  }
  light(g, c, 1.96, 0.22, r === salon ? 3.6 : 4.2, 0xfffaff, 1)
}
function doorFrame(g, p, width, threshold) {
  const h = 2.93
  for (const s of sides) {
    const x = p + s * (width / 2 + 0.061)
    box(g, trim, x, h * 0.5, 0.108, 0.135, h, 0.069)
    box(g, trim, x + s * 0.039, h * 0.5, 0.155, 0.03, h, 0.037)
    box(g, trim, x - s * 0.049, h * 0.5, 0.148, 0.02, h, 0.028)
    box(g, trim, x, 0.135, 0.11, 0.171, 0.27, 0.108)
    box(g, trim, x, h, 0.11, 0.165, 0.165, 0.105)
    ball(g, trim, x, h, 0.179, 0.054, 0.054, 0.018)
  }
  box(g, trim, p, h + 0.045, 0.095, width + 0.22, 0.118, 0.12)
  for (let i = 0; i < 3; i++)
    box(g, trim, p, h + 0.12 + i * 0.027, 0.122, width + 0.31 + i * 0.04, 0.028, 0.105 + i * 0.036)
  box(g, trim, p, (H + h) / 2, 0.043, width, H - h, 0.086)
  box(g, threshold, p, 0.008, 0, width, 0.016, 0.18)
}
function archway(g, paint, p, width) {
  const spring = 2.02
  const radius = width / 2
  const head = new T.Shape()
  head.moveTo(-radius, H)
  head.lineTo(-radius, spring)
  head.absarc(0, spring, radius, pi, 0, true)
  head.lineTo(radius, H)
  head.closePath()
  const relief = (shape, mat, z, depth) => {
    const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 })
    // A rectangular shadow bound here would fill the open curve.
    surface(g, mat, geo, p, 0, z).userData.noShade = true
  }
  relief(head, paint, 0, 0.086)
  // Sweep the same stepped profile around the curve and down each jamb.
  for (const [offset, thickness, z, depth] of [
    [-0.012, 0.133, 0.079, 0.086],
    [-0.017, 0.029, 0.16, 0.029],
    [0.082, 0.044, 0.162, 0.035],
    [0.12, 0.026, 0.083, 0.094],
  ]) {
    const inner = radius + offset
    const outer = inner + thickness
    const band = new T.Shape()
    band.absarc(0, spring, outer, 0, pi, false)
    band.absarc(0, spring, inner, pi, 0, true)
    band.closePath()
    relief(band, trim, z, depth)
    for (const s of sides)
      box(g, trim, p + (s * (inner + outer)) / 2, spring / 2, z + depth / 2, thickness, spring, depth)
  }
  for (const s of sides) {
    const x = p + s * (radius + 0.066)
    box(g, trim, x, 0.131, 0.125, 0.183, 0.262, 0.16)
    box(g, trim, x, spring, 0.129, 0.21, 0.063, 0.176)
    box(g, trim, x, spring - 0.047, 0.124, 0.186, 0.031, 0.159)
  }
  box(g, brass, p, 0.004, 0.008, width, 0.008, 0.016)
}
function panel(g, r, start, end, halfLength) {
  const w = end - start
  if (w < 0.001) return
  const c = (start + end) / 2
  box(g, r.paint, c, H / 2, 0.043, w, H, 0.086)
  box(g, r.paint, c, 1.45, 0.043, w, 0.01, 0.086)
  const white = r === hall ? 0x94a18b : trim
  box(g, white, c, 0.487, 0.09, w, 0.975, 0.025)
  // End the projecting trim under the casing so it can't poke through
  // the jamb. At a room corner the rails run all the way to the wall.
  const left = start > -halfLength ? start + 0.1 : start
  const right = end < halfLength ? end - 0.1 : end
  for (const [y, h, d] of [
    [0.081, 0.162, 0.06],
    [0.176, 0.028, 0.07],
    [0.206, 0.03, 0.053],
    [0.931, 0.038, 0.05],
    [0.975, 0.05, 0.074],
    [1.012, 0.024, 0.064],
  ]) {
    if (right > left) box(g, white, (left + right) / 2, y, 0.085 + d * 0.5, right - left, h, d)
  }
  const n = Math.max(1, Math.round(w / 1.12))
  if (w / n > 0.45)
    for (let i = 0; i < n; i++) {
      const x = start + ((i + 0.5) * w) / n
      rect(g, white, x, 0.572, 0.112, w / n - 0.144, 0.59, 0.028, 0.026)
      rect(g, white, x, 0.572, 0.108, w / n - 0.212, 0.52, 0.011, 0.016)
      if (w / n > 0.72) {
        rect(g, r.paint, x, 2.244, 0.093, w / n - 0.156, 2.184, 0.027, 0.038)
        rect(g, r.paint, x, 2.244, 0.094, w / n - 0.246, 2.09, 0.015, 0.02)
      }
    }
}
function side(r, x, z, a, len, windows = []) {
  const g = group(r.fixed, x, 0, z, a),
    top = group(r.upper, x, 0, z, a)
  const horizontal = Math.abs(Math.sin(a)) < 0.1
  const holes = windows.map(([c, w]) => ({ p: c, w, window: true }))
  for (const door of r.doors) {
    if (door.alongZ === horizontal || Math.abs(door.wall - (horizontal ? z : x)) > 0.01) continue
    const p = horizontal ? (door.p - x) * Math.cos(a) : (z - door.p) * Math.sin(a)
    if (Math.abs(p) < len / 2)
      holes.push({ p, w: door.width, arch: door.arch, threshold: door.a === suite ? bronze : walnut })
  }
  let offset = -len / 2
  for (const { p, w, window, arch, threshold } of holes.sort((a, b) => a.p - b.p)) {
    panel(g, r, offset, p - w / 2, len / 2)
    if (window) windowUnit(g, p, w, r)
    else if (arch) archway(g, r.paint, p, w)
    else doorFrame(g, p, w, threshold)
    offset = p + w / 2
  }
  panel(g, r, offset, len / 2, len / 2)
  for (const [i, d] of [0.15, 0.123, 0.144, 0.185, 0.222, 0.237, 0.295, 0.31, 0.35].entries()) {
    const h = [0.024, 0.036, 0.025, 0.034, 0.035, 0.051, 0.033, 0.043, 0.04][i]
    box(top, trim, 0, 3.49 + i * 0.035, d * 0.5, len, h, d)
  }
  const count = Math.floor(len / 0.108)
  for (let i = 0; i < count; i++)
    box(top, trim, (i + 0.5 - count / 2) * 0.108, 3.598, 0.18, 0.055, 0.07, 0.085)
}
export function shell(r) {
  const { outline, windows = {} } = r
  const floor = r === bath ? stone : finish(0xd0a47b, 0.56, 1)
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
  const slab = (depth) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateX(-pi / 2)
  surface(r.fixed, floor, slab(0.152), 0, -0.152)
  surface(r.upper, trim, slab(0.132), 0, H)
  for (const [i, [x, z]] of outline.entries()) {
    const [u, v] = outline[(i + 1) % outline.length]
    const a = Math.atan2(z - v, u - x)
    const direction = x === u ? (z < v ? 'east' : 'west') : x < u ? 'north' : 'south'
    side(r, (x + u) / 2, (z + v) / 2, a, Math.hypot(x - u, z - v), windows[direction])
  }
}
export function rose(g, x, z) {
  for (const [r, h] of [
    [0.82, 0.028],
    [0.742, 0.045],
    [0.42, 0.07],
    [0.35, 0.084],
    [0.24, 0.11],
    [0.18, 0.14],
  ]) {
    cyl(g, ivory, x, H - h * 0.5, z, r, h, r, 64)
    ring(g, ivory, x, H - h, z, r, 0.016, 64)
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * pi) / 18
    ball(
      g,
      ivory,
      x + 0.556 * Math.sin(a),
      H - 0.048,
      z + 0.556 * Math.cos(a),
      0.044,
      0.04,
      0.146,
    ).rotation.y = a
  }
}
export function lantern(g, x, z, y, scale = 1) {
  const p = group(g, x, y, z)
  const radius = scale * 0.332
  rod(p, bronze, [0, 0, 0], [0, H - y, 0], 0.012)
  cyl(p, bronze, 0, H - y - 0.118, 0, 0.113, 0.085, 0.091)
  const silk = lit(0xffc67c, 2.12)
  const profile = []
  for (let i = 0; i <= 28; i++) {
    const a = -1.37 + (i * 2.74) / 28
    const h = radius * 0.95 * Math.sin(a),
      r = radius * Math.pow(Math.cos(a), 0.68)
    profile.push([r, h])
    if (i % 2 === 0) ring(p, lit(0xeeae6c, 0.74), 0, h, 0, r, 0.0036)
  }
  turn(p, silk, 0, 0, 0, profile, 56)
  for (const s of sides) {
    cyl(p, bronze, 0, s * radius * 0.945, 0, radius * 0.38, 0.027)
    cyl(p, brass, 0, s * radius, 0, radius * 0.27, 0.022)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4
    const rib = group(p, 0, 0, 0, a)
    for (let j = 2; j < profile.length; j += 2) {
      const [r1, h1] = profile[j - 2],
        [r2, h2] = profile[j]
      rod(rib, bronze, [r1, h1, 0], [r2, h2, 0], 0.003, 0.003, 6)
    }
  }
  ball(p, brass, 0, -radius - 0.049, 0, 0.026)
  cyl(p, 0x991a10, 0, -radius - 0.13, 0, 0.011, 0.125, 0.024)
  light(p, 0, 0, 0, scale * 4.05, 0xffc181)
}
