const day = 86_400_000
const visitId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

// The random ID links reconnects within a visit. The display name is an
// event property so players who choose the same name keep separate visits.
export function analytics(ctx, { POSTHOG_HOST: host, POSTHOG_PROJECT_TOKEN: token }) {
  if (!host || !token) return

  function capture(event, id, time, properties = {}) {
    const payload = {
      event,
      distinct_id: id,
      uuid: crypto.randomUUID(),
      timestamp: new Date(time).toISOString(),
      properties: { ...properties, $geoip_disable: true },
      options: { process_person_profile: false, disable_skew_correction: true },
    }
    ctx.waitUntil(deliver(host, token, payload))
  }

  return {
    join(previous, playerName) {
      const start = Date.now()
      if (typeof previous === 'string' && visitId.test(previous)) return { id: previous, start }
      const id = crypto.randomUUID()
      capture('player_joined', id, start, { player_name: playerName })
      return { id, start }
    },
    leave({ id, start }, playerName) {
      // Credit only connected time, split at the project's UTC day boundary.
      // The daily chart sums these segments per visit before averaging.
      const end = Math.max(start, Date.now())
      do {
        const until = Math.min(end, start - (start % day) + day)
        capture('player_playtime', id, Math.max(start, until - 1), {
          player_name: playerName,
          playtime_seconds: (until - start) / 1000,
        })
        start = until
      } while (start < end)
    },
  }
}

async function deliver(host, token, event) {
  const requestId = crypto.randomUUID()
  const body = JSON.stringify({ created_at: new Date().toISOString(), batch: [event] })
  // Keep both IDs on retry. Analytics failures must never interrupt the room.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(host + '/i/v1/analytics/events', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          'User-Agent': 'astra-house/1.0',
          'PostHog-Sdk-Info': 'astra-house/1.0',
          'PostHog-Request-Id': requestId,
          'PostHog-Attempt': String(attempt),
          'PostHog-Request-Timestamp': new Date().toISOString(),
        },
        body,
        signal: AbortSignal.timeout(3000),
      })
      if (response.ok) {
        const { results } = await response.json()
        const result = results?.[event.uuid]?.result
        if (result === 'ok' || result === 'warning') return
        if (result !== 'retry') break
      } else if (response.status < 500 && response.status !== 408) break
    } catch {
      // Network failures and timeouts get one more attempt.
    }
  }
  console.warn('PostHog delivery failed', event.event)
}
