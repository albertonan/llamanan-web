import { omenSky } from './landmarks.js'
import { chapter } from './story.js'
import { vista } from './scenery.js'
import { roomAt } from './adventure.js'
import { threads, has, moth } from './threads.js'
import { prepareBackdrop, drawBackdrop } from './parallax.js'
import { content, clipFrame, clipSheet, textures, tileStyle } from './content.js'
import { doorway, stall } from './stall.js'
import { wornFrame } from './wear.js'
import { admits, most, omen, sight, wind } from './game.js'

const images = {}
const backdrops = {}
const coin = { frames: [0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 0, 0], fps: 12 }
const width = 256,
  height = 320,
  tileWidth = 16,
  tileHeight = 20

export async function loadImages(catalog = content) {
  await Promise.all(
    textures(catalog).map(async (name) => {
      const image = new Image()
      image.src = 'assets/' + name + '.png'
      await image.decode()
      images[name] = image
    }),
  )
  for (const level of Object.values(catalog.levels)) {
    for (const { background } of [level, level.finale]) {
      backdrops[background] = prepareBackdrop(background, images[background])
    }
  }
}

// Native pixels throughout play. Scaling happens only on the final canvas.
function sprite(ctx, name, x, y, cols = 1, rows = 1, col = 0, row = 0) {
  const img = images[name],
    w = img.width / cols,
    h = img.height / rows
  ctx.drawImage(img, col * w, row * h, w, h, Math.round(x), Math.round(y), w, h)
}

// An actor may name its own action and when it began. Otherwise the caller chooses.
function pose(state, action, time, t, skin) {
  return state.action && skin.clips[state.action] ? [state.action, t - (state.since || 0)] : [action, time]
}

function actor(ctx, skin, state, action, time, x, feet, flash = false) {
  const clip = skin.clips[action] || skin.clips.run
  const sheet = clipSheet(skin, clip)
  const name = flash && sheet.hurt ? sheet.hurt : sheet.sprite
  const row = (clip.row || 0) + Number((state.aim ? state.facing : state.dir) < 0)
  const w = images[name].width / sheet.columns,
    h = images[name].height / sheet.rows
  // Wide effect cells keep the margin of the body cell at the walls.
  const half = images[skin.sprite].width / skin.columns / 2
  const center = skin.keepVisible ? Math.round(Math.max(half, Math.min(width - half, x))) : x
  const col = clipFrame(clip, time)
  const left = Math.round(center - w / 2), top = feet - h + (clip.drop || 0)
  // The bestiary draws its own states of damage, worst last.
  if (skin.worn && state.vitality > 1 && state.hp < state.vitality) {
    const fraction = (state.vitality - state.hp) / (state.vitality - 1)
    const worn = skin.worn[Math.min(skin.worn.length - 1, Math.max(1, Math.ceil(fraction * (skin.worn.length - 1))))]
    sprite(ctx, worn, left, top, sheet.columns, sheet.rows, col, row)
  } else if (state.vitality && state.hp < state.vitality) {
    const fraction = (state.vitality - state.hp) / (state.vitality - 1)
    ctx.drawImage(wornFrame(images[name], state.type, col, row, w, h, fraction), left, top)
  } else sprite(ctx, name, left, top, sheet.columns, sheet.rows, col, row)
}

function sparkle(ctx, x, y, color) {
  ctx.fillStyle = color
  ctx.fillRect(x - 2, y, 5, 1)
  ctx.fillRect(x, y - 2, 1, 5)
  ctx.fillStyle = '#fffbea'
  ctx.fillRect(x, y, 1, 1)
}

// The thread a guardian kept: a skein of its colour that bobs and shines until the llama takes it.
// Then the launcher: a spring under a plate of that colour, with an arrow that asks for a jump.
function trophy(ctx, g, sx, sy, t) {
  const colour = chapter(g.seed, g.loop).thread
  const r = g.relic, l = g.launcher
  if (r && !r.taken) {
    const x = sx(r.x), y = sy(r.y) - 8 - (r.vy ? 0 : Math.round(Math.sin(t * 4) * 2))
    ctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * 5)
    ctx.fillStyle = colour
    ctx.fillRect(x - 4, y - 80, 9, 80)
    ctx.globalAlpha = 1
    // Drawn at twice the size of its pixels, so it reads as the prize it is.
    ctx.save()
    ctx.translate(x, y - 4)
    ctx.scale(2, 2)
    ctx.fillStyle = '#1b1420'
    ctx.fillRect(-7, -6, 15, 13)
    ctx.fillStyle = colour
    ctx.fillRect(-6, -5, 13, 11)
    ctx.fillStyle = '#ffffff55'
    for (let i = -4; i <= 4; i += 3) ctx.fillRect(i, -5, 1, 11)
    ctx.fillRect(-6, -1, 13, 1)
    // A loose end hangs from the skein.
    ctx.fillStyle = colour
    for (let i = 0; i < 6; i++) ctx.fillRect(7 + i, 3 + Math.round(Math.sin(t * 6 + i) * 1.5), 1, 1)
    ctx.restore()
    if (Math.floor(t * 5) % 2) sparkle(ctx, x - 17, y - 20, '#fffbea')
    else sparkle(ctx, x + 17, y + 8, '#fffbea')
  }
  if (l) {
    const x = sx(l.x), y = sy(l.y)
    const squash = Math.round(Math.abs(Math.sin(t * 3)) * 2)
    ctx.fillStyle = '#2a1d24'
    ctx.fillRect(x - 13, y - 5, 27, 5)
    ctx.fillStyle = '#6b4a3a'
    ctx.fillRect(x - 12, y - 4, 25, 3)
    // The coil, then the plate.
    ctx.fillStyle = '#c9ccd4'
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 7 + (i % 2) * 2, y - 8 - i * 3 + squash, 12, 2)
    ctx.fillStyle = '#1b1420'
    ctx.fillRect(x - 11, y - 21 + squash, 23, 5)
    ctx.fillStyle = colour
    ctx.fillRect(x - 10, y - 20 + squash, 21, 3)
    if (Math.floor(t * 3) % 2) {
      ctx.fillStyle = '#fff6c8'
      for (let i = 0; i < 4; i++) ctx.fillRect(x - i, y - 34 - 4 + i, 2 * i + 1, 1)
      ctx.fillRect(x - 1, y - 34, 3, 6)
    }
  }
}

// Row in poderes.png of the icon of a power, a form of the attack, a twist or the prize in coins.
const iconRow = (name, catalog) =>
  catalog.powers?.[name]?.row ??
  catalog.forms?.[name]?.row ??
  catalog.twists?.[name]?.row ??
  (name === 'bolsa' ? catalog.dares?.row : undefined)
function icon(ctx, name, x, y, t, catalog) {
  const row = iconRow(name, catalog)
  if (row === undefined) sprite(ctx, 'corazon', x - 8, y - 9)
  else sprite(ctx, 'poderes', x - 10, y - 12, 6, images.poderes.height / 20, Math.floor(t * 7) % 6, row)
}

