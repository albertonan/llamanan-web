import { linked, excursions, celebrate, festive, roomAt, gift, canReroll, rerollCost } from './adventure.js'
import { platforms, tower } from './level.js'
import { content } from './content.js'
import { has, nearest, ahead, steer, sparks, rebound, moth } from './threads.js'
import { attackArea, brains, landing } from './enemies.js'
import { random } from './generator.js'
import { brains as guardians } from './bosses.js'

export const modes = { practice: 20, easy: 7, normal: 3, hard: 1 }
export const dt = 1 / 120
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
// Behavior of a definition: its own function, or the one of its brain in enemies.js.
const hook = (def, name) => def[name] ?? brains[def.brain]?.[name] ?? guardians[def.brain]?.[name]
// Times a power has been bought in this run.
const rank = (g, name) => g.powers?.[name] || 0
// Towers finished before this one. Each makes the next harder.
const cycle = (g) => g.loop || 0
// The Endless Tower, past the six towers of the tale, compounds its harshness floor after floor.
// 1 inside the tale; base ** floor above it.
const steep = (g, catalog, key) => {
  const e = catalog.loops?.endless
  const n = e ? Math.max(0, cycle(g) - e.from + 1) : 0
  return n ? e[key] ** n : 1
}
// Coins that the next rank of a power costs, or the hearts of the shop.
export function cost(g, power, catalog = content) {
  const def = catalog.powers[power]
  // The thistle of the blanket makes the merchants dearer.
  const dear = (1 + cycle(g) * (catalog.loops?.price || 0)) * (has(g, 'thorn') ? catalog.costs?.thorn ?? 1 : 1) * (catalog.heroes[g.hero]?.price || 1)
  // A form of the attack has no ranks: it costs the same every time.
  const form = catalog.forms?.[power]
  if (form) return Math.round(form.price * dear)
  return Math.round(def ? def.price * (rank(g, power) + 1) * dear : catalog.shop.heart.price * (1 + cycle(g) / 2))
}
// Most lives a llama of a run may carry: hearts beyond them are left where they are. A mode that
// starts with more keeps its own. Practice, the classic tower and the editor have no ceiling.
export function most(g, catalog = content) {
  return g.offers && catalog.shop?.cap && g.mode !== 'practice' ? Math.max(modes[g.mode], catalog.shop.cap) : Infinity
}
// Fury prevents picking up loose hearts, even with health below the cap.
export const canPickHeart = (g, catalog = content) => !rank(g, 'furia') && g.player.hp < most(g, catalog)
// Lives gained, up to that ceiling. A save that already carries more keeps them. True if any came.
function heal(g, lives, catalog) {
  const p = g.player
  const before = p.hp
  p.hp = Math.max(p.hp, Math.min(most(g, catalog), p.hp + lives))
  if (p.hp > before) delete p.poison
  return p.hp > before
}
// Lives that a hit takes. A glass drop makes the llama as brittle as it.
export const harm = (g, catalog = content) =>
  1 + Math.floor(cycle(g) * (catalog.loops?.harm || 0)) + rank(g, 'cristal') * (catalog.powers?.cristal?.harm || 0)
// What a motif of the blanket takes in exchange, or nothing without it.
const toll = (g, key, catalog, none = 1) => (has(g, key) ? catalog.costs?.[key] ?? none : none)
// Shields ready at the start of each stretch: those of the shield and those of the armour.
export const shields = (g) => rank(g, 'escudo') + rank(g, 'coraza')
// Rage wakes with few lives left.
const raging = (g, catalog) => rank(g, 'furia') > 0 && g.player.hp <= (catalog.powers?.furia?.lives ?? 0)
// Lives of a heart bought or won: the ember of the hearth burns one of them.
export const hearty = (g, catalog = content) => catalog.shop.heart.lives - toll(g, 'ember', catalog, 0)
// Seconds safe after a hit: the eye of the grandmother and light hooves shorten them.
const blink = (g, catalog) => toll(g, 'eye', catalog) * (catalog.powers?.pezunas?.blink ?? 1) ** rank(g, 'pezunas')
// Coins that a hit takes, with the bell or the usurer.
const fine = (g, catalog) => toll(g, 'bell', catalog, 0) + (rank(g, 'usura') ? catalog.powers?.usura?.toll ?? 0 : 0)
// Running speed of the llama with its powers and blanket, before the floor changes it.
export const stride = (g, catalog = content) => catalog.heroes[g.hero].speed * legs(g, catalog)
// The share of it that the powers and the blanket leave.
const legs = (g, catalog) => {
  const powers = catalog.powers || {}
  const p = g.player, fx = catalog.effects || {}
  const pace = (p?.slow > 0 ? fx.slow.speed : 1) * (p?.rush > 0 ? fx.rush.speed : 1)
  return pace * toll(g, 'moon', catalog) * (powers.coraza?.slow ?? 1) ** rank(g, 'coraza') * (powers.pezunas?.speed ?? 1) ** rank(g, 'pezunas')
}
// The floor under the llama: each environment of a run has its own effect.
function terrain(g, catalog) {
  if (!g.grounds || g.boss) return null
  const n = g.grounds.length
  return catalog.grounds?.[g.grounds[Math.min(n - 1, Math.max(0, Math.floor((g.player.y * n) / g.height)))]]
}
// Later towers make their grounds harsher.
const harsh = (g, catalog) => 1 + cycle(g) * (catalog.loops?.ground || 0)
const quick = (g, catalog) =>
  Math.min((catalog.loops?.speedMax || 1) * steep(g, catalog, 'speed'), (1 + cycle(g) * (catalog.loops?.speed || 0)) * steep(g, catalog, 'speed'))
// And their twists fiercer.
const fierce = (g, catalog) => 1 + cycle(g) * (catalog.loops?.twist || 0)
// The stretch of a run at a height.
const zone = (g, y) => clamp(Math.floor((y * g.offers.length) / g.height), 0, g.offers.length - 1)

// The attack of the llama as its powers leave it: damage of a drop, seconds between two, pairs
// of leaning drops, size and speed. A form keeps some of those figures and ignores the ranks
// bought for the others.
export function arms(g, catalog = content) {
  const base = catalog.attacks[catalog.heroes[g.hero].attack]
  const powers = catalog.powers || {}
  const form = catalog.forms?.[g.form]
  const ranks = (name, stat) => (!form || form.keeps.includes(stat) ? rank(g, name) : 0)
  const big = ranks('gotaza', 'size')
  const rage = raging(g, catalog)
  return {
    form: form ? g.form : null,
    damage:
      1 +
      ranks('fuerza', 'damage') +
      (powers.mazo?.damage || 0) * ranks('mazo', 'damage') +
      (powers.cristal?.damage || 0) * ranks('cristal', 'damage') +
      (rage ? (powers.furia?.damage || 0) * ranks('furia', 'damage') : 0),
    wait:
      base.cooldown *
      (form?.wait || 1) *
      (powers.rayo?.haste ?? 1) ** ranks('rayo', 'rate') *
      (powers.mazo?.wait ?? 1) ** ranks('mazo', 'rate') *
      (powers.fuelle?.haste ?? 1) ** ranks('fuelle', 'rate') *
      (rage ? (powers.furia?.haste ?? 1) ** ranks('furia', 'rate') : 1) *
      toll(g, 'moth', catalog) * (festive(g, 'haste') ? 0.65 : 1),
    count: ranks('abanico', 'count'),
    size: 1 + (powers.gotaza?.size || 0) * big,
    speed: base.speed * (form?.speed || 1) * (powers.gotaza?.slow ?? 1) ** big * toll(g, 'sun', catalog),
    // How far a drop flies in a run (the classic tower keeps its endless drop). A burst goes off at
    // its own range, which the sling also stretches. The lob, the boomerang and the pellets end on
    // their own and keep no range. The reach of a hero is that of its plain drop.
    range: !base.range || !g.offers || (form && !form.keeps.includes('range'))
      ? Infinity
      : ((form?.range ?? base.range + (catalog.heroes[g.hero].reach || 0)) + (powers.honda?.range || 0) * ranks('honda', 'range')) * (form?.reach || 1),
  }
}

// The figures of the llama for the pause, as it is now and as it would be with no power, form or
// motif: what each choice gave and took. Rounded as they are shown.
export function sheet(g, catalog = content) {
  const figures = (g) => {
    const hero = catalog.heroes[g.hero]
    const attack = arms(g, catalog)
    const form = catalog.forms?.[attack.form]
    const round = (x, n = 10) => Math.round(x * n) / n
    const rate = (form?.burst || 1) / attack.wait
    const drops = (1 + 2 * attack.count) * (form?.pellets || 1) * (form?.burst || 1)
    return {
      // Everything a llama deals in a second against a crowd, as an estimate: the drops, the eye's
      // third drop, the moth, the chain of the storm, the stars of the moon, the blast of a burst and
      // the reach of a lance. Without it the extras of the blanket and the forms never showed, only
      // what they cost.
      power: round(dps(g, catalog, attack, form, rate, drops)),
      extras: extras(g, form),
      damage: attack.damage,
      rate: round(rate, 100),
      // Cells a drop flies; one that ends on its own reads as the width of the tower.
      range: round(Math.min(attack.range, 16)),
      drops,
      shot: round(attack.speed),
      size: Math.round(attack.size * 100),
      run: round(hero.speed * legs(g, catalog)),
      jumps: airJumps(g, hero),
      shields: shields(g),
      harm: harm(g, catalog),
      blink: round(blink(g, catalog), 100),
      price: Math.round(100 * toll(g, 'thorn', catalog) * (catalog.heroes[g.hero]?.price || 1)),
      fine: fine(g, catalog),
    }
  }
  return { now: figures(g), bare: figures({ ...g, player: { ...g.player, slow: 0, rush: 0 }, powers: {}, form: null, weave: g.weave && { ...g.weave, sewn: [] } }) }
}
// The figures behind sheet().power. Shots against a crowd: a burst wounds some two foes, a lance
// goes through some two, the fan and the pellets count each drop. The eye adds one damage to one
// shot in three, the storm one wound per hit, the moth one wound each time it fires, the moon a pair
// of stars every couple of seconds, and the thorn and the ember a share of a wound per kill.
function dps(g, catalog, attack, form, rate, drops) {
  const crowd = form?.radius ? 2 : form?.pierce ? 1.8 : 1
  let hit = attack.damage + (has(g, 'eye') ? 1 / 3 : 0) + (has(g, 'storm') ? 1 : 0)
  let total = rate * drops * hit * crowd
  if (has(g, 'moth')) total += 1 / (linked(g, 'pollen') ? 0.5 : 0.85)
  if (has(g, 'moon')) total += 1
  if (has(g, 'thorn')) total += 0.6 * Math.min(1, rate)
  if (has(g, 'ember') || has(g, 'bell')) total += 0.4
  if (has(g, 'sun')) total += 0.25 * rate * drops * attack.damage
  return total
}
// How many sources of damage beyond the plain drop the llama carries: the motifs that wound and the form.
const extras = (g, form) => ['moth', 'storm', 'thorn', 'moon', 'eye', 'sun', 'ember', 'bell'].filter((key) => has(g, key)).length + (form ? 1 : 0)
// Figures where less is better.
export const worse = ['harm', 'price', 'fine']

