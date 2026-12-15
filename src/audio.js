// Short effects are decoded once. Music streams separately to limit memory use.
let context, track, enabled
const effects = new Map()
const music = new Audio()
// Each effect is named after the engine event that plays it.
export const cues = [
  'ataqueboss',
  'blocked',
  'brinco',
  'caro',
  'coin',
  'concha',
  'corazon',
  'danoboss',
  'dash',
  'escudo',
  'estallido',
  'gota',
  'hilo',
  'hit',
  'lanzador',
  'marea',
  'picado',
  'poder',
  'premio',
  'reto',
  'salto',
  'saltoboss',
  'tramo',
]
music.volume = 0.23
music.loop = true

export function enableSound(value) {
  enabled = value
  if (!enabled) {
    music.pause()
    context?.suspend().catch(() => {})
    return
  }
  if (window.AudioContext && !context) {
    context = new AudioContext()
    for (const name of cues) {
      fetch('audio/' + name + '.mp3')
        .then((r) => r.arrayBuffer())
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => effects.set(name, buffer))
        .catch(() => {})
    }
  }
  context?.resume().catch(() => {})
}
export function song(name) {
  if (!enabled || !name) return music.pause()
  if (track !== name) {
    track = name
    music.src = 'audio/' + name + '.mp3'
  }
  music.play().catch(() => {})
}
export function sound(name) {
  if (!enabled || !effects.has(name)) return
  const effect = context.createBufferSource()
  effect.buffer = effects.get(name)
  effect.connect(context.destination)
  effect.start()
}
