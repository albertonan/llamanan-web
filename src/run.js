import { content } from './content.js'
import { weave } from './threads.js'
import { newGame, shields } from './game.js'
import { encounters, generate, random } from './generator.js'

// A run is a chain of generated towers. The seed makes it repeatable and stays in the saved game.
export function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

// Each tower of a run has its own layout, derived from the seed of the run.
export const tower = (seed, loop) => (loop ? (Math.imul(seed ^ Math.imul(loop, 0x9e3779b1), 0x85ebca6b) ^ loop) >>> 0 : seed)

const families = ['jardin', 'pasarela', 'glaciar', 'caldera', 'santuario']
// What the generator builds for a tower of a run. Each tower is one stretch longer than the one
// before, up to ten, starts higher on the scale of enemies and draws its environments in an order
// of its own. Each environment keeps its usual foes, joined by one more kind per finished tower.
export function plan(seed, loop = 0) {
  const tramos = Math.min(10, 4 + loop)
  const rnd = random(tower(seed, loop) ^ 0x51ed270b)
  const names = []
  while (names.length < tramos) {
    const round = families.map((name) => [rnd(), name]).sort((a, b) => a[0] - b[0]).map(([, name]) => name)
    // Give the first jump a stable floor. Ice and fire can appear from the second stretch.
    if (!loop) while (['glaciar', 'caldera'].includes(round[0])) round.push(round.shift())
    // The same environment never comes twice in a row across two rounds.
    if (round[0] === names.at(-1)) round.push(round.shift())
    names.push(...round)
  }
  names.length = tramos
  const everyone = encounters.at(-1)
  // The bestiary of the upper towers comes in as the run climbs. Each tower deals the ones it has
  // unlocked among its stretches in turn, more of them to each stretch the higher it is.
  const unlocked = Object.entries(content.enemies).filter(([, def]) => def.from && def.from <= loop + 1)
  const deck = unlocked.map(([key]) => [rnd(), key]).sort((a, b) => a[0] - b[0]).map(([, key]) => key)
  const fresh = Math.min(deck.length, loop + 1)
  const tables = names.map((name, t) => {
    const own = encounters[families.indexOf(name)]
    const guests = everyone.filter((foe) => !own.some((mine) => mine.key === foe.key))
    const invited = guests.map((foe) => [rnd(), foe]).sort((a, b) => a[0] - b[0]).slice(0, loop)
    const dealt = deck.length ? Array.from({ length: fresh }, (_, j) => deck[(t * fresh + j) % deck.length]) : []
    // Flyers weigh more: the rules of the map leave them fewer places than walkers.
    const newcomers = [...new Set(dealt)].map((key) => ({ key, weight: content.enemies[key].onPlatform ? 2 : 3 }))
    return [...own, ...invited.map(([, foe]) => foe), ...newcomers].map((foe) => {
      const aim = content.enemies[foe.key].aimed
      return aim ? { ...foe, up: aim.vertical, down: aim.vertical, side: aim.range } : foe
    })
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
  // Higher towers mix more kinds at once and crowd the wider ledges.
  const variety = Math.min(5, 2 + Math.ceil(loop / 2))
  const crowd = loop ? 2 : 1
  return { tramos, level: 2 * loop, families: names, tables, twists, variety, crowd }
}

// The first tower keeps the guardian of the original game. The others go through the new guardians
// in an order of the seed, all of them before any comes back.
export function guardian(seed, loop, catalog = content) {
  const list = Object.keys(catalog.bosses).filter((key) => catalog.bosses[key].brain)
  if (!loop || !list.length) return catalog.levels.run.finale.boss
  const rnd = random((seed ^ 0x6a5d1e) >>> 0)
  const order = list.map((key) => [rnd(), key]).sort((a, b) => a[0] - b[0]).map(([, key]) => key)
  return order[(loop - 1) % order.length]
}

export function newRun(mode, seed = newSeed(), catalog = content, loop = 0, hero = 'llama') {
  const { twists, ...shape } = plan(seed, loop)
  const g = newGame(mode, 'run', hero, catalog, { ...generate(tower(seed, loop), shape), seed, loop, twists })
  // A few coins to start with, so that the first shop of a run is already a choice.
  g.weave = weave(random(seed ^ 0x7ab1ec39))
  if (!loop) {
    g.coins = catalog.shop.start || 0
    const chosen = catalog.heroes[hero]
    g.player.hp += chosen.extraLives || 0
    if (chosen.form) g.form = chosen.form
  }
  g.guardian = guardian(seed, loop, catalog)
  return g
}

// The tower after a beaten boss: longer and harder, climbed with the lives, coins and powers already won.
export function nextRun(g, catalog = content) {
  if (g.status !== 'won' || !g.offers) return null
  const next = newRun(g.mode, g.seed, catalog, g.loop + 1, g.hero)
  const { coins, earned, kills, elapsed } = g
  Object.assign(next, { coins, earned, kills, elapsed, powers: { ...g.powers } })
  if (g.weave) next.weave = structuredClone(g.weave)
  for (const key of ['fangs', 'greed', 'form']) if (g[key]) next[key] = g[key]
  Object.assign(next.player, { hp: g.player.hp, shield: shields(next) })
  return next
}

// Seeds read better in the pause menu as eight hex digits.
export function seedText(seed) {
  return (seed >>> 0).toString(16).toUpperCase().padStart(8, '0')
}
