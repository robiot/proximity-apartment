import { PlaneGeometry, Shape, ShapeGeometry } from 'three'
import {
  arc,
  ball,
  box,
  brass,
  bronze,
  cyl,
  dark,
  ebony,
  fabric,
  finish,
  group,
  ivory,
  light,
  lit,
  movable,
  pi,
  rect,
  ring,
  rod,
  sides,
  surface,
  walnut,
  wood,
} from './model.js'
import { vase, branches, lowCabinet, books, rug, armchair, cushion } from './furniture.js'
import { bookcase } from './study.js'
import { art, rose } from './interior.js'
import { chandelier, opalPendant, taskLamp } from './lighting.js'

const leather = finish(0x763c26, 0.25)
const oak = wood(0xb17c52)
const railHeight = 2.054
function hanger(g, x, a) {
  const h = group(g, x, railHeight, 0.432, a)
  arc(
    h,
    brass,
    [
      [0, -0.111, 0],
      [0, -0.065, 0],
      [0.033, -0.03, 0],
      [0.021, 0.022, 0],
      [-0.02, 0.026, 0],
      [-0.035, -0.017, 0],
    ],
    0.004,
  )
  for (const s of sides) rod(h, oak, [0, -0.107, 0], [s * 0.204, -0.183, 0], 0.018, 0.012)
  rod(h, oak, [-0.205, -0.183, 0], [0.205, -0.183, 0], 0.008)
  return h
}
function coat(g, x, a, length, color) {
  const hangerGroup = hanger(g, x, a)
  const c = group(hangerGroup, 0, -0.107, 0)
  const wool = fabric(color)
  // A tailored silhouette, pinched at the waist with fuller folds at the hem.
  const form = new PlaneGeometry(1, 1, 60, 32)
  const points = form.attributes.position
  for (let i = 0; i < points.count; i++) {
    const angle = 2 * pi * points.getX(i)
    const t = 0.5 - points.getY(i)
    const waist = 0.037 * Math.exp(-(((t - 0.43) * 5) ** 2))
    const width = Math.min(0.093 + 1.45 * t, 0.218 - waist + 0.037 * t)
    const depth = 0.089 + t * 0.021 - waist * 0.4 + 0.009 * Math.sin(angle * 11 + t * 2)
    points.setXYZ(
      i,
      Math.sin(angle) * width,
      -t * length - 0.011 * Math.sin(angle * 7) * t,
      Math.cos(angle) * depth,
    )
  }
  form.computeVertexNormals()
  surface(c, wool, form)
  cyl(c, ebony, 0, -0.018, 0, 0.075, 0.008)
  const trim = fabric(color + 0x100e0a)
  for (const s of sides) {
    const arm = group(c, s * 0.187, -0.132, 0, s * 0.021)
    arm.rotation.z = s * 0.094
    cyl(arm, wool, 0, -0.287, 0.001, 0.071, 0.574, 0.051, 18)
    ball(arm, wool, 0, -0.006, 0, 0.071, 0.064, 0.071)
    cyl(arm, trim, 0, -0.543, 0.001, 0.054, 0.054, 0.056)
    ball(arm, bronze, 0.028 * s, -0.545, 0.047, 0.007)
    const lapel = new Shape()
    lapel.moveTo(0.054, 0.023)
    lapel.lineTo(0.133, -0.071)
    lapel.lineTo(0.091, -0.105)
    lapel.lineTo(0.144, -0.123)
    lapel.lineTo(0.012, -0.356)
    lapel.closePath()
    const fold = surface(c, trim, new ShapeGeometry(lapel), 0, 0, 0.107)
    fold.scale.x = s
    fold.rotation.y = s * 0.17
    box(c, trim, s * 0.109, -0.548, 0.086, 0.103, 0.029, 0.016, 0.006).rotation.z = s * 0.213
  }
  arc(
    c,
    wool,
    [
      [0, -0.32, 0.092],
      [0, -0.52, 0.098],
      [0, -length, 0.119],
    ],
    0.006,
  )
  for (let i = 0; i < 4; i++) ball(c, bronze, 0.028, -0.366 - i * 0.107, 0.105, 0.011, 0.011, 0.005)
}
function shoes(p, x, y, color, boots = false) {
  for (const s of sides) {
    const g = group(p, x + s * 0.064, y, 0.045, 0.047 * s)
    const sole = boots ? ebony : ivory
    box(g, sole, 0, 0.014, 0, 0.104, 0.027, 0.276, 0.012)
    ball(g, color, 0, 0.042, 0.046, 0.052, 0.038, 0.098)
    box(g, color, 0, 0.064, -0.048, 0.103, 0.091, 0.176, 0.044)
    if (boots) {
      cyl(g, color, 0, 0.158, -0.072, 0.062, 0.21, 0.057, 20).scale.z = 1.15
      cyl(g, ebony, 0, 0.264, -0.072, 0.052, 0.002).scale.z = 1.15
      box(g, leather, 0, 0.264, -0.134, 0.022, 0.044, 0.009)
    } else {
      ball(g, ebony, 0, 0.108, -0.084, 0.034, 0.005, 0.043)
      for (let j = 0; j < 4; j++)
        rod(
          g,
          ivory,
          [-0.032, 0.11 - j * 0.006, -0.011 + j * 0.016],
          [0.032, 0.11 - j * 0.006, -0.011 + j * 0.016],
          0.003,
        )
    }
  }
}
function bench(r, z) {
  const g = movable(r, 'Shoe bench', r.x1 + 0.425, z, 1.811, 0.48, pi / 2)
  for (const [y, h] of [
    [0.036, 0.046],
    [0.412, 0.04],
  ])
    box(g, dark, 0, y, 0, 1.81, h, 0.48, 0.008)
  for (const u of [-0.89, -0.453, 0, 0.449, 0.89]) box(g, walnut, u, 0.227, 0, 0.031, 0.359, 0.474)
  box(g, walnut, -0.217, 0.223, 0, 1.324, 0.021, 0.449)
  box(g, dark, 0, 0.209, -0.224, 1.78, 0.39, 0.032)
  box(g, fabric(0xb98258), 0, 0.476, 0, 1.791, 0.103, 0.467, 0.048)
  box(g, lit(0xffbf75, 1.5), 0, 0.388, 0.167, 1.765, 0.007, 0.012)
  cushion(g, fabric(0x7a3324), 0.566, 0.747, -0.072, 0.479, -0.17)
  cushion(g, fabric(0xe8cb95), 0.301, 0.709, -0.033, 0.391, 0.18)
  shoes(g, -0.663, 0.234, 0xe5cfaf)
  shoes(g, -0.22, 0.234, ebony)
  shoes(g, 0.217, 0.061, 0xa3704e)
  shoes(g, 0.669, 0.061, leather, true)
  light(g, 0, 0.146, 0.335, 0.186, 0xffc18a)
}
function wardrobe(g) {
  const closed = group(g, 1.265, 0, 0)
  closed.scale.x = 0.78
  box(closed, dark, 0, 1.18, 0.406, 0.824, 2.35, 0.584)
  for (const s of sides) {
    const x = s * 0.205
    box(closed, walnut, x, 1.19, 0.72, 0.403, 2.313, 0.053, 0.013)
    rect(closed, dark, x, 1.207, 0.75, 0.367, 2.221, 0.026)
    rect(closed, oak, x, 1.207, 0.752, 0.286, 2.14, 0.009)
    rod(closed, brass, [s * 0.058, 1.023, 0.797], [s * 0.058, 1.358, 0.797], 0.011)
    for (const y of [1.036, 1.345])
      rod(closed, brass, [s * 0.058, y, 0.749], [s * 0.058, y, 0.796], 0.01)
  }
  for (let i = 0; i < 6; i++) {
    const x = -0.729 + i * 0.421
    box(g, walnut, x, 2.676, 0.42, 0.414, 0.632, 0.604, 0.009)
    rect(g, dark, x, 2.676, 0.723, 0.378, 0.59, 0.02)
    ball(g, brass, x, 2.464, 0.737, 0.016)
  }
  box(g, dark, 0.332, 3.014, 0.42, 2.572, 0.053, 0.658, 0.01)
  box(g, bronze, 0.332, 3.05, 0.42, 2.611, 0.026, 0.664)
}
function scarf(g) {
  const scarf = group(g, 0.345, railHeight, 0.432)
  const wool = fabric(0xa24536)
  const cream = fabric(0xffe3b0)
  const folds = (x, y) => 0.016 * Math.sin(79 * x + y) + 0.009 * Math.sin(y * 8)
  // Two uneven ends looped around the rail, with woven stripes and fringe.
  for (const s of sides) {
    const end = group(scarf, 0, 0, 0.041 * s)
    const length = s < 0 ? 0.776 : 0.932
    const cloth = new PlaneGeometry(0.178, length, 32, 22)
    const pos = cloth.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i) - length / 2
      pos.setXYZ(i, x, y, folds(x, y))
    }
    cloth.computeVertexNormals()
    surface(end, wool, cloth)
    for (let i = 0; i < 22; i++) {
      const x = (i - 10.5) * 0.008
      const z = folds(x, -length)
      rod(end, i % 3 ? wool : cream, [x, -length, z], [x + 0.004, -length - 0.062, z + 0.008], 0.0028)
    }
    for (const dy of [0.049, 0.069, 0.123]) {
      const y = dy - length
      arc(
        end,
        cream,
        Array.from({ length: 25 }, (_, i) => {
          const x = (i - 12) * 0.00735
          return [x, y, folds(x, y) + 0.002]
        }),
        dy === 0.123 ? 0.009 : 0.004,
      )
    }
  }
  cyl(scarf, wool, 0, 0, 0, 0.043, 0.178).rotation.z = pi / 2
}
function hooks(g) {
  lowCabinet(group(g, 0, 0, 0.432), 1.82, 0.336, 0.566, 3)
  box(g, walnut, 0, 0.356, 0.426, 1.845, 0.04, 0.609, 0.008)
  const rack = group(g, 0, 0.377, 0.423)
  light(g, 0, 0.723, 0.846, 0.348, 0xffce90, 3)
  shoes(rack, -0.59, 0, leather, true)
  shoes(rack, -0.21, 0, ebony, true)
  shoes(rack, 0.179, 0, 0xba834e)
  shoes(rack, 0.557, 0, ivory)
  box(g, dark, 0, 1.338, 0.161, 1.86, 2.02, 0.048)
  for (let i = -22; i <= 22; i++) box(g, walnut, i * 0.041, 1.34, 0.198, 0.028, 1.93, 0.034, 0.005)
  for (const s of sides) box(g, walnut, s * 0.928, 1.18, 0.412, 0.039, 2.35, 0.568)
  rod(g, brass, [-0.915, railHeight, 0.432], [0.915, railHeight, 0.432], 0.016)
  box(g, walnut, 0, 2.192, 0.426, 1.87, 0.045, 0.594)
  box(g, lit(0xffd299, 2.37), 0, 2.163, 0.632, 1.78, 0.01, 0.016)
  for (const s of sides) {
    light(g, s * 0.452, 2.124, 0.712, 0.47, 0xffbe77, 3)
    const x = 0.63 + s * 0.144
    rod(g, brass, [x, 1.829, 0.186], [x, 1.829, 0.313], 0.009)
    rod(g, brass, [x, 1.829, 0.313], [x, 1.872, 0.344], 0.008)
    ball(g, brass, x, 1.872, 0.344, 0.014)
  }
  coat(g, -0.589, 0.47, 1.146, 0xbe8c56)
  coat(g, -0.032, 0.39, 0.846, 0x4a6458)
  scarf(g)
  hanger(g, 0.56, 1.21)
  hanger(g, 0.659, 1.24)
  const bag = group(g, 0.774, 1.203, 0.344)
  arc(
    bag,
    leather,
    [
      [-0.103, 0.079, 0],
      [-0.063, 0.403, 0],
      [0, 0.659, 0],
      [0.056, 0.409, 0],
      [0.085, 0.084, 0],
    ],
    0.011,
  )
  box(bag, leather, -0.018, 0, 0, 0.256, 0.203, 0.104, 0.042)
  box(bag, leather, -0.018, 0.043, 0.049, 0.256, 0.12, 0.038, 0.016)
  box(bag, brass, -0.018, 0, 0.074, 0.055, 0.032, 0.011, 0.004)
}
function keyShelf(r) {
  const g = group(r.fixed, r.x1, 0, r.z2 - 0.787, pi / 2)
  box(g, dark, 0, 0.938, 0.286, 0.811, 0.113, 0.281, 0.017)
  box(g, oak, 0, 0.997, 0.286, 0.83, 0.026, 0.293, 0.006)
  cyl(g, bronze, 0.148, 1.032, 0.296, 0.109, 0.041, 0.078)
  cyl(g, dark, 0.148, 1.054, 0.296, 0.099, 0.004)
  ring(g, brass, 0.137, 1.061, 0.298, 0.027, 0.004)
  for (const i of sides)
    box(g, brass, 0.17, 1.065, 0.298 + 0.018 * i, 0.075, 0.005, 0.012).rotation.y = i * 0.26
  vase(g, -0.211, 1.013, 0.294, 0.176, ivory)
  branches(g, -0.211, 1.155, 0.294, 0.348, true)
  const mirror = finish(0xe5dacf, 0.97, 0, 0.93)
  cyl(g, brass, 0, 1.756, 0.153, 0.395, 0.084, 0.395, 72).rotation.x = pi / 2
  cyl(g, mirror, 0, 1.756, 0.2, 0.376, 0.016, 0.376, 72).rotation.x = pi / 2
  light(g, 0, 2.295, 0.349, 0.42, 0xffbd79, 3)
}
function consoleMirror(r) {
  const wall = group(r.fixed, 3.75, 0, r.z1)
  const credenza = group(wall, 0, 0, 0.385)
  lowCabinet(credenza, 1.55, 0.83, 0.435, 3, dark)
  box(credenza, ivory, 0, 0.855, 0, 1.63, 0.061, 0.483, 0.018)
  books(credenza, 0.38, 0.887, 0, 3)
  vase(credenza, -0.469, 0.887, 0, 0.397, 0x335344)
  branches(credenza, -0.469, 1.21, 0, 0.81, true)
  const mirror = group(wall, 0, 2.04, 0.18)
  mirror.scale.y = 1.34
  cyl(mirror, brass, 0, 0, 0, 0.667, 0.067, 0.667, 80).rotation.x = pi / 2
  cyl(mirror, finish(0xb2b4a7, 0.99, 0, 0.9), 0, 0, 0.037, 0.632, 0.013, 0.632, 80).rotation.x = pi / 2
  ring(mirror, dark, 0, 0, 0.041, 0.642, 0.009, 80).rotation.x = 0
  for (const s of sides) {
    const x = s * 0.79
    box(wall, bronze, x, 2, 0.169, 0.079, 0.8, 0.09, 0.01)
    rod(wall, brass, [x, 1.79, 0.203], [x, 1.79, 0.36], 0.023)
    cyl(wall, lit(0xffdaa1, 2.4), x, 2.05, 0.359, 0.052, 0.546)
    for (const y of [1.77, 2.33]) cyl(wall, brass, x, y, 0.359, 0.058, 0.047)
    light(wall, x, 2.06, 0.421, 0.79, 0xffcd83)
  }
}

