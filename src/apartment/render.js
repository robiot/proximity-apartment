import * as T from 'three'
import fragmentShader from './surface.glsl?raw'
import { scene, vec, bake, items } from './model.js'
import { rooms, salon, bounds, canStand } from './layout.js'
import { buildRooms } from './apartment.js'
import { showRooms } from './visibility.js'

export const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance', antialias: true })
renderer.info.autoReset = false
export const camera = new T.PerspectiveCamera(65, 1, 0.035, 140)
const compact = matchMedia('(pointer: coarse)').matches
const hdr = renderer.extensions.has('EXT_color_buffer_float')
function buffer(samples) {
  return new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    depthTexture: new T.DepthTexture(1, 1),
    samples,
  })
}
// Keep both allocations across starts and stops. Navigation never resizes
// the expensive still target, and avatar-only frames reuse the world depth.
const still = buffer(compact ? 0 : 4)
const moving = buffer(0)
const cube = new T.WebGLCubeRenderTarget(compact ? 128 : 192, {
  type: hdr ? T.HalfFloatType : T.UnsignedByteType,
  generateMipmaps: true,
  minFilter: T.LinearMipmapLinearFilter,
})
export const environment = cube.texture
const probe = new T.CubeCamera(0.06, 120, cube)
const uniform = (value) => ({ value })
const shared = {
  daytime: uniform(0),
  night: uniform(0),
  quick: uniform(0),
  probe: uniform(probe.position),
  reflection: uniform(null),
  capture: uniform(0),
}
const origin = vec(bounds.left - 0.4, -0.4, bounds.top - 0.4)
const W = Math.ceil((bounds.right + 0.4 - origin.x) * 20),
  H = 92,
  D = Math.ceil((bounds.bottom + 0.4 - origin.z) * 20)
shared.gridOrigin = uniform(origin)
shared.gridSize = uniform(vec(W, H, D).multiplyScalar(0.05))
const voxels = new Uint8Array(W * H * D)
const volume = new T.Data3DTexture(voxels, W, H, D)
volume.format = T.RedFormat
volume.generateMipmaps = true
volume.minFilter = T.LinearMipmapLinearFilter
volume.magFilter = T.LinearFilter
shared.volume = uniform(volume)
// The 5 cm lighting grid loses the thin feet of a piano bench or a chair.
// A separate floor texture keeps these contact shadows attached to each piece.
const footprint = document.createElement('canvas')
footprint.width = W * 4
footprint.height = D * 4
const ink = footprint.getContext('2d')
const contact = new T.CanvasTexture(footprint)
contact.flipY = false
shared.contact = uniform(contact)
function groundShadows() {
  ink.setTransform(80, 0, 0, 80, -origin.x * 80, -origin.z * 80)
  ink.fillStyle = '#fff'
  ink.fillRect(origin.x, origin.z, W / 20, D / 20)
  for (const g of items) {
    ink.save()
    ink.translate(g.position.x, g.position.z)
    ink.rotate(-g.rotation.y)
    for (const { min, max } of g.children[0].userData.bounds) {
      if (min.y > 0.15) continue
      const w = max.x - min.x,
        d = max.z - min.z
      ink.save()
      ink.translate((min.x + max.x) / 2, (min.z + max.z) / 2)
      ink.scale(w * 0.88 + 0.12, d * 0.88 + 0.12)
      const grad = ink.createRadialGradient(0, 0, 0, 0, 0, 1)
      grad.addColorStop(0, 'rgba(0,0,0,.86)')
      grad.addColorStop(0.43, 'rgba(0,0,0,.35)')
      grad.addColorStop(1, 'transparent')
      ink.fillStyle = grad
      ink.fillRect(-1, -1, 2, 2)
      ink.restore()
    }
    ink.restore()
  }
  contact.needsUpdate = true
}
export function cameraBlocked(x, y, z) {
  if (y < 0.12 || y > 3.54 || !canStand(x, z, 0.16)) return true
  const ix = Math.floor((x - origin.x) * 20)
  const iy = Math.floor((y - origin.y) * 20)
  const iz = Math.floor((z - origin.z) * 20)
  for (let dz = -1; dz <= 1; dz++) {
    const i = ((iz + dz) * H + iy) * W + ix
    if (voxels[i - 1] || voxels[i] || voxels[i + 1]) return true
  }
  return false
}

