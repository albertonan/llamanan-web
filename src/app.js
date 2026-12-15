import { titleValley } from './scenery.js'
import { readSave, save } from './saves.js'
import { available, roster, portrait, journal, cause, record, bonds } from './journal.js'
import { combinations, canReroll, rerollCost, roomAt, gift } from './adventure.js'
import { pair, sew, motifs, threads } from './threads.js'
import { newGame, modes, dt, step, arms, twist, most, sheet, worse, reroll, takeGift, hearty, omen, airJumps } from './game.js'
import { drawGame, loadImages } from './render.js'
import { translate, label, fill, t } from './text.js'
import { enableSound, song, sound } from './audio.js'
import { createEditor } from './editor.js'
import { content } from './content.js'
import { newRun, nextRun, seedText } from './run.js'
import { chapter, intro, outro, words as tales, threads as recovered, title } from './story.js'

const $ = (id) => document.getElementById(id)
const ctx = $('canvas').getContext('2d')
const modal = document.querySelector('dialog:not(#loom)')
const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
const row = (name, value) => '<div class="row"><span>' + name + '</span><strong>' + value + '</strong></div>'
const para = (text) => '<p>' + text + '</p>'
// A pair of texts is read by its number: the first one when it is one, the second otherwise.
const form = (n, forms) => forms[n === 1 ? 0 : 1]
const count = (n, forms) => n + ' ' + form(n, forms)
const touch = matchMedia('(pointer:coarse), (max-width:760px)')
const modeKeys = Object.keys(modes)
// Events that are counted one by one. The best tower of a run is a mark, kept with them.
const counters = ['win', 'coin', 'kill', 'death']
const statsKeys = [...counters, 'best']
const storageKey = 'llamanan.1'
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(storageKey + key))
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    localStorage.setItem(storageKey + key, JSON.stringify(value))
  } catch {
    $('notice').textContent = t.unavailable
  }
}
const data = { lang: 'es', sound: true, mode: 'normal', stats: {}, ...read('profile') }
if (!modeKeys.includes(data.mode)) data.mode = 'normal'
if (data.lang !== 'en') data.lang = 'es'
data.stats = Object.fromEntries(statsKeys.map((k) => [k, Number(data.stats?.[k]) || 0]))
if (!available(data.hero, data.stats)) data.hero = 'llama'
data.history = Array.isArray(data.history) ? data.history.filter(h => h && t.heroNames[h.hero] && modeKeys.includes(h.mode) &&
  ['lost', 'won', 'abandoned'].includes(h.result) && [h.tower,h.stage,h.seconds,h.kills,h.earned,h.seed].every(Number.isFinite)).slice(0,20) : []
data.announced = Array.isArray(data.announced) ? data.announced : []
data.feats = { ...data.feats }
data.defeats = { ...data.defeats }
const persist = () => write('profile', data)
function archive(g, result) {
  record(data, g, result)
  persist()
}
let saved = null, saveNotice
try {
  const loaded = readSave(localStorage, storageKey + 'game')
  saved = loaded.state
  saveNotice = loaded.notice
} catch {
  saveNotice = 'unavailable'
}
let game,
  editor,
  running = false,
  install,
  onClose,
  frameId


function dialog(title, html, actions, close = () => {}) {
  $('heading').textContent = title
  $('info').innerHTML = html
  $('info').scrollTop = 0
  $('actions').replaceChildren()
  actions.forEach(([text, fn], i) => {
    const button = document.createElement('button')
    button.className = i ? 'box' : 'box gold'
    button.textContent = text
    button.onclick = () => {
      modal.close()
      fn?.()
    }
    $('actions').append(button)
  })
  onClose = close
  modal.showModal()
  $('actions').firstChild.focus({ preventScroll: true })
  modal.scrollTop = 0
}
function dismiss() {
  modal.close()
  onClose()
}
modal.oncancel = (e) => {
  e.preventDefault()
  dismiss()
}
$('close').onclick = dismiss
modal.onclick = (e) => {
  if (e.target === modal) dismiss()
}

function updateMenu() {
  translate(data.lang === 'en' ? 'en' : 'es')
  $('language').querySelector('span').textContent = data.lang.toUpperCase()
  label($('language'), t.language)
  $('sound').innerHTML = icon(data.sound ? 'speaker' : 'mute')
  label($('sound'), data.sound ? t.mute : t.unmute)
  $('mode').textContent = t[data.mode]
  const hero = content.heroes[data.hero]
  $('lives').innerHTML = icon('heart') + '×' + Math.max(1, modes[data.mode] + (hero.extraLives || 0))
  $('heroes').innerHTML = portrait(data.hero) + '<span>' + t.heroes + ' · <strong>' + t.heroNames[data.hero] + '</strong></span>›'
  $('mascot').style.filter = 'hue-rotate(' + (hero.hue || 0) + 'deg)'
  $('start').querySelector('span').textContent = saved ? t.resume : t.play
  $('start')
    .querySelector('use')
    .setAttribute('href', '#play')
}
function select(delta) {
  data.mode = modeKeys[(modeKeys.indexOf(data.mode) + delta + modeKeys.length) % modeKeys.length]
  persist()
  updateMenu()
}
$('next').onclick = () => select(1)
$('prev').onclick = () => select(-1)
$('language').onclick = () => {
  data.lang = data.lang === 'es' ? 'en' : 'es'
  persist()
  updateMenu()
}
$('sound').onclick = () => {
  data.sound = !data.sound
  persist()
  enableSound(data.sound)
  if (running) playMusic()
  else sound('coin')
  updateMenu()
}
$('fullscreen').hidden = !document.fullscreenEnabled
$('fullscreen').onclick = () => {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  change.catch(() => {})
}
$('heroes').onclick = () => {
  dialog(t.heroes, roster(data), [[t.menu]])
  for (const button of $('info').querySelectorAll('[data-hero]')) {
    button.onclick = () => {
      if (!available(button.dataset.hero, data.stats)) return
      data.hero = button.dataset.hero
      persist()
      modal.close()
      updateMenu()
    }
  }
}

