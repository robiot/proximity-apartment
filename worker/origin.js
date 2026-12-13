function frontendOrigin(frontend) {
  const value = frontend?.trim().replace(/\/$/, '')
  if (!value?.startsWith('https://') || !URL.canParse(value)) return null
  return new URL(value).origin === value ? value : null
}

export function frontendRedirect(url, frontend) {
  if (url.pathname !== '/' && url.pathname !== '/index.html') return null
  const origin = frontendOrigin(frontend)
  if (!origin || origin === url.origin) return null
  return Response.redirect(origin + '/' + url.search, 302)
}

// A normal browser WebSocket sends the page origin on the upgrade.
// Keep same-origin and non-browser clients working without configuration.
export function allowedOrigin(origin, worker, frontend) {
  if (origin === null || origin === worker) return true
  return origin === frontendOrigin(frontend)
}
