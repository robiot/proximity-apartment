import { MathUtils } from 'three'
import { flightTime } from './protocol.js'

const { smoothstep, lerp } = MathUtils
const { sin, cos, PI } = Math

const duration = {
  wave: 1.5,
  clap: 2.15,
  dance: 4.35,
  cheer: 2.25,
  shrug: 1.85,
  bow: 1.9,
  flex: 2.45,
  dab: 1.7,
  throw: 0.82,
  fall: flightTime / 1000,
}

// Blend over the walk cycle. A small hip dip lets the existing leg solvers
// bend both knees without moving planted feet.
export function gestureFrame(action, now) {
  if (!action) return null
  const t = (now - action.start) / 1000
  const end = duration[action.name]
  if (!(t >= 0 && t < end)) return null
  const quick = action.name === 'throw' || action.name === 'fall'
  const weight = smoothstep(t, 0, quick ? 0.16 : 0.3) * (1 - smoothstep(t, end - 0.32, end))
  const beat = t * PI * 2
  let dip = 0
  switch (action.name) {
    case 'dance':
      dip = 0.068 * cos(beat) ** 2
      break
    case 'cheer':
      dip = 0.065 * (0.5 + 0.5 * cos(beat * 1.65))
      break
    case 'throw':
    case 'fall':
      dip = 0.1 * (1 - smoothstep(t, 0.16, 0.31))
      break
    case 'dab':
      dip = 0.052
      break
  }
  return { name: action.name, t, beat, weight, dip: weight * dip }
}

// The robot has straight arms. The human's bind pose already splays its
// upper arms and bends the elbows, so compensate in joint space.
export function poseGesture(rig, frame, human) {
  if (!frame || frame.name === 'wave') return
  const { name, weight: w, t, beat } = frame
  const torso = rig.chest.rotation
  const head = rig.head.rotation
  const rock = sin(beat)
  const pump = cos(beat * 1.65)
  const push = smoothstep(t, 0.14, 0.32)
  switch (name) {
    case 'clap':
      head.x += w * (0.085 + 0.045 * cos(beat * 2.2))
      break
    case 'dance':
      torso.y += w * 0.32 * rock
      torso.z += w * 0.23 * rock
      head.x += w * 0.18 * cos(beat * 2)
      head.z -= w * 0.15 * rock
      break
    case 'cheer':
      torso.x += w * (0.13 * pump - 0.07)
      head.x -= w * (0.15 - 0.08 * pump)
      break
    case 'shrug':
      head.z += 0.27 * w
      head.y += 0.25 * w * sin(t * 5)
      break
    case 'bow':
      torso.x += 0.91 * w * sin((PI * t) / 1.9)
      head.x += 0.34 * w
      break
    case 'flex':
      torso.y += w * 0.26 * sin(4 * t)
      head.y += w * 0.42 * sin(4 * t)
      head.x -= 0.18 * w
      break
    case 'dab':
      torso.z -= w * 0.32
      torso.y += w * 0.38
      head.x += w * 0.63
      head.y -= w * 0.65
      break
    case 'throw':
      torso.x += w * (0.6 * push - 0.21)
      head.x -= w * 0.21 * push
      break
    case 'fall':
      head.x -= 0.28 * w
      break
  }

  for (const side of rig.sides) {
    const { s, arm, elbow, hand } = side
    // Angles are mirrored in the plane of the body, positive roll moves
    // the hand out to that side. All joints return to gait poses on release.
    const reach = (pitch, roll, bend, curl, wrist = 0, twist = 0) => {
      const a = arm.rotation,
        e = elbow.rotation,
        h = hand.rotation
      a.set(lerp(a.x, pitch, w), lerp(a.y, s * twist, w), lerp(a.z, s * (roll - (human ? 0.23 : 0)), w))
      e.set(lerp(e.x, bend + (human ? 0.29 : 0), w), 0, lerp(e.z, s * (curl + (human ? 0.15 : 0)), w))
      h.set(lerp(h.x, 0, w), lerp(h.y, s * wrist, w), lerp(h.z, 0, w))
    }
    switch (name) {
      case 'clap': {
        const open = 0.5 + 0.5 * cos(beat * 2.2)
        const roll = (human ? -0.105 : -0.07) + 0.42 * open
        reach(-0.63, roll, -1.23, (human ? -0.695 : -0.545) + 0.29 * open)
        hand.rotation.z = s * w * ((human ? 0.815 : 0.5) - 0.38 * open)
        break
      }
      case 'dance':
        reach(-0.54 - s * 0.6 * rock, 1.15 + s * 0.83 * rock, -0.92, 0.65 + s * 0.36 * cos(beat), 0.5)
        break
      case 'cheer':
        reach(-0.12, 2.38 - 0.43 * pump, -0.32, 0.4 + 0.37 * pump, 0.35)
        break
      case 'shrug':
        reach(-0.28, 0.59, -1.28, 0.85, -1.38)
        break
      case 'bow':
        if (s < 0) reach(-0.91, 0.05, -0.6, -1.68, 0.44)
        else reach(0.92, 0.19, -0.21, 0)
        break
      case 'flex':
        reach(-0.12, 1.61 + 0.08 * sin(beat * 2), -0.34, 1.78, 0.88)
        break
      case 'dab':
        if (s > 0) reach(-0.2, 2.25, -0.03, 0.02)
        else reach(-1.6, 0.35, -1.42, -1.48, 0.42)
        break
      case 'throw':
        reach(0.48 - 2.22 * push, 0.31 - 0.2 * push, -1.27 * (1 - push), 0, 0.9)
        break
      case 'fall':
        reach(0.55 * s * rock, 1.96 + 0.49 * sin(12 * t + s), -0.47, 0.42, 0.68)
        side.thigh.rotation.x -= w * (0.44 + 0.36 * s * rock)
        side.knee.rotation.x += w * (0.93 + 0.69 * s * rock)
        break
    }
  }
}

// Rise above the 1.14 m railing before drifting outwards. Rotate about
// the body centre rather than the feet so the arc stays continuous.
export function flightPose(elapsed, height) {
  const t = Math.max(0, elapsed / 1000 - 0.23)
  const turn = smoothstep(t, 0.12, 1.62)
  const pitch = -turn * PI * 1.45
  const roll = turn * 1.32
  const centre = height * 0.52
  return {
    pitch,
    roll,
    x: centre * sin(roll),
    y: t * (6.55 - 5.35 * t) + centre * (1 - cos(pitch) * cos(roll)),
    z: -5.4 * Math.max(0, t - 0.235) * smoothstep(t, 0.235, 0.46) - centre * sin(pitch) * cos(roll),
  }
}
