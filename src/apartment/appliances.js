import { ExtrudeGeometry, Path, Shape } from 'three'
import {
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
  pi,
  rect,
  ring,
  rod,
  sides,
  stone,
  surface,
  walnut,
  arc,
} from './model.js'
import { lowCabinet } from './furniture.js'

const steel = finish(0xb6b8b6, 0.62, 0, 0.48)
const glass = finish(0x152329, 0.88)
const ice = lit(0x95ecff, 1.21)
function pull(g, x, y, z, width) {
  for (const s of sides)
    rod(g, steel, [x + (s * width) / 2, y, z], [x + (s * width) / 2, y, z + 0.058], 0.012)
  rod(g, steel, [x - width / 2 - 0.016, y, z + 0.061], [x + width / 2 + 0.016, y, z + 0.061], 0.016)
}

export function refrigerator(work, paint) {
  const g = group(work, -2.766)
  box(g, paint, 0, 1.623, 0.472, 1.433, 3.246, 0.711)
  for (const s of sides) {
    lowCabinet(group(g, s * 0.336, 2.268, 0.521), 0.672, 0.943, 0.67, 1, paint)
    box(g, steel, s * 0.331, 1.453, 0.862, 0.653, 1.443, 0.108, 0.022)
    const x = s * 0.087
    for (const y of [0.961, 1.781]) rod(g, steel, [x, y, 0.913], [x, y, 0.987], 0.014)
    rod(g, steel, [x, 0.931, 0.987], [x, 1.81, 0.987], 0.021)
  }
  const water = group(g, -0.396, 1.425, 0.922)
  box(water, glass, 0, 0, 0, 0.289, 0.435, 0.032, 0.015)
  box(water, steel, 0, -0.186, 0.053, 0.271, 0.021, 0.119)
  cyl(water, steel, 0, 0.094, 0.055, 0.021, 0.059)
  for (let i = -1; i <= 1; i++) box(water, ice, i * 0.061, 0.16, 0.019, 0.023, 0.01, 0.008)
  box(g, steel, 0, 0.401, 0.862, 1.318, 0.641, 0.108, 0.016)
  pull(g, 0, 0.576, 0.916, 1.087)
  for (let i = 0; i < 4; i++) box(g, ebony, 0, 2.196 + i * 0.015, 0.831, 1.28, 0.008, 0.022)
  light(g, 0, 2.91, 1.336, 0.936, 0xffdfaa, 3)
}

export function islandUnits(g) {
  // Local +Z is the seating overhang. Keep the basin, drain and appliances
  // at the working edge, with the spout reaching back towards the cook.
  for (const [x, w] of [
    [-1.113, 1.09],
    [1.366, 0.58],
  ])
    lowCabinet(group(g, x, 0, 0, pi), w, 0.913, 1.021, 2, dark)
  const sinkX = 0.67
  const workEdge = -0.607
  const sinkZ = workEdge + 0.085 + 0.22
  const sink = group(g, sinkX, 0, sinkZ, pi)
  lowCabinet(group(g, sinkX, 0, 0, pi), 0.847, 0.766, 1.021, 2, dark)
  box(g, dark, 0, 0.463, 0.512, 3.315, 0.914, 0.061)
  box(g, dark, sinkX, 0.835, -0.541, 0.821, 0.159, 0.03)
  // Cut the bowl out of one continuous slab so no joints cross the worktop.
  const top = new Shape()
  top.moveTo(-1.745, workEdge)
  top.lineTo(-1.745, 0.811)
  top.lineTo(1.745, 0.811)
  top.lineTo(1.745, workEdge)
  top.closePath()
  const cutout = new Path()
  cutout.moveTo(sinkX - 0.347, sinkZ - 0.22)
  cutout.lineTo(sinkX + 0.347, sinkZ - 0.22)
  cutout.lineTo(sinkX + 0.347, sinkZ + 0.22)
  cutout.lineTo(sinkX - 0.347, sinkZ + 0.22)
  cutout.closePath()
  top.holes.push(cutout)
  const slab = new ExtrudeGeometry(top, {
    depth: 0.077,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  })
  surface(g, stone, slab, 0, 0.9945).rotation.x = pi / 2
  const rim = group(sink, 0, 1.001)
  rim.rotation.x = pi / 2
  rect(rim, steel, 0, 0, 0, 0.724, 0.47, 0.022, 0.006)
  for (const s of sides) {
    box(g, stone, s * 1.708, 0.491, 0.102, 0.079, 0.91, 1.409, 0.008)
    box(sink, steel, s * 0.344, 0.891, 0, 0.009, 0.219, 0.44)
    box(sink, steel, 0, 0.891, s * 0.216, 0.69, 0.219, 0.009)
  }
  box(sink, steel, 0, 0.782, 0, 0.693, 0.014, 0.44)
  cyl(sink, ebony, 0, 0.793, 0, 0.046, 0.008)
  ring(sink, steel, 0, 0.798, 0, 0.045, 0.006)
  cyl(sink, brass, 0, 1.05, -0.299, 0.038, 0.129)
  arc(
    sink,
    brass,
    [
      [0, 1.061, -0.299],
      [0, 1.317, -0.299],
      [0, 1.438, -0.229],
      [0, 1.44, -0.051],
      [0, 1.363, 0],
    ],
    0.021,
  )
  cyl(sink, bronze, 0, 1.325, 0, 0.031, 0.103)
  rod(sink, brass, [0.026, 1.071, -0.299], [0.112, 1.179, -0.299], 0.012)
  const dishwasher = group(g, -0.158, 0, -0.524, pi)
  box(dishwasher, steel, 0, 0.473, -0.309, 0.807, 0.876, 0.621, 0.014)
  box(dishwasher, ebony, 0, 0.831, 0.007, 0.784, 0.094, 0.021)
  pull(dishwasher, 0, 0.713, 0.014, 0.604)
  for (let i = 0; i < 5; i++)
    cyl(dishwasher, i === 2 ? ice : steel, -0.311 + i * 0.055, 0.836, 0.021, 0.011, 0.008).rotation.x =
      pi / 2
  box(dishwasher, ice, 0.268, 0.836, 0.021, 0.068, 0.018, 0.008)
}