function diary() {
  const tabs = ['book', 'medals', 'history']
  dialog(t.journal, statsKeys.map(key => row(t[key], data.stats[key])).join(''),
    [...tabs.map(page => [t[page], () => dialog(t[page], journal(data, page), [[t.backToMenu, diary]], diary)]), [t.menu]])
}
$('stats').onclick = diary

function controls(back) {
  let html = row(t.move, '← → / A D') + row(t.jump, t.keys) + row(t.attack, 'X / F') +
    row(t.aim, t.aimKeys) + row(t.pause, 'Esc / P') + row(t.gamepad, t.gamepadKeys)
  if (touch.matches) html = row(t.move, t.moveStick) + row(t.jump, t.jumpStick) + row(t.attack, t.aimStick) + html
  html += para(t.chooseKeys) + (touch.matches ? para(t.guideTouch) : '') + para(t.guideGame)
  const actions = [[back ? t.pause : t.menu, back]]
  if (!back && install)
    actions.push([
      t.install,
      () => {
        install.prompt()
        install = null
      },
    ])
  dialog(t.controls, html, actions, back)
  // This one is for reading: it opens at its top, with the focus on the button that closes it.
  $('close').focus()
}
$('help').onclick = () => controls()

function view(screen) {
  const menu = screen === 'menu',
    edit = screen === 'editor'
  document.body.classList.toggle('inStage', !menu)
  $('menu').hidden = !menu
  $('stage').hidden = menu
  $('stage').classList.toggle('editing', edit)
  $('editor').hidden = !edit
  $('field').hidden = true
  if (screen !== 'game') $('vista').hidden = true
  if (!menu) {
    ctx.canvas.width = edit ? 640 : 256
    ctx.canvas.height = edit ? 800 : 320
  }
  document.activeElement?.blur()
}
function home() {
  stop()
  game = null
  view('menu')
  updateMenu()
  refresh()
}
function edit() {
  stop()
  game = null
  view('editor')
  editor.draw()
}
$('edit').onclick = edit
$('leave').onclick = home
$('try').onclick = () => start(newGame('practice', editor.map()))

function storeGame(snapshot) {
  saved = snapshot
  try {
    save(localStorage, storageKey + 'game', snapshot)
    return true
  } catch {
    $('notice').textContent = t.unavailable
    return false
  }
}
function fresh() {
  if (saved) archive(saved, 'abandoned')
  storeGame(null)
  start(newRun(data.mode, undefined, content, 0, data.hero))
}
$('start').onclick = () => {
  if (!saved) return fresh()
  const info = row(t.heroes, t.heroNames[saved.hero]) + row(t.difficulty, t[saved.mode]) + towerRow(saved) + stageRow(saved) + row(t.coin, wallet(saved))
  dialog(t.saved, info, [
    [t.resume, () => start(saved)],
    [
      t.newGame + ' · ' + t.heroNames[data.hero] + ' · ' + t[data.mode],
      () => {
        dialog(t.newGame, para(t.confirm), [[t.newGame, fresh], [t.cancel]])
      },
    ],
  ])
}
// The card of a chapter, over the foot of its tower: name, and what waits up there. The first
// tower of a run also tells why Nan climbs. It shows once the climb really starts, after the first
// stitch is chosen. The tower waits while it is read: any control lets the climb begin, and it fades
// on its own after a few seconds.
let cardTimer, cardDue = false
function card() {
  const box = $('chapter')
  clearTimeout(cardTimer)
  box.hidden = true
  cardDue = false
  if (!game.offers || game.boss || game.tramo || game.player.y > 3) return
  box.style.setProperty('--yarn', chapter(game.seed, game.loop).thread)
  box.querySelector('small').textContent = t.tower + ' ' + (game.loop + 1)
  box.querySelector('strong').textContent = title(game.seed, game.loop, lang())
  box.querySelector('p').textContent = intro(game.seed, game.loop, { twists: game.twists, families: game.grounds }, lang())
  cardDue = true
}
function showCard() {
  if (!cardDue) return
  cardDue = false
  const box = $('chapter')
  box.hidden = false
  cardTimer = setTimeout(hideCard, game.loop ? 4000 : 5000)
}
function hideCard() {
  clearTimeout(cardTimer)
  $('chapter').hidden = true
}
function start(state) {
  game = state
  $('vista').hidden = !game.grounds
  lastEarned = game.earned || 0
  checkpoint = false
  view('game')
  reach(game)
  hud()
  strip()
  card()
  resume()
}
function playMusic() {
  song(game.boss ? 'musicaboss' : 'fondo')
}
// Powers come from the run and its catalog. The classic tower and test levels have neither.
const owned = (g) => Object.keys(content.powers || {}).filter((name) => g.powers?.[name] > 0)
// The row in poderes.png of a power, a form of the attack, a twist or the coins of a prize.
const sprite = (name) => (content.powers[name] || content.forms[name] || content.twists[name] || content.dares).row
const badge = (name, text) =>
  '<i class="power" style="--row:' + sprite(name) + (text ? '" role="img" aria-label="' + text : '') + '"></i>'
// A top rank of two digits is out of reach in practice, so those ranks stand alone, without "of 20".
const endless = (name) => content.powers[name].max > 9
const ranked = (name, texts) =>
  fill(texts[+endless(name)], { name: t[name], n: game.powers[name], max: content.powers[name].max })
