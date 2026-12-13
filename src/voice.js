import { Microphone } from './microphone.js'
import { acoustics } from './acoustics.js'
import { voiceRange } from './world.js'

const fallback = [{ urls: 'stun:stun.cloudflare.com:3478' }]

function analyser(context, stream) {
  const source = context.createMediaStreamSource(stream)
  const meter = context.createAnalyser()
  meter.fftSize = 512
  source.connect(meter)
  const buffer = new Float32Array(meter.fftSize)
  let until = 0
  return {
    source,
    sample() {
      meter.getFloatTimeDomainData(buffer)
      let power = 0
      for (const sample of buffer) power += sample * sample
      const rms = Math.sqrt(power / buffer.length)
      if (rms > 0.011) until = performance.now() + 330
      this.active = until > performance.now()
      return Math.min(1, Math.sqrt(rms * 3))
    },
    dispose() {
      source.disconnect()
      meter.disconnect()
    },
  }
}

export class VoiceChat {
  peers = new Map()
  muted = new Set()
  volume = 1
  speaker = ''
  testing = false
  track = null
  pending = false
  constructor(send, ui) {
    this.send = send
    this.ui = ui
    this.input = new Microphone(() => this.inputChanged())
  }

  // Called on the join gesture, including for listeners without a microphone.
  open() {
    if (this.context) return this.resume()
    if (!window.AudioContext || !window.RTCPeerConnection) {
      this.ui.notify('Voice chat isn’t available in this browser.')
      return
    }
    try {
      const context = (this.context = new AudioContext({ latencyHint: 'interactive' }))
      // Leave headroom for several nearby people talking at the same time.
      const mix = (this.mix = context.createDynamicsCompressor())
      mix.threshold.value = -5
      mix.knee.value = 4
      mix.ratio.value = 14
      mix.attack.value = 0.003
      mix.release.value = 0.16
      const output = (this.output = context.createGain())
      output.gain.value = this.volume
      mix.connect(output).connect(context.destination)
      context.onstatechange = () => {
        if (context !== this.context) return
        this.ui.suspended?.(context.state !== 'running')
        if (context.state === 'interrupted' && !document.hidden) this.resume()
      }
      this.resume()
      if (this.speaker) this.selectSpeaker(this.speaker)
    } catch {
      this.context?.close()
      this.context = null
      this.ui.notify('Audio unavailable. You can still walk around.')
    }
  }

  resume() {
    const context = this.context
    if (!context || context.state === 'closed') return
    if (context.state !== 'running') {
      context
        .resume()
        .then(() => {
          if (this.context === context) this.ui.suspended?.(context.state !== 'running')
        })
        .catch(() => {})
      this.ui.suspended?.(true)
    }
    for (const peer of this.peers.values()) {
      if (peer.audio?.paused) peer.audio.play().catch(() => {})
    }
  }

  wake() {
    this.resume()
    this.input.retryNow()
    for (const peer of this.peers.values()) this.checkConnection(peer)
  }

