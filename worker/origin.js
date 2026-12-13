// A normal browser WebSocket sends the page origin on the upgrade.
// Keep same-origin and non-browser clients working without configuration.
export function allowedOrigin(origin, worker, frontend) {
  if (origin === null || origin === worker) return true
  return origin.startsWith('https://') && origin === frontend?.trim().replace(/\/$/, '')
}