// The twist of the stretch the llama is in, if any.
export function twist(g, catalog = content) {
  if (!g.twists || g.boss || g.inside !== undefined) return null
  const name = g.twists[zone(g, g.player.y)]
  return catalog.twists?.[name] ? name : null
}
// The event of the land underfoot: its kind, and whether it is about to happen ('warn') or
// happening ('on'). The clock of each run is offset by its seed. None in arenas or rooms.
export function omen(g, catalog = content) {
  if (!g.offers || !g.grounds || g.boss || g.inside !== undefined || g.status !== 'playing') return null
  const def = catalog.omens?.[g.grounds[zone(g, g.player.y)]]
  if (!def) return null
  const t = (g.elapsed + ((g.seed >>> 0) % 997) / 997 * def.every) % def.every
  const start = def.every - def.warn - def.last
  const phase = t >= start + def.warn ? 'on' : t >= start ? 'warn' : null
  return { ...def, phase, round: Math.floor((g.elapsed + ((g.seed >>> 0) % 997) / 997 * def.every) / def.every), left: phase === 'on' ? def.every - t : phase === 'warn' ? start + def.warn - t : 0 }
}
// What an event does once as it starts: embers, a bell, or coins.
function portent(g, emit, catalog) {
  const o = omen(g, catalog)
  if (o?.phase !== 'on' || g.omen === o.round + ':' + o.kind) return
  g.omen = o.round + ':' + o.kind
  const p = g.player
  if (o.kind === 'erupcion') {
    for (let i = 0; i < o.embers; i++) {
      const x = clamp(p.x + (i - (o.embers - 1) / 2) * 2.6 + Math.sin(o.round * 7 + i) * 0.8, 0.5, g.width - 0.5)
      g.shots.push({ type: 'blade', enemy: true, rain: true, x, y: g.camera + 15 + i * 1.2, vx: 0, vy: -o.speed, ttl: 3.5 })
    }
    emit('estallido')
  } else if (o.kind === 'campanada') {
    for (const e of g.enemies) if (e.y > g.camera - 1 && e.y < g.camera + 15) Object.assign(e, { delay: Math.max(e.delay || 0, o.stun), aim: 0 })
    g.toll = g.elapsed
    emit('tramo')
  } else if (o.kind === 'polen') {
    for (let i = 0; i < o.coins; i++) g.items.push({ x: clamp(p.x + (i - 1) * 2.2, 0.5, g.width - 0.5), y: p.y + 2.2 + i * 0.6 })
    rise(g, catalog)
  }
}
// Coins that fall from the sky bring the tide with them: it climbs from a little below for a
// while and then sinks. A llama that stands still to gather them is caught just as it ends; one
// that keeps climbing never sees it.
const surge = 14
function rise(g, catalog) {
  if (g.tide || g.boss || !catalog.twists?.marea || g.inside !== undefined) return
  // Always well below the llama, even at the foot of a stretch: a warning, not an ambush.
  g.tide = { tramo: g.tramo, y: g.player.y - 10, rest: 0, forced: true, until: g.elapsed + surge }
}
// The wind of a stretch comes in gusts with calm in between, one way and then the other.
// dir is where it blows now, next where the coming gust will, and soon that it is about to start.
export function wind(g, catalog = content) {
  const def = catalog.twists?.viento
  // A blizzard of the glacier blows one way for all its length, as its warning shows.
  const o = omen(g, catalog)
  if (o?.kind === 'ventisca' && o.phase) {
    const dir = o.round % 2 ? -1 : 1
    return { dir: o.phase === 'on' ? dir : 0, next: dir, soon: o.phase === 'warn', push: o.push * fierce(g, catalog) }
  }
  if (!def || twist(g, catalog) !== 'viento') return { dir: 0, next: 0, soon: false, push: 0 }
  const period = def.calm + def.blow
  const turn = Math.floor(g.elapsed / period)
  const phase = g.elapsed - turn * period
  const next = turn % 2 ? -1 : 1
  return { dir: phase >= def.calm ? next : 0, next, soon: phase < def.calm && phase >= def.calm - def.warn, push: def.push * fierce(g, catalog) }
}
// How far the llama sees in the dark, in cells. Infinity where there is light.
export function sight(g, catalog = content) {
  const o = omen(g, catalog)
  if (o?.kind === 'apagon' && o.phase === 'on') return o.sight
  if (twist(g, catalog) !== 'oscuro') return Infinity
  const def = catalog.twists.oscuro
  return Math.max(def.least, def.sight / fierce(g, catalog))
}

// World units are cells, measured from the bottom left. Actors stand at (x,y).
function scene({ rows, background }, catalog) {
  const width = rows?.[0]?.length ?? 0
  if (width < 16 || rows.some((row) => row.length !== width)) throw Error('Invalid map dimensions')
  const grounded = (key) => catalog.enemies[key]?.onPlatform
  const floors = [],
    enemies = [],
    items = []
  let chest,
    goal = 0
  rows.forEach((row, y) => {
    const spans = platforms(row, grounded)
    floors[y + 1] = spans
    for (let i = 0; i < row.length; i++) {
      const x = i + 0.5
      const type = row[i],
        def = catalog.enemies[type]
      if (def) {
        let min = 0.36,
          max = width - 0.36
        if (def.onPlatform) {
          const [left, right] = spans.find(([a, b]) => a < x && x < b)
          // Split shared ledges halfway between neighboring patrols.
          let prev = i - 1,
            next = i + 1
          while (prev >= left && !grounded(row[prev])) prev--
          while (next < right && !grounded(row[next])) next++
          min = prev >= left ? (prev + i + 1) / 2 + 0.31 : left + 0.36
          max = next < right ? (next + i + 1) / 2 - 0.31 : right - 0.36
        }
        enemies.push({
          type,
          x,
          y: y + (def.onPlatform ? 1 : 0),
          hp: def.health,
          min,
          max,
          dir: -1,
          delay: 0,
          aim: 0,
        })
      }
      if (row[i] === 'o' || row[i] === '+') {
        items.push({ x, y: y + 0.55, heart: row[i] === '+' })
        if (row[i] === 'o') goal++
      }
      if (row[i] === 'C') chest = { x, y }
    }
  })
  return {
    floors,
    enemies,
    items,
    chest,
    goal,
    shots: [],
    camera: 0,
    cameraX: 0,
    width,
    height: rows.length,
    background,
  }
}

// State of the air jump and the dash. Saves from before these moves take the same defaults.
// air counts the jumps spent since the last landing, dash is the time left of a burst and
// recharge the wait for the next one. action and since name the clip of a move and its start.
const moves = { air: 0, dash: 0, recharge: 0, jumpHeld: false, dashHeld: false, action: null, since: 0 }

function player(hp, x = 0.75, y = 0) {
  return {
    hp,
    x,
    y,
    dir: 1,
    vy: 0,
    vx: 0,
    grounded: true,
    immune: 0,
    grace: 0.09,
    buffer: 0,
    cooldown: 0,
    shield: 0,
    ...moves,
  }
}

// A level without rows of its own takes them from built, the result of the tower generator.
export function newGame(mode, level = 'tower', hero = 'llama', catalog = content, built) {
  const custom = Array.isArray(level) && level !== tower
  const levelId = Array.isArray(level) ? 'tower' : level
  const definition = catalog.levels[levelId]
  if (!definition || !catalog.heroes[hero] || !modes[mode]) throw Error('Unknown game configuration')
  const rows = custom ? level : (definition.rows ?? built?.rows)
  const g = {
    mode,
    custom,
    levelId,
    hero,
    ...scene({ ...definition, rows }, catalog),
    player: player(modes[mode], ...definition.spawn),
    elapsed: 0,
    coins: 0,
    kills: 0,
    status: 'playing',
    boss: null,
  }
  if (!custom && definition.goal !== undefined) g.goal = Math.min(g.goal, definition.goal)
  if (!definition.rows && built) {
    Object.assign(g, { seed: built.seed, generator: built.version, offers: built.offers, loop: built.loop || 0 })
    Object.assign(g, { tramo: 0, powers: {}, picks: [], offered: 0, earned: 0, twists: [...(built.twists || [])] })
    const tough = (1 + g.loop * catalog.loops.health) * steep(g, catalog, 'health')
    for (const e of g.enemies) {
      // The frail pests stay frail: the higher towers do not toughen them.
      const def = catalog.enemies[e.type]
      e.vitality = e.hp = def.frail ? e.hp : Math.round((def.runHealth ?? e.hp) * tough)
    }
    mark(g, catalog)
    g.rooms = sideRooms(g, catalog)
    excursions(g)
    // The environment of each stretch, for its tiles and for what its floor does.
    if (built.tramos) {
      g.grounds = built.tramos.map((tramo) => tramo.family)
      const stretch = g.height / g.grounds.length
      g.tiles = g.grounds.map((name, i) => ({ from: stretch * i, sprite: name + '-anim', frames: 4 }))
    }
    g.twists.forEach((_, tramo) => unfold(g, tramo, catalog))
  }
  follow(g)
  return g
}

