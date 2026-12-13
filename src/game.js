import * as T from 'three'
import {
  prepare,
  capture,
  draw,
  resize,
  renderer,
  camera,
  environment,
  cameraBlocked,
  setTime,
} from './apartment/render.js'
import { balcony, roomAt, salon } from './apartment/layout.js'
import { showRooms } from './apartment/visibility.js'
import { Avatar } from './avatar.js'
import { Controls } from './controls.js'
import { Motion, Remote, clamp, wrap } from './motion.js'
import { findPath } from './path.js'
import { canThrow, clearLine } from './world.js'
import { emoteDelay, throwDelay, flightTime } from './protocol.js'
import { decodeLook } from './human/settings.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const compact = matchMedia('(pointer:coarse)')
const narrow = matchMedia('(max-aspect-ratio: 1/1) and (max-width: 900px)')
const portrait = new T.PerspectiveCamera(37, 1, 0.04, 30)
const ray = new T.Raycaster()
const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
const point = new T.Vector3()
const viewSignature = new T.Matrix4()
const view = new T.Frustum()
const projection = new T.Matrix4()
const person = new T.Sphere(new T.Vector3(), 1.3)

function onScreen(p) {
  if (!roomAt(p.x, p.z)?.root.visible) return false
  person.center.set(p.x, 0.9, p.z)
  return view.intersectsSphere(person)
}

function detailAt(range, moving) {
  if (moving || compact.matches) return range < 3.6 ? 1 : 2
  return range < 1.45 ? 0 : range < 4.75 ? 1 : 2
}

// In third person, keep the player visible if somebody walks into the
// gap between their back and the camera.
function blocksView(peer, player) {
  const dx = player.x - camera.position.x,
    dz = player.z - camera.position.z
  const x = peer.x - camera.position.x,
    z = peer.z - camera.position.z
  const lengthSq = dx * dx + dz * dz
  const along = (x * dx + z * dz) / lengthSq
  return along > 0 && along < 0.92 && (x * dz - z * dx) ** 2 < 0.32 ** 2 * lengthSq
}

// Perspective and lighting for Forma portraits share the apartment canvas.
// The robot's custom shader is independent of these lights.
function characterLights(scene) {
  const key = new T.DirectionalLight(0xfff0df, 2.5)
  const fill = new T.DirectionalLight(0xd6eaff, 0.54)
  const rim = new T.DirectionalLight(0xcceaff, 3.2)
  const back = new T.DirectionalLight(0xffe2c5, 1.25)
  const sky = new T.HemisphereLight(0xe4eeff, 0xe6d7d0, 0.6)
  key.position.set(-1.1, 1.1, 1)
  fill.position.set(0.66, 0.36, 1)
  rim.position.set(0.73, 0.42, -0.93)
  back.position.set(-1, 0.45, -1.3)
  scene.add(key, fill, rim, back, sky)
  return (preview, night) => {
    key.intensity = preview ? 2.56 : night ? 1.06 : 1.86
    key.color.setHex(preview ? 0xfff0df : 0xffdaba)
    fill.intensity = preview ? 0.46 : 0.4
    rim.intensity = preview ? 3.4 : night ? 0.78 : 1.6
    back.intensity = preview ? 1.34 : night ? 0.93 : 1.38
    sky.intensity = preview ? 0.58 : night ? 0.27 : 0.52
  }
}