function chezTortoni(wall) {
  const frame = group(wall, 0, 1.928, 0.158)
  // Preserve the uncropped proportions of the museum scan.
  const w = 1.338
  const h = (w * 903) / 1200
  box(frame, dark, 0, 0, 0, w + 0.202, h + 0.202, 0.072)
  surface(frame, finish(0xffffff, 0, 14), new PlaneGeometry(w, h), 0, 0, 0.038)
  for (const [material, border, thickness, depth] of [
    [bronze, 0.094, 0.089, 0.017],
    [brass, 0.093, 0.014, 0.049],
    [dark, 0.069, 0.022, 0.028],
    [brass, 0.048, 0.011, 0.041],
    [ivory, 0.035, 0.016, 0.022],
    [brass, 0.019, 0.02, 0.029],
  ])
    rect(frame, material, 0, 0, 0.035 + depth / 2, w + 2 * border, h + 2 * border, thickness, depth)
  box(frame, bronze, 0, 0.729, 0, 0.114, 0.097, 0.094, 0.014)
  arc(
    frame,
    brass,
    [
      [0, 0.733, 0.013],
      [0, 0.795, 0.168],
      [0, 0.781, 0.367],
      [0, 0.728, 0.399],
    ],
    0.012,
  )
  rod(frame, brass, [-0.356, 0.728, 0.399], [0.356, 0.728, 0.399], 0.041, 0.041, 32)
  box(frame, lit(0xffedcd, 2.4), 0, 0.693, 0.389, 0.678, 0.016, 0.033)
  light(frame, 0, 0.665, 0.388, 0.62, 0xffe6c3, 3)
}

