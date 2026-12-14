import { content } from './content.js'
import { newGame } from './game.js'
import { encounters, generate, random } from './generator.js'

// A run is a chain of generated towers. The seed makes it repeatable and stays in the saved game.
export function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

// Each tower of a run has its own layout, derived from the seed of the run.
export const tower = (seed, loop) => (loop ? (Math.imul(seed ^ Math.imul(loop, 0x9e3779b1), 0x85ebca6b) ^ loop) >>> 0 : seed)

const families = ['jardin', 'pasarela', 'glaciar', 'caldera', 'santuario']
// The first tower is short and teaches in order: plain ground twice, then the fast walkway and the ice.
const first = ['jardin', 'jardin', 'pasarela', 'glaciar']

// What the generator builds for a tower of a run. Each tower is one stretch longer than the one
// before, up to ten, starts higher on the scale of enemies and draws its environments in an order
// of its own. Each environment keeps its usual foes, joined by one more kind per finished tower.
export function plan(seed, loop = 0) {
  const tramos = Math.min(10, first.length + loop)
  const rnd = random(tower(seed, loop) ^ 0x51ed270b)
  const names = []
  while (names.length < tramos) {
    const round = loop ? families.map((name) => [rnd(), name]).sort((a, b) => a[0] - b[0]).map(([, name]) => name) : first
    // The same environment never comes twice in a row across two rounds.
    if (round[0] === names.at(-1)) round.push(round.shift())
    names.push(...round)
  }
  names.length = tramos
  const everyone = encounters.at(-1)
  const tables = names.map((name) => {
    const own = encounters[families.indexOf(name)]
    const guests = everyone.filter((foe) => !own.some((mine) => mine.key === foe.key))
    const invited = guests.map((foe) => [rnd(), foe]).sort((a, b) => a[0] - b[0]).slice(0, loop)
    return [...own, ...invited.map(([, foe]) => foe)]
  })
  // Each tower beaten imposes one more twist on a stretch of the next, drawn after everything
  // else so that the towers themselves stay as they were.
  const kinds = Object.keys(content.twists)
  const twists = Array(tramos).fill(null)
  for (let left = Math.min(loop, tramos - 1); left > 0; ) {
    const tramo = Math.floor(rnd() * tramos)
    if (twists[tramo]) continue
    twists[tramo] = kinds[Math.floor(rnd() * kinds.length)]
    left--
  }
  return { tramos, level: 2 * loop, families: names, tables, twists }
}

export function newRun(mode, seed = newSeed(), catalog = content, loop = 0) {
  const { twists, ...shape } = plan(seed, loop)
  const g = newGame(mode, 'run', 'llama', catalog, { ...generate(tower(seed, loop), shape), seed, loop, twists })
  // A few coins to start with, so that the first shop of a run is already a choice.
  if (!loop) g.coins = catalog.shop.start || 0
  return g
}

// The tower after a beaten boss: longer and harder, climbed with the lives, coins and powers already won.
export function nextRun(g, catalog = content) {
  if (g.status !== 'won' || !g.offers) return null
  const next = newRun(g.mode, g.seed, catalog, g.loop + 1)
  const { coins, earned, kills, elapsed } = g
  Object.assign(next, { coins, earned, kills, elapsed, powers: { ...g.powers } })
  for (const key of ['fangs', 'greed', 'form']) if (g[key]) next[key] = g[key]
  Object.assign(next.player, { hp: g.player.hp, shield: g.powers.escudo || 0 })
  return next
}

// Seeds read better in the pause menu as eight hex digits.
export function seedText(seed) {
  return (seed >>> 0).toString(16).toUpperCase().padStart(8, '0')
}
