import { clearLine, voiceRange } from './world.js'

// Listen from the avatar's position, even with the camera pulled back.
export function acoustics(listener, speaker, yaw) {
  const dx = speaker.x - listener.x,
    dz = speaker.z - listener.z
  const distance = Math.hypot(dx, dz)
  const t = Math.min(1, Math.max(0, (distance - 1.45) / (voiceRange - 1.45)))
  const blocked = distance < voiceRange && !clearLine(listener, speaker, true)
  const fade = (1 - t) ** 2 * (1 + 2 * t)
  return {
    distance,
    gain: fade * (blocked ? 0.27 : 1),
    cutoff: blocked ? 1170 : 16000 - 7400 * t,
    pan: (0.74 * (dx * Math.cos(yaw) - dz * Math.sin(yaw))) / Math.max(distance, 0.8),
  }
}
