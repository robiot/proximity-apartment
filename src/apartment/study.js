import { books, vase } from './furniture.js'
import { taskLamp } from './lighting.js'
import { art } from './interior.js'
import {
  ball,
  box,
  brass,
  bronze,
  choose,
  cyl,
  dark,
  ebony,
  finish,
  group,
  ivory,
  light,
  lit,
  movable,
  pair,
  pi,
  random,
  ring,
  rod,
  sides,
  walnut,
  wood,
} from './model.js'

function watercolours(desk) {
  const sketch = group(desk, -0.081, 0.827, 0.044, -0.118)
  box(sketch, dark, 0, 0.012, 0, 0.335, 0.022, 0.271)
  box(sketch, ivory, 0, 0.027, 0, 0.33, 0.014, 0.258)
  box(sketch, finish(0xffefdd, 0, 6), 0, 0.036, 0, 0.282, 0.004, 0.197)
  const palette = group(desk, 0.278, 0.826, 0.066, 0.13)
  box(palette, ivory, 0, 0.015, 0, 0.232, 0.031, 0.127, 0.015)
  const paints = [0x863326, 0xde7b41, 0xffbb47, 0x294639, 0x1d5257, 0x25324a, 0x805636, 0x261a24]
  paints.forEach((paint, i) =>
    cyl(palette, paint, ((i % 4) - 1.5) * 0.052, 0.032, i < 4 ? -0.028 : 0.028, 0.021, 0.006),
  )
  const pot = group(desk, 0.526, 0.826, -0.082)
  cyl(pot, 0x486762, 0.071, 0.069, 0, 0.071, 0.138, 0.059)
  for (let i = 0; i < 6; i++) {
    const tip = [0.071 + (i - 2.5) * 0.038, 0.254 + random() * 0.102, 0.065 - random() * 0.13]
    rod(pot, i % 2 ? dark : walnut, [0.071, 0.029, 0], tip, 0.005, 0.008)
    ball(pot, i % 2 ? bronze : ebony, ...tip, 0.009, 0.029, 0.009)
  }
}
function astronomy(desk) {
  const globe = group(desk, 0.487, 0.826, -0.051)
  cyl(globe, dark, 0, 0.016, 0, 0.113, 0.032)
  cyl(globe, bronze, 0, 0.085, 0, 0.013, 0.142)
  ring(globe, brass, 0, 0.269, 0, 0.174, 0.007).rotation.x = 0
  const sky = group(globe, 0, 0.269)
  sky.rotation.z = 0.44
  ball(sky, finish(0x233857, 0.29), 0, 0, 0, 0.15)
  for (const y of [-0.072, 0, 0.072]) ring(sky, brass, 0, y, 0, Math.sqrt(0.15 ** 2 - y * y), 0.0016)
  for (let i = 0; i < 55; i++) {
    const a = 2 * pi * random(),
      y = random() * 0.264 - 0.132,
      r = Math.sqrt(0.15 ** 2 - y * y)
    ball(sky, ivory, r * Math.sin(a), y, r * Math.cos(a), 0.003)
  }
  books(desk, -0.13, 0.826, -0.11, 2)
  for (const s of sides) {
    const page = group(desk, s * 0.105, 0.827, 0.139)
    box(page, ivory, 0, 0.016, 0, 0.209, 0.031, 0.212, 0.007)
    for (let i = 0; i < 9; i++) box(page, 0x817b70, 0, 0.033, -0.075 + i * 0.018, 0.145, 0.001, 0.002)
  }
  rod(desk, ebony, [0.224, 0.838, 0.17], [0.305, 0.838, 0.019], 0.006)
}

export function study(r, jade, frame, mat) {
  const a = jade ? -pi / 2 : pi / 2
  const x = jade ? r.x2 : r.x1
  const z = r.z + 0.655
  const desk = movable(
    r,
    jade ? 'Art desk' : 'Writing desk',
    x + (jade ? -0.516 : 0.516),
    z,
    1.548,
    0.66,
    a,
  )
  pair(desk, frame, 1.36, 0.51, 0.772, 0.024, 0.039)
  box(desk, frame, 0, 0.771, 0, 1.548, 0.105, 0.659, 0.027)
  taskLamp(desk, -0.582, 0.825, -0.092)
  if (jade) watercolours(desk)
  else astronomy(desk)
  const chair = group(desk, 0, 0, 0.501)
  pair(chair, frame, 0.361, 0.335, 0.42, 0.022, 0.034)
  box(chair, mat, 0, 0.436, 0, 0.484, 0.141, 0.451, 0.064)
  for (const s of sides) rod(chair, frame, [s * 0.19, 0.443, 0.188], [s * 0.19, 0.898, 0.264], 0.025)
  box(chair, frame, 0, 0.791, 0.251, 0.461, 0.236, 0.051, 0.023)
  const wall = group(r.fixed, x, 0, z, a)
  art(wall, 0, 2.176, 0.18, 1.139, 1.397, jade ? 6 : 7)
  bookcase(group(r.fixed, x, 0, r.z1 + 1.474, a), frame)
  return desk
}