// Digits of three by five pixels, one row of bits per line, for the prices on the board.
const digits = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
]
// What an offer costs: a coin or a heart and the number, pale when the llama can pay and red when not.
function tag(ctx, x, y, price, lives, can) {
  const text = String(price)
  const w = 8 + 4 * text.length
  const left = x - Math.floor(w / 2)
  ctx.fillStyle = '#170f2d'
  ctx.fillRect(left - 1, y - 1, w + 2, 9)
  if (lives) {
    ctx.fillStyle = '#ff5d5a'
    ctx.fillRect(left + 1, y + 1, 2, 2)
    ctx.fillRect(left + 4, y + 1, 2, 2)
    ctx.fillRect(left + 1, y + 2, 5, 2)
    ctx.fillRect(left + 2, y + 4, 3, 1)
    ctx.fillRect(left + 3, y + 5, 1, 1)
  } else {
    ctx.fillStyle = '#ffd143'
    ctx.fillRect(left + 2, y + 1, 3, 5)
    ctx.fillRect(left + 1, y + 2, 5, 3)
    ctx.fillStyle = '#fff693'
    ctx.fillRect(left + 2, y + 2, 1, 2)
  }
  ctx.fillStyle = can ? '#fffbea' : '#ff5d5a'
  ;[...text].forEach((digit, n) => {
    const bits = digits[digit]
    for (let i = 0; i < 15; i++) if (bits[i] === '1') ctx.fillRect(left + 8 + 4 * n + (i % 3), y + 1 + Math.floor(i / 3), 1, 1)
  })
}

// Colours of the masonry, hanging weavings and weather behind each floor.
const weather = {
  jardin: ['#10403438', '#244357', '#5aab97', '#ff96b4'],
  pasarela: ['#57245138', '#5f2248', '#d06565', '#ffd277'],
  glaciar: ['#1458a952', '#243c78', '#549fc6', '#cafaff'],
  caldera: ['#b323164e', '#60172f', '#bd493e', '#ffb759'],
  santuario: ['#58269940', '#411e70', '#a065d0', '#ffe8a6'],
}
function chamber(ctx, g) {
  const name = g.grounds[g.tramo]
  const [wash, , , gold] = weather[name]
  const t = g.elapsed
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const offset = Math.round(g.camera * 20 / 3)
  for (let i = 0; i < 22; i++) {
    const rising = name === 'caldera' || name === 'santuario'
    const y = ((i*73 + offset*2 + t * (rising ? -1 : 1) * (10 + i%5 * 5)) % height + height) % height
    const x = (i*89 + Math.sin(i + t*1.6) * 9 + 256) % 256
    ctx.globalAlpha = 0.4 + 0.25 * Math.sin(i + t * 3)
    if (name === 'santuario' && i%4 === 0) sparkle(ctx, Math.round(x), Math.round(y), gold)
    else if (name === 'pasarela') rect(gold, x, y, 1, 5)
    else {
      rect(gold, x, y, 2, 2)
      if (name === 'jardin') rect('#ffbb96', x + Math.sin(t*5+i)*2, y + 1, 2, 1)
      if (name === 'caldera') rect('#ff6416', x, y + 2, 1, 3)
    }
  }
  ctx.globalAlpha = 1
}

function drawStitch(ctx, { a, b, at }, sx, sy, t) {
  const age = t - at
  const hot = age >= .8
  const x = sx(a.x), y = sy(a.y), dx = sx(b.x) - x, dy = sy(b.y) - y
  const n = Math.max(Math.abs(dx), Math.abs(dy))
  for (let i = 0; i <= n; i++) {
    if (!hot && i % 8 >= 4) continue
    const px = x + Math.round(dx * i / n), py = y + Math.round(dy * i / n)
    ctx.fillStyle = hot ? '#ff104e' : '#530b32'
    ctx.fillRect(px-1, py-1, 3, 3)
    ctx.fillStyle = hot ? '#fff1aa' : '#ff7284'
    ctx.fillRect(px, py, 1, 1)
  }
  for (const k of [0, 1]) {
    const r = Math.min(1, age / .8) * .5
    const u = k ? 1 - r : r
    sparkle(ctx, x + Math.round(dx*u), y + Math.round(dy*u), '#ff6b74')
    sparkle(ctx, x + k*dx, y + k*dy, '#ff4466')
  }
}

function pillar(ctx, mark, sx, sy, active) {
  const x = sx(mark.x), y = sy(mark.y)
  ctx.fillStyle = active ? '#ff4485' : '#f039714d'
  ctx.fillRect(x - 9, y - 74, 19, 148)
  ctx.fillStyle = active ? '#fff1cb' : '#ff88ae'
  if (active) ctx.fillRect(x - 4, y - 74, 9, 148)
  else {
    for (let k = -72; k < 74; k += 7) {
      ctx.fillRect(x - 9, y + k, 1, 4)
      ctx.fillRect(x + 9, y + k, 1, 4)
    }
  }
  sparkle(ctx, x, y, '#fff1cb')
}

// The thread of a spider, from above the screen if need be down to its back.
function silk(ctx, x, top, bottom) {
  ctx.fillStyle = '#c3f5ff'
  for (let v = Math.max(0, top); v < bottom; v += 2) ctx.fillRect(x, v, 1, 1)
}

// A dotted line of tells, like the leap of a sprout.
function dots(ctx, x1, y1, x2, y2, color, step = 6) {
  const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / step))
  ctx.fillStyle = color
  for (let k = 1; k <= n; k++) ctx.fillRect(Math.round(x1 + ((x2 - x1) * k) / n) - 1, Math.round(y1 + ((y2 - y1) * k) / n) - 1, 2, 2)
}

function ring(ctx, x, y, r, color, size = 2, n = 48) {
  ctx.fillStyle = color
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n
    ctx.fillRect(Math.round(x + Math.cos(a) * r * tileWidth) - 1, Math.round(y + Math.sin(a) * r * tileHeight) - 1, size, size)
  }
}

// What a curse looks like over the llama: a skull for poison, a snail-like arrow for slowness,
// a double arrow for haste, an anvil for heavy jumps and a feather for floaty ones.
const glyphs = {
  poison: ['#b7fa58', ['01110','11111','10101','11111','01010']],
  slow: ['#9adfff', ['00100','01100','11111','01100','00100']],
  rush: ['#ffb347', ['10100','01010','00101','01010','10100']],
  heavy: ['#c9a0ff', ['11111','01110','00100','01110','11111']],
  drift: ['#ffe9a8', ['00011','00110','01100','11000','10000']],
}
// Small pixel glyphs with a shrinking time bar just above the llama.
function ailments(ctx, p, x, y, catalog) {
  const active = Object.keys(glyphs).filter(key => p[key] > 0)
  let left = Math.max(1, Math.min(255 - active.length * 15, x - active.length * 7))
  const top = Math.max(1, y - 47)
  for (const key of active) {
    const [color, glyph] = glyphs[key]
    ctx.fillStyle = '#14172a'
    ctx.fillRect(left, top, 14, 15)
    ctx.fillStyle = color
    glyph.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '1') ctx.fillRect(left + 2 + i*2, top + 1 + j*2, 2, 2)
    })
    ctx.fillRect(left + 1, top + 12, Math.ceil(12 * p[key] / catalog.effects[key].duration), 2)
    left += 15
  }
}

