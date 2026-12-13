import { acoustics } from './acoustics.js'
import { voiceRange } from './world.js'

const fallback = [{ urls: 'stun:stun.cloudflare.com:3478' }]

function stopTrack(track) {
  if (!track) return
  track.onended = null
  track.stop()
}

function analyser(context, stream) {
  const source = context.createMediaStreamSource(stream)
  const meter = context.createAnalyser()
  meter.fftSize = 512
  source.connect(meter)
  const buffer = new Float32Array(meter.fftSize)
  let until = 0
  return {
    source,
    active() {
      meter.getFloatTimeDomainData(buffer)
      let power = 0
      for (const sample of buffer) power += sample * sample
      if (power / buffer.length > 0.0002) until = performance.now() + 180
      return until > performance.now()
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
  micRequest = 0
  constructor(send, ui) {
    this.send = send
    this.ui = ui
  }

  // Called on the join gesture, including for listeners without a microphone.
  open() {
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
      mix.connect(context.destination)
      this.resume()
    } catch {
      this.context?.close()
      this.context = null
      this.ui.notify('Audio unavailable. You can still walk around.')
    }
  }

  resume() {
    if (this.context && this.context.state !== 'running')
      this.context.resume().catch(() => this.ui.notify('Tap the apartment to hear voices.'))
  }

  async microphone(on) {
    const request = ++this.micRequest
    if (!on) {
      this.pending = false
      stopTrack(this.track)
      this.track = null
      this.localMeter?.dispose()
      this.localMeter = null
      this.ui.speaking(0, false)
      this.updateMic()
      return
    }
    if (this.track) return
    if (!this.context || !navigator.mediaDevices?.getUserMedia) {
      this.ui.notify(
        window.isSecureContext ? 'Microphone unavailable.' : 'Voice needs HTTPS or localhost.',
      )
      return
    }
    this.resume()
    this.pending = true
    this.ui.mic(false, true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })
      const track = stream.getAudioTracks()[0]
      if (this.micRequest !== request) return stopTrack(track)
      this.track = track
      this.localMeter = analyser(this.context, stream)
      track.onended = () => {
        this.microphone(false)
        this.ui.notify('Microphone disconnected.')
      }
    } catch (error) {
      if (request !== this.micRequest) return
      stopTrack(this.track)
      this.track = null
      this.ui.notify(
        error.name === 'NotAllowedError'
          ? 'Allow microphone access to talk.'
          : 'Check your microphone and try again.',
      )
    }
    this.pending = false
    this.updateMic()
  }

  updateMic() {
    const on = !!this.track
    this.ui.mic(on, false)
    this.send({ type: 'mic', on })
    for (const peer of this.peers.values()) this.updateSender(peer)
    this.monitor()
  }

  monitor() {
    clearInterval(this.interval)
    if (!this.track && !this.peers.size) return
    this.interval = setInterval(() => {
      if (this.localMeter) this.ui.speaking(0, this.localMeter.active())
      for (const [id, p] of this.peers) {
        const speaking = !!p.meter && p.volume > 0 && p.meter.active()
        if (speaking !== p.speaking) {
          p.speaking = speaking
          this.ui.speaking(id, speaking)
        }
      }
    }, 85)
  }

  updateSender(peer) {
    const active = peer.inRange ? this.track : null
    const sender = peer.pc?.getSenders()[0]
    if (sender && sender.track !== (active ?? null)) {
      sender.replaceTrack(active ?? null).catch(() => this.failed(peer))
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
      if (!p.gain) continue
      const at = this.context.currentTime
      p.gain.gain.setTargetAtTime(p.volume, at, 0.05)
      p.pan.pan.setTargetAtTime(pan, at, 0.055)
      p.filter.frequency.setTargetAtTime(cutoff, at, 0.075)
    }
  }

  mute(id, off) {
    if (off) this.muted.add(id)
    else this.muted.delete(id)
    this.ui.refresh()
  }

  audio(peer, track) {
    const stream = new MediaStream([track])
    // Keep a muted media element attached for browsers that gate inbound
    // MediaStream playout. All audible output goes through the spatial mix.
    const audio = (peer.audio = new Audio())
    audio.muted = true
    audio.autoplay = true
    audio.srcObject = stream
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
      this.end(msg.id)
      const peer = {
        id: msg.id,
        call: msg.call,
        offer: msg.offer,
        candidates: [],
        inRange: false,
        volume: 0,
        restarts: 0,
      }
      this.peers.set(msg.id, peer)
      this.monitor()
      peer.queue = this.startPeer(peer).catch(() => this.failed(peer))
      this.ui.refresh()
      return
    }
    const peer = this.peers.get(msg.id)
    if (!peer || msg.call !== peer.call) return
    // Keep SDP and trickled candidates in relay order, even if gathering
    // starts while the other side is still waiting for TURN configuration.
    peer.queue = peer.queue.then(() => this.receive(peer, msg.data)).catch(() => this.failed(peer))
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
      if (track.kind === 'audio' && !peer.meter) this.audio(peer, track)
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') peer.restarts = 0
      if (pc.connectionState === 'failed') this.failed(peer)
    }
    if (peer.offer) {
      pc.addTransceiver('audio', { direction: 'sendrecv' })
      this.updateSender(peer)
      await this.offer(peer)
    }
  }

  async offer(peer) {
    const pc = peer.pc
    if (pc.signalingState !== 'stable') return
    await pc.setLocalDescription(await pc.createOffer({ iceRestart: peer.restarts > 0 }))
    this.signal(peer, { description: pc.localDescription })
  }

  async receive(peer, data) {
    const { pc } = peer
    if (!pc || this.peers.get(peer.id) !== peer) return
    if (data?.restart && peer.offer) {
      peer.restarts++
      return this.offer(peer)
    }
    if (data?.description) {
      if (data.description.type !== (peer.offer ? 'answer' : 'offer')) return
      await pc.setRemoteDescription(data.description)
      if (!peer.offer) {
        const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio')
        if (!transceiver) return
        transceiver.direction = 'sendrecv'
        this.updateSender(peer)
        await pc.setLocalDescription(await pc.createAnswer())
        this.signal(peer, { description: pc.localDescription })
      }
      for (const candidate of peer.candidates) await pc.addIceCandidate(candidate)
      peer.candidates.length = 0
    } else if (data?.candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.candidate)
      else if (peer.candidates.length < 48) peer.candidates.push(data.candidate)
    }
  }

  failed(peer) {
    if (this.peers.get(peer.id) !== peer || peer.timer) return
    if (peer.restarts >= 2 || !peer.pc) {
      this.end(peer.id)
      this.ui.notify('Voice connection failed. Rejoin to retry.')
      return
    }
    peer.restarts++
    peer.timer = setTimeout(() => {
      peer.timer = null
      if (peer.offer) this.offer(peer).catch(() => this.failed(peer))
      else this.signal(peer, { restart: true })
    }, 900)
  }

  end(id) {
    const p = this.peers.get(id)
    if (!p) return
    this.peers.delete(id)
    clearTimeout(p.timer)
    p.pc?.close()
    if (p.audio) p.audio.srcObject = null
    p.meter?.dispose()
    p.gain?.disconnect()
    p.pan?.disconnect()
    p.filter?.disconnect()
    this.ui.speaking(id, false)
    this.monitor()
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
    this.context?.close()
    this.context = null
  }
}