export function bookcase(shelf, frame) {
  box(shelf, dark, 0, 1.461, 0.182, 1.062, 2.913, 0.054)
  for (const s of sides) box(shelf, frame, 0.517 * s, 1.461, 0.326, 0.054, 2.916, 0.354)
  for (let i = 0; i < 7; i++) {
    const y = 0.107 + 0.462 * i
    box(shelf, frame, 0, y, 0.337, 1.031, 0.037, 0.373)
    if (i === 6) continue
    if (i === 3 || i === 5) {
      box(shelf, lit(0xffba70, 1.4), 0, y + 0.437, 0.477, 0.922, 0.009, 0.021)
      light(shelf, 0, y + 0.378, 0.536, 0.252, 0xffbc71, 3)
      if (i === 3) vase(shelf, 0.239, y + 0.021, 0.333, 0.321, ivory)
      else books(shelf, 0.216, y + 0.021, 0.363, 4)
    }
    const count = i === 3 || i === 5 ? 6 : 13
    for (let j = 0; j < count; j++) {
      const h = 0.218 + random() * 0.163
      const x = -0.439 + j * 0.068
      box(
        shelf,
        choose([0x29464a, 0x823929, 0xab7246, 0xe1c585, 0x704532, 0x505443]),
        x,
        y + 0.02 + h / 2,
        0.348,
        0.061,
        h,
        0.211,
      )
      box(shelf, brass, x, y + h - 0.034, 0.455, 0.045, 0.009, 0.006)
    }
  }
}

// Two adjustable bays on slim wall standards. Leave space on the shelves
// between the runs of books for personal objects.
export function wallStorage(r) {
  const { z, width, depth } = r.shelves
  const g = group(r.fixed, r.x1, 0, z, pi / 2)
  const oak = wood(0xbb8a5b)
  const enamel = finish(0xf3e8d5, 0.17)
  const widthPerBay = width / 2
  for (const i of [-1, 0, 1]) {
    const x = i * (widthPerBay - 0.035)
    box(g, bronze, x, 1.584, 0.158, 0.032, 2.244, 0.044, 0.005)
    for (let j = 0; j < 21; j++) box(g, dark, x, 0.642 + j * 0.097, 0.182, 0.009, 0.026, 0.005)
  }
  box(g, oak, 0, 0.384, 0.292, width, 0.418, 0.304, 0.007)
  for (const s of sides) {
    const x = (s * widthPerBay) / 2
    box(g, enamel, x, 0.382, depth, widthPerBay - 0.015, 0.373, 0.025, 0.007)
    box(g, bronze, x, 0.476, depth + 0.028, 0.145, 0.016, 0.037, 0.006)
  }
  for (const [i, y] of [0.6, 1.036, 1.472, 1.908, 2.344].entries()) {
    box(g, oak, 0, y - 0.015, 0.302, width, 0.03, 0.284, 0.004)
    if (i > 0) {
      for (const s of [-1, 0, 1])
        box(g, bronze, s * (widthPerBay - 0.035), y - 0.049, 0.289, 0.023, 0.039, 0.243)
    }
    if (i === 2 || i === 4) {
      box(g, lit(0xffce8d, 1.6), 0, y - 0.033, 0.396, width - 0.128, 0.006, 0.012)
      light(g, 0, y - 0.088, 0.47, 0.315, 0xffd39b, 3)
    }
    if (i === 4) break
    const start = [-0.807, 0.154, -0.552, -0.815][i]
    for (let j = 0; j < [13, 10, 8, 7][i]; j++) {
      const x = start + 0.065 * j
      const h = 0.228 + random() * 0.13
      const cover = choose([0x303f40, 0xa35337, 0x303433, 0xe3d3ab, 0x883729, 0x626f5b])
      box(g, cover, x, y + h / 2, 0.312, 0.059, h, 0.208)
      box(g, ivory, x, y + h, 0.309, 0.045, 0.002, 0.182)
      for (const dy of [0.032, h - 0.045, h - 0.066])
        box(g, brass, x, y + dy, 0.418, 0.044, 0.006, 0.003)
    }
  }
  books(g, 0.536, 0.601, 0.315, 4)
  vase(g, -0.506, 1.036, 0.311, 0.331, enamel)
  vase(g, -0.219, 1.036, 0.304, 0.187, 0x344d46)
  box(g, dark, 0.446, 1.49, 0.321, 0.296, 0.036, 0.19)
  ring(g, brass, 0.446, 1.665, 0.32, 0.149, 0.012).rotation.x = 0
  ball(g, 0x804030, 0.446, 1.577, 0.323, 0.061)
  books(g, 0.541, 1.909, 0.306, 3)
  for (const s of sides) {
    const x = 0.164 + s * 0.179
    box(g, enamel, x, 2.474, 0.297, 0.336, 0.26, 0.278, 0.009)
    box(g, bronze, x, 2.475, 0.438, 0.105, 0.056, 0.009)
    box(g, ivory, x, 2.475, 0.445, 0.086, 0.037, 0.008)
  }
}