// Each enemy of the upper towers announces its attack where it will land, and shows what hurts.
function tells(ctx, e, def, x, y, sx, sy, t) {
  const blink = Math.floor(t * 10) % 2
  switch (def.brain) {
    case 'jar':
      if (e.target) {
        const tx = sx(e.target.x), ty = sy(e.target.y)
        dots(ctx, tx - 6, ty - 2, tx + 6, ty - 2, blink ? '#ff9733' : '#ff5d5a', 3)
        sparkle(ctx, tx, ty - 6, '#ff9733')
      }
      break
    case 'hawk':
      if (e.phase === 'tell') {
        dots(ctx, x, y - 14, sx(e.spot.x), sy(e.spot.y) - 6, '#ffd143')
        sparkle(ctx, sx(e.spot.x), sy(e.spot.y) - 6, '#ff7063')
      }
      break
    case 'toad':
      if (e.tongue > 0) {
        const from = x + e.dir * 12, to = x + e.dir * Math.round(12 + e.tongue * tileWidth - 12)
        const a = Math.min(from, to), w = Math.abs(to - from)
        ctx.fillStyle = '#170f2d'
        ctx.fillRect(a - 1, y - 14, w + 2, 4)
        ctx.fillStyle = '#ff91b6'
        ctx.fillRect(a, y - 13, w, 2)
        ctx.fillStyle = '#cc508e'
        ctx.fillRect(to - 2, y - 15, 4, 6)
      }
      break
    case 'ram':
      if (e.action === 'charge' && !e.rush && e.to !== undefined) dots(ctx, x, y - 2, sx(e.to), y - 2, '#c3f5ff', 5)
      break
    case 'candle':
      if (e.action === 'raise' && !e.fired) {
        const [a, b] = [x - 40, x + 40]
        dots(ctx, Math.max(0, a), y - 2, Math.min(width, b), y - 2, blink ? '#dc9cff' : '#9453c9', 5)
      }
      break
    case 'bell': {
      const cy = sy(e.y + 0.9)
      if (e.action === 'peal' && !e.ring) ring(ctx, x, cy, def.ring, blink ? '#ffd143' : '#78343a', 1, 36)
      if (e.ring > 0) {
        ring(ctx, x, cy, e.ring, '#fff693', 3, 64)
        ring(ctx, x, cy, Math.max(0, e.ring - 0.25), '#ff9733', 2, 64)
      }
      break
    }
    case 'cloud':
      if (e.bolt) {
        const bx = sx(e.bolt.x), top = sy(e.bolt.top), bottom = sy(e.bolt.bottom)
        if (!e.bolt.live) dots(ctx, bx, top, bx, bottom, blink ? '#fff693' : '#70dcff', 5)
        else
          for (let v = top; v < bottom; v += 4) {
            const jag = ((v * 7) % 5) - 2
            ctx.fillStyle = '#ffd143'
            ctx.fillRect(bx + jag - 3, v, 6, 4)
            ctx.fillStyle = '#fffbea'
            ctx.fillRect(bx + jag - 1, v, 2, 4)
          }
      }
      break
    case 'mushroom':
      if (e.spores) for (let i = 0; i < 14; i++) {
        const a = i * 2.4 + t * 2, r = def.cloud * (0.4 + ((i * 37) % 10) / 16)
        ctx.fillStyle = i % 2 ? '#d7ff83' : '#8be975'
        ctx.fillRect(Math.round(x + Math.cos(a) * r * tileWidth), Math.round(sy(e.y + 1) + Math.sin(a) * r * tileHeight), 3, 3)
      }
      break
    case 'cricket':
      if (e.leap && t - e.since < 0.34) {
        dots(ctx, x, y - 8, sx(e.leap.x), sy(e.leap.y) - 8, '#d7ff83')
        sparkle(ctx, sx(e.leap.x), sy(e.leap.y) - 4, '#8be975')
      }
      break
    // The pests mark their spot for as long as the tell lasts. Their bodies sit 12 pixels up.
    case 'fly':
      if (e.phase === 'tell') {
        dots(ctx, x, y - 12, sx(e.spot.x), sy(e.spot.y) - 12, blink ? '#e4edff' : '#70dcff', 4)
        sparkle(ctx, sx(e.spot.x), sy(e.spot.y) - 12, '#70dcff')
        // Buzz lines on both sides.
        ctx.fillStyle = '#e4edff'
        for (const d of [-1, 1]) ctx.fillRect(x + d * (8 + blink), y - 16 + 2 * blink, 2, 1)
      }
      break
    case 'wasp':
      if (e.phase === 'tell') {
        // The zigzag it is about to fly, drawn as it will be flown.
        const { from, spot } = e, dx = spot.x - from.x, dy = spot.y - from.y, far = Math.hypot(dx, dy) || 1
        ctx.fillStyle = blink ? '#ffd143' : '#ff9733'
        for (let k = 1; k < 24; k++) {
          const s = k / 24, side = def.swing * (2 / Math.PI) * Math.asin(Math.sin(Math.PI * def.zags * s))
          ctx.fillRect(Math.round(sx(from.x + dx * s - (dy / far) * side)) - 1, Math.round(sy(from.y + dy * s + (dx / far) * side)) - 13, 2, 2)
        }
        sparkle(ctx, sx(spot.x), sy(spot.y) - 12, '#ff5d5a')
      }
      break
    case 'mosquito':
      if (e.phase === 'tell') {
        dots(ctx, x, y - 12, sx(e.spot.x), sy(e.spot.y) - 12, blink ? '#ff91b6' : '#cc508e', 4)
        sparkle(ctx, sx(e.spot.x), sy(e.spot.y) - 12, '#ff5d5a')
      } else if (e.latched) {
        // The drops it has drunk swell in a row over it, and a hint to jump.
        for (let k = 0; k < def.sips; k++) {
          ctx.fillStyle = k < e.drunk ? '#da2b51' : '#55233a'
          ctx.fillRect(x - 5 + k * 4, y - 26, 3, 3)
        }
        if (blink) sparkle(ctx, x, y - 32, '#fffbea')
      }
      break
  }
}

// When the guardians with a weak moment are open to drops.
const guardianOpen = {
  queen: (b) => b.phase === 'floor',
  golem: (b, g) => g.elapsed < (b.glow ?? 0),
  greatbell: (b) => b.phase !== 'peal',
  hawkking: (b) => b.phase === 'stoop' || b.phase === 'stuck' || b.y < 5.5,
  spectre: (b) => b.phase !== 'cast',
}

// What each new guardian is about to do, drawn where it will land.
function guardianTells(ctx, g, b, def, x, y, sx, sy, t) {
  const blink = Math.floor(t * 10) % 2
  if (def.brain === 'queen') {
    silk(ctx, x, 0, y - Math.round(def.height * tileHeight) + 2)
    if (b.spot && (b.phase === 'aim' || b.phase === 'fall')) {
      const fx = sx(b.spot.x), fy = sy(b.spot.y)
      dots(ctx, fx - 14, fy - 2, fx + 14, fy - 2, blink ? '#ff5d5a' : '#dc9cff', 4)
      sparkle(ctx, fx, fy - 8, '#ff5d5a')
    }
  } else if (def.brain === 'golem') {
    if (b.phase === 'stamp' && !b.fired) dots(ctx, 0, y - 2, width, y - 2, blink ? '#ff9733' : '#ff5d5a', 6)
    if (g.elapsed < (b.glow ?? 0)) ring(ctx, x, y - Math.round(24 * (def.scale || 1)), 1.1, '#fff693', 2, 24)
    // Where the rocks of the quake will land.
    if (b.phase === 'quake' && !b.fired && b.rocks)
      for (const rx of b.rocks) {
        const fx = sx(rx), fy = sy(1)
        dots(ctx, fx - 9, fy - 2, fx + 9, fy - 2, blink ? '#ff9733' : '#ff5d5a', 3)
        sparkle(ctx, fx, fy - 8, '#ff9733')
      }
  } else if (def.brain === 'hawkking') {
    if (b.phase === 'aim' && b.spot) {
      dots(ctx, x, y - 20, sx(b.spot.x), sy(b.spot.y) - 6, '#ffd143')
      sparkle(ctx, sx(b.spot.x), sy(b.spot.y) - 6, '#ff7063')
    }
  } else if (def.brain === 'greatbell') {
    if (b.gap !== undefined) {
      const cx = x, cy = sy(b.y + 1.2)
      const r = b.ring || def.ring
      ctx.fillStyle = b.ring ? '#fff693' : blink ? '#ffd143' : '#78343a'
      const n = 140
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n
        let off = Math.abs(a - ((b.gap + 2 * Math.PI) % (2 * Math.PI)))
        if (off > Math.PI) off = 2 * Math.PI - off
        if (off <= def.gap) continue
        const ex = cx + Math.cos(a) * r * tileWidth, ey = cy - Math.sin(a) * r * tileHeight
        if (b.ring || i % 3 === 0) ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, b.ring ? 3 : 2, b.ring ? 3 : 2)
      }
      // The safe spot on the floor.
      sparkle(ctx, sx(b.gapAt), sy(1) - 6, '#70dcff')
    }
  } else if (def.brain === 'spectre') {
    if (b.spot) {
      ring(ctx, sx(b.spot.x), sy(b.spot.y + 1), 0.9, blink ? '#c3f5ff' : '#7987bc', 2, 20)
    }
    // While it casts, the orbs it gathers circle it as a shield.
    if (b.phase === 'cast')
      for (let i = 0; i < 5; i++) {
        const a = t * 4 + (i * 2 * Math.PI) / 5
        sparkle(ctx, Math.round(x + Math.cos(a) * 18), Math.round(y - 22 + Math.sin(a) * 16), blink ? '#c3f5ff' : '#a7f0ff')
      }
  }
}

