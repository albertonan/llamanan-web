import { platforms, tower } from './level.js'
import { content } from './content.js'
import { brains } from './enemies.js'

export const modes = { practice: 20, easy: 7, normal: 3, hard: 1 }
export const dt = 1 / 120
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
// Behavior of a definition: its own function, or the one of its brain in enemies.js.
const hook = (def, name) => def[name] ?? brains[def.brain]?.[name]
// Times a power has been bought in this run.
const rank = (g, name) => g.powers?.[name] || 0
// Towers finished before this one. Each makes the next harder.
const cycle = (g) => g.loop || 0
// Coins that the next rank of a power costs, or the hearts of the shop.
export function cost(g, power, catalog = content) {
  const def = catalog.powers[power]
  const dear = 1 + cycle(g) * (catalog.loops?.price || 0)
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
// Lives gained, up to that ceiling. A save that already carries more keeps them. True if any came.
function heal(g, lives, catalog) {
  const p = g.player
  const before = p.hp
  p.hp = Math.max(p.hp, Math.min(most(g, catalog), p.hp + lives))
  return p.hp > before
}
// Lives that a hit takes.
export const harm = (g, catalog = content) => 1 + Math.floor(cycle(g) * (catalog.loops?.harm || 0))
// The floor under the llama: each environment of a run has its own effect.
function terrain(g, catalog) {
  if (!g.grounds || g.boss) return null
  const n = g.grounds.length
  return catalog.grounds?.[g.grounds[Math.min(n - 1, Math.max(0, Math.floor((g.player.y * n) / g.height)))]]
}
// Later towers make their grounds harsher.
const harsh = (g, catalog) => 1 + cycle(g) * (catalog.loops?.ground || 0)
const quick = (g, catalog) => Math.min(catalog.loops?.speedMax || 1, 1 + cycle(g) * (catalog.loops?.speed || 0))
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
  return {
    form: form ? g.form : null,
    damage: 1 + ranks('fuerza', 'damage') + (powers.mazo?.damage || 0) * ranks('mazo', 'damage'),
    wait:
      base.cooldown *
      (form?.wait || 1) *
      (powers.rayo?.haste ?? 1) ** ranks('rayo', 'rate') *
      (powers.mazo?.wait ?? 1) ** ranks('mazo', 'rate'),
    count: ranks('abanico', 'count'),
    size: 1 + (powers.gotaza?.size || 0) * big,
    speed: base.speed * (form?.speed || 1) * (powers.gotaza?.slow ?? 1) ** big,
  }
}