  setVolume(value) {
    this.volume = Math.min(1, Math.max(0, value))
    if (this.output) this.output.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.02)
  }

  async selectSpeaker(device) {
    const context = this.context
    if (!context) {
      this.speaker = device
      return
    }
    try {
      await context.setSinkId(device)
      if (context === this.context) this.speaker = device
    } catch {
      if (context !== this.context) return
      this.speaker = context.sinkId || ''
      this.ui.notify('Couldn’t use that speaker. Check your audio output.')
    }
  }

  microphone(on, testing = false) {
    if (!on) {
      this.testing = false
      return this.input.stop()
    }
    if (this.input.wanted) return
    if (!this.context || !this.input.media?.getUserMedia) {
      this.ui.notify(
        window.isSecureContext ? 'Microphone unavailable.' : 'Voice needs HTTPS or localhost.',
      )
      return
    }
    this.resume()
    this.testing = testing
    return this.input.start()
  }

  inputChanged() {
    const input = this.input
    if (this.meterTrack !== input.track) {
      this.localMeter?.dispose()
      this.localMeter = null
      this.meterTrack = input.track
      if (input.track) {
        try {
          this.localMeter = analyser(this.context, new MediaStream([input.track]))
        } catch {
          // A missing level display must not break outgoing speech.
        }
      }
      this.ui.speaking(0, false)
      this.ui.level?.(0)
      this.monitor()
    }
    // A private test has no outbound track, including for an existing call.
    const next = this.testing ? null : input.track
    this.pending = !this.testing && input.wanted && !next
    if (next !== this.track) {
      const hadTrack = !!this.track
      this.track = next
      for (const peer of this.peers.values()) this.updateSender(peer)
      if (hadTrack !== !!next) this.send({ type: 'mic', on: !!next })
    }
    if (!input.wanted) this.testing = false
    this.ui.mic(!!this.track, this.pending)
  }

  monitor() {
    clearInterval(this.interval)
    if (!this.input.track && !this.peers.size) return
    this.interval = setInterval(() => this.sampleLevels(), 75)
  }

  sampleLevels() {
    if (this.input.track?.readyState === 'ended') this.input.recover(this.input.track)
    if (this.localMeter) {
      const level = this.localMeter.sample()
      this.ui.level?.(level)
      const active = !!this.track && !this.track.muted && this.localMeter.active
      this.ui.speaking(0, active, active ? level : 0)
    }
    for (const [id, p] of this.peers) {
      const audible = p.volume > 0 && p.expectAudio && !p.receiving?.muted
      const level = audible ? p.meter?.sample() : 0
      const speaking = !!(audible && p.meter?.active)
      if (speaking || p.speaking) this.ui.speaking(id, speaking, speaking ? level : 0)
      p.speaking = speaking
    }
  }

  updateSender(peer) {
    const sender = peer.pc?.getSenders()[0]
    if (!sender) return
    // replaceTrack is asynchronous. Reconcile the latest intent after each
    // completion, even if we crossed the distance boundary twice meanwhile.
    peer.desired = peer.inRange ? this.track : null
    if (peer.sending) return peer.sending
    if (sender.track === peer.desired) return
    peer.sending = this.replaceSender(peer, sender)
    return peer.sending
  }

  async replaceSender(peer, sender) {
    try {
      while (!peer.closed && sender.track !== peer.desired) {
        const next = peer.desired
        await sender.replaceTrack(next)
        if (sender.track !== next) throw new Error('Could not attach microphone')
      }
    } catch {
      this.retryCall(peer, 800, true)
    } finally {
      peer.sending = null
    }
  }

  spatialize(listener, others, yaw) {
    if (!this.context) return
    for (const [id, p] of this.peers) {
      const other = others.get(id)
      if (!other) continue
      const { distance, gain, pan, cutoff } = acoustics(listener, other, yaw)
      const inRange = distance < voiceRange
      if (inRange !== p.inRange) {
        p.inRange = inRange
        this.updateSender(p)
      }
      p.volume = this.muted.has(id) ? 0 : gain
      p.expectAudio = inRange && !!other.mic
      this.watchReceiver(p)
      if (!p.gain) continue
      const at = this.context.currentTime
      if (p.lastGain !== p.volume) p.gain.gain.setTargetAtTime(p.volume, at, 0.05)
      if (p.lastPan !== pan) p.pan.pan.setTargetAtTime(pan, at, 0.055)
      if (p.lastCutoff !== cutoff) p.filter.frequency.setTargetAtTime(cutoff, at, 0.075)
      p.lastGain = p.volume
      p.lastPan = pan
      p.lastCutoff = cutoff
    }
  }

  mute(id, off) {
    if (off) this.muted.add(id)
    else this.muted.delete(id)
    this.ui.refresh()
  }

  audio(peer, track) {
    if (peer.receiving === track) return
    if (peer.receiving) this.detachAudio(peer)
    const stream = new MediaStream([track])
    // Keep a muted media element attached for browsers that gate inbound
    // MediaStream playout. All audible output goes through the spatial mix.
    const audio = (peer.audio = new Audio())
    audio.muted = true
    audio.autoplay = true
    audio.playsInline = true
    audio.srcObject = stream
    audio.play().catch(() => {})
    peer.receiving = track
    track.onmute = track.onunmute = () => this.watchReceiver(peer)
    track.onended = () => this.retryCall(peer, 800, true)
    const context = this.context
    const meter = (peer.meter = analyser(context, stream))
    const filter = (peer.filter = context.createBiquadFilter())
    filter.type = 'lowpass'
    filter.Q.value = -3
    const gain = (peer.gain = context.createGain())
    gain.gain.value = 0
    const pan = (peer.pan = context.createStereoPanner())
    meter.source.connect(filter).connect(gain).connect(pan).connect(this.mix)
    this.ui.refresh()
  }

  detachAudio(peer) {
    clearTimeout(peer.stalled)
    peer.stalled = null
    if (peer.receiving) peer.receiving.onmute = peer.receiving.onunmute = peer.receiving.onended = null
    if (peer.audio) peer.audio.srcObject = null
    peer.meter?.dispose()
    peer.gain?.disconnect()
    peer.pan?.disconnect()
    peer.filter?.disconnect()
    peer.lastGain = peer.lastPan = peer.lastCutoff = undefined
  }

  configure() {
    if (!this.context) return
    this.servers = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(fallback), 4000)
      this.onIce = (servers) => {
        clearTimeout(timer)
        resolve(servers?.length ? servers : fallback)
      }
    })
    this.send('ice')
    clearTimeout(this.renew)
    this.renew = setTimeout(() => this.configure(), 3300000)
    if (this.track) this.send({ type: 'mic', on: true })
  }

  handle(msg) {
    if (msg.type === 'ice') return this.onIce?.(msg.servers)
    if (!this.context) return
    if (msg.type === 'end') return this.end(msg.id)
    if (msg.type === 'call') {
      const previous = this.peers.get(msg.id)
      if (previous?.call === msg.call) return
      const attempts = previous ? previous.attempts + 1 : 0
      this.end(msg.id)
      const peer = {
        id: msg.id,
        call: msg.call,
        offer: msg.offer,
        candidates: [],
        inRange: false,
        volume: 0,
        attempts,
      }
      this.peers.set(msg.id, peer)
      this.monitor()
      this.checkConnection(peer)
      peer.queue = this.startPeer(peer).catch(() => this.retryCall(peer, 1200, true))
      this.ui.refresh()
      return
    }
    const peer = this.peers.get(msg.id)
    if (!peer || msg.call !== peer.call) return
    // Keep SDP and trickled candidates in relay order, even if gathering
    // starts while the other side is still waiting for TURN configuration.
    peer.queue = peer.queue
      .then(() => this.receive(peer, msg.data))
      .catch(() => this.retryCall(peer, 1200, true))
  }

  signal(peer, data) {
    if (this.peers.get(peer.id) !== peer) return
    this.send({ type: 'signal', to: peer.id, call: peer.call, data })
  }

  async startPeer(peer) {
    const iceServers = await this.servers
    if (this.peers.get(peer.id) !== peer) return
    const pc = (peer.pc = new RTCPeerConnection({ iceServers }))
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.signal(peer, { candidate })
    }
    pc.ontrack = ({ track }) => {
      if (!peer.closed && track.kind === 'audio') this.audio(peer, track)
    }
    pc.onconnectionstatechange = pc.oniceconnectionstatechange = () => this.checkConnection(peer)
    if (peer.offer) {
      pc.addTransceiver('audio', { direction: 'sendrecv' })
      await this.updateSender(peer)
      await this.offer(peer)
    }
  }

  async offer(peer, iceRestart = false) {
    const pc = peer.pc
    if (pc.signalingState !== 'stable') return
    await pc.setLocalDescription(await pc.createOffer({ iceRestart }))
    this.signal(peer, { description: pc.localDescription })
  }

  async receive(peer, data) {
    const { pc } = peer
    if (!pc || this.peers.get(peer.id) !== peer) return
    if (data?.restart && peer.offer) {
      return this.offer(peer, true)
    }
    if (data?.description) {
      if (data.description.type !== (peer.offer ? 'answer' : 'offer')) return
      await pc.setRemoteDescription(data.description)
      if (!peer.offer) {
        const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio')
        if (!transceiver) return
        transceiver.direction = 'sendrecv'
        await this.updateSender(peer)
        await pc.setLocalDescription(await pc.createAnswer())
        this.signal(peer, { description: pc.localDescription })
      }
      for (const candidate of peer.candidates) await pc.addIceCandidate(candidate).catch(() => {})
      peer.candidates.length = 0
    } else if (data?.candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {})
      else if (peer.candidates.length < 48) peer.candidates.push(data.candidate)
    }
  }

  watchReceiver(peer) {
    // Remote tracks can legitimately be muted when a player steps away.
    // Only recover prolonged stalls while their mic is on and nearby.
    if (peer.closed || !peer.connected || !peer.expectAudio || !peer.receiving?.muted) {
      clearTimeout(peer.stalled)
      peer.stalled = null
    } else if (!peer.stalled) {
      peer.stalled = setTimeout(() => {
        peer.stalled = null
        this.retryCall(peer, 0, true)
      }, 7000)
    }
  }

  checkConnection(peer) {
    if (peer.closed) return
    const pc = peer.pc
    const state = pc?.connectionState,
      ice = pc?.iceConnectionState
    const failed = state === 'failed' || ice === 'failed' || state === 'closed' || ice === 'closed'
    const disconnected = state === 'disconnected' || ice === 'disconnected'
    peer.connected =
      !failed && !disconnected && (state === 'connected' || ice === 'connected' || ice === 'completed')
    this.watchReceiver(peer)
    if (peer.connected) {
      peer.attempts = 0
      if (!peer.forced) {
        clearTimeout(peer.timer)
        peer.timer = null
      }
    } else this.retryCall(peer, failed ? 900 : disconnected ? 3500 : 15000)
    this.ui.connection?.()
  }

  retryCall(peer, delay, forced = false) {
    if (this.peers.get(peer.id) !== peer) return
    // Recover both halves with one new call ID. The room rejects stale
    // requests if the other peer has already requested a replacement.
    const wait = Math.max(delay, Math.min(30000, peer.attempts ? 1000 * 2 ** peer.attempts : 0))
    if (peer.timer && peer.retryAt <= Date.now() + wait && !forced) return
    clearTimeout(peer.timer)
    peer.forced = forced
    peer.retryAt = Date.now() + wait
    peer.timer = setTimeout(() => {
      peer.timer = null
      peer.forced = false
      if (this.peers.get(peer.id) !== peer) return
      if (peer.attempts === 1) this.ui.notify('Voice is having trouble connecting. Retrying…')
      this.send({ type: 'retry', to: peer.id, call: peer.call })
      this.retryCall(peer, 15000, true)
    }, wait)
  }

  reconnect() {
    this.wake()
    for (const peer of this.peers.values()) {
      this.send({ type: 'retry', to: peer.id, call: peer.call })
    }
  }

  end(id) {
    const p = this.peers.get(id)
    if (!p) return
    this.peers.delete(id)
    p.closed = true
    clearTimeout(p.timer)
    this.detachAudio(p)
    p.pc?.close()
    this.ui.speaking(id, false)
    this.monitor()
    this.ui.connection?.()
  }

  reset() {
    clearTimeout(this.renew)
    this.onIce?.([])
    for (const id of this.peers.keys()) this.end(id)
  }

  close() {
    this.reset()
    this.muted.clear()
    this.microphone(false)
    this.mix?.disconnect()
    this.mix = null
    this.output?.disconnect()
    this.output = null
    this.ui.suspended?.(false)
    this.context?.close()
    this.context = null
  }
}
