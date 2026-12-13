import { validLook, palettes, shirtIndex } from './human/settings.js'

// Both ends share the same profile constraints and the same wire format.
export const colors = [
  ['Clay', '#df6847'],
  ['Honey', '#f0b449'],
  ['Pine', '#4aa98a'],
  ['Blue', '#649fdd'],
  ['Lilac', '#ad8ad8'],
  ['Oat', '#eee0c8'],
]

export function profile(name, color, human) {
  if (typeof name !== 'string' || !Number.isInteger(color) || !colors[color]) return null
  if (human != null && !validLook(human)) return null
  const clean = name
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean || clean.length > 20) return null
  return human ? { name: clean, color, human: human.slice() } : { name: clean, color }
}

export function badgeColor({ color, human }) {
  return human ? palettes.shirtTone[human[shirtIndex]][1] : colors[color][1]
}

export const packetBytes = 8
export const sendEvery = 1000 / 15
// The order also defines the number shortcuts in the emote picker.
export const emotes = ['wave', 'clap', 'dance', 'cheer', 'shrug', 'bow', 'flex', 'dab']
export const emoteDelay = 450
export const flightTime = 2100
export const throwDelay = 3200
const turns = 32768 / Math.PI

// One fixed-size packet per moving player. The server supplies the sender ID.
// Positions use millimetres so a stop at a doorway doesn't round into the wall.
export function packPose({ x, z, yaw }, id = 0) {
  const data = new DataView(new ArrayBuffer(packetBytes))
  data.setUint16(0, id)
  data.setInt16(2, Math.round(x * 1000))
  data.setInt16(4, Math.round(z * 1000))
  data.setInt16(6, Math.round(yaw * turns))
  return data.buffer
}

export function unpackPose(packet) {
  if (!(packet instanceof ArrayBuffer) || packet.byteLength !== packetBytes) return null
  const data = new DataView(packet)
  return {
    id: data.getUint16(0),
    x: data.getInt16(2) / 1000,
    z: data.getInt16(4) / 1000,
    yaw: data.getInt16(6) / turns,
  }
}
