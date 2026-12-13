import { keys, readModel } from './settings.js'

const defaultTitle = 'Strandvägen'

export function project(title, model) {
  return { formaVersion: 1, title, model }
}

// Read only Forma's saved parameters. A GLB's mesh, buffers, URIs and any
// third-party extensions never need to be loaded to reopen the editor.
export async function readProject(file) {
  if (file.size < 12) throw new Error('Missing project header')
  const header = new DataView(await file.slice(0, 20).arrayBuffer())
  let record
  if (header.getUint32(0, true) === 0x46546c67) {
    if (
      header.getUint32(4, true) !== 2 ||
      header.getUint32(8, true) !== file.size ||
      header.getUint32(16, true) !== 0x4e4f534a
    )
      throw new Error('Invalid GLB')
    const length = header.getUint32(12, true)
    if (length > 4_194_304 || 20 + length > file.size) throw new Error('Invalid GLB header')
    const doc = JSON.parse(await file.slice(20, 20 + length).text())
    record = doc?.scenes?.[doc.scene ?? 0]?.extras
  } else {
    if (file.size > 65536) throw new Error('Invalid settings file')
    record = JSON.parse(await file.text())
  }
  if (record?.formaVersion !== 1 || !keys.every((k) => Number.isFinite(record?.model?.[k])))
    throw new Error('Unknown project')
  const title = typeof record.title === 'string' ? record.title.trim().slice(0, 48) : ''
  return project(title || defaultTitle, readModel(record.model))
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
