import * as T from 'three'
import {
  box,
  group,
  cyl,
  rod,
  ball,
  turn,
  bronze,
  brass,
  ebony,
  ivory,
  finish,
  movable,
  pi,
  sides,
  random,
  choose,
  walnut,
  lit,
  light,
  ring,
  rect,
  dark,
  fabric,
  arc,
  stone,
  red,
  surface,
} from './model.js'

const chalk = fabric(0xffeed0)
const leaf = new T.SphereGeometry(1, 7, 4)
export function rug(p, x, z, w, d, a = 0, shade = 0xffffff) {
  const g = group(p, x, 0, z, a)
  box(g, finish(shade, 0, 5), 0, 0.013, 0, w, 0.025, d)
  for (const s of sides)
    for (let i = 0; i < 135; i++)
      box(
        g,
        0xc9a573,
        s * (w * 0.5 + 0.02),
        0.009,
        (i / 135 - 0.5) * d,
        0.035 + random() * 0.062,
        0.006,
        0.012,
      )
}
export function books(p, x, y, z, n = 3) {
  for (let i = 0; i < n; i++) {
    const g = group(p, x, y + i * 0.042, z, random() * 0.34 - 0.17)
    box(g, choose([0x794037, 0xa27252, 0x393332, 0xdec4a4, 0x49412b]), 0, 0.021, 0, 0.312, 0.042, 0.233)
    box(g, ivory, 0.002, 0.021, 0.004, 0.302, 0.031, 0.234)
  }
}
export function vase(p, x, y, z, h, m = ebony) {
  const g = group(p, x, y, z)
  g.scale.setScalar(h)
  turn(g, m, 0, 0, 0, [
    [0.18, 0],
    [0.21, 0.02],
    [0.23, 0.087],
    [0.34, 0.36],
    [0.36, 0.512],
    [0.33, 0.67],
    [0.26, 0.755],
    [0.137, 0.811],
    [0.11, 0.875],
    [0.128, 1],
    [0.092, 1],
    [0.086, 0.87],
    [0, 0.82],
  ])
  ring(g, bronze, 0, 1, 0, 0.112, 0.008)
}
export function branches(p, x, y, z, scale, flowers = false) {
  const g = group(p, x, y, z)
  g.scale.setScalar(scale)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39,
      spread = 0.14 + random() * 0.33,
      h = 0.54 + random() * 0.5
    const stem = group(g, 0, 0, 0, a)
    const mid = [spread * 0.67, h * 0.54, 0.043],
      tip = [spread, h, 0.13]
    rod(stem, dark, [0, 0, 0], mid, 0.012, 0.007)
    rod(stem, dark, mid, tip, 0.007, 0.003)
    for (let j = 0; j < 7; j++) {
      const s = j % 2 ? 1 : -1,
        t = 0.22 + j * 0.125
      const point = [spread * t * (1.3 - 0.3 * t), t * h, 0.124 * t]
      const end = [
        point[0] + random() * 0.14 - 0.035,
        point[1] + random() * 0.114,
        point[2] + s * (random() * 0.14 + 0.05),
      ]
      rod(stem, walnut, point, end, 0.003, 0.0015, 5)
      for (let k = 0; k < 4; k++) {
        const pink = flowers && random() > 0.29
        const b = surface(
          stem,
          pink
            ? choose([0xffb6a5, 0xffd9ca, 0xd24631])
            : choose([0x61652e, 0x464c25, 0x7b8046, 0x253b21]),
          leaf,
          end[0] + random() * 0.083,
          end[1] + random() * 0.09,
          end[2] + random() * 0.07,
        )
        b.scale.set(...(pink ? [0.031, 0.022, 0.029] : [0.024, 0.065, 0.009]))
        b.rotation.set(random() * 2, random() * pi, random() * 2)
      }
    }
  }
}
export function tree(r, x, z) {
  const g = movable(r, 'Olive tree', x, z, 0.6, 0.6)
  turn(g, ebony, 0, 0, 0, [
    [0.21, 0],
    [0.31, 0.1],
    [0.34, 0.39],
    [0.29, 0.515],
    [0.294, 0.55],
    [0.254, 0.554],
    [0.25, 0.42],
    [0, 0.415],
  ])
  cyl(g, 0x39271a, 0, 0.471, 0, 0.272, 0.021)
  arc(
    g,
    walnut,
    [
      [0, 0.48, 0],
      [0.083, 0.87, 0],
      [-0.077, 1.39, 0.02],
      [-0.13, 1.86, -0.09],
    ],
    0.046,
  )
  branches(g, -0.071, 1.268, 0, 1.57)
  branches(g, 0.06, 1, 0, 0.99)
  light(g, 0, 0.612, 0.11, 0.43, 0xffba70)
}
export function lamp(p, x, y, z, h = 0.56) {
  const g = group(p, x, y, z)
  const r = h > 0.9 ? 0.252 : 0.174
  cyl(g, bronze, 0, 0.02, 0, r * 0.74, 0.04, r * 0.82)
  cyl(g, brass, 0, h * 0.422, 0, 0.012, h * 0.841)
  if (h < 0.9) vase(g, 0, 0.022, 0, h * 0.53, red)
  cyl(g, lit(0xffbe70, 2.38), 0, h - r * 0.69, 0, r * 0.72, r * 1.38, r, 48)
  for (const s of sides) ring(g, bronze, 0, h - r * 0.69 + s * r * 0.69, 0, s > 0 ? r * 0.72 : r, 0.006)
  light(g, 0, h - r * 0.7, 0, h > 0.9 ? 1.58 : 0.83, 0xff9a42, 2)
}
export function lowCabinet(g, w, h, d, panels = 2, m = walnut) {
  box(g, m, 0, h * 0.48, 0, w - 0.055, h * 0.94, d - 0.025)
  box(g, dark, 0, h - 0.024, 0, w, 0.048, d, 0.007)
  for (let i = 0; i < panels; i++) {
    const x = ((i + 0.5 - panels / 2) * (w - 0.046)) / panels
    box(g, m, x, h * 0.51, d / 2, (w - 0.046) / panels - 0.012, h - 0.13, 0.04)
    rect(g, dark, x, h * 0.51, d / 2 + 0.023, (w - 0.046) / panels - 0.064, h - 0.18, 0.017, 0.023)
    ball(g, brass, x, h * 0.68, d / 2 + 0.053, 0.021)
  }
}
export function cushion(g, m, x, y, z, size, a = 0) {
  const c = group(g, x, y, z, a)
  c.rotation.z = random() * 0.45 - 0.22
  c.rotation.x = -0.26
  const geo = new T.SphereGeometry(1, 32, 20),
    pos = geo.attributes.position
  const f = (v, e) => Math.sign(v) * Math.abs(v) ** e
  for (let i = 0; i < pos.count; i++) {
    const u = f(pos.getX(i), 0.46),
      v = f(pos.getY(i), 0.46),
      q = f(pos.getZ(i), 0.59)
    pos.setXYZ(
      i,
      u * 0.5 * (1 - 0.13 * q * q),
      v * 0.5 * (1 - 0.112 * q * q),
      q * (0.218 + 0.028 * Math.sin((u + v) * 8) * Math.pow(u, 4)),
    )
  }
  geo.computeVertexNormals()
  surface(c, m, geo).scale.setScalar(size)
}
export function armchair(r, x, z, a, m = chalk) {
  const g = movable(r, 'Lounge chair', x, z, 0.99, 0.97, a)
  cyl(g, dark, 0, 0.086, 0, 0.35, 0.127)
  cyl(g, m, 0, 0.252, 0, 0.45, 0.268, 0.44, 48)
  ball(g, m, 0, 0.39, 0.074, 0.426, 0.134, 0.397)
  const path = [],
    count = 60
  const geo = new T.PlaneGeometry(1, 1, count, 18)
  const positions = geo.attributes.position
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      theta = (t - 0.5) * 4.7,
      h = 0.678 + 0.235 * Math.sin(t * pi)
    for (let j = 0; j <= 18; j++) {
      const b = (j / 18) * 2 * pi
      const radius = 0.415 + 0.085 * Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.47
      const y =
        0.115 + (h - 0.115) * (0.5 + 0.5 * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.41)
      const pt = [radius * Math.sin(theta), y, -radius * Math.cos(theta)]
      positions.setXYZ(j * (count + 1) + i, ...pt)
      if (j === 4 && i % 2 === 0) path.push(pt)
    }
  }
  geo.computeVertexNormals()
  surface(g, m, geo).userData.noShade = true
  for (const s of sides) ball(g, m, s * 0.292, 0.394, 0.288, 0.086, 0.281, 0.086).rotation.y = s * 0.81
  arc(g, m, path, 0.009, 66)
}
export function teaTable(r, x, z) {
  const g = movable(r, 'Coffee table', x, z, 1.84, 1.02)
  box(g, walnut, 0, 0.212, 0, 1.56, 0.353, 0.76, 0.05)
  box(g, bronze, 0, 0.365, 0, 1.712, 0.04, 0.898, 0.014)
  box(g, stone, 0, 0.433, 0, 1.84, 0.124, 1.02, 0.044)
  books(g, -0.49, 0.495, -0.24, 3)
  vase(g, -0.276, 0.495, 0.17, 0.227)
  branches(g, -0.276, 0.691, 0.17, 0.43, true)
  const tray = group(g, 0.389, 0.496, 0.077, 0.12)
  box(tray, ebony, 0, 0.021, 0, 0.659, 0.042, 0.478, 0.014)
  for (const s of sides) box(tray, bronze, s * 0.318, 0.055, 0, 0.02, 0.044, 0.469)
  const teapot = group(tray, -0.103, 0.04, -0.044)
  ball(teapot, red, 0, 0.084, 0, 0.096, 0.079, 0.094)
  cyl(teapot, red, 0, 0.151, 0, 0.042, 0.029, 0.066)
  ball(teapot, brass, 0, 0.171, 0, 0.015)
  rod(teapot, red, [0.07, 0.068, 0], [0.152, 0.143, 0], 0.029, 0.014)
  ring(teapot, red, -0.093, 0.093, 0, 0.055, 0.009).rotation.x = 0
  for (const z of sides) {
    cyl(tray, ivory, 0.169, 0.079, z * 0.094, 0.041, 0.071, 0.024)
    cyl(tray, dark, 0.115, 0.114, z * 0.094, 0.033, 0.004).position.x = 0.169
  }
}
export function salonSeating(r) {
  rug(r.fixed, 0.644, 0.667, 4.86, 3.59, 0, 0xffebcd)
  armchair(r, 0.338, -1.594, -0.29)
  armchair(r, 2.088, -1.688, -0.67)
  const side = movable(r, 'Pedestal table', 1.282, -1.566, 0.458, 0.458)
  turn(side, bronze, 0, 0, 0, [
    [0.182, 0],
    [0.192, 0.028],
    [0.107, 0.082],
    [0.036, 0.163],
    [0.034, 0.47],
    [0.136, 0.534],
    [0.151, 0.55],
  ])
  cyl(side, ebony, 0, 0.567, 0, 0.23, 0.035)
  vase(side, 0, 0.585, 0, 0.225, ivory)
  teaTable(r, 0.188, 0.768)
  const fabricSofa = fabric(0xc7a482)
  couch(r, 2.35, 0.717, -pi / 2, fabricSofa)
  const foot = movable(r, 'Ottoman', -0.966, 2.324, 1.64, 0.9, -0.154)
  box(foot, dark, 0, 0.11, 0, 1.52, 0.14, 0.78, 0.07)
  box(foot, fabricSofa, 0, 0.296, 0, 1.642, 0.355, 0.894, 0.135)
}