// A list in words: "a, b and c".
const listed = (items) => (items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + t.and + ' ' + items.at(-1))
// The figures of the attack that a power feeds, and those among them that a form keeps. Without
// a form it keeps them all. A form leaves idle the powers of which it keeps nothing.
const feeds = (name) => Object.keys(content.stats || {}).filter((stat) => content.stats[stat].includes(name))
const kept = (name, shape) => feeds(name).filter((stat) => content.forms?.[shape]?.keeps.includes(stat) ?? true)
const idle = (name, shape) => feeds(name).length > 0 && !kept(name, shape).length
const figures = (stats) => listed(stats.map((stat) => t.figures[stat]))
// What a power loses to the form in use: all its effect, or the figures that the form drops.
const note = (name, shape = game.form) =>
  idle(name, shape)
    ? fill(t.idleWith, { form: t[shape] })
    : kept(name, shape).length < feeds(name).length
      ? fill(t.partWith, { form: t[shape], list: figures(kept(name, shape)) })
      : ''
const percent = (share) => Math.round(share * 100)
// The number in the effect of a power at a rank: drops added, damage of a drop with all that adds
// to it, share of size or of wait gained, lives of a heart. Enemies per reward come from the
// catalog, and jumps in the air and hits stopped are the rank itself.
const amounts = {
  abanico: (rank) => 2 * rank,
  fuerza: (rank, def, stat, state) => arms(state).damage,
  gotaza: (rank, def) => percent(def.size * rank),
  // The reach of a drop with every rank of the sling, as the form in use leaves it.
  honda: (rank, def, stat, state) => String(Math.round(Math.min(arms(state).range, 16) * 10) / 10).replace('.', t.decimal),
  mazo: (rank, def, stat, state) => (stat === 'rate' ? percent(def.wait ** rank - 1) : arms(state).damage),
  corazon: () => content.shop.heart.lives - (game.weave?.sewn.includes('ember') ? content.costs.ember : 0),
  cristal: (rank, def, stat, state) => arms(state).damage,
  pezunas: (rank, def) => percent(def.speed ** rank - 1),
  // The damage of a drop in a rage, whatever the lives left now.
  furia: (rank, def, stat, state) => arms({ ...state, player: { ...game.player, hp: 0 } }).damage,
}
// The number in what a power takes: speed lost, coins lost per hit, shots before the heat.
const drawbacks = {
  coraza: (rank, def) => percent(1 - def.slow ** rank),
  usura: (rank, def) => def.toll,
  fuelle: (rank, def) => def.heat,
}
function effect(name, state = game) {
  const rank = state.powers?.[name]
  const def = content.powers[name] || {}
  if (name === 'alas' && content.heroes[state.hero].airJumps)
    return fill(t.airJumps, { n: sheet(state).now.jumps })
  const line = t.effects[name]
  const tell = (text, stat) => {
    const n = def.kills?.[rank - 1] ?? amounts[name]?.(rank, def, stat, state) ?? rank
    // A bigger drop also says how much speed it gives up.
    return fill(typeof text === 'string' ? text : form(n, text), { n, m: def.slow && percent(1 - def.slow ** rank) })
  }
  // A power that feeds several figures tells each in its own line, and under a form those it keeps.
  const stats = kept(name, game.form).length ? kept(name, game.form) : feeds(name)
  const lines = typeof line === 'string' || Array.isArray(line) ? [tell(line)] : stats.map((stat) => tell(line[stat], stat))
  if (t.costs[name]) lines.push(fill(t.costs[name], { n: drawbacks[name]?.(rank, def) }))
  if (name === 'iman' && game.weave?.sewn.includes('ember')) lines.push(t.emberMagnet)
  if (idle(name, game.form)) lines.push(note(name) + '.')
  return lines.join('\n')
}
// Each stretch has a starting ledge, even when it has no shop or banner.
// Runs saved before the places were drawn by the seed had them in pairs.
const stages = (g) => g.offers.length
const ground = (g) => g.grounds?.[g.tramo] ?? Object.keys(content.grounds)[Math.floor(g.tramo / 2)]
const place = (g) => t.places[ground(g)]
const lang = () => (data.lang === 'en' ? 'en' : 'es')
const towerRow = (g) => (g.offers ? row(t.tower, g.loop + 1 + ' · ' + title(g.seed, g.loop, lang())) : '')
// The threads of grandmother's blanket won so far in this round of the tale, as coloured stitches.
const yarn = (colours) =>
  colours.length ? row(tales[lang()].threads, colours.map((c) => '<i class="yarn" style="--yarn:' + c + '"></i>').join('')) : ''
