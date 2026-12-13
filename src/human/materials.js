import * as THREE from 'three'
import { palettes } from './settings.js'
import { asset } from './data.js'

const textureFiles = [
  'skin',
  'locks',
  'groom',
  'pores',
  'lashes',
  'brows',
  'eye',
  'outfit',
  'folds',
  'sneakers',
]

export async function loadMaps() {
  const loader = new THREE.TextureLoader()
  const maps = {}
  const compact = matchMedia('(pointer: coarse)').matches
  await Promise.all(
    textureFiles.map(async (key) => {
      const t = await loader.loadAsync(asset(key + '.webp'))
      const limit = key === 'eye' ? 384 : compact ? 1024 : 2048
      if (t.image.width > limit) {
        const canvas = document.createElement('canvas')
        canvas.width = limit
        canvas.height = Math.round((t.image.height * limit) / t.image.width)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(t.image, 0, 0, canvas.width, canvas.height)
        t.image = canvas
      }
      t.name = key
      if (key !== 'pores' && key !== 'folds' && key !== 'groom') t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      maps[key] = t
    }),
  )
  maps.pores.wrapS = maps.pores.wrapT = THREE.RepeatWrapping
  maps.pores.repeat.set(12, 12)
  maps.irises = []
  return maps
}

// Color only the iris. Keep the pupil, veins and outer limbal ring from the texture.
function irisMap(source, index) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = source.width
  const ctx = canvas.getContext('2d')
  ctx.drawImage(source, 0, 0)
  const img = ctx.getImageData(0, 0, source.width, source.height)
  const original = new Uint8ClampedArray(img.data)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const col = new THREE.Color(palettes.eyeTone[index][1]).convertLinearToSRGB().toArray()
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const u = x / source.width,
        v = y / source.height
      const r = Math.min(Math.hypot(u - 0.294, v - 0.702), Math.hypot(u - 0.706, v - 0.296)) / 0.115
      if (r > 1.09) continue
      const i = (y * source.width + x) * 4
      const blend = 1 - THREE.MathUtils.smoothstep(r, 0.955, 1.09)
      const amount = (original[i] * 0.33 + original[i + 1] * 0.4 + original[i + 2] * 0.27) * 1.32
      const rim = 1 - 0.7 * THREE.MathUtils.smoothstep(r, 0.73, 1)
      const pupil = THREE.MathUtils.smoothstep(r, 0.295, 0.35)
      for (let c = 0; c < 3; c++) {
        img.data[i + c] = (1 - blend) * original[i + c] + blend * (amount * col[c] * pupil * rim + 4)
      }
    }
  }
  ctx.putImageData(img, 0, 0)
  texture.needsUpdate = true
  return texture
}

