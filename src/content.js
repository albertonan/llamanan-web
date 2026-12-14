import { tower, arena } from './level.js'
import * as extra from './enemies.js'

const finale = { rows: arena, spawn: [2, 1], background: 'cima', boss: 'boss', position: [12, 1] }
// Five platform families, two stretches of 114 rows each.
const families = ['jardin', 'pasarela', 'glaciar', 'caldera', 'santuario']

// Definitions stay outside save files. Actors and shots only store their IDs.
// Each animation uses the first row for right, the next for left.
export const content = {
  levels: {
    tower: { rows: tower, chestOffset: 1, spawn: [0.75, 0], background: 'torre', finale },
    // The rows of a run come from the generator. The chest opens with part of the coins.
    run: {
      goal: 0,
      chestOffset: 1,
      spawn: [0.75, 0],
      background: 'torre',
      finale,
      tiles: families.map((name, i) => ({ from: 228 * i, sprite: name + '-anim', frames: 4 })),
    },
  },
  heroes: {
    llama: {
      skin: 'llama',
      speed: 10,
      jump: 21.7,
      radius: 0.27,
      attack: 'drop',
      hitWidth: 0.82,
      height: 1.34,
      // Moves beyond the basic jump. No route may need them. The wings add the jump in the air.
      airJumps: 0,
      dash: { speed: 25, time: 0.14, cooldown: 0.8 },
    },
  },
  enemies: {
    E: {
      skin: 'knight',
      onPlatform: true,
      speed: 1.75,
      windup: 0.35,
      attack: 'blade',
      reach: 1.18,
      contact: 0.64,
      hitWidth: 0.61,
      health: 1,
      height: 1.67,
    },
    ...extra.enemies,
  },
  // Powers are bought in the shops of a run. Each rank costs its price times the rank it reaches.
  // The row is that of the icon in poderes.png.
  powers: {
    alas: { max: 2, row: 0, price: 40 },
    abanico: { max: 3, row: 1, price: 30, lean: 0.3 },
    iman: { max: 3, row: 2, price: 10, radius: 1.5, speed: 20 },
    rayo: { max: 6, row: 3, price: 20, haste: 0.85 },
    escudo: { max: 4, row: 4, price: 25 },
    colmillo: { max: 4, row: 5, price: 25, kills: [20, 15, 12, 10] },
    fuerza: { max: 20, row: 6, price: 30 },
    codicia: { max: 3, row: 7, price: 20, kills: [3, 2, 1] },
  },
  // A shop opens each stretch from the second one, with two offers to choose one from. Standing
  // still on an offer for a moment buys it. Some offers are pacts, paid in lives, and some are hearts.
  // A run starts with a few coins, so that its first shop is a choice and not a window.
  shop: { start: 15, from: 1, hold: 0.6, heart: { price: 15, lives: 2, chance: 0.3 }, pact: { lives: 2, chance: 0.3 } },
  // What each tower after the first adds, as fractions: enemy health, lives lost per hit, speed of
  // enemy shots, health of the boss, how hard the grounds are and the prices of the shops. And the
  // coins the boss leaves. Enemies keep their health in the second tower: it is the steepest step.
  loops: { health: 0.34, harm: 0.5, speed: 0.1, speedMax: 1.75, boss: 0.5, ground: 0.2, price: 0.25, purse: 40 },
  // What the floor of each environment does to the llama. speed: run faster on it. slide: seconds
  // to reach full speed or to stop. burn: seconds it may stand still before the floor hurts.
  // fall: share of gravity on the way down.
  grounds: {
    jardin: {},
    pasarela: { speed: 1.25 },
    glaciar: { slide: 0.35 },
    caldera: { burn: 2.5 },
    santuario: { fall: 0.45 },
  },
  bosses: {
    boss: { skin: 'boss', health: 10, speed: 2.5, rageAt: 4, jump: 20, interval: 2, attack: 'volley' },
  },
  // A pattern is a cycle of volleys. Each entry is one launch height.
  attacks: {
    drop: { sprite: 'ataquellama', speed: 22, offset: 0.32, cooldown: 0.5, pattern: [[1]], sound: 'gota' },
    blade: { sprite: 'ataqueenemigo', speed: 10, offset: 0, cooldown: 1.5, pattern: [[0.87]] },
    volley: {
      sprite: 'ataqueenemigo',
      speed: 7,
      offset: 1,
      cooldown: 1.5,
      pattern: [[2.3, 1.7], [1, 0.4], [0.4], [2.3]],
      sound: 'ataqueboss',
    },
    ...extra.attacks,
  },
  skins: {
    llama: {
      keepVisible: true,
      sprite: 'llamaroto',
      hurt: 'llamagolpeada',
      columns: 8,
      rows: 2,
      clips: {
        idle: { frames: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7], fps: 4 },
        run: { frames: [0, 1, 2, 3, 4, 5], fps: 12 },
        jump: { frames: [1] },
        fall: { frames: [4] },
        // The burst starts with the press, so the clip opens on the four travel frames
        // and skips the anticipation in frames 0 and 1.
        dash: {
          sprite: 'dash-efectos',
          hurt: 'dash-efectos-golpeada',
          columns: 8,
          rows: 2,
          drop: 8,
          frames: [2, 3, 4, 5, 6, 7],
          fps: 30,
          loop: false,
        },
        double: {
          sprite: 'doble-salto-efectos',
          hurt: 'doble-salto-efectos-golpeada',
          columns: 8,
          rows: 2,
          drop: 8,
          frames: [0, 1, 2, 3, 4, 5, 6, 7],
          fps: 16,
          loop: false,
        },
      },
    },
    knight: {
      sprite: 'enemigo',
      columns: 3,
      rows: 4,
      clips: {
        run: { frames: [0, 1, 2, 1], fps: 8 },
        attack: { frames: [0, 1, 2], row: 2, loop: false, fps: 9 },
      },
    },
    boss: { sprite: 'bossniveluno', columns: 4, rows: 2, clips: { run: { frames: [0, 1, 2, 3], fps: 8 } } },
    ...extra.skins,
  },
}

// A clip may bring its own sheet. Larger cells say how far they hang below the feet.
export function clipSheet(skin, clip) {
  return clip.sprite ? clip : skin
}

// Platform sheet for a row of a scene, by the highest "from" at or below it.
export function tileStyle(definition, row) {
  let style = { sprite: 'cubo', frames: 1 }
  for (const tiles of definition?.tiles || []) if (row >= tiles.from) style = tiles
  return style
}

export function clipFrame(clip, time) {
  const index = Math.max(0, Math.floor(time * (clip.fps || 1)))
  const n = clip.frames.length
  return clip.frames[clip.loop === false ? Math.min(index, n - 1) : index % n]
}

export function textures(catalog = content) {
  const names = new Set(['cubo', 'cofre', 'monedo', 'corazon'])
  if (catalog.powers) names.add('poderes').add('aura')
  for (const skin of Object.values(catalog.skins)) {
    for (const sheet of [skin, ...Object.values(skin.clips)]) {
      if (sheet.sprite) names.add(sheet.sprite)
      if (sheet.hurt) names.add(sheet.hurt)
    }
  }
  for (const attack of Object.values(catalog.attacks)) names.add(attack.sprite)
  for (const level of Object.values(catalog.levels)) {
    for (const scene of [level, level.finale]) {
      names.add(scene.background)
      for (const tiles of scene.tiles || []) names.add(tiles.sprite)
    }
  }
  return [...names]
}
