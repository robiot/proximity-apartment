import * as THREE from 'three'
import { binary } from './data.js'

// The two cuts share the taper. Each curved hair card has 12 rows of 3 vertices.
// Expand the one being worn, only allocating the alternate cut if selected.
export function readStyles(data) {
  const [shared, waves, part] = new Uint32Array(data, 0, 3)
  const values = new Int16Array(data, 12)
  const cached = []
  return {
    geometry(style, level = 0) {
      if (style !== 0 && style !== 1) throw new RangeError('Unknown hairstyle')
      if (!cached[style])
        cached[style] = [
          makeGroom(values, style === 0 ? waves : part, shared, style === 0 ? 0 : waves - shared),
        ]
      const levels = cached[style]
      return (levels[level] ??= coarseHair(levels[0], level))
    },
    dispose() {
      cached.forEach((levels) => levels.forEach((g) => g.dispose()))
    },
  }
}

// Keep the full volume of both haircuts by preserving every hair card.
// Distant curves use fewer segments and share the same GPU vertex buffers.
function coarseHair(full, level) {
  const geometry = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(full.attributes)) geometry.setAttribute(name, attr)
  const rows = level === 1 ? [0, 3, 6, 9, 11] : [0, 6, 11]
  const count = full.attributes.position.count
  const index = new Uint32Array((count / 36) * (rows.length - 1) * 6)
  let at = 0
  for (let i = 0; i < count; i += 36)
    for (let r = 0; r < rows.length - 1; r++) {
      const a = i + rows[r] * 3,
        b = i + rows[r + 1] * 3
      index.set([a, b, a + 2, a + 2, b, b + 2], at)
      at += 6
    }
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  return geometry
}

export async function loadStyles(signal) {
  return readStyles(await binary('styles.bin', signal))
}

function makeGroom(values, count, shared, offset) {
  const pos = new Float32Array(count * 3),
    normal = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  const index = new Uint32Array((count / 36) * 22 * 6)
  let at = 0
  for (let i = 0; i < count; i++) {
    const k = 9 * (i + (i < shared ? 0 : offset))
    pos[i * 3] = values[k] / 100000
    pos[i * 3 + 1] = 1.641 + values[k + 1] / 100000
    pos[i * 3 + 2] = 0.05 + values[k + 2] / 100000
    for (let j = 0; j < 3; j++) normal[3 * i + j] = values[k + 3 + j] / 32767
    uv[i * 2] = values[k + 6] / 32767
    uv[i * 2 + 1] = values[k + 7] / 32767
    colors.fill(values[k + 8] / 16384, i * 3, i * 3 + 3)
    if (i % 36 < 33 && i % 3 !== 2) {
      index.set([i, i + 3, i + 1, i + 1, i + 3, i + 4], at)
      at += 6
    }
  }
  const strand = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const before = (i % 36 < 3 ? i : i - 3) * 3
    const after = (i % 36 >= 33 ? i : i + 3) * 3
    for (let k = 0; k < 3; k++) strand[3 * i + k] = pos[after + k] - pos[before + k]
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('direction', new THREE.BufferAttribute(strand, 3))
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  g.normalizeNormals()
  return g
}

export function hairMaterial(map) {
  const mat = new THREE.MeshStandardMaterial({
    map,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.69,
    alphaTest: 0.31,
    alphaToCoverage: true,
  })
  mat.name = 'Hair'
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 direction; varying vec3 fiber;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n fiber=normalize(normalMatrix*direction);',
      )
    shader.fragmentShader =
      'varying vec3 fiber;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal *= faceDirection;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        // Kajiya-Kay highlights run across each bundle of hair.
        float textureTone=texture2D(map, vMapUv).r;
        vec3 tangent=normalize(fiber);
        vec3 halfAngle=normalize(vec3(-.42,.51,.86)+normalize(vViewPosition));
        float along=dot(tangent,halfAngle);
        float spec=pow(max(0.0,1.0-along*along),18.0);
        float facing=pow(max(0.,dot(halfAngle,normal)),4.0);
        float gloss=textureTone * (.13+.87*vColor.r);
        vec3 sheen=vec3(.085,.073,.060)*spec*facing;
        outgoingLight=totalDiffuse*1.24+totalSpecular*(.025+gloss*.75)+gloss*sheen;
        #include <opaque_fragment>`,
        )
  }
  return mat
}
