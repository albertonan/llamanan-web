import { content } from './content.js'
import { modes, restore } from './game.js'
import { motifs, weave } from './threads.js'
import { random } from './generator.js'

const format = 2
const natural = value => Number.isSafeInteger(value) && value >= 0
// Poison and thorns take quarters of a life.
const quarters = value => natural(value * 4)
const point = o => Number.isFinite(o?.x) && Number.isFinite(o.y)
const pair = span => Array.isArray(span) && span.length === 2 && span.every(Number.isFinite)
const tileSprites = new Set(content.levels.run.tiles.map(t => t.sprite))
const knownTwist = key => Object.hasOwn(content.twists, key)
const stock = key => Object.hasOwn(content.powers, key) || Object.hasOwn(content.forms, key) || ['corazon','bolsa'].includes(key)

// Old saves were the engine state itself. The wrapper is independent of the map generator version.
export function decode(raw) {
  try {
    const file = JSON.parse(raw)
    const g = file?.format === format ? file.state : file
    if (!g || g.format || g.custom || g.status !== 'playing' || !Object.hasOwn(modes,g.mode)) return null
    if (!point(g.player) || !quarters(g.player.hp) || !g.player.hp || ![g.coins,g.goal,g.kills].every(natural) ||
      ![g.elapsed,g.camera,g.player.vx,g.player.vy].every(Number.isFinite)) return null
    if (![g.items,g.shots,g.enemies].every(list => Array.isArray(list) && list.every(point))) return null
    if (!Array.isArray(g.floors) || !g.floors.length || !g.floors.slice(1).every(row => Array.isArray(row) && row.every(pair))) return null
    if (g.boss ? !point(g.boss) : !point(g.chest)) return null
    if ((g.width ?? 16) !== 16 || (g.height ?? g.floors.length - 1) !== g.floors.length - 1) return null
    if (g.tiles && !g.tiles.every(t => natural(t.from) && tileSprites.has(t.sprite) && t.frames === 4)) return null
    if (g.stitch && (!point(g.stitch.a) || !point(g.stitch.b))) return null
    if (g.enemies.some(e => e.mods && !e.mods.every(k => Object.hasOwn(content.mods, k)))) return null
    if (g.levelId === 'run' || g.offers) {
      if (!Array.isArray(g.offers) || !g.offers.length || !g.offers.every(o => pair(o.x) && natural(o.y))) return null
      if (!natural(g.seed) || !natural(g.loop ?? 0) || !natural(g.tramo ?? 0) || (g.tramo ?? 0) >= g.offers.length) return null
      if (g.grounds && (g.grounds.length !== g.offers.length || !g.grounds.every(k => Object.hasOwn(content.grounds,k)))) return null
      g.levelId ??= 'run'
      if (g.levelId !== 'run' || !natural(g.earned ?? g.coins)) return null
      if (g.twists && !g.twists.every(k => k == null || knownTwist(k))) return null
      if (g.festival && (!['gold','haste','snow'].includes(g.festival.kind) || !natural(g.festival.y) ||
        !Number.isFinite(g.festival.left ?? 0))) return null
      if (g.form && !Object.hasOwn(content.forms,g.form)) return null
      if (Object.entries(g.powers || {}).some(([k,n]) => !Object.hasOwn(content.powers,k) || !natural(n) || n > content.powers[k].max)) return null
      if (g.rooms && !g.rooms.every(o => natural(o.y) && Math.abs(o.side) === 1 && natural(o.tramo))) return null
      if (g.sanctum && (!['spring','forge','bargain'].includes(g.sanctum.kind) || !natural(g.sanctum.y) ||
        Math.abs(g.sanctum.side) !== 1 || (g.sanctum.pending && g.inside !== 'sanctum'))) return null
      if (g.picks && !g.picks.every(o => point(o) && stock(o.power) &&
        (o.pay === 'reto' ? knownTwist(o.twist) : ['coins','lives'].includes(o.pay)))) return null
      if (g.dare && !stock(g.dare.power)) return null
      if (!g.weave) g.weave = weave(random(g.seed ^ 0x7ab1ec39))
      const { deck, sewn } = g.weave
      if (!Array.isArray(deck) || deck.length !== motifs.length || !motifs.every(k => deck.includes(k)) ||
        !Array.isArray(sewn) || sewn.length > 4 || !sewn.every(k => motifs.includes(k))) return null
    }
    const result = restore(g)
    if (!result || !natural(result.player.shield) || !Object.hasOwn(content.heroes,result.hero) ||
        !Object.hasOwn(content.levels,result.levelId) || !['cima','torre'].includes(result.background)) return null
    if (result.boss && !Object.hasOwn(content.bosses,result.boss.type)) return null
    if (!result.enemies.every(e => Object.hasOwn(content.enemies,e.type)) ||
        !result.shots.every(s => Object.hasOwn(content.attacks,s.type))) return null
    return result
  } catch {
    return null
  }
}

export function readSave(storage, key) {
  const primary = storage.getItem(key)
  const state = decode(primary)
  if (state) return { state }
  const backup = decode(storage.getItem(key + '.bak'))
  if (backup) return { state: backup, notice: 'recovered' }
  return { state: null, notice: primary && primary !== 'null' ? 'invalid' : null }
}

export function save(storage, key, state) {
  if (!state) {
    // An ended or abandoned run must never be brought back by the fallback.
    storage.removeItem(key + '.bak')
    storage.removeItem(key)
    return
  }
  const next = JSON.stringify({ format, state })
  const previous = storage.getItem(key)
  if (next === previous) return
  const old = decode(previous)
  // Never carry a backup across a new run, or back behind a defeated guardian.
  const same = old && old.seed === state.seed && old.loop === state.loop
  storage.setItem(key, next)
  // A full store may still have room for the primary. Retain the newest valid save first.
  try {
    if (!same) storage.removeItem(key + '.bak')
    storage.setItem(key + '.bak', same ? previous : next)
  } catch { /* primary already committed */ }
}
