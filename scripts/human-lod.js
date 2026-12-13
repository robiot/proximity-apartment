// Simplify once, offline. Reusing original vertex indices keeps UVs, skin
// weights and every facial morph attached to the same vertices at each range.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { MeshoptSimplifier } from 'meshoptimizer'
import { unpack } from '../src/human/data.js'

const model = new URL('../public/model/', import.meta.url)
const raw = gunzipSync(readFileSync(new URL('character.bin', model)))
const { parts } = unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
const budgets = {
  skin: [16000, 4800],
  eyes: [1700, 456],
  shirt: [6200, 1720],
  pants: [3230, 1260],
  shoes: [2560, 720],
  lashes: [368, 0],
  brows: [672, 236],
}
await MeshoptSimplifier.ready
const chunks = []
for (const { name, triangles, base, render, uv } of parts) {
  const vertices = new Float32Array(render.length * 3)
  render.forEach((k, i) => vertices.set(base.subarray(k * 3, k * 3 + 3), i * 3))
  const counts = [triangles.length / 3]
  for (const target of budgets[name]) {
    const indices = target
      ? MeshoptSimplifier.simplifyWithAttributes(
          Uint32Array.from(triangles),
          vertices,
          3,
          uv,
          2,
          [0.06, 0.06],
          null,
          target * 3,
          0.04,
          ['Regularize'],
        )[0]
      : []
    const length = Buffer.alloc(4)
    length.writeUInt32LE(indices.length)
    chunks.push(length, Buffer.from(Uint16Array.from(indices).buffer))
    counts.push(indices.length / 3)
  }
  console.log(name, counts.join(' → '))
}
writeFileSync(new URL('detail.bin', model), gzipSync(Buffer.concat(chunks), { level: 9 }))
