import { packPose, sendEvery, unpackPose } from './protocol.js'

export function roomURL(page = location) {
  const url = new URL('/', page.origin)
  const room = new URLSearchParams(page.search).get('room')
  if (room && /^[a-z0-9_-]{1,48}$/i.test(room)) url.searchParams.set('room', room)
  return url
}

// Invites stay on the frontend. Only the socket goes to the room Worker.
export function socketURL(server, page = location) {
  const url = new URL('/socket', server?.trim() || page.origin)
  url.protocol = url.protocol === 'https:' || url.protocol === 'wss:' ? 'wss:' : 'ws:'
  url.search = roomURL(page).search
  return url
}

export class ApartmentClient {
  retries = 0
  online = false
  active = false
  sentAt = -Infinity
  constructor(handlers) {
    this.handlers = handlers
    window.addEventListener('online', () => {
      if (this.active && !this.socket) this.connect()
      else this.ping()
    })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.ping()
    })
  }

  // Timers pause while a phone sleeps. Give the room a chance to reply
  // on wake before tearing down otherwise healthy voice connections.
  ping() {
    if (!this.online) return
    const socket = this.socket
    this.send('ping')
    clearTimeout(this.pingTimeout)
    this.pingTimeout = setTimeout(() => {
      if (socket === this.socket && !document.hidden) socket.close()
    }, 10000)
  }

  join(profile) {
    this.profile = profile
    this.active = true
    this.connect()
  }

  connect() {
    clearTimeout(this.retryTimer)
    const url = socketURL(import.meta.env?.VITE_MULTIPLAYER_URL)
    const socket = (this.socket = new WebSocket(url))
    socket.binaryType = 'arraybuffer'
    this.timeout = setTimeout(() => socket.close(), 10000)
    socket.onopen = () => {
      if (socket !== this.socket) return
      const p = this.position?.airborne ? null : this.position
      socket.send(
        JSON.stringify({
          type: 'join',
          ...this.profile,
          visitId: this.visitId,
          resume: p && { x: p.x, z: p.z, yaw: p.yaw },
        }),
      )
    }
    socket.onmessage = (event) => {
      if (socket !== this.socket) return
      if (this.pingTimeout) {
        clearTimeout(this.pingTimeout)
        this.pingTimeout = null
      }
      if (event.data === 'pong') return
      if (event.data instanceof ArrayBuffer) {
        const pose = unpackPose(event.data)
        if (pose) this.handlers.move(pose)
        return
      }
      const msg = JSON.parse(event.data)
      if (msg.type === 'welcome') {
        clearTimeout(this.timeout)
        this.online = true
        this.retries = 0
        this.visitId = msg.visitId
        this.position = msg.player
        this.keepAlive = setInterval(() => this.ping(), 25000)
      }
      this.handlers.message(msg)
    }
    socket.onclose = (event) => {
      if (socket !== this.socket) return
      this.reset()
      if (!this.active) return
      if (event.code >= 4000 || !this.position) {
        this.disconnect()
        this.handlers.failed(
          event.code === 4001 ? 'Apartment full. Try again later.' : 'Couldn’t join. Try again.',
        )
        return
      }
      this.handlers.interrupted()
      const delay = Math.min(12000, 500 * 2 ** this.retries++) + Math.random() * 400
      this.retryTimer = setTimeout(() => this.connect(), delay)
    }
  }

  send(data) {
    if (!this.online || this.socket?.readyState !== WebSocket.OPEN) return
    this.socket.send(
      typeof data === 'string' || data instanceof ArrayBuffer ? data : JSON.stringify(data),
    )
  }

  // Send changes only. A trailing packet ensures the resting pose always arrives.
  move(pose) {
    this.position = pose
    if (pose.airborne || !this.online || this.flushTimer) return
    const wait = this.sentAt + sendEvery - performance.now()
    if (wait > 0 || this.socket.bufferedAmount > 2048) {
      this.flushTimer = setTimeout(
        () => {
          this.flushTimer = null
          this.move(this.position)
        },
        Math.max(8, wait),
      )
      return
    }
    this.sentAt = performance.now()
    this.send(packPose(pose))
  }

  reset() {
    this.socket = null
    this.online = false
    clearInterval(this.keepAlive)
    clearTimeout(this.pingTimeout)
    clearTimeout(this.timeout)
    clearTimeout(this.retryTimer)
    clearTimeout(this.flushTimer)
    this.flushTimer = null
  }

  disconnect() {
    this.active = false
    this.visitId = undefined
    this.position = null
    this.retries = 0
    this.socket?.close(1000, 'Left')
    this.reset()
  }
}
