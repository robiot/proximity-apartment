import { H } from './layout.js'
import {
  arc,
  ball,
  brass,
  bronze,
  cyl,
  ebony,
  finish,
  group,
  light,
  lit,
  pi,
  ring,
  rod,
  turn,
} from './model.js'

const opal = lit(0xffe4b8, 2.02)
const green = finish(0x254a40, 0.49, 0, 0.18)
const porcelain = finish(0xf7e7cd, 0.35)
const silk = lit(0xffd394, 1.73)

function suspension(g, x, y, z, stem = bronze) {
  const p = group(g, x, y, z)
  const drop = H - y
  cyl(p, bronze, 0, drop - 0.084, 0, 0.112, 0.168, 0.087)
  cyl(p, brass, 0, drop - 0.17, 0, 0.091, 0.019)
  cyl(p, stem, 0, drop / 2, 0, 0.011, drop)
  return p
}

export function opalPendant(g, x, z, y, power) {
  const p = suspension(g, x, y, z)
  turn(
    p,
    opal,
    0,
    0,
    0,
    [
      [0, -0.193],
      [0.078, -0.187],
      [0.139, -0.166],
      [0.168, -0.125],
      [0.174, -0.074],
      [0.232, -0.041],
      [0.248, 0],
      [0.239, 0.054],
      [0.205, 0.089],
      [0.128, 0.148],
      [0.104, 0.182],
      [0.104, 0.204],
    ],
    48,
  )
  cyl(p, bronze, 0, 0.221, 0, 0.112, 0.064, 0.117)
  cyl(p, brass, 0, 0.269, 0, 0.04, 0.041, 0.102)
  ring(p, brass, 0, 0.193, 0, 0.119, 0.007)
  ring(p, bronze, 0, 0, 0, 0.248, 0.006)
  light(p, 0, -0.131, 0, power, 0xffd9a8)
}

// Curved arms in the bedroom and a shorter, three-globe fitting in the hall.
export function chandelier(g, x, z, large) {
  const p = suspension(g, x, large ? 2.709 : 2.657, z)
  const count = large ? 5 : 3
  const span = large ? 0.492 : 0.31
  cyl(p, bronze, 0, 0.087, 0, 0.051, 0.246, 0.084)
  cyl(p, brass, 0, -0.045, 0, 0.104, 0.033)
  ball(p, bronze, 0, -0.094, 0, 0.049, 0.061, 0.049)
  for (let i = 0; i < count; i++) {
    const arm = group(p, 0, 0, 0, (i * 2 * pi) / count + 0.33)
    arc(
      arm,
      brass,
      [
        [0, 0, 0],
        [span * 0.58, 0, 0],
        [span * 0.883, 0.028, 0],
        [span, 0.136, 0],
      ],
      0.012,
      16,
    )
    cyl(arm, bronze, span, 0.13, 0, 0.076, 0.052, 0.038)
    ring(arm, brass, span, 0.159, 0, 0.077, 0.006)
    ball(arm, opal, span, 0.263, 0, large ? 0.136 : 0.147)
  }
  light(p, 0, 0.162, 0, large ? 3.6 : 3.13, 0xffd3a3)
}

export function islandPendant(g, x, z) {
  const p = suspension(g, x, 2.221, z, ebony)
  cyl(p, brass, 0, 0.224, 0, 0.034, 0.16, 0.049)
  turn(
    p,
    green,
    0,
    0,
    0,
    [
      [0.244, 0],
      [0.24, 0.026],
      [0.138, 0.108],
      [0.094, 0.152],
      [0.076, 0.186],
      [0.051, 0.199],
      [0, 0.2],
    ],
    48,
  )
  ring(p, brass, 0, 0, 0, 0.241, 0.007)
  cyl(p, opal, 0, 0.004, 0, 0.23, 0.009)
  ball(p, opal, 0, 0.005, 0, 0.084, 0.064, 0.084)
  light(p, 0, -0.079, 0, 1.85, 0xffdb9b, 3)
}

