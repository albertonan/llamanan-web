import { newGame, restore, modes, dt, step, harm, arms, twist, most } from './game.js'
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
// A list of short notes, each after the icon of what it tells about.
const notes = (names, texts) => '<ul class="notes">' + names.map((name, i) => '<li>' + badge(name) + '<span>' + texts[i] + '</span></li>').join('') + '</ul>'
// Measures the lines of a hint before it is written.
const pen = document.createElement('canvas').getContext('2d')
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
  burnt,
  spared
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
  if (run) {
    const shapes = Object.keys(content.forms).map((name) => '<strong>' + t[name] + '.</strong> ' + t.forms[name] + ' ' + bearing(name).join(' '))
    const perils = Object.keys(content.twists).map((name) => t.twists[name])
    html += para(t.offers) + para(t.pacts) + para(t.shapes) + notes(Object.keys(content.forms), shapes)
    html += para(t.dares) + para(t.hazards) + notes(Object.keys(content.twists), perils) + para(t.grounds)
  }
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
  const info = row(t.difficulty, t[saved.mode]) + towerRow(saved) + stageRow(saved) + perilRow(saved) + row(t.coin, wallet(saved)) + shapeRow(saved)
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
  promised = game.dare?.power
  soaked = 0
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
// A form in sentences: what it keeps of the attack, the powers it ignores and those it takes
// a part of. All of it is read from the catalog.
function bearing(shape) {
  const powers = Object.keys(content.powers)
  const lines = [fill(t.keeps, { list: figures(content.forms[shape].keeps) })]
  const none = powers.filter((name) => idle(name, shape))
  if (none.length) lines.push(fill(t.ignores, { list: listed(none.map((name) => t[name])) }))
  for (const name of powers)
    if (!idle(name, shape) && kept(name, shape).length < feeds(name).length)
      lines.push(fill(t.partly, { name: t[name], list: figures(kept(name, shape)) }))
  return lines
}
const percent = (share) => Math.round(share * 100)
// The number in the effect of a power at a rank: drops added, damage of a drop with all that adds
// to it, share of size or of wait gained, lives of a heart. Enemies per reward come from the
// catalog, and jumps in the air and hits stopped are the rank itself.
const amounts = {
  abanico: (rank) => 2 * rank,
  fuerza: () => arms(game).damage,
  gotaza: (rank, def) => percent(def.size * rank),
  mazo: (rank, def, stat) => (stat === 'rate' ? percent(def.wait ** rank - 1) : arms(game).damage),
  corazon: () => content.shop.heart.lives,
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
  if (idle(name, game.form)) lines.push(note(name) + '.')
  return lines.join('\n')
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
// A form by its name, with the one it takes the place of.
const swapped = (power, old) => (old && old !== power ? fill(t.swap, { name: t[power], old: t[old] }) : t[power])
// What an offer or a prize gives, in words: hearts go by their lives, the bag by its coins and
// a form by the one it would replace.
const named = (power, g = game) =>
  power === 'corazon'
    ? count(content.shop.heart.lives, t.lives)
    : power === 'bolsa'
      ? count(content.dares.purse * (g.loop + 1), t.coins)
      : swapped(power, content.forms?.[power] && g.form)
// An offer in words: what it gives and what it asks for.
const sale = (o) => fill(t.sale, { name: named(o.power), price: cash(o) })
// The dare in progress with its twist and its prize, or else the twist of the stretch. And the form.
const perilRow = (g) =>
  g.dare
    ? row(t.dare, fill(t.stake, { twist: t[g.dare.twist], prize: named(g.dare.power, g) }))
    : twist(g)
      ? row(t.hazard, badge(twist(g)) + t[twist(g)])
      : ''
const shapeRow = (g) => (content.forms?.[g.form] ? row(t.shape, badge(g.form) + t[g.form]) : '')
// The room of a line of the hint on this board, in pixels, with its font ready to measure.
function span() {
  const style = getComputedStyle($('hint'))
  pen.font = style.fontSize + ' ' + style.fontFamily
  const sides = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
  return ($('canvas').clientWidth * parseFloat(style.maxWidth)) / 100 - sides - 1
}
// Lines that a text takes in that room, breaking at its spaces as the page does.
function tall(text, room) {
  const gap = pen.measureText(' ').width
  let rows = 0
  for (const piece of text.split('\n')) {
    let used = 0
    rows++
    for (const word of piece.split(' ')) {
      const width = pen.measureText(word).width
      if (used && used + gap + width > room) {
        rows++
        used = width
      } else used += (used && gap) + width
    }
  }
  return rows
}
// The lines of a hint in reading order, each with its weight. While the hint is too long for the
// board the heaviest line gives way. Those of weight one never do. Five lines are the most, as on
// the narrowest upright board. The board of a low screen on its side is narrower still, with
// some thirty letters to a line, and there the hint may take six.
function fit(parts) {
  const room = span()
  const most = room < 250 ? 6 : 5
  const left = parts.filter(([, text]) => text)
  const whole = () => left.map(([, text]) => text).join('\n')
  while (tall(whole(), room) > most) {
    const heavy = Math.max(...left.map(([weight]) => weight))
    if (heavy < 2) break
    left.splice(left.findIndex(([weight]) => weight === heavy), 1)
  }
  return whole()
}
// What the dare taken promised, to tell when its prize turns into coins. And the tides told so far.
let promised,
  soaked = 0
// The prize of a dare, granted in this very step: the hint of the stretch or of the guardian that
// follows carries it. A power that reached its top on the way, or the form already in use, pays in coins.
function payout() {
  if (game.prize?.at !== game.elapsed) return []
  const { power, instead } = game.prize
  const turned = power === 'bolsa' && promised && promised !== 'bolsa'
  if (turned && content.forms?.[promised]) return [fill(t.carried, { name: t[promised], coins: named(power) })]
  if (turned) return [fill(t.topped, { name: t[promised], coins: named(power) })]
  if (content.forms?.[power]) return [fill(t.prize, { prize: swapped(power, instead) }), bearing(power).slice(0, 2).join(' ')]
  return [fill(t.prize, { prize: content.powers[power] ? ranked(power, t.ranked) : named(power) }), content.powers[power] && effect(power)]
}
// What a stretch opens with: the prize of the dare left behind, its place and what its floor does,
// its twist, the shield ready again and the shop or the dare. The foot of a later tower names the
// tower too. Until the first purchase it also says how to buy, and the first dare how to take it.
function arrival(recharged) {
  const [a, b] = wares()
  const [won, gain] = payout()
  const floor = t.floors[ground(game)]
  const where =
    !game.tramo && game.loop
      ? fill(t.foot, { tower: game.loop + 1, n: game.tramo + 1, max: stages(game), place: place(game) })
      : fill(t.reached, { n: game.tramo + 1, max: stages(game), place: place(game) })
  let offer, how
  if (b && a.pay === 'reto') {
    offer = fill(t.challenge, { a: t[a.twist], x: named(a.power), b: t[b.twist], y: named(b.power) })
    // The first tower brings the first dare of a run.
    if (!game.loop) how = t.howToDare
  } else if (b) {
    offer = fill(t.shop, { a: sale(a), b: sale(b) })
    if (game.coins === game.earned && !owned(game).length) how = t.howToBuy
  }
  return fit([[2, won], [6, gain], [7, where], [5, floor], [3, t.twists[twist(game)]], [8, recharged && t.recharged], [1, offer], [4, how]])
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
  if (!game.offers) return
  const tower = t.tower + ' ' + (game.loop + 1)
  const stage = t.stage.toLowerCase() + ' ' + (game.tramo + 1) + ' / ' + stages(game)
  // The twist of the stretch follows its place. Its name comes first, so that its icon is what
  // gives way on a narrow board.
  const peril = twist(game)
  const mark = peril
    ? ' <span class="twist" title="' + t.twists[peril] + '"><span>' + t[peril] + '</span>' + badge(peril) + '</span>'
    : ''
  $('tramo').innerHTML = game.boss
    ? '<span>' + tower + '</span> <span class="place">' + t.guardian + '</span>'
    : '<span>' + tower + ',</span> <span>' + stage + '</span> <span class="place">' + place(game) + (peril ? ',' : '') + '</span>' + mark
  // The form of the attack comes first, in a slot of its own and without a rank. A power that the
  // form ignores is struck through, and its name says why.
  const slots = []
  if (content.forms?.[game.form]) {
    const text = t.shape + ': ' + t[game.form] + '. ' + bearing(game.form)[0]
    slots.push('<li class="form" title="' + text + '">' + badge(game.form, text) + '</li>')
  }
  for (const name of owned(game)) {
    const lost = note(name)
    const text = ranked(name, t.ranked) + (lost && '. ' + lost)
    const digit = '<b aria-hidden="true">' + game.powers[name] + '</b>'
    slots.push('<li' + (idle(name, game.form) ? ' class="idle"' : '') + ' title="' + text + '">' + badge(name, text) + digit + '</li>')
  }
  $('powers').innerHTML = slots.join('') || '<li>' + t.noPowers + '</li>'
}
function event(name) {
  sound(name)
  if (!game.custom && counters.includes(name) && !(name === 'win' && game.mode === 'practice')) {
    data.stats[name] = (data.stats[name] || 0) + 1
    persist()
  }
  const ready = shields
  if (['coin', 'hit', 'corazon', 'escudo', 'poder', 'tramo', 'boss', 'win'].includes(name)) hud()
  if (name === 'poder' || name === 'tramo' || name === 'boss' || name === 'reto') strip()
  if (name === 'boss') playMusic()
  // The dare of the last stretch pays at the chest, just before the guardian comes in.
  if (name === 'boss') hint([payout()[0], t.boss].filter(Boolean).join('\n'))
  // The boss turns shots away from the front, the snail while it hides.
  else if (name === 'blocked') hint(game.boss ? t.boss : t.shell)
  // Hot ground burns just before the hit or the shield that pays for it, in the same step.
  if (name === 'quema') {
    burnt = game.elapsed
    hint(t.burn)
  }
  if (name === 'escudo') {
    spared = game.elapsed
    hint(burnt === game.elapsed ? t.burn + '\n' + t.absorbed : t.absorbed)
  }
  // The tide hurts just before it throws the llama upwards. It is told the first two times.
  if (name === 'marea' && soaked++ < 2) hint(spared === game.elapsed ? t.tide + '\n' + t.absorbed : t.tide)
  if (name === 'tramo') hint(arrival(shields > ready))
  // A dare taken: its twist, already on this stretch, and the prize that waits at the end of it.
  if (name === 'reto' && game.dare) {
    promised = game.dare.power
    hint(t.accepted + '\n' + t.twists[game.dare.twist] + '\n' + fill(t.reward, { prize: named(promised) }))
  }
  if (name === 'poder' && game.picked) {
    const { power, instead } = game.picked
    const paid = fill(t.paid, { price: cash(game.picked) })
    // A form says what it does, what it keeps and what it ignores, and the form it replaces.
    if (content.forms?.[power])
      hint(fit([[1, swapped(power, instead)], [3, t.forms[power]], [2, bearing(power).slice(0, 2).join(' ')], [4, paid]]))
    else {
      const title = content.powers[power] ? ranked(power, t.ranked) : t[power]
      hint(title + '\n' + effect(power) + '\n' + paid)
    }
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
  // A power that the form in use ignores, or takes only a part of, says so under its name.
  const powers = owned(game)
    .map((name) => {
      const lost = note(name)
      const mark = idle(name, game.form) ? '<span class="idle">' + badge(name) + '</span>' : badge(name)
      return row(mark + t[name] + (lost && '<small>' + lost + '</small>'), ranked(name, t.rank))
    })
    .join('')
  return (
    towerRow(game) +
    stageRow(game) +
    perilRow(game) +
    (over && game.offers ? '' : row(t.coin, wallet(game))) +
    (game.offers ? row(t.earned, game.earned) : '') +
    row(t.kill, game.kills) +
    row(t.time, Math.floor(game.elapsed / 60) + ':' + String(Math.floor(game.elapsed % 60)).padStart(2, '0')) +
    (game.seed === undefined ? '' : row(t.seed, seedText(game.seed))) +
    shapeRow(game) +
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
  // Each tower beaten imposes one more twist on a stretch of the next.
  const perils = next.twists.filter(Boolean).length
  if (perils) ahead += ' ' + fill(form(perils, t.imposed), { n: perils })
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
