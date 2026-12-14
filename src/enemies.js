// Tower enemies beyond the guard. The definitions are plain data and join the catalog in content.js.
// Functions live in brains, keyed by the brain name of a definition, so the catalog stays cloneable.
const fps = 9
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
// Exact at both ends.
const mix = (a, b, s) => a * (1 - s) + b * s

// Every sheet has the cycle on row 0 and one action on row 2, each followed by its mirror.
const skin = (sprite, action, frames) => ({
  sprite,
  columns: 6,
  rows: 4,
  clips: { run: { frames: [0, 1, 2, 3, 4, 5], fps }, [action]: { frames, fps, row: 2, loop: false } },
})

export const skins = {
  // Squash, stretch in the air, land.
  sprout: skin('brote', 'hop', [0, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5]),
  // The open mouth warns. Then the dive, the climb and the recovery.
  bat: skin('murcielago', 'dive', [0, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5]),
  // Frames 3 and 4 show the closed shell.
  snail: skin('caracol', 'hide', [0, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 5]),
  // The orb leaves the hand on frame 3.
  wizard: skin('hechicero', 'attack', [0, 1, 2, 3, 4, 5]),
}

// The phases of an action are counted in frames of its clip, so that what hurts is what is drawn.
// Distances are cells and rest is the pause in seconds between two actions.
export const enemies = {
  B: {
    skin: 'sprout',
    brain: 'sprout',
    onPlatform: true,
    speed: 0.7,
    reach: 1,
    contact: 0.62,
    hitWidth: 0.6,
    height: 1.15,
    health: 1,
    rest: 1.6,
    sight: 2,
    hop: 2.6,
    leap: 2,
    crouch: 4,
    air: 6,
    land: 2,
  },
  M: {
    skin: 'bat',
    brain: 'bat',
    onPlatform: false,
    speed: 2.2,
    reach: 1,
    contact: 0.5,
    hitWidth: 0.45,
    hitBottom: 0.3,
    height: 1.15,
    health: 1,
    rest: 1.8,
    roam: 3,
    range: 5,
    dive: 6,
    warn: 4,
    swoop: 9,
  },
  S: {
    skin: 'snail',
    brain: 'snail',
    onPlatform: true,
    speed: 0.6,
    reach: 1.1,
    contact: 0.88,
    hitWidth: 0.85,
    height: 1.3,
    health: 2,
    rest: 2.4,
    tuck: 3,
    shut: 13,
    out: 1,
  },
  H: {
    skin: 'wizard',
    brain: 'wizard',
    onPlatform: true,
    speed: 1.1,
    windup: 0.34,
    attack: 'orb',
    reach: 1.2,
    contact: 0.72,
    hitWidth: 0.7,
    hitOffset: -0.2,
    height: 1.7,
    health: 2,
    range: 7.5,
    sight: 3,
    cast: 6,
  },
}

// The orb leans towards the llama, aim cells above its feet, by at most drift cells per second.
export const attacks = {
  orb: {
    sprite: 'esfera',
    frames: 4,
    fps: 12,
    speed: 5.5,
    offset: 0.7,
    cooldown: 2.4,
    pattern: [[1.2]],
    sound: 'ataqueboss',
    brain: 'orb',
    drift: 2,
    aim: 0.7,
  },
}

// Frames of its action clip that an actor has played, counted as render.js does.
const played = (e, g) => (g.elapsed - (e.since || 0)) * fps

function begin(e, g, action) {
  e.action = action
  e.since = g.elapsed
}

function rest(e, def) {
  delete e.action
  e.delay = def.rest
}

// First update of an actor. Neighbors get different rhythms so that they do not act at once,
// and a flier keeps to the surroundings of the cell it was placed in.
function wake(e, def) {
  if (e.home !== undefined) return
  e.home = e.y
  e.delay = def.rest * ((e.x * 0.37) % 1)
  if (def.roam) {
    e.min = Math.max(e.min, e.x - def.roam)
    e.max = Math.min(e.max, e.x + def.roam)
  }
}

function patrol(e, def, dt) {
  e.x = clamp(e.x + e.dir * def.speed * dt, e.min, e.max)
}

