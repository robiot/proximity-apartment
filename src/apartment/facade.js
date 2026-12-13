import { ExtrudeGeometry, Shape } from 'three'
import { H, kitchen, salon, suite } from './layout.js'
import {
  arc,
  ball,
  box,
  bronze,
  cyl,
  finish,
  group,
  light,
  lit,
  pi,
  rect,
  ring,
  rod,
  sides,
  surface,
  turn,
} from './model.js'

const plaster = finish(0xe6d4b7, 0.04, 17)
const stone = finish(0xffefcf, 0.055, 17)
const relief = finish(0xfff6e4, 0.05, 17)
const recess = finish(0xbfac91, 0.02, 17)
const copper = finish(0x394a45, 0.28, 0, 0.42)
const iron = finish(0x392e26, 0.43, 0, 0.54)
const darkPane = finish(0x0c121b, 0)
const sash = finish(0x493931, 0.04)
const levels = 5

// All dimensions are measured from the wall plane towards the terrace.
// The skin is continuous above the lintels, with individual courses below.
function courses(g, left, right) {
  const w = right - left
  if (w <= 0) return
  const x = (left + right) / 2
  box(g, recess, x, 1.64, 0.062, w, 3.28, 0.13)
  for (let i = 0; i < 10; i++) {
    box(g, plaster, x, 0.328 * (i + 0.5), 0.124, w, 0.323, 0.029)
  }
  box(g, recess, x, 0.138, 0.116, w, 0.276, 0.088)
  box(g, stone, x, 0.28, 0.15, w, 0.044, 0.059)
}

function cornice(g, width) {
  box(g, plaster, 0, 3.623, 0.065, width, 0.688, 0.148)
  for (const [y, h, depth, material] of [
    [3.68, 0.041, 0.177, stone],
    [3.72, 0.04, 0.214, relief],
    [3.799, 0.118, 0.179, recess],
    [3.872, 0.041, 0.292, stone],
    [3.934, 0.083, 0.328, relief],
    [3.993, 0.035, 0.351, recess],
    [4.05, 0.081, 0.396, stone],
    [4.111, 0.041, 0.446, relief],
    [4.148, 0.036, 0.458, copper],
  ])
    box(g, material, 0, y, depth / 2 - 0.043, width + 2 * (depth - 0.12), h, depth + 0.086)
  const count = Math.round(width / 0.134)
  for (let i = 0; i < count; i++)
    box(g, relief, ((i + 0.5) / count - 0.5) * width, 3.803, 0.219, 0.079, 0.1, 0.098)
  // A dark folded lip along the leading edge of the roof.
  box(g, copper, 0, 4.119, 0.459, width + 0.68, 0.048, 0.014)
}

function carvedFlower(g, x, y, z, r) {
  const bloom = group(g, x, y, z)
  for (let j = 0; j < 8; j++) {
    const a = (j * pi) / 4
    ball(
      bloom,
      relief,
      Math.sin(a) * r * 0.578,
      Math.cos(a) * r * 0.578,
      0,
      r * 0.215,
      r * 0.487,
      r * 0.216,
    ).rotation.z = -a
  }
  ball(bloom, stone, 0, 0, 0.016, r * 0.277, r * 0.277, r * 0.21)
}

// A fluted pilaster. The same profile is scaled down beside the French doors.
function pilaster(g, x, w, h) {
  const post = group(g, x)
  const neck = h - w * 0.775
  const base = 0.366
  box(post, stone, 0, h / 2, 0.163, w, h, 0.074)
  for (const y of [0.095, 0.249, 0.341, neck, neck + 0.06, h - 0.063, h - 0.012]) {
    const bottom = y < base
    const scale = y === 0.095 ? 1.24 : bottom || y < h - 0.09 ? 1.13 : 1.34
    box(
      post,
      y === 0.249 ? plaster : relief,
      0,
      y,
      0.187,
      w * scale,
      y === 0.095 ? 0.19 : y === 0.249 ? 0.12 : 0.043,
      0.117,
    )
  }
  const count = w > 0.26 ? 7 : 4
  for (let i = 0; i < count; i++) {
    const dx = ((i + 0.5) / count - 0.5) * w * 0.87
    const rib = w / count
    box(post, plaster, dx, (base + neck) / 2, 0.2, rib * 0.49, neck - base - 0.115, 0.008)
    for (const side of sides)
      cyl(
        post,
        relief,
        dx + side * rib * 0.265,
        (base + neck) / 2,
        0.202,
        rib * 0.072,
        neck - base - 0.103,
        rib * 0.072,
        8,
      )
  }
  const capital = group(post, 0, neck + (h - neck) * 0.52, 0.203)
  box(capital, plaster, 0, 0, 0.009, w * 1.082, (h - neck) * 0.74, 0.038)
  for (const s of sides) {
    const x = s * w * 0.435
    const r = w * 0.119
    cyl(capital, stone, x, r / 2, 0.033, r, 0.071, r, 20).rotation.x = pi / 2
    ring(capital, relief, x, r / 2, 0.068, r * 0.78, 0.007, 20).rotation.x = 0
    for (let j = 1; j <= 3; j++) {
      const leaf = ball(capital, stone, s * w * j * 0.098, -w * 0.051, 0.04, w * 0.054, w * 0.183, 0.021)
      leaf.rotation.z = -s * j * 0.219
    }
  }
  carvedFlower(capital, 0, 0.013, 0.055, w * 0.156)
}

