import { pair, sew, motifs, threads } from './threads.js'
import { newGame, restore, modes, dt, step, arms, twist, most, sheet, worse } from './game.js'
import { drawGame, loadImages } from './render.js'
import { translate, label, fill, t } from './text.js'
import { enableSound, song, sound } from './audio.js'
import { createEditor } from './editor.js'
import { content } from './content.js'
import { newRun, nextRun, seedText } from './run.js'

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
const persist = () => write('profile', data)
let saved = read('game')
if (
  !saved?.player ||
  !modeKeys.includes(saved.mode) ||
  saved.status !== 'playing' ||
  ![
    saved.player.hp,
    saved.player.x,
    saved.player.y,
    saved.coins,
    saved.goal,
    saved.kills,
    saved.elapsed,
  ].every(Number.isFinite) ||
  !['shots', 'items', 'enemies', 'floors'].every((k) => Array.isArray(saved[k]))
)
  saved = null
if (saved) saved = restore(saved)
let game,
  editor,
  running = false,
  install,
  onClose,
  frameId
const locked = () => data.mode === 'hard' && !data.stats.win

function dialog(title, html, actions, close = () => {}) {
  $('heading').textContent = title
  $('info').innerHTML = html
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
  $('lives').innerHTML = locked() ? icon('lock') : icon('heart') + '×' + modes[data.mode]
  $('start').querySelector('span').textContent = saved ? t.resume : t.play
  $('start')
    .querySelector('use')
    .setAttribute('href', locked() && !saved ? '#lock' : '#play')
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
$('stats').onclick = () =>
  dialog(t.stats, statsKeys.map((key) => row(t[key], data.stats[key] || 0)).join(''), [[t.menu]])

function controls(back) {
  let html = row(t.move, '← → / A D') + row(t.jump, t.keys) + row(t.attack, 'X / F') +
    row(t.aim, 'I J K L') + row(t.pause, 'Esc / P')
  if (touch.matches) html = row(t.move, '← →') + row(t.jump, icon('up')) + row(t.attack, '<img width="34" src="assets/ataquellama.png" alt="">') + html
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
  write('game', snapshot)
}
function fresh() {
  if (locked()) return dialog(t.locked, para(t.unlock), [[t.menu]])
  storeGame(null)
  start(newRun(data.mode))
}
$('start').onclick = () => {
  if (!saved) return fresh()
  const info = row(t.difficulty, t[saved.mode]) + towerRow(saved) + stageRow(saved) + row(t.coin, wallet(saved))
  dialog(t.saved, info, [
    [t.resume, () => start(saved)],
    [
      t.newGame + ': ' + t[data.mode],
      () => {
        if (locked()) return fresh()
        dialog(t.newGame, para(t.confirm), [[t.newGame, fresh], [t.cancel]])
      },
    ],
  ])
}
function start(state) {
  game = state
  view('game')
  reach(game)
  hud()
  strip()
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
  fuerza: () => arms(game).damage,
  gotaza: (rank, def) => percent(def.size * rank),
  mazo: (rank, def, stat) => (stat === 'rate' ? percent(def.wait ** rank - 1) : arms(game).damage),
  corazon: () => content.shop.heart.lives - (game.weave?.sewn.includes('ember') ? content.costs.ember : 0),
  cristal: () => arms(game).damage,
  pezunas: (rank, def) => percent(def.speed ** rank - 1),
  // The damage of a drop in a rage, whatever the lives left now.
  furia: () => arms({ ...game, player: { ...game.player, hp: 0 } }).damage,
}
// The number in what a power takes: speed lost, coins lost per hit, shots before the heat.
const drawbacks = {
  coraza: (rank, def) => percent(1 - def.slow ** rank),
  usura: (rank, def) => def.toll,
  fuelle: (rank, def) => def.heat,
}
function effect(name) {
  const rank = game.powers?.[name]
  const def = content.powers[name] || {}
  const line = t.effects[name]
  const tell = (text, stat) => {
    const n = def.kills?.[rank - 1] ?? amounts[name]?.(rank, def, stat) ?? rank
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
const towerRow = (g) => (g.offers ? row(t.tower, g.loop + 1) : '')
const stageRow = (g) => (g.offers ? row(t.stage, g.tramo + 1 + ' / ' + stages(g) + ', ' + place(g)) : '')
// Coins are the money of a run. In the classic tower they open the chest, so they show their goal.
const wallet = (g) => (g.offers ? String(g.coins) : g.coins + ' / ' + g.goal)
// The best tower of a run counts like the victories: not in practice.
function reach(g) {
  if (!g.offers || g.mode === 'practice' || g.loop + 1 <= data.stats.best) return
  data.stats.best = g.loop + 1
  persist()
}
function hud() {
  const hp = game.player.hp
  const shields = (content.powers?.escudo && game.player.shield) || 0
  // Ready shields sit after the hearts. Beyond five icons in all, both turn into counts.
  const few = hp + shields <= 5
  $('health').innerHTML =
    (few ? icon('heart').repeat(hp) : icon('heart') + '×' + hp) +
    (few || shields < 2 ? badge('escudo').repeat(shields) : badge('escudo') + '×' + shields)
  // At the ceiling of a run the hearts say so: the hearts of the tower stay where they are.
  const full = hp >= most(game)
  $('health').setAttribute('data-full', full)
  $('health').setAttribute(
    'aria-label',
    count(hp, t.lives) + (full ? ', ' + t.full : '') + (shields ? ', ' + count(shields, t.shields) : ''),
  )
  $('score').innerHTML = '<i></i>' + wallet(game)
  $('score').setAttribute('aria-label', t.coin + ': ' + wallet(game))
}
// Tower, stretch and powers of a run. In the arena the guardian takes the place of the stretch.
function strip() {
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
function event(name) {
  if (name === 'puerta') sound('poder')
  else sound(name)
  if (!game.custom && counters.includes(name) && !(name === 'win' && game.mode === 'practice')) {
    data.stats[name] = (data.stats[name] || 0) + 1
    persist()
  }
  if (['coin', 'hit', 'corazon', 'escudo', 'poder', 'puerta', 'tramo', 'boss', 'win'].includes(name)) hud()
  if (name === 'poder' || name === 'tramo' || name === 'boss' || name === 'reto') strip()
  if (name === 'boss') playMusic()
}
// A run restarts from its first tower, on a new seed unless its own is given.
function restart(seed) {
  if (game.custom) return start(newGame('practice', editor.map()))
  storeGame(null)
  start(game.levelId === 'run' ? newRun(game.mode, seed) : newGame(game.mode, game.levelId, game.hero))
}
// The only descriptions in the game are in pause, for what is actually equipped.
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
    '<details class="sheet" open><summary>' + t.sheet.title + '</summary><table><thead><tr><td></td><th scope="col">' + t.sheet.base +
    '</th><th scope="col">' + t.sheet.now + '</th></tr></thead><tbody>' + lines.join('') + '</tbody></table></details>'
  )
}
function summary(over) {
  return (
    (over ? '' : inventory() + stats()) +
    towerRow(game) +
    stageRow(game) +
    (over && game.offers ? '' : row(t.coin, wallet(game))) +
    (game.offers ? row(t.earned, game.earned) : '') +
    row(t.kill, game.kills) +
    row(t.time, Math.floor(game.elapsed / 60) + ':' + String(Math.floor(game.elapsed % 60)).padStart(2, '0')) +
    (game.seed === undefined ? '' : row(t.seed, seedText(game.seed)))
  )
}
// Between two towers of a run: what the guardian left and what the next tower asks for. That tower
// is already the saved game, so closing the dialog or the page loses nothing.
function onward(next) {
  const html = row(t.coin, '+' + game.purse)
  const actions = [
    [t.nextTower, () => start(next)],
    [t.endRun, ending],
  ]
  dialog(fill(t.cleared, { n: game.loop + 1 }), html, actions, home)
}
// A run that could go on ends here by choice: the saved tower is given up for the summary.
function ending() {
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
  if (next) {
    reach(next)
    return onward(next)
  }
  let html = summary(true)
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
  dialog(t.pause, row(t.difficulty, game.custom ? t.custom : t[game.mode]) + summary(), actions, resume)
}
$('pauseGame').onclick = pause

const pressed = new Map()
const input = { assist: true }
const tapped = new Set()
const aimKeys = { west: [-1, 0], east: [1, 0], north: [0, 1], south: [0, -1] }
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
    button.innerHTML = emblem(key) + '<b aria-hidden="true">' + (i + 1) + '</b>'
    button.onclick = () => {
      if (!sew(game, key)) return
      loom.close()
      strip()
      storeGame(game)
      resume()
      sound('premio')
    }
    loom.append(button)
  }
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
  if (e.code === 'ArrowRight' || e.code === 'KeyD') loom.lastChild.focus()
  if (e.code === 'Digit1') loom.firstChild.click()
  if (e.code === 'Digit2') loom.lastChild.click()
}