export function couch(r, x, z, a, fabricSofa) {
  const sofa = movable(r, 'Sofa', x, z, 3.26, 1.07, a)
  box(sofa, dark, 0, 0.102, 0, 3.06, 0.145, 0.92, 0.057)
  box(sofa, fabricSofa, 0, 0.216, 0, 3.24, 0.217, 1.05, 0.086)
  box(sofa, fabricSofa, 0, 0.508, -0.41, 3.234, 0.722, 0.255, 0.119)
  for (const s of sides) box(sofa, fabricSofa, s * 1.513, 0.457, 0, 0.24, 0.545, 1.041, 0.106)
  for (let i = -1; i <= 1; i++) {
    box(sofa, fabricSofa, i * 0.928, 0.398, 0.104, 0.928, 0.225, 0.85, 0.084)
    box(sofa, fabricSofa, i * 0.928, 0.691, -0.236, 0.934, 0.58, 0.252, 0.111).rotation.x = -0.128
  }
  cushion(sofa, fabric(0x6f1c19), -1.062, 0.719, 0.022, 0.53, 0.32)
  cushion(sofa, chalk, -0.742, 0.664, 0.122, 0.42, 0.045)
  cushion(sofa, fabric(0x913324), 1.064, 0.706, 0.047, 0.476, -0.34)
  return sofa
}