export class Game {
  actors = new T.Scene()
  illuminate = characterLights(this.actors)
  local = new Avatar(this.actors, environment, 0)
  others = new Map()
  previewYaw = -0.46
  lighting = 1
  ready = false
  worldDirty = true
  lastTime = 0
  tick = (now) => {
    this.frame = 0
    const dt = this.animating ? clamp((now - this.lastTime) * 0.001, 0.001, 0.09) : 1 / 60
    this.lastTime = now
    let animate
    let motion = false
    let current = salon
    const player = this.player
    const local = this.local
    const controller = this.motion
    if (player) {
      if (!player.airborne && controller.step(dt, this.controls)) {
        this.followThrow = null
        this.handlers.move(player)
      }
      const flight = player.airborne ? player : this.others.get(this.followThrow)
      const movingCamera = flight?.airborne ? this.flightCamera(flight, now) : this.placeCamera(dt)
      if (movingCamera) {
        this.settleAt = now + 145
        this.worldDirty = true
      }
      motion = now < this.settleAt
      if (!motion && this.wasMoving) this.worldDirty = true
      this.wasMoving = motion
      if (this.worldDirty)
        view.setFromProjectionMatrix(
          projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        )
      current = roomAt(camera.position.x, camera.position.z) ?? roomAt(player.x, player.z)
    }
    if (!motion && this.probeRoom !== current) {
      capture(current)
      this.probeRoom = current
      this.worldDirty = true
    }
    // Use the same visibility pass for the apartment and the avatars.
    // This skips skinning players behind closed walls as the camera moves.
    if (this.worldDirty) showRooms(current, camera)
    if (player) {
      local.place(player, now)
      local.root.visible =
        player.airborne ||
        (this.followThrow
          ? Math.hypot(camera.position.x - player.x, camera.position.z - player.z) > 0.75
          : this.distance > 1.04)
      animate =
        local.pose(now, dt, player.airborne ? 0 : controller.distance, false, 1) ||
        (player.airborne && now - local.action.start < flightTime) ||
        (!player.airborne &&
          (controller.turning ||
            controller.path.length > 0 ||
            controller.distance > 0 ||
            !!this.controls.turn ||
            this.recovering))
      for (const peer of this.others.values()) {
        const distance = peer.interpolate(now)
        const avatar = peer.avatar
        avatar.place(peer, now)
        const range = Math.hypot(peer.x - camera.position.x, peer.z - camera.position.z)
        avatar.root.visible = peer.airborne
          ? balcony.root.visible
          : range > 0.48 && onScreen(peer) && (!local.root.visible || !blocksView(peer, player))
        const active =
          avatar.root.visible && avatar.pose(now, dt, distance, false, detailAt(range, motion))
        if (active || peer.samples.length) animate = true
      }
    } else {
      if (this.studio) this.framePortrait()
      local.root.rotation.y = this.studio?.yaw ?? this.previewYaw
      const speed = this.studio?.speed ?? 0
      const moving = local.pose(now, dt, speed * dt, true)
      animate = speed > 0 || moving
    }
    const buffer = draw(
      now,
      this.actors,
      player ? camera : portrait,
      this.worldDirty,
      motion,
      player ? 0 : this.studio ? 2 : 1,
    )
    this.worldDirty = false
    if (player) {
      for (const peer of this.others.values()) this.positionLabel(peer)
      this.handlers.frame(now, buffer, renderer.info.render, animate || motion)
    }
    this.animating = animate
    if (animate) this.wake()
    else if (motion) {
      clearTimeout(this.restTimer)
      this.restTimer = setTimeout(this.wake, this.settleAt - now + 8)
    }
  }

  wake = () => {
    if (this.ready && !this.frame && !document.hidden) this.frame = requestAnimationFrame(this.tick)
  }

