import { clamp } from './motion.js'

const movement = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
])

export class Controls {
  keys = new Set()
  stick = { x: 0, y: 0 }
  constructor(canvas, knob, actions) {
    this.knob = knob
    this.actions = actions
    const point = (e) => ({ x: e.clientX, y: e.clientY })
    canvas.onpointerdown = (e) => {
      if (this.drag || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      this.drag = { ...point(e), pointer: e.pointerId, travel: 0 }
      this.actions.touch()
    }
    canvas.onpointermove = (e) => {
      const drag = this.drag
      if (!drag || drag.pointer !== e.pointerId) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      drag.travel += Math.hypot(dx, dy)
      if (drag.travel > 3) {
        const touch = e.pointerType === 'touch'
        const scale = (touch ? 2.95 : 3.1) / Math.min(innerHeight, innerWidth)
        this.actions.look(-dx * scale, -dy * scale)
      }
      Object.assign(drag, point(e))
    }
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        (e) => {
          if (this.drag?.pointer !== e.pointerId) return
          if (e.type === 'pointerup' && this.drag.travel < 6) this.actions.tap(e.clientX, e.clientY)
          this.drag = null
        }
    canvas.onwheel = (e) => {
      e.preventDefault()
      this.actions.zoom(clamp(e.deltaY * (e.deltaMode === 1 ? 0.22 : 0.003), -0.55, 0.55))
    }
    knob.onpointerdown = (e) => {
      if (this.stick.id != null) return
      knob.setPointerCapture(e.pointerId)
      this.stick.id = e.pointerId
      const r = knob.getBoundingClientRect()
      this.stick.cx = r.left + r.width / 2
      this.stick.cy = r.top + r.height / 2
      this.stick.radius = r.width * 0.32
      this.actions.touch()
      this.joystick(e)
    }
    knob.onpointermove = (e) => this.joystick(e)
    knob.onpointerup =
      knob.onpointercancel =
      knob.onlostpointercapture =
        (e) => {
          if (this.stick.id === e.pointerId) this.resetStick()
        }
    // A mouse click on the HUD should not capture the next Space shortcut.
    // Keep native focus and button activation for keyboard navigation.
    document.addEventListener(
      'click',
      (e) => {
        if (e.detail > 0) e.target.closest('header button,#hud button')?.blur()
      },
      true,
    )
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (e.key === '?' && !e.repeat) {
        actions.command('?')
        return
      }
      if (!actions.enabled()) return
      if (movement.has(e.code)) {
        e.preventDefault()
        this.keys.add(e.code)
        if (!e.repeat) actions.wake()
        return
      }
      if (e.repeat || (e.code === 'Space' && e.target instanceof HTMLButtonElement)) return
      if (e.code === 'Space') e.preventDefault()
      actions.command(e.code)
    })
    window.addEventListener('keyup', (e) => {
      if (this.keys.delete(e.code)) actions.wake()
    })
    window.addEventListener('blur', () => this.reset())
  }

  joystick(e) {
    const s = this.stick
    if (s.id !== e.pointerId) return
    let dx = (e.clientX - s.cx) / s.radius,
      dy = (e.clientY - s.cy) / s.radius
    const length = Math.max(1, Math.hypot(dx, dy))
    s.x = dx / length
    s.y = dy / length
    this.knob.firstElementChild.style.transform =
      'translate(' + s.x * s.radius + 'px,' + s.y * s.radius + 'px)'
    this.actions.wake()
  }

  resetStick() {
    this.stick = { x: 0, y: 0 }
    this.knob.firstElementChild.style.transform = ''
  }

  reset() {
    this.keys.clear()
    this.drag = null
    this.resetStick()
    this.actions.stop()
  }

  get ahead() {
    return (
      +(this.keys.has('KeyW') || this.keys.has('ArrowUp')) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown')) -
      this.stick.y
    )
  }
  get across() {
    return +this.keys.has('KeyD') - this.keys.has('KeyA') + this.stick.x
  }
  get turn() {
    return (
      +(this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) -
      (this.keys.has('KeyE') || this.keys.has('ArrowRight'))
    )
  }
  get run() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
  }
}
