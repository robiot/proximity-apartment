import { Vector3, Quaternion, MathUtils } from 'three'
import { walkSpeed, runSpeed } from '../world.js'
import { poseGesture } from '../gestures.js'

const { clamp, lerp, smoothstep } = MathUtils
const PI = Math.PI
// Solve in unrotated character space. The avatar root handles navigation.
const direction = new Vector3(),
  pole = new Vector3(),
  knee = new Vector3()
const upperRotation = new Quaternion(),
  lowerRotation = new Quaternion(),
  ankleRotation = new Quaternion()
const sideways = new Vector3(1, 0, 0)

class Leg {
  hip = new Vector3()
  target = new Vector3()
  upper = new Vector3()
  lower = new Vector3()

  constructor(links, sign) {
    this.sign = sign
    for (const part of ['thigh', 'calf', 'foot', 'arm', 'forearm', 'hand']) {
      this[part] = links.get(part + (sign === 1 ? 'L' : 'R'))
    }
  }
  fit() {
    this.upper.subVectors(this.calf.start, this.thigh.start)
    this.lower.subVectors(this.foot.start, this.calf.start)
    this.a = this.upper.length()
    this.b = this.lower.length()
    this.upper.normalize()
    this.lower.normalize()
  }

  // During contact the ankle travels backward at the player's ground speed.
  // During recovery the heel rises first, then the leg swings past the knee.
  step(hips, phase, step, amount, run, forward, across, pivot) {
    const s = this.sign
    const cycle = (phase + (s === 1 ? 0 : 0.5)) % 1
    const contact = 0.52 - run * 0.15
    const u = Math.max(0, (cycle - contact) / (1 - contact))
    const lift = Math.sin(u * PI) ** 2
    const swing = u === 0 ? contact - 2 * cycle : -contact * Math.cos(u * PI)
    this.pitch = amount * lift * ((0.42 + run * 0.44) * (1.45 - u) - 0.13 * u) * (0.4 + 0.6 * forward)
    this.target.copy(this.foot.start)
    // Give a sidestep room for both feet without crossing the knees.
    this.target.x += amount * (s * (0.156 * Math.abs(across) - 0.056) + swing * step * across * 0.65)
    this.target.z += swing * step * amount * (pivot ? s * pivot : forward)
    this.target.y += lift * amount * (0.127 + run * 0.14) * (1.43 - 0.77 * u)
    this.hip
      .subVectors(this.thigh.start, hips.start)
      .applyQuaternion(hips.bone.quaternion)
      .add(hips.bone.position)
    const dx = this.target.x - this.hip.x,
      dz = this.target.z - this.hip.z
    return (
      this.hip.y -
      this.target.y -
      Math.sqrt(Math.max(0, (this.a + this.b - 0.001) ** 2 - dx * dx - dz * dz))
    )
  }
  solve(drop) {
    this.hip.y -= drop
    direction.subVectors(this.target, this.hip)
    const d = direction.length()
    direction.normalize()
    // The pole keeps the knee pointing forwards as the pelvis twists.
    pole.set(0.08 * this.sign, 0, 1)
    pole.addScaledVector(direction, -pole.dot(direction)).normalize()
    const along = clamp((this.a ** 2 - this.b ** 2 + d * d) / (2 * d), -this.a, this.a)
    knee
      .copy(direction)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, this.a ** 2 - along ** 2)))
    upperRotation.setFromUnitVectors(this.upper, knee.normalize())
    knee.multiplyScalar(this.a).add(this.hip)
    lowerRotation.setFromUnitVectors(this.lower, direction.subVectors(this.target, knee).normalize())
    const thigh = this.thigh.bone
    thigh.quaternion.copy(thigh.parent.quaternion).invert().multiply(upperRotation)
    this.calf.bone.quaternion.copy(upperRotation).invert().multiply(lowerRotation)
    ankleRotation.setFromAxisAngle(sideways, this.pitch)
    this.foot.bone.quaternion.copy(lowerRotation).invert().multiply(ankleRotation)
  }
  swingArms(stride, amount, run, wave, age) {
    const s = this.sign
    const raise = s === -1 ? wave : 0
    const arm = this.arm.bone.rotation,
      elbow = this.forearm.bone.rotation
    const swing = s * stride
    arm.set(
      lerp(0.025 + (0.41 + 0.27 * run) * swing, -0.19, raise),
      -0.035 * s * amount + 0.46 * raise,
      lerp(s * (0.02 * amount - 0.05), -0.98, raise),
    )
    elbow.set(
      lerp(-0.086 - amount * (0.14 + 0.79 * run) + 0.07 * swing, -0.34, raise),
      0,
      lerp(-s * 0.038, -1.88 + 0.24 * Math.sin(age * 14), raise),
    )
    this.hand.bone.rotation.set(
      0.035 * swing,
      0.04 * s + 1.01 * raise,
      (-0.25 + 0.23 * Math.sin(age * 14 + 0.45)) * raise,
    )
  }
}

