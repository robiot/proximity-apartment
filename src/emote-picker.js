import { emotes } from './protocol.js'

// Each glyph sketches the key pose, with a separate stroke for motion.
const poses = {
  wave: [20, 10, 'M20 18v10l-6 10m6-10 6 10M10 28l4-9 6-1 8 3 4-9', 'M28 8l-2-4m8 4 2-3'],
  clap: [16, 10, 'M16 18v10l-5 10m5-10 6 10M13 19l6 6 9-7m-9 1 6 2 1-6', 'M28 10l2-4m2 8 4-1'],
  dance: [23, 10, 'M21 18l-4 10 8 3 3 7M17 28l-7 3-5-4m3-16 5 6 8 1 7 4 5-6', 'M33 10V4l5-1m-5 7-3 1'],
  cheer: [20, 12, 'M20 20v8l-9 9m9-9 9 9M6 5l7 12 7 3 7-3 7-12', 'M15 3l-1-2m11 2 1-2'],
  shrug: [21, 11, 'M20 19v10l-6 9m6-9 6 9M4 17l6 7 5-6 5 1 5-1 5 6 6-7', 'M1 14h6m26 0h6'],
  bow: [30, 16, 'M22 21l-9 6-2 11m2-11 5 11m4-17-9-3-5 3m14 0 2 7 5 3', 'M23 7l-3-4m10 4 1-3'],
  flex: [20, 12, 'M20 20v9l-6 9m6-9 6 9M9 9l-5 9 9 3 7-1 7 1 9-3-5-9', 'M4 9l-2-2m34 2 2-2'],
  dab: [17, 13, 'M19 21l3 8-4 9m4-9 10 7M22 17l-12 7 9-3L36 7', 'M7 18l-4-1m8-6-2-3'],
}

function svgNode(tag, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  return node
}

export function buildEmotePicker(container, play) {
  emotes.forEach((name, i) => {
    const button = document.createElement('button')
    button.dataset.emote = name
    const [cx, cy, body, marks] = poses[name]
    const svg = svgNode('svg', { viewBox: '0 0 40 40', 'aria-hidden': true })
    svg.append(
      svgNode('circle', { cx, cy, r: 4.5, fill: 'currentColor' }),
      svgNode('path', { d: body }),
      svgNode('path', { d: marks, 'stroke-width': 2 }),
    )
    const key = document.createElement('kbd')
    key.textContent = i + 1
    key.setAttribute('aria-hidden', 'true')
    button.setAttribute('aria-keyshortcuts', String(i + 1))
    button.append(svg, name[0].toUpperCase() + name.slice(1), key)
    button.onclick = () => play(name)
    container.append(button)
  })
}