// Tuck the stack against the far end of the vanity. All fronts, including
// the portholes and pulls, stay behind the stone counter's front edge.
export function laundry(wall, counterEnd) {
  const width = 0.71
  const g = group(wall, counterEnd + width / 2 + 0.005)
  box(g, walnut, 0, 1.58, 0.124, width, 3.16, 0.05)
  lowCabinet(group(g, 0, 2.246, 0.432), width, 0.943, 0.584, 2, walnut)
  for (const s of sides) box(g, walnut, s * 0.333, 1.123, 0.459, 0.044, 2.246, 0.672)
  box(g, dark, 0, 0.044, 0.433, 0.63, 0.088, 0.599)
  for (let j = 0; j < 2; j++) {
    const machine = group(g, 0, 0.513 + j * 0.854, 0.713)
    box(machine, ivory, 0, 0, -0.275, 0.604, 0.85, 0.55, 0.021)
    box(machine, steel, 0, 0.331, 0.005, 0.592, 0.125, 0.014)
    box(machine, glass, 0.164, 0.331, 0.017, 0.21, 0.076, 0.015, 0.007)
    box(machine, ice, 0.164, 0.333, 0.026, 0.068, 0.012, 0.003)
    if (j === 0) box(machine, ivory, -0.188, 0.331, 0.021, 0.164, 0.095, 0.021)
    for (const [rad, z, m] of [
      [0.053, 0.028, ebony],
      [0.044, 0.045, steel],
    ])
      cyl(machine, m, -0.018, 0.331, z, rad, 0.021).rotation.x = pi / 2
    for (const [rad, z, m] of [
      [0.251, 0.01, steel],
      [0.232, 0.029, ebony],
      [0.183, 0.044, glass],
    ])
      cyl(machine, m, 0, -0.048, z, rad, 0.032, rad, 64).rotation.x = pi / 2
    ring(machine, j ? bronze : steel, 0, -0.048, 0.063, 0.183, 0.011, 64).rotation.x = 0
    box(machine, steel, 0.211, -0.048, 0.059, 0.026, 0.111, 0.033, 0.011)
  }
  box(g, walnut, 0, 1.817, 0.465, 0.624, 0.04, 0.652)
  for (let i = 0; i < 3; i++)
    box(g, fabric(i === 1 ? 0x739182 : 0xffebc8), 0, 1.882 + i * 0.091, 0.562, 0.473, 0.09, 0.386, 0.044)
  light(g, 0, 2.21, 0.847, 0.489, 0xffddae, 3)
}
