import { entrance, innerHall, dressingRoom } from './entrance.js'
import { workstation, deskChair } from './workstation.js'
import { mediaRoom } from './television.js'
import {
  rooms,
  salon as pianoRoom,
  kitchen as cookRoom,
  balcony,
  hall,
  gallery,
  lounge,
  main as mainSuite,
  jade as jadeRoom,
  guest,
  bath,
  suite,
  closet,
} from './layout.js'
import { terrace } from './balcony.js'
import { islandUnits, laundry, refrigerator } from './appliances.js'
import { study, wallStorage } from './study.js'
import { ensuite } from './ensuite.js'
import {
  group,
  vec,
  box,
  cyl,
  rod,
  ball,
  arc,
  turn,
  brass,
  bronze,
  rect,
  ivory,
  ebony,
  ink,
  walnut,
  dark,
  stone,
  light,
  lit,
  choose,
  random,
  pi,
  sides,
  buildRoom,
  releaseShapes,
  movable,
  pair,
  fabric,
  red,
  finish,
} from './model.js'
import { lantern, shell, rose, art } from './interior.js'
import {
  salonSeating,
  tree,
  lowCabinet,
  books,
  vase,
  lamp,
  branches,
  cushion,
  rug,
} from './furniture.js'
import { piano } from './piano.js'
import {
  bedside,
  chandelier,
  diningPendant,
  islandPendant,
  opalPendant,
  pleatedPendant,
} from './lighting.js'

function library(r) {
  const wall = group(r.fixed, r.x1, 0, 0.473, pi / 2)
  for (const s of sides) {
    const g = group(wall, s * 1.94, 0, 0.308)
    lowCabinet(g, 1.6, 0.785, 0.446, 3, dark)
    box(g, walnut, 0, 2.115, -0.155, 1.59, 2.68, 0.096)
    for (let j = -1; j <= 1; j++) box(g, dark, j * 0.79, 2.111, 0, j === 0 ? 0.034 : 0.075, 2.687, 0.432)
    for (let i = 0; i < 6; i++) {
      const y = 0.798 + i * 0.514
      box(g, dark, 0, y, 0, 1.591, 0.047, 0.428)
      box(g, bronze, 0, y, 0.219, 1.57, 0.009, 0.006)
      if (i > 0) {
        box(g, lit(0xffbb67, 3), 0, y - 0.031, 0.14, 1.49, 0.011, 0.018)
        if (i % 2 || s === 1) light(g, 0, y - 0.1, 0.157, 0.416, 0xffa64d, 3)
      }
      if (i === 5) continue
      for (const t of sides) {
        if ((i + (t > 0 ? 1 : 0) + (s > 0 ? 1 : 0)) % 3 === 0) {
          vase(g, t * 0.38, y + 0.024, 0.041, 0.286 + random() * 0.103, choose([ivory, ebony, red]))
        } else if ((i + t + s) % 4 === 0) books(g, t * 0.39, y + 0.024, 0.04, 4)
        else {
          for (let k = 0; k < 10; k++) {
            const h = 0.226 + random() * 0.156,
              x = t * 0.38 + 0.062 * (k - 4.5)
            box(
              g,
              choose([0x563424, 0x412620, 0x1e2523, 0xac8965, 0x78362a, 0xdbc29b]),
              x,
              y + 0.025 + h / 2,
              0.032,
              0.058,
              h,
              0.229,
            )
            for (const f of [0.053, h - 0.056]) box(g, brass, x, y + f, 0.148, 0.044, 0.006, 0.003)
          }
        }
      }
    }
  }
  box(wall, ink, 0, 1.747, 0.203, 2.223, 3.48, 0.403)
  art(wall, 0, 2.108, 0.461, 1.788, 1.558, 6)
  rod(wall, bronze, [0, 3.281, 0.416], [0, 3.281, 0.801], 0.017)
  box(wall, brass, 0, 3.275, 0.795, 0.816, 0.064, 0.091, 0.02)
  light(wall, 0, 3.187, 0.812, 0.98, 0xffc274, 3)
  box(wall, stone, 0, 1.045, 0.393, 2.247, 0.073, 0.438, 0.011)
  box(wall, stone, 0, 0.087, 0.454, 2.249, 0.166, 0.684, 0.027)
  box(wall, 0x110f0e, 0, 0.583, 0.414, 1.678, 0.836, 0.029)
  rect(wall, bronze, 0, 0.584, 0.451, 1.696, 0.844, 0.032)
  box(wall, finish(0xffffff, 0, 9), 0, 0.49, 0.438, 1.635, 0.587, 0.008)
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.164
    rod(
      wall,
      ebony,
      [x - 0.083, 0.22, 0.51],
      [x + 0.132, 0.23 + random() * 0.082, 0.458],
      0.041,
      0.05,
      8,
    )
  }
  for (let i = -7; i <= 7; i++)
    rod(wall, bronze, [i * 0.103, 0.172, 0.543], [i * 0.103, 0.326, 0.543], 0.007)
  rod(wall, bronze, [-0.751, 0.316, 0.543], [0.751, 0.316, 0.543], 0.012)
  light(wall, 0, 0.437, 0.711, 1.18, 0xff711f)
}
function salon(r) {
  rose(r.upper, -0.02, -0.58)
  lantern(r.upper, -0.02, -0.58, 2.94, 1.04)
  piano(r)
  salonSeating(r)
  library(r)
  tree(r, 3.56, -2.74)
  const stand = movable(r, 'Floor lamp', 3.319, -1.256, 0.55, 0.55)
  lamp(stand, 0, 0, 0, 1.753)
  const back = group(r.fixed, -1.9, 0, r.z2, pi)
  art(back, 0, 2.16, 0.18, 2.77, 1.49, 8)
  const side = group(back, 0, 0, 0.412)
  lowCabinet(side, 2.61, 0.811, 0.416, 4, red)
  vase(side, 0.81, 0.811, 0, 0.315, ivory)
  books(side, -0.613, 0.811, 0, 4)
  art(group(r.fixed, 3.58, 0, r.z2, pi), 0, 2.174, 0.18, 1.033, 1.833, 6)
  for (const s of sides) {
    const screen = group(r.fixed, 4.45, 0, 2.447 * s, -pi / 2)
    rect(screen, dark, 0, 2.232, 0.135, 1.773, 2.274, 0.092)
    rect(screen, walnut, 0, 2.232, 0.155, 1.606, 2.103, 0.027)
    for (const t of sides) {
      rect(screen, walnut, t * 0.53, 2.232, 0.152, 0.338, 1.715, 0.036)
      rect(screen, walnut, 0, 2.232 + t * 0.736, 0.164, 1.44, 0.239, 0.028)
    }
    art(screen, 0, 2.232, 0.128, 0.729, 1.28, 7)
  }
}

