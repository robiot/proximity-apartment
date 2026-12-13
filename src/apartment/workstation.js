import { PlaneGeometry, SphereGeometry } from 'three'
import {
  device,
  arc,
  ball,
  box,
  brass,
  bronze,
  cyl,
  dark,
  ebony,
  finish,
  group,
  ivory,
  light,
  lit,
  movable,
  pi,
  ring,
  rod,
  sides,
  surface,
  turn,
  walnut,
  wood,
} from './model.js'
import { books, vase } from './furniture.js'

const alloy = finish(0xe3e5e6, 0.45, 0, 0.37)
const graphite = finish(0x191b21, 0.25, 0, 0.34)
const glass = finish(0x08090c, 0.27)
const jade = finish(0x24463f, 0.28)
const leather = finish(0x6e3521, 0.17)
const height = 0.75

function keyboard(p, x, z, compact) {
  const board = group(p, x, 0, z)
  const width = compact ? 0.264 : 0.279,
    depth = compact ? 0.105 : 0.114
  box(board, compact ? graphite : alloy, 0, 0.003, 0, width, 0.006, depth, 0.003)
  for (let row = 0; row < 6; row++) {
    const units =
      row === 5
        ? [1, 1, 1, 1.3, 5.4, 1.3, 1, 1, 1, 1]
        : row === 0
          ? Array(14).fill(1)
          : [1 + row * 0.3, ...Array(12).fill(1), 2.5 - row * 0.3]
    const step = (width - 0.007) / units.reduce((a, b) => a + b, 0)
    let u = -width / 2 + 0.0035
    for (const n of units) {
      const w = n * step
      box(
        board,
        compact ? 0x37383b : ivory,
        u + w / 2,
        0.0074,
        (row - 2.5) * depth * 0.158,
        w - 0.002,
        0.0028,
        depth * 0.137,
      )
      u += w
    }
  }
}
function studioDisplay(p) {
  // Aluminium tilt stand and 62.3 cm wide housing, with the cable behind the upright.
  const g = group(p, 0, 0, -0.19)
  box(g, alloy, 0, 0.005, 0, 0.168, 0.01, 0.168, 0.004)
  box(g, alloy, 0, 0.147, -0.064, 0.133, 0.289, 0.014, 0.006).rotation.x = 0.075
  rod(g, alloy, [-0.067, 0.257, -0.037], [0.067, 0.257, -0.037], 0.026)
  const panel = group(g, 0, 0.297, 0)
  panel.rotation.x = -0.047
  box(panel, alloy, 0, 0, 0, 0.623, 0.362, 0.027, 0.009)
  box(panel, glass, 0, 0, 0.014, 0.621, 0.36, 0.002, 0.001)
  surface(panel, finish(0xffffff, 0, device.display), new PlaneGeometry(0.596, 0.335), 0, 0, 0.0153)
  ball(panel, graphite, 0, 0.174, 0.0154, 0.0036, 0.0036, 0.001)
  ball(panel, 0x355c91, 0, 0.174, 0.0164, 0.0014, 0.0014, 0.0003)
  light(g, 0, 0.252, 0.064, 0.067, 0x91c2ff)
}
function macbook(p) {
  const g = group(p, -0.514, 0, -0.044, 0.37)
  // A low, inclined notebook stand leaves the rear ports and hinge exposed.
  for (const s of sides) {
    box(g, graphite, s * 0.109, 0.006, 0, 0.026, 0.012, 0.202, 0.005)
    rod(g, alloy, [s * 0.109, 0.012, 0.069], [s * 0.109, 0.1, -0.065], 0.009)
    rod(g, alloy, [s * 0.109, 0.012, -0.077], [s * 0.109, 0.073, 0.041], 0.008)
  }
  const base = group(g, 0, 0.094, 0)
  base.rotation.x = 0.224
  box(base, alloy, 0, 0, 0, 0.3126, 0.012, 0.2212, 0.005)
  box(base, graphite, 0, 0.001, -0.105, 0.27, 0.009, 0.009, 0.003)
  keyboard(base, 0, -0.039, true)
  box(base, 0x7c7d81, 0, 0.0063, 0.061, 0.13, 0.001, 0.078)
  box(base, alloy, 0, 0.007, 0.061, 0.128, 0.001, 0.076)
  for (const s of sides) {
    for (let i = 0; i < 9; i++)
      box(base, 0x787c82, 0.143 * s, 0.0066, -0.085 + i * 0.011, 0.011, 0.001, 0.0095)
  }
  const lid = group(base, 0, 0.005, -0.107)
  lid.rotation.x = -0.478
  box(lid, alloy, 0, 0.106, 0, 0.3126, 0.217, 0.0045, 0.002)
  box(lid, glass, 0, 0.106, 0.0025, 0.311, 0.215, 0.001)
  surface(lid, finish(0xffffff, 0, device.laptop), new PlaneGeometry(0.302, 0.196), 0, 0.111, 0.0033)
  box(lid, glass, 0, 0.205, 0.0038, 0.031, 0.009, 0.001)
  arc(
    base,
    graphite,
    [
      [0.156, 0, -0.077],
      [0.176, 0, -0.085],
      [0.196, -0.075, -0.174],
      [0.39, -0.091, -0.19],
      [0.424, 0.017, -0.185],
    ],
    0.0027,
  )
}
function writingDesk(p) {
  const body = wood(0x774c32)
  box(p, body, 0, height - 0.024, 0, 1.96, 0.048, 0.8, 0.022)
  box(p, bronze, 0, 0.697, 0, 1.904, 0.012, 0.741, 0.006)
  box(p, dark, 0, 0.661, -0.018, 1.88, 0.062, 0.692, 0.016)
  // File drawers and fluted end panel.
  const cabinet = group(p, -0.707, 0, -0.012)
  box(cabinet, dark, 0, 0.061, 0, 0.359, 0.101, 0.562, 0.016)
  box(cabinet, body, 0, 0.365, 0, 0.432, 0.585, 0.654, 0.023)
  for (let i = 0; i < 3; i++) {
    const y = 0.177 + i * 0.182
    box(cabinet, dark, 0, y, 0.331, 0.408, 0.176, 0.029, 0.01)
    for (let j = -10; j <= 10; j++) box(cabinet, body, j * 0.019, y, 0.349, 0.014, 0.161, 0.009, 0.003)
    box(cabinet, brass, 0, y, 0.364, 0.14, 0.011, 0.018, 0.004)
  }
  for (const s of sides) {
    rod(p, dark, [0.894, 0.034, s * 0.326], [0.851, 0.648, s * 0.27], 0.024, 0.046, 24)
    cyl(p, bronze, 0.894, 0.024, s * 0.326, 0.025, 0.048, 0.026)
  }
  box(p, dark, 0.87, 0.174, 0, 0.035, 0.04, 0.584, 0.012)
  box(p, dark, 0, 0.564, -0.311, 1.69, 0.112, 0.046, 0.008)
  // Inset leather desk pad, wireless keyboard and mouse.
  const top = group(p, 0, height, 0)
  box(top, finish(0x212321, 0.09), 0.024, 0.002, 0.151, 0.78, 0.004, 0.36, 0.002)
  const pad = group(top, 0, 0.004, 0)
  keyboard(pad, 0, 0.152, false)
  ball(pad, ivory, 0.24, 0.021, 0.173, 0.03, 0.019, 0.058)
  ball(pad, graphite, 0.24, 0.009, 0.173, 0.029, 0.008, 0.058)
  studioDisplay(top)
  macbook(top)
  return top
}

