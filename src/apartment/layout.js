// Metres. Each side is built from inside its room, with half the shared wall thickness.
export const H = 3.8
export const rooms = []
function room(name, x1, x2, z1, z2, paint) {
  const r = {
    name,
    id: rooms.length,
    x1,
    x2,
    z1,
    z2,
    x: (x1 + x2) / 2,
    z: (z1 + z2) / 2,
    w: x2 - x1,
    d: z2 - z1,
    paint,
    lights: [],
    doors: [],
    outline: [
      [x1, z1],
      [x2, z1],
      [x2, z2],
      [x1, z2],
    ],
  }
  rooms.push(r)
  return r
}

export const salon = room('Piano salon', -4.45, 4.45, -3.7, 3.7, 0xead8bc)
export const kitchen = room('Kitchen', 4.45, 11.15, -3.7, 3.7, 0xe4d8bf)
export const balcony = room('Balcony', 4.45, 11.15, -6.35, -3.7, 0xead8bc)
export const hall = room('Foyer', 4.04, 7.1, 6, 9.4, 0xefe0c6)
export const lounge = room('TV lounge', -4.45, 0, 3.7, 9.4, 0x596c61)
export const jade = room('Jade bedroom', -2.95, 1.8, 9.4, 14.05, 0xa2b2a0)
export const bath = room('Bath & laundry', 1.8, 4.65, 9.4, 14.05, 0xbcc2b6)
export const guest = room('Guest bedroom', 6.95, 11.6, 9.4, 14.05, 0xdec9ae)
export const main = room('Main suite', 8.9, 14.45, 3.7, 9.4, 0xe6ccb4)
export const closet = room('Walk-in closet', 11.6, 14.45, 9.4, 14.05, 0xeddbc2)
export const suite = room('En suite', 11.15, 14.45, -0.95, 3.7, 0xd3d2ba)

// The inner hall wraps around the entrance. Keep the private rooms off its
// two sides, leaving a single opening from the front door toward the window.
export const gallery = room('Inner hall', 0, 8.9, 3.7, 9.4, 0xe5d5ba)
gallery.recess = hall
gallery.outline.splice(
  3,
  0,
  [hall.x2, hall.z2],
  [hall.x2, hall.z1],
  [hall.x1, hall.z1],
  [hall.x1, hall.z2],
)
gallery.x = (gallery.x1 + hall.x1) / 2

hall.frontDoor = 5.445
main.shelves = { z: 6.04, width: 1.87, depth: 0.444 }

// Window offsets use the local wall axis, viewed from inside.
salon.windows = {
  north: [
    [-2.77, 1.98],
    [0, 1.98],
    [2.77, 1.98],
  ],
}
kitchen.windows = { north: [[-1.49, 2.35]] }
lounge.windows = { west: [[0, 1.85]] }
jade.windows = guest.windows = { south: [[0, 2.05]] }
main.windows = { east: [[0, 2.65]] }
bath.windows = { south: [[0, 1.38]] }
suite.windows = { north: [[0.354, 1.35]] }
suite.screen = { end: suite.x + 0.37, z: suite.z1 + 1.69 }

export const doors = []
function connect(a, b, p, width, arch = false) {
  const alongZ = a.x2 === b.x1
  const wall = alongZ ? b.x1 : b.z1
  const door = { a, b, p, width, alongZ, wall, arch }
  a.doors.push(door)
  b.doors.push(door)
  doors.push(door)
}
connect(salon, kitchen, 0, 2.45)
connect(salon, gallery, 1.65, 2.1)
connect(kitchen, gallery, 5.95, 2.27)
connect(gallery, hall, hall.frontDoor, 1.696, true)
connect(balcony, kitchen, 9.02, 1.78)
connect(lounge, gallery, 6.91, 1.36)
connect(gallery, jade, 0.93, 1.06)
connect(gallery, bath, 3.19, 1.02)
connect(gallery, guest, 7.86, 1.06)
connect(gallery, main, 7.89, 1.22)
connect(main, closet, 13.03, 1.16)
connect(suite, main, 13.03, 1.07)

export const bounds = {
  left: Math.min(...rooms.map((r) => r.x1)),
  right: Math.max(...rooms.map((r) => r.x2)),
  top: Math.min(...rooms.map((r) => r.z1)),
  bottom: Math.max(...rooms.map((r) => r.z2)),
}

export function fits(r, x, z, rx = 0, rz = 0) {
  if (x - rx < r.x1 || x + rx > r.x2 || z - rz < r.z1 || z + rz > r.z2) return false
  const cut = r.recess
  return !cut || x + rx <= cut.x1 || x - rx >= cut.x2 || z + rz <= cut.z1
}
export function roomAt(x, z) {
  return rooms.find((r) => fits(r, x, z))
}
export function canStand(x, z, margin = 0.21) {
  const room = roomAt(x, z)
  if (!room) return false
  // The thin glass pane doesn't occupy cells in the lighting / collision grid.
  if (room === suite && x < suite.screen.end + margin && Math.abs(z - suite.screen.z) < margin)
    return false
  if (fits(room, x, z, margin, margin)) return true
  return room.doors.some(
    (d) =>
      Math.abs((d.alongZ ? x : z) - d.wall) <= margin &&
      Math.abs((d.alongZ ? z : x) - d.p) < d.width / 2 - 0.11,
  )
}