function windowSurround(g, width) {
  // Mask the back of the interior wall above and below the sash.
  box(g, plaster, 0, 3.261, 0.114, width, 0.038, 0.05)
  box(g, plaster, 0, 0.255, 0.116, width, 0.51, 0.047)
  for (const s of sides) {
    const x = s * (width / 2 + 0.067)
    box(g, stone, x, 1.894, 0.102, 0.157, 2.763, 0.135)
    box(g, relief, x - s * 0.059, 1.894, 0.174, 0.026, 2.764, 0.029)
    box(g, relief, x + s * 0.058, 1.894, 0.171, 0.029, 2.764, 0.024)
    box(g, stone, x, 3.151, 0.168, 0.173, 0.136, 0.061)
    box(g, relief, x, 3.229, 0.177, 0.203, 0.036, 0.095)
    box(g, stone, x, 0.324, 0.172, 0.186, 0.241, 0.067)
    box(g, relief, x, 0.339, 0.201, 0.135, 0.162, 0.086)
    box(g, plaster, x, 0.358, 0.244, 0.072, 0.128, 0.023)
  }
  box(g, stone, 0, 0.444, 0.183, width + 0.374, 0.101, 0.17)
  box(g, relief, 0, 0.502, 0.172, width + 0.402, 0.032, 0.221)
  box(g, copper, 0, 0.524, 0.195, width + 0.415, 0.015, 0.183)
  const count = Math.floor(width / 0.188)
  box(g, recess, 0, 0.226, 0.143, width, 0.325, 0.027)
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * (width - 0.106)
    turn(
      g,
      stone,
      x,
      0.077,
      0.166,
      [
        [0.059, 0],
        [0.059, 0.034],
        [0.045, 0.047],
        [0.042, 0.063],
        [0.063, 0.117],
        [0.063, 0.149],
        [0.041, 0.19],
        [0.023, 0.245],
        [0.029, 0.263],
        [0.055, 0.276],
        [0.055, 0.327],
      ],
      10,
    )
  }
  box(g, stone, 0, 0.043, 0.146, width + 0.286, 0.081, 0.163)
  box(g, stone, 0, 3.297, 0.111, width + 0.307, 0.141, 0.155)
  box(g, relief, 0, 3.381, 0.163, width + 0.349, 0.04, 0.153)
  box(g, stone, 0, 3.428, 0.197, width + 0.422, 0.063, 0.142)
  box(g, copper, 0, 3.468, 0.187, width + 0.44, 0.017, 0.189)
  // Tapered keystone.
  const key = new Shape()
  key.moveTo(-0.073, 3.153).lineTo(0.073, 3.153).lineTo(0.122, 3.422).lineTo(-0.122, 3.422).closePath()
  surface(g, stone, new ExtrudeGeometry(key, { depth: 0.105, bevelEnabled: false }), 0, 0, 0.15)
  carvedFlower(g, 0, 3.289, 0.261, 0.069)
}

// The pitched mouldings share a mitred ridge, so there are no intersecting
// faces at the apex even when viewed directly from underneath.
function pediment(g, width) {
  const rise = 0.384
  const half = width / 2 + 0.279
  const base = 3.132
  const cap = group(g, 0, base)
  box(cap, stone, 0, -0.154, 0.089, width + 0.343, 0.15, 0.217)
  box(cap, relief, 0, -0.092, 0.192, width + 0.455, 0.053, 0.125)
  box(cap, stone, 0, -0.026, 0.179, width + 0.55, 0.078, 0.218)
  const field = new Shape()
  field.moveTo(-half, 0).lineTo(0, rise).lineTo(half, 0).closePath()
  surface(cap, plaster, new ExtrudeGeometry(field, { depth: 0.091, bevelEnabled: false }), 0, 0, 0.126)
  for (const [y, h, z, depth, material] of [
    [-0.016, 0.038, 0.2, 0.052, relief],
    [0.022, 0.045, 0.131, 0.144, stone],
    [0.067, 0.029, 0.139, 0.181, relief],
    [0.096, 0.016, 0.143, 0.184, copper],
  ]) {
    const band = new Shape()
    band
      .moveTo(-half, y)
      .lineTo(0, y + rise)
      .lineTo(half, y)
      .lineTo(half, y + h)
      .lineTo(0, y + h + rise)
      .lineTo(-half, y + h)
      .closePath()
    surface(cap, material, new ExtrudeGeometry(band, { depth, bevelEnabled: false }), 0, 0, z)
  }
  const crest = group(cap, 0, 0.155, 0.23)
  cyl(crest, recess, 0, 0, 0, 0.133, 0.078, 0.133, 36).rotation.x = pi / 2
  ring(crest, relief, 0, 0, 0.04, 0.125, 0.014, 40).rotation.x = 0
  carvedFlower(crest, 0, 0, 0.053, 0.098)
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const leaf = ball(
        crest,
        stone,
        s * (0.173 + i * 0.071),
        -0.064,
        0.008,
        0.038,
        0.093 - 0.011 * i,
        0.031,
      )
      leaf.rotation.z = -s * (0.41 + i * 0.19)
    }
  }
}