const stageRow = (g) => (g.offers ? row(t.stage, g.tramo + 1 + ' / ' + stages(g) + ', ' + place(g)) : '')
// Coins are the money of a run. In the classic tower they open the chest, so they show their goal.
const wallet = (g) => (g.offers ? String(g.coins) : g.coins + ' / ' + g.goal)
// The best tower of a run counts like the victories: not in practice.
function reach(g) {
  if (!g.offers || g.mode === 'practice' || g.loop + 1 <= data.stats.best) return
  data.stats.best = g.loop + 1
  persist()
}
// A count of lives, with its quarters written as the language writes them.
const lives = (n) => n.toLocaleString(data.lang === 'en' ? 'en' : 'es', { maximumFractionDigits: 2 })
function hud() {
  const hp = game.player.hp
  const shields = (content.powers?.escudo && game.player.shield) || 0
  // Ready shields sit after the hearts. Beyond five icons in all, both turn into counts.
  // Poison and thorns take quarters: the last heart shows what is left of it.
  const whole = Math.floor(hp)
  const part = hp - whole
  const few = Math.ceil(hp) + shields <= 5
  $('health').innerHTML =
    (few
      ? icon('heart').repeat(whole) + (part ? '<svg aria-hidden="true" class="part" style="--part:' + part + '"><use href="#heart"/></svg>' : '')
      : icon('heart') + '×' + lives(hp)) +
    (few || shields < 2 ? badge('escudo').repeat(shields) : badge('escudo') + '×' + shields)
  // At the ceiling of a run the hearts say so: the hearts of the tower stay where they are.
  const full = hp >= most(game)
  $('health').setAttribute('data-full', full)
  $('health').setAttribute(
    'aria-label',
    lives(hp) + ' ' + form(hp, t.lives) + (full ? ', ' + t.full : '') + (shields ? ', ' + count(shields, t.shields) : ''),
  )
  $('score').innerHTML = '<i></i>' + wallet(game)
  $('score').setAttribute('aria-label', t.coin + ': ' + wallet(game))
}
// Tower, stretch and powers of a run. In the arena the guardian takes the place of the stretch.
function strip() {
  $('ascent').hidden = !game.offers || !!game.boss
  $('run').hidden = !game.offers
  if (!game.offers) {
    $('blanket').replaceChildren()
    return
  }
  const peril = twist(game)
  $('tramo').innerHTML = '<span>' + (game.loop + 1) + ' – ' + (game.tramo + 1) + '</span>' +
    '<span class="place">' + (game.boss ? t.guardians?.[game.boss.type] || t.guardian : place(game)) + '</span>' + (peril ? badge(peril, t[peril]) : '')
  const slots = []
  if (content.forms?.[game.form]) {
    slots.push('<li class="form">' + badge(game.form, t[game.form]) + '</li>')
  }
  for (const name of owned(game)) {
    const digit = '<b aria-hidden="true">' + game.powers[name] + '</b>'
    slots.push('<li' + (idle(name, game.form) ? ' class="idle"' : '') + '>' + badge(name, ranked(name, t.ranked)) + digit + '</li>')
  }
  $('powers').innerHTML = slots.join('')
  $('blanket').innerHTML = (game.weave?.sewn || []).map(emblem).join('')
}
function emblem(key) {
  return '<i class="motif" role="img" aria-label="' + t.threads[key][0] + '" style="--index:' + motifs.indexOf(key) + '"></i>'
}
let lastEarned = 0, checkpoint = false
function event(name) {
  if (name === 'puerta') sound('poder')
  else sound(name)
  if (!game.custom) {
    const gained = (game.earned || 0) - lastEarned
    lastEarned = game.earned || 0
    if (gained > 0) data.stats.coin += gained
    const countEvent = counters.includes(name) && !(name === 'win' && game.mode === 'practice') && !(name === 'coin' && game.offers)
    if (countEvent) data.stats[name]++
    const foe = name === 'kill' ? game.fallen?.at(-1)?.type : name === 'win' ? game.boss?.type : null
    if (foe) data.defeats[foe] = (Number(data.defeats[foe]) || 0) + 1
    if (name === 'premio') data.feats.dare = true
    if (name === 'poder' || name === 'premio') checkLinks()
    if (gained || countEvent || foe || name === 'premio') persist()
  }
  if (['coin', 'hit', 'corazon', 'escudo', 'poder', 'puerta', 'tramo', 'boss', 'win'].includes(name)) hud()
  if (name === 'poder' || name === 'tramo' || name === 'boss' || name === 'reto') strip()
  if (name === 'boss') playMusic()
  if (game.offers && ['tramo','poder','boss','puerta','reto'].includes(name)) checkpoint = true
}
// A run restarts from its first tower, on a new seed unless its own is given.
function restart(seed) {
  if (game.custom) return start(newGame('practice', editor.map()))
  storeGame(null)
  if (game.status === 'playing') archive(game, 'abandoned')
  start(game.levelId === 'run' ? newRun(game.mode, seed, content, 0, game.hero) : newGame(game.mode, game.levelId, game.hero))
}
// Show the effects of the current equipment below any offers under consideration.
function inventory() {
  const item = (image, name, line) => '<li>' + image + '<span><strong>' + name + '</strong><small>' + line + '</small></span></li>'
  // A motif tells what it gives and, on its own line, what it takes.
  const items = (game.weave?.sewn || []).map((key) => item(emblem(key), t.threads[key][0], t.threads[key].slice(1).join('\n')))
  if (content.forms[game.form]) items.push(item(badge(game.form), t[game.form], t.forms[game.form]))
  for (const key of owned(game)) {
    const description = idle(key, game.form) ? note(key) : effect(key)
    items.push(item(badge(key), ranked(key, t.ranked), description))
  }
  const hazard = twist(game)
  if (hazard) items.push(item(badge(hazard), t[hazard], t.twists[hazard]))
  return items.length ? '<ul class="notes">' + items.join('') + '</ul>' : ''
}
// The figures of the llama: those of a llama with nothing, those of now and what changed, in green
// when it helps and in red when it hurts.
function stats() {
  if (!game.offers) return ''
  const { bare, now } = sheet(game)
  const number = (x) => String(x).replace('.', t.decimal)
  const lines = Object.keys(now).map((key) => {
    const change = Math.round((now[key] - bare[key]) * 100) / 100
    const good = worse.includes(key) ? change < 0 : change > 0
    const tag = change ? '<em class="' + (good ? 'up' : 'down') + '">' + (change > 0 ? '+' : '−') + number(Math.abs(change)) + '</em>' : ''
    return '<tr><th scope="row">' + t.sheet[key] + '</th><td>' + number(bare[key]) + '</td><td>' + number(now[key]) + tag + '</td></tr>'
  })
  return (
    '<details class="sheet"><summary>' + t.sheet.title + '</summary><table><thead><tr><td></td><th scope="col">' + t.sheet.base +
    '</th><th scope="col">' + t.sheet.now + '</th></tr></thead><tbody>' + lines.join('') + '</tbody></table></details>'
  )
}
function summary(over) {
  return (
    (game.offers ? row(t.heroes, t.heroNames[game.hero]) : '') +
    (over ? (game.status === 'dead' ? row(t.by, cause(game.cause)) : '') : inventory() + bonds(game) + stats()) +
    towerRow(game) +
    stageRow(game) +
    (over && game.offers ? '' : row(t.coin, wallet(game))) +
    (game.offers ? row(t.earned, game.earned) : '') +
    row(t.kill, game.kills) +
    // Measured, not estimated: how fast this run kills, to compare with other runs.
    (game.elapsed >= 30 ? row(t.pace, String(Math.round((game.kills * 600) / game.elapsed) / 10).replace('.', t.decimal)) : '') +
    row(t.time, Math.floor(game.elapsed / 60) + ':' + String(Math.floor(game.elapsed % 60)).padStart(2, '0')) +
    (game.seed === undefined ? '' : row(t.seed, seedText(game.seed)))
  )
}
// Between two towers of a run: what the guardian left and what the next tower asks for. That tower
// is already the saved game, so closing the dialog or the page loses nothing.
function onward(next) {
  const words = tales[lang()]
  // In the Endless Tower the blanket is already whole: its five threads.
  const won = chapter(game.seed, game.loop).key === 'infinita' ? recovered(game.seed, game.loop) : [...recovered(game.seed, game.loop), chapter(game.seed, game.loop).thread]
  const html = para(outro(game.seed, game.loop, lang())) + yarn(won) + unlocks() + row(t.coin, '+' + game.purse)
  const actions = [
    [t.nextTower, () => start(next)],
    [t.endRun, ending],
  ]
  // Beating the loom makes the blanket whole: the run may go on up the Endless Tower.
  const whole = chapter(game.seed, game.loop).key === 'telar'
  dialog(whole ? words.whole : fill(t.cleared, { n: game.loop + 1 }), html, actions, home)
}
// A run that could go on ends here by choice: the saved tower is given up for the summary.
function ending() {
  archive(game, 'won')
  storeGame(null)
  const actions = [
    [t.again, restart],
    [t.menu, home],
  ]
  dialog(t.won, summary(true), actions, home)
}
function finish() {
  stop()
  const won = game.status === 'won'
  const next = won && !game.custom ? nextRun(game) : null
  if (!game.custom) storeGame(next)
  if (next) return onward(next)
  if (!game.custom) archive(game, won ? 'won' : 'lost')
  let html = (game.custom ? '' : unlocks()) + summary(true)
  if (game.custom) html += para(t.custom)
  const exit = game.custom ? edit : home
  const actions = [
    [won ? t.again : t.restart, restart],
    [game.custom ? t.back : t.menu, exit],
  ]
  const seed = game.seed
  if (!won && seed !== undefined) actions.splice(1, 0, [t.sameTower, () => restart(seed)])
  dialog(won ? t.won : t.lost, html, actions, exit)
}
function pause() {
  stop()
  if (!game.custom) storeGame(game)
  const actions = [
    [t.resume, resume],
    [t.restart, restart],
    [t.controls, pauseHelp],
    game.custom ? [t.back, edit] : [t.menu, home],
  ]
  function pauseHelp() {
    controls(pause)
  }
  const toggle = () => {
    $('sound').click()
    pause()
  }
  actions.splice(3, 0, [data.sound ? t.mute : t.unmute, toggle])
  dialog(t.pause, previews() + row(t.difficulty, game.custom ? t.custom : t[game.mode]) + summary(), actions, resume)
}
$('pauseGame').onclick = pause

