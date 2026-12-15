// The guardians of the towers after the first. Plain data joins the catalog in content.js and the
// brains live here, keyed by the brain of each definition, as for the enemies.
// The arena is 16 cells wide with its floor at height 1 and two small ledges at height 4.
const fps = 9
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const floor = 1

const skin = (sprite) => ({
  sprite,
  columns: 6,
  rows: 4,
  clips: { run: { frames: [0, 1, 2, 3, 4, 5], fps }, attack: { frames: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], fps, row: 2, loop: false } },
})

export const skins = {
  queen: skin('tejedora'),
  golem: skin('golem'),
  hawkking: skin('reyazor'),
  greatbell: skin('campanon'),
  spectre: skin('espectro'),
}

// health and rageAt are those of the second tower before the toughness of each tower. Under rageAt
// the guardian waits less between attacks and moves faster. interval is the pause between two attacks.
export const bosses = {
  // Tejedora: walks the ceiling and drops on a marked spot. Only on the floor can it be wounded.
  // From the ceiling it also lets venom fall where the llama is.
  tejedora: {
    skin: 'queen',
    brain: 'queen',
    // Big and heavy: a wide target on the floor, but its brood crawls after the llama.
    scale: 1.3,
    moves: 3,
    health: 15,
    rageAt: 6,
    hitWidth: 1.25,
    hitBottom: 0.4,
    height: 2.7,
    high: 9,
    speed: 2.4,
    interval: 1.6,
    warn: 0.75,
    fall: 15,
    rest: 1.5,
    climb: 4.5,
    drops: 3,
    venom: 'veneno',
    brood: 4,
    hatchling: 'cria',
  },
  // Gólem: walks after the llama and stamps, sending a wave of lava each way along the floor: jump it.
  // The core glows a moment after each stamp, and only then do drops break the stone. It also lobs embers.
  golem: {
    skin: 'golem',
    brain: 'golem',
    // A slow mountain: half the arena tall, it shakes rocks out of the ceiling.
    scale: 1.5,
    moves: 3,
    health: 24,
    rageAt: 9,
    hitWidth: 1.5,
    height: 3.4,
    speed: 0.8,
    interval: 1.9,
    quake: 4,
    warnQuake: 0.9,
    stamp: 7,
    glow: 1.1,
    wave: 'onda',
    lob: 'roca',
    flight: 1.1,
  },
  // Rey Azor: flies over the arena, marks a point and stoops through it; or hovers and throws a fan of
  // feathers at the llama. Drops shot up glance off its belly: hit it from the side.
  reyazor: {
    skin: 'hawkking',
    brain: 'hawkking',
    // Small and quick: a hard target that only stands still with its talons in the floor.
    scale: 0.8,
    health: 11,
    rageAt: 4,
    hitWidth: 0.75,
    hitBottom: 0.25,
    height: 1.6,
    high: 6,
    speed: 3.6,
    interval: 1.8,
    warn: 0.85,
    stoop: 11,
    stuck: 0.9,
    back: 6,
    feathers: 3,
    rageFeathers: 5,
    fan: 0.45,
    feather: 'pluma',
  },
  // Campanón: swings over the arena. Its peal is a ring as wide as the arena with a gap where the
  // clapper points: stand in the gap. It also lets the clapper fall and roll at the llama. Bronze
  // turns every drop but those shot up into its mouth.
  campanon: {
    skin: 'greatbell',
    brain: 'greatbell',
    // A great bronze bell that also rains clappers.
    scale: 1.25,
    moves: 3,
    health: 20,
    rageAt: 7,
    hitWidth: 1.25,
    hitBottom: 0.5,
    height: 2.9,
    high: 6.5,
    speed: 1.1,
    interval: 1.1,
    swing: 1,
    ring: 11,
    spread: 1.6,
    band: 0.6,
    gap: 0.3,
    clapper: 'badajo',
    carillon: 3,
  },
  // Espectro: fades away and comes back at the spot it marks beside the llama, or casts three orbs
  // that bend towards it. Faded, drops go through it.
  espectro: {
    skin: 'spectre',
    brain: 'spectre',
    // Its orbs shield it while it casts: wound it while it drifts or the moment it comes back.
    moves: 3,
    health: 13,
    rageAt: 5,
    hitWidth: 0.9,
    hitBottom: 0.3,
    height: 2.1,
    speed: 0.8,
    interval: 0.8,
    fade: 1.2,
    orbs: 3,
    spread: 0.35,
    orb: 'fatuo',
    curtain: 'velo',
    wisps: 7,
  },
}

