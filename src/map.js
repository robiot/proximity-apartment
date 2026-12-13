import { bounds, rooms, doors, roomAt } from './apartment/layout.js'
import { badgeColor } from './protocol.js'

function shape(parent, tag, attributes = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  parent.append(node)
  return node
}

export class FloorMap {
  dots = new Map()
  constructor(svg, onChoose) {
    const { left, right, top, bottom } = bounds
    this.svg = svg
    svg.setAttribute(
      'viewBox',
      [left - 0.55, top - 0.55, right - left + 1.1, bottom - top + 1.1].join(' '),
    )
    this.cells = rooms.map((room) => {
      const cell = shape(svg, 'polygon', { points: room.outline.join(' '), class: 'cell' })
      if (onChoose) {
        cell.setAttribute('tabindex', '0')
        cell.setAttribute('role', 'button')
        cell.setAttribute('aria-label', room.name)
        cell.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onChoose(room)
          }
        }
        const words = room.name.split(' ')
        if (room.w > 4.6 || room === rooms[4]) words.splice(0, words.length, room.name)
        const lines = shape(svg, 'text', { x: room.x, y: room.z - (words.length - 1) * 0.32 + 0.16 })
        words.forEach(
          (word, i) => (shape(lines, 'tspan', { x: room.x, dy: i ? 0.68 : 0 }).textContent = word),
        )
      }
      return cell
    })
    for (const d of doors) {
      const x = d.alongZ ? d.wall : d.p,
        z = d.alongZ ? d.p : d.wall
      const w = d.alongZ ? 0.26 : d.width,
        h = d.alongZ ? d.width : 0.26
      shape(svg, 'rect', { x: x - w / 2, y: z - h / 2, width: w, height: h, fill: '#54483b' })
    }
    this.me = shape(svg, 'g')
    shape(this.me, 'path', { d: 'M0 -1.34 L.52 -.36 L-.52 -.36Z', fill: '#fff5d4' })
    shape(this.me, 'circle', { r: '.47', fill: '#fff6db', stroke: '#2b211b', 'stroke-width': '.13' })
    if (onChoose)
      svg.onclick = (e) => {
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
        if (roomAt(p.x, p.y)) onChoose({ x: p.x, z: p.y })
      }
  }
  update(player, others, yaw) {
    const room = roomAt(player.x, player.z)
    if (this.room !== room) {
      this.cells[this.room?.id]?.classList.remove('here')
      this.room = room
      this.cells[room.id].classList.add('here')
    }
    this.me.setAttribute(
      'transform',
      'translate(' + player.x + ' ' + player.z + ') rotate(' + (-yaw * 180) / Math.PI + ')',
    )
    for (const [id, dot] of this.dots)
      if (!others.has(id)) {
        dot.remove()
        this.dots.delete(id)
      }
    for (const [id, p] of others) {
      let dot = this.dots.get(id)
      if (!dot) {
        dot = shape(this.svg, 'circle', { r: 0.43, stroke: '#fff7e5', 'stroke-width': 0.12 })
        shape(dot, 'title')
        this.dots.set(id, dot)
      }
      dot.setAttribute('cx', p.x)
      dot.setAttribute('cy', p.z)
      dot.setAttribute('fill', badgeColor(p))
      if (dot.firstChild.textContent !== p.name) dot.firstChild.textContent = p.name
    }
  }
}
