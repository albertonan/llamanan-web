// What makes the sky of each land its own: a landmark on the far horizon, the air that moves in
// front of it, and the event that sweeps the tower now and then. Painted on an integer grid like the
// rest of the scenery; the landmarks are drawn once and kept.
import { random } from './generator.js'
import { yarns } from './story.js'

const W = 672, H = 320, centre = W / 2
function box(c, color, x, y, w = 1, h = 1) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

// Each landmark fills a 672 × 320 layer, its foot on the bottom edge.
const painters = {
  // A great old tree with hanging vines and a lantern in its crown.
  jardin(c, rnd) {
    const x = centre + 55, foot = H
    for (let y = 0; y < 170; y++) {
      const w = 16 + Math.max(0, 30 - y) * 0.9 + Math.sin(y * 0.11) * 2
      box(c, '#1a2a26', x - w / 2 + Math.sin(y * 0.05) * 4, foot - y, w)
    }
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI - Math.PI, r = 40 + rnd() * 40
      const u = x + Math.cos(a) * r * 1.3, v = foot - 175 + Math.sin(a) * r * 0.55
      for (let k = 0; k < 4; k++) box(c, ['#1d3a2c', '#24473a', '#2d5844', '#1a3328'][k], u - 18 + k * 3, v + k * 3, 36 - k * 6, 14 - k * 2)
      if (i % 3 === 0) for (let j = 0; j < 20 + rnd() * 40; j++) box(c, '#2d5844', u + Math.sin(j * 0.3) * 2, v + 10 + j, 1, 1)
    }
    box(c, '#f0c88a', x + 30, foot - 200, 3, 4)
    box(c, '#f0c88a44', x + 27, foot - 203, 9, 10)
  },
  // A volcano with a forge in its flank, a lava river and smoke.
  caldera(c, rnd) {
    const x = centre - 40, foot = H
    for (let y = 0; y < 150; y++) {
      const w = 220 - y * 1.3
      box(c, '#24161a', x - w / 2, foot - y, w)
      if (y < 140) box(c, '#3a1d1c', x - w / 2, foot - y, 3)
    }
    box(c, '#ff7a2f', x - 22, foot - 152, 44, 3)
    box(c, '#ffc85a', x - 14, foot - 151, 28, 1)
    for (let y = 0; y < 148; y++) box(c, y % 9 < 5 ? '#e2593a' : '#ff9a3d', x + 6 + Math.sin(y * 0.09) * (10 + y * 0.12), foot - 150 + y, 3)
    // The door of the forge glows.
    box(c, '#120c10', x + 50, foot - 46, 18, 26)
    box(c, '#ff8a3d', x + 53, foot - 42, 12, 22)
  },
  // Ice peaks under the aurora, which is drawn alive in front.
  glaciar(c, rnd) {
    for (let i = 0; i < 6; i++) {
      const x = centre - 130 + i * 52 + rnd() * 20, h = 70 + rnd() * 90
      for (let y = 0; y < h; y++) {
        const w = (h - y) * 1.1
        box(c, '#203048', x - w / 2, H - y, w)
        box(c, '#7fa8c6', x - w / 2, H - y, Math.min(w, 3))
        if (y > h * 0.7) box(c, '#d6eef4', x - w / 2, H - y, w)
      }
    }
  },
  // A row of belltowers against the sky, each with its bell.
  pasarela(c, rnd) {
    for (let i = 0; i < 5; i++) {
      const x = centre - 112 + i * 56 + rnd() * 10, h = 90 + rnd() * 90, w = 22
      box(c, '#221c22', x - w / 2, H - h, w, h)
      for (let k = 0; k < h; k += 14) box(c, '#2e2529', x - w / 2, H - h + k, w, 2)
      box(c, '#161216', x - 8, H - h + 10, 16, 18)
      box(c, '#c99a3e', x - 5, H - h + 14, 10, 10)
      box(c, '#e5b54f', x - 6, H - h + 22, 12, 2)
      for (let k = 0; k < 14; k++) box(c, '#221c22', x - k, H - h - 14 + k, 2 * k + 1)
    }
  },
  // Giant candles and broken arches, a pale moon behind.
  santuario(c, rnd) {
    for (let j = -40; j <= 40; j++) box(c, '#c9c2b0', centre + 60 - Math.round(Math.sqrt(1600 - j * j)), 80 + j, 2 * Math.round(Math.sqrt(1600 - j * j)))
    for (let i = 0; i < 4; i++) {
      const x = centre - 150 + i * 100, h = 90 + rnd() * 50
      for (const d of [-1, 1]) box(c, '#14121e', x + d * 34 - 6, H - h, 12, h)
      for (let k = 0; k < 34; k++) box(c, '#14121e', x - 40 + k, H - h - Math.round(Math.sqrt(34 * 34 - (k - 17) ** 2 * 3.9)), 80 - 2 * k, 4)
    }
    for (let i = 0; i < 7; i++) {
      const x = centre - 126 + i * 40, h = 40 + rnd() * 70
      box(c, '#d9d2c0', x, H - h, 8, h)
      box(c, '#a69f8e', x + 6, H - h, 2, h)
      box(c, '#f2cf98', x + 3, H - h - 6, 2, 5)
    }
  },
  // The loom itself: a huge frame with the threads of the five towers across it.
  telar(c) {
    const x0 = centre - 112, x1 = centre + 112, top = 90
    box(c, '#3b2a22', x0, top, 14, H - top)
    box(c, '#3b2a22', x1 - 14, top, 14, H - top)
    box(c, '#4a3328', x0 - 10, top, x1 - x0 + 20, 12)
    box(c, '#4a3328', x0 - 10, top + 120, x1 - x0 + 20, 10)
    for (let i = 0; i < 28; i++) box(c, yarns[i % yarns.length], x0 + 18 + i * 7, top + 12, 2, 108)
  },
  // The Endless Tower: a spiral stair that climbs out of sight.
  infinita(c) {
    for (let y = H; y > -20; y -= 6) {
      const a = y * 0.045
      const x = centre + 40 + Math.sin(a) * 42
      box(c, Math.cos(a) > 0 ? '#2a1418' : '#1a0c10', x - 14, y, 28, 5)
    }
    box(c, '#1a0c10', centre + 35, 0, 10, H)
  },
}
const kept = new Map()
function landmark(name) {
  if (!kept.has(name)) {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const c = canvas.getContext('2d')
    painters[name]?.(c, random(name.length * 7919))
    kept.set(name, canvas)
  }
  return kept.get(name)
}

