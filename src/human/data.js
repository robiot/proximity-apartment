export function unpack(buffer) {
  const length = new DataView(buffer).getUint32(0, true)
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)))

  const start = 4 + length
  const u16 = ([offset, count]) => new Uint16Array(buffer, start + offset, count)
  const i16 = ([offset, count]) => new Int16Array(buffer, start + offset, count)
  const u8 = ([offset, count]) => new Uint8Array(buffer, start + offset, count)
  const f32 = ([offset, count]) => new Float32Array(buffer, start + offset, count)

  const parts = header.parts.map((part) => ({
    name: part.name,
    base: f32(part.pos),
    triangles: u16(part.tri),
    render: u16(part.render),
    uv: f32(part.uv),
    occlusion: u8(part.ao),
    bones: u8(part.bones),
    weights: u8(part.weights),
    shapes: Object.entries(part.shapes).map(([key, [idx, data]]) => ({
      key,
      indices: u16(idx),
      offsets: i16(data),
    })),
  }))
  return { parts, joints: header.joints }
}

export const asset = (name) => `${import.meta.env.BASE_URL}model/${name}`

export async function binary(name, signal) {
  const response = await fetch(asset(name), { signal })
  if (!response.ok || !response.body) throw new Error('Character data unavailable')
  const decoded = response.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(decoded).arrayBuffer()
}

export async function fetchCharacter(signal) {
  const [body, levels] = await Promise.all([
    binary('character.bin', signal),
    binary('detail.bin', signal),
  ])
  return withDetail(unpack(body), levels)
}

export function withDetail(data, buffer) {
  const view = new DataView(buffer)
  let offset = 0
  function readIndices() {
    const size = view.getUint32(offset, true)
    offset += 4
    const indices = new Uint16Array(buffer, offset, size)
    offset += 2 * size
    return indices
  }
  for (const part of data.parts) {
    const levels = [part.triangles, readIndices(), readIndices()]
    let start = 0
    part.ranges = levels.map((indices) => {
      const range = { start, count: indices.length }
      start += indices.length
      return range
    })
    part.indices = new Uint16Array(start)
    levels.forEach((indices, i) => part.indices.set(indices, part.ranges[i].start))
  }
  return data
}