function unlocks() {
  const keys = Object.keys(content.heroes).filter(key => key !== 'llama' && available(key, data.stats) && !data.announced?.includes(key))
  if (!keys.length) return ''
  data.announced = [...(data.announced || []), ...keys]
  persist()
  return keys.map(key => row(t.newHero, t.heroNames[key])).join('')
}
function checkLinks() {
  if (!data.feats.link && combinations(game).length) {
    data.feats.link = true
    persist()
  }
}

function nearby() {
  if (!game.picks || game.boss) return []
  const room = roomAt(game)
  return game.picks.filter(o => room ? o.tramo === room.tramo && o.pay !== 'reto'
    : o.pay === 'reto' && Math.abs(o.y - game.player.y) < 5)
}

function preview(key) {
  if (key === 'bolsa') return '+' + content.dares.purse * (game.loop + 1) + ' ' + t.coin
  if (key === 'corazon') return t.heal + ' · +' + Math.min(hearty(game), Math.max(0, most(game) - game.player.hp))
  const form = content.forms[key]
  const next = form ? { ...game, form: key } : { ...game, powers: { ...game.powers, [key]: (game.powers[key] || 0) + 1 } }
  const lines = [form ? t.forms[key] : effect(key, next)]
  if (!form) lines.unshift(t.increase + ' · ' + next.powers[key])
  if (form && game.form) lines.push(t.changing + ' ' + t[game.form])
  if (form) for (const name of owned(game)) {
    const loss = note(name, key)
    if (loss) lines.push(t[name] + ' · ' + loss)
  }
  for (const link of combinations(next)) if (!combinations(game).includes(link)) lines.push('✦ ' + t.benefits[link])
  return lines.join('\n')
}
function previews() {
  const options = nearby()
  if (!options.length) return ''
  return '<ul class="notes">' + options.map(o => {
    const cost = o.pay === 'reto' ? t[o.twist] + ' · ' + t.twists[o.twist] : o.price + ' ' + (o.pay === 'coins' ? t.coin : '♥')
    const name = o.power === 'bolsa' ? t.coin : t[o.power]
    return '<li>' + badge(o.power) + '<span><strong>' + name + '</strong><small>' + cost + '\n' + preview(o.power) + '</small></span></li>'
  }).join('') + '</ul>'
}
function encounter() {
  stop()
  storeGame(game)
  drawGame(ctx, game)
  const s = game.sanctum
  const { power, coins, lives } = gift(game, content)
  const allowed = game.coins >= coins && game.player.hp > lives && !(power === 'corazon' && game.player.hp >= most(game))
  const decline = () => {
    Object.assign(s, { pending: false, declined: true })
    storeGame(game)
    resume()
  }
  const accept = () => {
    if (!takeGift(game)) return decline()
    data.feats.room = true
    persist()
    event('poder')
    storeGame(game)
    resume()
  }
  const actions = [[t.leaveGift, decline]]
  if (allowed) actions.unshift([t.take, accept])
  const name = power === 'bolsa' ? t.coin : t[power]
  dialog(t.rooms[s.kind], row(name, lives ? '−1 ♥' : '−' + coins + ' ' + t.coin) +
    para(preview(power)) + (allowed ? '' : para(t.noFunds)), actions, decline)
}
function refreshShop() {
  if (!running || !canReroll(game)) return
  if (!reroll(game)) return sound('caro')
  event('poder')
  storeGame(game)
  fieldGuide()
}
$('reroll').onclick = refreshShop
$('compare').onclick = pause
const field = $('field'), message = field.querySelector('span')
function fieldGuide() {
  // After the guardian: first the thread, then the launcher.
  if (game.offers && game.boss?.down !== undefined) {
    const words = tales[lang()]
    const line = game.relic?.taken ? words.launch : words.take
    if (field.hidden) field.hidden = false
    if (message.textContent !== line) message.textContent = line
    $('compare').hidden = $('reroll').hidden = true
    return
  }
  if (!game.offers || game.boss) { if (!field.hidden) field.hidden = true; return }
  const p = game.player
  const height = Math.min(100, Math.floor(100 * p.y / Math.max(1, game.height - 2)))
  if ($('ascent').value !== height) $('ascent').value = height
  const room = roomAt(game)
  const f = game.festival
  const options = nearby()
  const door = !room && p.grounded && [...game.rooms, game.sanctum].find(r => r && r.y === p.y &&
    (r.opened || r.kind !== 'secret') && Math.abs(p.x - (r.side < 0 ? 0 : game.width)) < 4)
  let line = ''
  if (options.length) {
    const near = options.find(o => Math.abs(o.x - p.x) < 1.4)
    line = near ? [near.twist && t[near.twist], near.power === 'bolsa' ? t.coin : t[near.power]].filter(Boolean).join(' → ') : t.stand
  } else if (room && !room.used && !room.declined && room === game.sanctum) line = t.rooms[room.kind] + ' · ' + t.walk
  else if (door) line = (door.side < 0 ? '← ' : '→ ') + (t.rooms[door.kind] || t.enter)
  else if (f?.left > 0 && !room) line = t.festivals[f.kind] + ' · ' + Math.ceil(f.left) + ' s'
  else {
    // The event of the land: its warning, then how long it lasts.
    const o = omen(game)
    if (o?.phase) line = tales[lang()].omens[o.kind][o.phase === 'on' ? 1 : 0] + ' · ' + Math.ceil(o.left) + ' s'
  }
  if (field.hidden !== !line) field.hidden = !line
  if (!line) return
  if (message.textContent !== line) message.textContent = line
  if ($('compare').hidden !== !options.length) $('compare').hidden = !options.length
  const refreshable = canReroll(game)
  if ($('reroll').hidden !== !refreshable) $('reroll').hidden = !refreshable
  if (options.length) {
    const price = rerollCost(game)
    const label = t.reroll + ' · ' + price
    if ($('reroll').textContent !== label) $('reroll').textContent = label
    if ($('reroll').disabled !== (game.coins < price)) $('reroll').disabled = game.coins < price
    if ($('compare').textContent !== t.more) $('compare').textContent = t.more
  }
}