// Each tower after the first gives more of its enemies a mark, drawn from the seed of the run.
function mark(g, catalog) {
  const { mods, modded } = catalog
  if (!mods || !modded || !g.loop) return
  const kinds = Object.keys(mods)
  const rnd = random((g.seed ^ Math.imul(g.loop + 1, 0x2c1b3c6d) ^ 0x6d0d5) >>> 0)
  const chance = Math.min(modded.most, modded.chance * g.loop)
  const second = Math.max(0, modded.second * (g.loop - modded.twice + 1))
  for (const e of g.enemies) {
    // Introduce marks gradually in tower two, when the bestiary also changes.
    const ramp = g.loop === 1 ? Math.min(1, zone(g, e.y) / 2) : 1
    const roll = rnd()
    if (roll >= chance) continue
    const picked = [kinds[Math.floor(rnd() * kinds.length)]]
    if (rnd() < second) {
      const other = kinds.filter((k) => k !== picked[0])
      picked.push(other[Math.floor(rnd() * other.length)])
    }
    // Keep the random stream for the rest of the tower stable.
    if (roll >= chance * ramp) continue
    e.mods = picked
    for (const name of picked) {
      const def = mods[name]
      if (name === 'blindado') e.vitality = e.hp = Math.ceil(e.hp * def.health)
      if (name === 'dorado') e.vitality = e.hp = e.hp + def.health
    }
  }
}
const marked = (e, name) => !!e.mods?.includes(name)

// Restore the saved geometry in place, even if the generator has changed.
export function restore(g, catalog = content) {
  const legacy = g.offers && g.rooms === undefined && g.inside === undefined
  if (g.offers && !legacy && !Array.isArray(g.rooms)) return null
  if (g.inside !== undefined && (!roomAt(g)?.opened || !Number.isFinite(g.entered))) return null
  g.levelId ??= 'tower'
  g.hero ??= 'llama'
  const def = catalog.levels[g.levelId]
  if (!def || !catalog.heroes[g.hero]) return null
  g.width ??= 16
  g.height ??= g.floors.length - 1
  g.cameraX ??= 0
  g.background ??= g.boss ? def.finale.background : def.background
  if (g.boss) {
    g.boss.type ??= def.finale.boss
    if (!catalog.bosses[g.boss.type]) return null
    g.boss.max ??= catalog.bosses[g.boss.type].health
    g.boss.rage ??= catalog.bosses[g.boss.type].rageAt
  }
  for (const e of g.enemies) {
    if (!e) return null
    e.type ??= 'E'
    if (!catalog.enemies[e.type]) return null
    e.hp ??= 1
  }
  for (const s of g.shots) {
    if (!s) return null
    s.type ??= s.enemy ? (g.boss ? 'volley' : 'blade') : 'drop'
    if (!catalog.attacks[s.type]) return null
  }
  for (const key in moves) g.player[key] ??= moves[key]
  g.player.shield ??= 0
  if (g.offers) {
    g.tramo ??= 0
    g.powers ??= {}
    g.picks ??= []
    g.offered ??= 0
    g.loop ??= 0
    g.twists ??= []
    g.earned ??= g.coins
    if (legacy) {
      // Retire old main-path shop stock, keeping choices already bought and outstanding dares.
      g.picks = g.picks.filter(o => o.pay === 'reto')
      g.rooms = g.boss ? [] : sideRooms(g, catalog).filter(room => room.tramo > g.tramo)
    }
    if (!g.boss && !g.festival) {
      excursions(g)
      if (g.festival.y < g.player.y) g.festival.left = 0
    }
  }
  return g
}

function follow(g) {
  const { x, y } = g.player
  g.cameraX = clamp(x - 8, 0, g.width - 16)
  if (!g.boss) g.camera = Math.max(0, clamp(g.camera, y - 8, y - 3.2))
}

function enterArena(g, emit, catalog) {
  // The dare of the last stretch pays at the chest, and its tide stays below.
  if (g.dare) prize(g, emit, catalog)
  delete g.tide
  delete g.stitch
  delete g.pulses
  delete g.fallen
  const finale = catalog.levels[g.levelId].finale
  // Each tower of a run after the first has a guardian of its own.
  const type = catalog.bosses[g.guardian] ? g.guardian : finale.boss
  const def = catalog.bosses[type]
  const [x, y] = finale.position
  // A new guardian already counts the tower it first appears in.
  const tough = (1 + Math.max(0, cycle(g) - (def.brain ? 1 : 0)) * (catalog.loops?.boss || 0)) * steep(g, catalog, 'health')
  // The tale may put one of the new guardians on the first tower: there it is gentler, with less
  // health and longer pauses between its attacks.
  const first = def.brain && !cycle(g) ? catalog.loops?.first : null
  const boss = {
    type,
    x,
    y,
    dir: -1,
    hp: Math.round(def.health * tough * (first?.health ?? 1)),
    max: Math.round(def.health * tough * (first?.health ?? 1)),
    rage: Math.round(def.rageAt * tough * (first?.health ?? 1)),
    ...(first ? { calm: first.calm } : {}),
    vy: 0,
    jump: def.interval,
    delay: def.brain ? def.interval * (first?.calm ?? 1) : catalog.attacks[def.attack].cooldown,
    pattern: 0,
    hit: 0,
  }
  hook(def, 'start')?.(boss, def)
  // The choices of a run come along, with the shield ready again. The offers left behind do not.
  Object.assign(g, scene(finale, catalog), {
    goal: g.goal,
    player: { ...player(g.player.hp, ...finale.spawn), shield: shields(g) },
    boss,
  })
  if (g.picks) g.picks = []
  if (g.rooms) g.rooms = []
  delete g.sanctum
  delete g.festival
  follow(g)
  emit('boss')
}

function fire(g, actor, id, dir, catalog, emit) {
  const attack = catalog.attacks[id]
  const index = actor.pattern ?? 0
  for (const height of attack.pattern[index]) {
    const shot = {
      type: id,
      enemy: actor !== g.player,
      x: actor.x + dir * attack.offset,
      y: actor.y + height,
      vx: dir * attack.speed,
    }
    hook(attack, 'launch')?.(shot, actor, g)
    g.shots.push(shot)
  }
  actor.pattern = (index + 1) % attack.pattern.length
  if (attack.sound) emit(attack.sound)
}

// Share of the jump that a heavy or a floaty curse leaves.
const lift = (p, catalog) => (p.heavy > 0 ? catalog.effects.heavy.jump : 1) * (p.drift > 0 ? catalog.effects.drift.jump : 1)

// A sting of poison, or a sip of a mosquito: a share of a life, without blinking.
function sting(g, emit, catalog, source = 'veneno') {
  const p = g.player
  p.hp = Math.max(0, p.hp - catalog.effects.chip[source])
  g.hazardHit = { at: g.elapsed, source }
  emit('hit')
  if (p.hp <= 0) {
    g.cause = source
    g.status = 'dead'
    emit('death')
  }
}

function hurt(g, emit, catalog, source, cause = source) {
  const p = g.player
  if (p.immune > 0) return
  p.immune = blink(g, catalog)
  if (source) g.hazardHit = { at: g.elapsed, source }
  if (p.shield > 0) {
    p.shield--
    p.broke = g.elapsed
    emit('escudo')
    return
  }
  p.hp = Math.max(0, p.hp - (catalog.effects?.chip?.[source] ?? harm(g, catalog)))
  // A hit also costs coins with the bell or the usurer, and the captive cloud stuns the llama.
  const lost = Math.min(g.coins, fine(g, catalog))
  if (lost) {
    g.coins -= lost
    g.fined = (g.fined || 0) + lost
  }
  if (has(g, 'storm')) p.cooldown = Math.max(p.cooldown, catalog.costs?.storm ?? 0)
  emit('hit')
  if (p.hp <= 0) {
    g.cause = g.boss?.type || cause || 'shot'
    g.status = 'dead'
    emit('death')
  }
}

// Test every surface crossed during descent, including fast falls through thin tiles.
function gravity(g, actor, radius, fall = 1, weight = 1) {
  const oldY = actor.y
  // A floor may lighten the way down. The way up, and so the height of a jump, stays the same.
  // A floaty curse lightens both ways.
  const pull = (actor.vy <= 0 ? fall : 1) * weight
  actor.vy = Math.max(-27 * pull, actor.vy - 53 * pull * dt)
  actor.y += actor.vy * dt
  if (actor.vy > 0) return false
  for (let y = Math.floor(oldY); y >= actor.y; y--) {
    if (y === 0 || g.floors[y]?.some(([a, b]) => actor.x + radius > a && actor.x - radius < b)) {
      actor.y = y
      actor.vy = 0
      return true
    }
  }
  return false
}

// Jumps allowed in the air before landing. A power adds its own to those of the hero here.
export const airJumps = (g, hero) => (hero.airJumps || 0) + rank(g, 'alas')

// Standing exactly on the ground or on a ledge, for a move that skips gravity.
const supported = (g, actor, radius) =>
  actor.y === 0 || !!g.floors[actor.y]?.some(([a, b]) => actor.x + radius > a && actor.x - radius < b)

