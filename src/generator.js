import { content } from './content.js'

// Procedural tower in the classic map format: ten tramos of 114 rows, bottom row first.
// Pure and deterministic: the same seed and version always give the same rows.
export const version = 1
export const goal = 100

const cols = 16
const tramoRows = 114
const tramoCount = 10
const tramoCoins = 16
const families = ['jardin', 'pasarela', 'glaciar', 'caldera', 'santuario']
const splits = [
  [3, 3],
  [2, 4],
  [4, 2],
]
// Horizontal stride of a run of jumps and the chance of turning before each one.
const styles = [
  { steps: [3, 6], min: 2, max: 3, turn: 0 },
  { steps: [3, 6], min: 3, max: 5, turn: 1 },
  { steps: [2, 4], min: 2, max: 5, turn: 0.5 },
]
const steady = { min: 3, max: 3, turn: 0 }

// What the map needs to know of each enemy in enemies.js: whether it walks on a ledge, whether
// it shoots, and the rows below and above its feet and the columns away at which it attacks.
// A blade crosses its whole row, a bat dives 6 rows within 5 cells and a wizard sees 3 rows.
const kinds = {
  E: { grounded: true, shooter: true, down: 1, up: 1, side: cols },
  B: { grounded: true },
  M: { grounded: false, down: 6, up: 1, side: 5 },
  S: { grounded: true },
  H: { grounded: true, shooter: true, down: 3, up: 3, side: 7.5 },
  // The bestiary of the upper towers.
  P: { grounded: true, shooter: true, down: 1, up: 5, side: 6 },
  T: { grounded: false, down: 6, up: 0, side: 1.3 },
  A: { grounded: true, shooter: true, down: 4, up: 3, side: 7 },
  Q: { grounded: false, down: 6, up: 1, side: 7 },
  G: { grounded: true, down: 0, up: 1, side: 3.5 },
  R: { grounded: true },
  V: { grounded: true },
  K: { grounded: false, down: 4, up: 3, side: 3.6 },
  N: { grounded: false, down: 4, up: 4, side: 4 },
  U: { grounded: false, down: 6, up: 0, side: 4 },
  Z: { grounded: true, shooter: true, down: 1, up: 1, side: 7.5 },
  F: { grounded: true, down: 2, up: 2, side: 2 },
  X: { grounded: false, down: 6, up: 1, side: 4 },
  J: { grounded: true, down: 4, up: 4, side: 5 },
  // The pests: the fly darts within 4.5 cells, the wasp dives 5 rows, the mosquito lunges 3.2 cells.
  Y: { grounded: false, down: 5, up: 4, side: 4.5 },
  W: { grounded: false, down: 5, up: 1, side: 4 },
  D: { grounded: false, down: 3, up: 3, side: 3.2 },
}
// Rows a zone may span. A walker with no zone only threatens its own ledge and an unknown flyer
// the three rows under it.
const scope = 6
function complete(entry) {
  const f = { ...kinds[entry.key], ...entry }
  return { shooter: false, down: f.grounded ? 0 : 3, up: 0, side: f.grounded ? 0 : 1, ...f }
}
const encounter = (weights) => Object.entries(weights).map(([key, weight]) => complete({ key, weight }))
// Encounters by pair of tramos. A stretch of ten jumps mixes at most two of its types.
export const encounters = [
  encounter({ B: 3, E: 2 }),
  encounter({ M: 2, E: 3 }),
  encounter({ S: 3, M: 2 }),
  encounter({ H: 2, B: 3 }),
  encounter({ E: 1, B: 1, M: 1, S: 1, H: 1 }),
]

