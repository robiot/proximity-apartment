import { rooms, salon, kitchen, balcony, suite } from './layout.js'

// Each opening narrows the horizontal view into the next room. Keep separate
// paths through the same room, since they can reveal different exits.
const openings = new Map(rooms.map((r) => [r, [...r.doors]]))
function windowView(a, b, p, width) {
  const opening = { a, b, p, width, wall: b.z1, alongZ: false }
  openings.get(a).push(opening)
  openings.get(b).push(opening)
}
for (const r of [salon, kitchen, suite]) {
  for (const [offset, width] of r.windows.north) windowView(balcony, r, r.x + offset, width)
}

const path = new Set()
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))

function visit(room, eye, direction, spread) {
  room.root.visible = true
  path.add(room)
  for (const door of openings.get(room)) {
    const { a, b, p, width, alongZ, wall } = door
    const next = room === a ? b : a
    if (path.has(next)) continue
    const distance = wall - (alongZ ? eye.x : eye.z)
    if ((room === a ? distance : -distance) < -0.12) continue
    const offset = p - (alongZ ? eye.z : eye.x)
    const radius = width / 2 + 0.08
    let middle = direction,
      half = spread
    // At the threshold, the near plane can already be in the adjacent room.
    if (Math.abs(distance) > 0.12 || Math.abs(offset) > radius) {
      const bearing = (u) => (alongZ ? Math.atan2(distance, -u) : Math.atan2(u, -distance))
      const edge = bearing(offset - radius)
      const span = wrap(bearing(offset + radius) - edge)
      const angle = edge + span / 2
      const delta = wrap(angle - direction)
      const size = Math.abs(span) / 2
      if (Math.abs(delta) > spread + size) continue
      if (spread === Math.PI) {
        middle = angle
        half = size
      } else {
        const lo = Math.max(-spread, delta - size)
        const hi = Math.min(spread, delta + size)
        middle += (hi + lo) / 2
        half = (hi - lo) / 2
      }
    }
    visit(next, eye, middle, half)
  }
  path.delete(room)
}

export function showRooms(current, camera) {
  for (const r of rooms) r.root.visible = !current
  if (!current) return
  let spread = Math.PI
  if (camera.isPerspectiveCamera) {
    const pitch = Math.abs(camera.rotation.x)
    const tangent = Math.tan((camera.fov * Math.PI) / 360)
    const depth = Math.cos(pitch) - tangent * Math.sin(pitch)
    if (depth > 0) spread = Math.atan2(tangent * camera.aspect, depth)
  }
  visit(current, camera.position, -camera.rotation.y, spread)
}