  constructor(handlers) {
    this.handlers = handlers
    this.controls = new Controls(
      document.getElementById('viewport'),
      document.getElementById('joystick'),
      {
        enabled: () => this.player && !document.querySelector('dialog[open]'),
        wake: this.wake,
        command: handlers.command,
        touch: handlers.touch,
        stop: () => {
          if (this.motion) this.motion.path = []
        },
        look: (dx, dy) => {
          if (this.player?.airborne) return
          this.followThrow = null
          if (this.player) {
            this.motion.yaw = wrap(this.motion.yaw + dx)
            this.motion.follow = false
            this.pitch = clamp(this.pitch + dy, -1.17, 1.12)
          } else this.previewYaw = wrap(this.previewYaw - dx)
          this.wake()
        },
        tap: (x, y) => this.tap(x, y),
        zoom: (amount) => {
          if (this.player) this.setZoom(this.zoom + amount)
        },
      },
    )
    renderer.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      this.ready = false
      handlers.notify('Graphics paused. Restoring…')
    })
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.ready = true
      this.probeRoom = null
      this.resize()
    })
    document.getElementById('viewport').prepend(renderer.domElement)
    window.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.controls.reset()
        this.animating = false
        cancelAnimationFrame(this.frame)
        this.frame = 0
      } else this.wake()
    })
  }

  async init() {
    await prepare()
    this.ready = true
    this.resize()
    setInterval(() => {
      if (this.player || this.studio || document.hidden || reduced.matches) return
      this.local.blinkStart = performance.now()
      this.wake()
    }, 4850)
  }

  resize() {
    const w = innerWidth,
      h = innerHeight
    resize(w, h)
    if (this.studio) this.measureStage()
    else if (!this.player) {
      const mobile = narrow.matches
      const headroom = document.querySelector('header').getBoundingClientRect().bottom
      const top = document.getElementById('outfit').getBoundingClientRect().top
      const size = mobile
        ? clamp((top - headroom - 34) / h, 0.15, 0.47)
        : clamp(0.76 - 110 / h, 0.47, 0.635)
      const x = mobile ? 0.5 : 0.727,
        y = mobile ? (top + headroom) / (2 * h) - 0.006 : 0.49
      const tilt = mobile ? clamp(top / h - 1, -0.67, -0.36) : -0.123
      camera.position.set(mobile ? -2.9 : -2.48, 1.32, 3.04)
      camera.rotation.set(tilt, mobile ? -0.41 : -0.035, 0, 'YXZ')
      camera.fov = mobile ? 77 : 62
      const height = this.local.height
      portrait.fov = 37
      portrait.position.set(0, height * 0.949, height / (size * 0.669))
      portrait.lookAt(0, height * 0.501, 0)
      portrait.setViewOffset(w, h, (0.5 - x) * w, (0.5 - y) * h, w, h)
    } else camera.fov = clamp(64 + (1 - camera.aspect) * 26, 64, 80)
    camera.updateProjectionMatrix()
    this.worldDirty = true
    this.wake()
  }

  measureStage() {
    this.stage = document.getElementById('modelStage').getBoundingClientRect()
    this.stageTop = document.getElementById('studioTop').getBoundingClientRect().bottom - this.stage.top
    this.stageBottom =
      this.stage.bottom - document.getElementById('studioBottom').getBoundingClientRect().top
    this.framePortrait()
  }

  framePortrait() {
    const { head, pitch, zoom } = this.studio
    const r = this.stage
    const height = this.local.height
    const w = innerWidth,
      h = innerHeight
    // Let the controls sit in the portrait's natural margins. On small
    // screens reserve extra space so the toolbar never hides the face.
    const top = Math.max(0, this.stageTop + 8 - r.height * (head ? 0.1 : 0.083))
    const bottom = head || r.width >= 450 ? 0 : Math.max(0, this.stageBottom + 4 - r.height * 0.087)
    const usable = Math.max(r.height - top - bottom, 1)
    const span =
      (head
        ? Math.max(0.515, (0.325 * usable) / r.width)
        : Math.max((height + 0.055) * 1.22, (1.04 * usable) / r.width)) / zoom
    const d = (span * h) / usable / (2 * Math.tan((23 * Math.PI) / 360))
    const y = (head ? height - 0.184 : height * 0.5) + this.studio.pan
    const z = head ? 0.07 : 0
    portrait.fov = 23
    portrait.position.set(0, y + Math.sin(pitch) * d, z + Math.cos(pitch) * d)
    portrait.lookAt(0, y, z)
    portrait.setViewOffset(
      w,
      h,
      (w - r.width) / 2 - r.left,
      (h - r.height - top + bottom) / 2 - r.top,
      w,
      h,
    )
  }

  studioView(view, model) {
    const opening = !this.studio
    if (!this.studio || !view) this.local.resetPose()
    this.studio = view
    this.local.look = model
    if (!view) this.resize()
    else if (opening) this.measureStage()
    this.wake()
  }

  async preview(color, model) {
    this.local.setColor(color)
    const change = !!this.local.look !== !!model || (model && model.height !== this.local.look?.height)
    const pending = this.local.setHuman(model)
    if (change && !this.player) {
      this.previewYaw = model ? -0.25 : -0.46
      this.local.resetPose()
      this.resize()
    }
    await pending
    this.wake()
  }

  async light(index) {
    this.pendingLight = index
    try {
      if (!(await setTime(index))) return
    } finally {
      if (this.pendingLight === index) this.pendingLight = null
    }
    this.lighting = index
    this.illuminate(!this.player, index === 2)
    this.local.uniforms.night.value = Number(index === 2)
    for (const other of this.others.values()) other.avatar.uniforms.night.value = Number(index === 2)
    this.probeRoom = null
    this.wake()
  }

  enter(player) {
    if (this.player?.airborne) {
      this.local.resetPose()
      this.motion = null
    }
    this.player = player
    this.illuminate(false, this.lighting === 2)
    this.local.setColor(player.color)
    // Reconnecting keeps the look direction, view mode and current path.
    if (this.motion) {
      this.motion.player = player
      this.wake()
      return
    }
    this.local.resetPose()
    this.motion = new Motion(player)
    this.distance = 2.6
    this.pitch = -0.206
    this.setZoom(2.6)
    this.resize()
  }
  clearPeers() {
    for (const id of this.others.keys()) this.remove(id)
  }
  leave() {
    this.throwAt = 0
    this.controls.reset()
    this.clearPeers()
    this.player = null
    this.illuminate(true, false)
    this.motion = null
    this.previewYaw = this.local.look ? -0.25 : -0.46
    this.local.root.visible = true
    this.local.root.position.set(0, 0, 0)
    this.local.resetPose()
    this.resize()
  }

  add(player, label) {
    const peer = new Remote(player)
    peer.label = label
    peer.avatar = new Avatar(this.actors, environment, peer.color)
    peer.avatar.uniforms.night.value = Number(this.lighting === 2)
    this.others.set(peer.id, peer)
    this.dressPeer(peer)
  }

  dressPeer(peer) {
    peer.avatar.setColor(peer.color)
    if (peer.human)
      peer.avatar
        .setHuman(decodeLook(peer.human), true)
        .then(this.wake)
        .catch(() => {
          if (!peer.avatar.root.parent) return
          peer.avatar.setHuman(null)
          this.handlers.notify('Couldn’t load a character. Showing the robot.')
          this.wake()
        })
    this.wake()
  }
  remove(id) {
    const peer = this.others.get(id)
    if (!peer) return
    if (this.followThrow === id) this.followThrow = null
    peer.label.remove()
    peer.avatar.dispose()
    this.others.delete(id)
    this.wake()
  }
  receive(pose) {
    const peer = this.others.get(pose.id)
    if (!peer || peer.airborne) return
    if (document.hidden) {
      peer.samples.length = 0
      Object.assign(peer, pose)
      this.handlers.spatialize()
    } else if (!this.frame && !this.worldDirty && !onScreen(peer) && !onScreen(pose)) {
      // A player in an unseen room can update the map and audio without
      // waking the GPU or interpolating an invisible walk cycle.
      Object.assign(peer, pose)
      this.handlers.offscreen()
    } else {
      peer.push(pose, performance.now())
      this.wake()
    }
  }

  positionLabel(peer) {
    const label = peer.label
    point.set(peer.x, peer.avatar.height + 0.165, peer.z).project(camera)
    const visible =
      peer.avatar.root.visible &&
      !peer.airborne &&
      point.z < 1 &&
      point.z > 0 &&
      Math.abs(point.x) < 0.97 &&
      Math.abs(point.y) < 0.99 &&
      clearLine(camera.position, peer, true)
    label.hidden = !visible
    if (visible) {
      const x = Math.round(((point.x + 1) * innerWidth) / 2),
        y = Math.round(((1 - point.y) * innerHeight) / 2)
      // Keep names inside a narrow viewport without measuring their width on every frame.
      label.style.transform = `translate3d(clamp(6px, ${x}px - 50%, 100vw - 100% - 6px),max(6px, ${y}px - 100%),0)`
    }
  }

  setZoom(value) {
    this.zoom = clamp(value, 0, 3.8)
    this.controls.firstPerson = this.zoom < 1.1
    this.handlers.view(this.controls.firstPerson)
    this.wake()
  }
  toggleView() {
    this.setZoom(this.controls.firstPerson ? 2.6 : 0)
  }

  placeCamera(dt) {
    const { x, z } = this.player
    const yaw = this.motion.yaw
    const dx = Math.sin(yaw) * Math.cos(this.pitch),
      dz = Math.cos(yaw) * Math.cos(this.pitch)
    // Sweep the boom from head level. Retract immediately before a wall
    // and ease back out only when the full segment is clear.
    let length = this.controls.firstPerson ? 0 : this.zoom
    const yAt = (d) =>
      this.local.eyes -
      (this.local.eyes - this.local.height * 0.653) * Math.min(d / 2.35, 1) -
      Math.sin(this.pitch) * d
    for (let d = 0.04; d <= length + 0.04; d += 0.04) {
      if (cameraBlocked(x + dx * d, yAt(d), z + dz * d)) {
        length = Math.max(0, d - 0.1)
        break
      }
    }
    if (length < 1.07) length = 0
    if (length <= this.distance + 0.005 || reduced.matches) this.distance = length
    else this.distance += (length - this.distance) * (1 - Math.exp(-dt * 12))
    this.recovering = length - this.distance > 0.005
    const d = this.distance
    camera.position.set(x + dx * d, yAt(d), z + dz * d)
    camera.rotation.set(this.pitch, yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
    if (viewSignature.equals(camera.matrixWorld)) return false
    viewSignature.copy(camera.matrixWorld)
    return true
  }

  // A steady shot from inside the balcony keeps the flight visible even
  // for a first-person player. Restore their original view on landing.
  flightCamera(target, now) {
    const { x, z } = target
    const age = now - (target.avatar ?? this.local).action.start
    const height = reduced.matches
      ? 1.85
      : 1.32 +
        1.44 * T.MathUtils.smoothstep(age, 150, 700) -
        3.85 * T.MathUtils.smoothstep(age, 920, 1820)
    // Keep the camera beyond the pair of lanterns outside the doorway.
    const offset = x > balcony.x ? -2.3 : 2.3
    camera.position.set(x + offset, 2.22, balcony.z2 - 0.74)
    camera.lookAt(
      x,
      height,
      z - (reduced.matches ? 1.35 : 0.35 + 3.7 * T.MathUtils.smoothstep(age, 335, 1420)),
    )
    camera.updateMatrixWorld()
    if (viewSignature.equals(camera.matrixWorld)) return false
    viewSignature.copy(camera.matrixWorld)
    return true
  }

  speak(id, level) {
    if (!this.player) return
    const actor = id ? this.others.get(id)?.avatar : this.local
    if (!actor) return
    const speech = clamp((level - 0.12) * 2.35, 0, 1)
    if (actor.speech === speech) return
    actor.speech = speech
    if (actor.root.visible) this.wake()
  }

  emote(name, id) {
    const actor = id ? this.others.get(id)?.avatar : this.local
    if (!actor || actor.action?.name === 'fall') return
    const now = performance.now()
    if (!id && actor.action && now - actor.action.start < emoteDelay) return
    actor.action = { name, start: now }
    this.wake()
    return true
  }

  target() {
    const me = this.player
    if (!me || me.airborne || performance.now() < this.throwAt || roomAt(me.x, me.z) !== balcony) return
    let nearest,
      distance = Infinity
    for (const peer of this.others.values()) {
      if (peer.airborne || !canThrow(me, peer)) continue
      const d = Math.hypot(me.x - peer.x, me.z - peer.z)
      if (d < distance) {
        nearest = peer
        distance = d
      }
    }
    return nearest
  }

  thrown({ id, by, x, z, yaw, elapsed }) {
    const me = id === this.player.id
    const target = me ? this.player : this.others.get(id)
    if (!target) return
    const actor = me ? this.local : target.avatar
    if (me) {
      this.followThrow = null
      this.controls.reset()
    } else target.samples.length = 0
    Object.assign(target, { x, z, yaw, airborne: true })
    const start = performance.now() - elapsed
    actor.action = { name: 'fall', start }
    const from = by === this.player.id ? this.player : this.others.get(by)
    if (from && !from.airborne && elapsed < 820) {
      const thrower = from === this.player ? this.local : from.avatar
      const angle = Math.atan2(from.x - x, from.z - z)
      thrower.action = { name: 'throw', start, angle }
    }
    if (by === this.player.id) {
      if (!reduced.matches) this.followThrow = id
      this.throwAt = start + throwDelay
      setTimeout(this.wake, throwDelay + 20)
    }
    this.wake()
  }

  respawn({ id, x, z, yaw }) {
    if (this.followThrow === id) this.followThrow = null
    const me = id === this.player.id
    const target = me ? this.player : this.others.get(id)
    if (!target) return
    Object.assign(target, { x, z, yaw, airborne: false })
    if (me) {
      this.controls.reset()
      this.motion = new Motion(target)
      this.pitch = -0.206
      this.distance = this.zoom
    } else target.samples.length = 0
    const actor = me ? this.local : target.avatar
    actor.resetPose()
    actor.root.position.set(x, 0, z)
    this.wake()
  }

  walkTo(point, follow) {
    if (!this.player || this.player.airborne) return
    this.motion.path = findPath(this.player, point)
    this.motion.follow = follow
    this.wake()
  }
  tap(x, y) {
    if (!this.player) {
      if (!reduced.matches) this.emote('wave')
      return
    }
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera)
    const target = ray.ray.intersectPlane(floor, point)
    if (target && roomAt(target.x, target.z) && clearLine(camera.position, target, true))
      this.walkTo(target, false)
  }
}
