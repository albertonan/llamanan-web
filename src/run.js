import { content } from './content.js'
import { weave } from './threads.js'
import { newGame, shields } from './game.js'
import { encounters, generate, random } from './generator.js'
import { chapter, floor } from './story.js'

// A run is a chain of generated towers. The seed makes it repeatable and stays in the saved game.
export function newSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

// Each tower of a run has its own layout, derived from the seed of the run.
export const tower = (seed, loop) => (loop ? (Math.imul(seed ^ Math.imul(loop, 0x9e3779b1), 0x85ebca6b) ^ loop) >>> 0 : seed)

const families = ['jardin', 'pasarela', 'glaciar', 'caldera', 'santuario']
// What the generator builds for a tower of a run. Each tower is one stretch longer than the one
// before, up to ten, and starts higher on the scale of enemies. Each tower is a chapter of the tale
// that the seed deals (story.js): its stretches share its ground, but from five stretches on a crack
// lets in one stretch of another tower; the loom takes one stretch of each tower in the order they
// were climbed. Each environment keeps its usual foes, joined by one more kind per finished tower.
export function plan(seed, loop = 0) {
  const tramos = Math.min(10, 4 + loop)
  const rnd = random(tower(seed, loop) ^ 0x51ed270b)
  const story = chapter(seed, loop)
  const names = Array.from({ length: tramos }, (_, t) => story.family ?? story.order[t % story.order.length])
  if (story.family && tramos >= 5) names[1 + Math.floor(rnd() * (tramos - 2))] = story.guest
  const everyone = encounters.at(-1)
  // The bestiary of the upper towers comes in as the run climbs. Each tower deals the ones it has
  // unlocked among its stretches in turn, more of them to each stretch the higher it is.
  const unlocked = Object.entries(content.enemies).filter(([, def]) => def.from && def.from <= loop + 1)
  const deck = unlocked.map(([key]) => [rnd(), key]).sort((a, b) => a[0] - b[0]).map(([, key]) => key)
  const fresh = Math.min(deck.length, loop + 1)
  const tables = names.map((name, t) => {
    // The first tower is the gentlest floor of any tale: the foes of its land share it with those
    // of the garden at the foot of the towers.
    const land = encounters[families.indexOf(name)]
    // Wizards, the hardest of the old foes, are rarer there.
    const own = loop || name === 'jardin' ? land : [...land, ...encounters[0].filter((foe) => !land.some((mine) => mine.key === foe.key))]
      .map((foe) => (foe.key === 'H' && !loop ? { ...foe, weight: foe.weight / 2 } : foe))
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
  // Each tower after the first imposes its rule, dealt by the tale among those its land allows, on
  // some stretches: one more for each tower beaten and at least two, never on all. The loom draws any
  // of them. They are drawn after everything else so that the towers themselves stay as they were.
  const kinds = Object.keys(content.twists)
  const twists = Array(tramos).fill(null)
  // In the Endless Tower they spread over more stretches each floor, until none is left without one.
  const ruled = loop ? Math.min(Math.max(2, loop), tramos - 1) : 0
  const rest = floor(loop) ? Math.min(tramos, ruled + floor(loop) - 4) : ruled
  for (let left = Math.max(ruled, rest); left > 0; ) {
    const tramo = Math.floor(rnd() * tramos)
    if (twists[tramo]) continue
    twists[tramo] = story.twist && content.twists[story.twist] ? story.twist : kinds[Math.floor(rnd() * kinds.length)]
    left--
  }
  // Higher towers mix more kinds at once and crowd the wider ledges.
  const variety = Math.min(5, 2 + Math.ceil(loop / 2))
  const crowd = loop ? 2 : 1
  return { tramos, level: 2 * loop, families: names, tables, twists, variety, crowd }
}

// The tale deals a guardian to each tower and keeps the Weaver for the loom. A guardian missing from
// the catalog gives way to one with a brain, or to the original one.
export function guardian(seed, loop, catalog = content) {
  const key = chapter(seed, loop).boss
  if (catalog.bosses[key] && (key === catalog.levels.run.finale.boss || catalog.bosses[key].brain)) return key
  const list = Object.keys(catalog.bosses).filter((name) => catalog.bosses[name].brain)
  return loop && list.length ? list[(loop - 1) % list.length] : catalog.levels.run.finale.boss
}

export function newRun(mode, seed = newSeed(), catalog = content, loop = 0, hero = 'llama') {
  const { twists, ...shape } = plan(seed, loop)
  const g = newGame(mode, 'run', hero, catalog, { ...generate(tower(seed, loop), shape), seed, loop, twists })
  // A few coins to start with, so that the first shop of a run is already a choice.
  g.weave = weave(random(seed ^ 0x7ab1ec39))
  if (!loop) {
    g.coins = catalog.shop.start || 0
    const chosen = catalog.heroes[hero]
    // A hero with a life fewer still starts with one, even in the hard mode.
    g.player.hp = Math.max(1, g.player.hp + (chosen.extraLives || 0))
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
