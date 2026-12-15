import { tower, arena } from './level.js'
import * as extra from './enemies.js'
import * as guardians from './bosses.js'

const finale = { rows: arena, spawn: [2, 1], background: 'cima', boss: 'boss', position: [12, 1] }
// Five platform families, two stretches of 114 rows each.
const families = ['jardin', 'pasarela', 'glaciar', 'caldera', 'santuario']

const baseHero = {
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
}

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
    // Each one gives something and pays for it. Nan has nothing extreme: a plain drop that flies
    // reach cells farther than the others, and no weakness.
    llama: { ...baseHero, reach: 2.5 },
    // Fast, with the lance, but a life fewer.
    brisa: { ...baseHero, speed: 11.6, extraLives: -1, form: 'lanza', hue: -115, unlock: ['kill', 30] },
    // Two lives more, with the burst, but heavy legs.
    cobre: { ...baseHero, speed: 8.6, extraLives: 2, form: 'rafaga', hue: 105, unlock: ['coin', 150] },
    // A jump in the air, with the boomerang, but the merchants charge her a fifth more.
    lucero: { ...baseHero, airJumps: 1, price: 1.2, form: 'bumeran', hue: -65, unlock: ['win', 1] },
  },
  enemies: {
    E: {
      skin: 'knight',
      onPlatform: true,
      speed: 1.75,
      windup: 0.35,
      attack: 'blade',
      aimed: { range: 8, vertical: 5, windup: 0.53 },
      reach: 1.18,
      contact: 0.64,
      hitWidth: 0.61,
      health: 1,
      runHealth: 3,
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
    // Two that give and take: a bigger drop that flies slower, a heavier one that takes longer.
    gotaza: { max: 3, row: 8, price: 25, size: 0.4, slow: 0.88 },
    mazo: { max: 3, row: 9, price: 30, damage: 2, wait: 1.25 },
    // And six more, each paid twice: in coins and in something the llama loses.
    //   cristal   damage more per drop, a life more lost per hit
    //   coraza    a shield more that recharges every stretch, but slower legs
    //   pezunas   faster legs, but a shorter blink after a hit
    //   usura     a coin per kill, coins lost with every hit
    //   furia     with few lives left it fires faster and harder; the hearts of the way do not heal it
    //   fuelle    much faster fire, until heat shots in a row overheat it and it must cool down;
    //             holding the fire, it loses fade of heat a second
    cristal: { max: 1, row: 10, price: 35, damage: 2, harm: 1 },
    coraza: { max: 2, row: 11, price: 30, slow: 0.86 },
    pezunas: { max: 2, row: 12, price: 25, speed: 1.15, blink: 0.7 },
    usura: { max: 1, row: 13, price: 20, toll: 6 },
    furia: { max: 1, row: 14, price: 35, lives: 2, damage: 1, haste: 0.65 },
    fuelle: { max: 1, row: 15, price: 30, haste: 0.55, heat: 7, cool: 2.2, fade: 2.5 },
    // The sling: the drops fly range cells farther for each rank. Sold from the second tower: the
    // first one is climbed with the reach of the hero.
    honda: { max: 3, row: 16, price: 20, range: 2.5, from: 2 },
  },
  // The figures of the attack and the powers that add to each. Ranks pile up: damage per drop,
  // rate of fire, count of drops and size of each.
  stats: { damage: ['fuerza', 'mazo', 'cristal', 'furia'], rate: ['rayo', 'mazo', 'furia', 'fuelle'], count: ['abanico'], size: ['gotaza'], range: ['honda'] },
  // Shapes of the attack. The llama carries one at most: a new one takes the place of the old.
  // Each keeps some figures and ignores the ranks bought for the rest.
  //   estallido  the drop bursts on what it hits, or at the end of its range, and wounds all around
  //   lanza      the drop flies faster and goes through enemies
  //   arco       the drop is lobbed: it climbs some four rows and falls
  forms: {
    estallido: { row: 17, price: 45, keeps: ['damage', 'size', 'range'], wait: 1.5, radius: 1.5, range: 7 },
    lanza: { row: 18, price: 45, keeps: ['damage', 'rate', 'range'], speed: 1.3, pierce: true, reach: 1.3 },
    arco: { row: 19, price: 45, keeps: ['damage', 'rate', 'count'], speed: 0.45, rise: 16, fall: 32 },
    //   rafaga    three drops in a row, gap seconds apart, and then a long wait
    //   bumeran   the drop goes out for out seconds and comes back to the llama, wounding on both ways
    //   perdigon  five small drops in a spread that fly only a short way; a guardian takes one wound
    //             from the whole spread
    rafaga: { row: 20, price: 45, keeps: ['damage', 'count', 'size', 'range'], wait: 2.6, burst: 3, gap: 0.08 },
    bumeran: { row: 21, price: 45, keeps: ['damage', 'size'], wait: 1.05, speed: 0.85, out: 0.4, pierce: true },
    perdigon: { row: 22, price: 45, keeps: ['damage', 'rate'], wait: 1.05, pellets: 5, spread: 0.45, life: 0.17 },
  },
  // What each motif of the blanket takes in exchange for what it gives.
  //   moth   wait between shots      moon   running speed      thorn  shop prices
  //   sun    speed of the drops      eye    blink after a hit  bell   coins lost per hit
  //   ember  lives of a bought heart storm  seconds without fire after a hit
  costs: { moth: 1.15, moon: 0.9, thorn: 1.2, sun: 0.85, eye: 0.6, bell: 5, ember: 1, storm: 1 },
  // Marks an enemy of a run may carry. chance is the share of enemies with one in each tower after the
  // first, up to most. From tower twice + 1 on, an enemy may carry a second one.
  //   furioso    its pause between attacks runs out haste times faster
  //   blindado   health times health, rounded up
  //   espinoso   each wound it survives sends a spine back at the llama
  //   regenera   it heals a point of health after every seconds without being hurt
  //   dorado     a point more of health, and coins when it falls
  mods: {
    furioso: { haste: 1.8, color: '#ff5d5a' },
    blindado: { health: 1.5, color: '#abbcea' },
    espinoso: { shot: 'espina', speed: 6, color: '#8be975' },
    regenera: { every: 4, color: '#ff91b6' },
    dorado: { health: 1, coins: 2, color: '#ffd143' },
  },
  modded: { chance: 0.1, most: 0.6, twice: 3, second: 0.08 },
  // What a stretch may bring besides its floor.
  //   marea   a tide climbs from below; it hurts the llama it catches and throws it upwards
  //   oscuro  only what is near the llama can be seen
  //   viento  gusts push the llama sideways while it is in the air, one way and then the other
  //   elite   the enemies of the stretch have twice the health and leave a coin each
  twists: {
    marea: { row: 23, speed: 0.8, lead: 10, rest: 2.5, toss: 1.25 },
    oscuro: { row: 24, sight: 5.5, least: 4 },
    viento: { row: 25, push: 2.6, calm: 3.5, blow: 2.5, warn: 0.7 },
    elite: { row: 26, health: 2, coins: 1 },
  },
  // The event of each land: every so many seconds, after a warning, it happens for a while.
  // erupcion: embers rain around the llama. ventisca: gusts push it in the air. apagon: it sees
  // little. campanada: the bell stuns the enemies on screen. polen: coins fall around it.
  omens: {
    caldera: { kind: 'erupcion', every: 24, warn: 1.6, last: 2.5, embers: 5, speed: 9 },
    glaciar: { kind: 'ventisca', every: 26, warn: 1.5, last: 3, push: 1.5 },
    santuario: { kind: 'apagon', every: 22, warn: 1, last: 3.5, sight: 3.5 },
    pasarela: { kind: 'campanada', every: 18, warn: 1.2, last: 1.5, stun: 1.8 },
    jardin: { kind: 'polen', every: 24, warn: 1, last: 2, coins: 3 },
  },
  // A dare opens some stretches: two banners, each a twist for the stretch ahead and the
  // prize for finishing it. Taking one is free and passing by is allowed. The first tower brings
  // one in a fixed stretch, later ones by chance. The prize is a rank of a power, lives or coins.
  // row is that of the icon of the coins.
  dares: { first: 2, chance: 0.35, power: 0.6, purse: 25, row: 27 },
  ember: { radius: 2, perMagnet: 0.5, cooldown: 0.3 },
  // Entry is charged only on the first visit. Stock is a separate purchase.
  shop: { start: 15, cap: 12, from: 1, entry: 5, knock: 0.4, hold: 0.6, heart: { price: 15, lives: 2, chance: 0.3 }, pact: { lives: 2, chance: 0.3 } },
  // What each tower after the first adds, as fractions: enemy health, lives lost per hit, speed of
  // enemy shots, health of the boss, how hard the grounds are and the prices of the shops. And the
  // coins the boss leaves. Round halves up so even small enemies grow in tower two.
  // twist: how much harsher the twists get. A tower also imposes one twist per tower beaten.
  // first: a new guardian that the tale puts on the first tower keeps this share of its health,
  // and waits calm times as long between attacks.
  // endless: from the tower of this index on, the Endless Tower multiplies the health of enemies and
  // guardians, and the speed of enemy shots, by these figures once per floor.
  loops: { endless: { from: 6, health: 1.2, speed: 1.06 }, first: { health: 0.5, calm: 1.6 }, health: 0.5, harm: 0.5, speed: 0.1, speedMax: 1.75, boss: 0.5, ground: 0.2, price: 0.25, purse: 40, twist: 0.1 },
  // What some enemy shots leave on the llama for a while. poison takes harm lives every few
  // seconds; slow and rush change its running speed; heavy shortens its jumps; drift makes them
  // floaty and slow (weight: share of gravity). sticky: an ember that sticks and blows up.
  // chip: lives that a hit of that source takes instead of a whole one (or more in later towers).
  // The pests are sources too, by their key: the fly's touch, the wasp's (which only poisons) and
  // each sip of the mosquito.
  effects: {
    poison: { duration: 3, every: 1.5 },
    slow: { duration: 2, speed: 0.65 },
    rush: { duration: 2.5, speed: 1.6 },
    heavy: { duration: 3, jump: 0.72 },
    drift: { duration: 2, jump: 0.7, weight: 0.5 },
    sticky: { duration: 1.4, radius: 1.8 },
    chip: { cardo: 0.25, veneno: 0.25, Y: 0.25, W: 0, D: 0.25 },
  },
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
    ...guardians.bosses,
  },
  // A pattern is a cycle of volleys. Each entry is one launch height.
  attacks: {
    // The drop of the llama dries up after range cells: aiming anywhere is not aiming at everything.
    drop: { sprite: 'ataquellama', speed: 22, offset: 0.32, cooldown: 0.5, pattern: [[1]], sound: 'gota', range: 6.5 },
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
    ...guardians.attacks,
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
    ...guardians.skins,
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
  const names = new Set(['hilos', 'cubo', 'cofre', 'monedo', 'corazon'])
  if (catalog.powers) names.add('poderes').add('aura')
  for (const skin of Object.values(catalog.skins)) {
    for (const sheet of [skin, ...Object.values(skin.clips)]) {
      if (sheet.sprite) names.add(sheet.sprite)
      if (sheet.hurt) names.add(sheet.hurt)
    }
    for (const name of skin.worn || []) names.add(name)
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
