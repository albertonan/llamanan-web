import { random } from './generator.js'

// The story of a run: the Weaver unravelled grandmother's blanket and carried its threads to the top
// of five towers, then went back to her loom. The thread of the story is always the same: five
// towers, a guardian at the top of each one holding a thread, and the loom at the end. Everything
// else is dealt by the seed of the run, like the floors of a roguelike: the order of the towers,
// which guardian waits in each, which rule each tower brings and, in the taller ones, a stretch
// borrowed from another tower. Past the loom the Weaver flees up the Endless Tower: floor after
// floor of every land mixed, each one harder than the last, until it is all but impossible.
//   family: the ground of the tower. rules: the twists that it may bring. tint: a veil over its sky.
export const lands = {
  jardin: { family: 'jardin', rules: ['viento', 'marea', 'elite'], tint: '#5f9a4e' },
  caldera: { family: 'caldera', rules: ['marea', 'oscuro'], tint: '#d2482a' },
  glaciar: { family: 'glaciar', rules: ['viento', 'marea'], tint: '#58b4c8' },
  campanario: { family: 'pasarela', rules: ['elite', 'viento'], tint: '#c99a3e' },
  santuario: { family: 'santuario', rules: ['oscuro', 'elite'], tint: '#0b0d1c' },
}
const keys = Object.keys(lands)
// The guardians that may hold a thread, and the one that waits at the loom.
const keepers = ['boss', 'golem', 'reyazor', 'campanon', 'espectro']
const weaver = 'tejedora'
// One colour per thread, in the order they are won, and the blanket woven again at the loom.
export const yarns = ['#8fbf6a', '#e2593a', '#6cb8d6', '#e5b54f', '#e9e6da']
const loomTint = '#f0a868'
export const towersPerTale = keys.length + 1

