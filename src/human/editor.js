import {
  createElement,
  Check,
  ChevronDown,
  Droplet,
  ScanFace,
  Eye,
  EyeClosed,
  Smile,
  Scissors,
  Shirt,
  Ruler,
  PersonStanding,
  UserRound,
  Ear,
} from 'lucide'
import { defaults, labels, palettes, bounds, hairStyles, randomModel, sameModel } from './settings.js'
import { download, project, readProject } from './project.js'
import { walkSpeed, runSpeed } from '../world.js'
import { clamp } from '../motion.js'

const $ = (id) => document.getElementById(id)
const schema = {
  Face: [
    ['Skin tone', Droplet, ['skinTone']],
    ['Face shape', ScanFace, ['faceFat', 'jawWidth', 'jawShape', 'cheekbones']],
    ['Eyes', Eye, ['eyeTone', 'eyeWidth', 'eyeSpacing', 'eyeTilt', 'eyeHeight']],
    ['Eyebrows', EyeClosed, ['browHeight', 'browAngle'], false],
    ['Nose', UserRound, ['noseWidth', 'noseLength', 'noseDepth', 'noseTip'], false],
    ['Mouth', Smile, ['mouthWidth', 'lipSize', 'smile'], false],
    ['Chin & ears', Ear, ['chinLength', 'chinDepth', 'earSize'], false],
  ],
  Body: [
    ['Build', Ruler, ['height', 'shoulders', 'muscle']],
    ['Torso', PersonStanding, ['neckWidth', 'chest', 'waist']],
  ],
  Style: [
    ['Hair', Scissors, ['hairStyle', 'hairTone', 'stubble']],
    ['Clothing', Shirt, ['shirtTone', 'pantsTone']],
    ['Skin tone', Droplet, ['skinTone']],
  ],
}
function element(tag, className, text) {
  const el = document.createElement(tag)
  if (className) el.className = className
  if (text) el.textContent = text
  return el
}
function icon(shape) {
  const el = createElement(shape)
  el.classList.add('lucide')
  el.setAttribute('aria-hidden', true)
  return el
}