// Small marks over an enemy that carries modifiers.
function badges(ctx, mods, x, y, catalog) {
  mods.forEach((name, i) => {
    const u = x - 4 * mods.length + 8 * i + 1
    ctx.fillStyle = '#170f2d'
    ctx.fillRect(u - 1, y - 1, 7, 7)
    ctx.fillStyle = catalog.mods?.[name]?.color || '#fffbea'
    ctx.fillRect(u, y, 5, 5)
    ctx.fillStyle = '#fffbea'
    ctx.fillRect(u + 1, y + 1, 1, 1)
  })
}

function warning(ctx, actor, x, y, sx, sy, duration) {
  if (!actor.lock) return
  const dx = sx(actor.lock.x) - x, dy = sy(actor.lock.y) - y
  const length = Math.hypot(dx, dy)
  const progress = 1 - actor.aim / duration
  for (let i = 5; i < length; i += 7) {
    const u = Math.round(x + dx*i/length), v = Math.round(y + dy*i/length)
    ctx.fillStyle = '#380f39'
    ctx.fillRect(u-1, v-1, 4, 4)
    ctx.fillStyle = i < length * progress ? '#fff1aa' : '#ff526d'
    ctx.fillRect(u, v, 2, 2)
  }
  const r = 2 + Math.floor(progress * 3)
  ctx.fillStyle = '#ff405e'
  ctx.fillRect(x-r, y-r, 2*r+1, 2*r+1)
  sparkle(ctx, x, y, '#fff1aa')
}

function blanket(ctx, g, sx, sy) {
  const p = g.player, t = g.elapsed
  const colors = g.weave.sewn.map((key) => threads[key])
  const x = Math.max(13, Math.min(243, sx(p.x))), y = sy(p.y) - 16
  const speed = p.vx || !p.grounded ? 1 : 0.4
  const length = Math.floor((8 + colors.length*3)*speed)
  for (let i = length; i >= 0; i--) {
    const h = Math.round(Math.sin(i * 0.5 - t*10)*1.6 + i*(p.vy*0.018 + 0.18))
    ctx.fillStyle = '#281338'
    ctx.fillRect(x - (5+i)*p.dir, y+h-1, 2, 5)
    ctx.fillStyle = colors[Math.floor(i/4)%colors.length]
    ctx.fillRect(x - (5+i)*p.dir, y+h, 2, 3)
  }
  if (has(g, 'moth')) {
    const pet = moth(p, t)
    ctx.save()
    ctx.translate(sx(pet.x), sy(pet.y))
    ctx.scale(0.7, Math.floor(t * 9)%2 ? 0.5 : 0.75)
    sprite(ctx, 'hilos', -10, -10, 1, 8)
    ctx.restore()
  }
}

function backdrop(ctx, g) {
  if (g.grounds) vista(ctx, g)
  else drawBackdrop(ctx, backdrops[g.background], g)
  if (g.grounds && !g.boss) chamber(ctx, g)
  const x = Math.round((16 * g.player.x) / g.width)
  // Two depths of drifting dust, snapped to the same grid as the characters.
  for (let i = 0; i < 30; i++) {
    const px = (i * 79 + width - x * (1 + (i % 2))) % width
    const py =
      (((i * 43 + Math.round(g.camera * (i % 2 ? 7 : 11) - g.elapsed * (2 + (i % 4)))) % height) + height) %
      height
    ctx.fillStyle = (i + Math.floor(g.elapsed * 2)) % 7 === 0 ? '#ffe3c4' : '#7987bc'
    ctx.fillRect(px, py, 1, 1)
  }
}

// Animated sheets stack one block of four edge rows per time.
function ledge(ctx, spans, y, levelRow, offset, style, t) {
  const time = 4 * (Math.floor(t * 6) % style.frames)
  for (const [a, b] of spans) {
    const from = Math.max(a, Math.floor(offset / tileWidth))
    const to = Math.min(b, Math.ceil((offset + width) / tileWidth))
    for (let i = from; i < to; i++) {
      const edge = Number(i === a) + 2 * Number(i === b - 1)
      sprite(ctx, style.sprite, i * tileWidth - offset, y, 4, 4 * style.frames, (i * 3 + levelRow) % 4, time + edge)
    }
  }
}

function bossHealth(ctx, b, hp) {
  ctx.fillStyle = '#170f2d'
  ctx.fillRect(22, 4, 212, 10)
  ctx.fillStyle = '#643991'
  ctx.fillRect(23, 5, 210, 8)
  ctx.fillStyle = '#362049'
  ctx.fillRect(24, 6, 208, 6)
  const bar = Math.round((208 * b.hp) / hp)
  ctx.fillStyle = '#da2b51'
  ctx.fillRect(24, 6, bar, 6)
  ctx.fillStyle = '#ff91b6'
  ctx.fillRect(24, 6, bar, 2)
  ctx.fillStyle = '#170f2d'
  for (let i = 1; i < hp; i++) ctx.fillRect(24 + Math.round((i * 208) / hp), 6, 1, 6)
}