function kitchen(r) {
  const work = group(r.fixed, r.x2, 0, 0, -pi / 2)
  const paint = finish(0x466258, 0.16)
  const run = group(work, 0, 0, 0.451)
  lowCabinet(group(run, 0.203), 4.504, 0.924, 0.679, 8, paint)
  box(run, stone, 0.203, 0.935, 0, 4.504, 0.07, 0.752, 0.012)
  box(run, stone, 0.203, 1.361, -0.315, 4.504, 0.787, 0.051)
  for (const s of sides) {
    const width = s < 0 ? 0.445 : 0.581
    for (let j = 0; j < 3; j++) {
      const side = group(work, s * (0.71 + width * (j + 0.5)), 0, 0.317)
      box(side, paint, 0, 2.39, 0, width - 0.004, 1.294, 0.411)
      rect(side, paint, 0, 2.39, 0.227, width - 0.028, 1.246, 0.047, 0.044)
      box(side, brass, 0, 1.965, 0.246, 0.196, 0.021, 0.057, 0.01)
      box(side, lit(0xffd486, 1.9), 0, 1.737, 0.104, width - 0.011, 0.018, 0.065)
    }
    light(work, s * 1.39, 1.675, 0.469, 0.573, 0xffb569, 3)
    if (s < 0) refrigerator(work, paint)
    else {
      const pantry = group(work, 2.912, 0, 0.441)
      lowCabinet(pantry, 0.918, 3.272, 0.75, 2, paint)
      for (const y of [1.144, 1.812]) {
        box(pantry, ebony, 0, y, 0.434, 0.824, 0.656, 0.076, 0.023)
        box(pantry, ink, 0, y, 0.474, 0.704, 0.401, 0.019)
        box(pantry, brass, 0, y + 0.188, 0.503, 0.677, 0.034, 0.065, 0.01)
        for (const t of sides)
          cyl(pantry, bronze, t * 0.25, y + 0.271, 0.508, 0.032, 0.043).rotation.x = pi / 2
      }
    }
  }
  box(run, ink, 0, 0.971, 0.02, 1.125, 0.022, 0.576)
  for (const s of sides)
    for (const t of sides) {
      cyl(run, ebony, 0.296 * s, 0.993, 0.125 * t, 0.119, 0.019)
      cyl(run, bronze, 0.296 * s, 1.005, 0.125 * t, 0.064, 0.014)
    }
  box(work, paint, 0, 2.531, 0.337, 1.214, 1.548, 0.522)
  box(work, brass, 0, 1.875, 0.383, 1.37, 0.165, 0.626, 0.014)
  box(work, dark, 0, 1.799, 0.391, 1.336, 0.055, 0.59)
  light(work, 0, 1.716, 0.561, 0.741, 0xffc481, 3)
  vase(run, -1.586, 0.97, 0.072, 0.34, ivory)
  branches(run, -1.586, 1.252, 0.073, 0.443)
  const island = group(r.fixed, 8.461, 0, 0.969, -pi / 2)
  islandUnits(island)
  cyl(island, bronze, -0.831, 1.059, 0.116, 0.249, 0.117, 0.141)
  for (let i = 0; i < 6; i++)
    ball(island, 0xdf7634, -0.831 + Math.sin(i) * 0.129, 1.128, 0.116 + Math.cos(i) * 0.129, 0.072)
  for (let i = -1; i <= 1; i++) {
    const x = 8.44,
      z = 0.944 + i * 0.954
    const seat = movable(r, 'Bar stool', 7.366, z, 0.464, 0.464, pi / 2)
    pair(seat, dark, 0.289, 0.295, 0.658, 0.021, 0.033)
    box(seat, walnut, 0, 0.675, 0, 0.45, 0.071, 0.451, 0.033)
    box(seat, fabric(0xb8714b), 0, 0.741, 0, 0.431, 0.098, 0.428, 0.048)
    for (const t of sides) rod(seat, dark, [t * 0.15, 0.65, -0.16], [t * 0.15, 0.943, -0.211], 0.022)
    box(seat, walnut, 0, 0.942, -0.22, 0.462, 0.107, 0.054, 0.026)
    box(seat, brass, 0, 0.252, 0.143, 0.31, 0.021, 0.019)
    islandPendant(r.upper, x, z)
  }
  const dining = movable(r, 'Dining table', 6.5, -2.16, 2.69, 2.23)
  cyl(dining, walnut, 0, 0.797, 0, 1.021, 0.076, 1.021, 64).scale.z = 0.669
  cyl(dining, dark, 0, 0.381, 0, 0.249, 0.766, 0.319)
  cyl(dining, brass, 0, 0.023, 0, 0.38, 0.046)
  vase(dining, 0, 0.835, 0, 0.253, red)
  branches(dining, 0, 1.035, 0, 0.561, true)
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    const chair = group(dining, Math.cos(a) * 1.062, 0, -Math.sin(a) * 0.867, a - pi / 2)
    pair(chair, dark, 0.367, 0.332, 0.432, 0.019, 0.034)
    box(chair, fabric(0xc7996b), 0, 0.464, 0, 0.474, 0.127, 0.481, 0.06)
    for (const s of sides) rod(chair, dark, [s * 0.18, 0.431, -0.156], [s * 0.18, 0.844, -0.235], 0.021)
    box(chair, walnut, 0, 0.79, -0.212, 0.512, 0.268, 0.089, 0.042).rotation.x = -0.155
  }
  diningPendant(r.upper, 6.5, -2.16)
  art(group(r.fixed, 8.78, 0, r.z2, pi), 0, 2.23, 0.18, 2.37, 1.448, 8)
}
function bedroom(r) {
  const main = r === mainSuite,
    jade = r === jadeRoom
  const angle = main ? 0 : jade ? pi / 2 : -pi / 2
  const headwall = jade ? r.x1 : r.x2
  const z = r.z + 0.184
  const wall = main ? group(r.fixed, 10.788, 0, r.z1) : group(r.fixed, headwall, 0, z, angle)
  function atBed(name, x, depth, w, d) {
    const pos = wall.localToWorld(vec(x, 0, depth))
    return movable(r, name, pos.x, pos.z, w, d, angle)
  }
  const mat = fabric(main ? 0x893729 : jade ? 0x36574c : 0xbc8056)
  const frame = main ? dark : jade ? walnut : red
  const width = main ? 2 : jade ? 1.52 : 1.632
  const bedding = fabric(0xfff5df)
  const base = atBed(main ? 'King bed' : 'Double bed', 0, main ? 1.286 : 1.376, width + 0.21, 2.194)
  rug(wall, 0, 1.93, 3.033, main ? 2.68 : 3.27, 0, main ? 0xeadfcb : jade ? 0xabbfc2 : 0xfff3cb)
  box(base, frame, 0, 0.218, 0, width + 0.122, 0.32, 2.172, 0.061)
  box(base, bedding, 0, 0.44, 0, width, 0.249, 2.086, 0.103)
  box(base, frame, 0, 0.79, -1.036, width + 0.22, 1.361, 0.109, 0.052)
  box(base, mat, 0, 0.921, -0.953, width + 0.071, 0.971, 0.126, 0.075)
  for (let i = -4; i < 5; i++)
    box(base, mat, (i * width) / 9, 0.953, -0.876, width / 9, 0.85, 0.104, 0.05)
  box(base, bedding, 0, 0.559, 0.266, width + 0.101, 0.252, 1.663, 0.109)
  box(base, mat, 0, 0.648, 0.781, width + 0.145, 0.14, 0.67, 0.07)
  for (let i = 0; i < 4; i++)
    box(base, fabric(0xcb9557), 0, 0.719, 0.869 + i * 0.029, width + 0.054, 0.012, 0.015, 0.005)
  for (const t of sides) {
    const c = box(base, bedding, t * width * 0.246, 0.794, -0.591, width * 0.483, 0.501, 0.268, 0.131)
    c.rotation.x = -0.474
    cushion(base, mat, t * width * 0.284, 0.846, -0.403, 0.411, -t * 0.125)
    const table = atBed('Bedside table', (width / 2 + 0.427) * t, 0.566, 0.544, 0.481)
    lowCabinet(table, 0.53, 0.557, 0.481, 1, frame)
    if (main || jade) bedside(table, main)
    else lamp(table, 0, 0.558, 0, 0.537)
  }
  if (r === guest) {
    const frame = dark
    for (const i of sides) {
      for (const j of sides) {
        box(base, frame, i * 0.916, 1.369, j * 1.051, 0.055, 2.728, 0.056)
        box(base, brass, i * 0.916, 2.412, j * 1.051, 0.059, 0.064, 0.06)
      }
      for (const y of [2.48, 2.702]) {
        box(base, frame, i * 0.916, y, 0, 0.067, 0.052, 2.189)
        box(base, frame, 0, y, i * 1.051, 1.823, 0.052, 0.068)
      }
      for (let q = -4; q <= 4; q++) {
        rect(base, frame, q * 0.189, 2.59, i * 1.051, 0.146, 0.19, 0.013)
        rect(group(base, i * 0.916, 2.59, q * 0.225, pi / 2), frame, 0, 0, 0, 0.166, 0.19, 0.014)
      }
    }
    art(wall, 0, 1.968, 0.178, 1.51, 0.856, 8)
  } else if (main) art(wall, 0, 2.446, 0.178, 2.48, 1.444, 8)
  else for (const t of sides) art(wall, t * 0.455, 2.484, 0.18, 0.834, 1.524, t === 1 ? 6 : 7)
  light(wall, 0, 3.304, 0.683, 0.764, 0xffbe7a, 3)
  const pendantX = main ? wall.position.x : r.x
  const pendantZ = main ? r.z1 + 2.07 : r.z
  rose(r.upper, pendantX, pendantZ)
  if (main) chandelier(r.upper, pendantX, pendantZ, true)
  else if (jade) pleatedPendant(r.upper, r.x, r.z, 2.754, 3.06)
  else opalPendant(r.upper, r.x, r.z, 3.114, 3.12)
  if (main) {
    wallStorage(r)
    r.workstation = workstation(r)
    return
  }
  const wardrobe = group(r.fixed, r.x + (jade ? -0.68 : 0.68), 0, r.z1 + 0.449)
  lowCabinet(wardrobe, 1.83, 3.211, 0.58, 4, frame)
  r.study = study(r, jade, frame, mat)
}
function bathroom(r) {
  const wall = group(r.fixed, r.x2, 0, r.z, -pi / 2)
  const vanity = group(wall, -0.952, 0, 0.46)
  lowCabinet(vanity, 1.799, 0.851, 0.652, 4, walnut)
  const counterWidth = 1.839
  box(vanity, stone, 0, 0.88, 0, counterWidth, 0.075, 0.703, 0.013)
  for (const s of sides) {
    sink(vanity, s * 0.416)
  }
  box(wall, bronze, -0.952, 2.001, 0.161, 1.818, 1.632, 0.08, 0.037)
  box(wall, finish(0xcac7bd, 0.978, 0, 0.955), -0.952, 2.001, 0.201, 1.771, 1.584, 0.02)
  for (const s of sides) {
    cyl(wall, lit(0xffe3ad, 1.7), -0.951 + s * 0.779, 2, 0.324, 0.043, 0.91)
    light(wall, -0.951 + s * 0.779, 2, 0.354, 0.868, 0xffd095)
  }
  laundry(wall, vanity.position.x + counterWidth / 2)
  const tub = movable(r, 'Bathtub', r.x, r.z2 - 0.96, 1.935, 0.84)
  const tubBase = group(tub)
  tubBase.scale.set(1, 1, 0.45)
  turn(
    tubBase,
    ivory,
    0,
    0,
    0,
    [
      [0.713, 0],
      [0.79, 0.062],
      [0.914, 0.412],
      [0.967, 0.632],
      [0.947, 0.657],
      [0.862, 0.657],
      [0.831, 0.602],
      [0.74, 0.24],
      [0.63, 0.202],
      [0, 0.201],
    ],
    64,
  )
  cyl(tubBase, finish(0x92b6af, 0.78), 0, 0.489, 0, 0.81, 0.012, 0.81, 64)
  arc(
    tub,
    brass,
    [
      [0.93, 0.01, 0],
      [0.93, 0.941, 0],
      [0.734, 0.946, 0],
      [0.734, 0.85, 0],
    ],
    0.025,
  )
  const wc = group(r.fixed, r.x1 + 0.567, 0, r.z + 0.145, pi / 2)
  toilet(wc)
  art(group(r.fixed, r.x1, 0, r.z + 0.145, pi / 2), 0, 2.033, 0.184, 0.883, 1.626, 7)
  opalPendant(r.upper, r.x, r.z, 3.36, 3.82)
}
function sink(g, x) {
  turn(g, ivory, x, 0.91, 0.032, [
    [0.158, 0],
    [0.196, 0.033],
    [0.237, 0.141],
    [0.218, 0.144],
    [0.181, 0.057],
    [0.141, 0.023],
    [0, 0.021],
  ])
  cyl(g, brass, x, 0.935, 0.032, 0.037, 0.011)
  rod(g, brass, [x, 0.904, -0.234], [x, 1.196, -0.234], 0.02)
  rod(g, brass, [x, 1.196, -0.234], [x, 1.196, -0.058], 0.02)
}
function toilet(wc) {
  box(wc, ivory, 0, 0.586, -0.32, 0.434, 0.819, 0.211, 0.065)
  ball(wc, ivory, 0, 0.291, 0.039, 0.219, 0.233, 0.338)
  ball(wc, ivory, 0, 0.48, 0.033, 0.223, 0.054, 0.352)
  cyl(wc, brass, 0, 0.999, -0.316, 0.033, 0.01)
}

export function* buildRooms() {
  const furnish = new Map([
    [pianoRoom, salon],
    [cookRoom, kitchen],
    [balcony, terrace],
    [hall, entrance],
    [gallery, innerHall],
    [lounge, mediaRoom],
    [jadeRoom, bedroom],
    [bath, bathroom],
    [guest, bedroom],
    [mainSuite, bedroom],
    [closet, dressingRoom],
    [suite, ensuite],
  ])
  for (const r of rooms) {
    buildRoom(r)
    if (r !== balcony && r !== suite) shell(r)
    furnish.get(r)(r)
    if (r === mainSuite) deskChair(mainSuite, mainSuite.workstation)
    yield r
  }
  releaseShapes()
}