export function innerHall(r) {
  const entry = r.recess
  consoleMirror(r)
  rose(r.upper, r.x, r.z)
  chandelier(r.upper, r.x, r.z, false)
  const globe = group(r.upper, 5.83, 3.654, 4.82)
  cyl(globe, brass, 0, 0.071, 0, 0.17, 0.152, 0.14)
  ball(globe, lit(0xffe6ba, 1.65), 0, -0.053, 0, 0.226, 0.148, 0.226)
  light(globe, 0, -0.334, 0, 2.317, 0xffddae)
  opalPendant(r.upper, 8, 6.49, 3.093, 2.54)
  rug(r.fixed, r.x, 6.43, 3.18, 2.67, pi / 2, 0xffe6c9)
  rug(r.fixed, 7.99, 6.6, 3.92, 0.94, pi / 2, 0xd4b591)
  for (const z of [4.458, 5.523]) bookcase(group(r.fixed, r.x1, 0, z, pi / 2), walnut)
  armchair(r, 3.107, 6.826, -1.815, fabric(0x476358))
  const table = movable(r, 'Side table', 3.562, 7.523, 0.538, 0.538)
  cyl(table, walnut, 0, 0.051, 0, 0.176, 0.091, 0.199)
  cyl(table, brass, 0, 0.303, 0, 0.028, 0.487, 0.042)
  cyl(table, walnut, 0, 0.553, 0, 0.269, 0.05, 0.257, 56)
  books(table, 0, 0.579, 0, 2)
  const floorLamp = movable(r, 'Reading lamp', 3.57, 6.256, 0.505, 0.505)
  taskLamp(floorLamp, 0, 0, 0, true)
  chezTortoni(group(r.fixed, entry.x1, 0, entry.z - 0.18, -pi / 2))
  const east = group(r.fixed, r.x2, 0, 5.46, -pi / 2)
  art(east, 0, 1.969, 0.174, 1.591, 1.938, 7)
  light(east, 0, 3.19, 0.72, 1.02, 0xffc585, 3)
  const prints = group(r.fixed, entry.x2, 0, entry.z, pi / 2)
  for (const s of sides) art(prints, s * 0.508, 1.827, 0.179, 0.85, 1.135, s < 0 ? 6 : 8)
  light(prints, 0, 2.794, 0.635, 0.911, 0xffcb97, 3)
}