export function drawGame(ctx, g, catalog = content) {
  const { player: p, camera, elapsed: t, boss: b } = g
  const offset = Math.round(g.cameraX * tileWidth)
  const sx = (x) => Math.round(x * tileWidth) - offset
  const sy = (y) => Math.round(height + (camera - y) * tileHeight)
  ctx.imageSmoothingEnabled = false
  backdrop(ctx, g)
  const level = g.custom ? null : catalog.levels[g.levelId]
  // A run carries the tiles of its own stretches. Older saves fall back on those of the level.
  const tiles = b ? level?.finale : g.tiles ? g : level
  for (let i = Math.ceil(camera); i <= camera + 17; i++) {
    if (g.floors[i]) ledge(ctx, g.floors[i], sy(i), i, offset, tileStyle(tiles, i - 1), t)
  }
  for (const room of g.sanctum ? [...g.rooms, g.sanctum] : g.rooms || []) {
    if (room.kind === 'secret' && !room.opened) continue
    const x = sx(room.side < 0 ? 0 : g.width), y = sy(room.y)
    if (y < 0 || y > height + 60) continue
    doorway(ctx, room, x, y, t, room.opened ? 0.1 : catalog.shop.knock)
    if (room === g.sanctum && !room.used) icon(ctx, { forge: 'mazo', spring: 'corazon', bargain: 'bolsa' }[room.kind], x - room.side * 11, y - 51, t, catalog)
    if (room.price && !room.opened) tag(ctx, x - room.side * 10, y - 51, room.price, room.kind === 'lives', admits(g, room))
  }
  if (g.inside !== undefined) {
    const room = roomAt(g)
    stall(ctx, room, sx(room.side < 0 ? -9 : g.width + 9), sy(room.y), t, sx(p.x))
  }
  if (g.chest) {
    const x = sx(g.chest.x),
      y = sy(g.chest.y - (g.custom ? 0 : catalog.levels[g.levelId].chestOffset || 0))
    const open = g.coins >= g.goal
    sprite(ctx, 'cofre', x - 15, y - 24, 2, 1, +open)
    if (open) sparkle(ctx, x + 6, y - 27 + Math.round(Math.sin(t * 5) * 2), '#70dcff')
  }
  // Shop items float over the counter so the llama never covers them while buying.
  const offerY = pick => sy(pick.y) - (pick.pay === 'reto' ? 0 : 39)
  for (const pick of g.picks || []) {
    const x = sx(pick.x),
      y = offerY(pick) + Math.round(Math.sin(t * 3 + pick.x) * 2)
    if (y < -12 || y > 334) continue
    const rival = g.picks.find((o) => o.tramo === pick.tramo && o !== pick)
    if (pick.pay === 'reto' && rival && pick.x < rival.x) {
      const from = x + 13,
        to = sx(rival.x) - 13,
        mid = Math.round((from + to) / 2),
        line = sy(pick.y) - 2
      ctx.fillStyle = '#c3f5ff'
      for (let i = from; i <= to; i += 4) if (Math.abs(i - mid) > 8) ctx.fillRect(i, line, 2, 1)
      // Two arrows that part: this one or that one.
      ctx.fillStyle = '#170f2d'
      ctx.fillRect(mid - 7, line - 4, 15, 9)
      ctx.fillStyle = '#fff693'
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(mid - 2 - i, line - i, 1, 2 * i + 1)
        ctx.fillRect(mid + 2 + i, line - i, 1, 2 * i + 1)
      }
    }
    const fading = rival?.hold > 0 ? rival.hold / catalog.shop.hold : 0
    // A heart that a llama with full lives cannot buy stays dim.
    const full = pick.power === 'corazon' && pick.pay === 'coins' && p.hp >= most(g, catalog)
    ctx.globalAlpha = fading ? (Math.floor(t * 12) % 2 ? 0.25 : 1 - 0.6 * fading) : full ? 0.4 : 1
    if (pick.pay === 'reto') {
      // A dare hangs as a pennant with its twist on it. The prize goes on the plate above.
      ctx.fillStyle = '#170f2d'
      ctx.fillRect(x - 13, y - 15, 26, 24)
      for (let i = 0; i < 7; i++) ctx.fillRect(x - 13 + 2 * i, y + 9 + i, 26 - 4 * i, 1)
      ctx.fillStyle = '#93244d'
      ctx.fillRect(x - 12, y - 14, 24, 22)
      for (let i = 0; i < 6; i++) ctx.fillRect(x - 12 + 2 * i, y + 8 + i, 24 - 4 * i, 1)
      ctx.fillStyle = '#ffd143'
      ctx.fillRect(x - 12, y - 14, 24, 2)
      icon(ctx, pick.twist, x, y, t, catalog)
    } else icon(ctx, pick.power, x, y, t, catalog)
    ctx.globalAlpha = 1
    if (!fading && (t * 2 + pick.x) % 1 < 0.3) sparkle(ctx, x + 9, y - 13, '#c3f5ff')
  }
  // The offer left behind goes out in a puff.
  const gone = g.picked?.other && t - g.picked.at
  if (gone >= 0 && gone < 0.3) {
    const r = 2 + Math.round(gone * 40)
    ctx.fillStyle = '#7987bc'
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      ctx.fillRect(sx(g.picked.other.x) + Math.round(Math.cos(a) * r), offerY(g.picked) - 2 + Math.round(Math.sin(a) * r), 2, 2)
    }
  }
  const burst = g.picked && t - g.picked.at
  if (burst >= 0 && burst < 0.4) {
    const r = 4 + Math.round(burst * 60)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + burst * 4
      sparkle(ctx, sx(g.picked.x) + Math.round(Math.cos(a) * r), offerY(g.picked) - 4 + Math.round(Math.sin(a) * r), i % 2 ? '#ffd143' : '#c3f5ff')
    }
  }
  let missed
  for (const item of g.items) {
    const x = sx(item.x),
      y = sy(item.y) + Math.round(Math.sin(t * 4 + item.x) * 1.5)
    if (!item.heart && y > 334 && g.coins < g.goal) missed = item
    if (y < -12 || y > 334 || x < -12 || x > width + 12) continue
    if (item.heart) sprite(ctx, 'corazon', x - 8, y - 7)
    else {
      sprite(ctx, 'monedo', x - 9, y - 8, 6, 1, clipFrame(coin, t + item.x))
      if ((t + item.x) % 2 < 0.25) sparkle(ctx, x + 5, y - 6, '#ffd143')
    }
  }
  if (missed) {
    const x = Math.max(10, Math.min(width - 10, sx(missed.x)))
    const y = height - 25 + Math.round(Math.sin(t * 5))
    ctx.fillStyle = '#170f2d'
    ctx.fillRect(x - 10, y - 1, 20, 24)
    sprite(ctx, 'monedo', x - 9, y, 6)
    ctx.fillStyle = '#ffd143'
    for (let i = 0; i < 3; i++) ctx.fillRect(x - 4 + i, y + 17 + i, 8 - 2 * i, 1)
  }
  // Clip tower actors, projectiles and tells to the old wall while the shop scrolls into view.
  function towerClip() {
    ctx.save()
    ctx.beginPath()
    ctx.rect(sx(0), 0, g.width * tileWidth, height)
    ctx.clip()
  }
  if (g.inside !== undefined) towerClip()
  if (g.stitch) drawStitch(ctx, g.stitch, sx, sy, g.entered ?? t)
  for (const e of g.enemies) {
    const x = sx(e.x),
      y = sy(e.y)
    // A clinging mosquito is drawn over the llama, after it.
    if (y < 0 || y > height + 40 || x < -10 || x > width + 10 || e.latched) continue
    const def = catalog.enemies[e.type]
    const skin = catalog.skins[def.skin]
    const clock = g.entered ?? t
    const [action, time] = pose(e, e.aim ? 'attack' : 'run', e.aim ? def.windup - e.aim : clock, clock, skin)
    if (def.brain === 'spider' && e.home !== undefined) silk(ctx, x, sy(e.home + 2.4), y - Math.round(def.height * tileHeight) + 4)
    if (e.faded) ctx.globalAlpha = 0.35
    actor(ctx, skin, e, action, time, x, y)
    ctx.globalAlpha = 1
    tells(ctx, e, def, x, y, sx, sy, t)
    if (e.mods) badges(ctx, e.mods, x, y - Math.round(def.height * tileHeight) - (e.elite ? 16 : 6), catalog)
    if (e.hit > 0) {
      const age = 0.18 - e.hit
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#ffb248' : '#fff3cf'
        const dx = (i % 2 ? -1 : 1) * (5 + age * (42 + i*11))
        ctx.fillRect(x + Math.round(dx), y - 19 + Math.round(age * (i*18 - 75 + age*240)), 3, 3)
      }
    }
    if (e.column) pillar(ctx, e.column, sx, sy, true)
    if (e.cut && time < 1 / 3) {
      const tx = sx(e.cut.x), ty = sy(e.cut.y)
      ctx.fillStyle = '#ff6569'
      for (let k = 1; k < 8; k++) ctx.fillRect(Math.round(x+(tx-x)*k/8), Math.round(y+(ty-y)*k/8)-10, 2, 2)
      sparkle(ctx, tx, ty-10, '#ff7063')
    }
    if (e.type === 'S' && action === 'hide' && time < 5/9 && e.to !== undefined) {
      ctx.fillStyle = '#ff926e'
      for (let u = Math.min(x,sx(e.to)); u <= Math.max(x,sx(e.to)); u += 5) ctx.fillRect(u, y-3, 3, 2)
    }
    if (e.lock?.pillar) pillar(ctx, e.lock, sx, sy, false)
    else if (e.lock) {
      const attack = catalog.attacks[def.attack]
      warning(ctx, e, sx(e.x + e.facing * attack.offset), sy(e.y + attack.pattern[0][0]), sx, sy, def.aimed.windup)
    } else if (e.aim > 0 && e.aim < 0.2) sparkle(ctx, x + e.facing * 8, y - 22, '#ff9733')
    if (e.elite) {
      // A small crown over the tougher enemies of a stretch.
      const top = y - Math.round(def.height * tileHeight) - 8 + Math.round(Math.sin(t * 4 + e.x))
      ctx.fillStyle = '#170f2d'
      ctx.fillRect(x - 5, top - 1, 11, 7)
      ctx.fillStyle = '#ffd143'
      ctx.fillRect(x - 4, top + 2, 9, 3)
      for (const i of [-4, 0, 4]) ctx.fillRect(x + i, top, 1, 2)
      ctx.fillStyle = '#da2b51'
      ctx.fillRect(x, top + 3, 1, 1)
    }
  }
  if (b) {
    const def = catalog.bosses[b.type]
    const x = sx(b.x),
      y = sy(b.y)
    const look = catalog.skins[def.skin]
    if (def.brain) guardianTells(ctx, g, b, def, x, y, sx, sy, t, catalog)
    if (b.faded) ctx.globalAlpha = 0.25
    // A beaten guardian fades away in sparks.
    const down = b.down !== undefined
    if (down) ctx.globalAlpha = Math.max(0, 1 - b.down / 1.2)
    const [action, time] = pose(b, 'run', t, t, look)
    if (ctx.globalAlpha > 0 && (b.hit <= 0 || Math.floor(t * 24) % 2)) {
      // Each guardian has its own size: the sheet is scaled from the feet.
      if (def.scale && def.scale !== 1) {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(def.scale, def.scale)
        actor(ctx, look, b, action, time, 0, 0)
        ctx.restore()
      } else actor(ctx, look, b, action, time, x, y)
    }
    ctx.globalAlpha = 1
    if (down) {
      if (b.down < 1.6) for (let i = 0; i < 8; i++) sparkle(ctx, x - 16 + ((i * 37) % 33), y - 8 - ((b.down * 60 + i * 13) % 60), '#fff1b0')
      trophy(ctx, g, sx, sy, t)
    }
    // A guardian that can be wounded right now shines.
    const open = def.brain && !b.faded && (!guardianOpen[def.brain] || guardianOpen[def.brain](b, g))
    if (open && guardianOpen[def.brain] && Math.floor(t * 6) % 2)
      sparkle(ctx, x, y - Math.round(def.height * tileHeight) - 4, '#fff693')
    // Gold glint on the exposed side when the llama is behind the boss.
    if (!def.brain && (p.x - b.x) * b.dir < 0 && Math.floor(t * 4) % 2) sparkle(ctx, x - b.dir * 16, y - 21, '#ffd143')
    if (b.lock) warning(ctx, b, x, sy(b.y + 1.65), sx, sy, 0.55)
    if (!down) bossHealth(ctx, b, b.max ?? def.health)
  }
  if (g.inside !== undefined) ctx.restore()
  if (g.weave?.sewn.length) blanket(ctx, g, sx, sy)
  const hero = catalog.heroes[g.hero]
  const llama = catalog.skins[hero.skin]
  if (hero.hue) {
    ctx.save()
    ctx.filter = 'hue-rotate(' + hero.hue + 'deg)'
  }
  const [action, time] = pose(p, p.grounded ? (p.vx ? 'run' : 'idle') : p.vy > 0 ? 'jump' : 'fall', t, t, llama)
  actor(
    ctx,
    llama,
    p,
    action,
    time,
    sx(p.x),
    sy(p.y),
    p.immune > 0 && Math.floor(t * 14) % 2,
  )
  if (hero.hue) {
    ctx.restore()
    const x = Math.max(13, Math.min(243, sx(p.x))), y = sy(p.y) - 30
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(p.dir,1)
    if (g.hero === 'brisa') {
      ctx.fillStyle = '#86fbe6'
      for (let i=0;i<5;i++) ctx.fillRect(-i*2-1,-3-i,4,2)
    } else if (g.hero === 'cobre') {
      ctx.fillStyle = '#722c42'
      ctx.fillRect(-3,-2,15,3)
      ctx.fillStyle = '#ffcb45'
      ctx.fillRect(-2,-3,13,2)
      ctx.fillRect(4,-5,3,5)
    } else sparkle(ctx, 3,-11+Math.round(Math.sin(t*4)), '#9ce7ff')
    ctx.restore()
  }
  for (const e of g.enemies) {
    if (!e.latched) continue
    const def = catalog.enemies[e.type], skin = catalog.skins[def.skin]
    const [action, time] = pose(e, 'run', g.entered ?? t, g.entered ?? t, skin)
    actor(ctx, skin, e, action, time, sx(e.x), sy(e.y))
    tells(ctx, e, def, sx(e.x), sy(e.y), sx, sy, t)
  }
  if (g.weave?.sewn.length) {
    const x = Math.max(13, Math.min(243, sx(p.x))) - p.dir * 5, y = sy(p.y) - 12
    ctx.fillStyle = '#481e45'
    ctx.fillRect(x-5, y-2, 11, 8)
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = threads[g.weave.sewn[i % g.weave.sewn.length]]
      ctx.fillRect(x-4 + i*2, y-1, 2, 5)
    }
    ctx.fillStyle = '#ffe08a'
    ctx.fillRect(x-4, y+1, 9, 1)
  }
  if (g.festival?.left > 0 && g.inside === undefined) {
    const colors = { snow: '#8deaff', gold: '#ffc34c', haste: '#ffa6e3' }
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * .4 + t * 3
      const x = Math.round(sx(p.x)+Math.cos(a)*25), y = Math.round(sy(p.y)-15+Math.sin(a)*26)
      if (j === 0) sparkle(ctx,x,y,colors[g.festival.kind])
      else { ctx.fillStyle = colors[g.festival.kind]; ctx.fillRect(x,y,2,2) }
    }
  }
  // Embers rise from under a llama that lingers on hot ground, thicker as the burn gets near.
  if (p.still > 0.6) {
    const n = Math.min(6, 1 + Math.floor(p.still * 2))
    for (let i = 0; i < n; i++) {
      const up = (t * 22 + i * 7) % 12
      ctx.fillStyle = i % 2 ? '#ff9733' : '#ff5d5a'
      ctx.fillRect(sx(p.x) - 9 + ((i * 5 + Math.floor(t * 9)) % 18), sy(p.y) - 1 - Math.round(up), 2, 2)
    }
  }
  // The aura shares the cell of the llama effects: 58 × 54 with the feet 8 pixels above its base.
  if (catalog.powers && (p.shield > 0 || t - p.broke < 0.5)) {
    const x = Math.round(Math.max(13, Math.min(width - 13, sx(p.x)))) - 29
    if (p.shield > 0) sprite(ctx, 'aura', x, sy(p.y) - 46, 6, 2, Math.floor(t * 9) % 6, 0)
    else sprite(ctx, 'aura', x, sy(p.y) - 46, 6, 2, Math.min(5, Math.floor((t - p.broke) * 12)), 1)
  }
  // The prize of a dare just won circles the llama.
  const won = g.prize && t - g.prize.at
  if (won >= 0 && won < 0.7) {
    const r = 6 + Math.round(won * 34)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - won * 5
      sparkle(ctx, sx(p.x) + Math.round(Math.cos(a) * r), sy(p.y) - 18 + Math.round(Math.sin(a) * r), i % 2 ? '#ffd143' : '#fff693')
    }
  }
  for (const e of g.fallen || []) {
    const age = t - e.at
    if (age >= .38) continue
    const colors = { E: '#ffac74', M: '#dd89ff', H: '#89c2ff', B: '#7ef892', S: '#f5ae81', P: '#8be975', T: '#70dcff', A: '#ff9733', Q: '#ffd143', G: '#40bd72', R: '#c3f5ff', V: '#dc9cff', K: '#ffd143', N: '#e4edff', U: '#abbcea', Z: '#7987bc', F: '#ff5d5a', X: '#b976f1', J: '#d7ff83', Y: '#70dcff', W: '#ffd143', D: '#ff91b6' }
    for (let i = 0; i < 9; i++) {
      const r = 3 + age * (36 + (i%3)*22)
      ctx.fillStyle = age < .07 ? '#fff5cb' : colors[e.type] || '#ffabc2'
      const size = age > .24 ? 1 : 3
      ctx.fillRect(sx(e.x) + Math.round(Math.cos(i*2.4)*r), sy(e.y) + Math.round(Math.sin(i*2.4)*r + age*age*90), size, size)
    }
  }
  for (const ring of g.pulses || []) {
    const age = t - ring.at
    if (age >= .35) continue
    const r = ring.r * Math.sqrt(age / .35)
    ctx.globalAlpha = 1 - age/.35
    ctx.fillStyle = threads[ring.thread]
    for (let i = 0; i < 84; i++) ctx.fillRect(sx(ring.x + Math.cos(i*.075)*r), sy(ring.y + Math.sin(i*.075)*r), 3, 2)
    ctx.globalAlpha = 1
  }
  // The tide of a stretch covers what it has reached. Its surface rolls and its crest is pale.
  if (g.tide && g.inside === undefined) {
    const top = sy(g.tide.y)
    if (top < height + 4) {
      for (let x = 0; x < width; x += 2) {
        const wave = Math.round(Math.sin((x + offset) / 9 + t * 3) * 2 + Math.sin((x + offset) / 4 - t * 5))
        ctx.fillStyle = '#c3f5ff'
        ctx.fillRect(x, top + wave - 2, 2, 1)
        ctx.fillStyle = '#19aada'
        ctx.fillRect(x, top + wave - 1, 2, 3)
        ctx.fillStyle = '#2767b2'
        ctx.fillRect(x, top + wave + 2, 2, 5 - wave)
      }
      ctx.globalAlpha = 0.9
      ctx.fillStyle = '#274385'
      ctx.fillRect(0, top + 7, width, Math.max(0, height - top - 7))
      ctx.globalAlpha = 1
      ctx.fillStyle = '#70dcff'
      for (let i = 0; i < 9; i++) {
        const up = (t * (9 + (i % 4) * 3) + i * 37) % 60
        const y = top + 66 - Math.round(up)
        if (y > top + 8 && y < height) ctx.fillRect((i * 61 + Math.round(Math.sin(t * 2 + i) * 3) + 400 - (offset % width)) % width, y, 1 + (i % 2), 1 + (i % 2))
      }
    }
  }
  // A gust shows as streaks that cross the screen, and as a few faint ones just before it starts.
  const air = wind(g, catalog)
  if (air.dir || air.soon) {
    const dir = air.dir || air.next
    ctx.fillStyle = '#e4edff'
    ctx.globalAlpha = air.dir ? 0.75 : Math.floor(t * 10) % 2 ? 0.5 : 0.15
    for (let i = 0; i < (air.dir ? 14 : 6); i++) {
      const length = 10 + ((i * 7) % 18)
      const travel = (t * (190 + (i % 5) * 40) + i * 83) % (width + 40)
      const x = dir > 0 ? travel - 40 : width - travel
      ctx.fillRect(Math.round(x), (i * 53 + 17) % height, length, 1)
    }
    ctx.globalAlpha = 1
  }
  omenSky(ctx, omen(g, catalog), t, width, height)
  // In the dark only what is near the llama shows: a clear disc, a dim ring and night beyond.
  const far = sight(g, catalog)
  if (far !== Infinity) {
    const cx = sx(p.x),
      cy = sy(p.y) - 18
    ctx.fillStyle = '#170f2d'
    for (const [reach, alpha] of [[far * tileWidth, 0.72], [far * tileWidth * 0.72, 0.6]]) {
      ctx.globalAlpha = alpha
      for (let y = 0; y < height; y += 2) {
        const dy = y + 1 - cy
        const half = Math.abs(dy) < reach ? Math.round(Math.sqrt(reach * reach - dy * dy) / 2) * 2 : 0
        if (!half) ctx.fillRect(0, y, width, 2)
        else {
          ctx.fillRect(0, y, Math.max(0, cx - half), 2)
          ctx.fillRect(cx + half, y, Math.max(0, width - cx - half), 2)
        }
      }
    }
    ctx.globalAlpha = 1
  }
  // A burst opens as a ring of sparks that cools from pale to orange.
  for (const blast of g.blasts || []) {
    const age = t - blast.at
    if (age < 0 || age >= 0.3) continue
    const grow = 0.35 + (0.65 * age) / 0.3
    const dots = Math.max(10, Math.round(blast.r * 9))
    ctx.fillStyle = age < 0.1 ? '#fffbea' : age < 0.2 ? '#ffd143' : '#ff9733'
    for (let i = 0; i < dots; i++) {
      const a = (i * 2 * Math.PI) / dots + age * 3
      ctx.fillRect(sx(blast.x) + Math.round(Math.cos(a) * blast.r * tileWidth * grow) - 1, sy(blast.y) + Math.round(Math.sin(a) * blast.r * tileHeight * grow) - 1, 2, 2)
    }
    if (age < 0.12) sparkle(ctx, sx(blast.x), sy(blast.y), '#fff693')
  }
  // Price tags go over the llama, so that they read while it stands on the offer to buy it.
  for (const pick of g.picks || []) {
    const x = sx(pick.x),
      y = offerY(pick)
    if (y < -12 || y > 350) continue
    const lives = pick.pay === 'lives'
    if (pick.pay === 'reto') {
      // The plate of a dare shows its prize under a small arrow that points at it.
      const top = y - 44 + Math.round(Math.sin(t * 3 + pick.x) * 2)
      ctx.fillStyle = '#170f2d'
      ctx.fillRect(x - 13, top, 26, 25)
      ctx.fillStyle = '#ffd143'
      ctx.fillRect(x - 13, top, 26, 1)
      ctx.fillRect(x - 13, top + 24, 26, 1)
      ctx.fillRect(x - 13, top, 1, 25)
      ctx.fillRect(x + 12, top, 1, 25)
      for (let i = 0; i < 3; i++) ctx.fillRect(x - 2 + i, top + 25 + i, 5 - 2 * i, 1)
      icon(ctx, pick.power, x, top + 14, t, catalog)
    } else {
      const full = pick.power === 'corazon' && !lives && p.hp >= most(g, catalog)
      ctx.fillStyle = '#fda44f'
      ctx.fillRect(x - 9, y + 11, 18, 2)
      tag(ctx, x, y - 24, pick.price, lives, !full && (lives ? p.hp > pick.price : g.coins >= pick.price))
    }
    if (pick.hold > 0) {
      const done = Math.min(1, pick.hold / catalog.shop.hold)
      ctx.fillStyle = '#170f2d'
      ctx.fillRect(x - 11, y + 10, 22, 4)
      ctx.fillStyle = '#fff693'
      ctx.fillRect(x - 10, y + 11, Math.round(20 * done), 2)
    }
  }
  if (g.inside !== undefined) towerClip()
  for (const shot of g.shots) {
    const attack = catalog.attacks[shot.type || (shot.enemy ? 'blade' : 'drop')]
    if (shot.fuse !== undefined) {
      const { radius, duration } = catalog.effects.sticky
      const x = sx(shot.x), y = sy(shot.y)
      const color = shot.fuse < 0.45 && Math.floor(shot.fuse * 16) % 2 ? '#fffad4' : '#ff663e'
      ring(ctx, x, y, radius, color, 2, 24)
      ctx.fillStyle = '#41192c'
      ctx.fillRect(x-5, y-5, 10, 10)
      ctx.fillStyle = color
      ctx.fillRect(x-3, y-3, 6, 6)
      ctx.fillRect(x+2, y-8, Math.ceil(10 * shot.fuse / duration), 2)
      sparkle(ctx, x+2 + Math.ceil(10 * shot.fuse / duration), y-8, '#fff3a7')
      continue
    }
    if (shot.rain) {
      // An ember of the eruption: a ball of fire with its tail of sparks.
      const x = sx(shot.x), y = sy(shot.y)
      for (let i = 1; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#ff8a3d' : '#ffd27a'
        ctx.fillRect(x - 1 + ((i + Math.floor(t * 20)) % 3) - 1, y - 4 - i * 4, 2, 2)
      }
      ctx.fillStyle = '#41192c'
      ctx.fillRect(x - 5, y - 5, 10, 10)
      ctx.fillStyle = '#ff5a1e'
      ctx.fillRect(x - 4, y - 4, 8, 8)
      ctx.fillStyle = '#ffd27a'
      ctx.fillRect(x - 2, y - 2, 4, 4)
      continue
    }
    const img = images[attack.sprite]
    // A strip of frames animates with the clock of the game.
    const n = attack.frames || 1,
      w = img.width / n
    ctx.save()
    ctx.translate(sx(shot.x), sy(shot.y))
    if (shot.vx < 0) ctx.scale(-1, 1)
    if (shot.vy) ctx.rotate(-Math.atan2(shot.vy * tileHeight, Math.abs(shot.vx) * tileWidth))
    if (shot.burning) {
      // An ember that landed burns on the ledge.
      ctx.restore()
      const bx = sx(shot.x), by = sy(shot.y)
      for (let i = 0; i < 5; i++) {
        const h = 3 + ((Math.floor(t * 12) + i * 3) % 5)
        ctx.fillStyle = i % 2 ? '#ff9733' : '#ff5d5a'
        ctx.fillRect(bx - 7 + i * 3, by - h, 3, h)
        ctx.fillStyle = '#fff693'
        ctx.fillRect(bx - 6 + i * 3, by - 1, 1, 1)
      }
      continue
    }
    if ((shot.enemy && attack.trail !== false) || shot.thread) {
      ctx.fillStyle = glyphs[attack.effect]?.[0] ?? (shot.enemy ? '#ff526d' : threads[shot.thread])
      for (let i = 0; i < 3; i++) ctx.fillRect(-7 - i*4, i-2, 3, 4-i)
    }
    if (!shot.enemy) {
      // The drop of the llama shows its size and its form: a lob leans along its curve, a lance
      // is long and thin, and a burst carries a spark.
      const form = catalog.forms?.[shot.form]
      if (form?.pierce) ctx.scale(1.8, 0.7)
      if (form?.radius && Math.floor(t * 16) % 2) sparkle(ctx, -9, 0, '#ff9733')
      if (shot.size > 1) ctx.scale(shot.size, shot.size)
    }
    if (shot.thread === 'thorn') {
      ctx.fillStyle = '#1d3a24'
      ctx.fillRect(-6,-3,10,6)
      ctx.fillStyle = threads.thorn
      ctx.fillRect(-5,-2,9,4)
      ctx.fillStyle = '#efffd8'
      ctx.fillRect(-3,-1,10,2)
    } else if (shot.thread) {
      ctx.fillStyle = '#281338'
      ctx.fillRect(-4, -4, 8, 8)
      sparkle(ctx, 0, 0, threads[shot.thread])
      ctx.fillStyle = threads[shot.thread]
      ctx.fillRect(-2, -2, 4, 4)
      ctx.fillStyle = '#fffbdd'
      ctx.fillRect(-1, -1, 2, 2)
    } else ctx.drawImage(img, w * (Math.floor(t * (attack.fps || 12)) % n), 0, w, img.height, -Math.floor(w / 2), -Math.floor(img.height / 2), w, img.height)
    ctx.restore()
  }
  if (g.inside !== undefined) ctx.restore()
  if (Object.keys(glyphs).some(key => p[key] > 0)) ailments(ctx, p, sx(p.x), sy(p.y), catalog)
}