const shuffle = (rnd, list) => list.map((item) => [rnd(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item)

// The tale of a run, or of one of its echoes: six chapters dealt by the seed.
const tales = new Map()
export function tale(seed = 0, round = 0) {
  const id = (seed >>> 0) + ':' + round
  if (tales.has(id)) return tales.get(id)
  const rnd = random(((seed ^ 0x7e11a1e) + Math.imul(round, 0x2c1b3c6d)) >>> 0)
  let order = shuffle(rnd, keys)
  // The first climb of a run starts on steady ground: ice and fire come later.
  if (!round) while (['glaciar', 'caldera'].includes(order[0])) order.push(order.shift())
  const guards = shuffle(rnd, keepers)
  const chapters = order.map((key, i) => {
    const land = lands[key]
    const others = keys.filter((k) => k !== key)
    return {
      key,
      family: land.family,
      boss: guards[i],
      twist: land.rules[Math.floor(rnd() * land.rules.length)],
      // A crack into another tower opens in one stretch of the taller towers.
      guest: lands[others[Math.floor(rnd() * others.length)]].family,
      thread: yarns[i],
      tint: land.tint,
      next: order[i + 1] ?? 'telar',
    }
  })
  chapters.push({ key: 'telar', family: null, boss: weaver, twist: null, guest: null, thread: loomTint, tint: loomTint, next: null, order: order.map((k) => lands[k].family) })
  if (tales.size > 16) tales.delete(tales.keys().next().value)
  tales.set(id, chapters)
  return chapters
}
// Floor of the Endless Tower, from 1 after the loom, or 0 inside the tale.
export const floor = (loop = 0) => Math.max(0, loop - towersPerTale + 1)
export const echo = floor
const endless = new Map()
// A floor of the Endless Tower: its stretches draw any land, its guardian is any of the six, any rule
// may fall on it, and its sky darkens towards red the higher it climbs.
function upstairs(seed, loop) {
  const id = (seed >>> 0) + ':' + loop
  if (endless.has(id)) return endless.get(id)
  const rnd = random(((seed ^ 0x51a1e5) + Math.imul(loop, 0x6d2b79f5)) >>> 0)
  const n = floor(loop)
  const order = Array.from({ length: 10 }, () => lands[keys[Math.floor(rnd() * keys.length)]].family)
  const all = [...keepers, weaver]
  const heat = Math.min(1, 0.45 + n / 16)
  const tint = '#' + [0x60 + Math.round(0x90 * heat), 0x30 - Math.round(0x20 * heat), 0x70 - Math.round(0x50 * heat)].map((v) => v.toString(16).padStart(2, '0')).join('')
  const story = { key: 'infinita', family: null, boss: all[Math.floor(rnd() * all.length)], twist: null, guest: null, thread: yarns[n % yarns.length], tint, next: 'infinita', order }
  if (endless.size > 16) endless.delete(endless.keys().next().value)
  endless.set(id, story)
  return story
}
export const chapter = (seed, loop = 0) => (floor(loop) ? upstairs(seed, loop) : tale(seed)[loop])
// The threads won so far, one per guardian beaten. In the Endless Tower the blanket is whole.
export const threads = (seed, loop) => tale(seed).slice(0, Math.min(loop, towersPerTale - 1)).map((c) => c.thread)

export const words = {
  es: {
    prologue: 'La Tejedora deshizo la manta de la abuela, subió sus hilos a lo alto de cinco torres y volvió a su telar. Sin la manta, el valle pierde el color. Nan va a recuperarlos.',
    echo: 'Piso {n}',
    threads: 'Hilos recuperados',
    whole: '¡La manta está entera!',
    take: 'Recoge el hilo',
    omens: {
      erupcion: ['¡El volcán ruge!', 'Lluvia de ascuas'],
      ventisca: ['Se acerca la ventisca', 'Ventisca'],
      apagon: ['Las velas tiemblan', 'Apagón'],
      campanada: ['La campana se mueve', '¡Campanada! Los bichos, aturdidos'],
      polen: ['Sopla una brisa dulce', 'Lluvia de polen y monedas'],
    },
    launch: 'Salta sobre el lanzador para seguir',
    colours: ['verde', 'rojo', 'azul', 'dorado', 'blanco'],
    guardians: { boss: 'el Guardián', golem: 'el Gólem', reyazor: 'el Rey Azor', campanon: 'el Campanón', espectro: 'el Espectro', tejedora: 'la Tejedora' },
    lands: {
      jardin: ['El Jardín Colgante', 'Ramas y musgo: el suelo es firme.', 'Al otro lado del puente asoman ramas colgantes.'],
      caldera: ['La Caldera', 'Una fragua que nadie apaga: el suelo quema si te quedas quieta.', 'Al otro lado del puente, una torre echa humo.'],
      glaciar: ['El Glaciar', 'Hielo que resbala: cuesta arrancar y frenar.', 'Al otro lado del puente brilla el hielo.'],
      campanario: ['El Campanario', 'Pasarelas lisas entre campanas: se corre más deprisa.', 'Al otro lado del puente suena un repique de campanas.'],
      santuario: ['El Santuario', 'Ánimas y velas: se cae despacio.', 'Al otro lado del puente espera un santuario sin luces.'],
      telar: ['El Telar', 'Aquí se cruzan todos los hilos: un tramo de cada torre, en el orden en que las subiste.', 'Con los cinco hilos, el puente lleva al telar.'],
      infinita: ['La Torre sin Fin', 'Cada piso mezcla todas las tierras y es más duro que el anterior. La Tejedora sigue subiendo.', 'Arriba espera otro piso.'],
    },
    rules: {
      marea: { caldera: 'La lava sube por dentro de la torre.', glaciar: 'El deshielo inunda la torre desde abajo.', other: 'El agua sube desde abajo.' },
      viento: { other: 'Las rachas te empujan en el aire.' },
      oscuro: { caldera: 'El humo de la fragua lo tapa todo en algunos tramos.', other: 'Algunos tramos están casi a oscuras.' },
      elite: { other: 'Campeones con corona guardan algunos tramos.' },
    },
    guest: 'Una grieta deja pasar un tramo de otra torre.',
    keeps: '{who} guarda el hilo {colour} en la cima.',
    drops: '{who} suelta el hilo {colour}.',
    waits: 'La Tejedora espera arriba.',
    end: 'La Tejedora suelta el último hilo y la manta vuelve a estar entera. Pero huye escaleras arriba, por una torre que no termina. ¿Hasta dónde llegarás?',
    beaten: '{who} cae. La torre sigue hacia arriba, más dura.',
  },
  en: {
    prologue: "The Weaver unravelled grandmother's blanket, carried its threads to the top of five towers and went back to her loom. Without the blanket the valley loses its colour. Nan is going to get them back.",
    echo: 'Floor {n}',
    threads: 'Threads recovered',
    whole: 'The blanket is whole!',
    take: 'Pick up the thread',
    omens: {
      erupcion: ['The volcano roars!', 'Ember rain'],
      ventisca: ['A blizzard is coming', 'Blizzard'],
      apagon: ['The candles flicker', 'Blackout'],
      campanada: ['The bell sways', 'Bell toll! Foes stunned'],
      polen: ['A sweet breeze blows', 'Pollen and coin rain'],
    },
    launch: 'Jump on the launcher to go on',
    colours: ['green', 'red', 'blue', 'golden', 'white'],
    guardians: { boss: 'the Guardian', golem: 'the Golem', reyazor: 'the Hawk King', campanon: 'the Great Bell', espectro: 'the Spectre', tejedora: 'the Weaver' },
    lands: {
      jardin: ['The Hanging Garden', 'Branches and moss: the ground is steady.', 'Across the bridge, hanging branches show.'],
      caldera: ['The Cauldron', 'A forge nobody puts out: the floor burns if you stand still.', 'Across the bridge, a tower is smoking.'],
      glaciar: ['The Glacier', 'Slippery ice: hard to get going and hard to stop.', 'Across the bridge, ice glitters.'],
      campanario: ['The Belfry', 'Smooth walkways between bells: you run faster.', 'Across the bridge, bells are pealing.'],
      santuario: ['The Sanctuary', 'Souls and candles: you fall slowly.', 'Across the bridge waits a sanctuary with no lights.'],
      telar: ['The Loom', 'Every thread crosses here: one stretch of each tower, in the order you climbed them.', 'With the five threads, the bridge leads to the loom.'],
      infinita: ['The Endless Tower', 'Every floor mixes all the lands and is harder than the last. The Weaver keeps climbing.', 'Another floor waits above.'],
    },
    rules: {
      marea: { caldera: 'Lava climbs inside the tower.', glaciar: 'The thaw floods the tower from below.', other: 'Water rises from below.' },
      viento: { other: 'Gusts push you in the air.' },
      oscuro: { caldera: 'The smoke of the forge hides everything on some stretches.', other: 'Some stretches are almost dark.' },
      elite: { other: 'Crowned champions guard some stretches.' },
    },
    guest: 'A crack lets in a stretch of another tower.',
    keeps: '{who} keeps the {colour} thread at the top.',
    drops: '{who} lets go of the {colour} thread.',
    waits: 'The Weaver waits at the top.',
    end: 'The Weaver lets go of the last thread and the blanket is whole again. But she flees upstairs, up a tower that never ends. How far will you get?',
    beaten: '{who} falls. The tower goes on upwards, harder.',
  },
}

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key])
const upper = (text) => text[0].toUpperCase() + text.slice(1)
const lang = (code) => words[code] ?? words.es

