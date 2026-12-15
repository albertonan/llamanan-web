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

// The bestiary of the upper towers: 36 × 40 cells, one sheet per state of damage, worst last.
const beast = (sprite, action, frames, states = 2) => ({
  ...skin(sprite, action, frames),
  worn: [sprite, sprite + '-herido', sprite + '-roto'].slice(0, states),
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
  // The flower opens and the needles stand out on frames 2 to 4.
  cactus: beast('cardon', 'bloom', [0, 1, 1, 2, 2, 3, 3, 4, 5, 5]),
  // Legs fold tight, then the drop on frame 4.
  spider: beast('hiladora', 'drop', [0, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5]),
  // The glaze splits and the cork blows off on frame 4.
  jar: beast('cantaro', 'pop', [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], 3),
  // Wings fold into a point on frame 4.
  hawk: beast('azor', 'stoop', [0, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5]),
  // The throat swells, the tongue is out on frames 3 and 4.
  toad: beast('sapo', 'lash', [0, 1, 1, 2, 2, 3, 4, 4, 5, 5]),
  // Head down on frames 2 and 3, the rush on frame 4.
  ram: beast('carnero', 'charge', [0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 5, 5], 3),
  // The candles go up and apart, and the fire leaves on frame 4.
  candle: beast('veladora', 'raise', [0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5], 3),
  // The swing grows and the peal sounds on frames 3 and 4.
  bell: beast('campana', 'peal', [0, 1, 1, 2, 2, 3, 3, 4, 4, 5], 3),
  // It gathers itself and bites with its mouth open on frames 2 to 4.
  ghost: beast('anima', 'bite', [0, 1, 1, 2, 2, 3, 4, 4, 5]),
  // It darkens, crackles on frames 2 and 3 and lets the bolt go on frame 4.
  cloud: beast('nubarron', 'bolt', [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]),
  // The head rears and the mouth is open on frames 3 and 4.
  gargoyle: beast('gargola', 'spit', [0, 1, 1, 2, 2, 3, 3, 4, 4, 5], 3),
  // The cap squashes, then the spores burst on frames 3 and 4.
  mushroom: beast('seta', 'puff', [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]),
  // Wings wide and the dust shaken off on frames 3 and 4.
  moth: beast('polilla', 'dust', [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]),
  // Crouch, the leap on frames 3 and 4, and the landing.
  cricket: beast('grillo', 'leap', [0, 1, 1, 2, 3, 3, 4, 4, 4, 4, 5]),
  // The pests: the last frame is held for as long as the dart, the dive or the clinging lasts.
  // The fly rubs its forelegs on frames 0 to 3, then streaks.
  fly: beast('moscon', 'dart', [0, 1, 2, 3, 4, 5]),
  // The wasp curls its sting under it on frames 1 to 4 and dives on frame 5.
  wasp: beast('avispa', 'sting', [0, 1, 2, 3, 4, 5]),
  // The mosquito whines with its beak down on frames 0 to 3, lunges on frame 4 and drinks on frame 5.
  mosquito: beast('zancudo', 'latch', [0, 1, 2, 3, 4, 5]),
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
    runHealth: 3,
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
    aimed: { range: 8, vertical: 6, windup: 0.42 },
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
  // The upper towers. Each has a way of moving and an attack of its own. from is the first tower
  // of a run where it may appear.
  // Cardón: never moves. It blooms and throws five spines, from one side over its head to the other.
  P: {
    from: 2,
    skin: 'cactus',
    brain: 'cactus',
    onPlatform: true,
    speed: 0,
    reach: 1,
    contact: 0.7,
    hitWidth: 0.7,
    height: 1.45,
    health: 2,
    rest: 2.6,
    range: 6,
    sight: 5,
    release: 7,
    shot: 'espina',
    spines: 5,
    life: 0.95,
  },
  // Hiladora: hangs from its thread and drops onto a llama passing below, then climbs back.
  T: {
    from: 2,
    skin: 'spider',
    brain: 'spider',
    onPlatform: false,
    speed: 0.8,
    reach: 0.9,
    contact: 0.55,
    hitWidth: 0.55,
    hitBottom: 0.2,
    height: 1.25,
    health: 1,
    rest: 1.4,
    roam: 2,
    under: 1.3,
    drop: 6,
    warn: 3,
    fall: 12,
    hold: 0.5,
    climb: 2.5,
  },
  // Cántaro: shuffles along its ledge and lobs an ember where the llama stood. It burns a while.
  A: {
    from: 2,
    skin: 'jar',
    brain: 'jar',
    onPlatform: true,
    speed: 0.5,
    reach: 1,
    contact: 0.75,
    hitWidth: 0.75,
    height: 1.55,
    health: 3,
    rest: 2.8,
    range: 7,
    sight: 4,
    release: 7,
    shot: 'ascua',
    flight: 1.1,
  },
  // Azor: crosses the whole tower at its height, marks a point under it and stoops in a straight line.
  Q: {
    from: 2,
    skin: 'hawk',
    brain: 'hawk',
    onPlatform: false,
    speed: 3,
    reach: 1,
    contact: 0.6,
    hitWidth: 0.6,
    hitBottom: 0.4,
    height: 1.4,
    health: 1,
    rest: 2.4,
    range: 7,
    below: [1.5, 7],
    warn: 0.55,
    stoop: 13,
    back: 5,
  },
  // Sapo: hops in short arcs and lashes its tongue three cells and a half along its ledge.
  G: {
    from: 2,
    skin: 'toad',
    brain: 'toad',
    onPlatform: true,
    speed: 0,
    reach: 1,
    contact: 0.7,
    hitWidth: 0.75,
    height: 1.1,
    health: 2,
    rest: 1.5,
    hop: 1.6,
    leap: 0.9,
    air: 0.45,
    tongue: 3.5,
    lash: [5, 8],
  },
  // Carnero: paws the ground and charges to the end of its ledge. The horns stop drops from the front
  // while it rushes, and a llama caught by them is thrown up.
  R: {
    from: 3,
    skin: 'ram',
    brain: 'ram',
    onPlatform: true,
    speed: 1.1,
    reach: 1,
    contact: 0.8,
    hitWidth: 0.8,
    height: 1.4,
    health: 3,
    rest: 2.2,
    sight: 6.5,
    paw: 6,
    charge: 8,
    daze: 0.9,
    toss: 0.6,
  },
  // Veladora: raises its candles and sends a cold flame each way along its ledge. Jump over it.
  V: {
    from: 3,
    skin: 'candle',
    brain: 'candle',
    onPlatform: true,
    speed: 0.6,
    reach: 1,
    contact: 0.7,
    hitWidth: 0.7,
    height: 1.5,
    health: 2,
    rest: 3,
    range: 7,
    sight: 2,
    release: 8,
    shot: 'llamafria',
  },
  // Campana: hovers in place, swings and peals. The ring spreads three cells and a half: be outside it.
  K: {
    from: 3,
    skin: 'bell',
    brain: 'bell',
    onPlatform: false,
    speed: 0.7,
    reach: 1.2,
    contact: 0.7,
    hitWidth: 0.75,
    hitBottom: 0.2,
    height: 1.6,
    health: 3,
    rest: 3.2,
    roam: 1.5,
    sight: 4.2,
    swing: 6,
    ring: 3.6,
    spread: 0.5,
    band: 0.55,
  },
  // Ánima: drifts after the llama through anything, and fades now and then. Faded, it neither hurts
  // nor can be hurt. Solid and close, it gathers itself and lunges.
  N: {
    from: 4,
    skin: 'ghost',
    brain: 'ghost',
    onPlatform: false,
    speed: 1.2,
    reach: 0.9,
    contact: 0.55,
    hitWidth: 0.6,
    hitBottom: 0.2,
    height: 1.3,
    health: 2,
    rest: 1.8,
    leash: 3.5,
    solid: 2.6,
    faint: 1.8,
    near: 2.6,
    gather: 4,
    lunge: 9,
    dash: 2.6,
  },
  // Nubarrón: follows the llama from above and, once over it, lets a bolt fall to the first ledge below.
  U: {
    from: 4,
    skin: 'cloud',
    brain: 'cloud',
    onPlatform: false,
    speed: 1.5,
    reach: 0.8,
    contact: 0.8,
    hitWidth: 0.85,
    hitBottom: 0.3,
    height: 1.3,
    health: 2,
    rest: 2.6,
    roam: 4,
    below: [1, 7],
    charge: 7,
    strike: 0.25,
    width: 0.55,
  },
  // Gárgola: never leaves its perch. It turns to the llama and spits three times along its row.
  Z: {
    from: 2,
    skin: 'gargoyle',
    brain: 'gargoyle',
    onPlatform: true,
    speed: 0,
    reach: 1,
    contact: 0.75,
    hitWidth: 0.75,
    height: 1.4,
    health: 3,
    rest: 2.4,
    range: 7.5,
    sight: 1.2,
    bursts: [5, 6.5, 8],
    shot: 'escupida',
  },
  // Seta: rooted and harmless until the llama comes close. Then it squashes and puffs spores around.
  F: {
    from: 2,
    skin: 'mushroom',
    brain: 'mushroom',
    onPlatform: true,
    speed: 0,
    reach: 1,
    contact: 0.6,
    hitWidth: 0.7,
    height: 1.35,
    health: 2,
    rest: 1.8,
    near: 2.6,
    release: 6,
    cloud: 1.9,
    linger: 1.2,
  },
  // Polilla: flies in a figure of eight and shakes off dust that drifts down on a llama below.
  X: {
    from: 3,
    skin: 'moth',
    brain: 'moth',
    onPlatform: false,
    speed: 0.9,
    reach: 0.9,
    contact: 0.6,
    hitWidth: 0.7,
    hitBottom: 0.3,
    height: 1.3,
    health: 1,
    rest: 2.4,
    loop: [3, 0.9],
    below: [1, 7],
    under: 2.5,
    release: 6,
    shot: 'polvo',
    motes: 3,
  },
  // Grillo: leaps from ledge to ledge, up or down, to the one nearest the llama.
  J: {
    from: 3,
    skin: 'cricket',
    brain: 'cricket',
    onPlatform: true,
    speed: 0,
    reach: 1,
    contact: 0.65,
    hitWidth: 0.65,
    height: 1.1,
    health: 2,
    rest: 1.6,
    crouch: 3,
    flight: 0.7,
    arc: 1.6,
    rise: 4,
    side: 5,
  },
  // The pests: tiny, quick and frail. Their health does not grow with the towers (frail), their box
  // is a speck, and a touch only chips the llama: effects.chip in content.js has a share for each.
  // Moscón: buzzes in a jittery knot around its post. Near the llama it stops to rub its legs, marks
  // the spot and darts through it in a straight line, then buzzes back.
  Y: {
    from: 3,
    skin: 'fly',
    brain: 'fly',
    onPlatform: false,
    frail: true,
    speed: 2.2,
    reach: 0.7,
    contact: 0.4,
    hitWidth: 0.3,
    hitBottom: 0.3,
    height: 0.85,
    health: 1,
    rest: 1.6,
    loop: [1.6, 0.7],
    jitter: 0.22,
    sight: 4.5,
    warn: 4,
    dart: 10,
    past: 1.5,
    back: 4,
  },
  // Avispa: zigzags along its beat. It curls its sting, marks a spot below and comes down to it in
  // a zigzag of zags, sits there a moment and climbs back. The sting only poisons.
  W: {
    from: 3,
    skin: 'wasp',
    brain: 'wasp',
    onPlatform: false,
    frail: true,
    effect: 'poison',
    speed: 2.4,
    reach: 0.7,
    contact: 0.4,
    hitWidth: 0.32,
    hitBottom: 0.3,
    height: 0.9,
    health: 1,
    rest: 2.2,
    roam: 3,
    zig: 0.45,
    range: 4,
    below: [-0.5, 5],
    warn: 5,
    zags: 3,
    swing: 0.7,
    dive: 7,
    hold: 0.4,
    climb: 3,
  },
  // Zancudo: bobs lazily near its post. When the llama comes near it whines, marks the spot and
  // lunges. If it lands it clings and sips a share of a life every so often, blinking or not, until
  // the llama jumps or it is full. Clinging, drops pass it by; full, it flies home slowly.
  D: {
    from: 4,
    skin: 'mosquito',
    brain: 'mosquito',
    onPlatform: false,
    frail: true,
    speed: 0.9,
    reach: 0.7,
    contact: 0.4,
    hitWidth: 0.3,
    hitBottom: 0.3,
    height: 0.9,
    health: 1,
    rest: 2.4,
    roam: 1.5,
    bob: 0.35,
    near: 3.2,
    warn: 4,
    lunge: 7,
    past: 0.8,
    every: 1.1,
    sips: 3,
    back: 2.5,
    full: 0.5,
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
    effect: 'heavy',
  },
  // Spines fly straight. Embers are lobbed and burn where they land. The cold flame runs along a ledge.
  espina: { sprite: 'espina', frames: 2, fps: 10, speed: 6, offset: 0, cooldown: 2.6, pattern: [[0.8]] },
  ascua: { sprite: 'ascua', frames: 4, fps: 12, speed: 0, offset: 0.3, cooldown: 2.8, pattern: [[1.5]], brain: 'ember', gravity: 18, burn: 1.8, effect: 'sticky' },
  escupida: { sprite: 'escupida', frames: 2, fps: 10, speed: 7, offset: 0.7, cooldown: 2.4, pattern: [[0.95]], effect: 'poison' },
  polvo: { sprite: 'polvo', frames: 2, fps: 6, speed: 0, offset: 0, cooldown: 2.4, pattern: [[0.2]], brain: 'drift', fall: 2.4, sway: 0.8, trail: false, effect: 'drift' },
  llamafria: { sprite: 'llamafria', frames: 4, fps: 12, speed: 4.5, offset: 0.5, cooldown: 3, pattern: [[0.35]], brain: 'creep', trail: false, effect: 'slow' },
}

// Frames of its action clip that an actor has played, counted as render.js does.
const played = (e, g) => (g.elapsed - (e.since || 0)) * fps

// Shapes of active attacks. Passing through a neighbour on patrol is harmless.
export function attackArea(e, g, def) {
  if (e.column) return (x, y) => Math.abs(x - e.column.x) < 0.65 && Math.abs(y - e.column.y) < 3.8
  if (e.bolt?.live) return (x, y) => Math.abs(x - e.bolt.x) < def.width && y > e.bolt.bottom && y < e.bolt.top
  if (e.ring > 0) return (x, y) => Math.abs(Math.hypot(x - e.x, y - e.y - 0.9) - e.ring) < def.band
  if (e.spores) return (x, y) => Math.hypot(x - e.x, y - e.y - 1) < def.cloud
  if (e.tongue > 0) return (x, y) => (x - e.x) * e.dir > 0 && Math.abs(x - e.x) < e.tongue && Math.abs(y - e.y - 0.65) < 0.65
  if ((e.rush && !e.dazed) || e.dash || e.phase === 'stoop' || e.phase === 'fall' ||
      e.phase === 'dart' || e.phase === 'dive' || e.phase === 'lunge' ||
      (e.action === 'dive' && played(e, g) >= (e.cut ? 3 : def.warn)) ||
      (e.action === 'hop' && e.y > e.home) || (e.action === 'leap' && e.leap)) {
    return (x, y) => Math.abs(x - e.x) < def.contact + 0.2 && Math.abs(y - e.y - 0.7) < def.reach
  }
}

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

// A straight flight to a point at a speed. True once there.
function toward(e, to, speed, dt) {
  const dx = to.x - e.x,
    dy = to.y - e.y,
    far = Math.hypot(dx, dy),
    move = Math.min(far, speed * dt)
  if (far > 0) {
    e.x += (dx / far) * move
    e.y += (dy / far) * move
  }
  if (Math.abs(dx) > 0.01) e.dir = Math.sign(dx)
  return far <= move
}

// A point a little beyond the spot, on the line from the actor, kept inside the tower.
function beyond(e, g, spot, past) {
  const dx = spot.x - e.x,
    dy = spot.y - e.y,
    far = Math.hypot(dx, dy) || 1
  return { x: clamp(spot.x + (dx / far) * past, 0.4, g.width - 0.4), y: Math.max(0.2, spot.y + (dy / far) * past) }
}

// A zigzag between -1 and 1 that starts and ends at 0 after n whole zags.
const zigzag = (s, n) => (2 / Math.PI) * Math.asin(Math.sin(Math.PI * n * s))

// Whether a point is inside the 16 × 16 cells that the camera shows.
const shown = (g, x, y) => Math.abs(x - g.cameraX - 8) < 8 && Math.abs(y - g.camera - 8) < 8

// On the way up the llama gives away a possible landing. Read the jump once,
// never the keys: reversing, braking or a second jump beats the prediction.
export function landing(g) {
  const p = g.player
  if (p.vy <= 1) return null
  const apex = p.y + p.vy ** 2 / 106
  for (let y = Math.floor(apex); y > p.y; y--) {
    const time = (p.vy + Math.sqrt(Math.max(0, p.vy ** 2 - 106 * (y - p.y)))) / 53
    const end = p.x + p.vx * time
    let best, cost = Infinity
    for (const [a, b] of g.floors[y] || []) {
      const x = (a + b) / 2
      if (Math.abs(x - p.x) > time * 10 + 1 || (x - p.x) * p.vx < -6) continue
      const d = Math.abs(x - end)
      if (d < cost) {
        best = { x, y }
        cost = d
      }
    }
    if (best) return best
  }
  return null
}

// A running bat cuts across the next landing instead of diving below a jumping llama.
function intercept(e, g, def, emit) {
  if (!e.cut) {
    if (e.action || e.delay > 0 || !shown(g, e.x, e.y + 0.6)) return false
    const target = landing(g)
    if (!target || Math.abs(target.x - e.x) > def.range || Math.abs(target.y - e.home) > 4) return false
    begin(e, g, 'dive')
    e.from = e.x
    e.cut = target
    e.dir = Math.sign(target.x - e.x) || e.dir
    emit('picado')
  }
  const elapsed = played(e, g) - 3
  const s = clamp(elapsed / 3, 0, 1)
  const back = clamp((elapsed - 3) / 6, 0, 1)
  e.x = mix(mix(e.from, e.cut.x, s), clamp(2 * e.cut.x - e.from, e.min, e.max), back)
  e.y = mix(e.home, e.cut.y, s - back)
  if (back === 1) {
    delete e.cut
    rest(e, def)
  }
  return true
}

export const brains = {
  sprout: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        if (e.delay > 0) return
        if (g.offers) {
          // A sprout crouches, springs into the path of a jump, then roots again.
          if (Math.abs(p.y - e.home) > 4.5 || Math.abs(p.x - e.x) > 6) return
          const to = landing(g)
          if (to && Math.abs(to.x - e.x) < 4.5 && Math.abs(to.y - e.home) <= 2) {
            e.from = e.x
            e.cut = to
            e.dir = Math.sign(to.x - e.x) || e.dir
            begin(e, g, 'hop')
            emit('brinco')
            return
          }
        }
        // The hop is decided as it squashes: onto a llama at its height, as far as the platform allows.
        const near = Math.abs(p.y - e.y) <= def.sight
        const to = clamp(near ? p.x : e.x + e.dir * def.hop, e.x - def.hop, e.x + def.hop)
        e.from = e.x
        e.to = clamp(to, e.min, e.max)
        e.dir = Math.sign(e.to - e.x) || e.dir
        begin(e, g, 'hop')
        emit('brinco')
      }
      if (e.cut) {
        const s = clamp((played(e, g) - 3) / 6, 0, 1)
        const lunge = 4 * s * (1 - s)
        e.x = mix(e.from, e.cut.x, lunge)
        e.y = mix(e.home, e.cut.y, lunge) + 0.6 * Math.abs(Math.sin(s * 2 * Math.PI))
        if (s === 1) {
          delete e.cut
          rest(e, def)
        }
        return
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
      if (g.offers && intercept(e, g, def, emit)) return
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
          if (g.offers) {
            // The closed shell rolls the length of the ledge, then opens at the edge.
            e.from = e.x
            e.to = g.player.x < e.x ? e.min : e.max
            e.dir = Math.sign(e.to - e.from) || e.dir
          }
          begin(e, g, 'hide')
          emit('concha')
        }
      } else if (played(e, g) >= def.tuck + def.shut + def.out) rest(e, def)
      else if (g.offers && e.to !== undefined) e.x = mix(e.from, e.to, clamp((played(e,g) - 5) / 5, 0, 1))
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

  // The upper towers. Times in frames are those of the action clip, at 9 per second.
  cactus: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player,
        dx = p.x - e.x,
        dy = p.y - e.y
      wake(e, def)
      if (!e.action) {
        e.dir = Math.sign(dx) || e.dir
        if (e.delay <= 0 && Math.abs(dx) < def.range && dy > -1 && dy < def.sight && shown(g, e.x, e.y + 1)) {
          begin(e, g, 'bloom')
          e.fired = false
        }
        return
      }
      if (!e.fired && played(e, g) >= def.release) {
        e.fired = true
        const attack = catalog.attacks[def.shot]
        // From one side over the top to the other.
        for (let i = 0; i < def.spines; i++) {
          const angle = (Math.PI * i) / (def.spines - 1)
          g.shots.push({
            type: def.shot,
            enemy: true,
            x: e.x,
            y: e.y + attack.pattern[0][0],
            vx: Math.cos(angle) * attack.speed,
            vy: Math.sin(angle) * attack.speed,
            ttl: def.life,
          })
        }
        emit('ataqueboss')
      }
      if (played(e, g) >= catalog.skins[def.skin].clips.bloom.frames.length) rest(e, def)
    },
  },
  spider: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        e.y = e.home + 0.15 * Math.sin(g.elapsed * 2 + e.x)
        const drop = e.home - p.y
        if (e.delay > 0 || Math.abs(p.x - e.x) > def.under || drop < 0.5 || drop > def.drop || !shown(g, e.x, e.y)) return
        begin(e, g, 'drop')
        e.low = Math.max(e.home - def.drop, p.y)
        e.phase = 'tell'
        emit('picado')
      }
      if (e.phase === 'tell') {
        if (played(e, g) >= def.warn) e.phase = 'fall'
      } else if (e.phase === 'fall') {
        e.y = Math.max(e.low, e.y - def.fall * dt)
        if (e.y === e.low) {
          e.phase = 'hold'
          e.until = g.elapsed + def.hold
        }
      } else if (e.phase === 'hold') {
        if (g.elapsed >= e.until) e.phase = 'climb'
      } else {
        e.y = Math.min(e.home, e.y + def.climb * dt)
        if (e.y === e.home) {
          delete e.phase
          rest(e, def)
        }
      }
    },
  },
  jar: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player,
        dx = p.x - e.x
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        if (e.delay > 0 || Math.abs(dx) > def.range || Math.abs(p.y - e.y) > def.sight || !shown(g, e.x, e.y + 1.5)) return
        e.dir = Math.sign(dx) || e.dir
        // The spot is chosen as the cork starts to rattle and stays marked until the ember lands.
        e.target = { x: p.x, y: p.y }
        begin(e, g, 'pop')
        emit('concha')
        return
      }
      if (e.target && played(e, g) >= def.release) {
        const attack = catalog.attacks[def.shot],
          x = e.x + e.dir * attack.offset,
          y = e.y + attack.pattern[0][0],
          time = def.flight
        g.shots.push({
          type: def.shot,
          enemy: true,
          x,
          y,
          vx: (e.target.x - x) / time,
          vy: (e.target.y + 0.3 - y) / time + (attack.gravity * time) / 2,
          ttl: 3,
        })
        delete e.target
        emit('ataqueboss')
      }
      if (played(e, g) >= catalog.skins[def.skin].clips.pop.frames.length) rest(e, def)
    },
  },
  hawk: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        e.y = e.home + 0.2 * Math.sin(g.elapsed * 3 + e.x)
        const drop = e.home - p.y,
          [low, high] = def.below
        if (e.delay > 0 || Math.abs(p.x - e.x) > def.range || drop < low || drop > high || !shown(g, e.x, e.y)) return
        begin(e, g, 'stoop')
        e.spot = { x: p.x, y: p.y + 0.4 }
        e.phase = 'tell'
        e.dir = Math.sign(p.x - e.x) || e.dir
        emit('picado')
        return
      }
      // A straight line to the marked point and a little past it, then back up to its height.
      const fly = (to, speed) => {
        const dx = to.x - e.x,
          dy = to.y - e.y,
          far = Math.hypot(dx, dy),
          move = Math.min(far, speed * dt)
        if (far > 0) {
          e.x += (dx / far) * move
          e.y += (dy / far) * move
        }
        if (dx) e.dir = Math.sign(dx)
        return far <= move
      }
      if (e.phase === 'tell') {
        if (g.elapsed - e.since >= def.warn) {
          const dx = e.spot.x - e.x,
            dy = e.spot.y - e.y,
            far = Math.hypot(dx, dy) || 1
          e.past = {
            x: clamp(e.spot.x + (dx / far) * 1.5, 0.4, g.width - 0.4),
            y: Math.max(0, e.spot.y + (dy / far) * 1.5),
          }
          e.phase = 'stoop'
        }
      } else if (e.phase === 'stoop') {
        if (fly(e.past, def.stoop)) {
          e.phase = 'back'
          e.past = { x: clamp(e.x + e.dir * 3, e.min, e.max), y: e.home }
        }
      } else if (fly(e.past, def.back)) {
        e.y = e.home
        delete e.spot
        delete e.past
        delete e.phase
        rest(e, def)
      }
    },
  },
  toad: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player,
        dx = p.x - e.x
      wake(e, def)
      if (e.action) {
        const t = played(e, g),
          [out, back] = def.lash
        // The tongue shoots out in one frame and stays two.
        e.tongue = t < out ? 0 : t < back ? def.tongue * Math.min(1, (t - out + 0.25) / 1) : 0
        if (t >= catalog.skins[def.skin].clips.lash.frames.length) {
          delete e.tongue
          rest(e, def)
        }
        return
      }
      if (e.leap) {
        const s = clamp((g.elapsed - e.leap.at) / def.air, 0, 1)
        e.x = clamp(mix(e.leap.from, e.leap.to, s), e.min, e.max)
        e.y = e.home + 4 * def.leap * s * (1 - s)
        if (s === 1) delete e.leap
        return
      }
      if (e.delay > 0) return
      const ahead = Math.abs(dx) < def.tongue + 0.4 && Math.abs(p.y - e.y) < 0.8
      if (ahead) {
        e.dir = Math.sign(dx) || e.dir
        begin(e, g, 'lash')
        emit('concha')
        return
      }
      // A hop towards the llama if it is near its ledge, otherwise along it.
      const to = Math.abs(p.y - e.y) < 3 ? e.x + clamp(dx, -def.hop, def.hop) : e.x + e.dir * def.hop
      e.leap = { from: e.x, to: clamp(to, e.min, e.max), at: g.elapsed }
      if (e.leap.to === e.x) e.dir = -e.dir
      else e.dir = Math.sign(e.leap.to - e.x)
      e.delay = def.rest
      emit('brinco')
    },
  },
  ram: {
    move(e, g, dt, { catalog, emit, hurt }) {
      const def = catalog.enemies[e.type],
        p = g.player,
        dx = p.x - e.x
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        const level = Math.abs(p.y - e.y) < 0.6 && p.x > e.min - 0.6 && p.x < e.max + 0.6
        if (e.delay > 0 || !level || Math.abs(dx) > def.sight || !shown(g, e.x, e.y + 1)) return
        e.dir = Math.sign(dx) || e.dir
        e.to = e.dir > 0 ? e.max : e.min
        begin(e, g, 'charge')
        emit('concha')
        return
      }
      if (e.dazed) {
        if (g.elapsed >= e.dazed) {
          delete e.dazed
          delete e.rush
          delete e.to
          rest(e, def)
        }
        return
      }
      if (!e.rush && played(e, g) < def.paw) return
      e.rush = true
      // The rush holds the lowered head.
      e.since = Math.min(e.since, g.elapsed - 8 / fps)
      e.x = e.dir > 0 ? Math.min(e.to, e.x + def.charge * dt) : Math.max(e.to, e.x - def.charge * dt)
      if (Math.abs(p.x - e.x) < def.contact + 0.2 && Math.abs(p.y - e.y) < 1 && !(p.immune > 0)) {
        hurt()
        if (p.immune > 0 && g.status === 'playing')
          Object.assign(p, { vy: catalog.heroes[g.hero].jump * def.toss, grounded: false })
      }
      if (e.x === e.to) {
        e.dazed = g.elapsed + def.daze
        emit('blocked')
      }
    },
    blocks(e, shot) {
      return !!e.rush && !e.dazed && shot.vx * e.dir < 0
    },
  },
  candle: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player,
        dx = p.x - e.x
      wake(e, def)
      if (!e.action) {
        patrol(e, def, dt)
        if (e.delay > 0 || Math.abs(dx) > def.range || Math.abs(p.y - e.y) > def.sight || !shown(g, e.x, e.y + 1)) return
        e.dir = Math.sign(dx) || e.dir
        begin(e, g, 'raise')
        e.fired = false
        return
      }
      if (!e.fired && played(e, g) >= def.release) {
        e.fired = true
        const attack = catalog.attacks[def.shot]
        const [a, b] = (g.floors[Math.round(e.y)] || []).find(([a, b]) => a <= e.x && e.x <= b) || [e.x - 3, e.x + 3]
        for (const d of [-1, 1])
          g.shots.push({ type: def.shot, enemy: true, x: e.x + d * attack.offset, y: e.y + attack.pattern[0][0], vx: d * attack.speed, min: a, max: b, ttl: 4 })
        emit('estallido')
      }
      if (played(e, g) >= catalog.skins[def.skin].clips.raise.frames.length) rest(e, def)
    },
  },
  bell: {
    move(e, g, dt, { catalog, emit, hurt }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      const cx = e.x,
        cy = e.y + 0.9,
        far = Math.hypot(p.x - cx, p.y + 0.68 - cy)
      if (!e.action) {
        patrol(e, def, dt)
        e.y = e.home + 0.12 * Math.sin(g.elapsed * 2.5 + e.x)
        if (e.delay > 0 || far > def.sight || !shown(g, cx, cy)) return
        begin(e, g, 'peal')
        return
      }
      const t = played(e, g) - def.swing
      if (t >= 0 && !e.rang) {
        e.rang = true
        emit('ataqueboss')
      }
      e.ring = t < 0 ? 0 : (def.ring * t) / (def.spread * fps)
      if (e.ring > 0 && e.ring <= def.ring && Math.abs(far - e.ring) < def.band) hurt()
      if (e.ring > def.ring) {
        delete e.ring
        delete e.rang
        rest(e, def)
      }
    },
  },
  ghost: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      e.hx ??= e.x
      e.cycle ??= def.solid * ((e.x * 0.53) % 1)
      const dx = p.x - e.x,
        dy = p.y + 0.4 - e.y
      if (e.action) {
        const t = played(e, g)
        if (t < def.gather) {
          e.spot = { x: dx, y: dy }
          return
        }
        const far = Math.hypot(e.spot.x, e.spot.y) || 1
        e.dash = (e.dash || 0) + def.lunge * dt
        e.x = clamp(e.x + (e.spot.x / far) * def.lunge * dt, 0.4, g.width - 0.4)
        e.y = Math.max(0.2, e.y + (e.spot.y / far) * def.lunge * dt)
        if (e.dash >= def.dash) {
          delete e.dash
          delete e.spot
          rest(e, def)
        }
        return
      }
      // Solid, then faded, then solid again.
      e.cycle += dt
      const period = def.solid + def.faint
      if (e.cycle >= period) e.cycle -= period
      e.faded = e.cycle >= def.solid
      // It drifts after the llama, never farther than its leash from where it woke.
      const pull = Math.hypot(dx, dy) || 1
      e.x = clamp(e.x + (dx / pull) * def.speed * dt, e.hx - def.leash, e.hx + def.leash)
      e.y = clamp(e.y + (dy / pull) * def.speed * dt, e.home - def.leash, e.home + def.leash)
      e.dir = Math.sign(dx) || e.dir
      if (!e.faded && e.delay <= 0 && pull < def.near && shown(g, e.x, e.y)) {
        begin(e, g, 'bite')
        emit('picado')
      }
    },
  },
  cloud: {
    move(e, g, dt, { catalog, emit, hurt }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        const dx = p.x - e.x
        e.x = clamp(e.x + clamp(dx, -def.speed * dt, def.speed * dt), e.min, e.max)
        e.y = e.home + 0.15 * Math.sin(g.elapsed * 1.7 + e.x)
        e.dir = Math.sign(dx) || e.dir
        const drop = e.home - p.y,
          [low, high] = def.below
        if (e.delay > 0 || Math.abs(dx) > 0.8 || drop < low || drop > high || !shown(g, e.x, e.y)) return
        // The bolt stops on the first ledge under the cloud.
        let bottom = Math.max(0, e.y - high)
        for (let level = Math.floor(e.y); level >= bottom; level--)
          if ((g.floors[level] || []).some(([a, b]) => a <= e.x && e.x <= b)) {
            bottom = level
            break
          }
        e.bolt = { x: e.x, top: e.y + 0.2, bottom }
        begin(e, g, 'bolt')
        return
      }
      const t = played(e, g) - def.charge
      if (t >= 0 && !e.struck) {
        e.struck = true
        emit('estallido')
      }
      const live = t >= 0 && t < def.strike * fps
      e.bolt.live = live
      if (live && Math.abs(p.x - e.bolt.x) < def.width && p.y < e.bolt.top && p.y + 1.34 > e.bolt.bottom) hurt()
      if (t >= def.strike * fps) {
        delete e.bolt
        delete e.struck
        rest(e, def)
      }
    },
  },
  // An ember falls and burns on the first ledge it meets.
  ember: {
    move(shot, g, dt) {
      if (shot.burning) return
      const def = shot.burn ? { gravity: attacks.ascua.gravity, burn: shot.burn } : attacks[shot.type] ?? attacks.ascua
      const old = shot.y
      shot.vy -= def.gravity * dt
      shot.x += shot.vx * dt
      shot.y += shot.vy * dt
      if (shot.vy >= 0) return
      for (let level = Math.floor(old); level > shot.y - 1 && level >= 0; level--) {
        if (level > old || level < shot.y) continue
        if ((g.floors[level] || []).some(([a, b]) => a <= shot.x && shot.x <= b)) {
          Object.assign(shot, { y: level + 0.1, vx: 0, vy: 0, burning: true, ttl: def.burn })
          return
        }
      }
    },
  },
  // A cold flame runs along its ledge and goes out at the edge.
  creep: {
    move(shot, g, dt) {
      shot.x += shot.vx * dt
      if (shot.x < shot.min - 0.2 || shot.x > shot.max + 0.2) shot.ttl = 0
    },
  },

  gargoyle: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player,
        dx = p.x - e.x
      wake(e, def)
      if (!e.action) {
        e.dir = Math.sign(dx) || e.dir
        if (e.delay > 0 || Math.abs(dx) > def.range || Math.abs(p.y - e.y) > def.sight || !shown(g, e.x, e.y + 1)) return
        begin(e, g, 'spit')
        e.spat = 0
        return
      }
      const attack = catalog.attacks[def.shot]
      while (e.spat < def.bursts.length && played(e, g) >= def.bursts[e.spat]) {
        e.spat++
        g.shots.push({ type: def.shot, enemy: true, x: e.x + e.dir * attack.offset, y: e.y + attack.pattern[0][0], vx: e.dir * attack.speed })
        emit('ataqueboss')
      }
      if (played(e, g) >= catalog.skins[def.skin].clips.spit.frames.length) rest(e, def)
    },
  },
  mushroom: {
    move(e, g, dt, { catalog, emit, hurt }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      const far = Math.hypot(p.x - e.x, p.y + 0.68 - (e.y + 1))
      if (e.spores) {
        if (g.elapsed >= e.spores) delete e.spores
        else if (far < def.cloud) hurt()
      }
      if (!e.action) {
        e.dir = Math.sign(p.x - e.x) || e.dir
        if (e.delay <= 0 && far < def.near) begin(e, g, 'puff')
        return
      }
      if (!e.spores && played(e, g) >= def.release && played(e, g) < def.release + 1) {
        e.spores = g.elapsed + def.linger
        emit('estallido')
      }
      if (played(e, g) >= catalog.skins[def.skin].clips.puff.frames.length) rest(e, def)
    },
  },
  moth: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      e.hx ??= e.x
      e.phase ??= (e.x * 0.71) % (2 * Math.PI)
      const [wide, tall] = def.loop
      if (!e.action) {
        // A figure of eight around where it woke.
        e.phase += def.speed * dt
        const x = clamp(e.hx + wide * Math.sin(e.phase), 0.4, g.width - 0.4)
        e.dir = Math.sign(x - e.x) || e.dir
        e.x = x
        e.y = e.home + tall * Math.sin(2 * e.phase)
        const drop = e.y - p.y,
          [low, high] = def.below
        if (e.delay <= 0 && Math.abs(p.x - e.x) < def.under && drop > low && drop < high && shown(g, e.x, e.y)) {
          begin(e, g, 'dust')
          e.fired = false
        }
        return
      }
      if (!e.fired && played(e, g) >= def.release) {
        e.fired = true
        const attack = catalog.attacks[def.shot]
        for (let i = 0; i < def.motes; i++) {
          const spread = i - (def.motes - 1) / 2
          g.shots.push({ type: def.shot, enemy: true, x: e.x + spread * 0.5, y: e.y + attack.pattern[0][0], vx: spread * 0.6, vy: -attack.fall, ttl: 3.5, born: g.elapsed })
        }
      }
      if (played(e, g) >= catalog.skins[def.skin].clips.dust.frames.length) rest(e, def)
    },
  },
  cricket: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        e.dir = Math.sign(p.x - e.x) || e.dir
        if (e.delay > 0 || !shown(g, e.x, e.y + 1)) return
        // The ledge nearest the llama among those a leap away, the one it stands on included.
        let best = null,
          cost = Math.hypot(p.x - e.x, p.y - e.y) - 0.3
        for (let level = Math.max(1, Math.round(e.home - def.rise)); level <= e.home + def.rise; level++)
          for (const [a, b] of g.floors[level] || []) {
            if (b - a < 1) continue
            const x = clamp(p.x, a + 0.45, b - 0.45)
            // On its own ledge it pounces at the llama, if there is room to.
            if (Math.abs(x - e.x) > def.side || (level === Math.round(e.home) && a <= e.x && e.x <= b && Math.abs(x - e.x) < 1)) continue
            const d = Math.hypot(p.x - x, p.y - level)
            if (d < cost) [best, cost] = [{ x, y: level, a, b }, d]
          }
        if (!best) {
          e.delay = def.rest
          return
        }
        e.from = { x: e.x, y: e.y }
        e.leap = best
        e.dir = Math.sign(best.x - e.x) || e.dir
        begin(e, g, 'leap')
        emit('brinco')
        return
      }
      const s = clamp((g.elapsed - e.since - def.crouch / fps) / def.flight, 0, 1)
      if (s <= 0) return
      const { from, leap } = e,
        top = Math.max(from.y, leap.y) + def.arc
      e.x = mix(from.x, leap.x, s)
      // Up to the top of the arc and down to the ledge, as one smooth curve.
      const a = top - from.y,
        b = top - leap.y,
        k = Math.sqrt(a) / (Math.sqrt(a) + Math.sqrt(b))
      e.y = s < k ? top - a * ((k - s) / k) ** 2 : top - b * ((s - k) / (1 - k)) ** 2
      if (s === 1) {
        Object.assign(e, { y: leap.y, home: leap.y, min: leap.a + 0.36, max: leap.b - 0.36 })
        delete e.leap
        delete e.from
        rest(e, def)
      }
    },
  },
  // The pests. Each fixes its spot when its tell starts and keeps it: the llama has the tell to leave.
  fly: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      e.hx ??= e.x
      e.spin ??= (e.x * 0.83) % (2 * Math.PI)
      // Its knot: a slow loop with a fast tremble on top, the same for the same turn.
      const [wide, tall] = def.loop
      const knot = (a) => ({
        x: clamp(e.hx + wide * Math.sin(a) + def.jitter * Math.sin(7.3 * a), 0.4, g.width - 0.4),
        y: Math.max(0.3, e.home + tall * Math.sin(1.7 * a + 1) + def.jitter * Math.sin(11.1 * a)),
      })
      if (!e.action) {
        // Back from a dart, straight to where its knot waits, then on with the buzzing.
        if (e.back) {
          if (toward(e, knot(e.spin), def.back, dt)) delete e.back
          return
        }
        e.spin += def.speed * dt
        const to = knot(e.spin)
        e.dir = Math.sign(to.x - e.x) || e.dir
        Object.assign(e, to)
        const dx = p.x - e.x
        if (e.delay > 0 || Math.hypot(dx, p.y + 0.3 - e.y) > def.sight || !shown(g, e.x, e.y)) return
        begin(e, g, 'dart')
        Object.assign(e, { phase: 'tell', post: to, spot: { x: p.x, y: p.y + 0.3 }, dir: Math.sign(dx) || e.dir })
        emit('picado')
        return
      }
      if (e.phase === 'tell') {
        // It hangs in the air and trembles while it rubs its legs.
        e.x = e.post.x + 0.05 * Math.sin(g.elapsed * 70)
        e.y = e.post.y + 0.05 * Math.cos(g.elapsed * 55)
        if (played(e, g) >= def.warn) {
          Object.assign(e, e.post, { phase: 'dart' })
          e.past = beyond(e, g, e.spot, def.past)
        }
        return
      }
      if (toward(e, e.past, def.dart, dt)) {
        for (const key of ['phase', 'post', 'spot', 'past']) delete e[key]
        e.back = true
        rest(e, def)
      }
    },
  },
  wasp: {
    move(e, g, dt, { catalog, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      if (!e.action) {
        if (e.back) {
          if (toward(e, e.back, def.climb, dt)) delete e.back
          return
        }
        // Its beat: along the span, up and down in sharp zags every cell and a half.
        patrol(e, def, dt)
        e.y = e.home + def.zig * zigzag(e.x / 1.5, 1)
        const dx = p.x - e.x,
          drop = e.y - p.y,
          [low, high] = def.below
        if (e.delay > 0 || Math.abs(dx) > def.range || drop < low || drop > high || !shown(g, e.x, e.y)) return
        begin(e, g, 'sting')
        Object.assign(e, { phase: 'tell', from: { x: e.x, y: e.y }, spot: { x: p.x, y: p.y + 0.3 }, dir: Math.sign(dx) || e.dir })
        emit('picado')
        return
      }
      if (e.phase === 'tell') {
        if (played(e, g) >= def.warn) Object.assign(e, { phase: 'dive', at: g.elapsed })
        return
      }
      if (e.phase === 'dive') {
        // Along the line to the spot, swinging to either side of it, and exactly on the spot at the end.
        const { from, spot } = e,
          dx = spot.x - from.x,
          dy = spot.y - from.y,
          far = Math.hypot(dx, dy) || 1,
          s = Math.min(1, ((g.elapsed - e.at) * def.dive) / far),
          side = def.swing * zigzag(s, def.zags)
        e.x = clamp(from.x + dx * s - (dy / far) * side, 0.4, g.width - 0.4)
        e.y = Math.max(0.2, from.y + dy * s + (dx / far) * side)
        if (Math.abs(dx) > 0.01) e.dir = Math.sign(dx)
        if (s === 1) Object.assign(e, { phase: 'hold', at: g.elapsed })
        return
      }
      // It sits on the spot a moment, low and easy to hit, then climbs back to where it left its beat.
      if (g.elapsed - e.at >= def.hold) {
        e.back = e.from
        for (const key of ['phase', 'from', 'spot', 'at']) delete e[key]
        rest(e, def)
      }
    },
  },
  mosquito: {
    move(e, g, dt, { catalog, emit, sip }) {
      const def = catalog.enemies[e.type],
        p = g.player
      wake(e, def)
      e.hx ??= e.x
      if (e.latched) {
        // On the neck of the llama it drinks, until a jump shakes it off or it is full.
        Object.assign(e, { x: p.x - 0.25 * p.dir, y: p.y + 0.7, dir: p.dir })
        if (g.elapsed >= e.next) {
          sip()
          e.drunk++
          e.next += def.every
        }
        if ((p.leap ?? -1) > e.clung || e.drunk >= def.sips || g.status !== 'playing') {
          for (const key of ['latched', 'clung', 'next']) delete e[key]
          e.back = true
          rest(e, def)
          emit('brinco')
        }
        return
      }
      if (!e.action) {
        // Home to its post, slowly when full.
        if (e.back) {
          if (toward(e, { x: e.hx, y: e.home }, def.back * (e.drunk >= def.sips ? def.full : 1), dt)) {
            delete e.back
            delete e.drunk
          }
          return
        }
        // A lazy bob around its post.
        e.drift = (e.drift ?? (e.x * 0.61) % (2 * Math.PI)) + def.speed * dt
        const x = clamp(e.hx + def.roam * Math.sin(e.drift), e.min, e.max)
        e.dir = Math.sign(x - e.x) || e.dir
        e.x = x
        e.y = e.home + def.bob * Math.sin(2.3 * e.drift)
        const dx = p.x - e.x
        if (e.delay > 0 || Math.hypot(dx, p.y + 0.45 - e.y) > def.near || !shown(g, e.x, e.y)) return
        begin(e, g, 'latch')
        Object.assign(e, { phase: 'tell', post: { x: e.x, y: e.y }, spot: { x: p.x, y: p.y + 0.45 }, dir: Math.sign(dx) || e.dir })
        emit('picado')
        return
      }
      if (e.phase === 'tell') {
        e.x = e.post.x + 0.04 * Math.sin(g.elapsed * 60)
        if (played(e, g) >= def.warn) {
          Object.assign(e, e.post, { phase: 'lunge' })
          e.past = beyond(e, g, e.spot, def.past)
        }
        return
      }
      // The lunge holds its frame with the beak out.
      e.since = g.elapsed - 4.5 / fps
      if (toward(e, e.past, def.lunge, dt)) {
        for (const key of ['phase', 'post', 'spot', 'past']) delete e[key]
        e.back = true
        rest(e, def)
      }
    },
    // Its body does not hurt: it clings. A shield throws it off, and a blinking llama shrugs it off.
    touch(e, g, { catalog, hurt, emit }) {
      const def = catalog.enemies[e.type],
        p = g.player
      if (e.latched || e.back || p.immune > 0 || g.status !== 'playing') return
      for (const key of ['phase', 'post', 'spot', 'past']) delete e[key]
      if (p.shield > 0) {
        hurt()
        e.back = true
        rest(e, def)
        return
      }
      begin(e, g, 'latch')
      // The drinking frame, held.
      e.since = g.elapsed - 5.5 / fps
      Object.assign(e, { latched: true, clung: g.elapsed, next: g.elapsed + def.every, drunk: 0 })
      emit('concha')
    },
  },
  // Dust sways as it drifts down.
  drift: {
    move(shot, g, dt) {
      const def = attacks[shot.type] ?? attacks.polvo
      shot.x += (shot.vx + Math.sin((g.elapsed - (shot.born || 0)) * 5) * def.sway) * dt
      shot.y += shot.vy * dt
    },
  },
}