const pressed = new Map()
const input = { assist: true }
const tapped = new Set()
const aimKeys = { west: [-1, 0], east: [1, 0], north: [0, 1], south: [0, -1] }
const sticks = { move: 0, up: false, firing: false, aimX: 0, aimY: 0 }
// The sticks on the screen, to let them all go at once.
const releases = []
const loom = $('loom')
function choose() {
  stop()
  storeGame(game)
  drawGame(ctx, game)
  loom.replaceChildren()
  const options = pair(game)
  for (const [i, key] of options.entries()) {
    const button = document.createElement('button')
    button.className = 'thread'
    button.style.setProperty('--silk', threads[key])
    const [name, good, bad] = t.threads[key]
    const after = { ...game, weave: { ...game.weave, sewn: [...game.weave.sewn, key] } }
    const link = combinations(after).find(k => !combinations(game).includes(k))
    button.innerHTML = '<span class="tapestry" aria-hidden="true">' + emblem(key) + '<b aria-hidden="true">' + (i + 1) +
      '</b></span><strong>' + name + '</strong><small>' + good + '</small><small>' + bad + '</small>' +
      (link ? '<small class="link">✦ ' + t.benefits[link] + '</small>' : '')
    button.onclick = () => {
      if (!sew(game, key)) return
      loom.close()
      checkLinks()
      strip()
      storeGame(game)
      resume()
      sound('premio')
    }
    loom.append(button)
  }
  const title = document.createElement('h2')
  title.textContent = t.loom
  loom.append(title)
  loom.showModal()
  loom.firstChild.focus()
}
loom.oncancel = (e) => {
  e.preventDefault()
  loom.close()
  home()
}
loom.onkeydown = (e) => {
  if (e.repeat) return e.preventDefault()
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') loom.firstChild.focus()
  if (e.code === 'ArrowRight' || e.code === 'KeyD') loom.children[1].focus()
  if (e.code === 'Digit1') loom.firstChild.click()
  if (e.code === 'Digit2') loom.children[1].click()
}