// Name of a tower, with its floor in the Endless Tower.
export function title(seed, loop, code = 'es') {
  const w = lang(code)
  const name = w.lands[chapter(seed, loop).key][0]
  const n = floor(loop)
  return n ? name + ' · ' + w.echo.replace('{n}', n) : name
}
// What the card at the foot of a tower says: its ground, its rule, its crack and who waits above.
export function intro(seed, loop, { twists = [], families = [] } = {}, code = 'es') {
  const w = lang(code)
  const c = chapter(seed, loop)
  const lines = [w.lands[c.key][1]]
  for (const rule of new Set(twists.filter(Boolean))) lines.push((w.rules[rule]?.[c.key] ?? w.rules[rule]?.other) || '')
  if (c.family && families.some((f) => f !== c.family)) lines.push(w.guest)
  if (c.key === 'telar') lines.push(w.waits)
  else if (c.key !== 'infinita') lines.push(upper(fill(w.keeps, { who: w.guardians[c.boss], colour: w.colours[loop] })))
  return (loop ? '' : w.prologue + ' ') + lines.filter(Boolean).join(' ')
}
// What the dialog after a guardian says: the thread it drops and what shows across the bridge.
export function outro(seed, loop, code = 'es') {
  const w = lang(code)
  const c = chapter(seed, loop)
  if (c.key === 'telar') return w.end
  if (c.key === 'infinita') return upper(fill(w.beaten, { who: w.guardians[c.boss] }))
  return upper(fill(w.drops, { who: w.guardians[c.boss], colour: w.colours[loop] })) + ' ' + w.lands[c.next][2]
}
