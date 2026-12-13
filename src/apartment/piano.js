import * as T from 'three'
import {
  box,
  group,
  cyl,
  rod,
  ball,
  pair,
  slab,
  black,
  bronze,
  brass,
  ebony,
  finish,
  movable,
  pi,
  sides,
  random,
} from './model.js'

export function piano(room) {
  const piece = movable(room, 'Grand piano', -2.28, -1.55, 1.57, 2.72, -0.23)
  const p = group(piece, 0, 0, 0.435)
  const gold = finish(0xc38c41, 0.56, 0, 0.52)
  const body = new T.Shape()
  body.moveTo(-0.76, -0.22)
  body.lineTo(-0.76, 1.37)
  body.bezierCurveTo(-0.75, 2.1, -0.06, 2.13, 0.22, 1.76)
  body.bezierCurveTo(0.43, 1.5, 0.19, 1.16, 0.64, 0.87)
  body.bezierCurveTo(0.78, 0.78, 0.76, 0.61, 0.76, 0.48)
  body.lineTo(0.76, -0.22)
  body.closePath()
  slab(p, black, body, 0.664, 0.286, 0.014)
  slab(p, brass, body, 0.943, 0.011)
  const plate = group(p, 0, 0.962, 0)
  plate.scale.set(0.926, 1, 0.952)
  slab(plate, gold, body, 0, 0.008)
  for (let i = 0; i < 50; i++) {
    const x = i * 0.025 - 0.62,
      end = i < 26 ? 1.32 + 0.34 * Math.sin(i * 0.12) : 0.78
    rod(p, bronze, [x, 0.977, -0.3], [x - 0.035, 0.977, -end], 0.002)
  }
  for (let i = 0; i < 4; i++)
    box(p, brass, -0.62 + i * 0.32, 0.994, i < 3 ? -1 : -0.617, 0.044, 0.022, i < 3 ? 1.26 : 0.63, 0.006)
  const lid = group(p, -0.763, 0.987, -0.012)
  lid.rotation.z = 0.564
  const cover = group(lid, 0.76, 0, 0)
  slab(cover, black, body, 0, 0.044, 0.009).userData.noShade = true
  box(cover, black, 0, 0.065, 0.074, 1.516, 0.043, 0.339, 0.012)
  box(cover, bronze, 0, 0.084, -0.101, 1.45, 0.009, 0.012)
  rod(p, ebony, [0.683, 0.967, -0.663], [0.38, 1.693, -0.656], 0.016, 0.013)
  for (const s of sides) {
    box(p, black, s * 0.704, 0.765, 0.267, 0.104, 0.22, 0.438, 0.016)
    box(p, brass, s * 0.701, 0.766, 0.485, 0.099, 0.006, 0.005)
  }
  box(p, black, 0, 0.687, 0.354, 1.512, 0.09, 0.31, 0.014)
  box(p, black, 0, 0.88, 0.214, 1.48, 0.235, 0.067, 0.015)
  box(p, brass, 0, 0.984, 0.251, 1.34, 0.005, 0.006)
  box(p, 0x8b1b16, 0, 0.756, 0.253, 1.32, 0.011, 0.016)
  for (let i = 0; i < 52; i++) {
    const x = (i - 25.5) * 0.025
    box(p, finish(0xf5dbb3, 0, 0, 0, 0.07), x, 0.739, 0.357, 0.024, 0.033, 0.216)
    if (![1, 4].includes(i % 7) && i < 51) box(p, ebony, x + 0.0125, 0.767, 0.318, 0.013, 0.023, 0.131)
  }
  for (let i = 0; i < 11; i++) box(p, brass, (i - 5) * 0.014, 0.883, 0.249, 0.008, 0.015, 0.003)
  ball(p, brass, 0, 0.921, 0.25, 0.018, 0.018, 0.004)
  const stand = group(p, 0, 1.003, -0.249)
  stand.rotation.x = -0.29
  box(stand, black, 0, 0.147, 0, 0.723, 0.315, 0.038, 0.016)
  box(stand, black, 0, 0, 0.04, 0.79, 0.027, 0.119, 0.009)
  for (const s of sides) {
    const page = group(stand, s * 0.15, 0.008, 0.045, s * 0.09)
    box(page, finish(0xfff3d3, 0, 0, 0, 0.06), 0, 0.177, 0, 0.298, 0.345, 0.012)
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 5; j++)
        box(page, 0x4a3930, 0, 0.046 + 0.04 * i + j * 0.0038, 0.007, 0.242, 0.001, 0.001)
      for (let j = 0; j < 11; j++)
        box(
          page,
          0x30221f,
          (j - 5) * 0.021,
          0.046 + 0.04 * i + random() * 0.018,
          0.008,
          0.004,
          0.011,
          0.002,
        )
    }
  }
  for (const [x, z] of [
    [-0.648, 0.283],
    [0.648, 0.283],
    [-0.29, -1.58],
  ]) {
    cyl(p, black, x, 0.61, z, 0.122, 0.112, 0.089, 4).rotation.y = pi / 4
    cyl(p, black, x, 0.343, z, 0.074, 0.542, 0.042, 4).rotation.y = pi / 4
    cyl(p, brass, x, 0.09, z, 0.052, 0.065, 0.047, 4).rotation.y = pi / 4
    cyl(p, bronze, x, 0.039, z, 0.035, 0.061, 0.035).rotation.x = pi / 2
  }
  for (const s of sides) rod(p, black, [0.067 * s, 0.125, -0.034], [0.081 * s, 0.681, -0.034], 0.017)
  box(p, black, 0, 0.112, 0, 0.277, 0.058, 0.139, 0.017)
  for (let i = -1; i <= 1; i++) box(p, brass, i * 0.063, 0.091, 0.107, 0.031, 0.022, 0.172, 0.009)
  const bench = group(p, 0, 0, 0.948)
  pair(bench, black, 0.515, 0.286, 0.424, 0.026, 0.038)
  box(bench, black, 0, 0.395, 0, 0.616, 0.093, 0.37, 0.015)
  box(bench, ebony, 0, 0.473, 0, 0.634, 0.098, 0.388, 0.042)
  for (const s of sides)
    for (let i = -2; i <= 2; i++) cyl(bench, black, i * 0.104, 0.522, s * 0.071, 0.01, 0.005)
}
