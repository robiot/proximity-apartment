import { roomAt } from './apartment/layout.js'
import { cellAt, centerOf, clearLine, height, isOpen, width } from './world.js'

// Search only on a floor / map tap. Reuse the buffers on subsequent taps.
let queue, parents
const steps = [1, -1, width, -width, width + 1, width - 1, 1 - width, -width - 1]

function nearest(x, z) {
  const target = cellAt(x, z)
  if (isOpen(target)) return target
  const room = roomAt(x, z)
  if (!room) return -1
  let best = -1,
    distance = Infinity
  // Furniture can cover the centre of the tapped room.
  for (let i = cellAt(room.x1, room.z1); i <= cellAt(room.x2 - 0.001, room.z2 - 0.001); i++) {
    if (!isOpen(i)) continue
    const p = centerOf(i)
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < distance && roomAt(p.x, p.z) === room) {
      best = i
      distance = d
    }
  }
  return best
}

export function findPath(from, to) {
  const start = cellAt(from.x, from.z),
    end = nearest(to.x, to.z)
  if (!isOpen(start) || end < 0 || start === end) return []
  if (clearLine(from, centerOf(end))) return [centerOf(end)]
  parents ??= new Int32Array(width * height)
  queue ??= new Int32Array(width * height)
  parents.fill(-1)
  parents[start] = start
  queue[0] = start
  let tail = 1
  for (let head = 0; head < tail && parents[end] < 0; head++) {
    const cell = queue[head]
    for (const step of steps) {
      const next = cell + step
      if (!isOpen(next) || parents[next] >= 0) continue
      if (Math.abs(step) !== 1 && Math.abs(step) !== width) {
        const side = step > 0 ? width : -width
        if (!isOpen(cell + side) || !isOpen(next - side)) continue
      }
      parents[next] = cell
      queue[tail++] = next
    }
  }
  if (parents[end] < 0) return []
  const reversed = []
  for (let i = end; i !== start; i = parents[i]) reversed.push(centerOf(i))
  // Pull corners straight so a route across a room doesn't follow grid axes.
  const path = []
  let anchor = from
  for (let i = reversed.length - 1; i >= 0; i--) {
    if (i > 0 && clearLine(anchor, reversed[i - 1])) continue
    anchor = reversed[i]
    path.push(anchor)
  }
  return path
}