function lantern(g, x) {
  const p = group(g, x, 2.111, 0.394)
  box(p, iron, 0, 0.083, -0.245, 0.097, 0.263, 0.052, 0.012)
  arc(
    p,
    iron,
    [
      [0, 0.151, -0.244],
      [0, 0.314, -0.18],
      [0, 0.331, -0.059],
      [0, 0.266, 0],
    ],
    0.015,
    14,
  )
  const square = (mat, y, r, h, base = r) => {
    cyl(p, mat, 0, y, 0, r, h, base, 4).rotation.y = pi / 4
  }
  square(iron, 0.183, 0.049, 0.092, 0.176)
  square(bronze, 0.131, 0.171, 0.012)
  square(lit(0xffdd98, 2.69), -0.013, 0.136, 0.273, 0.104)
  square(iron, -0.158, 0.125, 0.028)
  square(iron, -0.201, 0.124, 0.059, 0.036)
  for (const a of sides)
    for (const b of sides) {
      rod(p, iron, [a * 0.075, -0.151, b * 0.075], [a * 0.099, 0.127, b * 0.099], 0.009)
    }
  for (const y of [-0.239, 0.241]) ball(p, bronze, 0, y, 0, 0.029, 0.042, 0.029)
  light(p, 0, -0.019, 0, 0.83, 0xffbd77)
}

// Only the top storey has rooms behind its windows. Recess the opaque panes
// into the masonry so the sills, jambs and transoms read from above.
function lowerWindow(g, w) {
  box(g, plaster, 0, 0.29, 0.063, w, 0.58, 0.15)
  box(g, plaster, 0, (H + 3.18) / 2, 0.063, w, H - 3.18, 0.15)
  box(g, darkPane, 0, 1.88, 0.008, w, 2.6, 0.024)
  rect(g, sash, 0, 1.88, 0.044, w, 2.6, 0.074, 0.081)
  box(g, sash, 0, 1.88, 0.048, 0.072, 2.49, 0.077)
  box(g, sash, 0, 2.51, 0.054, w - 0.13, 0.082, 0.078)
  for (const s of sides) {
    box(g, stone, s * (w / 2 + 0.062), 1.88, 0.09, 0.138, 2.6, 0.19)
    box(g, relief, s * (w / 2 + 0.112), 1.88, 0.186, 0.035, 2.6, 0.047)
  }
  box(g, stone, 0, 0.51, 0.14, w + 0.33, 0.14, 0.245)
  box(g, copper, 0, 0.586, 0.162, w + 0.39, 0.022, 0.25)
  box(g, stone, 0, 3.239, 0.11, w + 0.28, 0.138, 0.196)
  box(g, relief, 0, 3.337, 0.173, w + 0.42, 0.062, 0.237)
  box(g, stone, 0, 3.234, 0.207, 0.178, 0.198, 0.083)
}

function lowerFloors(g, left, right, windows, piers) {
  const x = (left + right) / 2
  const w = right - left
  for (let i = 1; i <= levels; i++) {
    const floor = group(g, 0, -H * i)
    function wall(from, to) {
      box(floor, plaster, (from + to) / 2, H / 2, 0.063, to - from, H, 0.15)
    }
    let end = left
    for (const [center, width] of windows) {
      wall(end, center - width / 2)
      lowerWindow(group(floor, center), width)
      end = center + width / 2
    }
    wall(end, right)
    for (const p of piers) {
      box(floor, stone, p, 1.75, 0.169, 0.386, 3.5, 0.103)
      box(floor, relief, p, 3.461, 0.195, 0.492, 0.14, 0.148)
    }
    // Projecting string courses tie each row together around the corner.
    box(floor, recess, x, H - 0.162, 0.084, w, 0.324, 0.193)
    box(floor, stone, x, H - 0.111, 0.132, w + 0.19, 0.132, 0.266)
    box(floor, relief, x, H - 0.026, 0.153, w + 0.31, 0.052, 0.316)
  }
  box(g, 0x786c61, x, -H * levels - 0.42, 0.083, w, 0.84, 0.19)
  box(g, recess, x, -H * levels - 0.08, 0.131, w + 0.18, 0.16, 0.247)
}

