import { newGame, restore, modes, dt, step } from './game.js'
import { drawGame, loadImages } from './render.js'
import { translate, label, fill, t } from './text.js'
import { enableSound, song, sound } from './audio.js'
import { createEditor } from './editor.js'
import { content } from './content.js'
import { newRun, seedText } from './run.js'

const $ = (id) => document.getElementById(id)
const ctx = $('canvas').getContext('2d')
const modal = document.querySelector('dialog')
const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
const row = (name, value) => '<div class="row"><span>' + name + '</span><strong>' + value + '</strong></div>'
const para = (text) => '<p>' + text + '</p>'
const count = (n, forms) => n + ' ' + forms[n === 1 ? 0 : 1]
const touch = matchMedia('(pointer:coarse), (max-width:760px)')
const modeKeys = Object.keys(modes)
const statsKeys = ['win', 'coin', 'kill', 'death']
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
  let html = para(fill(t.objective, { n: back ? game.goal : content.levels.run.goal }))
  if (!back || game.levelId === 'run') html += para(t.offers)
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
  const info =
    row(t.difficulty, t[saved.mode]) + stageRow(saved) + row(t.coin, saved.coins + ' / ' + saved.goal)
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
  if (game.boss) hint(t.boss)
  else if (!game.elapsed)
    hint(
      (game.powers ? t.choose : t.coin + '  0 / ' + game.goal) +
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
const ranked = (name, text) =>
  fill(text, { name: t[name], n: game.powers[name], max: content.powers[name].max })
// Only the Fang changes its numbers with the rank.
const effect = (name) =>
  fill(t.effects[name], { n: content.powers?.[name]?.kills?.[game.powers?.[name] - 1] })
// The five environments last two stretches each.
const stages = () => t.places.length * 2
const place = (g) => t.places[Math.floor(g.tramo / 2)]
const stageRow = (g) =>
  g.tramo === undefined ? '' : row(t.stage, g.tramo + 1 + ' / ' + stages() + ', ' + place(g))
let shields = 0
function hud() {
  const hp = game.player.hp
  shields = (content.powers?.escudo && game.player.shield) || 0
  // Ready shields sit after the hearts, and the bar never holds more than five icons.
  $('health').innerHTML =
    (hp + shields <= 5 ? icon('heart').repeat(hp) : icon('heart') + '×' + hp) +
    (shields ? badge('escudo').repeat(shields) : '')
  $('health').setAttribute(
    'aria-label',
    count(hp, t.lives) + (shields ? ', ' + count(shields, t.shields) : ''),
  )
  $('score').innerHTML = '<i></i>' + game.coins + ' / ' + game.goal
  $('score').setAttribute('aria-label', t.coin + ': ' + game.coins + ' / ' + game.goal)
}
// Stretch and powers of a run. The arena keeps the powers and has no stretch.
function strip() {
  const run = game.levelId === 'run' && (game.tramo !== undefined || !!game.powers)
  $('run').hidden = !run
  if (!run) return
  $('tramo').hidden = !!game.boss || game.tramo === undefined
  if (!$('tramo').hidden)
    $('tramo').innerHTML =
      t.stage + ' ' + (game.tramo + 1) + ' / ' + stages() + ' <span>' + place(game) + '</span>'
  const powers = owned(game).map((name) => {
    const text = ranked(name, t.ranked)
    const digit = '<b aria-hidden="true">' + game.powers[name] + '</b>'
    return '<li title="' + text + '">' + badge(name, text) + digit + '</li>'
  })
  $('powers').innerHTML = powers.join('') || '<li>' + t.noPowers + '</li>'
}
function event(name) {
  sound(name)
  if (!game.custom && statsKeys.includes(name) && !(name === 'win' && game.mode === 'practice')) {
    data.stats[name] = (data.stats[name] || 0) + 1
    persist()
  }
  const ready = shields
  if (['coin', 'hit', 'corazon', 'escudo', 'poder', 'tramo', 'boss'].includes(name)) hud()
  if (name === 'poder' || name === 'tramo' || name === 'boss') strip()
  if (name === 'boss') playMusic()
  // The boss turns shots away from the front, the snail while it hides.
  if (name === 'boss' || (name === 'blocked' && game.boss)) hint(t.boss)
  else if (name === 'blocked') hint(t.shell)
  if (name === 'escudo') hint(t.absorbed)
  if (name === 'tramo') {
    const text = fill(t.reached, { n: game.tramo + 1, max: stages(), place: place(game) })
    hint(shields > ready ? text + '\n' + t.recharged : text)
  }
  if (name === 'poder' && game.picked) {
    const power = game.picked.power
    hint((game.powers?.[power] > 1 ? ranked(power, t.ranked) : t[power]) + '\n' + effect(power))
  }
}
// A run restarts on a new tower unless its seed is given.
function restart(seed) {
  if (game.custom) return start(newGame('practice', editor.map()))
  storeGame(null)
  start(game.levelId === 'run' ? newRun(game.mode, seed) : newGame(game.mode, game.levelId, game.hero))
}
function summary() {
  const powers = owned(game)
    .map((name) => row(badge(name) + t[name], ranked(name, t.rank)))
    .join('')
  return (
    stageRow(game) +
    row(t.coin, game.coins + ' / ' + game.goal) +
    row(t.kill, game.kills) +
    row(t.time, Math.floor(game.elapsed / 60) + ':' + String(Math.floor(game.elapsed % 60)).padStart(2, '0')) +
    (game.seed === undefined ? '' : row(t.seed, seedText(game.seed))) +
    (powers || (game.powers ? row(t.powers, t.none) : ''))
  )
}
function finish() {
  stop()
  if (!game.custom) storeGame(null)
  const won = game.status === 'won'
  let html = summary()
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