function move(g, input, emit, catalog) {
  const hero = catalog.heroes[g.hero]
  const p = g.player
  const pose = (action) => Object.assign(p, { action, since: g.elapsed })
  p.immune -= dt
  // Remaining times pause with the tower, including while visiting a shop.
  for (const key of ['slow', 'rush', 'heavy', 'drift']) if (p[key] && (p[key] -= dt) <= 0) delete p[key]
  if (p.poison) {
    const venom = catalog.effects.poison
    p.poison -= dt
    // A sting of the poison ignores the blink after a hit, and shields do not stop it.
    // A millionth of a second absorbs the rounding of the clock, so the last sting falls with the end.
    if ((p.sting = (p.sting ?? venom.every) - dt) <= 1e-6) {
      p.sting += venom.every
      sting(g, emit, catalog)
      if (g.status !== 'playing') return
    }
    if (p.poison <= 1e-6) delete p.poison, delete p.sting
  }
  p.cooldown -= dt
  p.recharge -= dt
  // The air jump and the dash need a new press. A held jump stays the buffered ground jump.
  const jump = input.jump && !p.jumpHeld,
    dash = input.dash && !p.dashHeld
  p.jumpHeld = !!input.jump
  p.dashHeld = !!input.dash
  if (p.grounded) p.air = 0
  p.grace = p.grounded ? 0.09 : p.grace - dt
  p.buffer = input.jump ? 0.12 : p.buffer - dt
  const ground = p.buffer > 0 && p.grace > 0
  const airborne = !p.grounded
  const leap = ground || (jump && p.air < airJumps(g, hero))
  if (leap) {
    // A real take-off shakes the live ember loose at the launch point.
    for (const shot of g.shots) if (shot.attached) shot.attached = false
    // Any jump cuts a burst short.
    p.vy = hero.jump * lift(p, catalog)
    p.leap = g.elapsed
    p.grace = p.buffer = p.dash = 0
    if (ground) p.action = null
    else {
      p.air++
      pose('double')
    }
    if (has(g, 'moon')) {
      for (const dir of [-1, 1]) g.shots.push({ type: 'drop', enemy: false, thread: 'moon', x: p.x, y: p.y + 1, vx: dir * 7, vy: 19, ttl: 0.48, ...(linked(g, 'stars') ? { damage: 2 } : {}) })
    }
    emit('salto')
  }
  let burst = !!hero.dash && p.dash > 0
  if (!burst) {
    const soil = (p.grounded && terrain(g, catalog)) || {}
    const want = (Number(!!input.right) - Number(!!input.left)) * hero.speed * (soil.speed || 1) * legs(g, catalog)
    if (soil.slide) {
      // On ice the llama gathers speed and stops little by little. In the air it steers as always.
      const top = hero.speed * legs(g, catalog)
      const change = (top / (soil.slide * harsh(g, catalog))) * dt
      p.vx = clamp(p.vx, -top, top)
      p.vx += clamp(want - p.vx, -change, change)
    } else p.vx = want
    if (want) p.dir = Math.sign(want)
    if (dash && hero.dash && !leap && p.recharge <= 0) {
      burst = true
      p.dash = hero.dash.time
      p.recharge = hero.dash.cooldown
      pose('dash')
      emit('dash')
    }
  }
  if (burst) {
    // A burst keeps its direction and flies level: gravity waits, so it crosses no surface,
    // and the fall starts again from rest.
    p.dash -= dt
    p.vx = p.dir * hero.dash.speed
    p.vy = 0
  }
  // A gust carries the llama while it is in the air. On the ground it holds.
  const air = wind(g, catalog)
  const drift = air.dir && !p.grounded && !burst ? air.dir * air.push : 0
  p.x = clamp(p.x + (p.vx + drift) * dt, 0.5, g.width - 0.5)
  const floor = terrain(g, catalog)
  p.grounded = burst ? supported(g, p, hero.radius) : gravity(g, p, hero.radius, floor?.fall, p.drift > 0 ? catalog.effects.drift.weight : 1)
  if (airborne && p.grounded && has(g, 'bell') && !(p.bell > g.elapsed)) {
    p.bell = g.elapsed + 0.85
    pulse(g, p.x, p.y + 0.5, 'bell', linked(g, 'echo') ? 4.5 : 3.2, emit, catalog)
  }
  // Hot ground hurts a llama that stands still on it for too long. A step to the side is enough.
  if (floor?.burn && p.grounded && !p.vx) {
    p.still = (p.still || 0) + dt
    if (p.still >= floor.burn / harsh(g, catalog)) {
      p.still = 0
      emit('quema')
      hurt(g, emit, catalog, null, 'quema')
    }
  } else if (p.still) p.still = 0
  // The pose of a move lasts as long as its clip. Landing folds the wings.
  const clip = catalog.skins[hero.skin]?.clips[p.action]
  const over = !clip || (g.elapsed - p.since) * (clip.fps || 1) >= clip.frames.length
  if (p.action && (over || (p.grounded && p.action === 'double'))) p.action = null
  // The bellows heat up with every shot and cool down while the llama holds its fire.
  if (p.heat && !input.fire) p.heat = Math.max(0, p.heat - (catalog.powers?.fuelle?.fade || 0) * dt)
  // The rest of a volley goes out on its own, gap seconds apart.
  if (p.burst > 0 && g.elapsed >= p.burstAt) {
    p.burst--
    p.burstAt = g.elapsed + (catalog.forms?.[g.form]?.gap || 0)
    shoot(g, input, emit, catalog)
  }
  if (input.fire && p.cooldown <= 0) {
    const attack = shoot(g, input, emit, catalog)
    const form = catalog.forms?.[attack.form]
    p.cooldown = attack.wait
    if (form?.burst) Object.assign(p, { burst: form.burst - 1, burstAt: g.elapsed + form.gap })
    const bellows = catalog.powers?.fuelle
    if (rank(g, 'fuelle') && (!form || form.keeps.includes('rate')) && (p.heat = (p.heat || 0) + 1) >= bellows.heat) {
      p.heat = 0
      p.cooldown = Math.max(p.cooldown, bellows.cool)
      p.overheat = g.elapsed
      emit('quema')
    }
    if (has(g, 'moth') && !(p.moth > g.elapsed)) {
      const pet = moth(p, g.elapsed)
      // The moth fires where the llama looks, not wherever a foe happens to be.
      const look = input.aimX || input.aimY ? Math.atan2(input.aimY || 0, input.aimX || 0) : p.dir > 0 ? 0 : Math.PI
      const aim = ahead(g, pet.x, pet.y, look, 9, 0.6)
      if (aim) {
        const shot = { ...pet, type: 'drop', enemy: false, thread: 'moth', ttl: 0.85, damage: 1 }
        steer(shot, aim, 15)
        g.shots.push(shot)
        p.moth = g.elapsed + (linked(g, 'pollen') ? 0.5 : 0.85)
      }
    }
  }
  follow(g)
}

// One discharge of the llama, as its powers and its form leave it. Returns the figures of the attack.
function shoot(g, input, emit, catalog) {
  const hero = catalog.heroes[g.hero]
  const p = g.player
  const attack = arms(g, catalog)
  const form = catalog.forms?.[attack.form]
  const first = g.shots.length
  // The aim may be one of eight keys or any angle of a stick: the drops leave on the side it points to.
  const facing = Math.sign(input.aimX || 0) || p.dir
  const manual = input.aimX || input.aimY
  const target = !manual && input.assist && !form?.rise && nearest(g, p.x, p.y + 1, 5.5, facing)
  const eye = has(g, 'eye') && ((p.focus = (p.focus || 0) + 1) % 3 === 1)
  fire(g, p, hero.attack, facing, catalog, emit)
  for (const shot of g.shots.slice(first)) {
    shot.vx = facing * attack.speed
    if (manual) {
      shot.x = p.x + (input.aimX || 0) / Math.hypot(input.aimX || 0, input.aimY || 0) * catalog.attacks[hero.attack].offset
      steer(shot, { x: shot.x + (input.aimX || 0), y: shot.y + (input.aimY || 0) }, attack.speed)
    } else if (target) steer(shot, target, attack.speed)
    if (eye) shot.thread = 'eye'
    if (attack.range < Infinity) shot.range = attack.range
    if (attack.damage > 1) shot.damage = attack.damage
    if (eye) shot.damage = attack.damage + 1
    if (attack.size > 1) shot.size = attack.size
    if (!form) continue
    shot.form = attack.form
    // A burst remembers where it left, a lob starts upwards and a lance tells its wounds apart.
    if (form.range) shot.from = shot.x
    if (form.rise) shot.vy = (shot.vy || 0) + form.rise
    if (form.pierce) shot.mark = p.marks = (p.marks || 0) + 1
  }
  fan(g, first, attack.count, catalog)
  if (form?.pellets) spray(g, first, form)
  return attack
}

// Shot spreads each drop into small pellets that fly a short way. The whole discharge shares a
// number, so that a guardian takes one wound from it.
function spray(g, first, form) {
  const p = g.player
  p.volley = (p.volley || 0) + 1
  for (const shot of g.shots.splice(first)) {
    for (let k = 0; k < form.pellets; k++) {
      const a = (k / (form.pellets - 1) - 0.5) * 2 * form.spread
      const vy = shot.vy || 0
      const [c, s] = [Math.cos(a), Math.sin(a)]
      g.shots.push({ ...shot, vx: shot.vx * c - vy * s, vy: shot.vx * s + vy * c, ttl: form.life, size: 0.7, volley: p.volley })
    }
  }
}

// Each rank of the fan adds a pair of leaning copies to every shot just fired.
// The whole discharge shares a number, so that the boss takes one wound from it.
function fan(g, first, n, catalog) {
  if (!n) return
  const p = g.player
  p.volley = (p.volley || 0) + 1
  for (const shot of g.shots.slice(first)) {
    shot.volley = p.volley
    for (let k = 1; k <= n; k++)
      for (const side of [1, -1]) {
        const tilt = side * k * catalog.powers.abanico.lean
        const rise = shot.vy || 0
        const vx = shot.form === 'arco' ? shot.vx : shot.vx - tilt * rise * Math.sign(shot.vx || 1)
        g.shots.push({ ...shot, vx, vy: rise + tilt * Math.abs(shot.vx) })
      }
  }
}

const mulberry = (seed) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// What an offer asks for: coins for a power or a heart, lives for a pact.
function price(g, pick, catalog) {
  return pick.pay === 'lives' ? catalog.shop.pact.lives + Math.floor(cycle(g) / 2) : cost(g, pick.power, catalog)
}
// Prices follow the ranks. An offer of a power that reached its top rank elsewhere turns into hearts.
// So does the form the llama already carries. The prize of a dare turns into coins instead.
function reprice(g, catalog) {
  for (const pick of g.picks) {
    const owned = spent(g, pick.power, catalog)
    if (pick.pay === 'reto') {
      if (owned) pick.power = 'bolsa'
      continue
    }
    if (owned) Object.assign(pick, { power: 'corazon', pay: 'coins' })
    pick.price = price(g, pick, catalog)
  }
}
// Nothing left to gain from a power: it is at its top rank, or it is the form in use.
function spent(g, power, catalog) {
  const def = catalog.powers[power]
  return def ? rank(g, power) >= def.max : !!catalog.forms?.[power] && g.form === power
}
// What may still be offered: powers below their top rank and the forms the llama does not carry.
// A power with a tower of its own is sold from that tower on.
const open = (g, catalog) =>
  [...Object.keys(catalog.powers), ...Object.keys(catalog.forms || {})].filter(
    (name) => !spent(g, name, catalog) && !(catalog.powers[name]?.from > cycle(g) + 1),
  )

// Use a separate stream for each stretch so exploring never rerolls the tower.
const offerKey = (g, tramo) => tramo + 1 + 16 * cycle(g)
function dareRoll(g, tramo, catalog) {
  const def = catalog.dares
  if (!def || !catalog.twists || g.twists[tramo]) return
  const next = mulberry(g.seed ^ Math.imul(offerKey(g, tramo), 0x85ebca6b))
  if (cycle(g) ? next() < def.chance : tramo === def.first) return next
}

