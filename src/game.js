import { platforms, tower } from './level.js'
import { content } from './content.js'
import { brains } from './enemies.js'

export const modes = { practice: 20, easy: 7, normal: 3, hard: 1 }
export const dt = 1 / 120
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
// Behavior of a definition: its own function, or the one of its brain in enemies.js.
const hook = (def, name) => def[name] ?? brains[def.brain]?.[name]
// Times a power has been chosen in this run.
const rank = (g, name) => g.powers?.[name] || 0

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
  if (!custom && definition.goal) g.goal = Math.min(g.goal, definition.goal)
  if (!definition.rows && built) {
    Object.assign(g, { seed: built.seed, generator: built.version, offers: built.offers })
    Object.assign(g, { tramo: 0, powers: {}, picks: [], offered: 0 })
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
  }
  return g
}

function follow(g) {
  const { x, y } = g.player
  g.cameraX = clamp(x - 8, 0, g.width - 16)
  if (!g.boss) g.camera = Math.max(0, clamp(g.camera, y - 8, y - 3.2))
}

function enterArena(g, emit, catalog) {
  const finale = catalog.levels[g.levelId].finale
  const def = catalog.bosses[finale.boss]
  const [x, y] = finale.position
  const boss = {
    type: finale.boss,
    x,
    y,
    dir: -1,
    hp: def.health,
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

function hurt(g, emit) {
  const p = g.player
  if (p.immune > 0) return
  p.immune = 1
  if (p.shield > 0) {
    p.shield--
    p.broke = g.elapsed
    emit('escudo')
    return
  }
  p.hp--
  emit('hit')
  if (!p.hp) {
    g.status = 'dead'
    emit('death')
  }
}

// Test every surface crossed during descent, including fast falls through thin tiles.
function gravity(g, actor, radius) {
  const oldY = actor.y
  actor.vy = Math.max(-27, actor.vy - 53 * dt)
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
    p.vx = (Number(!!input.right) - Number(!!input.left)) * hero.speed
    if (p.vx) p.dir = Math.sign(p.vx)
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
  p.x = clamp(p.x + p.vx * dt, 0.5, g.width - 0.5)
  p.grounded = burst ? supported(g, p, hero.radius) : gravity(g, p, hero.radius)
  // The pose of a move lasts as long as its clip. Landing folds the wings.
  const clip = catalog.skins[hero.skin]?.clips[p.action]
  const over = !clip || (g.elapsed - p.since) * (clip.fps || 1) >= clip.frames.length
  if (p.action && (over || (p.grounded && p.action === 'double'))) p.action = null
  if (input.fire && p.cooldown <= 0) {
    p.cooldown = catalog.attacks[hero.attack].cooldown * (catalog.powers?.rayo.haste ?? 1) ** rank(g, 'rayo')
    const first = g.shots.length
    fire(g, p, hero.attack, p.dir, catalog, emit)
    fan(g, first, catalog)
  }
  follow(g)
}

// Each rank of the fan adds a pair of leaning copies to every shot just fired.
// The whole discharge shares a number, so that the boss takes one wound from it.
function fan(g, first, catalog) {
  const n = rank(g, 'abanico')
  if (!n) return
  const p = g.player
  p.volley = (p.volley || 0) + 1
  for (const shot of g.shots.slice(first)) {
    shot.volley = p.volley
    for (let k = 1; k <= n; k++)
      for (const side of [1, -1])
        g.shots.push({ ...shot, vy: side * k * catalog.powers.abanico.lean * Math.abs(shot.vx) })
  }
}

const mulberry = (seed) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Two different powers wait on the first ledge of a stretch. Those at their top rank are left out,
// and a heart fills the gap when a single one remains. The seed decides, so a run repeats.
function deal(g, catalog) {
  const offer = g.offers[g.offered++]
  const next = mulberry((g.seed ^ Math.imul(offer.tramo + 1, 0x9e3779b1)) >>> 0)
  const open = Object.keys(catalog.powers).filter((name) => rank(g, name) < catalog.powers[name].max)
  const draw = () => (open.length ? open.splice(Math.floor(next() * open.length), 1)[0] : 'corazon')
  const pair = [draw(), draw()]
  if (next() < 0.5) pair.reverse()
  // A cell in from each end of the ledge, so that landing on its edge does not choose by accident.
  pair.forEach((power, i) => g.picks.push({ tramo: offer.tramo, x: offer.x[i] + (i ? -1 : 1), y: offer.y + 0.55, power }))
}

function take(g, pick, emit, catalog) {
  const p = g.player
  const def = catalog.powers[pick.power]
  // Taking one removes its pair. A power already at its top rank is worth a life.
  g.picks = g.picks.filter((other) => other.tramo !== pick.tramo)
  const power = def && rank(g, pick.power) < def.max ? pick.power : 'corazon'
  if (power === 'corazon') p.hp++
  else g.powers[power] = rank(g, power) + 1
  if (power === 'escudo') p.shield = g.powers.escudo
  g.picked = { power, x: pick.x, y: pick.y, at: g.elapsed }
  emit('poder')
}

// Progress of a run: the stretch reached, the offers coming into view and the one being touched.
function climb(g, emit, catalog) {
  const p = g.player
  const tramo = Math.min(g.offers.length - 1, Math.floor((p.y * g.offers.length) / g.height))
  if (tramo > g.tramo) {
    g.tramo = tramo
    p.shield = rank(g, 'escudo')
    emit('tramo')
  }
  while (g.offered < g.offers.length && g.offers[g.offered].y <= g.camera + 18) deal(g, catalog)
  const pick = g.picks.find((o) => Math.abs(o.x - p.x) <= 0.81 && o.y >= p.y - 0.37 && o.y <= p.y + 1.65)
  if (pick) take(g, pick, emit, catalog)
}

function guards(g, emit, catalog) {
  const p = g.player
  // What an enemy brain may do besides moving its own actor.
  const api = {
    emit,
    catalog,
    fire: (actor, id, dir) => fire(g, actor, id, dir, catalog, emit),
    hurt: () => hurt(g, emit),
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
    if (Math.abs(dx) < def.contact) hurt(g, emit)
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
  b.x = clamp(b.x + b.dir * def.speed * (b.hp <= def.rageAt ? 2 : 1) * dt, 1.1, g.width - 1.1)
  if (b.x === 1.1) b.dir = 1
  if (b.x === g.width - 1.1) b.dir = -1
  if (gravity(g, b, 0.48) && b.jump <= 0) {
    b.vy = def.jump
    b.jump = def.interval
    emit('saltoboss')
  }
  if (Math.abs(b.x - p.x) < 1.03 && p.y < b.y + 2.3 && p.y + 1.25 > b.y) hurt(g, emit)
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
      hurt(g, emit)
      return true
    }
  } else if (b) {
    if (Math.abs(b.x - x) < 0.89 && y >= b.y && y <= b.y + 2.65) {
      // The rest of a fan is spent on the wound that its first drop opened.
      if (shot.volley && shot.volley === b.volley) return true
      if (b.dir * vx > 0) {
        b.volley = shot.volley
        b.hp--
        b.hit = 0.18
        b.dir *= -1
        emit('danoboss')
        if (!b.hp) {
          g.status = 'won'
          emit('win')
        }
      } else emit('blocked')
      return true
    }
  } else {
    // The box may sit behind the center of the drawing or above the base of its cell.
    const i = g.enemies.findIndex((e) => {
      const def = catalog.enemies[e.type]
      const center = e.x + (def.hitOffset || 0) * (e.aim ? e.facing : e.dir)
      return Math.abs(center - x) < def.hitWidth && y >= e.y + (def.hitBottom ?? -0.1) && y <= e.y + def.height
    })
    if (i !== -1) {
      const e = g.enemies[i]
      if (hook(catalog.enemies[e.type], 'blocks')?.(e, shot, g)) {
        emit('blocked')
        return true
      }
      if (--e.hp > 0) {
        e.hit = 0.18
        emit('danoboss')
        return true
      }
      g.enemies.splice(i, 1)
      g.kills++
      emit('kill')
      const fang = rank(g, 'colmillo')
      if (fang && (g.fangs = (g.fangs || 0) + 1) >= catalog.powers.colmillo.kills[fang - 1]) {
        g.fangs = 0
        p.hp++
        emit('corazon')
      }
      return true
    }
  }
  return false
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
    g.items.splice(i, 1)
    if (item.heart) p.hp++
    else g.coins++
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
    if (fly) fly(shot, g, dt)
    else {
      shot.x += shot.vx * dt
      if (shot.vy) shot.y += shot.vy * dt
    }
    if (impact(g, shot, emit, catalog)) g.shots.splice(i, 1)
    if (g.status !== 'playing') return
  }
  if (g.boss) bossTurn(g, emit, catalog)
  else guards(g, emit, catalog)
}