export const attacks = {
  veneno: { sprite: 'escupida', frames: 2, fps: 10, speed: 0, offset: 0, cooldown: 1.6, pattern: [[0]], effect: 'poison' },
  onda: { sprite: 'ascua', frames: 4, fps: 12, speed: 6, offset: 1, cooldown: 1.4, pattern: [[0.35]], brain: 'creep', trail: false },
  // The embers of the golem burn out sooner than those of a jar.
  roca: { sprite: 'ascua', frames: 4, fps: 12, speed: 0, offset: 0.6, cooldown: 1.9, pattern: [[2.4]], brain: 'ember', gravity: 18, burn: 0.5, trail: false },
  pluma: { sprite: 'espina', frames: 2, fps: 10, speed: 5.5, offset: 0, cooldown: 1.3, pattern: [[1]] },
  // Wisps bend towards the llama, turn radians per second at most.
  fatuo: { sprite: 'esfera', frames: 4, fps: 12, speed: 4.5, offset: 0, cooldown: 1.3, pattern: [[1.2]], brain: 'wisp', turn: 0.8, effect: 'heavy' },
  // The brood of the Weaver: falls from the ceiling and scuttles along the floor.
  cria: { sprite: 'escupida', frames: 2, fps: 14, speed: 4, offset: 0, cooldown: 1, pattern: [[0]], brain: 'roll', gravity: 16, trail: false },
  // A slow curtain of wisps that falls straight, with one gap to stand in.
  velo: { sprite: 'esfera', frames: 4, fps: 12, speed: 2.6, offset: 0, cooldown: 1, pattern: [[0]], effect: 'heavy' },
  badajo: { sprite: 'badajo', frames: 2, fps: 8, speed: 5, offset: 0, cooldown: 1.5, pattern: [[0]], brain: 'roll', gravity: 18, trail: false, effect: 'rush' },
}

const begin = (b, g, phase) => {
  b.phase = phase
  b.since = g.elapsed
}
// Pause after an attack, shorter in rage.
function done(b, def) {
  delete b.phase
  delete b.action
  b.delay = def.interval * (b.calm ?? 1) * (b.hp <= b.rage ? 0.6 : 1)
  b.pattern = (b.pattern + 1) % (def.moves || 2)
}
const pace = (b, def) => def.speed * (b.hp <= b.rage ? 1.4 : 1)
function towards(b, to, speed, dt) {
  const dx = to.x - b.x,
    dy = to.y - b.y,
    far = Math.hypot(dx, dy),
    move = Math.min(far, speed * dt)
  if (far > 0) {
    b.x += (dx / far) * move
    b.y += (dy / far) * move
  }
  if (Math.abs(dx) > 0.05) b.dir = Math.sign(dx)
  return far <= move
}
const action = (b, g) => {
  b.action = 'attack'
  b.since = g.elapsed
}
const frames = (b, g) => (g.elapsed - b.since) * fps
const length = skins.queen.clips.attack.frames.length