// Only open passages from real, unoccupied ledges touching the wall. Keep
// the main route intact and leave space on both sides of each transition.
function sideRooms(g, catalog) {
  if (!g.offers || g.offers.length < 2) return []
  const next = mulberry(g.seed ^ Math.imul(cycle(g) + 1, 0x67f385b1))
  const draw = (list) => list.splice(Math.floor(next() * list.length), 1)[0]
  const occupied = new Set(g.enemies.map((e) => e.y))
  const options = []
  for (const { tramo, y: start } of g.offers) {
    if ((!cycle(g) && tramo < catalog.shop.from) || dareRoll(g, tramo, catalog)) continue
    const ledges = []
    const end = (tramo + 1) * g.height / g.offers.length
    for (let y = start + 8; y < end - 7; y++) {
      if (occupied.has(y)) continue
      for (const [a, b] of g.floors[y] || []) {
        if (a === 0 || b === g.width) ledges.push({ tramo, y, side: a === 0 ? -1 : 1 })
      }
    }
    if (ledges.length) options.push(ledges)
  }
  // Exceptionally a tower has no empty edge in those stretches. Extend
  // the nearer end of one safe landing so there is always a way in.
  if (!options.length) {
    const offer = g.offers.find(o => o.tramo >= catalog.shop.from && !dareRoll(g, o.tramo, catalog)) || g.offers[0]
    const { tramo, y } = offer
    const span = g.floors[y]?.find(([a,b]) => a <= offer.x[0] && b > offer.x[0])
    if (!span) return []
    const side = span[0] < g.width - span[1] ? -1 : 1
    span[side < 0 ? 0 : 1] = side < 0 ? 0 : g.width
    options.push([{ tramo, y, side }])
  }
  const kinds = ['free', 'coins', 'lives', 'secret']
  const count = options.length > 1 && next() < 0.65 ? 2 : 1
  const rooms = []
  while (rooms.length < count) {
    const door = draw(draw(options))
    const kind = draw(kinds)
    const price = kind === 'coins' ? catalog.shop.entry : kind === 'lives' ? 1 : 0
    rooms.push({ ...door, kind, price, opened: false, hold: 0 })
  }
  if (!g.loop && rooms.length === 1 && rooms[0].kind === 'secret') rooms[0].kind = 'free'
  return rooms.sort((a, b) => a.y - b.y)
}

function dare(g, offer, catalog) {
  const def = catalog.dares
  const next = dareRoll(g, offer.tramo, catalog)
  if (!next) return
  const draw = (list) => list.splice(Math.floor(next() * list.length), 1)[0]
  const twists = Object.keys(catalog.twists)
  const powers = open(g, catalog)
  const plain = ['corazon', 'bolsa']
  for (const x of offer.x) {
    const power = powers.length && next() < def.power ? draw(powers) : draw(plain)
    g.picks.push({ tramo: offer.tramo, x, y: offer.y + 0.55, power, twist: draw(twists), pay: 'reto', price: 0, hold: 0 })
  }
}

// A twist takes hold of its stretch: its enemies toughen, or the tide gathers below it.
function unfold(g, tramo, catalog) {
  const def = catalog.twists?.[g.twists[tramo]]
  if (!def) return
  if (def.health)
    for (const e of g.enemies)
      if (!e.elite && zone(g, e.y) === tramo) {
        e.elite = true
        e.vitality = Math.round((e.vitality ?? e.hp) * def.health)
        e.hp = Math.round(e.hp * def.health)
      }
  if (def.lead && tramo === g.tramo && !g.boss) g.tide = { tramo, y: (tramo * g.height) / g.offers.length - def.lead, rest: 0 }
}

// The tide of a stretch climbs behind the llama and stops at the foot of the next one. It takes
// the enemies it covers. A llama it catches is hurt and thrown upwards, and the tide rests a while.
function flood(g, emit, catalog) {
  const tide = g.tide
  if (!tide) return
  // A tide brought by falling coins climbs as that of the twist does.
  const def = tide.forced ? catalog.twists.marea : catalog.twists[g.twists[tide.tramo]]
  const p = g.player
  if (!def?.lead || g.tramo > tide.tramo || (tide.forced && g.elapsed > tide.until)) {
    // The stretch is behind: the tide sinks out of sight.
    tide.y -= 8 * dt
    if (tide.y < g.camera - 2) delete g.tide
    return
  }
  if (tide.rest > 0) tide.rest -= dt
  else tide.y = Math.min(((tide.tramo + 1) * g.height) / g.offers.length - 1, tide.y + def.speed * fierce(g, catalog) * dt)
  for (let i = g.enemies.length - 1; i >= 0; i--) if (g.enemies[i].y < tide.y - 1.5) g.enemies.splice(i, 1)
  if (p.y >= tide.y - 0.3) return
  hurt(g, emit, catalog, null, 'marea')
  if (g.status !== 'playing') return
  Object.assign(p, { y: tide.y, vy: catalog.heroes[g.hero].jump * def.toss, grounded: false, air: 0, dash: 0 })
  tide.rest = def.rest
  emit('marea')
}

// A power, a form, hearts or a bag of coins reach the run, bought or won.
function gain(g, power, catalog) {
  const p = g.player
  // The ember of the hearth burns a life of every heart bought.
  if (power === 'corazon') heal(g, hearty(g, catalog), catalog)
  else if (power === 'bolsa') {
    const coins = catalog.dares.purse * (cycle(g) + 1)
    g.coins += coins
    g.earned += coins
  } else if (catalog.forms?.[power]) g.form = power
  else g.powers[power] = rank(g, power) + 1
  if (power === 'escudo' || power === 'coraza') p.shield = shields(g)
}

// The prize of a dare, once its stretch is behind. A power that reached its top on the way, or
// the form already in use, turns into coins.
function prize(g, emit, catalog) {
  const full = g.dare.power === 'corazon' && g.player.hp >= most(g, catalog)
  const power = full || spent(g, g.dare.power, catalog) ? 'bolsa' : g.dare.power
  g.prize = { power, twist: g.dare.twist, at: g.elapsed }
  if (catalog.forms?.[power] && g.form) g.prize.instead = g.form
  delete g.dare
  gain(g, power, catalog)
  reprice(g, catalog)
  emit('premio')
}

// A shop is stocked on discovery. Leaving without buying keeps both offers.
function stock(g, room, catalog) {
  const shop = catalog.shop
  const key = offerKey(g, room.tramo) + (room.rerolled ? 0x10000 : 0)
  const center = room.side < 0 ? -9 : g.width + 9
  const next = mulberry((g.seed ^ Math.imul(key, 0x9e3779b1)) >>> 0)
  const left = open(g, catalog).filter(k => !room.retired?.includes(k))
  const draw = () => (left.length ? left.splice(Math.floor(next() * left.length), 1)[0] : 'corazon')
  const pair = [{ power: draw() }, { power: next() < shop.heart.chance ? 'corazon' : draw() }]
  if (next() < shop.pact.chance && pair[0].power !== 'corazon') pair[0].pay = 'lives'
  if (next() < 0.5) pair.reverse()
  pair.forEach(({ power, pay = 'coins' }, i) =>
    g.picks.push({ tramo: room.tramo, x: center + (i ? 2.5 : -2.5), y: room.y + 0.55, power, pay, price: 0, hold: 0 }),
  )
  reprice(g, catalog)
}

export function reroll(g, catalog = content) {
  if (!canReroll(g) || g.coins < rerollCost(g)) return false
  const room = roomAt(g)
  g.coins -= rerollCost(g)
  room.rerolled = true
  room.retired = g.picks.filter(o => o.tramo === room.tramo).map(o => o.power)
  g.picks = g.picks.filter(o => o.tramo !== room.tramo)
  stock(g, room, catalog)
  return true
}

export function takeGift(g, catalog = content) {
  if (g.inside !== 'sanctum' || !g.sanctum.pending || g.sanctum.used) return false
  const { power, coins, lives } = gift(g, catalog)
  if (g.coins < coins || g.player.hp <= lives || (power === 'corazon' && g.player.hp >= most(g, catalog))) return false
  g.coins -= coins
  g.player.hp -= lives
  gain(g, power, catalog)
  reprice(g, catalog)
  Object.assign(g.sanctum, { used: true, pending: false })
  return true
}

function buy(g, pick, emit, catalog) {
  const p = g.player
  // One or the other: the offer left behind goes with the purchase.
  const other = g.picks.find((o) => o.tramo === pick.tramo && o !== pick)
  g.picks = g.picks.filter((o) => o.tramo !== pick.tramo)
  g.picked = { power: pick.power, pay: pick.pay, price: pick.price, x: pick.x, y: pick.y, at: g.elapsed }
  if (other) g.picked.other = { x: other.x, y: other.y }
  if (pick.pay === 'reto') {
    // A dare taken: its twist falls on this stretch and the prize waits at the end of it.
    g.twists[pick.tramo] = pick.twist
    g.dare = { tramo: pick.tramo, twist: pick.twist, power: pick.power }
    g.picked.twist = pick.twist
    unfold(g, pick.tramo, catalog)
    emit('reto')
    return
  }
  if (pick.pay === 'lives') p.hp -= pick.price
  else g.coins -= pick.price
  // A new form takes the place of the one in use.
  if (catalog.forms?.[pick.power] && g.form) g.picked.instead = g.form
  gain(g, pick.power, catalog)
  reprice(g, catalog)
  emit('poder')
}

// Deal the banners independently of the passages along the walls.
function climb(g, emit, catalog) {
  const p = g.player
  const tramo = Math.min(g.offers.length - 1, Math.floor((p.y * g.offers.length) / g.height))
  if (tramo > g.tramo) {
    g.tramo = tramo
    p.shield = shields(g)
    if (g.dare && g.dare.tramo < tramo) prize(g, emit, catalog)
    unfold(g, tramo, catalog)
    emit('tramo')
  }
  while (g.offered < g.offers.length && g.offers[g.offered].y <= g.camera + 18) {
    const offer = g.offers[g.offered++]
    if (!g.rooms.some(room => room.tramo === offer.tramo)) dare(g, offer, catalog)
  }
  browse(g, emit, catalog)
  flood(g, emit, catalog)
}