// Finish the base where it meets the water, visible through the railing.
function quay(r) {
  const g = group(r.upper, (salon.x1 + suite.x2) / 2, -H * levels - 0.64, r.z2 - 4.8)
  const w = suite.x2 - salon.x1 + 8
  box(g, 0x4f4a46, 0, -0.69, 6.5, w, 1.32, 13)
  box(g, 0x988e83, 0, -0.04, 6.5, w, 0.08, 12.4)
  for (let row = 1; row < 10; row++) box(g, 0x706962, 0, 0.002, 0.34 + row * 0.75, w, 0.008, 0.024)
  const slabs = Math.round(w / 1.2)
  for (let i = 0; i < slabs; i++) {
    const x = w * ((i + 0.5) / slabs - 0.5)
    box(g, 0xb8afa2, x, -0.067, 0.146, w / slabs - 0.022, 0.2, 0.392)
    if (i) box(g, 0x706962, x - w / slabs / 2, 0.003, 4.09, 0.024, 0.01, 7.5)
    if (i % 3 === 0) {
      cyl(g, iron, x, 0.227, 0.555, 0.083, 0.454, 0.103, 8)
      cyl(g, iron, x, 0.475, 0.555, 0.133, 0.086, 0.133, 8)
    }
  }
}

// The short return is visible from the bath, and the recessed wing beyond it
// is visible over the balcony's east railing. Keep both on the exterior layer.
function eastWing(r) {
  const depth = suite.z1 - r.z2
  const side = group(r.upper, r.x2, 0, suite.z1, pi / 2)
  courses(side, 0, depth)
  box(side, plaster, depth / 2, 3.54, 0.065, depth, 0.52, 0.148)
  lowerFloors(side, 0, depth, [], [])

  const [[offset, width]] = suite.windows.north
  const wing = group(r.upper, suite.x + offset, 0, suite.z1, pi)
  const left = offset - suite.w / 2
  const right = offset + suite.w / 2
  courses(wing, left, -width / 2)
  courses(wing, width / 2, right)
  box(wing, plaster, 0, 0.4, 0.066, width, 0.8, 0.145)
  box(wing, plaster, 0, 3.055, 0.066, width, 0.45, 0.145)
  rect(wing, stone, 0, 1.815, 0.096, width + 0.24, 2.27, 0.12, 0.201)
  box(wing, relief, 0, 0.764, 0.16, width + 0.4, 0.08, 0.24)
  box(wing, relief, 0, 2.978, 0.16, width + 0.4, 0.08, 0.24)
  box(wing, plaster, offset, 3.54, 0.065, suite.w, 0.52, 0.148)
  lowerFloors(wing, left, right, [[0, width]], [left + 0.316])
}

export function facade(r) {
  const { p, width } = r.doors[0]
  // Local +Z points outwards, +X runs west along the salon windows.
  const g = group(r.upper, p, 0, r.z2, pi)
  const left = p - r.x2 - 0.139,
    right = p - salon.x1 + 0.094
  const bays = [[0, width]]
  let end = width / 2
  courses(g, left, -end)
  box(g, plaster, 0, 3.161, 0.079, width, 0.236, 0.115)
  box(g, stone, 0, 2.958, 0.089, width, 0.082, 0.169)
  box(g, bronze, 0, 0.009, 0.119, width, 0.018, 0.059)
  for (const s of sides) {
    box(g, stone, s * (width / 2 + 0.024), 1.467, 0.105, 0.072, 2.903, 0.106)
    pilaster(g, s * (width / 2 + 0.091), 0.178, 2.929)
    lantern(g, s * (width / 2 + 0.32))
  }
  pediment(g, width)
  for (const room of [kitchen, salon]) {
    for (const [offset, w] of room.windows.north.toReversed()) {
      const x = p - room.x - offset
      bays.push([x, w])
      courses(g, end, x - w / 2)
      windowSurround(group(g, x), w)
      end = x + w / 2
    }
  }
  courses(g, end, right)
  const piers = [left + 0.343, p - kitchen.x1, right - 0.343]
  for (const x of piers) pilaster(g, x, 0.386, 3.681)
  cornice(group(g, (left + right) / 2), right - left)
  lowerFloors(g, left, right, bays, piers)
  eastWing(r)
  quay(r)
}