function rasterize(g, dest) {
  const box = new T.Box3()
  g.updateWorldMatrix(true, false)
  for (const bounds of g.children[0].userData.bounds) {
    box.copy(bounds).applyMatrix4(g.matrixWorld)
    const { min: a, max: b } = box
    const x0 = Math.max(0, Math.round((a.x - origin.x) * 20)),
      x1 = Math.min(W, Math.round((b.x - origin.x) * 20))
    const y0 = Math.max(0, Math.round((a.y - origin.y) * 20)),
      y1 = Math.min(H, Math.round((b.y - origin.y) * 20))
    const z0 = Math.max(0, Math.round((a.z - origin.z) * 20)),
      z1 = Math.min(D, Math.round((b.z - origin.z) * 20))
    for (let z = z0; z < z1; z++)
      for (let y = y0; y < y1; y++) {
        const idx = (z * H + y) * W
        dest.fill(255, idx + x0, idx + x1)
      }
  }
}
function updateLights() {
  for (const r of rooms) {
    const u = r.uniforms
    r.lights.slice(0, 16).forEach((l, i) => {
      const p = l.g.localToWorld(l.position.clone())
      u.lights.value[i].set(...p, l.kind)
      u.hue.value[i].set(l.color.r, l.color.g, l.color.b)
    })
  }
}
const loader = new T.TextureLoader()
async function texture(key) {
  const tex = await loader.loadAsync('/maps/' + key + '.webp')
  // Budget a maximum of 2K for the panorama and 1K for other surfaces
  // on touch devices. Keep the source WebPs intact for desktop displays.
  const limit = key === 'day' || key === 'evening' ? 2048 : 1024
  const ratio = limit / Math.max(tex.image.width, tex.image.height)
  if (compact && ratio < 1) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(tex.image.width * ratio)
    canvas.height = Math.round(tex.image.height * ratio)
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(tex.image, 0, 0, canvas.width, canvas.height)
    tex.image = canvas
  }
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = compact ? 2 : 4
  return tex
}
export async function prepare() {
  const maps = [
    'wood',
    'oak',
    'marble',
    'silk',
    'mist',
    'pines',
    'autumn',
    'linen',
    'evening',
    'studio',
    'notebook',
    'aurora',
    // Manet, Chez Tortoni. Gardner Museum scan, public domain.
    // https://commons.wikimedia.org/wiki/File:Édouard_Manet,_Chez_Tortoni.jpg
    'tortoni',
    // White Marble, CC0. https://polyhaven.com/a/white_marble
    'veins',
  ]
  const loading = Promise.all(
    maps.map(async (key) => {
      const name = key === 'marble' ? 'calacatta' : key
      shared[key] = uniform(await texture(name))
    }),
  )
  // Build each room alongside the network requests. Yield between batches
  // to let the lobby paint and accept name input on slower devices.
  await Promise.all([loading, buildGeometry()])
  shared.day = uniform(shared.evening.value)
  const backdrop = new T.Mesh(
    new T.SphereGeometry(76, 80, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: shared,
      vertexShader: `varying vec3 pos;
   void main(){vec4 world=modelMatrix*vec4(position,1.);pos=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader: `varying vec3 pos;
   uniform sampler2D day,evening;
   uniform float daytime,night;
   void main(){
    vec3 d=normalize(pos-vec3(3.,1.4,4.));
    float a=atan(d.x,-d.z);
    float y=asin(d.y);
    // Join the two ends of the mirrored panorama behind the apartment.
    float u=.69+a*mix(.425,1./3.14159265,smoothstep(1.,2.9,abs(a)));
    u=1.-abs(mod(u,2.)-1.);
    vec3 daylight=texture2D(day,vec2(u,clamp(.626+y*.94,.03,.985))).rgb*2.45;
    vec3 dusk=texture2D(evening,vec2(u,clamp(.603+y*1.08,.012,.99))).rgb;
    // The panorama stops at the waterfront. Below it, sample open water
    // in Cartesian coordinates so the shoreline doesn't streak to a point.
    if(y<-.43){
      vec2 water=vec2(.727,.143)+d.xz*.126;
      daylight=mix(daylight,texture2D(day,water).rgb*2.45,1.-smoothstep(-.634,-.545,y));
      dusk=mix(dusk,texture2D(evening,water).rgb,1.-smoothstep(-.547,-.43,y));
    }
    // Blend the top edge of the panorama into clear sky above the balcony.
    float sky = smoothstep(.27,.55,y);
    daylight=mix(daylight, vec3(.32,.65,1.18),sky);
    dusk=mix(dusk,vec3(.01,.021,.095),sky);
    float city=1.-smoothstep(-.032,.028,y);
    vec3 dark=dusk*vec3(.085,.154,.418)+city*max(vec3(0.),dusk-.41)*1.99;
    dark=mix(dark,vec3(.013,.035,.104)*(.23+max(0.,.78-y*3.)),smoothstep(-.012,.01,y));
    gl_FragColor=vec4(mix(mix(dusk*1.44,dark,night),daylight,daytime),1.);
   }`,
    }),
  )
  scene.add(backdrop)
  for (const r of rooms) {
    const materials = []
    r.uniforms = {
      ...shared,
      room: uniform(new T.Vector4(r.x1, r.z1, r.x2, r.z2)),
      lights: uniform(Array.from({ length: 16 }, () => new T.Vector4(0, 0, 0, -1))),
      hue: uniform(Array.from({ length: 16 }, () => vec())),
    }
    for (const g of r.root.children) {
      if (!g.children.length) continue
      const glass = !!g.userData.glass
      materials[+glass] ??= new T.ShaderMaterial({
        defines: glass ? { GLASS: 1 } : {},
        transparent: glass,
        depthWrite: !glass,
        forceSinglePass: glass,
        uniforms: r.uniforms,
        side: T.DoubleSide,
        fragmentShader,
        vertexShader: `
    #include <colorspace_pars_fragment>
    varying vec3 P,N,base; varying vec4 properties;
    varying vec2 vUv; attribute vec3 tint; attribute vec4 params;
    void main(){
     vec4 world=modelMatrix*vec4(position,1.);
     P=world.xyz;
     N=mat3(modelMatrix)*normal;
     properties=vec4(params.xy/255.,params.z,params.w/64.);
     base=sRGBTransferEOTF(vec4(tint,1.)).rgb; vUv=uv;
     gl_Position=projectionMatrix*viewMatrix*world;
    }`,
      })
      g.children[0].material = materials[+glass]
    }
  }
  updateLights()
}

async function buildGeometry() {
  let last = performance.now()
  for (const r of buildRooms()) {
    for (const g of r.root.children) {
      bake(g)
      if (g.children.length && !g.userData.glass) rasterize(g, voxels)
    }
    if (performance.now() - last > 10) {
      if (window.scheduler?.yield) await window.scheduler.yield()
      else await new Promise((resolve) => setTimeout(resolve, 0))
      last = performance.now()
    }
  }
  groundShadows()
  volume.needsUpdate = true
  for (const r of rooms)
    for (const g of r.root.children) if (g.children.length) delete g.children[0].userData.bounds
}

let time = 1
let daylight
export async function setTime(index) {
  time = index
  if (index === 0) {
    daylight ??= texture('day').catch((error) => {
      daylight = null
      throw error
    })
    shared.day.value = await daylight
  }
  if (index !== time) return false
  shared.daytime.value = Number(time === 0)
  shared.night.value = Number(time === 2)
  return true
}

export function capture(r) {
  shared.quick.value = 1
  shared.reflection.value = null
  shared.capture.value = 1
  probe.position.set(r.x, 1.58, r.z)
  if (r === salon) probe.position.set(-0.52, 1.41, -0.55)
  showRooms(r, probe)
  probe.update(renderer, scene)
  shared.reflection.value = cube.texture
  shared.capture.value = 0
}
// Copy the cached depth along with the graded picture so players are hidden
// by the actual furniture and door frames even when the camera stands still.
const screen = new T.Scene()
const grade = new T.ShaderMaterial({
  uniforms: { picture: uniform(null), depth: uniform(null), lobby: uniform(0) },
  depthFunc: T.AlwaysDepth,
  vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `
  varying vec2 st;
  uniform sampler2D picture,depth;
  uniform float lobby;
  vec3 film(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
  }
  void main(){
    vec3 c=textureLod(picture,st,lobby>1.5?4.0:lobby*1.05).rgb;
    vec3 halo=vec3(0.);
    for(float i=2.;i<8.;i+=1.){
      vec3 f=textureLod(picture,st,i).rgb;
      halo+=f*smoothstep(.38,2.5,max(f.r,max(f.g,f.b)));
    }
    float fade=smoothstep(.18,.77,length(st-.5));
    c=film((c+halo*.052)*(.94-.33*fade));
    c=pow(c,vec3(.4545));
    if(lobby>1.5)c=mix(c,vec3(.14,.11,.095),.42);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor=vec4(c+(grain-.5)*.015,1.);
    gl_FragDepth=lobby>.5?1.:texture2D(depth,st).r;
  }`,
})
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), grade)
quad.frustumCulled = false
screen.add(quad)
let pixels = compact ? 520000 : 1020000,
  last,
  count = 0,
  duration = 0

function resizeMoving() {
  const { width, height } = renderer.domElement
  const ratio = Math.min(1, Math.sqrt(pixels / (width * height)))
  moving.setSize(Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio)))
}

const canvasSize = new T.Vector2()
export function resize(w, h) {
  const dpi = Math.min(devicePixelRatio, 1.75, Math.sqrt((compact ? 1450000 : 2850000) / (w * h)))
  renderer.getSize(canvasSize)
  if (renderer.getPixelRatio() !== dpi) renderer.setPixelRatio(dpi)
  if (canvasSize.x !== w || canvasSize.y !== h) renderer.setSize(w, h, false)
  still.setSize(renderer.domElement.width, renderer.domElement.height)
  resizeMoving()
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}

function adapt(now) {
  if (last && now - last < 500) {
    // Exclude long pauses. Respond sooner to sustained slow frames while
    // keeping the recovery window long enough to avoid rapid reallocations.
    duration += Math.min(100, now - last)
    count++
    if (count === 36 || (count >= 8 && duration > 600)) {
      const ms = duration / count
      const next =
        ms > 20.8
          ? Math.max(320000, pixels * 0.74)
          : ms < 17.5
            ? Math.min(compact ? 740000 : 1320000, pixels * 1.12)
            : pixels
      if (next !== pixels) {
        pixels = next
        resizeMoving()
      }
      count = duration = 0
    }
  }
  last = now
}

let cached
export function draw(now, actors, actorCamera, redraw, motion, lobby) {
  renderer.info.reset()
  if (motion && redraw) adapt(now)
  else last = 0
  if (redraw || !cached) {
    shared.quick.value = Number(motion)
    cached = motion ? moving : still
    renderer.setRenderTarget(cached)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    grade.uniforms.picture.value = cached.texture
    grade.uniforms.depth.value = cached.depthTexture
  }
  grade.uniforms.lobby.value = lobby
  renderer.render(screen, camera)
  renderer.autoClear = false
  renderer.render(actors, actorCamera)
  renderer.autoClear = true
  return cached
}