function deskLamp(p) {
  const g = group(p, 0.72, 0, -0.206, -0.27)
  turn(g, bronze, 0, 0, 0, [
    [0.101, 0],
    [0.101, 0.011],
    [0.089, 0.019],
    [0.076, 0.035],
    [0.038, 0.044],
    [0.031, 0.062],
    [0.016, 0.074],
    [0.016, 0.32],
  ])
  for (const s of sides) {
    arc(
      g,
      brass,
      [
        [0, 0.295, 0],
        [0.127 * s, 0.301, 0],
        [0.158 * s, 0.334, 0],
        [0.158 * s, 0.426, 0],
        [0.129 * s, 0.426, 0],
      ],
      0.006,
    )
    ball(g, brass, 0.158 * s, 0.426, 0, 0.012)
  }
  box(g, finish(0x125844, 0.78), 0, 0.432, 0, 0.269, 0.128, 0.178, 0.06)
  box(g, brass, 0, 0.375, 0, 0.272, 0.012, 0.172, 0.006)
  box(g, lit(0xffe3a1, 2.2), 0, 0.368, 0, 0.259, 0.006, 0.157)
  rod(g, brass, [0.103, 0.369, 0.039], [0.103, 0.235, 0.039], 0.0012)
  ball(g, bronze, 0.103, 0.229, 0.039, 0.006)
  light(g, 0, 0.342, 0.046, 0.376, 0xffc276, 3)
}
function bonsai(p) {
  const g = group(p, -0.814, 0, -0.192)
  const pot = group(g)
  pot.scale.z = 0.67
  cyl(pot, jade, 0, 0.04, 0, 0.123, 0.08, 0.095)
  ring(pot, bronze, 0, 0.079, 0, 0.119, 0.005)
  cyl(pot, 0x33281b, 0, 0.081, 0, 0.115, 0.005)
  arc(
    g,
    dark,
    [
      [0.025, 0.08, 0],
      [0.012, 0.151, 0],
      [-0.046, 0.2, 0],
      [-0.02, 0.267, 0],
      [0.007, 0.335, -0.022],
    ],
    0.015,
  )
  const leaves = new SphereGeometry(1, 9, 6)
  const clusters = [
    [-0.096, 0.238, 0],
    [0.058, 0.279, 0.021],
    [-0.039, 0.333, -0.044],
    [0.011, 0.374, 0],
  ]
  for (const [x, y, z] of clusters) {
    rod(g, dark, [-0.024, y - 0.072, 0], [x, y, z], 0.008, 0.004)
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 26)
      const m = surface(
        g,
        [0x283b1f, 0x304d1c, 0x5b7738, 0x67854a][i % 4],
        leaves,
        x + 0.083 * r * Math.cos(a),
        y - 0.026 * r * r,
        z + 0.064 * r * Math.sin(a),
      )
      m.scale.set(0.026, 0.017, 0.02)
    }
  }
}
function accessories(p) {
  deskLamp(p)
  bonsai(p)
  const journal = group(p, 0.647, 0, 0.174, -0.16)
  for (const y of [0.004, 0.028]) box(journal, jade, 0, y, 0, 0.174, 0.006, 0.239, 0.003)
  box(journal, ivory, 0, 0.016, 0, 0.166, 0.019, 0.232)
  box(journal, bronze, 0.063, 0.032, 0, 0.006, 0.002, 0.238)
  rod(journal, ebony, [-0.05, 0.037, 0.069], [0.019, 0.037, -0.068], 0.005)
  rod(journal, brass, [-0.05, 0.037, 0.069], [-0.056, 0.037, 0.081], 0.005, 0.001)
  const cup = group(p, -0.709, 0, 0.229)
  cyl(cup, dark, 0, 0.005, 0, 0.073, 0.009)
  turn(cup, ivory, 0, 0.01, 0, [
    [0.031, 0],
    [0.042, 0.014],
    [0.046, 0.093],
    [0.041, 0.094],
    [0.037, 0.071],
    [0, 0.016],
  ])
  cyl(cup, 0x381d0e, 0, 0.089, 0, 0.04, 0.003)
  ring(cup, ivory, 0.048, 0.058, 0, 0.028, 0.006).rotation.x = 0
}
export function workstation(r) {
  const x = r.x1 + 1.925
  const desk = movable(r, 'Mac workstation', x, r.z2 - 0.58, 1.96, 0.8, pi)
  accessories(writingDesk(desk))
  const wall = group(r.fixed, x, 0, r.z2, pi)
  // Shallow ledges above the display leave the work surface clear.
  for (const y of [1.776, 2.281]) {
    box(wall, walnut, 0, y, 0.274, 2.02, 0.041, 0.311, 0.006)
    box(wall, brass, 0, y + 0.026, 0.419, 2.02, 0.017, 0.013)
    box(wall, lit(0xffcf90, 1.4), 0, y - 0.023, 0.376, 1.88, 0.009, 0.019)
    light(wall, 0, y - 0.079, 0.438, 0.231, 0xffd9a2, 3)
  }
  books(wall, 0.662, 1.797, 0.277, 3)
  vase(wall, -0.726, 1.797, 0.289, 0.252, jade)
  vase(wall, -0.484, 1.797, 0.28, 0.168, ivory)
  books(wall, -0.535, 2.303, 0.282, 5)
  const print = group(wall, 0.335, 2.306, 0.224)
  print.rotation.x = -0.124
  box(print, ivory, 0, 0.198, 0, 0.358, 0.396, 0.026)
  box(print, finish(0xffffff, 0, 7), 0, 0.198, 0.014, 0.298, 0.338, 0.004)
  return desk
}
export function deskChair(r, desk) {
  const g = movable(
    r,
    'Swivel chair',
    desk.position.x - 0.035,
    desk.position.z - 0.721,
    0.714,
    0.714,
    pi - 0.23,
  )
  const metal = finish(0x515356, 0.62, 0, 0.62)
  for (let i = 0; i < 5; i++) {
    const leg = group(g, 0, 0, 0, (i * 2 * pi) / 5)
    rod(leg, metal, [0, 0.153, 0], [0.305, 0.092, 0], 0.026, 0.014)
    cyl(leg, graphite, 0.305, 0.073, 0, 0.014, 0.051)
    for (const s of sides)
      cyl(leg, ebony, 0.307, 0.036, 0.014 * s, 0.036, 0.023, 0.036, 18).rotation.x = pi / 2
  }
  cyl(g, metal, 0, 0.221, 0, 0.036, 0.244)
  cyl(g, graphite, 0, 0.314, 0, 0.025, 0.179)
  box(g, walnut, 0, 0.397, 0, 0.535, 0.062, 0.491, 0.031)
  box(g, leather, 0, 0.459, -0.004, 0.535, 0.113, 0.501, 0.055)
  for (const s of sides) {
    arc(
      g,
      bronze,
      [
        [s * 0.24, 0.4, -0.132],
        [s * 0.294, 0.531, -0.152],
        [s * 0.296, 0.658, -0.095],
        [s * 0.294, 0.67, 0.152],
        [s * 0.249, 0.554, 0.196],
      ],
      0.012,
    )
    box(g, leather, s * 0.292, 0.671, 0.027, 0.065, 0.044, 0.309, 0.021)
  }
  const back = group(g, 0, 0.405, 0.186)
  back.rotation.x = 0.15
  box(back, walnut, 0, 0.294, 0.062, 0.522, 0.593, 0.053, 0.026)
  for (let i = 0; i < 4; i++) {
    const y = 0.094 + 0.135 * i
    box(back, leather, 0, y, 0.012, 0.515, 0.151, 0.119, 0.055)
    arc(
      back,
      dark,
      [
        [-0.241, y + 0.048, -0.031],
        [0, y + 0.048, -0.046],
        [0.241, y + 0.048, -0.031],
      ],
      0.002,
    )
  }
  box(back, metal, 0, 0.087, 0.099, 0.047, 0.267, 0.031, 0.012)
  for (const s of sides) ball(back, bronze, s * 0.204, 0.29, 0.09, 0.008, 0.008, 0.005)
  return g
}