// Mulberry32.
export function random(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Independent stream of a seed, so a retry or another encounter table never shifts the rest.
// Even streams lay out the tries of each tramo and odd ones place its foes.
function stream(seed, n) {
  let h = seed ^ Math.imul(n + 1, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return random(h ^ (h >>> 16))
}

const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const range = (from, to) => {
  const list = []
  for (let i = from; i <= to; i++) list.push(i)
  return list
}
const int = (rnd, min, max) => min + Math.floor(rnd() * (max - min + 1))
const pick = (rnd, list) => list[int(rnd, 0, list.length - 1)]

function shuffle(rnd, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(rnd, 0, i)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

// One value from each of n equal slices of min..max, in order and never repeated.
function spread(rnd, min, max, n) {
  const cut = (i) => min + Math.floor((i * (max - min + 1)) / n)
  return range(0, n - 1).map((i) => int(rnd, cut(i), cut(i + 1) - 1))
}

// Heavier entries tend to come first.
function order(rnd, list) {
  const rest = [...list]
  const sorted = []
  while (rest.length) {
    let r = rnd() * rest.reduce((sum, f) => sum + f.weight, 0)
    const i = rest.findIndex((f) => (r -= f.weight) < 0)
    sorted.push(...rest.splice(Math.max(i, 0), 1))
  }
  return sorted
}

// Same integration as gravity() in game.js; tests/generator.test.js compares both.
// sink[n] is the time a basic jump takes to fall back to n rows above its take-off.
const dt = 1 / 120
const gravity = 53
const fallCap = 27
// Rows a jump may drop in the proof of check().
const depth = 6
let cache
export function flight() {
  if (cache) return cache
  const { jump, speed, radius } = content.heroes.llama
  const sink = {}
  let y = 0,
    vy = jump,
    apex = 0
  for (let n = 1; y > -depth; n++) {
    const old = y
    vy = Math.max(-fallCap, vy - gravity * dt)
    y += vy * dt
    apex = Math.max(apex, y)
    if (vy <= 0) for (let level = Math.floor(old); level >= y; level--) sink[level] = n * dt
  }
  return (cache = { apex, sink, speed, radius })
}

// Farthest ledge edge, measured from the llama's centre, that a jump rising `rise` rows lands on.
export function reach(rise) {
  const { sink, speed, radius } = flight()
  return sink[rise] ? speed * sink[rise] + radius : 0
}

// A ledge is { y, a, b }: surface height and tile columns a..b-1. The floor is the ledge at 0,
// where the route starts from the spawn point.
const centre = (p) => (p.y ? (p.a + p.b) / 2 : content.levels.tower.spawn[0])
// Comfort around the body: under half a cell with the radius, so that a ledge which starts at
// the next tile does not block a jump.
const margin = 0.2

// The plain way to take a jump: leave from half a cell inside `from` and run straight to the
// nearest point half a cell inside `to`. It counts when it comes down inside `to` and clear of
// every ledge it falls past, both by that margin. No double jump, dash or coyote time.
function hop(from, to, floors) {
  const { sink, speed, radius } = flight()
  const rise = to.y - from.y
  if (!sink[rise]) return false
  const start = clamp((to.a + to.b) / 2, from.a + 0.5, from.b - 0.5)
  const end = clamp(start, to.a + 0.5, to.b - 0.5)
  const far = Math.abs(end - start)
  const at = (level) => start + Math.sign(end - start) * Math.min(far, speed * sink[level])
  const body = radius + margin
  for (let level = rise + 1; sink[level]; level++) {
    const x = at(level)
    if (floors[from.y + level]?.some((q) => x + body > q.a && x - body < q.b)) return false
  }
  return at(rise) > to.a + margin && at(rise) < to.b - margin
}

// Ledges never touch or stack: one free cell around each.
function fits(p, floors) {
  const free = (y) => !floors[y]?.some((q) => q.b >= p.a && q.a <= p.b)
  return p.a >= 0 && p.b <= cols && free(p.y - 1) && free(p.y) && free(p.y + 1)
}

// Add a ledge with the jumps it serves, unless one of them or an earlier jump nearby fails.
function add(world, p, ...hops) {
  const { floors, links } = world
  if (!fits(p, floors)) return false
  ;(floors[p.y] ??= []).push(p)
  const near = links.slice(Math.max(0, p.y - 4), p.y + 3).flat()
  if ([...near, ...hops].every(([a, b]) => hop(a, b, floors))) {
    for (const h of hops) (links[h[0].y] ??= []).push(h)
    return true
  }
  floors[p.y].pop()
  return false
}

// PLAN §2.2: the centre moves 2 to 5 cells, 4 at most when rising 4 rows.
const legal = (stride, rise) => stride >= 2 && stride <= (rise === 4 ? 4 : 5)

// Next ledge of the main route: the style's stride, turning at the wall, then any legal one,
// then the same with the other widths.
function advance(rnd, world, from, rise, widths, style, dir) {
  const c = centre(from)
  for (const width of widths)
    for (const [d, min, max] of [
      [dir, style.min, style.max],
      [-dir, style.min, style.max],
      [dir, 2, 5],
      [-dir, 2, 5],
    ]) {
      const options = range(0, cols - width).filter((a) => {
        const stride = d * (a + width / 2 - c)
        return stride >= min && stride <= max && legal(stride, rise)
      })
      for (const a of shuffle(rnd, options)) {
        const p = { y: from.y + rise, a, b: a + width, kind: 'main', entry: c }
        if (add(world, p, [from, p])) return p
      }
    }
}

// One tramo: main route, forks, detours and items. Nothing is drawn until every jump holds.
function layout(rnd, world, t, safe) {
  const last = t === world.count - 1
  const rises = range(1, 19).flatMap(() => (safe ? splits[0] : pick(rnd, splits)))
  if (last) rises.splice(-2, 2, 3)
  const main = []
  const extra = []
  let from = world.route.at(-1),
    dir = rnd() < 0.5 ? 1 : -1,
    style = steady,
    steps = 0
  for (const [index, rise] of rises.entries()) {
    if (!safe && !steps--) {
      style = pick(rnd, styles)
      steps = int(rnd, ...style.steps) - 1
    }
    if (rnd() < style.turn) dir = -dir
    // The first ledge can hold the challenge banners and the last one opens the next tramo.
    const wide = safe || index === 0 || index === rises.length - 1
    const p = advance(rnd, world, from, rise, wide ? [5] : shuffle(rnd, [3, 4, 4, 5]), style, dir)
    if (!p) return
    dir = Math.sign(centre(p) - centre(from))
    main.push(Object.assign(p, { index }))
    from = p
  }

  // Forks: a second middle ledge on the other side of a pair of jumps, rejoining at its end.
  let forks = safe ? 0 : int(rnd, 2, 4)
  for (const pair of shuffle(rnd, range(1, 17))) {
    if (!forks) break
    const [s, m, e] = main.slice(2 * pair - 1, 2 * pair + 2)
    const entry = centre(s)
    const away = entry - centre(m)
    const options = []
    for (const rise of [2, 3, 4])
      for (const width of [3, 4])
        for (let a = 0; a + width <= cols; a++) {
          const out = a + width / 2 - entry
          const back = Math.abs(centre(e) - a - width / 2)
          if (out * away > 0 && legal(Math.abs(out), rise) && legal(back, 6 - rise))
            options.push({ y: s.y + rise, a, b: a + width, kind: 'alt', entry, index: 2 * pair })
        }
    const alt = shuffle(rnd, options).find((p) => add(world, p, [s, p], [p, e]))
    if (alt) {
      extra.push(alt)
      forks--
    }
  }

  // Detours: side ledges one jump away from the route, for the spare coins and the hearts.
  // Each load is the number of coins; 0 is a heart. The last tramo keeps a heart for the rest area.
  const loads = safe ? [] : shuffle(rnd, [...pick(rnd, [[1, 1, 1, 1], [2, 1, 1], [2, 2]]), 0, 0])
  if (last) loads.push(...loads.splice(loads.indexOf(0), 1))
  for (const [n, load] of loads.entries()) {
    const cut = (n) => Math.floor((n * 33) / loads.length)
    const [first, end] = last && n === loads.length - 1 ? [32, 34] : [1 + cut(n), cut(n + 1)]
    const options = []
    for (let index = first; index <= end; index++) {
      const anchor = main[index]
      for (const rise of [0, 1, 2, 3])
        for (const width of load === 2 ? [3] : [2, 3])
          for (let gap = rise ? 1 : 2; gap <= 3; gap++)
            for (const a of [anchor.b + gap, anchor.a - gap - width])
              options.push({ y: anchor.y + rise, a, b: a + width, kind: 'side', entry: centre(anchor), index })
    }
    // Reached from its anchor, it rejoins the route one or two ledges ahead or back on the anchor.
    const side = shuffle(rnd, options).find((p) =>
      [1, 2, 0].some((ahead) => {
        const back = main[p.index + ahead]
        return back && add(world, p, [main[p.index], p], [p, back])
      }),
    )
    if (!side) return
    if (load === 2) side.coins = [side.a, side.b - 1]
    else if (load) side.coins = [int(rnd, side.a, side.b - 1)]
    else side.heart = int(rnd, side.a, side.b - 1)
    extra.push(side)
  }

  // Route items skip the first ledge (power offer) and the last (its item row is the next tramo).
  spread(rnd, 1, main.length - 2, safe ? 18 : 12).forEach((index, n) => {
    const p = main[index]
    if (safe && n % 9 === 4) p.heart = int(rnd, p.a, p.b - 1)
    else p.coins = [int(rnd, p.a, p.b - 1)]
  })
  const jumps = world.links.slice(t * tramoRows).flat()
  return jumps.every(([a, b]) => hop(a, b, world.floors)) && { main, all: [...main, ...extra] }
}

// Foes that can attack a llama standing on a ledge: those whose zone covers it, which for a
// plain walker is the ledge it stands on. `foes` is indexed by map row.
function menace(q, foes) {
  let n = 0
  for (let row = q.y - scope - 1; row <= q.y + scope; row++)
    for (const f of foes[row] ?? []) {
      const feet = f.grounded ? row + 1 : row
      const away = Math.max(0, q.a - f.col - 0.5, f.col + 0.5 - q.b)
      if (q.y >= feet - f.down && q.y <= feet + f.up && away <= f.side) n++
    }
  return n
}

// Cells where a foe may start on or over a ledge, at the end away from where the llama lands.
// Level 0 keeps one foe per ledge and flyers over forks and detours, 1 allows a walker with a
// flyer anywhere and 2 is the last resort when a custom table cannot fill the tramo otherwise.
function spots(world, p, foe, level) {
  const far = p.entry < centre(p) ? p.b - 1 : p.a
  const inward = far === p.a ? 1 : -1
  const { grid } = world
  if (foe.grounded) {
    if (p.b - p.a < 3 || (foe.shooter && p.kind !== 'main')) return []
    // Later towers may put a second walker on a ledge of four cells or more, two cells nearer.
    const cap = p.b - p.a >= 4 ? world.crowd || 1 : 1
    const walkers = p.foes.filter((f) => f.grounded).length
    if (level < 2) {
      if ((level ? walkers : p.foes.length) >= cap) return []
      const col = far + 2 * walkers * inward
      return grid[p.y - 1][col] === '#' ? [[p.y - 1, col]] : []
    }
    return range(0, p.b - p.a - 2)
      .map((i) => [p.y - 1, far + i * inward])
      .filter(([row, col]) => grid[row][col] === '#')
  }
  if (level === 0 ? p.kind === 'main' || p.foes.length : level === 1 && p.foes.some((f) => !f.grounded)) return []
  // An air cell with no ledge right under it, two rows over the surface when possible.
  const air = (row, col) => row <= world.ceiling && grid[row][col] === '.' && '.o+'.includes(grid[row - 1][col])
  return [2, 3, 1]
    .flatMap((up) => [
      [p.y + up, far],
      [p.y + up, far + inward],
    ])
    .filter(([row, col]) => air(row, col))
}

// Place one foe, trying the given types in order, and return how to take it back.
// Quiet ledges stay clear of any threat.
function place(rnd, world, ledges, foes, levels) {
  for (let level = 0; level < levels; level++)
    for (const foe of foes)
      for (const p of shuffle(rnd, [...ledges]))
        for (const [row, col] of spots(world, p, foe, level)) {
          const f = { ...foe, col }
          const feet = foe.grounded ? row + 1 : row
          // The next tramo opens with its power offer two to four rows above this one.
          if (feet + f.up > world.ceiling + 2) continue
          const list = (world.foes[row] ??= [])
          list.push(f)
          // PLAN §3: two threats at most near any ledge the llama may land on.
          const near = world.floors.slice(Math.max(0, feet - f.down), feet + f.up + 1).flat()
          if (near.every((q) => menace(q, world.foes) <= (q.quiet ? 0 : level < 2 ? 2 : Infinity))) {
            const tile = world.grid[row][col]
            world.grid[row][col] = foe.key
            p.foes.push(f)
            return () => {
              world.grid[row][col] = tile
              list.pop()
              p.foes.pop()
            }
          }
          list.pop()
        }
}

// PLAN §3: 12 foes in the first tramo and two more in each of the following. A try that cannot
// place them all within the rules is undone; only the last one may bend them.
function populate(rnd, world, t, ledges, foes, relaxed) {
  const total = 12 + 2 * world.level
  const open = ledges.filter((p) => !p.quiet)
  const placed = []
  const put = (group, types, levels) => {
    const undo = place(rnd, world, group, types, levels)
    if (undo) placed.push(undo)
    return undo
  }
  let seen = 0,
    due = 0
  for (let stretch = 0; stretch < 4; stretch++) {
    const group = open.filter((p) => Math.min(3, Math.floor(p.index / 10)) === stretch)
    const mix = order(rnd, foes).slice(0, world.variety || 2)
    seen += group.length
    const quota = Math.round((total * seen) / open.length) - due
    due += quota
    for (let n = 0; n < quota; n++) put(group, order(rnd, mix), 2)
  }
  while (placed.length < total && put(open, order(rnd, foes), relaxed ? 3 : 2));
  if (placed.length === total || relaxed) return placed.length
  while (placed.length) placed.pop()()
}

function build(seed, { encounters: table = encounters, attempts = 8, tramos: count = tramoCount, level = 0, families: names, tables, variety = 2, crowd = 1 } = {}) {
  const ground = { y: 0, a: 0, b: cols }
  const world = {
    floors: [[ground]],
    links: [],
    foes: [],
    route: [ground],
    count,
    grid: range(1, tramoRows * count).map(() => Array(cols).fill('.')),
    offers: [],
    tramos: [],
    variety,
    crowd,
  }
  for (let t = 0; t < count; t++) {
    const from = t * tramoRows
    // How crowded the stretch is. A later tower starts above the first steps of this scale.
    world.level = Math.min(tramoCount - 1, t + level)
    let plan
    // A failed tramo is rebuilt from another stream of the seed, then replaced by a staircase.
    for (let n = 0; n <= attempts && !plan; n++) {
      world.floors.length = from + 1
      world.links.length = from
      plan = layout(stream(seed, 2 * (t + 16 * n)), world, t, n === attempts)
    }
    if (!plan) throw Error('The safe staircase does not fit')
    const { main, all } = plan
    // Rest area: the last three pairs before the chest. Flyers stay under it and inside the tramo.
    const rest = t === count - 1 ? main[32].y : Infinity
    world.ceiling = Math.min(from + tramoRows - 1, rest - 2)
    for (const p of all) {
      p.foes = []
      p.quiet = !p.index || p.y >= rest
      world.grid[p.y - 1].fill('#', p.a, p.b)
      for (const col of p.coins ?? []) world.grid[p.y][col] = 'o'
      if (p.heart !== undefined) world.grid[p.y][p.heart] = '+'
    }
    world.route.push(...main)
    const row = tables ? tables[t] : table ? (Array.isArray(table[0]) ? table[Math.min(t >> 1, table.length - 1)] : table) : []
    const foes = row.filter((f) => f.weight > 0).map(complete)
    let enemies = foes.length ? undefined : 0
    for (let n = 0; enemies === undefined; n++)
      enemies = populate(stream(seed, 2 * (t + 16 * n) + 1), world, t, all, foes, n === 4)
    world.tramos.push({ index: t, from, to: from + tramoRows, family: names?.[t] ?? families[t >> 1], enemies })
    world.offers.push({ tramo: t, y: main[0].y, x: [main[0].a + 0.5, main[0].b - 0.5] })
  }
  const top = world.route.at(-1)
  world.grid[top.y + 1][Math.floor(centre(top))] = 'C'
  return world
}

// Returns { seed, version, rows, offers, tramos }, all plain data.
// options.encounters: false for no foes, a list of { key, grounded, weight } for every tramo, or
// one list per pair of tramos. An entry may also set shooter and its zone: down, up and side.
// options.attempts: tries per tramo before the safe staircase.
// options.tramos: how many stretches the tower has, ten by default. options.level: steps of the
// scale of enemies to skip. options.families and options.tables: the environment and the list of
// foes of each stretch, in place of the pairs above. options.variety: how many types a stretch of ten
// jumps mixes, two by default. options.crowd: walkers a wide ledge may hold, one by default.
export function generate(seed, options) {
  seed >>>= 0
  const { grid, offers, tramos } = build(seed, options)
  return { seed, version, rows: grid.map((row) => row.join('')), offers, tramos }
}

// Ledges of the main route from the floor to the top, as { y, a, b }.
export function route(seed, options) {
  return build(seed >>> 0, options).route.map(({ y, a, b }) => ({ y, a, b }))
}

// Proves a tower from its rows alone. Pass the same encounters given to generate().
export function check(tower, { encounters: table = encounters, tables, tramos: count = tramoCount } = {}) {
  const rows = Array.isArray(tower) ? tower : tower.rows
  const known = new Map((tables || table || []).flat().map((f) => [f.key, complete(f)]))
  const errors = []
  const floors = [[{ y: 0, a: 0, b: cols, jumps: 0 }]]
  const foes = []
  const found = { o: [], '+': [], C: [] }
  const unknown = new Set()
  let enemies = 0
  if (rows.length !== tramoRows * count || rows.some((row) => row.length !== cols))
    errors.push(`Expected ${tramoRows * count} rows of ${cols} cells`)
  rows.forEach((row, y) => {
    let start
    for (let col = 0; col <= row.length; col++) {
      const kind = known.get(row[col])
      if (kind) {
        enemies++
        ;(foes[y] ??= []).push({ ...kind, col })
      } else if (found[row[col]]) found[row[col]].push([y, col])
      else if (col < row.length && !'.#'.includes(row[col])) unknown.add(row[col])
      if (row[col] === '#' || kind?.grounded) start ??= col
      else if (start !== undefined) {
        ;(floors[y + 1] ??= []).push({ y: y + 1, a: start, b: col })
        start = undefined
      }
    }
  })

  // Breadth-first search over ledges joined by plain basic jumps, starting on the floor.
  const queue = [...floors[0]]
  for (const p of queue)
    for (let y = Math.max(0, p.y - depth); y <= p.y + 4; y++)
      for (const q of floors[y] ?? [])
        if (q.jumps === undefined && hop(p, q, floors)) {
          q.jumps = p.jumps + 1
          queue.push(q)
        }
  const under = ([y, col]) => floors[y]?.find((q) => q.jumps !== undefined && q.a <= col && col < q.b)
  const [chest] = found.C
  const top = chest && under([chest[0] - 1, chest[1]])
  const coins = found.o.length
  if (unknown.size) errors.push(`Unknown cells: ${[...unknown].join('')}`)
  const reachableCoins = found.o.filter(under).length
  if (found.C.length !== 1 || chest[0] !== rows.length - 2) errors.push('Expected one chest in the row before last')
  else if (!top) errors.push('The top ledge cannot be reached with basic jumps')
  if (coins !== tramoCoins * count) errors.push(`Expected ${tramoCoins * count} coins, found ${coins}`)
  if (reachableCoins < (goal * count) / tramoCount) errors.push(`Only ${reachableCoins} coins can be reached`)
  return {
    ok: !errors.length,
    errors,
    coins,
    reachableCoins,
    hearts: found['+'].length,
    reachableHearts: found['+'].filter(under).length,
    enemies,
    threats: Math.max(0, ...floors.flat().map((q) => menace(q, foes))),
    jumps: top?.jumps ?? 0,
  }
}
