import {
  createIcons,
  createElement,
  UserRound,
  MicOff,
  Mic,
  CircleHelp,
  ArrowRight,
  Check,
  Shirt,
  Maximize,
  Minimize,
  Link2,
  X,
  Users,
  Hand,
  SmilePlus,
  Wind,
  Eye,
  LogOut,
  Settings2,
  Sun,
  Sunset,
  Moon,
  PersonStanding,
  Volume2,
  VolumeX,
  Bot,
  SlidersHorizontal,
  ScanFace,
  Undo2,
  Redo2,
  AudioLines,
  ChevronUp,
  ChevronRight,
  ChevronDown,
  Footprints,
  Activity,
  Minus,
  Plus,
  Scan,
  FolderOpen,
  Download,
  RotateCcw,
  Shuffle,
} from 'lucide'
import { colors, profile, badgeColor, emotes } from './protocol.js'
import { buildEmotePicker } from './emote-picker.js'
import { defaults, validLook, decodeLook, encodeLook, palettes } from './human/settings.js'
import { ApartmentClient, roomURL } from './client.js'
import { VoiceChat } from './voice.js'
import { AudioSettings } from './audio-settings.js'
import { roomAt } from './apartment/layout.js'
import { FloorMap } from './map.js'
import { stats } from './stats.js'

createIcons({
  icons: {
    UserRound,
    AudioLines,
    ChevronUp,
    ChevronRight,
    ChevronDown,
    Volume2,
    Mic,
    MicOff,
    CircleHelp,
    ArrowRight,
    Shirt,
    Maximize,
    Link2,
    X,
    Users,
    Hand,
    SmilePlus,
    Wind,
    Eye,
    LogOut,
    Settings2,
    Sun,
    Sunset,
    Moon,
    Bot,
    SlidersHorizontal,
    ScanFace,
    Undo2,
    Redo2,
    Footprints,
    Activity,
    Minus,
    Plus,
    Scan,
    FolderOpen,
    Download,
    RotateCcw,
    Shuffle,
    Check,
    PersonStanding,
  },
})
const $ = (id) => document.getElementById(id)
const dialog = $('panel')
const storageKey = 'strandvagen.player'
const appearanceKey = 'strandvagen.appearance'
const mini = new FloorMap(document.querySelector('#mini svg'))
const map = new FloorMap(document.querySelector('#floorPlan svg'), (point) => {
  dialog.close()
  game.walkTo(point, true)
})
const client = new ApartmentClient({ message, move: (pose) => game.receive(pose), interrupted, failed })
const voice = new VoiceChat((data) => client.send(data), {
  mic: micState,
  speaking,
  notify: (message) => {
    if ($('voicePanel').open) {
      $('micHint').textContent = message
      $('micHint').classList.add('issue')
    } else notify(message)
  },
  suspended: (paused) => {
    $('resumeAudio').hidden = !paused
  },
  level: (value) => audioSettings.level(value),
  connection: () => audioSettings.connection(),
  refresh: spatialize,
})
const audioSettings = new AudioSettings(
  voice,
  () => !!game?.player,
  notify,
  () => game?.controls.reset(),
)
let game,
  chosenTime = 1,
  startMic = false,
  hintTimer,
  toastTimer
let lastMap = -Infinity
let preferences
let selectedHuman = false,
  model = { ...defaults },
  choiceVersion = 0,
  loadingLook = false,
  editor
try {
  const stored = JSON.parse(localStorage.getItem(storageKey))
  if (stored) preferences = profile(stored.name, stored.color, stored.human)
  const look = JSON.parse(localStorage.getItem(appearanceKey))
  if (validLook(look?.values)) {
    model = decodeLook(look.values)
    selectedHuman = look.selected === true
  } else if (preferences?.human) {
    model = decodeLook(preferences.human)
    selectedHuman = true
  }
} catch {
  /* Private browsing may disable storage. */
}
preferences ??= { name: '', color: 0 }
$('name').value = preferences.name

function icon(node) {
  const svg = createElement(node)
  svg.classList.add('lucide')
  svg.setAttribute('aria-hidden', 'true')
  return svg
}