export function entrance(r) {
  const z = r.z - 0.298
  const g = group(r.fixed, r.x2, 0, z, -pi / 2)
  g.scale.z = 0.927
  wardrobe(g)
  hooks(g)
  for (const x of [-1.006, 1.68]) box(g, dark, x, 1.53, 0.435, 0.121, 3.06, 0.72)
  bench(r, r.z1 + 1.226)
  keyShelf(r)
  rug(r.fixed, r.frontDoor, r.z, 2.391, 1.26, pi / 2, 0xffd5a9)
  const wall = group(r.fixed, r.x1, 0, r.z1 + 1.226, pi / 2)
  art(wall, 0, 1.838, 0.175, 1.331, 1.121, 6)
  box(wall, bronze, 0, 2.534, 0.19, 0.124, 0.084, 0.119)
  rod(wall, brass, [0, 2.554, 0.191], [0, 2.602, 0.402], 0.016)
  box(wall, brass, 0, 2.587, 0.42, 0.644, 0.068, 0.077, 0.023)
  light(wall, 0, 2.52, 0.465, 0.544, 0xffcf8a, 3)
  rose(r.upper, r.frontDoor, r.z)
  opalPendant(r.upper, r.frontDoor, r.z, 2.966, 2.71)
  light(r.fixed, r.frontDoor, 2.153, r.z1 + 0.18, 1.38, 0xffedd4, 1)
  const door = group(r.fixed, r.frontDoor, 0, r.z2, pi)
  light(door, 0, 2.98, 0.81, 1.1, 0xffd49a, 3)
  box(door, dark, 0, 1.464, 0.126, 1.764, 2.928, 0.107)
  for (const s of sides) {
    const x = s * 0.393
    box(door, walnut, x, 1.426, 0.18, 0.778, 2.842, 0.059)
    for (const [y, h] of [
      [0.52, 0.744],
      [1.221, 0.444],
      [2.116, 1.224],
    ]) {
      rect(door, dark, x, y, 0.223, 0.638, h, 0.043)
      rect(door, oak, x, y, 0.231, 0.537, h - 0.107, 0.016)
    }
    box(door, dark, s * 0.822, 1.481, 0.19, 0.109, 2.965, 0.112)
    box(door, bronze, s * 0.075, 1.208, 0.226, 0.044, 0.237, 0.026)
    rod(door, brass, [s * 0.075, 1.215, 0.236], [s * 0.075, 1.215, 0.304], 0.012)
    rod(door, brass, [s * 0.075, 1.215, 0.302], [s * 0.224, 1.215, 0.302], 0.016)
  }
  box(door, walnut, 0, 2.91, 0.174, 1.821, 0.136, 0.166)
  box(door, oak, 0, 3.009, 0.202, 1.903, 0.075, 0.238)
  box(door, brass, 0, 0.012, 0.238, 1.634, 0.024, 0.124)
}

