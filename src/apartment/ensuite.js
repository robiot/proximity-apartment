import { PlaneGeometry, Path, Shape } from 'three'
import { H } from './layout.js'
import {
  arc,
  ball,
  box,
  cyl,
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
  slab,
  surface,
} from './model.js'

const marble = finish(0xe8ebf1, 0.55, 15)
const polished = finish(0xeaeef4, 0.76, 15)
const emperador = finish(0x443328, 0.66, 15)
const silver = finish(0xeeefef, 1, 16, 1)
const metal = finish(0x9e8061, 0.8, 0, 0.76)
const rim = finish(0x45372e, 0.55, 0, 0.54)
const porcelain = finish(0xfffcf6, 0.46)
const towel = fabric(0xfffcf5)
const piping = fabric(0xd7d0c1)
const glow = lit(0xffebce, 2.3)
const joint = 0x938e89
const ceiling = 3.38

// This room has continuous slab walls, a dropped ceiling and a deep stone
// reveal instead of the apartment's timber sash, drapes and plaster moulding.
function surround(r) {
  const { x, z, w, d, x1, x2, z1, z2, fixed, upper } = r
  const [door] = r.doors
  const [[offset, width]] = r.windows.north
  const back = group(fixed, x + offset, 0, z1)
  const h = 2.83
  const sill = 0.8
  // Stop the marble at the outside of the bronze lining. Each jamb spans
  // the full wall depth, meeting the bedroom casing beyond the plaster.
  const opening = door.width + 0.05
  const jambWidth = 0.039
  const head = 2.912
  box(fixed, polished, x, -0.075, z, w, 0.15, d)
  for (const side of sides) {
    const wall = side < 0 ? x1 : x2
    box(fixed, marble, wall - side * 0.046, H / 2, z, 0.092, H, d)
    const end = x + offset + (side * width) / 2
    box(fixed, marble, (wall + end) / 2, H / 2, z1 + 0.046, Math.abs(end - wall), H, 0.092)
    const jamb = door.p + (side * opening) / 2
    box(fixed, marble, (jamb + wall) / 2, H / 2, z2 - 0.046, Math.abs(jamb - wall), H, 0.092)
    box(fixed, metal, jamb - (side * jambWidth) / 2, head / 2, z2, jambWidth, head, 0.218)
    for (let i = 1; i < 4; i++) {
      box(fixed, joint, wall - side * 0.093, ceiling / 2, z1 + (i * d) / 4, 0.003, ceiling, 0.003)
    }
    box(fixed, joint, x + side * 0.52, 0.001, z, 0.003, 0.002, d - 0.19)
  }
  for (let i = 1; i < 4; i++) box(fixed, joint, x, 0.001, z1 + (i * d) / 4, w - 0.19, 0.002, 0.003)
  const lintel = head + jambWidth
  box(fixed, marble, door.p, (H + lintel) / 2, z2 - 0.046, opening, H - lintel, 0.092)
  box(fixed, metal, door.p, head + jambWidth / 2, z2, opening, jambWidth, 0.218)
  box(back, marble, 0, sill / 2, 0.046, width, sill, 0.092)
  box(back, marble, 0, (H + h) / 2, 0.046, width, H - h, 0.092)
  box(back, polished, 0, sill, 0.09, width + 0.09, 0.038, 0.26, 0.007)
  rect(back, rim, 0, (sill + h) / 2, 0, width, h - sill, 0.047, 0.109)
  box(back, rim, 0, (sill + h) / 2, 0, 0.035, h - sill, 0.086)
  box(back, rim, 0, h - 0.53, 0, width, 0.041, 0.09)
  light(back, 0, 1.88, 0.26, 2.96, 0xfff8ea, 1)

  box(upper, 0xf4efe6, x, ceiling + 0.14, z, w, 0.28, d)
  const soffit = group(upper, x, ceiling, z1)
  box(soffit, 0xf2ede7, 0, -0.061, d / 2 + 0.15, w - 0.41, 0.122, d - 0.59)
  box(soffit, glow, 0, -0.015, 0.318, w - 0.42, 0.027, 0.043)
  for (const s of sides) {
    box(soffit, glow, s * (w / 2 - 0.17), -0.015, d / 2, 0.024, 0.027, d - 0.65)
    light(soffit, s * 0.89, -0.199, 0.361, 1.14, 0xffe6bf, 3)
    for (const t of sides) {
      const spot = group(soffit, s * 0.789, -0.13, d / 2 + 0.307 + t * 0.854)
      cyl(spot, rim, 0, 0, 0, 0.084, 0.02)
      cyl(spot, glow, 0, -0.012, 0, 0.059, 0.007)
      light(spot, 0, -0.072, 0, 1.01, 0xffe7c8, 3)
    }
  }
}