let last, elapsed
function stop() {
  running = false
  cancelAnimationFrame(frameId)
  song(null)
  pressed.clear()
  tapped.clear()
  input.jump = input.dash = input.fire = false
  for (const { release, held } of releases) if (held()) release()
  Object.assign(sticks, { move: 0, up: false, firing: false, aimX: 0, aimY: 0 })
  document.querySelectorAll('.stick i').forEach((knob) => (knob.style.translate = ''))
  document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'))
}
function resume() {
  if (game.sanctum?.pending) return encounter()
  if (pair(game)) return choose()
  enableSound(data.sound)
  playMusic()
  running = true
  showCard()
  last = performance.now()
  elapsed = 0
  frameId = requestAnimationFrame(frame)
}
function frame(now) {
  elapsed += Math.min((now - last) / 1000, 0.1)
  last = now
  input.left = input.right = false
  input.aimX = input.aimY = 0
  let firing = false, up = false, down = false
  for (const action of [...tapped, ...pressed.values()]) {
    if (action === 'fire') firing = true
    if (action === 'up') up = true
    if (action === 'down') down = true
    if (action === 'left' || action === 'right') {
      input.left = action === 'left'
      input.right = action === 'right'
    }
    const aim = aimKeys[action]
    if (aim) {
      input.aimX = aim[0] || input.aimX
      input.aimY = aim[1] || input.aimY
    }
  }
  // Keyboard: up or down while firing aims there, and with a side held, along the diagonal.
  if (firing && (up || down) && !input.aimX && !input.aimY) {
    input.aimY = up ? 1 : -1
    input.aimX = input.right ? 1 : input.left ? -1 : 0
  }
  // The sticks of the screen and of a controller.
  if (sticks.move < -0.35) [input.left, input.right] = [true, false]
  if (sticks.move > 0.35) [input.left, input.right] = [false, true]
  if (sticks.firing) {
    firing = true
    if (sticks.aimX || sticks.aimY) [input.aimX, input.aimY] = [sticks.aimX, sticks.aimY]
  }
  if (gamepad(input)) firing = true
  // Start paused the game in the middle of this frame.
  if (!running) return
  firing ||= !!(input.aimX || input.aimY)
  // Nothing moves under the story: the first control the player touches puts it away.
  if (!$('chapter').hidden) {
    if (firing || input.left || input.right || input.jump || input.dash || sticks.up || pressed.size) hideCard()
    else {
      elapsed = 0
      drawGame(ctx, game)
      frameId = requestAnimationFrame(frame)
      return
    }
  }
  input.fire ||= firing
  while (elapsed >= dt && game.status === 'playing') {
    tapped.clear()
    if (sticks.up) {
      // A held jump takes off again on landing. The air jump needs a new press: let go for one
      // step, once the climb is over.
      const p = game.player
      const spare = !p.grounded && p.vy < 0 && (p.air || 0) < airJumps(game, content.heroes[game.hero])
      input.jump ||= !(spare && p.jumpHeld)
    }
    step(game, input, event)
    input.jump = input.dash = false
    input.fire = firing
    elapsed -= dt
  }
  drawGame(ctx, game)
  if (game.status !== 'playing') return finish()
  if (game.sanctum?.pending) return encounter()
  if (game.player.grounded && pair(game)) return choose()
  if (checkpoint) {
    checkpoint = false
    storeGame(game)
  }
  fieldGuide()
  frameId = requestAnimationFrame(frame)
}
function background() {
  if (running) pause()
}
window.addEventListener('blur', background)
window.addEventListener('pagehide', background)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) background()
})

const keyboard = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  // Only the space bar jumps: up and down aim the shot.
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'jump',
  KeyX: 'fire',
  KeyF: 'fire',
  KeyI: 'north',
  KeyJ: 'west',
  KeyK: 'south',
  KeyL: 'east',
}
function press(id, key) {
  pressed.set(id, key)
  if (aimKeys[key]) tapped.add(key)
  if (key === 'jump' || key === 'fire' || key === 'dash') input[key] = true
}
window.addEventListener('keydown', (e) => {
  if (modal.open || loom.open || e.altKey || e.ctrlKey || e.metaKey) return
  if (running && e.code === 'KeyR' && !e.repeat) return refreshShop()
  if (running && keyboard[e.code]) {
    e.preventDefault()
    if (!e.repeat) press(e.code, keyboard[e.code])
  } else if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) {
    e.preventDefault()
    if (running) pause()
    else if (!$('editor').hidden) home()
  } else if (!$('menu').hidden) {
    if (e.code === 'ArrowLeft') select(-1)
    if (e.code === 'ArrowRight') select(1)
    if (e.code === 'Enter' && e.target === document.body && !e.repeat) $('start').click()
  }
})
window.addEventListener('keyup', (e) => pressed.delete(e.code))
const pads = [...document.querySelectorAll('[data-key]:not([hidden])')]
function lightPads() {
  const down = new Set(pressed.values())
  for (const pad of pads) pad.classList.toggle('pressed', down.has(pad.dataset.key))
}
for (const el of pads) {
  el.onpointerdown = (e) => {
    if (!running) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    press(e.pointerId, el.dataset.key)
    lightPads()
  }
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = (e) => {
    pressed.delete(e.pointerId)
    lightPads()
  }
  el.oncontextmenu = (e) => e.preventDefault()
}
// Two sticks on the screen: the left one runs, the right one fires where it is pushed, at any
// angle. A touch on the right stick that does not move fires straight ahead.
function stick(el, moved, released) {
  const knob = el.querySelector('i')
  let finger = null
  const release = () => {
    finger = null
    knob.style.translate = ''
    el.classList.remove('pressed')
    released()
  }
  releases.push({ el, release, held: () => finger !== null })
  const place = (e) => {
    const box = el.getBoundingClientRect()
    const r = Math.min(box.width, box.height) / 2
    let dx = (e.clientX - (box.left + box.width / 2)) / r, dy = (box.top + box.height / 2 - e.clientY) / r
    const far = Math.hypot(dx, dy)
    if (far > 1) [dx, dy] = [dx / far, dy / far]
    knob.style.translate = (dx * r * 0.55).toFixed(1) + 'px ' + (-dy * r * 0.55).toFixed(1) + 'px'
    moved(dx, dy)
  }
  el.onpointerdown = (e) => {
    if (!running) return
    e.preventDefault()
    // A new touch always takes the stick over: a finger whose lifting the browser never reported
    // must not keep it.
    finger = e.pointerId
    el.setPointerCapture(e.pointerId)
    el.classList.add('pressed')
    place(e)
  }
  el.onpointermove = (e) => {
    if (e.pointerId === finger && running) place(e)
  }
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = (e) => {
    if (e.pointerId === finger) release()
  }
  el.oncontextmenu = (e) => e.preventDefault()
}
// Mobile browsers sometimes lose the lifting of a finger (a system gesture, a second finger, a
// zoom). After every touch that ends, a stick with no finger left on its half of the screen lets go,
// and so do the buttons.
function settle(e) {
  const left = [...e.touches].filter((touch) => touch.clientX < innerWidth / 2).length
  const right = e.touches.length - left
  for (const { el, release, held } of releases) {
    const side = el.getBoundingClientRect().left < innerWidth / 2 ? left : right
    if (held() && !side) release()
  }
  if (!e.touches.length) {
    for (const [id] of pressed) if (typeof id === 'number') pressed.delete(id)
    lightPads()
  }
}
document.addEventListener('touchend', settle)
document.addEventListener('touchcancel', settle)
// No zoom while playing: neither pinching with two fingers nor the gestures of Safari.
document.addEventListener(
  'touchmove',
  (e) => {
    if (running && (e.touches.length > 1 || e.scale !== undefined && e.scale !== 1)) e.preventDefault()
  },
  { passive: false },
)
for (const name of ['gesturestart', 'gesturechange', 'dblclick'])
  document.addEventListener(name, (e) => running && e.preventDefault(), { passive: false })