function action(button, label, title = label) {
  button.title = title
  button.setAttribute('aria-label', label)
}
function notify(text) {
  $('toast').hidden = false
  $('toast').textContent = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3400)
}

function palette(id, select, choices = colors) {
  const group = $(id)
  const set = (color) => {
    for (const [i, button] of Array.from(group.children).entries())
      button.setAttribute('aria-pressed', i === color)
    group.dataset.color = color
  }
  choices.forEach(([name, swatch], i) => {
    const b = document.createElement('button')
    b.type = 'button'
    action(b, name)
    b.style.setProperty('--swatch', swatch)
    b.dataset.dark = parseInt(swatch.slice(1, 3), 16) + parseInt(swatch.slice(3, 5), 16) < 255
    b.append(icon(Check))
    b.onclick = () => {
      if (client.active && !game.player) return
      set(i)
      select?.(i)
    }
    group.append(b)
  })
  return set
}

const setColor = palette('colors', (color) => {
  preferences.color = color
  game?.preview(color)
})
setColor(preferences.color)
const setShirt = palette('shirts')
const setTshirt = palette('tshirts', null, palettes.shirtTone)

function rememberLook() {
  try {
    localStorage.setItem(
      appearanceKey,
      JSON.stringify({ selected: selectedHuman, values: encodeLook(model) }),
    )
  } catch {
    /* Saving a look is optional. */
  }
}
async function selectAvatar(human) {
  if (!game?.ready || client.active) return
  const version = ++choiceVersion
  selectedHuman = human
  $('robot').setAttribute('aria-pressed', !human)
  $('human').setAttribute('aria-pressed', human)
  $('outfit').classList.toggle('human', human)
  $('colors').hidden = human
  $('customize').hidden = !human
  loadingLook = human
  $('customize').disabled = human
  $('customize').lastElementChild.textContent = 'Loading human…'
  $('enter').disabled = human
  try {
    const [, module] = await Promise.all([
      game.preview(preferences.color, human ? model : null),
      human ? import('./human/editor.js') : null,
    ])
    if (version !== choiceVersion) return
    if (human && !editor)
      editor = new module.Editor(game, notify, (next) => {
        model = next
        rememberLook()
      })
    rememberLook()
  } catch (error) {
    if (version !== choiceVersion) return
    console.error(error)
    notify('Couldn’t load the human. Select Human to retry.')
    if (human) return selectAvatar(false)
  } finally {
    if (version === choiceVersion) {
      loadingLook = false
      $('customize').disabled = false
      $('customize').lastElementChild.textContent = 'Customize'
      $('enter').disabled = false
    }
  }
}
$('robot').onclick = () => selectAvatar(false)
$('human').onclick = () => selectAvatar(true)
$('customize').onclick = () => editor?.open(model)

function save(next) {
  preferences = next
  $('name').value = next.name
  setColor(next.color)
  try {
    localStorage.setItem(storageKey, JSON.stringify(next))
  } catch {
    /* optional */
  }
}
function readName(input, color, look) {
  const next = profile(input.value, color, look && encodeLook(look))
  input.setCustomValidity(next ? '' : 'Enter a name.')
  if (!next) input.reportValidity()
  return next
}
for (const input of [$('name'), $('nickname')]) input.oninput = () => input.setCustomValidity('')

function openPanel(id, title) {
  if (dialog.open) dialog.close()
  game?.controls.reset()
  for (const section of dialog.querySelectorAll('section')) section.hidden = section.id !== id
  $('panelTitle').textContent = title
  dialog.classList.toggle('mapPanel', id === 'floorPlan')
  dialog.showModal()
  dialog.scrollTop = 0
}
$('close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    dialog.close()
}
$('help').onclick = () => openPanel('instructions', 'Controls')
$('expand').hidden = !document.fullscreenEnabled
$('expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('Full screen unavailable.')
  }
}
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement
  action($('expand'), full ? 'Exit full screen' : 'Full screen')
  $('expand').replaceChildren(icon(full ? Minimize : Maximize))
}
$('invite').onclick = async () => {
  const link = roomURL().href
  try {
    await navigator.clipboard.writeText(link)
    notify(
      ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
        ? 'Local link copied. Works on this device.'
        : 'Apartment link copied.',
    )
  } catch {
    openPanel('share', 'Invite link')
    $('link').value = link
    $('link').select()
  }
}