// Whether a point is inside the 16 × 16 cells that the camera shows.
const shown = (g, x, y) => Math.abs(x - g.cameraX - 8) < 8 && Math.abs(y - g.camera - 8) < 8

export const brains = {
  sprout: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        if (e.delay > 0) return
        // The hop is decided as it squashes: onto a llama at its height, as far as the platform allows.
        const near = Math.abs(p.y - e.y) <= def.sight
        const to = clamp(near ? p.x : e.x + e.dir * def.hop, e.x - def.hop, e.x + def.hop)
        e.from = e.x
        e.to = clamp(to, e.min, e.max)
        e.dir = Math.sign(e.to - e.x) || e.dir
        begin(e, g, 'hop')
        emit('brinco')
      }
      const t = played(e, g) - def.crouch,
        s = clamp(t / def.air, 0, 1)
      e.x = clamp(mix(e.from, e.to, s), e.min, e.max)
      e.y = e.home + 4 * def.leap * s * (1 - s)
      if (t >= def.air + def.land) rest(e, def)
    },
  },
  bat: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        e.y = e.home
        const drop = e.home - p.y
        if (e.delay > 0 || Math.abs(p.x - e.x) >= def.range || drop < -def.reach || drop > def.dive) return
        begin(e, g, 'dive')
        emit('picado')
      }
      const t = played(e, g) - def.warn
      if (t < 0) {
        // The warning follows the llama as far as its range. The swoop is then fixed: down to that spot
        // and up on the far side, or back if that side is not its own.
        e.from = e.x
        e.mid = clamp(p.x, e.x - def.range, e.x + def.range)
        e.low = clamp(p.y, Math.max(0, e.home - def.dive), e.home)
        e.dir = Math.sign(e.mid - e.x) || e.dir
        return
      }
      const s = Math.min(1, t / def.swoop),
        to = clamp(2 * e.mid - e.from, e.min, e.max),
        [a, b, k] = s < 0.5 ? [e.from, e.mid, 2 * s] : [e.mid, to, 2 * s - 1]
      e.x = mix(a, b, k)
      e.y = e.home - 4 * (e.home - e.low) * s * (1 - s)
      e.dir = Math.sign(b - a) || e.dir
      if (s === 1) rest(e, def)
    },
  },
  snail: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type]
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        if (e.delay <= 0) {
          begin(e, g, 'hide')
          emit('concha')
        }
      } else if (played(e, g) >= def.tuck + def.shut + def.out) rest(e, def)
    },
    blocks(e, shot, g) {
      const def = enemies[e.type] ?? enemies.S,
        t = played(e, g) - def.tuck
      return e.action === 'hide' && t >= 0 && t < def.shut
    },
  },
  wizard: {
    move(e, g, dt, { catalog }) {
      const def = catalog.enemies[e.type],
        orb = catalog.attacks[def.attack],
        p = g.player,
        dx = p.x - e.x
      // No orb comes from outside the screen: the charge fizzles if its hand leaves the view.
      const visible = shown(g, e.x + e.dir * orb.offset, e.y + orb.pattern[0][0])
      if (e.action) {
        // It holds still until the clip ends, past the release.
        if (!visible) e.aim = 0
        if (played(e, g) >= def.cast) delete e.action
        return
      }
      const sees = dx * e.dir > 0 && Math.abs(dx) < def.range && Math.abs(p.y - e.y) <= def.sight
      if (visible && sees && e.delay <= 2 * dt) {
        begin(e, g, 'attack')
        e.delay = orb.cooldown
        // guards() counts this step too.
        e.aim = def.windup + dt
        e.facing = e.dir
        return
      }
      patrol(e, def, dt)
      // The cooldown never runs out by itself: guards() fires after the windup, but aiming is decided here.
      e.delay = Math.max(e.delay, 2 * dt)
    },
  },
  orb: {
    launch(shot, actor, g) {
      const def = attacks[shot.type] ?? attacks.orb,
        p = g.player
      const time = Math.abs((p.x - shot.x) / shot.vx) || 1
      shot.vy = clamp((p.y + def.aim - shot.y) / time, -def.drift, def.drift)
    },
    move(shot, g, dt) {
      shot.x += shot.vx * dt
      shot.y += (shot.vy || 0) * dt
    },
  },
}
