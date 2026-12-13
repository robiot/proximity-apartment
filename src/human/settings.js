// Model values are ordinary slider units. Only the geometry layer needs signed weights.
export const defaults = {
  faceFat: 34,
  jawWidth: 64,
  jawShape: 61,
  cheekbones: 43,
  chinLength: 41,
  chinDepth: 48,
  earSize: 45,
  eyeWidth: 61,
  eyeSpacing: 63,
  eyeTilt: 59,
  eyeHeight: 43,
  browHeight: 38,
  browAngle: 54,
  noseWidth: 46,
  noseLength: 48,
  noseDepth: 45,
  noseTip: 54,
  mouthWidth: 57,
  lipSize: 53,
  smile: 66,
  neckWidth: 50,
  shoulders: 57,
  muscle: 60,
  waist: 45,
  chest: 54,
  height: 178,
  skinTone: 2,
  hairTone: 1,
  eyeTone: 4,
  hairStyle: 0,
  stubble: 22,
  shirtTone: 0,
  pantsTone: 1,
}

export const palettes = {
  skinTone: [
    ['Porcelain', '#fbd9c3'],
    ['Fair', '#f4cab0'],
    ['Warm', '#e3ad89'],
    ['Sand', '#cd966e'],
    ['Honey', '#b77c54'],
    ['Umber', '#965f40'],
    ['Chestnut', '#794831'],
    ['Espresso', '#553329'],
  ],
  hairTone: [
    ['Black', '#191719'],
    ['Dark brown', '#3f2a20'],
    ['Walnut', '#644632'],
    ['Auburn', '#8d4932'],
    ['Honey', '#bc8750'],
    ['Blond', '#e4bd82'],
    ['Silver', '#bdb8af'],
    ['White', '#ece7d7'],
  ],
  eyeTone: [
    ['Espresso', '#4f332a'],
    ['Brown', '#865235'],
    ['Hazel', '#a78445'],
    ['Green', '#66826b'],
    ['Teal', '#528b8c'],
    ['Blue', '#5788af'],
    ['Ice', '#81b7d9'],
    ['Gray', '#959fa4'],
  ],
  shirtTone: [
    ['Black', '#26272c'],
    ['Slate', '#515461'],
    ['Cloud', '#ede9dc'],
    ['Atlantic', '#354663'],
    ['Sage', '#63725b'],
    ['Clay', '#a95735'],
    ['Crimson', '#7b3142'],
    ['Lime', '#c1ed74'],
  ],
  pantsTone: [
    ['Charcoal', '#2a2a2d'],
    ['Indigo', '#35455b'],
    ['Blue', '#516e89'],
    ['Washed blue', '#7894ab'],
    ['Olive', '#616448'],
    ['Khaki', '#94816a'],
    ['Stone', '#a4a196'],
    ['Cream', '#ddd3ba'],
  ],
}

export const hairStyles = ['Waves', 'Side part', 'Buzz cut', 'Shaved']

export const labels = {
  faceFat: 'Face fat',
  jawWidth: 'Jaw width',
  jawShape: 'Jaw shape',
  cheekbones: 'Cheekbones',
  chinLength: 'Chin length',
  chinDepth: 'Chin projection',
  earSize: 'Ear size',
  eyeWidth: 'Eye width',
  eyeSpacing: 'Eye spacing',
  eyeTilt: 'Eye tilt',
  eyeHeight: 'Eye height',
  browHeight: 'Brow height',
  browAngle: 'Brow angle',
  noseWidth: 'Nose width',
  noseLength: 'Nose length',
  noseDepth: 'Nose projection',
  noseTip: 'Tip angle',
  mouthWidth: 'Mouth width',
  lipSize: 'Lip fullness',
  smile: 'Smile',
  height: 'Height',
  neckWidth: 'Neck width',
  shoulders: 'Shoulder width',
  muscle: 'Muscle mass',
  waist: 'Waist',
  chest: 'Chest',
  stubble: 'Stubble',
  skinTone: 'Skin tone',
  hairTone: 'Hair color',
  eyeTone: 'Eye color',
  hairStyle: 'Hairstyle',
  shirtTone: 'T-shirt',
  pantsTone: 'Jeans',
}

export function bounds(key) {
  if (key === 'height') return [150, 205]
  if (key === 'hairStyle') return [0, hairStyles.length - 1]
  if (key in palettes) return [0, palettes[key].length - 1]
  return [0, 100]
}

export const keys = Object.keys(defaults)

// Stable Forma field order. Appearance travels only on join or an outfit edit.
const limits = keys.map(bounds)
export function validLook(values) {
  return (
    Array.isArray(values) &&
    values.length === keys.length &&
    limits.every(([min, max], i) => Number.isInteger(values[i]) && values[i] >= min && values[i] <= max)
  )
}
export function encodeLook(model) {
  return keys.map((key) => model[key])
}
export function decodeLook(values) {
  return Object.fromEntries(keys.map((key, i) => [key, values[i]]))
}
export const shirtIndex = keys.indexOf('shirtTone')

export function readModel(value) {
  const result = { ...defaults }
  if (value && typeof value === 'object') {
    for (const key of keys) {
      const n = value[key]
      const [min, max] = bounds(key)
      if (typeof n === 'number' && Number.isFinite(n)) {
        result[key] = Math.min(max, Math.max(min, Math.round(n)))
      }
    }
  }
  return result
}

export function randomModel() {
  const result = { ...defaults }
  for (const key of keys) {
    const [min, max] = bounds(key)
    const t =
      key in palettes || key === 'hairStyle'
        ? Math.random()
        : 0.06 + (Math.random() + Math.random()) * 0.44
    result[key] = min + Math.floor((max - min + 1) * t)
  }
  return result
}

export function sameModel(a, b) {
  return keys.every((key) => a[key] === b[key])
}
