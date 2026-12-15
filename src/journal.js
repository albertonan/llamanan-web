import { content } from './content.js'
import { seedText } from './run.js'
import { t } from './text.js'
import { combinations, recipes } from './adventure.js'

export const available = (key, stats) => {
  if (!Object.hasOwn(content.heroes, key)) return false
  const goal = content.heroes[key].unlock
  return !goal || stats[goal[0]] >= goal[1]
}
export const cause = key => t.bestiary[key]?.[0] || t.causes[key] || t.causes.shot
export const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
export const portrait = key => '<i class="portrait" style="--hue:' + (content.heroes[key]?.hue || 0) + 'deg"></i>'
export function roster(data) {
  return Object.entries(content.heroes).map(([key, hero]) => {
    const [stat, n] = hero.unlock || []
    const unlocked = available(key, data.stats)
    const mark = unlocked ? (key === data.hero ? '✓' : '›') : '◆'
    const goal = unlocked ? '' : '<small>' + t.heroGoals[stat] + ' · ' + data.stats[stat] + '/' + n + '</small>'
    return '<button class="heroCard" data-hero="' + key + '" aria-pressed="' + (key === data.hero) + '"' +
      (unlocked ? '' : ' disabled') + '>' + portrait(key) + '<span><strong>' + t.heroNames[key] +
      ' · ' + (t[hero.form] || t.basic) + '</strong><small>' + t.heroesInfo[key] + '</small>' + goal + '</span>' + mark + '</button>'
  }).join('')
}

export function record(data, g, result) {
  if (!g?.offers || g.custom) return
  const entry = { result, hero: g.hero, mode: g.mode, tower: g.loop + 1, stage: g.tramo + 1, seed: g.seed,
    seconds: Math.floor(g.elapsed), kills: g.kills, earned: g.earned, cause: g.cause }
  data.history = [entry, ...data.history].slice(0, 20)
}

export function milestones(data) {
  const { stats, defeats, feats } = data
  return [stats.kill >= 30, stats.coin >= 150, stats.win > 0, stats.best >= 3, feats.dare, feats.room, feats.link,
    Object.keys(content.bosses).every(key => defeats[key] > 0)]
}

function cards(items) {
  return '<ul class="ledger">' + items.map(([mark, title, line]) =>
    '<li>' + mark + '<span><strong>' + title + '</strong><small>' + line + '</small></span></li>').join('') + '</ul>'
}
export function bonds(g) {
  const names = g ? combinations(g) : Object.keys(recipes)
  if (!names.length) return ''
  return '<h3>' + t.links + '</h3>' + cards(names.map(key => {
    const [motif, power] = recipes[key]
    return ['✦', t.threads[motif][0] + ' + ' + t[power], t.benefits[key]]
  }))
}

export function journal(data, page) {
  if (page === 'history') return data.history.length ? cards(data.history.map(h => [
    portrait(h.hero), t.heroNames[h.hero] + ' · ' + t[h.mode] + ' · ' + h.tower + '–' + h.stage,
    (h.result === 'lost' ? t.by + ' · ' + cause(h.cause) : t[h.result]) + '<br>' +
    clock(h.seconds) + ' · ' + h.kills + ' ' + t.kill.toLowerCase() + ' · ' + h.earned + ' ' + t.coin.toLowerCase() +
    '<br>' + t.seed + ' ' + seedText(h.seed),
  ])) : '<p>' + t.empty + '</p>'
  if (page === 'medals') {
    const earned = milestones(data)
    return '<p>' + earned.filter(Boolean).length + ' / ' + earned.length + '</p>' +
      cards(t.milestones.map((line, i) => [earned[i] ? '★' : '☆', line, ''])) + bonds()
  }
  return cards(Object.entries(t.bestiary).map(([key, [name, tip]]) => {
    const def = content.enemies[key] || content.bosses[key]
    const skin = content.skins[def.skin]
    const style = 'background-image:url(assets/' + skin.sprite + '.png);background-size:' + skin.columns * 100 + '% ' + skin.rows * 100 + '%'
    return ['<i class="creature" style="' + style + '"></i>', name + ' · ' + (Number(data.defeats[key]) || 0) + ' ×',
      t.tower + ' ' + (def.from || (content.bosses[key]?.brain ? 2 : 1)) + ' · ' + tip]
  }))
}
