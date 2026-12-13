import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// An articulated, one-draw character. Vertices are authored relative to their
// joint so every player can share the entire geometry, including clothes.
export const bones = [
  'hips',
  'chest',
  'head',
  ...['left', 'right'].flatMap((side) =>
    ['Shoulder', 'Elbow', 'Hand', 'Thigh', 'Knee', 'Foot'].map((part) => side + part),
  ),
]
export const legLength = 0.347

const fabric = 1,
  rib = 2,
  visor = 3,
  brass = 4,
  enamel = 5
// Colour, material, dyed by the player
const shell = [0xffefd6, enamel]
const sole = [0xf5e8cd]
const glove = [0xe0cfb1, enamel]
const charcoal = [0x34343c, fabric]
const trouser = [0x3e424a, fabric]
const trim = [0x242127, enamel]
const metal = [0xd19957, brass]
const dyed = [0xffffff, fabric, 1]
const cuff = [0xe4dedc, rib, 1]
const cord = [0xffe6bb, fabric]
const accent = [0xfdf0e6, enamel, 1]
const tau = Math.PI * 2
const curve = (n, exponent) => Math.sign(n) * Math.pow(Math.abs(n), exponent)

export function buildAvatar() {
  const positions = [],
    normals = [],
    colors = [],
    surfaces = [],
    indices = []
  const point = new T.Vector3(),
    c = new T.Color()
  let joint
  function add(geometry, [color, kind = 0, dyed = 0], shade = 1) {
    const { position, normal } = geometry.attributes
    const offset = positions.length / 3
    c.set(color)
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i)
      positions.push(point.x, point.y, point.z)
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      const ao = typeof shade === 'function' ? shade(point) : shade
      colors.push(c.r * ao, c.g * ao, c.b * ao)
      surfaces.push(bones.indexOf(joint), kind, dyed)
    }
    if (geometry.index) for (const i of geometry.index.array) indices.push(i + offset)
    else for (let i = 0; i < position.count; i++) indices.push(i + offset)
  }
  function pill(m, x, y, z, w, h, d, shade = 1, n = 16) {
    add(new T.SphereGeometry(1, n, Math.max(6, n / 2)).scale(w, h, d).translate(x, y, z), m, shade)
  }
  function block(m, x, y, z, w, h, d, r, shade = 1, tilt = 0) {
    add(new RoundedBoxGeometry(w, h, d, 1, r).rotateX(tilt).translate(x, y, z), m, shade)
  }
  function tube(m, pts, r, shade = 1) {
    const path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(path, Math.max(2, pts.length * 2), r, 6, false), m, shade)
  }
  function disc(m, x, y, z, r, h, shade = 1) {
    add(new T.CylinderGeometry(r, r, h, 24).rotateZ(Math.PI / 2).translate(x, y, z), m, shade)
  }
  // Cross sections from bottom to top: height, radii, forward and lateral offsets, ambient shade.
  function loft(m, rows, exponent = 0.92, n = 18) {
    const p = [],
      faces = [],
      occlusion = []
    for (const [i, [y, w, d, z = 0, x = 0, ao = 1]] of rows.entries()) {
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n
        p.push(x + w * curve(Math.sin(a), exponent), y, z + d * curve(Math.cos(a), exponent))
        occlusion.push(ao)
        if (i) {
          const k = i * n + j,
            b = i * n + ((j + 1) % n)
          faces.push(k - n, b - n, k, b - n, b, k)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    let k = 0
    add(geo, m, () => occlusion[k++])
  }

  joint = 'hips'
  pill(charcoal, 0, 0.009, 0, 0.217, 0.104, 0.137, 0.61)
  joint = 'chest'
  loft(
    [0x38282a],
    [
      [0.443, 0.108, 0.109],
      [0.617, 0.1, 0.094],
    ],
  )
  loft(
    dyed,
    [
      [-0.017, 0.17, 0.101, 0, 0, 0.44],
      [0.018, 0.209, 0.137, 0, 0, 0.72],
      [0.07, 0.22, 0.143],
      [0.097, 0.234, 0.153, 0.005],
      [0.134, 0.228, 0.149, 0.004],
      [0.21, 0.217, 0.143, 0.006],
      [0.331, 0.226, 0.149, 0.003],
      [0.415, 0.244, 0.139, 0, 0, 0.68],
      [0.461, 0.222, 0.127, 0, 0, 0.37],
      [0.493, 0.151, 0.112, 0, 0, 0.38],
      [0.497, 0, 0],
    ],
    0.83,
    26,
  )
  loft(
    cuff,
    [
      [0.007, 0.202, 0.131, 0, 0, 0.45],
      [0.013, 0.215, 0.14],
      [0.065, 0.22, 0.143],
      [0.073, 0.215, 0.142, 0, 0, 0.6],
    ],
    0.82,
    26,
  )
  // The hood sits above the shoulders and bunches at the back.
  loft(
    dyed,
    [
      [0.266, 0.021, 0.015, -0.152, 0, 0.4],
      [0.286, 0.091, 0.041, -0.156, 0, 0.66],
      [0.326, 0.158, 0.064, -0.159],
      [0.408, 0.224, 0.092, -0.151],
      [0.47, 0.25, 0.114, -0.108],
      [0.502, 0.253, 0.138, -0.081, 0, 0.48],
      [0.531, 0.238, 0.171, -0.035, 0, 0.91],
      [0.571, 0.199, 0.151, -0.035, 0, 0.77],
      [0.576, 0.125, 0.1, -0.034, 0, 0.35],
    ],
    0.99,
    26,
  )
  tube(
    cuff,
    [
      [0, 0.429, 0.14],
      [-0.127, 0.477, 0.112],
      [-0.219, 0.527, -0.003],
      [-0.171, 0.547, -0.136],
      [0, 0.553, -0.184],
      [0.171, 0.547, -0.136],
      [0.219, 0.527, -0.003],
      [0.127, 0.477, 0.112],
      [0, 0.429, 0.14],
    ],
    0.039,
  )
  pill(cuff, 0, 0.429, 0.14, 0.036, 0.036, 0.036)
  // Curved pouch and its two folded edges.
  loft(
    dyed,
    [
      [0.086, 0.127, 0.008, 0.146, 0, 0.52],
      [0.097, 0.147, 0.022, 0.143],
      [0.144, 0.148, 0.023, 0.138],
      [0.18, 0.118, 0.02, 0.137],
      [0.234, 0.081, 0.015, 0.143],
      [0.238, 0.07, 0.009, 0.143, 0, 0.76],
    ],
    0.72,
    18,
  )
  for (const s of [-1, 1]) {
    tube(
      cuff,
      [
        [0.145 * s, 0.143, 0.148],
        [0.11 * s, 0.183, 0.153],
        [0.08 * s, 0.23, 0.156],
      ],
      0.006,
      0.8,
    )
    pill(metal, 0.038 * s, 0.431, 0.17, 0.012, 0.012, 0.006, 0.76, 10)
    tube(
      cord,
      [
        [0.038 * s, 0.431, 0.175],
        [0.047 * s, 0.397, 0.168],
        [0.043 * s, 0.329, 0.163],
        [0.053 * s, 0.291 + s * 0.022, 0.17],
      ],
      0.005,
    )
    block(metal, 0.053 * s, 0.286 + s * 0.022, 0.17, 0.013, 0.028, 0.013, 0.005)
  }
  // A miniature embroidered Astra House arch.
  const arch = []
  const front = (x) => 0.172 - 0.3 * x
  for (let i = 0; i <= 12; i++) {
    const x = 0.131 + 0.026 * Math.cos((i * Math.PI) / 12)
    arch.push([x, 0.365 + 0.029 * Math.sin((i * Math.PI) / 12), front(x)])
  }
  tube(cord, arch, 0.0036)
  for (const x of [0.105, 0.131, 0.157])
    tube(
      cord,
      [
        [x, 0.334, front(x)],
        [x, 0.365, front(x)],
      ],
      0.0031,
    )
  for (const y of [0.334, 0.365])
    tube(
      cord,
      [
        [0.102, y, front(0.102)],
        [0.16, y, front(0.16)],
      ],
      0.0031,
    )
  joint = 'head'
  // Matte porcelain shell, brass ear buttons, and a curved glass display.
  loft(
    shell,
    [
      [-0.221, 0, 0],
      [-0.219, 0.132, 0.105, -0.004, 0, 0.54],
      [-0.197, 0.205, 0.163, -0.005, 0, 0.73],
      [-0.152, 0.242, 0.193],
      [-0.099, 0.266, 0.21],
      [-0.026, 0.274, 0.22],
      [0.041, 0.273, 0.221],
      [0.103, 0.26, 0.209],
      [0.159, 0.228, 0.19],
      [0.195, 0.181, 0.158],
      [0.216, 0.115, 0.106],
      [0.226, 0, 0],
    ],
    0.81,
    40,
  )
  for (const s of [-1, 1]) {
    disc(trim, 0.27 * s, -0.017, -0.024, 0.087, 0.042)
    disc(metal, 0.293 * s, -0.017, -0.024, 0.078, 0.019)
    disc(shell, 0.306 * s, -0.017, -0.024, 0.065, 0.017)
    disc(accent, 0.316 * s, -0.017, -0.024, 0.042, 0.008)
    disc(metal, 0.322 * s, -0.017, -0.024, 0.018, 0.007)
    for (let j = 0; j < 3; j++) {
      const x = s * (0.118 + j * 0.023)
      block(trim, x, -0.043, -0.207 + j * 0.009, 0.01, 0.049 - 0.007 * j, 0.013, 0.005)
    }
  }
  // Radial sections with a slight convex bow keep the highlights continuous.
  function lens(m, radius, depth) {
    const p = [],
      faces = [],
      n = 56
    for (const [i, r] of [0.001, 0.22, 0.45, 0.67, 0.83, 0.95, 0.985, 1, 1.005].entries()) {
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n
        const x = radius * r * 0.251 * curve(Math.cos(a), 0.76)
        const y = radius * r * 0.157 * curve(Math.sin(a), 0.76)
        const z =
          depth - x * x * 1.89 - y * y * 2.44 - (i === 8 ? 0.042 : i === 7 ? 0.009 : i === 6 ? 0.002 : 0)
        p.push(x, y - 0.011, z)
        if (i) {
          const k = i * n + j,
            b = i * n + ((j + 1) % n)
          faces.push(k - n, k, b, b, b - n, k - n)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    add(geo, m)
  }
  lens([0x805235, brass], 1.045, 0.269)
  lens([0x11141c, visor], 1, 0.275)

  for (const [side, s] of [
    ['left', 1],
    ['right', -1],
  ]) {
    joint = side + 'Shoulder'
    loft(dyed, [
      [-0.29, 0.058, 0.059, 0, 0, 0.5],
      [-0.26, 0.089, 0.092, 0, 0, 0.58],
      [-0.245, 0.099, 0.102, 0, 0, 0.98],
      [-0.225, 0.103, 0.104, 0.002],
      [-0.192, 0.096, 0.094, 0, 0, 0.87],
      [-0.154, 0.099, 0.103],
      [-0.061, 0.104, 0.108],
      [-0.008, 0.101, 0.105],
      [0.041, 0.086, 0.088, 0, 0, 0.84],
      [0.072, 0.057, 0.064, 0, 0, 0.7],
      [0.084, 0, 0],
    ])
    joint = side + 'Elbow'
    loft(dyed, [
      [-0.246, 0.064, 0.069, 0, 0, 0.67],
      [-0.214, 0.088, 0.085],
      [-0.17, 0.091, 0.094, 0.003],
      [-0.134, 0.096, 0.093],
      [-0.112, 0.09, 0.092, 0, 0, 0.85],
      [-0.088, 0.098, 0.098],
      [-0.044, 0.096, 0.1],
      [-0.022, 0.095, 0.099, 0, 0, 0.78],
      [0.001, 0.09, 0.09, 0, 0, 0.56],
      [0.053, 0.064, 0.062, 0, 0, 0.46],
      [0.073, 0, 0],
    ])
    loft(cuff, [
      [-0.279, 0.061, 0.063, 0, 0, 0.55],
      [-0.272, 0.071, 0.071],
      [-0.227, 0.078, 0.078],
      [-0.217, 0.069, 0.067, 0, 0, 0.72],
    ])
    joint = side + 'Hand'
    pill(trim, 0, -0.018, 0.004, 0.058, 0.062, 0.056)
    loft(
      glove,
      [
        [-0.132, 0, 0],
        [-0.121, 0.046, 0.056],
        [-0.094, 0.06, 0.071],
        [-0.057, 0.064, 0.073],
        [-0.02, 0.06, 0.062, 0, 0, 0.68],
        [-0.008, 0.041, 0.045],
      ],
      0.84,
    )
    for (let i = 0; i < 4; i++) {
      const z = 0.054 - i * 0.034
      pill(shell, -0.012 * s, -0.093, z, 0.05 - 0.002 * i, 0.046 - 0.002 * i, 0.021, 1, 10)
    }
    pill(shell, -0.046 * s, -0.052, 0.059, 0.036, 0.051, 0.034, 0.86, 12)

    joint = side + 'Thigh'
    loft(
      trouser,
      [
        [-0.401, 0, 0],
        [-0.384, 0.073, 0.071, 0, 0, 0.62],
        [-0.339, 0.091, 0.091, 0, 0, 0.68],
        [-0.31, 0.097, 0.106],
        [-0.29, 0.096, 0.106],
        [-0.178, 0.105, 0.111],
        [-0.057, 0.116, 0.127, 0, 0, 0.53],
        [0.063, 0.1, 0.112, 0, 0, 0.23],
        [0.093, 0, 0],
      ],
      0.85,
    )
    block(charcoal, s * 0.099, -0.166, -0.005, 0.025, 0.131, 0.142, 0.011, 0.9)
    block(trouser, s * 0.112, -0.122, -0.005, 0.021, 0.043, 0.144, 0.008)
    joint = side + 'Knee'
    loft(
      trouser,
      [
        [-0.336, 0.067, 0.074, 0, 0, 0.6],
        [-0.284, 0.079, 0.082],
        [-0.247, 0.088, 0.09],
        [-0.217, 0.082, 0.085, 0, 0, 0.83],
        [-0.199, 0.086, 0.086],
        [-0.093, 0.092, 0.096],
        [-0.048, 0.087, 0.089, 0.003, 0, 0.8],
        [-0.017, 0.096, 0.098],
        [0.021, 0.084, 0.082, 0, 0, 0.68],
        [0.067, 0.057, 0.063],
        [0.078, 0, 0],
      ],
      0.87,
    )
    loft(charcoal, [
      [-0.315, 0.075, 0.079],
      [-0.303, 0.084, 0.085],
      [-0.27, 0.084, 0.083],
      [-0.256, 0.074, 0.077, 0, 0, 0.6],
    ])
    joint = side + 'Foot'
    loft(
      sole,
      [
        [-0.086, 0, 0],
        [-0.085, 0.094, 0.164, 0.043, 0, 0.56],
        [-0.07, 0.102, 0.178, 0.043],
        [-0.034, 0.102, 0.178, 0.043],
        [-0.021, 0.095, 0.168, 0.043],
      ],
      0.69,
      24,
    )
    loft(
      shell,
      [
        [-0.031, 0.097, 0.17, 0.043],
        [-0.007, 0.096, 0.166, 0.043],
        [0.023, 0.091, 0.158, 0.043],
        [0.053, 0.085, 0.124, 0.015],
        [0.076, 0.081, 0.098, -0.01, 0, 0.7],
        [0.079, 0, 0],
      ],
      0.76,
      24,
    )
    block(accent, 0.092 * s, 0.005, 0.029, 0.013, 0.036, 0.139, 0.006)
    block(accent, 0, 0.02, -0.116, 0.092, 0.053, 0.025, 0.01)
    for (let i = 0; i < 3; i++)
      block([0xc6ad89], 0, 0.048 + 0.012 * i, 0.137 - 0.021 * i, 0.096, 0.011, 0.014, 0.005, 1, 0.45)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('albedo', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('surface', new T.Float32BufferAttribute(surfaces, 3))
  geo.setIndex(indices)
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.12)
  return geo
}
