import { DurableObject } from 'cloudflare:workers'
import { Room } from './room.js'
import { allowedOrigin, frontendRedirect } from './origin.js'

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname !== '/socket') {
      if (request.method === 'GET' || request.method === 'HEAD') {
        const redirect = frontendRedirect(url, env.FRONTEND_ORIGIN)
        if (redirect) return redirect
      }
      return env.ASSETS.fetch(request)
    }
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('WebSocket required', { status: 426 })
    const origin = request.headers.get('Origin')
    if (!allowedOrigin(origin, url.origin, env.FRONTEND_ORIGIN))
      return new Response('Origin mismatch', { status: 403 })
    const room = url.searchParams.get('room') || 'strandvagen'
    if (!/^[a-z0-9_-]{1,48}$/i.test(room)) return new Response('Invalid room', { status: 400 })
    return env.APARTMENTS.getByName(room).fetch(request)
  },
}

export class Apartment extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    this.room = new Room(ctx.getWebSockets())
    this.limits = new WeakMap()
  }

  fetch() {
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  webSocketMessage(socket, message) {
    const now = Date.now()
    let limit = this.limits.get(socket)
    if (!limit || now - limit.start >= 1000) {
      limit = { start: now, count: 0 }
      this.limits.set(socket, limit)
    }
    if (++limit.count > 100) return socket.close(4002, 'Too many messages')
    if (message === 'ice' && this.room.members.has(socket)) return this.iceServers(socket)
    this.room.message(socket, message)
  }

  async iceServers(socket) {
    const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = this.env
    let servers = []
    if (TURN_KEY_ID && TURN_KEY_API_TOKEN) {
      const member = this.room.members.get(socket)
      if (Date.now() - (member.requestedAt ?? 0) < 30000) return
      member.requestedAt = Date.now()
      try {
        const response = await fetch(
          `https://rtc.live.cloudflare.com/v1/turn/keys/${TURN_KEY_ID}/credentials/generate-ice-servers`,
          {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + TURN_KEY_API_TOKEN,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ttl: 3600 }),
            signal: AbortSignal.timeout(3500),
          },
        )
        if (!response.ok) throw new Error('TURN service returned ' + response.status)
        servers = (await response.json()).iceServers
      } catch (error) {
        console.warn('Using direct voice connections.', error.message)
      }
    }
    if (socket.readyState === 1) socket.send(JSON.stringify({ type: 'ice', servers }))
  }

  webSocketClose(socket, code, reason) {
    this.room.leave(socket)
    if (code === 1000 || (code >= 3000 && code < 5000)) socket.close(code, reason)
    else if (code !== 1006) socket.close()
  }

  webSocketError(socket) {
    this.room.leave(socket)
    socket.close(1011, 'Connection failed')
  }
}
