import { balcony, bounds, canStand, fits } from './apartment/layout.js'
import floor from './floor.json' with { type: 'json' }

export const { width, height, scale } = floor
const walkable = new Uint8Array(width * height)
for (let i = 0; i < floor.spans.length; i += 2) walkable.fill(1, floor.spans[i], floor.spans[i + 1])

export function cellAt(x, z) {
  if (!(x >= bounds.left && x < bounds.right && z >= bounds.top && z < bounds.bottom)) return -1
  // Make collision decisions on the network's millimetre lattice so rounding
  // a packet cannot put an otherwise valid footstep on the wrong side.
  const row = Math.floor(((Math.round(z * 1000) - bounds.top * 1000) * scale) / 1000)
  const column = Math.floor(((Math.round(x * 1000) - bounds.left * 1000) * scale) / 1000)
  if (column >= width || row >= height) return -1
  return row * width + column
}

export function centerOf(index) {
  return {
    x: bounds.left + ((index % width) + 0.5) / scale,
    z: bounds.top + (Math.floor(index / width) + 0.5) / scale,
  }
}

export function isOpen(index) {
  return walkable[index] === 1
}

export function canWalk(x, z) {
  return isOpen(cellAt(x, z))
}

// Walk the line at half a cell per step. For sight and sound, ignore low furniture.
export function clearLine(a, b, wallsOnly = false) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) * (wallsOnly ? 12 : 2 * scale))
  for (let i = 1; i < steps; i++) {
    const x = a.x + (dx * i) / steps,
      z = a.z + (dz * i) / steps
    if (wallsOnly ? !canStand(x, z, 0.09) : !canWalk(x, z)) return false
  }
  return true
}

export const walkSpeed = 1.75
export const runSpeed = 3.25
export const voiceRange = 8

export function canThrow(a, b) {
  return (
    a.id !== b.id &&
    fits(balcony, a.x, a.z, 0, 0.1) &&
    fits(balcony, b.x, b.z, 0, 0.1) &&
    Math.hypot(a.x - b.x, a.z - b.z) <= 1.65 &&
    clearLine(a, b)
  )
}

// One spot per player, spread across the salon, inner hall and kitchen.
export const spawns = [
  [1.53, 3.08, 0.014],
  [0.52, 1.83, -3.09],
  [1.41, 0.44, 3.12],
  [3.38, 2.94, 1.43],
  [3.55, 1.13, 2.36],
  [3.48, -0.38, 3.05],
  [1.53, 4.27, 0],
  [2.78, 5.05, 0.67],
  [1.03, 5.48, -0.38],
  [3.95, 4.83, 1.45],
  [5.09, 4.82, 1.63],
  [5.84, 3.24, 1.22],
  [5.36, 0.39, 1.56],
  [6.49, -0.22, 1.25],
  [6.45, 1.2, 1.18],
  [5.27, 1.83, -2.68],
  [6.64, 2.57, 0.81],
  [6.56, 4.85, 1.54],
  [2.26, 6.32, 0.19],
  [1.24, 6.85, -0.26],
].map(([x, z, yaw]) => ({ x, z, yaw }))

export function chooseSpawn(players) {
  return (
    spawns.find((p) => players.every((other) => Math.hypot(other.x - p.x, other.z - p.z) > 0.72)) ??
    spawns[0]
  )
}
