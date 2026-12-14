import { newGame, restore, modes, dt, step, harm } from './game.js'
import { drawGame, loadImages } from './render.js'
import { translate, label, fill, t } from './text.js'
import { enableSound, song, sound } from './audio.js'
import { createEditor } from './editor.js'
import { content } from './content.js'
import { newRun, nextRun, seedText } from './run.js'

const $ = (id) => document.getElementById(id)
const ctx = $('canvas').getContext('2d')
const modal = document.querySelector('dialog')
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
  hintUntil = 0,
  install,
  onClose,
  frameId,
  dealt,
  burnt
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
  $('actions').firstChild.focus()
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
  // The game that the menu starts is a run. The classic tower and test levels keep their coin goal.
  const run = !back || !!game.offers
  let html = para(run ? t.quest : fill(t.objective, { n: game.goal }))
  if (run) html += para(t.offers) + para(t.pacts) + para(t.grounds)
  if (touch.matches) html += para(t.touch)
  html += para(t.moves)
  if (!touch.matches || matchMedia('(any-pointer:fine)').matches) {
    html +=
      row(t.move, '← → / A D') +
      row(t.jump, t.keys) +
      row(t.dash, t.shift) +
      row(t.attack, 'X / F') +
      row(t.pause, 'Esc / P')
  }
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
  $('hint').textContent = ''
  document.activeElement?.blur()
}
function home() {
  stop()
  game = null
  view('menu')
  updateMenu()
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
  hintUntil = 0
  dealt = game.offered
  reach(game)
  if (game.boss) hint(t.boss)
  else if (!game.elapsed)
    hint(
      (game.offers ? t.gather : t.coin + '  0 / ' + game.goal) +
        '\n' +
        (touch.matches
          ? t.touch
          : '← →  ' + t.move + '   ↑  ' + t.jump + '   ' + t.shift + '  ' + t.dash + '   X  ' + t.attack),
    )
  hud()
  strip()
  resume()
}
function playMusic() {
  song(game.boss ? 'musicaboss' : 'fondo')
}
// Long hints stay long enough to be read.
function hint(text) {
  hintUntil = game.elapsed + Math.max(3.3, text.length * 0.06)
  $('hint').classList.toggle('boss', !!game.boss)
  // A repeated hint only lasts longer. Writing it again would make screen readers say it again.
  if ($('hint').textContent !== text) $('hint').textContent = text
}
// Powers come from the run and its catalog. The classic tower and test levels have neither.
const owned = (g) => Object.keys(content.powers || {}).filter((name) => g.powers?.[name] > 0)
const badge = (name, text) =>
  '<i class="power" style="--row:' +
  content.powers[name].row +
  (text ? '" role="img" aria-label="' + text : '') +
  '"></i>'
// A top rank of two digits is out of reach in practice, so those ranks stand alone, without "of 20".
const endless = (name) => content.powers[name].max > 9
const ranked = (name, texts) =>
  fill(texts[+endless(name)], { name: t[name], n: game.powers[name], max: content.powers[name].max })
// The number in the effect of a power at a rank: enemies per reward from the catalog, drops added,
// damage of a drop, lives of a heart, or the rank itself for jumps in the air and hits stopped.
const amount = (name, n) =>
  content.powers?.[name]?.kills?.[n - 1] ??
  { abanico: 2 * n, fuerza: 1 + n, corazon: content.shop?.heart.lives }[name] ??
  n
function effect(name) {
  const n = amount(name, game.powers?.[name])
  const line = t.effects[name]
  return fill(typeof line === 'string' ? line : form(n, line), { n })
}
// A tower of a run has as many stretches as shops were planned for it, each in its own place.
// Runs saved before the places were drawn by the seed had them in pairs.
const stages = (g) => g.offers.length
const ground = (g) => g.grounds?.[g.tramo] ?? Object.keys(content.grounds)[Math.floor(g.tramo / 2)]
const place = (g) => t.places[ground(g)]
const towerRow = (g) => (g.offers ? row(t.tower, g.loop + 1) : '')
const stageRow = (g) => (g.offers ? row(t.stage, g.tramo + 1 + ' / ' + stages(g) + ', ' + place(g)) : '')
// Coins are the money of a run. In the classic tower they open the chest, so they show their goal.
const wallet = (g) => (g.offers ? String(g.coins) : g.coins + ' / ' + g.goal)
// The two offers of the shop of this stretch, from left to right as on the board.
const wares = () => (game.picks || []).filter((o) => o.tramo === game.tramo).sort((a, b) => a.x - b.x)
const cash = (o) => count(o.price, o.pay === 'lives' ? t.lives : t.coins)
// An offer in words: what it gives and what it asks for. Hearts go by the lives they give.
const sale = (o) =>
  fill(t.sale, {
    name: o.power === 'corazon' ? count(content.shop.heart.lives, t.lives) : t[o.power],
    price: cash(o),
  })
