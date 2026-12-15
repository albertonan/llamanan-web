import { random } from './generator.js'

// Each addition draws from a separate seed. Visiting a room never changes later encounters.
export const recipes = {
  stars: ['moon', 'alas'],
  pollen: ['moth', 'rayo'],
  echo: ['bell', 'escudo'],
  bonfire: ['ember', 'iman'],
}
export const linked = (g, key) => {
  const [motif, power] = recipes[key]
  return !!g.powers?.[power] && !!g.weave?.sewn.includes(motif)
}
export const combinations = g => Object.keys(recipes).filter(key => linked(g, key))

export function excursions(g) {
  const rnd = random(g.seed ^ Math.imul(g.loop + 1, 0x576a8d1b))
  const pick = list => list[Math.floor(rnd() * list.length)]
  // A special room visits an existing, empty landing, away from shop doors and banners.
  const ledges = []
  const occupied = new Set([...g.enemies, ...g.rooms, ...g.offers].map(e => e.y))
  for (let y = 12; y < g.height - 8; y++) {
    if (occupied.has(y)) continue
    for (const [a,b] of g.floors[y] || []) {
      if (a === 0 || b === g.width) ledges.push({ side: a === 0 ? -1 : 1, y })
    }
  }
  const early = ledges.filter(o => o.y < g.height / 3)
  const spot = pick(early.length ? early : ledges)
  if (spot) g.sanctum = {
    ...spot, kind: pick(['spring', 'forge', 'bargain']), opened: false, hold: 0, price: 0,
    used: false, roll: rnd(),
  }
  g.festival = { y: Math.floor(g.height * (0.36 + rnd() * 0.32)), kind: pick(['gold', 'haste', 'snow']) }
}

export function celebrate(g, dt) {
  const f = g.festival
  if (!f || g.boss) return
  if (f.left === undefined && g.player.y >= f.y) f.left = 18
  else if (f.left > 0) f.left = Math.max(0, f.left - dt)
}
export const festive = (g, kind) => g.festival?.kind === kind && g.festival.left > 0 && !g.boss
export const roomAt = g => g.inside === 'sanctum' ? g.sanctum : g.rooms?.[g.inside]
export const rerollCost = g => 8 + 4 * g.loop
export const canReroll = g => Number.isInteger(g.inside) && !roomAt(g)?.rerolled &&
  g.picks.some(o => o.pay !== 'reto' && o.tramo === roomAt(g)?.tramo)

// The forge prefers an existing power. The fallback is useful even on the first landing.
export function gift(g, catalog) {
  const s = g.sanctum
  if (s.kind === 'spring') return { power: 'corazon', coins: 8, lives: 0 }
  if (s.kind === 'bargain') return { power: 'bolsa', coins: 0, lives: 1 }
  const options = Object.keys(catalog.powers).filter(k => g.powers[k] && g.powers[k] < catalog.powers[k].max)
  const power = options[Math.floor(s.roll * options.length)] || (g.powers.fuerza ? 'bolsa' : 'fuerza')
  return { power, coins: 12, lives: 0 }
}