function pump(g, x, y, z, height) {
  const bottle = group(g, x, y, z)
  const amber = finish(0x562917, 0.75)
  const cap = finish(0x211918, 0.49)
  cyl(bottle, amber, 0, height / 2, 0, 0.042, height)
  cyl(bottle, amber, 0, height + 0.009, 0, 0.018, 0.019, 0.042)
  cyl(bottle, ivory, 0, height * 0.52, 0, 0.043, height * 0.58)
  cyl(bottle, cap, 0, height + 0.025, 0, 0.021, 0.018)
  cyl(bottle, cap, 0, height + 0.043, 0, 0.008, 0.031)
  box(bottle, cap, 0, height + 0.061, 0.019, 0.026, 0.01, 0.064, 0.004)
  for (let i = 0; i < 4; i++)
    box(
      bottle,
      rim,
      0,
      height * 0.63 - i * 0.009,
      0.043,
      i === 0 ? 0.037 : 0.028,
      i === 0 ? 0.004 : 0.002,
      0.002,
    )
}

function bathLinen(g, x, y, z, w, h) {
  const cloth = group(g, x, y, z)
  box(cloth, towel, 0, -h / 2, 0, w, h, 0.064, 0.026)
  box(cloth, towel, -0.015, -h * 0.425, 0.033, w - 0.055, h * 0.849, 0.041, 0.015)
  for (const t of [0.034, 0.055])
    box(cloth, piping, -0.015, -h * 0.849 + t, 0.054, w - 0.066, 0.009, 0.004)
}

function shower(r) {
  const { fixed, upper, screen } = r
  const head = group(upper, r.x - 0.663, ceiling - 0.12, r.z1 + 0.961)
  cyl(head, metal, 0, -0.019, 0, 0.074, 0.047)
  cyl(head, metal, 0, -0.462, 0, 0.017, 0.906)
  cyl(head, metal, 0, -0.907, 0, 0.231, 0.036, 0.257, 64)
  cyl(head, rim, 0, -0.929, 0, 0.239, 0.01, 0.239, 64)
  for (let i = 1; i <= 4; i++) {
    for (let j = 0; j < 8 * i; j++) {
      const a = (j * pi) / (4 * i)
      cyl(head, metal, Math.cos(a) * i * 0.052, -0.938, Math.sin(a) * i * 0.052, 0.004, 0.012, 0.003, 6)
    }
  }

  const taps = group(fixed, r.x - 0.843, 0, r.z1 + 0.095)
  for (const i of [-1, 0, 1]) {
    const y = 1.24 + i * 0.246
    const size = i === 0 ? 0.104 : 0.069
    cyl(taps, metal, 0, y, 0.015, size, 0.03).rotation.x = pi / 2
    cyl(taps, rim, 0, y, 0.042, size * 0.65, 0.028).rotation.x = pi / 2
    cyl(taps, metal, 0, y, 0.063, size * 0.6, 0.027).rotation.x = pi / 2
    rod(taps, metal, [0, y, 0.073], [0.024, y - 0.07, 0.073], 0.011)
  }
  const rail = group(fixed, r.x1 + 0.093, 0, r.z1 + 0.802, pi / 2)
  for (const y of [0.91, 1.94]) rod(rail, metal, [0, y, 0], [0, y, 0.089], 0.019)
  cyl(rail, metal, 0, 1.43, 0.083, 0.013, 1.14)
  rod(rail, metal, [-0.087, 1.673, 0.1], [0.033, 1.673, 0.1], 0.026)
  rod(rail, metal, [-0.074, 1.59, 0.099], [-0.074, 1.932, 0.151], 0.019, 0.027)
  arc(
    rail,
    metal,
    [
      [-0.074, 1.59, 0.099],
      [-0.09, 0.52, 0.148],
      [0.041, 0.465, 0.16],
      [0.149, 0.93, 0.091],
    ],
    0.01,
  )
  rod(rail, metal, [0.149, 0.93, 0], [0.149, 0.93, 0.099], 0.024)
  box(rail, emperador, -0.447, 1.177, 0.104, 0.46, 0.031, 0.207, 0.008)
  for (const i of [-1, 0, 1]) pump(rail, -0.447 + i * 0.129, 1.193, 0.122, 0.209 - i * 0.015)
  box(fixed, marble, r.x2 - 0.338, 0.441, r.z1 + 0.705, 0.492, 0.108, 1.204, 0.009)
  box(fixed, marble, r.x2 - 0.193, 0.196, r.z1 + 0.705, 0.203, 0.393, 1.204)
  box(fixed, rim, r.x, 0.005, r.z1 + 0.301, 2.66, 0.009, 0.056)
  box(fixed, metal, r.x, 0.01, r.z1 + 0.301, 2.643, 0.008, 0.036)
  const width = screen.end - r.x1 - 0.094
  const front = group(fixed, screen.end - width / 2, 0, screen.z)
  const glass = group(r.root)
  glass.userData.glass = true
  surface(glass, 0xffffff, new PlaneGeometry(width, 2.584), front.position.x, 1.312, screen.z)
  const edge = finish(0x8ea8a4, 0.9, 0, 0.69)
  box(front, metal, 0, 0.014, 0, width, 0.028, 0.029)
  box(front, edge, 0, 2.605, 0, width, 0.009, 0.012)
  for (const s of sides) {
    box(front, edge, (s * width) / 2, 1.31, 0, 0.012, 2.6, 0.014)
    box(front, metal, -width / 2 + 0.043, 1.31 + s * 0.95, 0, 0.091, 0.128, 0.039, 0.006)
    const x = 0.278 + s * 0.384
    rod(front, metal, [x, 1.114, -0.014], [x, 1.114, 0.024], 0.042)
    rod(front, metal, [x, 1.114, 0], [x, 1.114, 0.096], 0.013)
  }
  rod(front, metal, [-0.11, 1.114, 0.087], [0.67, 1.114, 0.087], 0.016)
  bathLinen(front, 0.28, 1.151, 0.091, 0.488, 0.614)
}