function browse(g, emit, catalog) {
  const p = g.player
  for (const pick of g.picks) {
    const inPlace = pick.pay === 'reto' ? g.inside === undefined : g.rooms[g.inside]?.tramo === pick.tramo
    const on = inPlace && p.grounded && Math.abs(pick.x - p.x) <= 0.81 && pick.y >= p.y - 0.37 && pick.y <= p.y + 1.65
    if (!on) {
      pick.hold = 0
      delete pick.told
      continue
    }
    // Hearts are not sold to a llama whose lives are full: it stands on them and nothing happens.
    if (pick.power === 'corazon' && pick.pay === 'coins' && p.hp >= most(g, catalog)) {
      pick.hold = 0
      continue
    }
    // A dare is free, and a pact never takes the last life.
    const can = pick.pay === 'reto' || (pick.pay === 'lives' ? p.hp > pick.price : g.coins >= pick.price)
    if (!can) {
      if (!pick.told) {
        pick.told = true
        g.denied = { power: pick.power, pay: pick.pay, price: pick.price, at: g.elapsed }
        emit('caro')
      }
      continue
    }
    // Walking past buys nothing: the llama has to stand on the offer.
    pick.hold = Math.abs(p.vx) < 0.01 ? pick.hold + dt : 0
    if (pick.hold >= catalog.shop.hold) {
      buy(g, pick, emit, catalog)
      break
    }
  }
}

// Lean against the jamb deliberately. Sliding on ice or brushing it in
// midair cannot spend a life. A discovered passage stays open both ways.
const threshold = (g, room) => room.side < 0 ? 0.5 : g.width - 0.5
const direction = input => Number(!!input.right) - Number(!!input.left)
export const admits = (g, room) => room.opened || (room.kind === 'lives' ? g.player.hp > room.price : g.coins >= room.price)

function knock(g, input, emit, catalog) {
  const p = g.player
  for (let i = 0; i < g.rooms.length + Number(!!g.sanctum); i++) {
    const index = i === g.rooms.length ? 'sanctum' : i
    const room = index === 'sanctum' ? g.sanctum : g.rooms[index]
    if (!p.grounded || p.y !== room.y || p.x !== threshold(g, room) || direction(input) !== room.side) {
      room.hold = 0
      continue
    }
    if (!admits(g, room)) {
      if (!room.hold) emit('caro')
      room.hold = -1
      continue
    }
    room.hold = Math.max(0, room.hold) + dt
    if (room.hold < (room.opened ? 0.1 : catalog.shop.knock)) continue
    room.hold = 0
    g.inside = index
    g.entered = g.elapsed
    p.action = null
    p.still = p.vx = 0
    if (!room.opened) {
      room.opened = true
      if (room.kind === 'lives') p.hp -= room.price
      else g.coins -= room.price
      if (index !== 'sanctum') stock(g, room, catalog)
      emit('puerta')
    }
    return
  }
}

// The tower waits while the llama walks through the alcove. Pan with
// distance from the entrance and meet the original camera exactly on exit.
function visit(g, input, emit, catalog) {
  const room = roomAt(g)
  const p = g.player
  const edge = threshold(g, room)
  const hero = catalog.heroes[g.hero]
  // Finish stepping through the threshold even if the player releases
  // the button just as the toll is taken. Reversing always takes priority.
  const entering = g.elapsed - g.entered < 0.16
  const dir = direction(input) || (entering ? room.side : 0)
  if (dir) p.dir = dir
  p.vx = dir * hero.speed
  p.cooldown -= dt
  p.immune -= dt
  const depth = clamp(room.side * (p.x + p.vx * dt - edge), 0, 15)
  p.x = edge + room.side * depth
  g.cameraX = room.side * Math.min(16, 1.85 * depth)
  if (p.grounded && input.jump && !p.jumpHeld) {
    p.vy = hero.jump
    emit('salto')
  }
  p.jumpHeld = !!input.jump
  p.vy -= 53 * dt
  p.y = Math.max(room.y, p.y + p.vy * dt)
  p.grounded = p.y === room.y
  if (p.grounded) p.vy = 0
  if (g.inside === 'sanctum') {
    if (depth >= 7 && !room.used && !room.declined) room.pending = true
  } else browse(g, emit, catalog)
  if (!depth && dir === -room.side) {
    const pause = g.elapsed - g.entered
    if (g.stitch) g.stitch.at += pause
    if (g.restitch) g.restitch += pause
    for (const e of g.enemies) {
      if (e.action) e.since += pause
      if (e.column) e.column.end += pause
    }
    delete room.declined
    delete room.pending
    delete g.entered
    delete g.inside
    p.vx = 0
    p.immune = Math.max(p.immune, 0.45)
    follow(g)
  }
}

// A persistent identity survives changes to the enemy list and JSON round trips.
const actorId = (g, e) => e.id ??= (g.lastActor = (g.lastActor || 0) + 1)

// Collateral hits can interrupt an attack but never trigger retaliation or player rewards.
function wound(g, i, damage, emit, catalog, collateral = false) {
  const p = g.player
  const e = g.enemies[i]
  // A clinging mosquito rides out of reach.
  if (e.faded || e.latched) return false
  const intact = e.hp === e.vitality
  e.hp -= damage
  if (e.hp > 0) {
    // Breaking the plume interrupts a guard just once. Later hits cannot
    // pin the same guard down while it winds up a second attack.
    if (intact && e.type === 'E') {
      delete e.lock
      e.aim = 0
      e.delay = Math.max(e.delay, 0.62)
    }
    e.hit = 0.18
    e.mend = 0
    if (!collateral && marked(e, 'espinoso')) {
      const def = catalog.mods.espinoso
      const spine = { type: def.shot, enemy: true, owner: actorId(g, e), x: e.x, y: e.y + 0.8, ttl: 1.6 }
      steer(spine, { x: p.x, y: p.y + 0.7 }, def.speed)
      g.shots.push(spine)
    }
    emit('danoboss')
    return false
  }
  g.enemies.splice(i, 1)
  if (g.offers) {
    g.fallen = (g.fallen || []).filter((v) => g.elapsed - v.at < 0.4)
    g.fallen.push({ x: e.x, y: e.y + 0.7, at: g.elapsed, type: e.type })
  }
  if (collateral) {
    emit('estallido')
    return true
  }
  g.kills++
  if (has(g, 'thorn')) sparks(g, e.x, e.y + 0.7, 'thorn', 6, 12)
  emit('kill')
  const fang = rank(g, 'colmillo')
  if (fang && (g.fangs = (g.fangs || 0) + 1) >= catalog.powers.colmillo.kills[fang - 1]) {
    g.fangs = 0
    if (heal(g, 1, catalog)) emit('corazon')
  }
  if (rank(g, 'usura')) {
    g.coins++
    g.earned++
    emit('coin')
  }
  const greed = rank(g, 'codicia')
  if (greed && (g.greed = (g.greed || 0) + 1) >= catalog.powers.codicia.kills[greed - 1]) {
    g.greed = 0
    g.coins++
    g.earned++
    emit('coin')
  }
  if (marked(e, 'dorado')) {
    const coins = catalog.mods.dorado.coins
    g.coins += coins
    if (g.earned !== undefined) g.earned += coins
    emit('coin')
  }
  // An elite leaves coins of its own.
  if (e.elite) {
    const coins = catalog.twists?.elite?.coins || 0
    g.coins += coins
    g.earned += coins
    if (coins) emit('coin')
  }
  return true
}

// A burst wounds every enemy around it, whatever shell or shield it hides behind.
function blast(g, shot, emit, catalog) {
  const r = shot.enemy ? catalog.effects.sticky.radius : catalog.forms[shot.form].radius * (shot.size || 1)
  g.blasts = (g.blasts || []).filter((old) => g.elapsed - old.at < 0.5)
  g.blasts.push({ x: shot.x, y: shot.y, r, at: g.elapsed })
  for (let i = g.enemies.length - 1; i >= 0; i--) {
    const e = g.enemies[i]
    if (shot.owner && e.id === shot.owner) continue
    const def = catalog.enemies[e.type]
    if (Math.hypot(e.x - shot.x, e.y + def.height / 2 - shot.y) <= r + def.hitWidth) wound(g, i, shot.damage || 1, emit, catalog, shot.enemy)
  }
  if (shot.enemy && Math.hypot(g.player.x - shot.x, g.player.y + 0.68 - shot.y) <= r) hurt(g, emit, catalog, 'ascua')
  emit('estallido')
}

// A landing clears nearby fire. A coin sends out a hotter, wider ring.
function pulse(g, x, y, thread, r, emit, catalog) {
  g.pulses = (g.pulses || []).filter((ring) => g.elapsed - ring.at < 0.35)
  g.pulses.push({ x, y, thread, r, at: g.elapsed })
  if (thread === 'bell') g.shots = g.shots.filter((s) => !s.enemy || Math.hypot(s.x - x, s.y - y) > r)
  for (let i = g.enemies.length - 1; i >= 0; i--) {
    const e = g.enemies[i]
    if (Math.hypot(e.x - x, e.y + 0.75 - y) <= r) wound(g, i, 1, emit, catalog)
  }
}

// A fixed line from the visible muzzle to the position at the start of the tell.
// Neither turning away nor changing floors during the warning changes the shot.
function aimTurn(e, g, def, emit, catalog) {
  const p = g.player, attack = catalog.attacks[def.attack]
  const { range, vertical, windup } = def.aimed
  const dx = p.x - e.x, dy = p.y - e.y
  const facing = e.lock ? e.facing : Math.sign(dx) || e.dir
  const x = e.x + facing * attack.offset, y = e.y + attack.pattern[0][0]
  const visible = x > g.cameraX && x < g.cameraX + 16 && y > g.camera && y < g.camera + 15.8 &&
    Math.hypot(dx, dy) <= sight(g, catalog)
  if (e.column) {
    if (g.elapsed >= e.column.end) delete e.column
    else if (Math.abs(p.x - e.column.x) < 0.65 && Math.abs(p.y - e.column.y + 0.68) < 3.8) hurt(g, emit, catalog, 'columna')
  }
  if (e.lock) {
    e.aim -= dt
    if (visible && e.aim > 0) return
    if (visible && e.lock.pillar) {
      e.column = { ...e.lock, end: g.elapsed + 0.26 }
      emit('ataqueboss')
    } else if (visible) {
      fire(g, e, def.attack, e.facing, catalog, emit)
      const shot = g.shots.at(-1)
      steer(shot, e.lock, attack.speed)
      shot.ttl = 2.4
    }
    delete e.lock
    e.aim = 0
    e.delay = attack.cooldown
  } else if (visible && Math.abs(dx) <= range && Math.abs(dy) <= vertical && e.delay <= 0) {
    const ledge = landing(g)
    const pillar = !!ledge && def.brain === 'wizard'
    e.aim = pillar ? 0.65 : windup
    e.dir = e.facing = facing
    e.lock = ledge ? { x: ledge.x, y: ledge.y + 0.7, pillar } : { x: p.x, y: p.y + 0.7 }
  } else e.x = clamp(e.x + e.dir * def.speed * dt, e.min, e.max)
}