export class Editor {
  constructor(game, notify, save) {
    this.game = game
    this.save = save
    this.notify = notify
    this.panels = {}
    this.refresh = []
    for (const [tab, sections] of Object.entries(schema)) {
      const panel = element('div', 'editPage')
      this.panels[tab] = panel
      for (const [title, glyph, fields, open = true] of sections) {
        const section = element('details', 'editSection')
        section.open = open
        const summary = element('summary')
        summary.append(icon(glyph), title, icon(ChevronDown))
        const body = element('div', 'fieldGroup')
        section.append(summary, body)
        for (const key of fields) {
          if (palettes[key] || key === 'hairStyle') body.append(this.choices(key, title))
          else body.append(this.slider(key))
        }
        panel.append(section)
      }
      $('editFields').append(panel)
    }
    for (const button of $('editTabs').children) button.onclick = () => this.tab(button.dataset.tab)
    $('headView').onclick = () => this.frame(true)
    $('bodyView').onclick = () => this.frame(false)
    $('centerView').onclick = () => this.frame(this.orbit.head)
    $('zoomIn').onclick = () => this.zoom(1.17)
    $('zoomOut').onclick = () => this.zoom(1 / 1.17)
    $('walkPreview').onclick = () => this.preview(walkSpeed)
    $('runPreview').onclick = () => this.preview(runSpeed)
    $('wavePreview').onclick = () => {
      if (this.orbit.head) this.frame(false)
      this.game.emote('wave')
    }
    $('resetLook').onclick = () => this.change({ ...defaults })
    $('shuffleLook').onclick = () => this.change(randomModel())
    $('undo').onclick = () => this.history(this.past, this.future)
    $('redo').onclick = () => this.history(this.future, this.past)
    $('cancelLook').onclick = () => this.close(false)
    $('doneLook').onclick = () => this.close(true)
    $('importLook').onclick = () => $('lookFile').click()
    $('lookFile').onchange = (e) => {
      const file = e.target.files[0]
      e.target.value = ''
      this.importFile(file)
    }
    $('designer').ondragover = (e) => e.preventDefault()
    $('designer').ondrop = (e) => {
      e.preventDefault()
      this.importFile(e.dataTransfer.files[0])
    }
    $('exportLook').onclick = () => {
      const look = project($('name').value.trim() || 'Strandvägen', this.draft)
      download(
        new Blob([JSON.stringify(look, null, 2)], { type: 'application/json' }),
        'Strandvagen.json',
      )
    }
    window.addEventListener('keydown', (e) => {
      if (!this.orbit) return
      if (e.key === 'Escape') {
        e.preventDefault()
        this.close(false)
      }
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
        e.preventDefault()
        $(e.shiftKey ? 'redo' : 'undo').click()
      }
    })
    this.controls()
  }

  async importFile(file) {
    const session = this.orbit
    if (!file || !session) return
    try {
      const settings = await readProject(file)
      if (session !== this.orbit) return
      this.change(settings.model)
      this.notify('Look imported.')
    } catch {
      if (session === this.orbit) this.notify('Choose a Forma JSON or GLB file.')
    }
  }

  open(model) {
    this.initial = this.draft = model
    this.past = []
    this.future = []
    this.merge = null
    this.orbit = { speed: 0 }
    $('lobby').hidden = true
    document.querySelector('header').hidden = true
    document.body.classList.add('editing')
    $('designer').hidden = false
    this.tab('Face')
    this.render()
    $('headView').focus({ preventScroll: true })
  }
  close(save) {
    const model = save ? this.draft : this.initial
    if (save) this.save(model)
    this.orbit = null
    $('designer').hidden = true
    document.querySelector('header').hidden = false
    document.body.classList.remove('editing')
    $('lobby').hidden = false
    this.game.studioView(null, model)
    $('customize').focus({ preventScroll: true })
  }
  tab(name) {
    for (const [tab, panel] of Object.entries(this.panels)) panel.hidden = tab !== name
    for (const button of $('editTabs').children)
      button.setAttribute('aria-pressed', button.dataset.tab === name)
    $('editFields').scrollTop = 0
    this.frame(name !== 'Body')
  }
  frame(head) {
    Object.assign(this.orbit, {
      head,
      yaw: head ? 0.113 : -0.17,
      pitch: 0.032,
      zoom: 1,
      pan: 0,
      speed: 0,
    })
    $('headView').setAttribute('aria-pressed', head)
    $('bodyView').setAttribute('aria-pressed', !head)
    this.preview(0)
  }
  zoom(ratio) {
    this.orbit.zoom = clamp(this.orbit.zoom * ratio, 0.7, 2.4)
    this.game.wake()
  }
  preview(speed) {
    if (this.orbit.head && speed) this.frame(false)
    this.orbit.speed = this.orbit.speed === speed ? 0 : speed
    $('walkPreview').setAttribute('aria-pressed', this.orbit.speed === walkSpeed)
    $('runPreview').setAttribute('aria-pressed', this.orbit.speed === runSpeed)
    this.game.wake()
  }
  render() {
    for (const { key, update } of this.refresh)
      if (this.lastRender?.[key] !== this.draft[key]) update(this.draft)
    this.lastRender = this.draft
    $('resetLook').disabled = sameModel(defaults, this.draft)
    $('undo').disabled = !this.past.length
    $('redo').disabled = !this.future.length
    this.game.studioView(this.orbit, this.draft)
  }
  history(from, to) {
    if (!from.length) return
    this.merge = null
    to.push(this.draft)
    this.draft = from.pop()
    this.render()
  }
  change(next, key = null) {
    if (sameModel(this.draft, next)) return
    if (!key || key !== this.merge) {
      this.past.push(this.draft)
      if (this.past.length > 60) this.past.shift()
    }
    this.future = []
    this.merge = key
    this.draft = next
    this.render()
  }
  choices(key, title) {
    const label = labels[key]
    const cuts = key === 'hairStyle'
    const choices = cuts ? hairStyles.map((s) => [s]) : palettes[key]
    const box = element('div')
    if (label !== title && !cuts) box.append(element('div', 'optionTitle', label))
    const group = element('div', cuts ? 'cuts' : 'colors tones')
    group.setAttribute('role', 'group')
    group.setAttribute('aria-label', label)
    for (const [i, [name, color]] of choices.entries()) {
      const button = element('button')
      button.setAttribute('aria-label', name)
      button.title = name
      if (cuts) {
        const img = element('img')
        img.src = '/looks/' + i + '.webp'
        img.alt = ''
        button.append(img, element('span', null, name))
      } else {
        button.style.setProperty('--swatch', color)
        button.dataset.dark = parseInt(color.slice(1, 3), 16) + parseInt(color.slice(3, 5), 16) < 255
        button.append(icon(Check))
      }
      button.onclick = () => {
        const clothing = key === 'shirtTone' || key === 'pantsTone'
        if (clothing && this.orbit.head) this.frame(false)
        if (!clothing && !this.orbit.head && (cuts || key === 'hairTone' || key === 'eyeTone'))
          this.frame(true)
        this.change({ ...this.draft, [key]: i })
      }
      group.append(button)
    }
    this.refresh.push({
      key,
      update: (model) => {
        for (const [i, button] of Array.from(group.children).entries())
          button.setAttribute('aria-pressed', i === model[key])
      },
    })
    box.append(group)
    return box
  }
  slider(key) {
    const [min, max] = bounds(key)
    const name = labels[key]
    const box = element('div', 'adjust')
    const title = element('label', null, name)
    const range = element('input')
    range.type = 'range'
    range.id = 'edit-' + key
    title.htmlFor = range.id
    title.title = 'Double-click to reset'
    title.ondblclick = () => this.change({ ...this.draft, [key]: defaults[key] })
    const value = element('input')
    value.type = 'number'
    value.setAttribute('aria-label', name + ' value')
    const number = element('div', 'valueBox')
    number.append(value)
    if (key === 'height') number.append('cm')
    for (const input of [range, value]) {
      input.min = min
      input.max = max
      input.step = 1
    }
    range.oninput = () => {
      if (key === 'stubble' && !this.orbit.head) this.frame(true)
      this.change({ ...this.draft, [key]: range.valueAsNumber }, key)
    }
    range.onchange = range.onblur = () => {
      this.merge = null
    }
    value.onchange = () => {
      const n = Number.isFinite(value.valueAsNumber) ? Math.round(value.valueAsNumber) : this.draft[key]
      const safe = clamp(n, min, max)
      value.value = safe
      this.change({ ...this.draft, [key]: safe })
    }
    value.onkeydown = (e) => {
      if (e.key === 'Enter') value.blur()
    }
    value.onfocus = () => value.select()
    this.refresh.push({
      key,
      update: (model) => {
        const n = model[key]
        range.value = n
        range.style.setProperty('--fill', ((n - min) / (max - min)) * 100 + '%')
        if (key === 'height') range.setAttribute('aria-valuetext', n + ' centimetres')
        value.value = n
      },
    })
    box.append(title, number, range)
    return box
  }
  controls() {
    const stage = $('modelStage')
    const touches = new Map()
    const span = () => {
      const [a, b] = touches.values()
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    stage.onpointerdown = (e) => {
      if (e.target !== stage || e.button !== 0) return
      stage.setPointerCapture(e.pointerId)
      touches.set(e.pointerId, e)
    }
    stage.onpointermove = (e) => {
      const previous = touches.get(e.pointerId)
      if (!previous || !this.orbit) return
      const before = touches.size === 2 ? span() : 0
      touches.set(e.pointerId, e)
      if (before > 0) return this.zoom(span() / before)
      const scale = Math.min(stage.clientWidth, stage.clientHeight)
      if (e.shiftKey) this.orbit.pan = clamp(this.orbit.pan + (e.y - previous.y) / scale, -0.72, 0.72)
      else {
        this.orbit.yaw += ((e.x - previous.x) * 4.3) / scale
        this.orbit.pitch = clamp(this.orbit.pitch + ((e.y - previous.y) * 1.75) / scale, -0.82, 0.82)
      }
      this.game.wake()
    }
    stage.onpointercancel =
      stage.onpointerup =
      stage.onlostpointercapture =
        (e) => touches.delete(e.pointerId)
    stage.ondblclick = (e) => {
      if (e.target === stage) this.frame(this.orbit.head)
    }
    stage.onwheel = (e) => {
      e.preventDefault()
      this.zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.06 : 0.0014)))
    }
  }
}
