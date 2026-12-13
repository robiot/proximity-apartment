const $ = (id) => document.getElementById(id)
const key = 'strandvagen.audio'
const outputSupported = !!window.AudioContext?.prototype.setSinkId

function choices(select, list, value, kind) {
  const options = [new Option('System default', '')]
  let index = 0
  for (const d of list) {
    if (!d.deviceId || d.deviceId === 'default' || d.kind !== kind) continue
    index++
    options.push(new Option(d.label || (kind === 'audioinput' ? 'Mic ' : 'Output ') + index, d.deviceId))
  }
  if (value && !options.some((option) => option.value === value)) {
    options.push(new Option('Saved device', value))
  }
  select.replaceChildren(...options)
  select.value = value
}

export class AudioSettings {
  panel = $('voicePanel')
  devices = []
  generation = 0
  constructor(voice, playing, notify, resetControls) {
    this.voice = voice
    this.playing = playing
    this.notify = notify
    try {
      const pref = JSON.parse(localStorage.getItem(key))
      if (typeof pref?.mic === 'string') voice.input.device = pref.mic
      if (outputSupported && typeof pref?.speaker === 'string') voice.speaker = pref.speaker
      if (Number.isFinite(pref?.volume)) voice.setVolume(pref.volume)
    } catch {
      /* Device preferences are optional. */
    }
    this.savedMic = voice.input.device
    $('voiceVolume').value = Math.round(voice.volume * 100)
    $('voiceVolume').oninput = () => {
      this.showVolume()
      voice.setVolume($('voiceVolume').valueAsNumber / 100)
    }
    $('voiceVolume').onchange = () => this.save('volume', voice.volume)
    $('micInput').onchange = () => voice.input.select($('micInput').value)
    $('speakerOutput').onchange = async () => {
      const select = $('speakerOutput')
      select.disabled = true
      await voice.selectSpeaker(select.value)
      select.value = voice.speaker
      select.disabled = false
      this.save('speaker', voice.speaker)
    }
    $('voiceAction').onclick = () => {
      if (voice.input.wanted) voice.microphone(false)
      else {
        voice.open()
        voice.microphone(true, true)
      }
    }
    $('panelMic').onclick = () => {
      if (!voice.testing) voice.microphone(!voice.input.wanted)
    }
    $('retryVoice').onclick = () => voice.reconnect()
    $('resumeAudio').onclick = () => voice.resume()
    for (const id of ['startAudio', 'micOptions', 'settingsAudio'])
      $(id).onclick = () => {
        resetControls()
        this.show()
      }
    $('closeAudio').onclick = () => this.close()
    this.panel.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    this.panel.onclick = (e) => {
      if (e.target !== this.panel) return
      const r = this.panel.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        this.close()
    }
    voice.input.media?.addEventListener?.('devicechange', () => {
      clearTimeout(this.deviceTimer)
      this.deviceTimer = setTimeout(() => {
        voice.input.retryNow()
        this.listDevices()
      }, 300)
    })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) voice.wake()
    })
    window.addEventListener('pageshow', () => voice.wake())
    window.addEventListener('online', () => voice.wake())
    for (const event of ['pointerdown', 'keydown', 'touchend']) {
      document.addEventListener(
        event,
        () => {
          if (voice.context && voice.context.state !== 'running') voice.resume()
        },
        { passive: true },
      )
    }
  }

  save(field, value) {
    try {
      const prefs = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ ...prefs, [field]: value }))
    } catch {
      /* Private browsing. */
    }
  }

  async listDevices() {
    const { input } = this.voice
    const generation = ++this.generation
    if (!input.media?.enumerateDevices) return
    let devices
    try {
      devices = await input.media.enumerateDevices()
    } catch {
      return
    }
    if (this.generation !== generation) return
    this.devices = devices
    const outputs = devices.filter((d) => d.kind === 'audiooutput' && d.deviceId)
    if (
      this.voice.speaker &&
      outputs.length &&
      !outputs.some((d) => d.deviceId === this.voice.speaker)
    ) {
      await this.voice.selectSpeaker('')
      this.save('speaker', this.voice.speaker)
    }
    if (!this.panel.open) return
    if (!input.pending) choices($('micInput'), devices, input.device, 'audioinput')
    $('speakerChoice').hidden =
      !outputSupported || (!this.voice.speaker && !outputs.some((d) => d.deviceId !== 'default'))
    choices($('speakerOutput'), devices, this.voice.speaker, 'audiooutput')
    this.render()
  }

  show() {
    this.voice.resume()
    this.showVolume()
    this.panel.showModal()
    this.level(0)
    this.panel.scrollTop = 0
    this.render()
    this.connection()
    this.listDevices()
  }

  close() {
    if (!this.panel.open) return
    this.panel.close()
    if (!this.playing()) this.voice.close()
    else if (this.voice.testing) this.voice.microphone(false)
  }

  changed() {
    const { input } = this.voice
    if (!input.pending) {
      if (this.savedMic !== input.device) {
        this.savedMic = input.device
        this.save('mic', input.device)
      }
      if (this.panel.open) {
        choices($('micInput'), this.devices, input.device, 'audioinput')
        if (input.track) this.listDevices()
      }
    }
    if (input.problem && input.problem !== this.lastProblem && !this.panel.open)
      this.notify(input.problem)
    if (!input.pending) this.lastProblem = input.problem
    this.render()
  }

  render() {
    if (!this.panel.open) return
    const { input, testing } = this.voice
    const toggle = $('panelMic')
    const sharing = input.wanted && !testing
    toggle.hidden = !this.playing()
    toggle.disabled = testing || !input.media?.getUserMedia
    toggle.setAttribute('aria-checked', sharing)
    toggle.firstElementChild.textContent = sharing ? (input.track ? 'Mic on' : 'Cancel') : 'Mic off'
    const action = $('voiceAction')
    action.hidden = sharing
    action.textContent = input.track ? 'Stop test' : input.wanted ? 'Cancel' : 'Test mic'
    action.disabled = !input.media?.getUserMedia
    const hint = $('micHint')
    const problem = !input.media?.getUserMedia
      ? 'Microphone unavailable. Use HTTPS and allow mic access.'
      : input.problem
    hint.classList.toggle('issue', !!problem || !!input.track?.muted)
    hint.textContent =
      problem ||
      (input.pending
        ? input.track
          ? 'Switching microphones…'
          : 'Waiting for microphone access…'
        : input.track?.muted
          ? 'Mic paused by your device.'
          : input.track
            ? testing
              ? 'Private test. Nobody else can hear you.'
              : 'Mic on. Nearby players can hear you.'
            : this.devices.some((d) => d.kind === 'audioinput' && d.label)
              ? 'The mic test is private.'
              : 'Test your mic to see available devices.')
  }

  connection() {
    if (!this.panel.open) return
    const { peers } = this.voice
    $('callRow').hidden = !this.playing()
    $('retryVoice').hidden = !peers.size
    const waiting = Array.from(peers.values()).filter((p) => !p.connected)
    $('callState').textContent = !peers.size
      ? 'No active calls nearby'
      : waiting.length
        ? waiting.some((p) => p.attempts > 0)
          ? 'Reconnecting…'
          : 'Connecting…'
        : peers.size === 1
          ? '1 voice connected'
          : peers.size + ' voices connected'
  }

  showVolume() {
    const percent = $('voiceVolume').value + '%'
    $('volumeValue').textContent = percent
    $('voiceVolume').style.setProperty('--volume', percent)
  }

  level(level) {
    if (!this.panel.open) return
    const meter = $('micLevel')
    const value = Math.round(level * 100)
    meter.setAttribute('aria-valuenow', value)
    meter.firstElementChild.style.transform = 'scaleX(' + level + ')'
  }
}