// Two enemies pin a short tripwire at the llama's position, never at each other.
function stitch(g, emit, catalog) {
  const p = g.player
  if (g.stitch) {
    const { a, b, at } = g.stitch
    const age = g.elapsed - at
    if (age >= 1.35 || !g.enemies.some(e => e.knot === 1) || !g.enemies.some(e => e.knot === 2)) {
      for (const e of g.enemies) delete e.knot
      delete g.stitch
      g.restitch = g.elapsed + 2.2
    } else if (age >= 0.8) {
      // Nearest point on the lit segment to the llama's centre.
      const dx = b.x - a.x, dy = b.y - a.y
      const x = p.x - a.x, y = p.y + 0.68 - a.y
      const t = clamp((x * dx + y * dy) / (dx * dx + dy * dy), 0, 1)
      if (Math.hypot(x - t * dx, y - t * dy) < 0.62) hurt(g, emit, catalog, 'hilo')
    }
    return
  }
  if (g.elapsed < (g.restitch || 0) || sight(g, catalog) !== Infinity) return
  const nearby = g.enemies.filter(e => e.y >= p.y - 1 && e.y < g.camera + 14.5 && e.y > g.camera &&
    zone(g, e.y) === g.tramo && e.y > g.offers[g.tramo].y + 3)
  for (const first of nearby) {
    if (first.y > p.y + 1) continue
    const second = nearby.find(e => e.y - first.y >= 2 && e.y - first.y <= 6 && Math.abs(e.x - first.x) >= 3 && (first.x - p.x) * (e.x - p.x) <= 0)
    if (!second) continue
    first.knot = 1
    second.knot = 2
    const y = p.y + 0.68
    g.stitch = { a: { x: Math.max(0, p.x - 1.5), y }, b: { x: Math.min(g.width, p.x + 1.5), y }, at: g.elapsed }
    emit('picado')
    break
  }
}

function guards(g, emit, catalog) {
  const p = g.player
  const strikes = []
  // What an enemy brain may do besides moving its own actor.
  let active
  const api = {
    emit,
    catalog,
    fire: (actor, id, dir) => fire(g, actor, id, dir, catalog, emit),
    hurt: () => hurt(g, emit, catalog, null, active),
    sip: () => sting(g, emit, catalog, active),
  }
  for (const e of g.enemies) {
    if (Math.abs(e.y - p.y) > 16 || Math.abs(e.x - p.x) > 16) continue
    const def = catalog.enemies[e.type]
    active = e.type
    const move = hook(def, 'move')
    if (e.hit > 0) e.hit -= dt
    const aimed = g.offers && def.aimed
    const first = g.shots.length
    if (aimed) aimTurn(e, g, def, emit, catalog)
    else if (move) move(e, g, dt, api)
    else e.x = clamp(e.x + e.dir * def.speed * dt, e.min, e.max)
    if (e.x === e.min) e.dir = 1
    if (e.x === e.max) e.dir = -1
    e.delay -= dt * (marked(e, 'furioso') ? catalog.mods.furioso.haste : 1)
    if (marked(e, 'regenera') && e.hp < e.vitality && (e.mend = (e.mend || 0) + dt) >= catalog.mods.regenera.every) {
      e.hp++
      e.mend = 0
    }
    if (!aimed && e.aim) {
      e.aim -= dt
      if (e.aim <= 0) {
        fire(g, e, def.attack, e.facing, catalog, emit)
        e.aim = 0
      }
    }
    for (let i = first; i < g.shots.length; i++) g.shots[i].owner = actorId(g, e)
    const area = attackArea(e, g, def)
    if (area) strikes.push({ e, area })
    else if (e.struckIds) delete e.struckIds
    const dx = p.x - e.x
    if (e.tongue > 0 && area(p.x, p.y + 0.68)) hurt(g, emit, catalog, null, e.type)
    if (Math.abs(p.y - e.y) > def.reach) continue
    // A faded soul passes through the llama. A brain may answer a touch its own way.
    if (Math.abs(dx) < def.contact && !e.faded) {
      const own = hook(def, 'touch')
      if (own) own(e, g, api)
      else touch(g, e, def, emit, catalog)
    }
    if (!aimed && def.attack && e.delay <= 0 && dx * e.dir > 0) {
      e.delay = catalog.attacks[def.attack].cooldown
      e.aim = def.windup || dt
      e.facing = e.dir
    }
  }
  // Resolve after movement so a casualty cannot make us skip the next actor.
  for (const { e, area } of strikes) {
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const other = g.enemies[i]
      if (other === e || other.faded || e.struckIds?.includes(other.id)) continue
      if (!area(other.x, other.y + catalog.enemies[other.type].height / 2)) continue
      ;(e.struckIds ??= []).push(actorId(g, other))
      wound(g, i, 1, emit, catalog, true)
    }
  }
}

// The body of an enemy hurts on contact. A pest with a share in effects.chip only chips the llama,
// and a body may leave an effect as a shot does.
function touch(g, e, def, emit, catalog) {
  const p = g.player
  if (p.immune > 0) return
  if (def.effect && !p.shield) {
    p[def.effect] = catalog.effects[def.effect].duration
    if (def.effect === 'poison') p.sting = catalog.effects.poison.every
  }
  hurt(g, emit, catalog, catalog.effects?.chip?.[e.type] === undefined ? null : e.type, e.type)
}

// A beaten guardian of a run fades away and drops its thread. Its shots die with it.
function fall(g, b) {
  b.down = 0
  g.shots = g.shots.filter((shot) => !shot.enemy)
  g.relic = { x: clamp(b.x, 1.5, g.width - 1.5), y: b.y + 1.5, vy: 6, taken: false }
}
// After the guardian: the thread falls to the ground and waits for the llama. Once taken, a launcher
// rises in the middle of the arena; a jump on it throws the llama up to the next tower.
function aftermath(g, input, emit, catalog) {
  const p = g.player, r = g.relic, b = g.boss
  b.down += dt
  if (!r.taken) {
    if (r.vy || r.y > 0) gravity(g, r, 0.3)
    if (Math.abs(r.x - p.x) < 0.9 && r.y >= p.y - 0.5 && r.y <= p.y + 1.7) {
      r.taken = true
      g.launcher = { x: g.width / 2, y: g.height + 2, vy: 0, at: g.elapsed }
      emit('hilo')
    }
    return
  }
  const l = g.launcher
  if (l.vy || l.y > 0) gravity(g, l, 0.3)
  // The llama stands on the launcher and jumps.
  if (l.vy === 0 && l.y <= g.height && p.leap === g.elapsed && Math.abs(p.x - l.x) < 0.9 && Math.abs(p.y - l.y) < 0.6) {
    g.launch = 0
    emit('lanzador')
  }
}

// A guardian with a brain moves and attacks by itself. Its body hurts unless it has faded.
function guardianTurn(g, emit, catalog) {
  const b = g.boss,
    p = g.player,
    def = catalog.bosses[b.type]
  b.hit -= dt
  hook(def, 'turn')(b, g, dt, { emit, catalog, hurt: () => hurt(g, emit, catalog) })
  if (g.status !== 'playing' || b.faded || hook(def, 'harmless')?.(b)) return
  if (Math.abs(b.x - p.x) < def.hitWidth + 0.15 && p.y < b.y + def.height && p.y + 1.25 > b.y + (def.hitBottom || 0)) hurt(g, emit, catalog)
}

function bossTurn(g, emit, catalog) {
  if (hook(catalog.bosses[g.boss.type], 'turn')) return guardianTurn(g, emit, catalog)
  const b = g.boss,
    p = g.player,
    def = catalog.bosses[b.type]
  b.jump -= dt
  b.delay -= dt
  b.hit -= dt
  b.x = clamp(b.x + b.dir * def.speed * (b.hp <= (b.rage ?? def.rageAt) ? 2 : 1) * dt, 1.1, g.width - 1.1)
  if (b.x === 1.1) b.dir = 1
  if (b.x === g.width - 1.1) b.dir = -1
  if (gravity(g, b, 0.48) && b.jump <= 0) {
    b.vy = def.jump
    b.jump = def.interval
    emit('saltoboss')
  }
  if (Math.abs(b.x - p.x) < 1.03 && p.y < b.y + 2.3 && p.y + 1.25 > b.y) hurt(g, emit, catalog)
  if (g.offers && b.lock) {
    if ((b.aim -= dt) <= 0) {
      const orb = { type: 'orb', x: b.x, y: b.y + 1.65, enemy: true, ttl: 2.6 }
      steer(orb, b.lock, 7)
      g.shots.push(orb)
      delete b.lock
      b.aim = 0
      b.delay = catalog.attacks[def.attack].cooldown
      emit('ataqueboss')
    }
  } else if (g.offers && b.delay <= 0 && (Math.abs(p.y - b.y) > 2 || (p.x - b.x) * b.dir < 0)) {
    b.lock = { x: p.x, y: p.y + 0.7 }
    b.aim = 0.55
  } else if (b.delay <= 0 && p.y < b.y + 2.6 && p.y + 1.4 > b.y) {
    fire(g, b, def.attack, b.dir, catalog, emit)
    b.delay = catalog.attacks[def.attack].cooldown
  }
}

function hitPlayer(g, shot, emit, catalog) {
  const p = g.player
  const effect = !shot.burning && catalog.attacks[shot.type]?.effect
  if (p.immune > 0) return true
  if (effect === 'sticky' && !p.shield) {
    Object.assign(shot, { attached: true, fuse: catalog.effects.sticky.duration, vx: 0, vy: 0, x: p.x, y: p.y + 0.68 })
    emit('concha')
    return false
  }
  if (effect && !p.shield) {
    p[effect] = catalog.effects[effect].duration
    if (effect === 'poison') p.sting = catalog.effects.poison.every
  }
  hurt(g, emit, catalog, shot.thread === 'thorn' ? 'cardo' : null, shot.type)
  return true
}