function vanity(r) {
  const wall = group(r.fixed, r.x1 + 0.092, 0, r.z2 - 1.329, pi / 2)
  for (const s of sides) {
    for (const z of [0.081, 0.598]) box(wall, rim, s * 0.975, 0.41, z, 0.051, 0.82, 0.051, 0.006)
    box(wall, metal, s * 0.975, 0.079, 0.598, 0.053, 0.118, 0.053, 0.005)
    const shelf = 0.268 + s * 0.138
    box(wall, rim, 0, shelf, 0.342, 1.97, 0.041, 0.564, 0.006)
    box(wall, metal, 0, shelf, 0.625, 1.96, 0.007, 0.003)
    for (let j = 0; j < 3; j++) {
      const x = s * 0.557
      box(wall, towel, x, 0.189 + j * 0.073, 0.372, 0.602 - j * 0.042, 0.079, 0.444, 0.031)
      box(wall, piping, x, 0.19 + j * 0.073, 0.596, 0.552 - j * 0.042, 0.008, 0.003)
    }
    for (let j = 0; j < 2; j++) {
      const x = s * 0.61 + (j - 0.5) * 0.26
      cyl(wall, towel, x, 0.523, 0.372, 0.096, 0.436).rotation.x = pi / 2
      ring(wall, piping, x, 0.523, 0.591, 0.066, 0.005, 24).rotation.x = 0
    }
    box(wall, rim, s * 0.5, 0.717, 0.31, 0.997, 0.169, 0.632, 0.006)
    box(wall, metal, s * 0.5, 0.717, 0.643, 0.21, 0.016, 0.04, 0.006)
  }

  // Leave an actual opening in the counter for the porcelain undermount basin.
  const top = new Shape()
  top.moveTo(-1.045, 0).lineTo(1.045, 0).lineTo(1.045, -0.7).lineTo(-1.045, -0.7).closePath()
  const hole = new Path()
  hole
    .moveTo(-0.347, -0.218)
    .lineTo(-0.347, -0.595)
    .lineTo(0.347, -0.595)
    .lineTo(0.347, -0.218)
    .closePath()
  top.holes.push(hole)
  slab(wall, emperador, top, 0.809, 0.073, 0.007)
  box(wall, emperador, 0, 0.93, 0.027, 2.099, 0.115, 0.053, 0.005)
  box(wall, porcelain, 0, 0.786, 0.406, 0.721, 0.036, 0.409, 0.015)
  for (const s of sides) {
    box(wall, porcelain, s * 0.349, 0.801, 0.406, 0.026, 0.054, 0.385)
    box(wall, porcelain, 0, 0.801, 0.406 + s * 0.19, 0.699, 0.054, 0.032)
    const x = 0.195 * s
    cyl(wall, metal, x, 0.901, 0.128, 0.036, 0.025, 0.048)
    cyl(wall, metal, x, 0.941, 0.128, 0.014, 0.072, 0.027)
    rod(wall, metal, [x, 0.978, 0.128], [x + s * 0.081, 0.978, 0.128], 0.014, 0.008)
  }
  cyl(wall, metal, 0, 0.806, 0.407, 0.039, 0.006)
  cyl(wall, metal, 0, 0.906, 0.126, 0.042, 0.04, 0.057)
  arc(
    wall,
    metal,
    [
      [0, 0.901, 0.126],
      [0, 1.07, 0.132],
      [0, 1.122, 0.212],
      [0, 1.108, 0.319],
      [0, 1.059, 0.34],
    ],
    0.021,
  )
  box(wall, rim, 0, 1.861, 0.042, 2.074, 1.652, 0.077)
  box(wall, silver, 0, 1.861, 0.089, 1.801, 1.594, 0.011)
  for (const s of sides) {
    box(wall, glow, s * 0.96, 1.861, 0.108, 0.105, 1.597, 0.092, 0.006)
    light(wall, s * 0.96, 1.86, 0.233, 0.72, 0xffe5c4, 2)
  }
  light(wall, 0, 1.718, 0.458, 0.695, 0xffedda, 3)
  // Swing-arm magnifying mirror.
  rod(wall, metal, [0.827, 1.57, 0.092], [0.827, 1.57, 0.159], 0.066)
  rod(wall, metal, [0.827, 1.57, 0.159], [0.726, 1.57, 0.401], 0.015)
  const mirror = group(wall, 0.693, 1.57, 0.389, -0.57)
  cyl(mirror, metal, 0, 0, 0, 0.128, 0.049, 0.128, 48).rotation.x = pi / 2
  cyl(mirror, silver, 0, 0, 0.026, 0.112, 0.008, 0.112, 48).rotation.x = pi / 2

  box(wall, rim, -0.706, 0.913, 0.389, 0.437, 0.046, 0.298, 0.018)
  box(wall, 0x9d4635, -0.706, 0.937, 0.389, 0.415, 0.008, 0.279)
  for (const i of [-1, 0, 1]) {
    const x = -0.706 + 0.122 * i
    cyl(wall, towel, x, 0.995, 0.389, 0.054, 0.214).rotation.x = pi / 2
    ring(wall, piping, x, 0.995, 0.497, 0.036, 0.003, 18).rotation.x = 0
  }
  pump(wall, 0.488, 0.89, 0.173, 0.131)
  pump(wall, 0.593, 0.89, 0.167, 0.154)
  cyl(wall, porcelain, 0.819, 0.972, 0.323, 0.062, 0.164, 0.048)
  cyl(wall, rim, 0.819, 1.056, 0.323, 0.052, 0.002)
  for (const s of sides)
    rod(
      wall,
      s === 1 ? porcelain : metal,
      [0.819, 1.052, 0.323],
      [0.819 + s * 0.049, 1.168, 0.323],
      0.009,
    )
  box(wall, towel, 0, 0.013, 1.088, 1.501, 0.024, 0.718, 0.012)
  for (const s of sides)
    for (const t of [0.667, 0.689]) box(wall, piping, s * t, 0.026, 1.088, 0.01, 0.002, 0.693)
}