function choice(on) {
  startMic = on
  $('startMic').setAttribute('aria-checked', on)
  $('startMic').firstElementChild.replaceWith(icon(on ? Mic : MicOff))
  $('startState').textContent = on ? 'Microphone on' : 'Microphone off'
}
$('startMic').onclick = () => choice(!startMic)
function joining(pending) {
  $('enter').disabled = pending
  $('name').disabled = pending
  $('startMic').disabled = pending
  $('startAudio').disabled = pending
  for (const id of ['robot', 'human', 'customize']) $(id).disabled = pending
  $('enterLabel').textContent = pending ? 'Joining…' : 'Enter apartment'
}
$('join').onsubmit = (e) => {
  e.preventDefault()
  if (!game?.ready || client.active || loadingLook || game.studio) return
  const next = readName($('name'), preferences.color, selectedHuman ? model : null)
  if (!next) return
  $('error').hidden = true
  joining(true)
  voice.open()
  client.join(next)
  if (startMic) voice.microphone(true)
}

function hud(playing) {
  closeEmotes()
  $('throw').hidden = $('returning').hidden = true
  if (dialog.open) dialog.close()
  document.body.classList.toggle('playing', playing)
  $('lobby').hidden = playing
  for (const id of ['location', 'people', 'hud']) $(id).hidden = !playing
  $('connection').hidden = true
  $('stats').hidden = true
  $('controlHint').hidden = !playing
  clearTimeout(hintTimer)
  if (playing) {
    $('controlHint').textContent = matchMedia('(pointer: coarse)').matches
      ? 'Drag to look · Tap to walk'
      : 'WASD to walk · Drag to look'
    hintTimer = setTimeout(() => ($('controlHint').hidden = true), 7200)
  }
}
function leave() {
  client.disconnect()
  audioSettings.close()
  voice.close()
  hud(false)
  game.leave()
  choice(false)
  joining(false)
}
$('leave').onclick = leave
window.addEventListener('pagehide', () => {
  if (client.active) leave()
})
function failed(error) {
  leave()
  $('error').textContent = error
  $('error').hidden = false
}

function interrupted() {
  voice.reset()
  game.clearPeers()
  $('throw').hidden = $('returning').hidden = true
  $('connection').hidden = false
  updatePlayers()
}

function micState(on, pending) {
  const button = $('mic')
  const paused = voice.input.track?.muted && on
  const waiting = pending && !voice.input.pending
  button.classList.toggle('paused', !!(paused || waiting))
  button.setAttribute('aria-pressed', on)
  action(
    button,
    pending ? 'Cancel microphone request' : on ? 'Mute microphone' : 'Turn on microphone',
    pending ? 'Cancel' : on ? 'Mute microphone (M)' : 'Turn on microphone (M)',
  )
  button.firstElementChild.replaceWith(icon(on ? Mic : MicOff))
  button.lastElementChild.textContent = waiting
    ? 'Retrying'
    : paused
      ? 'Paused'
      : pending
        ? 'Cancel'
        : on
          ? 'Mic on'
          : 'Mic off'
  audioSettings.changed()
  if (game?.player) {
    game.player.mic = on
    updatePlayers()
  }
}

function speaking(id, active, level = 0) {
  const label = id ? game.others.get(id)?.label : $('mic')
  label?.classList.toggle('speaking', active)
  game?.speak(id, level)
}
function spatialize() {
  if (game.player) voice.spatialize(game.player, game.others, game.motion.yaw)
}
$('mic').onclick = () => voice.microphone(!(voice.track || voice.pending))
$('view').onclick = () => game.toggleView()
function closeEmotes() {
  if ($('gestures').matches(':popover-open')) $('gestures').hidePopover()
}
function playEmote(name) {
  closeEmotes()
  if (!game.player || !game.emote(name)) return
  client.send({ type: 'emote', name })
  if (!game.local.root.visible) notify(name[0].toUpperCase() + name.slice(1))
}
buildEmotePicker($('emoteGrid'), playEmote)

