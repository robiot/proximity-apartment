import { armchair, branches, tree, vase } from './furniture.js'
import { facade } from './facade.js'
import {
  box,
  brass,
  bronze,
  cyl,
  dark,
  fabric,
  finish,
  group,
  ivory,
  light,
  movable,
  pi,
  ring,
  rod,
  sides,
  stone,
  walnut,
} from './model.js'

const iron = finish(0x202c29, 0.39, 0, 0.4)
function railing(g, w) {
  const count = Math.round(w / 0.145)
  for (const y of [0.155, 0.858, 1.06]) box(g, iron, 0, y, 0, w, 0.032, 0.045)
  box(g, bronze, 0, 1.103, 0, w + 0.052, 0.064, 0.082, 0.019)
  for (let i = 0; i <= count; i++) {
    const x = w * (i / count - 0.5)
    rod(g, iron, [x, 0.107, 0], [x, 1.064, 0], 0.012, 0.012, 8)
    if (i % 4 === 0) {
      cyl(g, iron, x, 0.137, 0, 0.039, 0.262)
      cyl(g, brass, x, 0.735, 0, 0.025, 0.057, 0.025, 8)
    }
    if (i < count) ring(g, iron, x + w / count / 2, 0.961, 0, w / count / 2, 0.009, 24).rotation.x = 0
  }
}
export function terrace(r) {
  const bracket = group(r.upper, r.x2 - 0.102, 0, r.z2)
  box(bracket, iron, 0, -0.308, -0.93, 0.104, 0.16, 1.89)
  rod(bracket, iron, [0, -1.307, 0], [0, -0.385, -1.714], 0.047)
  box(r.fixed, stone, r.x, -0.121, r.z, r.w, 0.22, r.d)
  for (let i = 0; i < 44; i++)
    box(r.fixed, walnut, r.x1 + ((i + 0.5) * r.w) / 44, -0.006, r.z, r.w / 44 - 0.004, 0.018, r.d)
  railing(group(r.fixed, r.x, 0, r.z1 + 0.046), r.w - 0.094)
  for (const s of sides)
    railing(group(r.fixed, r.x + s * (r.w / 2 - 0.047), 0, r.z, pi / 2), r.d - 0.059)
  facade(r)
  const canvas = fabric(0xf5e2ba)
  armchair(r, 5.696, -4.838, 2.21, canvas)
  armchair(r, 7.944, -4.897, -2.23, canvas)
  const table = movable(r, 'Bistro table', 6.826, -5.23, 0.876, 0.876)
  cyl(table, iron, 0, 0.053, 0, 0.244, 0.093, 0.314)
  cyl(table, iron, 0, 0.371, 0, 0.039, 0.587, 0.065)
  cyl(table, brass, 0, 0.663, 0, 0.439, 0.047)
  cyl(table, stone, 0, 0.697, 0, 0.431, 0.042, 0.431, 64)
  vase(table, 0, 0.718, 0, 0.215, ivory)
  branches(table, 0, 0.903, 0, 0.395, true)
  tree(r, 10.562, -5.695)
  for (const x of [5.06, 9.26]) {
    const trough = group(r.fixed, x, 0, -6.092)
    box(trough, iron, 0, 0.217, 0, 1.082, 0.427, 0.344, 0.022)
    box(trough, dark, 0, 0.43, 0, 1.038, 0.012, 0.302)
    for (const s of sides) branches(trough, s * 0.253, 0.351, 0, 0.584, true)
  }
  light(r.fixed, r.x, 4.72, r.z - 1.65, 13.5, 0xfff4dd, 1)
}
