import { canWalk, runSpeed, walkSpeed } from './world.js'

const tau = Math.PI * 2
export const wrap = (yaw) => yaw - Math.round(yaw / tau) * tau
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function advance(player, dx, dz) {
  // Keep substeps smaller than a collision cell, even at a low frame rate.
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.024)
  for (let i = 0; i < steps; i++) {
    const x = player.x + dx / steps,
      z = player.z + dz / steps
    if (canWalk(x, z)) {
      player.x = x
      player.z = z
    } else if (canWalk(x, player.z)) player.x = x
    else if (canWalk(player.x, z)) player.z = z
  }
}

export class Motion {
  path = []
  constructor(player) {
    this.player = player
    this.yaw = player.yaw
    this.face = player.yaw
  }

  step(dt, input) {
    const { player } = this
    const x = player.x,
      z = player.z,
      yaw = player.yaw
    const { ahead = 0, across = 0, turn = 0, run } = input
    this.yaw = wrap(this.yaw + turn * dt * 2.32)
    const speed = (run ? runSpeed : walkSpeed) * dt
    if (ahead || across || turn) this.path = []
    if (this.path.length) {
      const target = this.path[0]
      const dx = target.x - x,
        dz = target.z - z
      const distance = Math.hypot(dx, dz)
      const ratio = Math.min(1, speed / Math.max(0.001, distance))
      advance(player, dx * ratio, dz * ratio)
      this.face = Math.atan2(-dx, -dz)
      if (distance <= speed + 0.0001) {
        player.x = target.x
        player.z = target.z
        this.path.shift()
      } else if (Math.hypot(player.x - x, player.z - z) < 0.0001) this.path = []
      if (this.follow) this.yaw = wrap(this.yaw + wrap(this.face - this.yaw) * (1 - Math.exp(-dt * 5)))
    } else if (ahead || across) {
      const distance = speed / Math.max(Math.hypot(ahead, across), 1)
      const dx = (across * Math.cos(this.yaw) - ahead * Math.sin(this.yaw)) * distance
      const dz = (-ahead * Math.cos(this.yaw) - across * Math.sin(this.yaw)) * distance
      advance(player, dx, dz)
      this.face = Math.atan2(-dx, -dz)
    }
    if (input.firstPerson || turn) this.face = this.yaw
    const delta = wrap(this.face - yaw)
    player.yaw = wrap(Math.abs(delta) < 0.002 ? this.face : yaw + delta * (1 - Math.exp(-dt * 16)))
    this.turning = Math.abs(delta) >= 0.002
    this.distance = Math.hypot(player.x - x, player.z - z)
    return this.distance > 0 || player.yaw !== yaw
  }
}

// Render about one network sample behind. Interpolate the shortest turn at
// ±π and never extrapolate idle players past walls after a lost connection.
export class Remote {
  constructor(player) {
    Object.assign(this, player)
    this.samples = []
  }
  push(pose, now) {
    const queue = this.samples
    if (!queue.length) queue.push({ x: this.x, z: this.z, yaw: this.yaw, at: now - 67 })
    queue.push({ ...pose, at: now })
    if (queue.length > 6) queue.shift()
  }
  interpolate(now) {
    const target = now - 85
    const q = this.samples
    if (!q.length) return 0
    while (q.length > 1 && q[1].at <= target) q.shift()
    const a = q[0],
      b = q[1] ?? a
    const t = a === b ? 1 : clamp((target - a.at) / Math.max(1, b.at - a.at), 0, 1)
    const x = this.x,
      z = this.z
    this.x = a.x + (b.x - a.x) * t
    this.z = a.z + (b.z - a.z) * t
    this.yaw = wrap(a.yaw + wrap(b.yaw - a.yaw) * t)
    if (a === b) q.length = 0
    return Math.hypot(x - this.x, z - this.z)
  }
}