let last, elapsed
function stop() {
  running = false
  cancelAnimationFrame(frameId)
  song(null)
  pressed.clear()
  tapped.clear()
  input.jump = input.dash = input.fire = false
  document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'))
}
function resume() {
  if (pair(game)) return choose()
  enableSound(data.sound)
  playMusic()
  running = true
  last = performance.now()
  elapsed = 0
  frameId = requestAnimationFrame(frame)
}
function frame(now) {
  elapsed += Math.min((now - last) / 1000, 0.1)
  last = now
  input.left = input.right = false
  input.aimX = input.aimY = 0
  let firing = false
  for (const action of [...tapped, ...pressed.values()]) {
    if (action === 'fire' || action === 'fireJump') firing = true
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
  firing ||= !!(input.aimX || input.aimY)
  input.fire ||= firing
  while (elapsed >= dt && game.status === 'playing') {
    tapped.clear()
    step(game, input, event)
    input.jump = input.dash = false
    input.fire = firing
    elapsed -= dt
  }
  drawGame(ctx, game)
  if (game.status !== 'playing') return finish()
  if (game.player.grounded && pair(game)) return choose()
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
  ArrowUp: 'jump',
  KeyW: 'jump',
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
  if (down.has('north') || down.has('south')) down.add('fire')
  for (const pad of pads) {
    const key = pad.dataset.key
    pad.classList.toggle('pressed', down.has(key) || (down.has('fireJump') && ['fire', 'jump'].includes(key)))
  }
}
for (const el of pads) {
  el.onpointerdown = (e) => {
    if (!running) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    press(e.pointerId, el.dataset.key)
    lightPads()
  }
  el.onpointermove = (e) => {
    if (!running || !pressed.has(e.pointerId)) return
    const old = pressed.get(e.pointerId)
    const key = el.dataset.key
    // Capturing the finger keeps the pad engaged even in the gap between buttons.
    if (key === 'left' || key === 'right') {
      const middle = (pads[0].getBoundingClientRect().right + pads[1].getBoundingClientRect().left) / 2
      pressed.set(e.pointerId, e.clientX < middle ? 'left' : 'right')
    } else {
      const jump = pads.find((pad) => pad.dataset.key === 'jump').getBoundingClientRect()
      const fire = pads.find((pad) => pad.dataset.key === 'fire').getBoundingClientRect()
      const onJump = e.clientX > (jump.left + fire.right) / 2
      if (!onJump && e.clientY < fire.top - 6) {
        pressed.set(e.pointerId, 'north')
        lightPads()
        return
      }
      if (!onJump && e.clientY > fire.bottom + 5) {
        pressed.set(e.pointerId, 'south')
        lightPads()
        return
      }
      if (key === 'fire' && onJump && old !== 'fireJump') input.jump = true
      pressed.set(e.pointerId, onJump ? (key === 'fire' ? 'fireJump' : 'jump') : 'fire')
    }
    lightPads()
  }
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = (e) => {
    pressed.delete(e.pointerId)
    lightPads()
  }
  el.oncontextmenu = (e) => e.preventDefault()
}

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
    if (game?.status === 'playing') storeGame(game)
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