// The twist of the stretch the llama is in, if any.
export function twist(g, catalog = content) {
  if (!g.twists || g.boss) return null
  const name = g.twists[zone(g, g.player.y)]
  return catalog.twists?.[name] ? name : null
}
// The wind of a stretch comes in gusts with calm in between, one way and then the other.
// dir is where it blows now, next where the coming gust will, and soon that it is about to start.
export function wind(g, catalog = content) {
  const def = catalog.twists?.viento
  if (!def || twist(g, catalog) !== 'viento') return { dir: 0, next: 0, soon: false, push: 0 }
  const period = def.calm + def.blow
  const turn = Math.floor(g.elapsed / period)
  const phase = g.elapsed - turn * period
  const next = turn % 2 ? -1 : 1
  return { dir: phase >= def.calm ? next : 0, next, soon: phase < def.calm && phase >= def.calm - def.warn, push: def.push * fierce(g, catalog) }
}
// How far the llama sees in the dark, in cells. Infinity where there is light.
export function sight(g, catalog = content) {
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
    const tough = 1 + g.loop * catalog.loops.health
    for (const e of g.enemies) e.hp = Math.round(e.hp * tough)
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

// Upgrade snapshots from the first PWA without invalidating progress.
export function restore(g, catalog = content) {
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
    // Runs saved when coins opened the chest and offers were free.
    g.goal = Math.min(g.goal, def.goal ?? g.goal)
    for (const pick of g.picks) {
      pick.pay ??= 'coins'
      pick.hold ??= 0
      pick.price ??= price(g, pick, catalog)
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
  const finale = catalog.levels[g.levelId].finale
  const def = catalog.bosses[finale.boss]
  const [x, y] = finale.position
  const tough = 1 + cycle(g) * (catalog.loops?.boss || 0)
  const boss = {
    type: finale.boss,
    x,
    y,
    dir: -1,
    hp: Math.round(def.health * tough),
    max: Math.round(def.health * tough),
    rage: Math.round(def.rageAt * tough),
    vy: 0,
    jump: def.interval,
    delay: catalog.attacks[def.attack].cooldown,
    pattern: 0,
    hit: 0,
  }
  // The choices of a run come along, with the shield ready again. The offers left behind do not.
  Object.assign(g, scene(finale, catalog), {
    goal: g.goal,
    player: { ...player(g.player.hp, ...finale.spawn), shield: rank(g, 'escudo') },
    boss,
  })
  if (g.picks) g.picks = []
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

function hurt(g, emit, catalog) {
  const p = g.player
  if (p.immune > 0) return
  p.immune = 1
  if (p.shield > 0) {
    p.shield--
    p.broke = g.elapsed
    emit('escudo')
    return
  }
  p.hp = Math.max(0, p.hp - harm(g, catalog))
  emit('hit')
  if (!p.hp) {
    g.status = 'dead'
    emit('death')
  }
}

// Test every surface crossed during descent, including fast falls through thin tiles.
function gravity(g, actor, radius, fall = 1) {
  const oldY = actor.y
  // A floor may lighten the way down. The way up, and so the height of a jump, stays the same.
  const pull = actor.vy <= 0 ? fall : 1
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
const airJumps = (g, hero) => (hero.airJumps || 0) + rank(g, 'alas')

// Standing exactly on the ground or on a ledge, for a move that skips gravity.
const supported = (g, actor, radius) =>
  actor.y === 0 || !!g.floors[actor.y]?.some(([a, b]) => actor.x + radius > a && actor.x - radius < b)

function move(g, input, emit, catalog) {
  const hero = catalog.heroes[g.hero]
  const p = g.player
  const pose = (action) => Object.assign(p, { action, since: g.elapsed })
  p.immune -= dt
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
  const leap = ground || (jump && p.air < airJumps(g, hero))
  if (leap) {
    // Any jump cuts a burst short.
    p.vy = hero.jump
    p.grace = p.buffer = p.dash = 0
    if (ground) p.action = null
    else {
      p.air++
      pose('double')
    }
    emit('salto')
  }
  let burst = !!hero.dash && p.dash > 0
  if (!burst) {
    const soil = (p.grounded && terrain(g, catalog)) || {}
    const want = (Number(!!input.right) - Number(!!input.left)) * hero.speed * (soil.speed || 1)
    if (soil.slide) {
      // On ice the llama gathers speed and stops little by little. In the air it steers as always.
      const change = (hero.speed / (soil.slide * harsh(g, catalog))) * dt
      p.vx = clamp(p.vx, -hero.speed, hero.speed)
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
  p.grounded = burst ? supported(g, p, hero.radius) : gravity(g, p, hero.radius, floor?.fall)
  // Hot ground hurts a llama that stands still on it for too long. A step to the side is enough.
  if (floor?.burn && p.grounded && !p.vx) {
    p.still = (p.still || 0) + dt
    if (p.still >= floor.burn / harsh(g, catalog)) {
      p.still = 0
      emit('quema')
      hurt(g, emit, catalog)
    }
  } else if (p.still) p.still = 0
  // The pose of a move lasts as long as its clip. Landing folds the wings.
  const clip = catalog.skins[hero.skin]?.clips[p.action]
  const over = !clip || (g.elapsed - p.since) * (clip.fps || 1) >= clip.frames.length
  if (p.action && (over || (p.grounded && p.action === 'double'))) p.action = null
  if (input.fire && p.cooldown <= 0) {
    const attack = arms(g, catalog)
    const form = catalog.forms?.[attack.form]
    p.cooldown = attack.wait
    const first = g.shots.length
    fire(g, p, hero.attack, p.dir, catalog, emit)
    for (const shot of g.shots.slice(first)) {
      shot.vx = p.dir * attack.speed
      if (attack.damage > 1) shot.damage = attack.damage
      if (attack.size > 1) shot.size = attack.size
      if (!form) continue
      shot.form = attack.form
      // A burst remembers where it left, a lob starts upwards and a lance tells its wounds apart.
      if (form.range) shot.from = shot.x
      if (form.rise) shot.vy = form.rise
      if (form.pierce) shot.mark = p.marks = (p.marks || 0) + 1
    }
    fan(g, first, attack.count, catalog)
  }
  follow(g)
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
      for (const side of [1, -1])
        g.shots.push({ ...shot, vy: (shot.vy || 0) + side * k * catalog.powers.abanico.lean * Math.abs(shot.vx) })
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
const open = (g, catalog) =>
  [...Object.keys(catalog.powers), ...Object.keys(catalog.forms || {})].filter((name) => !spent(g, name, catalog))

// A dare instead of a shop: two banners, each with a twist for the stretch ahead and the prize
// for leaving it behind. The first tower brings one in a fixed stretch, later ones by chance, and
// never where the tower already imposes a twist.
function dare(g, offer, key, catalog) {
  const def = catalog.dares
  if (!def || !catalog.twists || g.twists[offer.tramo]) return false
  const next = mulberry((g.seed ^ Math.imul(key, 0x85ebca6b)) >>> 0)
  if (cycle(g) ? next() >= def.chance : offer.tramo !== def.first) return false
  const draw = (list) => list.splice(Math.floor(next() * list.length), 1)[0]
  const twists = Object.keys(catalog.twists)
  const powers = open(g, catalog)
  const plain = ['corazon', 'bolsa']
  for (const x of offer.x) {
    const power = powers.length && next() < def.power ? draw(powers) : draw(plain)
    g.picks.push({ tramo: offer.tramo, x, y: offer.y + 0.55, power, twist: draw(twists), pay: 'reto', price: 0, hold: 0 })
  }
  return true
}

// A twist takes hold of its stretch: its enemies toughen, or the tide gathers below it.
function unfold(g, tramo, catalog) {
  const def = catalog.twists?.[g.twists[tramo]]
  if (!def) return
  if (def.health)
    for (const e of g.enemies)
      if (!e.elite && zone(g, e.y) === tramo) Object.assign(e, { elite: true, hp: Math.round(e.hp * def.health) })
  if (def.lead && tramo === g.tramo && !g.boss) g.tide = { tramo, y: (tramo * g.height) / g.offers.length - def.lead, rest: 0 }
}

// The tide of a stretch climbs behind the llama and stops at the foot of the next one. It takes
// the enemies it covers. A llama it catches is hurt and thrown upwards, and the tide rests a while.
function flood(g, emit, catalog) {
  const tide = g.tide
  if (!tide) return
  const def = catalog.twists[g.twists[tide.tramo]]
  const p = g.player
  if (!def?.lead || g.tramo > tide.tramo) {
    // The stretch is behind: the tide sinks out of sight.
    tide.y -= 8 * dt
    if (tide.y < g.camera - 2) delete g.tide
    return
  }
  if (tide.rest > 0) tide.rest -= dt
  else tide.y = Math.min(((tide.tramo + 1) * g.height) / g.offers.length - 1, tide.y + def.speed * fierce(g, catalog) * dt)
  for (let i = g.enemies.length - 1; i >= 0; i--) if (g.enemies[i].y < tide.y - 1.5) g.enemies.splice(i, 1)
  if (p.y >= tide.y - 0.3) return
  hurt(g, emit, catalog)
  if (g.status !== 'playing') return
  Object.assign(p, { y: tide.y, vy: catalog.heroes[g.hero].jump * def.toss, grounded: false, air: 0, dash: 0 })
  tide.rest = def.rest
  emit('marea')
}

// A power, a form, hearts or a bag of coins reach the run, bought or won.
function gain(g, power, catalog) {
  const p = g.player
  if (power === 'corazon') heal(g, catalog.shop.heart.lives, catalog)
  else if (power === 'bolsa') {
    const coins = catalog.dares.purse * (cycle(g) + 1)
    g.coins += coins
    g.earned += coins
  } else if (catalog.forms?.[power]) g.form = power
  else g.powers[power] = rank(g, power) + 1
  if (power === 'escudo') p.shield = g.powers.escudo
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

// The shop of a stretch: two offers, one at each end of its first ledge, of which the llama takes
// one at most. Powers at their top rank are left out. The seed decides, so a run repeats.
function deal(g, catalog) {
  const offer = g.offers[g.offered++]
  const shop = catalog.shop
  // The first stretch of a run has none: there is nothing to pay with yet.
  if (!cycle(g) && offer.tramo < shop.from) return
  const key = offer.tramo + 1 + 16 * cycle(g)
  if (dare(g, offer, key, catalog)) return
  const next = mulberry((g.seed ^ Math.imul(key, 0x9e3779b1)) >>> 0)
  const left = open(g, catalog)
  const draw = () => (left.length ? left.splice(Math.floor(next() * left.length), 1)[0] : 'corazon')
  const pair = [{ power: draw() }, { power: next() < shop.heart.chance ? 'corazon' : draw() }]
  if (next() < shop.pact.chance && pair[0].power !== 'corazon') pair[0].pay = 'lives'
  if (next() < 0.5) pair.reverse()
  pair.forEach(({ power, pay = 'coins' }, i) =>
    g.picks.push({ tramo: offer.tramo, x: offer.x[i], y: offer.y + 0.55, power, pay, price: 0, hold: 0 }),
  )
  reprice(g, catalog)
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

// Progress of a run: the stretch reached, the shops coming into view and the offer being bought.
function climb(g, emit, catalog) {
  const p = g.player
  const tramo = Math.min(g.offers.length - 1, Math.floor((p.y * g.offers.length) / g.height))
  if (tramo > g.tramo) {
    g.tramo = tramo
    p.shield = rank(g, 'escudo')
    if (g.dare && g.dare.tramo < tramo) prize(g, emit, catalog)
    unfold(g, tramo, catalog)
    emit('tramo')
  }
  while (g.offered < g.offers.length && g.offers[g.offered].y <= g.camera + 18) deal(g, catalog)
  for (const pick of g.picks) {
    const on = p.grounded && Math.abs(pick.x - p.x) <= 0.81 && pick.y >= p.y - 0.37 && pick.y <= p.y + 1.65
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
  flood(g, emit, catalog)
}

// An enemy takes damage. True when it falls.
function wound(g, i, damage, emit, catalog) {
  const p = g.player
  const e = g.enemies[i]
  e.hp -= damage
  if (e.hp > 0) {
    e.hit = 0.18
    emit('danoboss')
    return false
  }
  g.enemies.splice(i, 1)
  g.kills++
  emit('kill')
  const fang = rank(g, 'colmillo')
  if (fang && (g.fangs = (g.fangs || 0) + 1) >= catalog.powers.colmillo.kills[fang - 1]) {
    g.fangs = 0
    if (heal(g, 1, catalog)) emit('corazon')
  }
  const greed = rank(g, 'codicia')
  if (greed && (g.greed = (g.greed || 0) + 1) >= catalog.powers.codicia.kills[greed - 1]) {
    g.greed = 0
    g.coins++
    g.earned++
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
  const r = catalog.forms[shot.form].radius * (shot.size || 1)
  g.blasts = (g.blasts || []).filter((old) => g.elapsed - old.at < 0.5)
  g.blasts.push({ x: shot.x, y: shot.y, r, at: g.elapsed })
  for (let i = g.enemies.length - 1; i >= 0; i--) {
    const e = g.enemies[i]
    const def = catalog.enemies[e.type]
    if (Math.hypot(e.x - shot.x, e.y + def.height / 2 - shot.y) <= r + def.hitWidth) wound(g, i, shot.damage || 1, emit, catalog)
  }
  emit('estallido')
}

function guards(g, emit, catalog) {
  const p = g.player
  // What an enemy brain may do besides moving its own actor.
  const api = {
    emit,
    catalog,
    fire: (actor, id, dir) => fire(g, actor, id, dir, catalog, emit),
    hurt: () => hurt(g, emit, catalog),
  }
  for (const e of g.enemies) {
    if (Math.abs(e.y - p.y) > 16 || Math.abs(e.x - p.x) > 16) continue
    const def = catalog.enemies[e.type]
    const move = hook(def, 'move')
    if (e.hit > 0) e.hit -= dt
    if (move) move(e, g, dt, api)
    else e.x = clamp(e.x + e.dir * def.speed * dt, e.min, e.max)
    if (e.x === e.min) e.dir = 1
    if (e.x === e.max) e.dir = -1
    e.delay -= dt
    if (e.aim) {
      e.aim -= dt
      if (e.aim <= 0) {
        fire(g, e, def.attack, e.facing, catalog, emit)
        e.aim = 0
      }
    }
    const dx = p.x - e.x
    if (Math.abs(p.y - e.y) > def.reach) continue
    if (Math.abs(dx) < def.contact) hurt(g, emit, catalog)
    if (def.attack && e.delay <= 0 && dx * e.dir > 0) {
      e.delay = catalog.attacks[def.attack].cooldown
      e.aim = def.windup || dt
      e.facing = e.dir
    }
  }
}

function bossTurn(g, emit, catalog) {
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
  if (b.delay <= 0 && p.y < b.y + 2.6 && p.y + 1.4 > b.y) {
    fire(g, b, def.attack, b.dir, catalog, emit)
    b.delay = catalog.attacks[def.attack].cooldown
  }
}

function impact(g, shot, emit, catalog) {
  const hero = catalog.heroes[g.hero]
  const { player: p, boss: b } = g
  const { x, y, vx } = shot
  if (x < -0.5 || x > g.width + 0.5 || y < -1 || y > g.height + 16) return true
  if (shot.enemy) {
    if (Math.abs(x - p.x) < hero.hitWidth && y >= p.y && y < p.y + hero.height) {
      hurt(g, emit, catalog)
      return true
    }
    return false
  }
  const form = catalog.forms?.[shot.form]
  // A bigger drop reaches farther on every side.
  const grow = ((shot.size || 1) - 1) / 2
  if (b) {
    if (Math.abs(b.x - x) < 0.89 + grow && y >= b.y - grow && y <= b.y + 2.65 + grow) {
      // The rest of a fan is spent on the wound that its first drop opened.
      if (shot.volley && shot.volley === b.volley) return true
      if (b.dir * vx > 0) {
        b.volley = shot.volley
        b.hp = Math.max(0, b.hp - (shot.damage || 1))
        b.hit = 0.18
        b.dir *= -1
        emit('danoboss')
        if (!b.hp) {
          g.status = 'won'
          // The boss of a run leaves a purse for the shops of the next tower.
          if (g.offers) {
            g.purse = catalog.loops.purse * (cycle(g) + 1)
            g.coins += g.purse
            g.earned += g.purse
          }
          emit('win')
        }
      } else emit('blocked')
      return true
    }
    return false
  }
  // The box may sit behind the center of the drawing or above the base of its cell.
  const i = g.enemies.findIndex((e) => {
    // A lance wounds each enemy once on its way through.
    if (shot.mark && e.mark === shot.mark) return false
    const def = catalog.enemies[e.type]
    const center = e.x + (def.hitOffset || 0) * (e.aim ? e.facing : e.dir)
    return Math.abs(center - x) < def.hitWidth + grow && y >= e.y + (def.hitBottom ?? -0.1) - grow && y <= e.y + def.height + grow
  })
  if (i === -1) return false
  const e = g.enemies[i]
  if (form?.radius) {
    blast(g, shot, emit, catalog)
    return true
  }
  if (hook(catalog.enemies[e.type], 'blocks')?.(e, shot, g)) {
    emit('blocked')
    return true
  }
  if (form?.pierce) e.mark = shot.mark
  wound(g, i, shot.damage || 1, emit, catalog)
  return !form?.pierce
}

export function step(g, input = {}, emit = () => {}, catalog = content) {
  if (g.status !== 'playing') return
  g.elapsed += dt
  move(g, input, emit, catalog)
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
    // With its lives full the llama leaves a heart for later.
    if (item.heart && p.hp >= most(g, catalog)) continue
    g.items.splice(i, 1)
    if (item.heart) p.hp = Math.max(p.hp, Math.min(most(g, catalog), p.hp + 1))
    else {
      g.coins++
      if (g.earned !== undefined) g.earned++
    }
    emit(item.heart ? 'corazon' : 'coin')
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
  for (let i = g.shots.length - 1; i >= 0; i--) {
    const shot = g.shots[i]
    const attack = catalog.attacks[shot.type]
    const fly = attack && hook(attack, 'move')
    // Enemy shots fly faster in later towers.
    const pace = shot.enemy ? dt * quick(g, catalog) : dt
    const form = !shot.enemy && catalog.forms?.[shot.form]
    if (fly) fly(shot, g, pace)
    else {
      // A lob climbs and falls.
      if (form?.fall) shot.vy = (shot.vy || 0) - form.fall * pace
      shot.x += shot.vx * pace
      if (shot.vy) shot.y += shot.vy * pace
    }
    let gone = impact(g, shot, emit, catalog)
    // A burst that met nothing goes off at the end of its range.
    if (!gone && form?.range && Math.abs(shot.x - shot.from) >= form.range) {
      blast(g, shot, emit, catalog)
      gone = true
    }
    if (gone) g.shots.splice(i, 1)
    if (g.status !== 'playing') return
  }
  if (g.boss) bossTurn(g, emit, catalog)
  else guards(g, emit, catalog)
}