// The left stick held up is a held jump: the llama jumps again as soon as it lands, and spends a
// jump in the air once it starts to fall.
stick(
  $('moveStick'),
  (dx, dy) => {
    sticks.move = dx
    if (dy > 0.55) sticks.up = true
    else if (dy < 0.35) sticks.up = false
  },
  () => Object.assign(sticks, { move: 0, up: false }),
)
// The right stick has a dead zone: inside it the aim does not change, so a thumb that rests or
// slides a little keeps firing where it pointed. A touch that never leaves it fires once ahead.
// Near one of the eight directions the aim settles on it.
let aimed = false
const snap = (a) => {
  const near = Math.round(a / (Math.PI / 4)) * (Math.PI / 4)
  return Math.abs(a - near) < 0.17 ? near : a
}
stick(
  $('aimStick'),
  (dx, dy) => {
    if (Math.hypot(dx, dy) < 0.4) return
    const a = snap(Math.atan2(dy, dx))
    aimed = true
    sticks.firing = true
    ;[sticks.aimX, sticks.aimY] = [Math.cos(a), Math.sin(a)]
  },
  () => {
    if (!aimed) tapped.add('fire')
    aimed = false
    Object.assign(sticks, { firing: false, aimX: 0, aimY: 0 })
  },
)

// A controller: the left stick or the cross runs, the right stick fires where it points, A jumps,
// the right trigger or X fires straight ahead, B or the right bumper dashes and Start pauses.
let padWas = []
function gamepad(input) {
  const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected)
  if (!pad) return false
  const held = (i) => !!pad.buttons[i]?.pressed || (pad.buttons[i]?.value || 0) > 0.5
  const fresh = (i) => held(i) && !padWas[i]
  const x = pad.axes[0] || 0
  if (x < -0.35 || held(14)) [input.left, input.right] = [true, false]
  if (x > 0.35 || held(15)) [input.left, input.right] = [false, true]
  if (fresh(0)) input.jump = true
  if (fresh(1) || fresh(5)) input.dash = true
  if (fresh(9)) {
    padWas = pad.buttons.map((b) => b.pressed)
    pause()
    return false
  }
  const ax = pad.axes[2] || 0, ay = -(pad.axes[3] || 0)
  const far = Math.hypot(ax, ay)
  let firing = held(7) || held(2)
  if (far > 0.5) {
    ;[input.aimX, input.aimY] = [ax / far, ay / far]
    firing = true
  }
  padWas = pad.buttons.map((b, i) => held(i))
  return firing
}

titleValley($('titleValley'))
for (let i = 0; i < 26; i++) {
  const light = document.createElement('i')
  light.style.cssText =
    'left:' +
    Math.random() * 100 +
    '%;bottom:' +
    Math.random() * 32 +
    '%;animation-delay:-' +
    Math.random() * 8 +
    's'
  $('lights').append(light)
}
updateMenu()
if (saveNotice) $('notice').textContent = t[saveNotice]
$('edit').disabled = true
loadImages()
  .then(() => {
    editor = createEditor(ctx, read('map'), (rows) => write('map', rows), dialog)
    $('start').disabled = $('edit').disabled = false
  })
  .catch(() => {
    $('notice').textContent = t.retry
  })
window.addEventListener('beforeinstallprompt', (e) => {
  install = e
})
window.addEventListener('appinstalled', () => {
  install = null
})
// A new version installs itself in the background and takes over at once. The page reloads to use
// it when that interrupts nothing: from the menu, or while the page is hidden, with the game saved
// by the pause that hiding it causes. A game in play and the editor wait until then.
let outdated = false
function refresh() {
  if (!outdated || game?.custom || !$('editor').hidden) return
  if (document.hidden) {
    if (game?.status === 'playing' && !storeGame(game)) return
    location.reload()
  } else if (!game && !modal.open) location.reload()
}
if ('serviceWorker' in navigator) {
  let controlled = !!navigator.serviceWorker.controller
  navigator.serviceWorker
    .register('./sw.js', { type: 'module' })
    .then((registration) => {
      // The browser looks for a new version on each visit. An installed app may stay open for days,
      // so it also looks when it comes back to the screen and every half hour.
      const look = () => registration.update().catch(() => {})
      document.addEventListener('visibilitychange', () => document.hidden || look())
      setInterval(look, 30 * 60 * 1000)
    })
    .catch(console.warn)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The first install takes control of a page that is already up to date. Later changes are new.
    if (!controlled) return void (controlled = true)
    outdated = true
    refresh()
  })
  document.addEventListener('visibilitychange', () => document.hidden && refresh())
}