function impact(g, shot, emit, catalog) {
  const hero = catalog.heroes[g.hero]
  const { player: p, boss: b } = g
  const { x, y, vx } = shot
  if (x < -0.5 || x > g.width + 0.5 || y < -1 || y > g.height + 16) return true
  // The thorns of the holy thistle hurt the llama too, but only a quarter of a life.
  const thorn = shot.thread === 'thorn'
  if ((shot.enemy || thorn) && Math.abs(x - p.x) < (thorn ? 0.45 : hero.hitWidth) && y >= p.y && y < p.y + hero.height)
    return hitPlayer(g, shot, emit, catalog)
  if (shot.enemy && b) return false
  // Aiming up should clear the visible ledges, never the next two screens.
  if (g.offers && !shot.enemy && !b && y > g.camera + 16) return true
  const form = catalog.forms?.[shot.form]
  // A bigger drop reaches farther on every side.
  const grow = ((shot.size || 1) - 1) / 2
  if (b) {
    const def = catalog.bosses[b.type]
    // The first guardian has a fixed box. The others say theirs, and what keeps a drop out.
    const [wide, low, high] = def.brain ? [def.hitWidth, def.hitBottom || 0, def.height] : [0.89, 0, 2.65]
    // A beaten guardian takes no more drops: two in the same step would pay its purse twice.
    if (b.faded || b.down !== undefined) return false
    if (Math.abs(b.x - x) < wide + grow && y >= b.y + low - grow && y <= b.y + high + grow) {
      // The rest of a fan is spent on the wound that its first drop opened.
      if (shot.volley && shot.volley === b.volley) return true
      const guard = hook(def, 'blocks')
      // Without a rule of its own, a new guardian is open on every side; the first one only in the back.
      if (guard ? !guard(b, shot, g) : def.brain || b.dir * vx > 0) {
        b.volley = shot.volley
        b.hp = Math.max(0, b.hp - (shot.damage || 1))
        b.hit = 0.18
        if (!guard && !def.brain) b.dir *= -1
        emit('danoboss')
        if (!b.hp) {
          // The boss of a run leaves a purse for the shops of the next tower, and the thread it kept.
          // The llama picks the thread up and leaves by the launcher when it wants to. The classic
          // tower ends at once.
          if (g.offers) {
            g.purse = catalog.loops.purse * (cycle(g) + 1)
            g.coins += g.purse
            g.earned += g.purse
            fall(g, b)
          } else g.status = 'won'
          emit('win')
        }
      } else emit('blocked')
      return true
    }
    return false
  }
  // The box may sit behind the center of the drawing or above the base of its cell.
  const i = g.enemies.findIndex((e) => {
    if (shot.owner && e.id === shot.owner) return false
    // A lance wounds each enemy once on its way through.
    if (shot.mark && e.mark === shot.mark) return false
    if (e.faded || e.latched) return false
    const def = catalog.enemies[e.type]
    const center = e.x + (def.hitOffset || 0) * (e.aim ? e.facing : e.dir)
    return Math.abs(center - x) < def.hitWidth + grow && y >= e.y + (def.hitBottom ?? -0.1) - grow && y <= e.y + def.height + grow
  })
  if (i === -1) return false
  const e = g.enemies[i]
  if (shot.enemy) {
    if (hook(catalog.enemies[e.type], 'blocks')?.(e, shot, g)) emit('blocked')
    else wound(g, i, 1, emit, catalog, true)
    return true
  }
  // Keep the hit history on live siblings, so overlapping volleys and saves work alike.
  let damage = shot.damage || 1
  if (shot.volley) {
    const id = actorId(g, e)
    if (shot.victims?.includes(id)) {
      if (!form?.pellets || shot.bonus?.includes(id)) return true
      damage = 1
      for (const s of g.shots) if (s.volley === shot.volley) (s.bonus ??= []).push(id)
    } else {
      for (const s of g.shots) if (s.volley === shot.volley) (s.victims ??= []).push(id)
    }
  }
  if (has(g, 'storm') && (!shot.thread || ['eye','sun'].includes(shot.thread)) && !shot.chained) {
    const target = nearest(g, x, y, 6, 0, e)
    if (target) {
      if (shot.volley) {
        for (const s of g.shots) if (s.volley === shot.volley) s.chained = true
      } else shot.chained = true
      const arc = { type: 'drop', enemy: false, thread: 'storm', x: p.x, y: p.y + 1, ttl: 0.65, damage: 1, owner: actorId(g, e) }
      steer(arc, target, 26)
      g.shots.push(arc)
    }
  }
  if (form?.radius) {
    blast(g, shot, emit, catalog)
    return true
  }
  if (hook(catalog.enemies[e.type], 'blocks')?.(e, shot, g)) {
    emit('blocked')
    return true
  }
  if (form?.pierce) e.mark = shot.mark
  wound(g, i, damage, emit, catalog)
  return !form?.pierce
}

export function step(g, input = {}, emit = () => {}, catalog = content) {
  if (g.status !== 'playing') return
  g.elapsed += dt
  if (g.inside !== undefined) return visit(g, input, emit, catalog)
  // Thrown by the launcher, the llama flies up out of the arena and the tower is won.
  if (g.launch !== undefined) {
    g.launch += dt
    g.player.y += 26 * dt
    g.player.grounded = false
    if (g.launch >= 0.8) g.status = 'won'
    return
  }
  celebrate(g, dt)
  if (g.offers && festive(g, 'gold')) rise(g, catalog)
  move(g, input, emit, catalog)
  if (g.status !== 'playing') return
  const p = g.player
  for (let i = g.items.length - 1; i >= 0; i--) {
    const item = g.items[i]
    // The magnet does not collect from afar: a coin within its reach flies to the llama, faster than
    // it runs, and is taken on touching it like any other.
    const pull = item.heart ? 0 : rank(g, 'iman') * (catalog.powers?.iman.radius || 0)
    if (pull && Math.abs(item.x - p.x) <= 0.81 + pull && item.y >= p.y - 0.37 - pull && item.y <= p.y + 1.65 + pull)
      item.pulled = true
    if (item.pulled) {
      const dx = p.x - item.x,
        dy = p.y + 0.64 - item.y,
        far = Math.hypot(dx, dy),
        move = Math.min(far, catalog.powers.iman.speed * dt)
      if (far > 0) {
        item.x += (dx / far) * move
        item.y += (dy / far) * move
      }
    }
    if (Math.abs(item.x - p.x) > 0.81 || item.y < p.y - 0.37 || item.y > p.y + 1.65) continue
    // With its lives full the llama leaves a heart for later. In a rage it does not want them.
    if (item.heart && !canPickHeart(g, catalog)) continue
    g.items.splice(i, 1)
    if (item.heart) heal(g, 1, catalog)
    else {
      const amount = festive(g, 'gold') ? 2 : 1
      g.coins += amount
      if (g.earned !== undefined) g.earned += amount
    }
    emit(item.heart ? 'corazon' : 'coin')
    if (!item.heart && has(g, 'ember') && !(p.ember > g.elapsed)) {
      const { radius, perMagnet, cooldown } = catalog.ember
      p.ember = g.elapsed + cooldown
      pulse(g, item.x, item.y, 'ember', radius + perMagnet * rank(g, 'iman'), emit, catalog)
    }
  }
  if (
    g.chest &&
    g.coins >= g.goal &&
    Math.abs(p.x - g.chest.x) < 1.2 &&
    p.y + 1.55 >= g.chest.y &&
    p.y < g.chest.y + 1
  ) {
    enterArena(g, emit, catalog)
    return
  }
  if (g.offers && !g.boss) climb(g, emit, catalog)
  if (g.status !== 'playing') return
  for (let i = g.shots.length - 1; i >= 0; i--) {
    const shot = g.shots[i]
    // A guardian that falls takes its shots with it, in the middle of this loop.
    if (!shot) continue
    const attack = catalog.attacks[shot.type]
    const fly = attack && hook(attack, 'move')
    // Enemy shots fly faster in later towers.
    if (shot.enemy && festive(g, 'snow') && Math.hypot(shot.x - p.x, shot.y - p.y - 0.7) < 2) {
      g.shots.splice(i, 1)
      continue
    }
    if (shot.fuse !== undefined) {
      if (shot.attached) Object.assign(shot, { x: p.x, y: p.y + 0.68 })
      if ((shot.fuse -= dt) <= 0) {
        blast(g, shot, emit, catalog)
        g.shots.splice(i, 1)
        if (g.status !== 'playing') return
      }
      continue
    }
    const pace = shot.enemy ? dt * quick(g, catalog) : dt
    const form = !shot.enemy && catalog.forms?.[shot.form]
    if (shot.thread === 'eye') {
      // The eye bends its drop towards a foe ahead of it, never turns it round.
      const target = ahead(g, shot.x, shot.y, Math.atan2(shot.vy || 0, shot.vx), 9, 0.45)
      if (target) steer(shot, target, Math.hypot(shot.vx, shot.vy || 0))
    }
    // A boomerang turns after a while and flies back to the llama, wounding again on its way.
    if (form?.out && (shot.age = (shot.age || 0) + pace) >= form.out) {
      if (!shot.back) Object.assign(shot, { back: true, mark: (p.marks = (p.marks || 0) + 1), turn: Math.hypot(shot.vx, shot.vy || 0) })
      steer(shot, { x: p.x, y: p.y + 0.8 }, shot.turn)
      if (Math.hypot(p.x - shot.x, p.y + 0.8 - shot.y) < 0.6) {
        g.shots.splice(i, 1)
        continue
      }
    }
    if (fly) fly(shot, g, pace)
    else {
      // A lob climbs and falls.
      if (form?.fall) shot.vy = (shot.vy || 0) - form.fall * pace
      shot.x += shot.vx * pace
      if (shot.vy) shot.y += shot.vy * pace
    }
    rebound(g, shot)
    // Vertical shots need a lifetime even in a tower hundreds of rows high.
    if (shot.ttl === undefined && shot.vy) shot.ttl = 2.5
    let gone = (shot.ttl !== undefined && (shot.ttl -= pace) <= 0) || impact(g, shot, emit, catalog)
    // A drop dries up at the end of its range, and a burst that met nothing goes off there.
    const reach = shot.range ?? form?.range
    if (reach) shot.travel = (shot.travel || 0) + Math.hypot(shot.vx, shot.vy || 0) * pace
    if (!gone && reach && shot.travel >= reach) {
      if (form?.radius) blast(g, shot, emit, catalog)
      gone = true
    }
    if (gone) g.shots.splice(i, 1)
    if (g.status !== 'playing') return
  }
  if (g.boss?.down !== undefined) aftermath(g, input, emit, catalog)
  else if (g.boss) bossTurn(g, emit, catalog)
  else {
    guards(g, emit, catalog)
    if (g.offers) stitch(g, emit, catalog)
    if (g.offers && g.status === 'playing') portent(g, emit, catalog)
    if (g.rooms && g.status === 'playing') knock(g, input, emit, catalog)
  }
}