let throwTarget
function updateThrow() {
  const target = game.target()
  if (!target && !throwTarget) return
  const button = $('throw')
  if (target !== throwTarget) button.hidden = !target
  throwTarget = target
  if (!target) return
  const label = button.querySelector('bdi')
  if (label.textContent !== target.name) label.textContent = target.name
}
$('throw').onclick = () => {
  if (throwTarget && game.target() === throwTarget) {
    client.send({ type: 'throw', to: throwTarget.id })
  }
}
function updateView(first) {
  const name = first ? 'Third person' : 'First person'
  action($('view'), name, name + ' (V)')
  $('view').replaceChildren(icon(first ? PersonStanding : Eye))
}
$('mini').onclick = () => {
  map.update(game.player, game.others, game.motion.yaw)
  openPanel('floorPlan', 'Floor plan')
}

function playerLabel(peer) {
  const label = peer.label
  const name = document.createElement('bdi')
  name.textContent = peer.name
  label.style.setProperty('--hoodie', badgeColor(peer))
  label.replaceChildren(name, icon(peer.mic ? Mic : MicOff))
}

function addPlayer(player) {
  const label = document.createElement('div')
  label.className = 'tag'
  label.hidden = true
  $('labels').append(label)
  game.add(player, label)
  playerLabel(game.others.get(player.id))
}

function updatePlayers() {
  $('count').textContent = game.others.size + 1
  lastMap = -Infinity
  if (!dialog.open || $('participants').hidden) return
  const rows = [game.player, ...game.others.values()].map((p) => {
    const row = document.createElement('div')
    row.className = 'person'
    row.style.setProperty('--hoodie', badgeColor(p))
    const name = document.createElement('bdi')
    name.textContent = p.name
    const place = document.createElement('small')
    place.textContent = p === game.player ? 'You' : roomAt(p.x, p.z)?.name
    if (p !== game.player) p.place = place
    row.append(name, place, icon(p.mic ? Mic : MicOff))
    if (p !== game.player) {
      const b = document.createElement('button')
      const showMuted = () => {
        const off = voice.muted.has(p.id)
        action(b, (off ? 'Unmute ' : 'Mute ') + p.name)
        b.replaceChildren(icon(off ? VolumeX : Volume2))
      }
      showMuted()
      b.onclick = () => {
        voice.mute(p.id, !voice.muted.has(p.id))
        showMuted()
      }
      row.append(b)
    }
    return row
  })
  $('participants').replaceChildren(...rows)
}
$('people').onclick = () => {
  openPanel('participants', 'Players')
  updatePlayers()
}

const modes = Array.from(document.querySelectorAll('#lighting button'))
function selectTime(index) {
  chosenTime = index
  for (const button of modes) button.setAttribute('aria-pressed', Number(button.dataset.time) === index)
}
for (const mode of modes) mode.onclick = () => selectTime(Number(mode.dataset.time))
$('settings').onclick = () => {
  $('nickname').value = preferences.name
  $('shirtLabel').textContent = selectedHuman ? 'T-shirt' : 'Hoodie'
  $('tshirts').hidden = !selectedHuman
  $('shirts').hidden = selectedHuman
  setTshirt(model.shirtTone)
  setShirt(preferences.color)
  selectTime(game.pendingLight ?? game.lighting)
  openPanel('preferences', 'Settings')
}
$('profile').onsubmit = (e) => {
  e.preventDefault()
  const shirtTone = Number($('tshirts').dataset.color)
  const look = selectedHuman ? { ...model, shirtTone } : null
  const next = readName($('nickname'), Number($('shirts').dataset.color), look)
  if (!next) return
  if (look) {
    model = look
    rememberLook()
  }
  save(next)
  client.profile = next
  client.send({ type: 'profile', ...next })
  Object.assign(game.player, next)
  game.preview(next.color, look)
  if ((game.pendingLight ?? game.lighting) !== chosenTime)
    game.light(chosenTime).catch(() => notify('Lighting unavailable. Try again.'))
  dialog.close()
}

