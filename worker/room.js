import {
  emotes,
  emoteDelay,
  flightTime,
  throwDelay,
  packPose,
  profile,
  unpackPose,
} from '../src/protocol.js'
import { shirtIndex } from '../src/human/settings.js'
import { canThrow, canWalk, chooseSpawn, clearLine, runSpeed, spawns, voiceRange } from '../src/world.js'

function send(ws, payload) {
  if (ws.readyState !== 1) return
  ws.send(
    typeof payload === 'string' || payload instanceof ArrayBuffer ? payload : JSON.stringify(payload),
  )
}

function remember(member) {
  const { socket, player, calls, flight, throwAt, visit } = member
  socket.serializeAttachment({ player, calls, flight, throwAt, visit })
}

function validPose(p) {
  return p && [p.x, p.z, p.yaw].every(Number.isFinite) && canWalk(p.x, p.z)
}

function activeCall(member, msg) {
  return Number.isInteger(msg.to) && msg.call && member?.calls[msg.to] === msg.call
}

export class Room {
  members = new Map()
  departed = new WeakSet()
  limits = new WeakMap()

  constructor(sockets = [], analytics) {
    this.analytics = analytics
    for (const socket of sockets) {
      const attachment = socket.deserializeAttachment()
      if (attachment && socket.readyState === 1) {
        const { player, calls, flight, throwAt } = attachment
        const member = this.add(socket, player, calls)
        member.visit = attachment.visit
        member.throwAt = throwAt
        if (flight) this.scheduleReturn(member, flight)
      }
    }
  }

  add(socket, player, calls = {}) {
    const member = { socket, player, calls, updated: Date.now(), allowance: 1, emoteAt: -Infinity }
    this.members.set(socket, member)
    return member
  }

  broadcast(except, payload) {
    const wire = payload instanceof ArrayBuffer ? payload : JSON.stringify(payload)
    for (const socket of this.members.keys()) if (socket !== except) send(socket, wire)
  }

  join(socket, msg) {
    const info = profile(msg.name, msg.color, msg.human)
    if (!info || msg.type !== 'join') return socket.close(4000, 'Invalid profile')
    if (this.members.size >= spawns.length) return socket.close(4001, 'Apartment full')
    const others = Array.from(this.members.values(), (m) => m.player)
    let id
    do {
      id = crypto.getRandomValues(new Uint16Array(1))[0]
    } while (!id || others.some((p) => p.id === id))
    const start = validPose(msg.resume) ? msg.resume : chooseSpawn(others)
    const player = { id, ...info, x: start.x, z: start.z, yaw: start.yaw % (2 * Math.PI), mic: false }
    const member = this.add(socket, player)
    member.visit = this.analytics?.join(msg.visitId, player.name)
    remember(member)
    send(socket, { type: 'welcome', player, others, visitId: member.visit?.id })
    for (const other of this.members.values()) {
      if (other.flight) send(socket, this.throwEvent(other))
    }
    this.broadcast(socket, { type: 'arrive', player })
    this.updateCalls(member)
  }

  acceptMessage(socket, msg) {
    const now = Date.now()
    let limit = this.limits.get(socket)
    if (!limit || now - limit.start >= 1000) {
      limit = { start: now, count: 0 }
      this.limits.set(socket, limit)
    }
    // Negotiating 19 peers at once can exceed 100 messages in a second.
    // Reserve space for SDP and ICE per active peer, separate from gameplay.
    if (msg?.type === 'signal' && activeCall(this.members.get(socket), msg)) {
      limit.signals ??= new Map()
      const count = limit.signals.get(msg.to) ?? 0
      if (count < 10) {
        limit.signals.set(msg.to, count + 1)
        return true
      }
    }
    if (++limit.count <= 100) return true
    socket.close(4002, 'Too many messages')
    return false
  }

