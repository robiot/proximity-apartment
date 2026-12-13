// Bake a single, compact collision map for the browser and Durable Object.
// The server never has to build the furniture or load Three.js.
import { writeFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { buildRooms } from '../src/apartment/apartment.js'
import { bounds, canStand } from '../src/apartment/layout.js'

export function bakeFloor() {
  const scale = 20
  const width = Math.round((bounds.right - bounds.left) * scale)
  const height = Math.round((bounds.bottom - bounds.top) * scale)
  const open = new Uint8Array(width * height)
  const xAt = (i) => bounds.left + (i + 0.5) / scale
  const zAt = (j) => bounds.top + (j + 0.5) / scale
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) open[j * width + i] = Number(canStand(xAt(i), zAt(j), 0.28))

  // Project solid parts at body height onto the floor. Leave feet, rugs,
  // overhead lights, decorative branches and the arch above the foyer out.
  const box = new Box3()
  const size = new Vector3()
  const radius = 0.17
  for (const { root } of buildRooms()) {
    root.updateMatrixWorld()
    root.traverse((node) => {
      if (!node.isMesh || node.userData.noShade) return
      box.setFromObject(node, true)
      const { min, max } = box
      if (max.y < 0.15 || min.y > 1.64) return
      box.getSize(size)
      if (size.x * size.y * size.z < 0.0003 || Math.min(size.x, size.z) < 0.02) return
      const left = Math.max(0, Math.floor((min.x - radius - bounds.left) * scale))
      const right = Math.min(width, Math.ceil((max.x + radius - bounds.left) * scale))
      const top = Math.max(0, Math.floor((min.z - radius - bounds.top) * scale))
      const bottom = Math.min(height, Math.ceil((max.z + radius - bounds.top) * scale))
      for (let j = top; j < bottom; j++) {
        const z = zAt(j)
        const dz = Math.max(min.z - z, 0, z - max.z)
        for (let i = left; i < right; i++) {
          const x = xAt(i)
          const dx = Math.max(min.x - x, 0, x - max.x)
          if (dx * dx + dz * dz < radius * radius) open[j * width + i] = 0
        }
      }
    })
  }

  // Discard isolated pockets between pieces of furniture.
  const queue = [
    Math.floor((4.8 - bounds.top) * scale) * width + Math.floor((1.6 - bounds.left) * scale),
  ]
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]
    if (open[cell] !== 1) continue
    open[cell] = 2
    queue.push(cell - 1, cell + 1, cell - width, cell + width)
  }
  if (queue.length < 10000) throw new Error('Blocked entrance')
  const spans = []
  for (let cell = 0; cell < open.length; cell++) {
    if (open[cell] !== 2) continue
    spans.push(cell)
    while (open[cell] === 2) cell++
    spans.push(cell)
  }
  return { width, height, scale, spans }
}

if (import.meta.main)
  writeFileSync(new URL('../src/floor.json', import.meta.url), JSON.stringify(bakeFloor()) + '\n')