// What a stretch opens with: its place and what its floor does, the shield ready again and the shop.
// The foot of a later tower names the tower too. Until the first purchase it also says how to buy.
function arrival(recharged) {
  const lines = [fill(t.reached, { n: game.tramo + 1, max: stages(game), place: place(game) })]
  if (!game.tramo && game.loop) lines.unshift(t.tower + ' ' + (game.loop + 1))
  if (t.floors[ground(game)]) lines.push(t.floors[ground(game)])
  if (recharged) lines.push(t.recharged)
  const [a, b] = wares()
  if (b) {
    lines.push(fill(t.shop, { a: sale(a), b: sale(b) }))
    if (game.coins === game.earned && !owned(game).length) lines.push(t.howToBuy)
  }
  return lines.join('\n')
}
// The best tower of a run counts like the victories: not in practice.
function reach(g) {
  if (!g.offers || g.mode === 'practice' || g.loop + 1 <= data.stats.best) return
  data.stats.best = g.loop + 1
  persist()
}
let shields = 0
function hud() {
  const hp = game.player.hp
  shields = (content.powers?.escudo && game.player.shield) || 0
  // Ready shields sit after the hearts. Beyond five icons in all, both turn into counts.
  const few = hp + shields <= 5
  $('health').innerHTML =
    (few ? icon('heart').repeat(hp) : icon('heart') + '×' + hp) +
    (few || shields < 2 ? badge('escudo').repeat(shields) : badge('escudo') + '×' + shields)
  $('health').setAttribute(
    'aria-label',
    count(hp, t.lives) + (shields ? ', ' + count(shields, t.shields) : ''),
  )
  $('score').innerHTML = '<i></i>' + wallet(game)
  $('score').setAttribute('aria-label', t.coin + ': ' + wallet(game))
}
// Tower, stretch and powers of a run. In the arena the guardian takes the place of the stretch.
function strip() {
  $('run').hidden = !game.offers
  if (!game.offers) return
  const tower = t.tower + ' ' + (game.loop + 1)
  const stage = t.stage.toLowerCase() + ' ' + (game.tramo + 1) + ' / ' + stages(game)
  $('tramo').innerHTML = game.boss
    ? '<span>' + tower + '</span> <span class="place">' + t.guardian + '</span>'
    : '<span>' + tower + ',</span> <span>' + stage + '</span> <span class="place">' + place(game) + '</span>'
  const powers = owned(game).map((name) => {
    const text = ranked(name, t.ranked)
    const digit = '<b aria-hidden="true">' + game.powers[name] + '</b>'
    return '<li title="' + text + '">' + badge(name, text) + digit + '</li>'
  })
  $('powers').innerHTML = powers.join('') || '<li>' + t.noPowers + '</li>'
}
function event(name) {
  sound(name)
  if (!game.custom && counters.includes(name) && !(name === 'win' && game.mode === 'practice')) {
    data.stats[name] = (data.stats[name] || 0) + 1
    persist()
  }
  const ready = shields
  if (['coin', 'hit', 'corazon', 'escudo', 'poder', 'tramo', 'boss', 'win'].includes(name)) hud()
  if (name === 'poder' || name === 'tramo' || name === 'boss') strip()
  if (name === 'boss') playMusic()
  // The boss turns shots away from the front, the snail while it hides.
  if (name === 'boss' || (name === 'blocked' && game.boss)) hint(t.boss)
  else if (name === 'blocked') hint(t.shell)
  // Hot ground burns just before the hit or the shield that pays for it, in the same step.
  if (name === 'quema') {
    burnt = game.elapsed
    hint(t.burn)
  }
  if (name === 'escudo') hint(burnt === game.elapsed ? t.burn + '\n' + t.absorbed : t.absorbed)
  if (name === 'tramo') hint(arrival(shields > ready))
  if (name === 'poder' && game.picked) {
    const { power } = game.picked
    const title = content.powers[power] ? ranked(power, t.ranked) : t[power]
    hint(title + '\n' + effect(power) + '\n' + fill(t.paid, { price: cash(game.picked) }))
  }
  // An offer out of reach says what it asks for and what is missing. A pact never takes the last life.
  if (name === 'caro' && game.denied) {
    const { pay, price } = game.denied
    const missing = price - game.coins
    const lack =
      pay === 'lives'
        ? fill(t.pactShort, { lives: count(price + 1, t.lives) })
        : fill(form(missing, t.short), { n: missing })
    hint(sale(game.denied) + '\n' + lack)
  }
}
// A run restarts from its first tower, on a new seed unless its own is given.
function restart(seed) {
  if (game.custom) return start(newGame('practice', editor.map()))
  storeGame(null)
  start(game.levelId === 'run' ? newRun(game.mode, seed) : newGame(game.mode, game.levelId, game.hero))
}
// What a game has done so far. A run that is over has no use for its wallet, only for what it earned.
function summary(over) {
  const powers = owned(game)
    .map((name) => row(badge(name) + t[name], ranked(name, t.rank)))
    .join('')
  return (
    towerRow(game) +
    stageRow(game) +
    (over && game.offers ? '' : row(t.coin, wallet(game))) +
    (game.offers ? row(t.earned, game.earned) : '') +
    row(t.kill, game.kills) +
    row(t.time, Math.floor(game.elapsed / 60) + ':' + String(Math.floor(game.elapsed % 60)).padStart(2, '0')) +
    (game.seed === undefined ? '' : row(t.seed, seedText(game.seed))) +
    (powers || (game.powers ? row(t.powers, t.none) : ''))
  )
}
// Between two towers of a run: what the guardian left and what the next tower asks for. That tower
// is already the saved game, so closing the dialog or the page loses nothing.
function onward(next) {
  const { health, boss } = content.loops
  const percent = (share) => Math.round(next.loop * share * 100)
  let ahead = fill(t.tougher, { n: next.loop + 1, x: percent(health), y: percent(boss) })
  if (stages(next) > stages(game)) ahead += ' ' + t.longer
  if (harm(next) > harm(game)) ahead += ' ' + fill(t.harsher, { lives: count(harm(next), t.lives) })
  let html = para(fill(t.purse, { coins: count(game.purse, t.coins), total: next.coins })) + para(ahead)
  if (game.mode === 'practice') html += para(t.training)
  else if (data.stats.win === 1) html += para(t.unlocked)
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
  else if (won && game.mode === 'practice') html += para(t.training)
  else if (won && data.stats.win === 1) html += para(t.unlocked)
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
const input = {}
let last, elapsed
function stop() {
  running = false
  cancelAnimationFrame(frameId)
  song(null)
  pressed.clear()
  input.jump = input.dash = input.fire = false
  document.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'))
}
function resume() {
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
  let firing = false
  for (const action of pressed.values()) {
    if (action === 'fire') firing = true
    if (action === 'left' || action === 'right') input[action] = true
  }
  input.fire ||= firing
  while (elapsed >= dt && game.status === 'playing') {
    step(game, input, event)
    input.jump = input.dash = false
    input.fire = firing
    elapsed -= dt
  }
  drawGame(ctx, game)
  if (game.status !== 'playing') return finish()
  // A shop dealt when the llama is already in its stretch, as at the foot of a later tower, is told
  // now. The others are told on reaching their stretch.
  if (game.offered !== dealt) {
    dealt = game.offered
    if (game.offers[dealt - 1]?.tramo === game.tramo && wares().length) hint(arrival())
  }
  if (game.elapsed > hintUntil) {
    // Next to a closed chest the count stays up, without clearing and writing it again.
    if (game.chest && game.player.y >= game.chest.y - 5 && game.coins < game.goal)
      hint(t.need + ': ' + (game.goal - game.coins))
    else if ($('hint').textContent) $('hint').textContent = ''
  }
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
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
}
function press(id, key) {
  pressed.set(id, key)
  if (key === 'jump' || key === 'fire' || key === 'dash') input[key] = true
}
window.addEventListener('keydown', (e) => {
  if (modal.open || e.altKey || e.ctrlKey || e.metaKey) return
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
for (const el of document.querySelectorAll('[data-key]')) {
  el.onpointerdown = (e) => {
    if (!running) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    el.classList.add('pressed')
    press(e.pointerId, el.dataset.key)
  }
  el.onlostpointercapture = (e) => {
    pressed.delete(e.pointerId)
    el.classList.remove('pressed')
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
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { type: 'module' }).catch(console.warn)
}