  message(socket, wire) {
    const member = this.members.get(socket)
    if (wire instanceof ArrayBuffer) {
      if (!this.acceptMessage(socket)) return
      if (!member) return socket.close(4000, 'Join first')
      const pose = unpackPose(wire)
      if (!pose) return socket.close(1003, 'Invalid movement')
      return this.move(member, pose)
    }
    if (typeof wire !== 'string' || wire.length > 8192) return socket.close(1009, 'Message too large')
    let msg
    try {
      msg = JSON.parse(wire)
    } catch {
      return socket.close(1003, 'Expected JSON')
    }
    if (!this.acceptMessage(socket, msg) || !msg || typeof msg.type !== 'string') return
    if (!member) return this.join(socket, msg)
    const { player } = member
    const { id } = player
    switch (msg.type) {
      case 'mic':
        if (typeof msg.on !== 'boolean' || msg.on === player.mic) return
        player.mic = msg.on
        remember(member)
        this.broadcast(socket, { type: 'mic', id, on: player.mic })
        this.updateCalls(member)
        break
      case 'profile': {
        const next = profile(msg.name, msg.color, msg.human)
        if (!next || Boolean(next.human) !== Boolean(player.human)) return
        // Only the shirt can be recolored in the room. Changing shape
        // would require every peer to rebuild the mesh and skeleton.
        if (next.human?.some((value, i) => i !== shirtIndex && value !== player.human[i])) return
        if (
          next.name === player.name &&
          next.color === player.color &&
          next.human?.[shirtIndex] === player.human?.[shirtIndex]
        )
          return
        Object.assign(player, next)
        remember(member)
        this.broadcast(socket, { type: 'profile', id, ...next })
        break
      }
      case 'wave':
      case 'emote': {
        const name = msg.type === 'wave' ? 'wave' : msg.name
        const now = Date.now()
        if (member.flight || !emotes.includes(name) || now - member.emoteAt < emoteDelay) return
        member.emoteAt = now
        this.broadcast(socket, name === 'wave' ? { type: 'wave', id } : { type: 'emote', id, name })
        break
      }
      case 'throw': {
        const now = Date.now()
        if (member.flight || now < member.throwAt || !Number.isInteger(msg.to)) return
        for (const target of this.members.values()) {
          if (target.player.id !== msg.to || target.flight || !canThrow(player, target.player)) continue
          member.throwAt = now + throwDelay
          this.scheduleReturn(target, { by: id, until: now + flightTime })
          remember(member)
          remember(target)
          this.broadcast(null, this.throwEvent(target))
          return
        }
        break
      }
      case 'retry':
      case 'signal': {
        if (!activeCall(member, msg)) return
        for (const peer of this.members.values()) {
          if (peer.player.id !== msg.to) continue
          if (msg.type === 'retry') {
            const now = Date.now()
            if (peer.calls[id] !== msg.call || !(player.mic || peer.player.mic)) return
            if (Math.hypot(player.x - peer.player.x, player.z - peer.player.z) >= voiceRange + 2) return
            member.retries ??= new WeakMap()
            if (now - (member.retries.get(peer) ?? 0) < 1500) return
            member.retries.set(peer, now)
            this.connect(member, peer)
            remember(member)
            remember(peer)
            return
          }
          send(peer.socket, { type: 'signal', id, call: msg.call, data: msg.data })
          return
        }
        break
      }
    }
  }

  throwEvent({ player, flight }) {
    const { id, x, z, yaw } = player
    return {
      type: 'thrown',
      id,
      by: flight.by,
      x,
      z,
      yaw,
      elapsed: Math.max(0, Date.now() + flightTime - flight.until),
    }
  }

  // Keep the last valid floor position for voice and collision until landing.
  // A restored socket can resume the remaining delay without any client input.
  scheduleReturn(member, flight) {
    member.flight = flight
    member.landing = setTimeout(
      () => {
        const { socket, player } = member
        if (this.members.get(socket) !== member) return
        const spawn = chooseSpawn(Array.from(this.members.values(), (m) => m.player))
        Object.assign(player, spawn)
        member.flight = null
        member.allowance = 1
        member.updated = Date.now()
        remember(member)
        this.broadcast(null, { type: 'respawn', id: player.id, ...spawn })
        this.updateCalls(member)
      },
      Math.max(0, flight.until - Date.now()),
    )
  }

  move(member, pose) {
    if (member.flight) return
    const { player, socket } = member
    const now = Date.now()
    const distance = Math.hypot(pose.x - player.x, pose.z - player.z)
    // Account for jitter without accumulating unlimited travel credit while idle.
    member.allowance = Math.min(1, member.allowance + (now - member.updated) * runSpeed * 0.00112)
    member.updated = now
    if (
      !validPose(pose) ||
      distance > member.allowance ||
      (distance > 0.31 && !clearLine(player, pose))
    ) {
      send(socket, { type: 'correct', x: player.x, z: player.z })
      return
    }
    if (!distance && player.yaw === pose.yaw) return
    member.allowance -= distance
    player.x = pose.x
    player.z = pose.z
    player.yaw = pose.yaw
    remember(member)
    this.broadcast(socket, packPose(player, player.id))
    if (distance) this.updateCalls(member)
  }

  connect(member, peer) {
    const a = member.player.id,
      b = peer.player.id
    const call = crypto.randomUUID()
    member.calls[b] = peer.calls[a] = call
    send(member.socket, { type: 'call', id: b, call, offer: true })
    send(peer.socket, { type: 'call', id: a, call, offer: false })
  }

  // A pair negotiates only when someone has a live mic. Connect before
  // voices become audible, with extra slack on exit to avoid ICE churn.
  updateCalls(member) {
    const a = member.player
    for (const peer of this.members.values()) {
      if (peer === member) continue
      const b = peer.player
      const active = member.calls[b.id]
      const connect =
        (a.mic || b.mic) && Math.hypot(a.x - b.x, a.z - b.z) < voiceRange + (active ? 2 : 1)
      if (connect === Boolean(active)) continue
      if (connect) {
        this.connect(member, peer)
      } else {
        delete member.calls[b.id]
        delete peer.calls[a.id]
        send(member.socket, { type: 'end', id: b.id })
        send(peer.socket, { type: 'end', id: a.id })
      }
      remember(member)
      remember(peer)
    }
  }

  leave(socket) {
    // A socket that wakes a hibernating object on close may already be
    // absent from getWebSockets(). The close event still has its attachment.
    if (this.departed.has(socket)) return
    const member = this.members.get(socket) ?? socket.deserializeAttachment()
    if (!member) return
    this.departed.add(socket)
    clearTimeout(member.landing)
    this.members.delete(socket)
    if (member.visit) this.analytics?.leave(member.visit, member.player.name)
    const { id } = member.player
    for (const peer of this.members.values()) {
      if (peer.calls[id]) {
        delete peer.calls[id]
        remember(peer)
      }
    }
    this.broadcast(socket, { type: 'depart', id })
  }
}