export const brains = {
  queen: {
    start(b, def) {
      b.y = def.high
    },
    turn(b, g, dt, { emit, catalog }) {
      const def = catalog.bosses[b.type],
        p = g.player
      if (!b.phase) {
        b.y = def.high
        b.x = clamp(b.x + b.dir * pace(b, def) * dt, 1.5, g.width - 1.5)
        if (b.x === 1.5) b.dir = 1
        if (b.x === g.width - 1.5) b.dir = -1
        if ((b.delay -= dt) > 0) return
        if (b.pattern === 0) {
          b.spot = { x: clamp(p.x, 1.5, g.width - 1.5), y: floor }
          begin(b, g, 'aim')
          action(b, g)
          emit('picado')
        } else {
          begin(b, g, b.pattern === 1 ? 'venom' : 'brood')
          action(b, g)
        }
        return
      }
      if (b.phase === 'brood') {
        if (!b.spat && frames(b, g) >= 6) {
          b.spat = true
          const young = catalog.attacks[def.hatchling]
          const n = def.brood + (b.hp <= b.rage ? 2 : 0)
          for (let k = 0; k < n; k++) {
            const x = clamp(b.x + (k - (n - 1) / 2) * 1.1, 0.6, g.width - 0.6)
            g.shots.push({ type: def.hatchling, enemy: true, x, y: b.y, vx: 0.01, vy: 0, roll: (k % 2 ? 1 : -1) * young.speed * (0.8 + 0.1 * k), ttl: 4.5 })
          }
          emit('ataqueboss')
        }
        if (frames(b, g) >= length) {
          delete b.spat
          done(b, def)
        }
        return
      }
      if (b.phase === 'aim') {
        towards(b, { x: b.spot.x, y: def.high }, 9, dt)
        if (g.elapsed - b.since >= def.warn) b.phase = 'fall'
      } else if (b.phase === 'fall') {
        if (towards(b, b.spot, def.fall, dt)) {
          b.phase = 'floor'
          b.until = g.elapsed + def.rest
          emit('saltoboss')
        }
      } else if (b.phase === 'floor') {
        if (g.elapsed >= b.until) b.phase = 'climb'
      } else if (b.phase === 'climb') {
        if (towards(b, { x: b.x, y: def.high }, def.climb, dt)) {
          delete b.spot
          done(b, def)
        }
      } else if (b.phase === 'venom') {
        if (!b.spat && frames(b, g) >= 6) {
          b.spat = true
          for (let k = 0; k < def.drops; k++)
            g.shots.push({ type: def.venom, enemy: true, x: clamp(p.x + (k - (def.drops - 1) / 2) * 1.8, 0.5, g.width - 0.5), y: def.high + 0.5, vx: 0.01, vy: -7, ttl: 2.5 })
          emit('ataqueboss')
        }
        if (frames(b, g) >= length) {
          delete b.spat
          done(b, def)
        }
      }
    },
    // Hard as a nut while it hangs.
    blocks: (b) => b.phase !== 'floor',
  },
  golem: {
    turn(b, g, dt, { emit, catalog }) {
      const def = catalog.bosses[b.type],
        p = g.player
      b.y = floor
      if (!b.phase) {
        b.dir = Math.sign(p.x - b.x) || b.dir
        if (Math.abs(p.x - b.x) > 1.5) b.x = clamp(b.x + b.dir * pace(b, def) * dt, 1.2, g.width - 1.2)
        if ((b.delay -= dt) > 0) return
        begin(b, g, ['stamp', 'lob', 'quake'][b.pattern])
        action(b, g)
        b.fired = false
        if (b.phase === 'quake') {
          // The spots are marked first: one under the llama, the rest spread over the arena.
          const n = def.quake + (b.hp <= b.rage ? 2 : 0)
          b.rocks = [clamp(p.x, 0.6, g.width - 0.6)]
          for (let k = 1; k < n; k++) b.rocks.push(0.8 + ((p.x * 3.7 + k * (g.width - 1.6) / n) % (g.width - 1.6)))
        }
        return
      }
      if (b.phase === 'quake') {
        if (!b.fired && g.elapsed - b.since >= def.warnQuake) {
          b.fired = true
          for (const x of b.rocks) g.shots.push({ type: def.lob, enemy: true, x, y: 11, vx: 0.01, vy: -2, ttl: 3, burn: catalog.attacks[def.lob].burn })
          emit('saltoboss')
        }
        if (g.elapsed - b.since >= def.warnQuake + 0.6) {
          delete b.rocks
          done(b, def)
        }
        return
      }
      const t = frames(b, g)
      if (!b.fired && t >= def.stamp) {
        b.fired = true
        if (b.phase === 'stamp') {
          const wave = catalog.attacks[def.wave]
          for (const d of [-1, 1])
            g.shots.push({ type: def.wave, enemy: true, x: b.x + d * wave.offset, y: floor + wave.pattern[0][0], vx: d * wave.speed, min: 0, max: g.width, ttl: 4 })
          b.glow = g.elapsed + def.glow
          emit('saltoboss')
        } else {
          const ember = catalog.attacks[def.lob]
          for (const to of [p.x, clamp(p.x + (p.x < b.x ? -2.5 : 2.5), 0.5, g.width - 0.5)]) {
            const x = b.x + b.dir * 0.6,
              y = floor + 2.4,
              time = def.flight
            g.shots.push({ type: def.lob, enemy: true, x, y, vx: (to - x) / time, vy: (floor + 0.3 - y) / time + (ember.gravity * time) / 2, ttl: 3, burn: ember.burn })
          }
          emit('ataqueboss')
        }
      }
      if (t >= length) done(b, def)
    },
    // Only the glowing core gives way.
    blocks: (b, shot, g) => !(g.elapsed < (b.glow ?? 0)),
  },
  hawkking: {
    start(b, def) {
      b.y = def.high
    },
    turn(b, g, dt, { emit, catalog }) {
      const def = catalog.bosses[b.type],
        p = g.player
      if (!b.phase) {
        b.x = clamp(b.x + b.dir * pace(b, def) * dt, 1.2, g.width - 1.2)
        b.y = def.high + 0.3 * Math.sin(g.elapsed * 3)
        if (b.x === 1.2) b.dir = 1
        if (b.x === g.width - 1.2) b.dir = -1
        if ((b.delay -= dt) > 0) return
        if (b.pattern === 0) {
          // It marks the ground under the llama, even in the middle of a jump.
          b.spot = { x: p.x, y: (p.grounded ? p.y : floor) + 0.6 }
          begin(b, g, 'aim')
          emit('picado')
        } else begin(b, g, 'fan')
        action(b, g)
        return
      }
      if (b.phase === 'aim') {
        if (g.elapsed - b.since >= def.warn) {
          const dx = b.spot.x - b.x,
            dy = b.spot.y - b.y,
            far = Math.hypot(dx, dy) || 1
          b.past = { x: clamp(b.spot.x + (dx / far) * 2, 0.8, g.width - 0.8), y: Math.max(floor + 0.3, b.spot.y + (dy / far) * 2) }
          b.phase = 'stoop'
        }
      } else if (b.phase === 'stoop') {
        // The dive holds the folded wings.
        b.since = Math.min(b.since, g.elapsed - 7 / fps)
        if (towards(b, b.past, def.stoop * (b.hp <= b.rage ? 1.15 : 1), dt)) {
          // Only the floor or a ledge holds its talons; ending in the air it climbs straight back.
          if (b.y <= b.spot.y) {
            begin(b, g, 'stuck')
            emit('blocked')
          } else {
            b.phase = 'back'
            b.past = { x: clamp(b.x + b.dir * 4, 1.2, g.width - 1.2), y: def.high }
          }
        }
      } else if (b.phase === 'stuck') {
        // The talons sink into the floor: a moment with the wings spread, open on every side.
        if (g.elapsed - b.since >= def.stuck * (b.hp <= b.rage ? 0.75 : 1)) {
          b.phase = 'back'
          b.past = { x: clamp(b.x + b.dir * 4, 1.2, g.width - 1.2), y: def.high }
        }
      } else if (b.phase === 'back') {
        if (towards(b, b.past, def.back, dt)) {
          delete b.spot
          delete b.past
          done(b, def)
        }
      } else {
        if (!b.fired && frames(b, g) >= 6) {
          b.fired = true
          const feather = catalog.attacks[def.feather]
          const aim = Math.atan2(p.y + 0.7 - (b.y + 1), p.x - b.x)
          const n = b.hp <= b.rage ? def.rageFeathers ?? def.feathers : def.feathers
          for (let k = 0; k < n; k++) {
            const a = aim + (k - (n - 1) / 2) * def.fan * (def.feathers - 1) / Math.max(1, n - 1)
            g.shots.push({ type: def.feather, enemy: true, x: b.x, y: b.y + 1, vx: Math.cos(a) * feather.speed, vy: Math.sin(a) * feather.speed, ttl: 2.5 })
          }
          emit('ataqueboss')
        }
        if (frames(b, g) >= length) {
          delete b.fired
          done(b, def)
        }
      }
    },
    // Stuck in the floor or climbing back with its wings open, it only hurts in the dive.
    harmless: (b) => b.phase === 'back' || b.phase === 'stuck',
    // Hard feathers underneath: it is wounded from the side, from the ledges or as it dives. Once
    // the llama has dodged the stoop, it sticks in the floor and then climbs back with its wings
    // open and the belly bare: the moment to punish it.
    blocks: (b, shot) => b.phase !== 'back' && b.phase !== 'stuck' && (shot.vy || 0) > 0.5,
  },
  greatbell: {
    start(b, def) {
      b.y = def.high
      b.swing = 0
    },
    turn(b, g, dt, { emit, catalog, hurt }) {
      const def = catalog.bosses[b.type],
        p = g.player
      // A slow pendulum across the arena, still while it peals.
      if (b.phase !== 'peal') b.swing = (b.swing || 0) + pace(b, def) * dt
      const x = g.width / 2 + 5 * Math.sin(b.swing)
      b.dir = Math.sign(x - b.x) || b.dir
      b.x = x
      b.y = def.high
      if (!b.phase) {
        if ((b.delay -= dt) > 0) return
        b.count = (b.count || 0) + 1
        if (b.pattern === 0) {
          // The gap points at a spot of the floor that changes from one peal to the next.
          const spot = 2 + ((b.count * 5.3) % (g.width - 4))
          b.gap = Math.atan2(floor + 0.7 - (b.y + 1.2), spot - b.x)
          b.gapAt = spot
          begin(b, g, 'peal')
        } else begin(b, g, b.pattern === 1 ? 'drop' : 'carillon')
        action(b, g)
        b.fired = false
        return
      }
      if (b.phase === 'peal') {
        const t = g.elapsed - b.since - def.swing
        if (t >= 0 && !b.fired) {
          b.fired = true
          emit('ataqueboss')
        }
        b.ring = t < 0 ? 0 : (def.ring * t) / def.spread
        const dx = p.x - b.x,
          dy = p.y + 0.68 - (b.y + 1.2),
          far = Math.hypot(dx, dy)
        let off = Math.abs(Math.atan2(dy, dx) - b.gap)
        if (off > Math.PI) off = 2 * Math.PI - off
        if (b.ring > 0 && Math.abs(far - b.ring) < def.band && off > def.gap) hurt()
        if (b.ring > def.ring) {
          delete b.ring
          delete b.gap
          delete b.gapAt
          done(b, def)
        }
      } else {
        if (!b.fired && frames(b, g) >= 6) {
          b.fired = true
          const clapper = catalog.attacks[def.clapper]
          if (b.phase === 'carillon') {
            // Clappers from both sides and the middle, rolling every way: jump the right one.
            const n = def.carillon
            for (let k = 0; k < n; k++) {
              const x = 2 + (k * (g.width - 4)) / (n - 1)
              g.shots.push({ type: def.clapper, enemy: true, x, y: b.y + 1, vx: 0.01, vy: 0, roll: (k % 2 ? -1 : 1) * clapper.speed * 0.8, ttl: 5 })
            }
          } else g.shots.push({ type: def.clapper, enemy: true, x: b.x, y: b.y, vx: 0.01, vy: 0, roll: (Math.sign(p.x - b.x) || 1) * clapper.speed, ttl: 5 })
          emit('blocked')
        }
        if (frames(b, g) >= length) done(b, def)
      }
    },
    // While it peals the mouth rings shut.
    blocks: (b, shot) => b.phase === 'peal' || !((shot.vy || 0) > 0.5),
  },
  spectre: {
    start(b) {
      b.y = 1.7
    },
    turn(b, g, dt, { emit, catalog }) {
      const def = catalog.bosses[b.type],
        p = g.player
      if (!b.phase) {
        b.faded = false
        const to = { x: p.x + (b.x < p.x ? -3.5 : 3.5), y: 1.7 + 0.3 * Math.sin(g.elapsed * 2) }
        towards(b, { x: clamp(to.x, 1, g.width - 1), y: to.y }, pace(b, def), dt)
        b.dir = Math.sign(p.x - b.x) || b.dir
        if ((b.delay -= dt) > 0) return
        if (b.pattern === 0) {
          // The spot where it will come back is marked while it is away.
          const side = p.x < g.width / 2 ? 1 : -1
          b.spot = { x: clamp(p.x + side * 3, 1, g.width - 1), y: 1.7 }
          b.faded = true
          begin(b, g, 'away')
          emit('picado')
        } else {
          begin(b, g, b.pattern === 1 ? 'cast' : 'curtain')
          action(b, g)
          b.fired = false
        }
        return
      }
      if (b.phase === 'curtain') {
        if (!b.fired && frames(b, g) >= 6) {
          b.fired = true
          // A row of wisps falls from above, with one gap away from the llama to run to.
          const n = def.wisps
          const step = (g.width - 1) / n
          const gap = Math.floor(((p.x < g.width / 2 ? 0.6 : 0.15) + (g.elapsed % 1) * 0.25) * n)
          const fall = catalog.attacks[def.curtain].speed * (b.hp <= b.rage ? 1.3 : 1)
          for (let k = 0; k < n; k++) {
            if (k === gap) continue
            g.shots.push({ type: def.curtain, enemy: true, x: 0.5 + step * (k + 0.5), y: 10, vx: 0.01, vy: -fall, ttl: 4.5 })
          }
          emit('ataqueboss')
        }
        if (frames(b, g) >= length) done(b, def)
        return
      }
      if (b.phase === 'away') {
        if (g.elapsed - b.since >= def.fade * (b.hp <= b.rage ? 0.75 : 1)) {
          Object.assign(b, { x: b.spot.x, y: b.spot.y, faded: false, dir: Math.sign(p.x - b.spot.x) || b.dir })
          delete b.spot
          action(b, g)
          b.phase = 'back'
        }
      } else if (b.phase === 'back') {
        if (frames(b, g) >= length) done(b, def)
      } else {
        if (!b.fired && frames(b, g) >= 6) {
          b.fired = true
          const orb = catalog.attacks[def.orb]
          const aim = Math.atan2(p.y + 0.7 - (b.y + 1.2), p.x - b.x)
          for (let k = 0; k < def.orbs; k++) {
            const a = aim + (k - (def.orbs - 1) / 2) * def.spread
            g.shots.push({ type: def.orb, enemy: true, x: b.x, y: b.y + 1.2, vx: Math.cos(a) * orb.speed, vy: Math.sin(a) * orb.speed, ttl: 2.6 })
          }
          emit('ataqueboss')
        }
        if (frames(b, g) >= length) done(b, def)
      }
    },
    // The orbs it gathers shield it while it casts.
    blocks: (b) => b.phase === 'cast',
  },
  wisp: {
    move(shot, g, dt) {
      const def = attacks[shot.type] ?? attacks.fatuo
      const speed = Math.hypot(shot.vx, shot.vy)
      const now = Math.atan2(shot.vy, shot.vx)
      let want = Math.atan2(g.player.y + 0.7 - shot.y, g.player.x - shot.x) - now
      want = Math.atan2(Math.sin(want), Math.cos(want))
      const a = now + clamp(want, -def.turn * dt, def.turn * dt)
      shot.vx = Math.cos(a) * speed
      shot.vy = Math.sin(a) * speed
      shot.x += shot.vx * dt
      shot.y += shot.vy * dt
    },
  },
  // The clapper falls, then rolls along the floor towards where the llama was.
  roll: {
    move(shot, g, dt) {
      const def = attacks[shot.type] ?? attacks.badajo
      if (shot.y > floor + 0.35) {
        shot.vy -= def.gravity * dt
        shot.y = Math.max(floor + 0.35, shot.y + shot.vy * dt)
        return
      }
      shot.vy = 0
      shot.vx = shot.roll
      shot.x += shot.vx * dt
    },
  },
}