function message(msg) {
  const peer = game.others.get(msg.id)
  switch (msg.type) {
    case 'welcome': {
      const reconnect = !!game.player
      const { player } = msg
      save({ name: player.name, color: player.color })
      game.clearPeers()
      game.enter(player)
      for (const other of msg.others) addPlayer(other)
      for (const id of voice.muted) if (!game.others.has(id)) voice.muted.delete(id)
      voice.configure()
      micState(!!voice.track, voice.pending)
      if (!reconnect) hud(true)
      $('connection').hidden = true
      updatePlayers()
      break
    }
    case 'arrive':
      addPlayer(msg.player)
      notify(msg.player.name + ' joined.')
      updatePlayers()
      break
    case 'depart':
      if (!peer) break
      voice.end(msg.id)
      voice.muted.delete(msg.id)
      game.remove(msg.id)
      updatePlayers()
      break
    case 'profile':
      if (!peer) break
      peer.name = msg.name
      peer.color = msg.color
      peer.human = msg.human
      game.dressPeer(peer)
      playerLabel(peer)
      updatePlayers()
      game.wake()
      break
    case 'mic':
      if (!peer) break
      peer.mic = msg.on
      playerLabel(peer)
      spatialize()
      updatePlayers()
      break
    case 'wave':
    case 'emote':
      if (peer) game.emote(msg.name ?? 'wave', msg.id)
      break
    case 'thrown':
      game.thrown(msg)
      if (msg.id === game.player.id) {
        closeEmotes()
        $('returning').hidden = false
      }
      updateThrow()
      break
    case 'respawn':
      game.respawn(msg)
      if (msg.id === game.player.id) $('returning').hidden = true
      spatialize()
      break
    case 'correct':
      Object.assign(game.player, { x: msg.x, z: msg.z })
      game.motion.path = []
      game.wake()
      break
    case 'ice':
    case 'call':
    case 'end':
    case 'signal':
      voice.handle(msg)
      break
  }
}

function command(code) {
  if (game.studio || $('voicePanel').open) return
  if (code === '?') {
    if (dialog.open) dialog.close()
    else $('help').click()
    return
  }
  if (game.player?.airborne && code !== 'KeyM') return
  if (code === 'Space') return playEmote('wave')
  if (/^Digit[1-8]$/.test(code)) return playEmote(emotes[Number(code[5]) - 1])
  if (code === 'KeyT' && !$('throw').hidden) return $('throw').click()
  const action = { KeyM: 'mic', KeyV: 'view', KeyG: 'emotes', KeyP: 'mini' }[code]
  if (action) $(action).click()
  else if (code === 'KeyF') {
    $('stats').hidden = !$('stats').hidden
    game.wake()
  } else if (code === 'Escape') game.controls.reset()
}

let passiveFrame
function offscreen() {
  if (passiveFrame) return
  passiveFrame = requestAnimationFrame((now) => {
    passiveFrame = null
    if (!game.player) return
    spatialize()
    updateMap(now)
  })
}
function frame(now, buffer, info, active) {
  stats(now, buffer, info, active)
  if (now - lastMap < 33 && active) return
  spatialize()
  updateMap(now)
}
function updateMap(now) {
  lastMap = now
  updateThrow()
  const room = roomAt(game.player.x, game.player.z)
  if ($('room').textContent !== room.name) $('room').textContent = room.name
  mini.update(game.player, game.others, game.motion.yaw)
  if (dialog.open && !$('floorPlan').hidden) map.update(game.player, game.others, game.motion.yaw)
  if (dialog.open && !$('participants').hidden) {
    for (const peer of game.others.values()) {
      const name = roomAt(peer.x, peer.z)?.name
      if (peer.place.textContent !== name) peer.place.textContent = name
    }
  }
}
async function start() {
  const { Game } = await import('./game.js')
  game = new Game({
    move: (pose) => client.move(pose),
    touch: () => voice.resume(),
    command,
    view: updateView,
    frame,
    spatialize,
    offscreen,
    notify,
  })
  game.preview(preferences.color)
  await game.init()
  document.body.classList.add('ready')
  joining(false)
  await selectAvatar(selectedHuman)
}
start().catch((error) => {
  console.error(error)
  $('enterLabel').textContent = 'Reload'
  $('enter').disabled = false
  $('join').noValidate = true
  $('join').onsubmit = (e) => {
    e.preventDefault()
    location.reload()
  }
  $('error').hidden = false
  $('error').textContent = 'Couldn’t load the apartment. Check WebGL and reload.'
})
