import { PlaneGeometry } from 'three'
import { couch, rug, lamp, books, lowCabinet } from './furniture.js'
import { art, rose } from './interior.js'
import { pleatedPendant } from './lighting.js'
import {
  box,
  dark,
  walnut,
  fabric,
  ivory,
  light,
  movable,
  pi,
  sides,
  stone,
  bronze,
  brass,
  ebony,
  finish,
  group,
  rod,
  surface,
  ball,
  device,
  cyl,
  lit,
} from './model.js'

export const tvHeight = 1.511

function television(wall) {
  const screen = group(wall, 0, tvHeight, 0.481)
  box(screen, ebony, 0, 0, -0.036, 1.97, 1.124, 0.072, 0.024)
  box(screen, finish(0x08090a, 0.24), 0, 0, 0, 1.962, 1.116, 0.007, 0.003)
  surface(screen, finish(0xffffff, 0, device.tv), new PlaneGeometry(1.925, 1.083), 0, 0, 0.004)
  ball(screen, lit(0xff9c59, 0.68), 0.929, -0.553, 0.004, 0.003)
  // A shallow centre speaker and a ribbed acoustic grille under the screen.
  box(wall, ebony, 0, 0.818, 0.491, 1.244, 0.096, 0.133, 0.043)
  for (let i = -61; i <= 61; i++)
    rod(wall, 0x3b3731, [i * 0.0097, 0.792, 0.559], [i * 0.0097, 0.844, 0.559], 0.0016, 0.0016, 5)
  box(wall, brass, 0, 0.822, 0.561, 0.052, 0.012, 0.002)
}
function remote(table) {
  const g = group(table, 0.44, 0.418, 0.057, -0.27)
  box(g, finish(0xa6a19c, 0.58, 0, 0.34), 0, 0.007, 0, 0.051, 0.014, 0.164, 0.007)
  box(g, ebony, 0, 0.014, 0, 0.047, 0.004, 0.157, 0.002)
  cyl(g, 0x4e4c4c, 0, 0.017, -0.046, 0.019, 0.003)
  cyl(g, ebony, 0, 0.019, -0.046, 0.013, 0.002)
  for (let i = 0; i < 6; i++)
    cyl(
      g,
      i === 1 ? 0xa33327 : 0x605e58,
      i % 2 ? 0.011 : -0.011,
      0.018,
      -0.01 + Math.floor(i / 2) * 0.021,
      0.006,
      0.004,
      0.006,
      12,
    )
  g.children.forEach((m) => (m.userData.finish = { ...m.userData.finish, map: device.remote }))
}

function playStation(wall) {
  const g = group(wall, 1.259, 0.605, 0.587, -0.38)
  const white = finish(0xf6f5ee, 0.28)
  cyl(g, ebony, 0, 0.012, 0, 0.127, 0.023)
  box(g, ebony, 0, 0.205, 0, 0.072, 0.381, 0.243, 0.017)
  for (const s of sides) {
    const panel = new PlaneGeometry(1, 1, 12, 24)
    const p = panel.attributes.position
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5,
        z = p.getX(i)
      p.setXYZ(
        i,
        s * (0.041 + 0.021 * Math.pow(t, 4) + 0.012 * Math.pow(2 * t - 1, 2)),
        0.019 + 0.41 * t - 0.036 * t * z,
        z * (0.27 + 0.038 * t),
      )
    }
    panel.computeVertexNormals()
    surface(g, white, panel)
    box(g, lit(0x4b94ff, 2), s * 0.035, 0.321, 0.122, 0.004, 0.129, 0.005)
  }
  box(g, bronze, 0, 0.075, 0.123, 0.021, 0.007, 0.005)
}
function controller(table, x, a) {
  const g = group(table, x, 0.441, 0.04, a)
  box(g, ebony, 0, 0.008, 0, 0.142, 0.044, 0.081, 0.018)
  box(g, ivory, 0, 0.03, -0.018, 0.067, 0.012, 0.046, 0.005)
  for (const s of sides) {
    ball(g, ivory, s * 0.062, 0, 0.012, 0.026, 0.027, 0.062).rotation.y = s * 0.27
    cyl(g, ebony, s * 0.027, 0.038, 0.021, 0.012, 0.017)
    for (const t of sides) {
      cyl(g, ebony, 0.06 + t * 0.012, 0.03, -0.012, 0.004, 0.008)
      cyl(g, ebony, 0.06, 0.03, -0.012 + t * 0.012, 0.004, 0.008)
    }
  }
  box(g, ebony, -0.059, 0.03, -0.01, 0.026, 0.006, 0.008)
  box(g, ebony, -0.059, 0.03, -0.01, 0.008, 0.006, 0.026)
}
export function mediaRoom(r) {
  const wall = group(r.fixed, r.x, 0, r.z1)
  box(wall, dark, 0, 1.823, 0.22, 3.98, 3.39, 0.229)
  for (let i = -33; i <= 33; i++) box(wall, walnut, i * 0.059, 1.87, 0.356, 0.036, 3.183, 0.048, 0.004)
  box(wall, ebony, 0, tvHeight, 0.397, 2.046, 1.21, 0.071)
  television(wall)
  lowCabinet(group(wall, 0, 0, 0.535), 3.81, 0.563, 0.61, 6, dark)
  box(wall, stone, 0, 0.583, 0.542, 3.85, 0.044, 0.618, 0.012)
  playStation(wall)
  books(wall, -1.185, 0.605, 0.611, 4)
  for (const s of sides) {
    const x = s * 1.646
    box(wall, ebony, x, 0.898, 0.587, 0.264, 0.586, 0.31, 0.017)
    for (const [y, radius] of [
      [0.824, 0.092],
      [1.054, 0.044],
    ]) {
      cyl(wall, bronze, x, y, 0.749, radius, 0.022).rotation.x = pi / 2
      cyl(wall, ebony, x, y, 0.763, radius - 0.009, 0.019).rotation.x = pi / 2
    }
    light(wall, 1.015 * s, 1.791, 0.511, 0.316, 0xffab51)
    light(wall, s * 1.3, 3.168, 0.805, 0.836, 0xffb250, 3)
  }
  rug(r.fixed, r.x, r.z, 3.619, 3.28, 0, 0xbbb49b)
  r.sofa = couch(r, r.x, 8.32, pi, fabric(0x526d62))
  const table = movable(r, 'Game table', r.x, 6.887, 1.45, 0.764)
  box(table, dark, 0, 0.197, 0, 1.279, 0.362, 0.591, 0.057)
  box(table, walnut, 0, 0.391, 0, 1.45, 0.054, 0.764, 0.024)
  remote(table)
  controller(table, 0.192, 0.14)
  controller(table, -0.126, -0.25)
  books(table, -0.449, 0.418, -0.095, 2)
  const side = movable(r, 'Reading lamp', -3.947, 7.463, 0.54, 0.54)
  lamp(side, 0, 0, 0, 1.682)
  art(group(r.fixed, r.x, 0, r.z2, pi), 0, 2.193, 0.162, 2.38, 1.345, 8)
  rose(r.upper, r.x, r.z)
  pleatedPendant(r.upper, r.x, r.z, 2.84, 2.19)
}