// The far landmark of the land underfoot, raised as the llama climbs away from the valley.
// It sinks faster than the sky and slower than the valley, and stops halfway so that its top stays
// in view all the way up.
export function horizon(c, name, lift, dx, dy) {
  if (!painters[name]) return
  c.globalAlpha = 0.85
  c.drawImage(landmark(name), Math.round(-dx * 0.4), Math.round(Math.min(lift * 420, 150) + dy * 0.38) - 100)
  c.globalAlpha = 1
}

// The air of each land, alive in front of the sky: fireflies, rising sparks, snow, a dusty sun,
// floating wisps, loose threads, ash.
export function air(c, name, t, seed) {
  const n = 36
  for (let i = 0; i < n; i++) {
    const r = ((i * 2654435761 + seed) >>> 0) / 4294967296
    const s = ((i * 40503 + seed * 7) >>> 0) % 997 / 997
    if (name === 'jardin') {
      const x = (r * W + Math.sin(t * 0.7 + i) * 14) % W, y = (s * H + Math.cos(t * 0.5 + i * 2) * 10) % H
      if (Math.sin(t * 2.4 + i * 1.7) > 0.2) box(c, '#e8f08a', x, y, 2, 2)
    } else if (name === 'caldera') {
      const y = H - ((t * (16 + s * 24) + s * H) % H), x = r * W + Math.sin(t * 2 + i) * 5
      box(c, i % 3 ? '#ff8a3d' : '#ffd27a', x, y, 1, 2)
    } else if (name === 'glaciar') {
      const y = (t * (14 + s * 20) + s * H) % H, x = (r * W + Math.sin(t + i) * 8 + t * 6) % W
      box(c, '#e8f4f8', x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2)
    } else if (name === 'pasarela') {
      if (i > 14) continue
      // Swallows cross the brass sky.
      const x = (t * (30 + s * 20) + r * W) % (W + 40) - 20, y = 40 + s * 160 + Math.sin(t * 3 + i) * 4
      const flap = Math.sin(t * 12 + i) > 0 ? 1 : 0
      box(c, '#1a1418', x - 3, y - flap, 3, 1)
      box(c, '#1a1418', x + 1, y - flap, 3, 1)
      box(c, '#1a1418', x, y, 1, 1)
    } else if (name === 'santuario') {
      if (i > 12) continue
      const x = (r * W + Math.sin(t * 0.4 + i) * 30) % W, y = H - ((t * 6 + s * H) % H)
      c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i)
      box(c, '#b9c8ff', x, y, 3, 5)
      box(c, '#b9c8ff', x + 1, y + 5, 1, 3)
      c.globalAlpha = 1
    } else if (name === 'telar') {
      if (i > 10) continue
      const x = (r * W + t * 12) % W, y = s * H
      for (let k = 0; k < 14; k++) box(c, yarns[i % yarns.length], x + k, y + Math.round(Math.sin(t * 3 + k * 0.5 + i) * 2), 1, 1)
    } else if (name === 'infinita') {
      const y = (t * (10 + s * 14) + s * H) % H, x = r * W + Math.sin(t + i) * 6
      box(c, i % 2 ? '#5a2a2a' : '#8a3a30', x, y, 1, 1)
    }
  }
}

