// Only the user's on/off control changes intent. A temporary device loss
// should not silently cancel it, nor should a late permission grant undo mute.
function release(track) {
  if (!track) return
  track.onended = track.onmute = track.onunmute = null
  track.enabled = false
  track.stop()
}

export class Microphone {
  device = ''
  wanted = false
  pending = false
  track = null
  request = 0
  attempts = 0
  problem = ''

  constructor(changed, media = globalThis.navigator?.mediaDevices) {
    this.changed = changed
    this.media = media
  }

  select(id) {
    if (!this.wanted) {
      this.device = id
      this.problem = ''
      this.changed()
      return
    }
    return this.start(id)
  }

  async start(id = this.device, recovery = false) {
    const request = ++this.request
    clearTimeout(this.retry)
    if (!this.track) this.device = id
    this.wanted = true
    this.pending = true
    this.problem = ''
    if (!recovery) this.attempts = 0
    this.changed()
    try {
      const stream = await this.media.getUserMedia({
        audio: {
          ...(id && { deviceId: { exact: id } }),
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })
      const [next] = stream.getAudioTracks()
      if (request !== this.request) return release(next)
      if (!next || next.readyState === 'ended') throw new Error('No audio input')
      // Keep the previous input working until the new one has opened.
      const previous = this.track
      this.track = next
      this.device = id
      next.onended = () => this.recover(next)
      next.onmute = next.onunmute = () => {
        if (next === this.track) this.changed()
      }
      if (previous !== next) release(previous)
      this.attempts = 0
    } catch (error) {
      if (request !== this.request) return
      this.pending = false
      const denied = ['NotAllowedError', 'SecurityError'].includes(error.name)
      const missing = ['NotFoundError', 'OverconstrainedError'].includes(error.name)
      if (this.track) {
        this.problem = 'Couldn’t switch. Your previous mic is still on.'
      } else if (denied) {
        this.wanted = false
        this.problem = 'Allow microphone access in your browser, then try again.'
      } else if (recovery || (missing && id) || error.name === 'NotReadableError') {
        this.device = id
        this.waitForInput()
        return
      } else {
        this.wanted = false
        this.problem = missing
          ? 'No microphone found. Connect a mic and try again.'
          : 'Can’t open the mic. Check your device and try again.'
      }
      this.changed()
      return
    }
    this.pending = false
    this.changed()
  }

  recover(track) {
    if (this.track !== track) return
    release(track)
    this.track = null
    // If a new input is already opening, let it complete.
    if (this.pending) this.changed()
    else this.waitForInput()
  }

  waitForInput() {
    this.pending = false
    this.problem = this.device
      ? 'Waiting for your mic. Reconnect it or choose another.'
      : 'Mic disconnected. Retrying…'
    const delay = Math.min(15000, 600 * 2 ** this.attempts++)
    this.retry = setTimeout(() => this.retryNow(), delay)
    this.changed()
  }

  retryNow() {
    if (!this.wanted || this.pending) return
    if (this.track?.readyState === 'ended') this.recover(this.track)
    if (!this.track) return this.start(this.device, true)
  }

  stop() {
    this.request++
    clearTimeout(this.retry)
    this.wanted = this.pending = false
    this.problem = ''
    release(this.track)
    this.track = null
    this.changed()
  }
}