function washroom(r) {
  const wall = group(r.fixed, r.x2 - 0.092, 0, r.z + 0.43, -pi / 2)
  box(wall, marble, 0, 0.592, 0.079, 1.332, 1.184, 0.158)
  box(wall, polished, 0, 1.194, 0.091, 1.372, 0.032, 0.182, 0.005)
  box(wall, metal, 0, 0.984, 0.167, 0.261, 0.155, 0.016, 0.006)
  for (const s of sides)
    cyl(wall, rim, s * 0.051, 0.984, 0.186, s > 0 ? 0.042 : 0.032, 0.016).rotation.x = pi / 2
  box(wall, porcelain, 0, 0.303, 0.299, 0.402, 0.264, 0.357, 0.103)
  ball(wall, porcelain, 0, 0.352, 0.464, 0.214, 0.169, 0.281)
  ball(wall, porcelain, 0, 0.482, 0.451, 0.226, 0.044, 0.319)
  rod(wall, metal, [0.447, 0.66, 0.159], [0.447, 0.66, 0.299], 0.012)
  rod(wall, metal, [0.447, 0.66, 0.299], [0.604, 0.66, 0.299], 0.012)
  cyl(wall, towel, 0.524, 0.66, 0.299, 0.072, 0.122).rotation.z = pi / 2
  box(wall, towel, 0.524, 0.621, 0.367, 0.121, 0.121, 0.007)
  const rack = group(wall, 1.079)
  for (const s of sides) {
    cyl(rack, metal, s * 0.301, 1.462, 0.103, 0.019, 1.534)
    for (const y of [0.83, 2.12]) rod(rack, metal, [s * 0.301, y, 0], [s * 0.301, y, 0.103], 0.014)
  }
  for (let j = 0; j < 11; j++) {
    const y = 0.788 + j * 0.13
    rod(rack, metal, [-0.301, y, 0.103], [0.301, y, 0.103], 0.013)
  }
  bathLinen(rack, 0, 1.87, 0.13, 0.486, 0.713)
}

export function ensuite(r) {
  surround(r)
  shower(r)
  vanity(r)
  washroom(r)
}