export class Gait {
  phase = 0
  amount = 0
  run = 0
  turn = 0
  forward = 1
  across = 0
  pivot = 0
  constructor(links) {
    this.hips = links.get('hips')
    this.spine = links.get('spine').bone
    this.chest = links.get('chest').bone
    this.head = links.get('head').bone
    this.sides = [new Leg(links, 1), new Leg(links, -1)]
    this.rig = {
      chest: this.chest,
      head: this.head,
      sides: this.sides.map((side) => ({
        s: side.sign,
        arm: side.arm.bone,
        elbow: side.forearm.bone,
        hand: side.hand.bone,
        thigh: side.thigh.bone,
        knee: side.calf.bone,
      })),
    }
  }
  fit() {
    for (const side of this.sides) side.fit()
    this.scale = (this.sides[0].a + this.sides[0].b) / 0.861
  }
  reset() {
    this.phase = this.amount = this.run = this.turn = 0
    this.yaw = undefined
    this.forward = 1
    this.across = this.pivot = 0
  }
  // Derive local movement from the same interpolated positions used to
  // draw each player. This also covers backing up in first person.
  travel(dx, dz, yaw) {
    const length = Math.hypot(dx, dz)
    if (length < 0.00001) return
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    this.forward = (dx * sin + dz * cos) / length
    this.across = (dx * cos - dz * sin) / length
  }
  pose(now, dt, distance, yaw, waveStart, preview = false, breath = 0, gesture) {
    // The unplayed wave starts at -Infinity. Keep its sine terms finite.
    const age = clamp((now - waveStart) / 1000, 0, 1.5)
    const wave = age >= 0 && age < 1.5 ? smoothstep(age, 0, 0.32) * (1 - smoothstep(age, 1.12, 1.5)) : 0
    const speed = Math.min(runSpeed, distance / Math.max(0.001, dt))
    const delta = yaw - (this.yaw ?? yaw)
    const angle = preview ? 0 : Math.atan2(Math.sin(delta), Math.cos(delta))
    this.yaw = yaw
    const turning = speed < 0.08 && Math.abs(angle) > 0.0001
    if (turning) this.pivot = Math.sign(angle)
    else if (speed >= 0.08 || preview) this.pivot = 0
    const ease = 1 - Math.exp(-dt * 16)
    const effort = turning ? Math.min(0.52, (Math.abs(angle) / dt) * 0.24) : Math.min(1, speed / 1.12)
    this.amount = lerp(this.amount, effort, ease)
    this.run = lerp(this.run, smoothstep(speed, walkSpeed + 0.18, runSpeed), ease)
    this.turn = lerp(this.turn, clamp(angle / dt, -3, 3), ease)
    if (this.amount < 0.003) this.amount = 0
    if (Math.abs(this.turn) < 0.004) this.turn = 0
    const { amount, run, turn, scale, pivot } = this
    const forward = pivot || preview ? 1 : this.forward
    const across = pivot || preview ? 0 : this.across
    const step = (pivot ? 0.19 : (0.677 + 0.272 * run) * (1 - 0.3 * Math.abs(across))) * scale
    this.phase = (this.phase + (pivot ? Math.abs(angle) * 0.19 : distance) / (step * 2)) % 1
    const t = this.phase * 2 * PI
    const swing = amount * Math.cos(t) * forward,
      sway = amount * Math.sin(t)
    const hips = this.hips.bone
    hips.position.copy(this.hips.start)
    hips.position.x += sway * 0.033 * scale
    hips.position.y -= amount * (0.017 + 0.052 * Math.cos(t) ** 2 + 0.027 * run) * scale
    if (gesture) hips.position.y -= gesture.dip * scale
    hips.rotation.set(0, -0.112 * swing, -0.034 * sway)
    let drop = 0
    for (const leg of this.sides)
      drop = Math.max(drop, leg.step(this.hips, this.phase, step, amount, run, forward, across, pivot))
    hips.position.y -= drop
    for (const leg of this.sides) {
      leg.solve(drop)
      leg.swingArms(swing, amount, run, wave, age)
    }
    const lean = (0.057 + 0.119 * run) * amount * forward
    this.spine.rotation.set(
      lean * 0.73,
      0.141 * swing + 0.019 * turn,
      0.027 * sway + 0.025 * turn - 0.068 * amount * across,
    )
    this.chest.rotation.set(
      lean * 0.27 - 0.012 * breath,
      0.103 * swing + 0.033 * turn - 0.109 * wave,
      0.031 * sway + 0.041 * wave,
    )
    this.head.rotation.set(
      -lean * 0.76 + 0.012 * breath,
      -0.102 * swing + 0.072 * turn + 0.11 * wave,
      -0.013 * sway + 0.021 * breath,
    )
    poseGesture(this.rig, gesture, true)
    return amount > 0 || turn !== 0 || age < 1.5 || !!gesture
  }
}
