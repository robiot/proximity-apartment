const panel = document.getElementById('stats')
let frames = 0,
  start = 0

export function stats(now, buffer, info, active) {
  if (panel.hidden) return
  if (active) {
    if (!frames) start = now
    frames++
    if (now - start < 330) return
  }
  const fps = active ? Math.round((1000 * (frames - 1)) / (now - start)) + ' FPS' : 'Idle'
  panel.textContent = [
    fps,
    buffer.width + ' × ' + buffer.height,
    info.calls + ' draws',
    Math.round(info.triangles / 1000) + 'k triangles',
  ].join('   ·   ')
  frames = 0
}