export function diningPendant(g, x, z) {
  const p = suspension(g, x, 2.201, z, ebony)
  cyl(p, brass, 0, 0.216, 0, 0.049, 0.213)
  ball(p, opal, 0, 0, 0, 0.178, 0.186, 0.178)
  for (const [radius, y] of [
    [0.461, 0.048],
    [0.319, -0.055],
    [0.217, -0.139],
  ]) {
    turn(
      p,
      porcelain,
      0,
      y,
      0,
      [
        [radius, 0],
        [radius * 0.97, 0.032],
        [radius * 0.739, 0.101],
        [radius * 0.536, 0.14],
        [radius * 0.331, 0.154],
        [0, 0.16],
      ],
      56,
    )
    cyl(p, opal, 0, y + 0.01, 0, radius * 0.927, 0.017, radius * 0.982, 56)
    ring(p, brass, 0, y, 0, radius, 0.005, 56)
  }
  light(p, 0, -0.185, 0, 2.81, 0xffd4a1, 2)
}

function shade(p, y, r, h) {
  cyl(p, silk, 0, y, 0, r * 0.768, h, r, 64)
  for (let i = 0; i < 56; i++) {
    const a = (i * pi) / 28
    const arm = group(p, 0, y, 0, a)
    rod(arm, lit(0xf6ca8c, 1.04), [r, -h / 2, 0], [r * 0.768, h / 2, 0], 0.003, 0.003, 5)
  }
  ring(p, bronze, 0, y - h / 2, 0, r, 0.006, 64)
  ring(p, brass, 0, y + h / 2, 0, r * 0.768, 0.006, 64)
}

export function pleatedPendant(g, x, z, y, power) {
  const p = suspension(g, x, y, z)
  shade(p, 0, 0.424, 0.293)
  cyl(p, opal, 0, -0.15, 0, 0.401, 0.009, 0.401, 64)
  cyl(p, brass, 0, -0.16, 0, 0.063, 0.023, 0.048)
  ball(p, bronze, 0, -0.19, 0, 0.025)
  light(p, 0, -0.173, 0, power, 0xffcb8a, 2)
}

export function bedside(g, main) {
  const p = group(g, 0, 0.558, 0)
  if (main) {
    cyl(p, brass, 0, 0.013, 0, 0.103, 0.026, 0.119)
    turn(p, finish(0x5e372a, 0.38), 0, 0, 0, [
      [0.086, 0.022],
      [0.097, 0.046],
      [0.066, 0.102],
      [0.049, 0.177],
      [0.052, 0.248],
      [0.074, 0.29],
    ])
    cyl(p, brass, 0, 0.293, 0, 0.084, 0.023)
    ball(p, opal, 0, 0.376, 0, 0.189, 0.129, 0.189)
    ring(p, brass, 0, 0.374, 0, 0.189, 0.004)
    light(p, 0, 0.37, 0, 0.67, 0xffc284)
  } else {
    cyl(p, brass, 0, 0.016, 0, 0.121, 0.032)
    ball(p, green, 0, 0.139, 0, 0.104, 0.134, 0.104)
    cyl(p, brass, 0, 0.29, 0, 0.016, 0.136)
    shade(p, 0.408, 0.188, 0.211)
    light(p, 0, 0.381, 0, 0.81, 0xffbe78, 2)
  }
}

// Angled reading light for the chair, with a desk-sized version in the studies.
export function taskLamp(g, x, y, z, tall = false) {
  const p = group(g, x, y, z, tall ? pi / 2 : 0)
  const h = tall ? 1.587 : 0.423
  const radius = tall ? 0.194 : 0.108
  cyl(p, bronze, 0, 0.019, 0, radius * 0.9, 0.037, radius)
  cyl(p, brass, 0, h / 2, 0, 0.012, h, 0.015)
  ball(p, bronze, 0, h, 0, 0.027)
  const reach = tall ? -0.345 : 0.153
  rod(p, brass, [-reach * 0.31, h - 0.052, 0], [reach, h + 0.168, 0], 0.012)
  ball(p, bronze, -reach * 0.31, h - 0.052, 0, 0.023)
  const hood = group(p, reach, h + 0.168)
  hood.rotation.z = tall ? -0.43 : 0.317
  cyl(hood, brass, 0, -0.027, 0, 0.024, 0.092)
  cyl(hood, tall ? green : finish(0x81392a, 0.47), 0, -0.13, 0, 0.064, 0.167, 0.139)
  ring(hood, brass, 0, -0.212, 0, 0.14, 0.005)
  ball(hood, opal, 0, -0.211, 0, 0.126, 0.026, 0.126)
  light(hood, 0, -0.247, 0, tall ? 1.44 : 0.59, 0xffc888, 3)
}