// The aurora of the glacier, which waves in front of its peaks.
export function aurora(c, t, lift) {
  for (let band = 0; band < 3; band++) {
    c.globalAlpha = 0.16 - band * 0.04
    for (let x = 0; x < W; x += 3) {
      const y = 70 + band * 18 + Math.sin(x * 0.012 + t * 0.6 + band) * 22 + lift * 40
      box(c, ['#6ff0c0', '#5fc8e8', '#b08aff'][band], x, y, 3, 26 + Math.sin(x * 0.03 + t) * 8)
    }
  }
  c.globalAlpha = 1
}

// What an event looks like over the scene: the warning first, then the event.
export function omenSky(ctx, o, t, w, h) {
  if (!o?.phase) return
  const on = o.phase === 'on'
  const blink = Math.floor(t * 6) % 2
  if (o.kind === 'erupcion') {
    ctx.fillStyle = on ? '#ff5a1e33' : blink ? '#ff5a1e22' : '#00000000'
    ctx.fillRect(0, 0, w, h)
    if (!on) for (let i = 0; i < 12; i++) box(ctx, '#ff8a3d', (i * 23 + t * 40) % w, (t * 90 + i * 17) % 30, 1, 3)
  } else if (o.kind === 'ventisca') {
    ctx.globalAlpha = on ? 0.55 : 0.25
    const dir = o.round % 2 ? -1 : 1
    for (let i = 0; i < (on ? 70 : 20); i++) {
      const y = (i * 37) % h, x = (((i * 53 + t * 260 * dir) % w) + w) % w
      box(ctx, '#f0f8ff', x, y + Math.sin(t * 4 + i) * 2, on ? 6 : 3, 1)
    }
    if (on) {
      ctx.fillStyle = '#e8f4ff22'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.globalAlpha = 1
  } else if (o.kind === 'apagon') {
    // The candles gutter before they go out.
    if (!on && blink) {
      ctx.fillStyle = '#0006'
      ctx.fillRect(0, 0, w, h)
    }
  } else if (o.kind === 'campanada') {
    if (on) {
      const r = (o.last - o.left) * 260
      ctx.strokeStyle = '#e5b54f'
      ctx.globalAlpha = Math.max(0, 1 - r / 300)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(w / 2, -10, r, 0, Math.PI)
      ctx.stroke()
      ctx.globalAlpha = 1
    } else {
      // The bell swings in the corner.
      const a = Math.sin(t * 10) * 3
      box(ctx, '#c99a3e', w / 2 - 5 + a, 6, 10, 9)
      box(ctx, '#e5b54f', w / 2 - 7 + a, 14, 14, 2)
    }
  } else if (o.kind === 'polen') {
    ctx.globalAlpha = on ? 0.8 : 0.4
    for (let i = 0; i < 40; i++) box(ctx, i % 2 ? '#f4e27a' : '#fff6c8', (i * 61 + Math.sin(t + i) * 20) % w, (i * 29 + t * 30) % h, 2, 2)
    ctx.globalAlpha = 1
  }
}
