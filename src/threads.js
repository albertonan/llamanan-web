// The eight motifs sewn into the llama's blanket, in the order of the sprite sheet.
export const threads = {
  moth: '#ff9bcf',
  moon: '#8deaff',
  thorn: '#91ef97',
  sun: '#ffcb57',
  eye: '#cba3ff',
  bell: '#80ffda',
  ember: '#ff876c',
  storm: '#a1baff',
}
export const motifs = Object.keys(threads)
const gates = [0, 14, 32, 60]

// The pairs are drawn once, without replacement, on an independent stream of the seed.
export function weave(random) {
  const deck = [...motifs]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return { deck, sewn: [] }
}

export function pair(g) {
  if (!g.weave || g.boss || g.status !== 'playing') return null
  const n = g.weave.sewn.length
  if (n >= gates.length || g.kills < gates[n]) return null
  return g.weave.deck.slice(2 * n, 2 * n + 2)
}

export function sew(g, key) {
  if (!pair(g)?.includes(key)) return false
  g.weave.sewn.push(key)
  return true
}

export const has = (g, key) => g.weave?.sewn.includes(key)
export const moth = (p, t) => ({ x: p.x < 0.5 || p.x > 15.5 ? p.x - p.dir * 1.1 : Math.max(0.5, Math.min(15.5, p.x - p.dir * 1.1)), y: p.y + 2 + 0.22 * Math.sin(t * 5) })

// Choose a visible target. Assisted fire favours the direction of travel, inside a modest cone.
export function nearest(g, x, y, range, facing = 0, skip) {
  let target, score = Infinity
  for (const e of g.boss ? [g.boss] : g.enemies) {
    if (e.faded || e === skip || e.y < g.camera - 0.5 || e.y > g.camera + 15.6) continue
    const dx = e.x - x, dy = e.y + (e === g.boss ? 1.25 : 0.75) - y
    const d = Math.hypot(dx, dy)
    if (d > range || (facing && (dx * facing < 0 || Math.abs(dy) > Math.abs(dx) * 0.6 + 0.5))) continue
    const cost = d + (facing ? Math.abs(dy) * 0.4 : 0)
    if (cost < score) {
      score = cost
      target = { x: e.x, y: y + dy }
    }
  }
  return target
}

export function steer(shot, target, speed) {
  const dx = target.x - shot.x, dy = target.y - shot.y
  const d = Math.hypot(dx, dy)
  if (d < 0.001) return
  shot.vx = speed * dx / d
  shot.vy = speed * dy / d
}

export function sparks(g, x, y, key, count, speed, damage = 1) {
  // Leave a gap towards the llama at the instant of the kill, so the burst reads as its own.
  const gap = Math.atan2(g.player.y + 0.68 - y, g.player.x - x)
  for (let i = 0; i < count; i++) {
    const a = gap + (i + 0.5) * Math.PI * 2 / count
    g.shots.push({ type: 'drop', enemy: false, thread: key, x, y, vx: speed * Math.cos(a), vy: speed * Math.sin(a), damage, ttl: 0.55 })
  }
}

// The nearest foe close to a line: from x, y along the angle heading, within range and at most
// cone radians off it. Threads may bend a drop a little, never choose a target behind it: the
// player aims, the motif helps.
export function ahead(g, x, y, heading, range, cone) {
  let target, score = Infinity
  for (const e of g.boss ? [g.boss] : g.enemies) {
    if (e.faded || e.latched || e.y < g.camera - 0.5 || e.y > g.camera + 15.6) continue
    const dx = e.x - x, dy = e.y + (e === g.boss ? 1.25 : 0.75) - y
    const d = Math.hypot(dx, dy)
    let off = Math.abs(Math.atan2(dy, dx) - heading)
    if (off > Math.PI) off = 2 * Math.PI - off
    if (d > range || off > cone) continue
    const cost = d * (1 + off)
    if (cost < score) {
      score = cost
      target = { x: e.x, y: y + dy }
    }
  }
  return target
}

// Only the llama's own discharge can seek a second target. A mirror, not a homing shot: the drop
// comes back off the wall at the reflected angle and only bends towards a foe ahead of it.
export function rebound(g, shot) {
  if (shot.enemy || (shot.thread && shot.thread !== 'eye') || shot.bounced || !has(g, 'sun') || (shot.x > 0 && shot.x < g.width)) return
  shot.x = shot.x <= 0 ? 0 : g.width
  shot.bounced = true
  shot.vx *= -1
  const target = ahead(g, shot.x, shot.y, Math.atan2(shot.vy || 0, shot.vx), 9, 0.5)
  if (target) steer(shot, target, Math.hypot(shot.vx, shot.vy || 0))
  shot.thread = 'sun'
}
