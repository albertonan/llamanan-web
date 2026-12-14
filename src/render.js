import { prepareBackdrop, drawBackdrop } from './parallax.js'
import { content, clipFrame, clipSheet, textures, tileStyle } from './content.js'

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
  sprite(ctx, name, center - w / 2, feet - h + (clip.drop || 0), sheet.columns, sheet.rows, clipFrame(clip, time), row)
}

function sparkle(ctx, x, y, color) {
  ctx.fillStyle = color
  ctx.fillRect(x - 2, y, 5, 1)
  ctx.fillRect(x, y - 2, 1, 5)
  ctx.fillStyle = '#fffbea'
  ctx.fillRect(x, y, 1, 1)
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

function backdrop(ctx, g) {
  drawBackdrop(ctx, backdrops[g.background], g)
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
  if (g.chest) {
    const x = sx(g.chest.x),
      y = sy(g.chest.y - (g.custom ? 0 : catalog.levels[g.levelId].chestOffset || 0))
    const open = g.coins >= g.goal
    sprite(ctx, 'cofre', x - 15, y - 24, 2, 1, +open)
    if (open) sparkle(ctx, x + 6, y - 27 + Math.round(Math.sin(t * 5) * 2), '#70dcff')
  }
  // Offers of a shop bob in place. The two of a shop are one choice: a dotted line joins them, and
  // the one not being bought fades while the llama stands on the other.
  const rows = images.poderes ? images.poderes.height / 20 : 1
  for (const pick of g.picks || []) {
    const x = sx(pick.x),
      y = sy(pick.y) + Math.round(Math.sin(t * 3 + pick.x) * 2)
    if (y < -12 || y > 334) continue
    const rival = g.picks.find((o) => o.tramo === pick.tramo && o !== pick)
    if (rival && pick.x < rival.x) {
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
    ctx.globalAlpha = fading ? (Math.floor(t * 12) % 2 ? 0.25 : 1 - 0.6 * fading) : 1
    const power = catalog.powers?.[pick.power]
    if (power) sprite(ctx, 'poderes', x - 10, y - 12, 6, rows, Math.floor(t * 7) % 6, power.row)
    else sprite(ctx, 'corazon', x - 8, y - 9)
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
      ctx.fillRect(sx(g.picked.other.x) + Math.round(Math.cos(a) * r), sy(g.picked.other.y) - 2 + Math.round(Math.sin(a) * r), 2, 2)
    }
  }
  const burst = g.picked && t - g.picked.at
  if (burst >= 0 && burst < 0.4) {
    const r = 4 + Math.round(burst * 60)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + burst * 4
      sparkle(ctx, sx(g.picked.x) + Math.round(Math.cos(a) * r), sy(g.picked.y) - 4 + Math.round(Math.sin(a) * r), i % 2 ? '#ffd143' : '#c3f5ff')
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
  for (const e of g.enemies) {
    const x = sx(e.x),
      y = sy(e.y)
    if (y < 0 || y > height + 40 || x < -10 || x > width + 10) continue
    const def = catalog.enemies[e.type]
    const skin = catalog.skins[def.skin]
    if (e.hit > 0 && !(Math.floor(t * 24) % 2)) continue
    const [action, time] = pose(e, e.aim ? 'attack' : 'run', e.aim ? def.windup - e.aim : t, t, skin)
    actor(ctx, skin, e, action, time, x, y)
    if (e.aim > 0 && e.aim < 0.2) sparkle(ctx, x + e.facing * 8, y - 22, '#ff9733')
  }
  if (b) {
    const def = catalog.bosses[b.type]
    const x = sx(b.x),
      y = sy(b.y)
    if (b.hit <= 0 || Math.floor(t * 24) % 2) actor(ctx, catalog.skins[def.skin], b, 'run', t, x, y)
    // Gold glint on the exposed side when the llama is behind the boss.
    if ((p.x - b.x) * b.dir < 0 && Math.floor(t * 4) % 2) sparkle(ctx, x - b.dir * 16, y - 21, '#ffd143')
    bossHealth(ctx, b, b.max ?? def.health)
  }
  const llama = catalog.skins[catalog.heroes[g.hero].skin]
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
  // Price tags go over the llama, so that they read while it stands on the offer to buy it.
  for (const pick of g.picks || []) {
    const x = sx(pick.x),
      y = sy(pick.y)
    if (y < -12 || y > 350) continue
    const lives = pick.pay === 'lives'
    tag(ctx, x, y - 24, pick.price, lives, lives ? p.hp > pick.price : g.coins >= pick.price)
    if (pick.hold > 0) {
      const done = Math.min(1, pick.hold / catalog.shop.hold)
      ctx.fillStyle = '#170f2d'
      ctx.fillRect(x - 11, y + 10, 22, 4)
      ctx.fillStyle = '#fff693'
      ctx.fillRect(x - 10, y + 11, Math.round(20 * done), 2)
    }
  }
  for (const shot of g.shots) {
    const attack = catalog.attacks[shot.type || (shot.enemy ? 'blade' : 'drop')]
    const img = images[attack.sprite]
    // A strip of frames animates with the clock of the game.
    const n = attack.frames || 1,
      w = img.width / n
    ctx.save()
    ctx.translate(sx(shot.x), sy(shot.y))
    if (shot.vx < 0) ctx.scale(-1, 1)
    ctx.drawImage(img, w * (Math.floor(t * (attack.fps || 12)) % n), 0, w, img.height, -Math.floor(w / 2), -Math.floor(img.height / 2), w, img.height)
    ctx.restore()
  }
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