// The editor retains its larger drawing grid for accurate placement.
export function tile(ctx, type, x, y) {
  if (type === '#' || type === 'E') ctx.drawImage(images.cubo, 16, 51, 16, 17, x, y + 6, 40, 42)
  if (type === 'E') ctx.drawImage(images.enemigo, 0, 0, 26, 33, x + 3, y - 30, 32, 40)
  if (type === 'o') ctx.drawImage(images.monedo, 0, 0, 18, 16, x + 2, y + 9, 36, 32)
  if (type === '+') ctx.drawImage(images.corazon, x + 4, y + 11, 32, 28)
  if (type === 'C') ctx.drawImage(images.cofre, 30, 0, 30, 24, x, y + 10, 40, 32)
}

export function drawMap(ctx, rows, offset) {
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#211b41'
  ctx.fillRect(0, 0, 640, 800)
  for (let y = Math.floor(offset); y < offset + 17 && y < rows.length; y++) {
    const top = Math.round(750 - (y - offset) * 50)
    for (let x = 0; x < 16; x++) {
      ctx.strokeStyle = '#504573'
      ctx.strokeRect(x * 40, top, 40, 50)
      tile(ctx, rows[y][x], x * 40, top)
    }
  }
  if (!offset) ctx.drawImage(images.llamaroto, 0, 0, 26, 38, 1, 743, 39, 57)
}