// The color channels scatter at slightly different distances in skin. Wrap the
// diffuse light around the terminator while keeping the specular lobe sharp.
function skinLighting(material, mask, speech) {
  const parameters = {
    speech,
    groom: { value: mask },
    beard: { value: 0 },
    baseHair: { value: new THREE.Color() },
    coverage: { value: 0 },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, parameters)
    shader.vertexShader =
      `
      attribute vec4 jaw;
      uniform float speech;
      varying vec3 lip;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.yz -= vec2(.021, .004) * jaw.x * speech;
      lip = vec3(1. - jaw.z, (jaw.y - .5) * .04 + (.5 - jaw.x) * .021 * speech, jaw.w);
    `,
      )
    const lighting = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      `vec3 scatter = vec3(.38, .185, .11);
       vec3 wrapped = clamp((dot(geometryNormal,directLight.direction) + scatter)/(1.0 + scatter), 0.0, 1.0);
       reflectedLight.directDiffuse += wrapped * directLight.color * BRDF_Lambert(material.diffuseColor);`,
    )
    shader.fragmentShader =
      `
      uniform sampler2D groom;
      uniform float beard;
      uniform float coverage;
      uniform vec3 baseHair;
      uniform float speech;
      varying vec3 lip;
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 masks=texture2D(groom, vMapUv).rgb;
        float facial=clamp(masks.g * beard,0.0,.95);
        float scalp=coverage<.1?0.0:mix(masks.r, masks.b, coverage-1.0);
        diffuseColor.rgb=mix(diffuseColor.rgb,baseHair*.35,facial);
        diffuseColor.rgb=mix(diffuseColor.rgb,baseHair*.46,scalp);
      `,
        )
        .replace('#include <lights_physical_pars_fragment>', lighting)
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight -= (1.0 - vColor.rgb * (1.0-.63*scalp)) * totalSpecular * .92;
        if (speech > .01 && (lip.x < 1. || lip.z > 0.)) {
          float v = lip.y / (.0007 + .0105 * speech);
          float opening = max(lip.z, 1. - smoothstep(.72, .96, length(vec2(lip.x, v))));
          vec3 mouth = mix(vec3(.028,.004,.006), vec3(.086,.015,.021), smoothstep(.14,.85,-v));
          outgoingLight = mix(outgoingLight, mouth, opening * smoothstep(.01,.18,speech));
        }
        #include <opaque_fragment>`,
        )
  }
  return (m) => {
    parameters.beard.value = m.stubble / 100
    parameters.baseHair.value.set(palettes.hairTone[m.hairTone][1])
    parameters.coverage.value = m.hairStyle === 3 ? 0 : m.hairStyle === 2 ? 1 : 1.69
  }
}

function eyeLighting(material) {
  // Two narrow softbox reflections move across the cornea as the head turns.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 reflected = reflect(-normalize(vViewPosition), normal);
      float high = length((reflected.xy - vec2(-.22,.20)) * vec2(.8,1.15));
      float edge = length((reflected.xy - vec2(.43,.145)) * vec2(1.3,.75));
      outgoingLight += (vec3(1.35,1.22,1.1) * (1.0-smoothstep(.063,.127,high)) +
        vec3(.36,.42,.45) * (1.0-smoothstep(.026,.084,edge))) * smoothstep(0.0,.5, reflected.z);
      #include <opaque_fragment>`,
    )
  }
}

export function makeMaterials(maps) {
  const standard = (options) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, ...options })
  const all = {
    skin: standard({
      map: maps.skin,
      normalMap: maps.pores,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.57,
    }),
    eyes: standard({ map: maps.eye, roughness: 0.44 }),
    brows: standard({
      map: maps.brows,
      side: THREE.DoubleSide,
      roughness: 0.91,
      alphaTest: 0.03,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
    }),
    lashes: standard({
      map: maps.lashes,
      opacity: 0.48,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
    }),
    shirt: standard({
      map: maps.outfit,
      normalMap: maps.folds,
      side: THREE.DoubleSide,
      roughness: 0.95,
    }),
    pants: standard({
      map: maps.outfit,
      normalMap: maps.folds,
      side: THREE.DoubleSide,
      roughness: 0.92,
    }),
    shoes: standard({ map: maps.sneakers, side: THREE.DoubleSide }),
  }
  for (const [name, m] of Object.entries(all)) m.name = name
  const speech = { value: 0 }
  const setGroom = skinLighting(all.skin, maps.groom, speech)
  eyeLighting(all.eyes)
  return {
    all,
    speech,
    maps,
    apply(model) {
      const skin = new THREE.Color(palettes.skinTone[model.skinTone][1])
      const neutral = new THREE.Color(palettes.skinTone[2][1])
      all.skin.color.setRGB(skin.r / neutral.r, skin.g / neutral.g, skin.b / neutral.b)
      all.brows.color.set(palettes.hairTone[model.hairTone][1]).multiplyScalar(0.85)
      all.shirt.color.set(palettes.shirtTone[model.shirtTone][1])
      all.pants.color.set(palettes.pantsTone[model.pantsTone][1])
      all.eyes.map = maps.irises[model.eyeTone] ??= irisMap(maps.eye.image, model.eyeTone)
      setGroom(model)
    },
    dispose() {
      Object.values(all).forEach((m) => m.dispose())
    },
  }
}