export function dressingRoom(r) {
  const camel = fabric(0xb48358)
  for (const side of sides) {
    const wall = group(r.fixed, r.x + (side * r.w) / 2, 0, r.z, (-side * pi) / 2)
    box(wall, dark, 0, 1.61, 0.178, 3.93, 3.22, 0.088)
    for (const y of [0.095, 2.346, 3.207]) box(wall, walnut, 0, y, 0.425, 3.99, 0.092, 0.608)
    for (let i = -2; i <= 2; i++) box(wall, walnut, i * 0.978, 1.62, 0.421, 0.047, 3.2, 0.584)
    for (let i = 0; i < 4; i++) {
      const bay = group(wall, (i - 1.5) * 0.978)
      box(bay, lit(0xffca7c, 2), 0, 2.293, 0.67, 0.9, 0.016, 0.02)
      light(bay, 0, 2.23, 0.75, 0.52, 0xffc987, 3)
      box(bay, i % 2 ? camel : ivory, 0, 2.59, 0.437, 0.722, 0.396, 0.452, 0.019)
      box(bay, bronze, 0, 2.61, 0.666, 0.169, 0.069, 0.012)
      box(bay, ivory, 0, 2.61, 0.675, 0.138, 0.046, 0.004)
      if (i === 1 || (side === 1 && i === 3)) {
        for (let j = 0; j < 5; j++) {
          const y = 0.552 + j * 0.379
          box(bay, walnut, 0, y, 0.428, 0.945, 0.036, 0.554)
          for (let k = 0; k < 3; k++)
            box(
              bay,
              fabric([0xe1c59e, 0x475b58, 0xc68265, 0xeee4cb][(i + j + k) % 4]),
              0,
              y + 0.063 + k * 0.085,
              0.46,
              0.537,
              0.088,
              0.381,
              0.043,
            )
        }
      } else {
        rod(bay, brass, [-0.459, railHeight, 0.432], [0.459, railHeight, 0.432], 0.014)
        for (let k = 0; k < 3; k++)
          coat(
            bay,
            (k - 1) * 0.27,
            1.27,
            0.89 + 0.107 * k,
            [0x3e443f, 0xb88c68, 0x7b3d30, 0xdbc6a3, 0x394657][(k + i + (side + 1)) % 5],
          )
        for (const y of [0.271, 0.551]) {
          box(bay, walnut, 0, y, 0.433, 0.902, 0.268, 0.551, 0.008)
          box(bay, brass, 0, y, 0.738, 0.136, 0.024, 0.06, 0.009)
        }
      }
      if (i === 1)
        for (const s of sides)
          shoes(group(bay, 0, 0, 0.412), s * 0.221, 0.143, s > 0 ? leather : ivory, s > 0)
    }
  }
  const end = group(r.fixed, r.x, 0, r.z2, pi)
  box(end, brass, 0, 1.56, 0.17, 1.161, 2.666, 0.072, 0.035)
  box(end, finish(0xb7b7ad, 0.988, 0, 0.95), 0, 1.56, 0.215, 1.095, 2.6, 0.025)
  rug(r.fixed, r.x, r.z, 3.43, 1.125, pi / 2)
  for (const s of sides) opalPendant(r.upper, r.x, r.z + s * 0.956, 3.29, 1.72)
}
