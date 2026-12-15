// Cut the silhouette in the local coordinates of a right-facing animation
// cell. Cache the result so the same tears follow every pose and its mirror.
const cache = new Map()
export function wornFrame(image, type, col, row, w, h, fraction) {
  const wear = Math.round(fraction * 100)
  const key = [type, col, row, wear].join('/')
  if (cache.has(key)) return cache.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  if (row % 2) {
    c.translate(w, 0)
    c.scale(-1, 1)
  }
  c.drawImage(image, col*w, (row - row%2)*h, w, h, 0, 0, w, h)
  c.globalCompositeOperation = 'source-atop'
  const ink = '#21142f'
  const paint = (x, y, width, height, color) => {
    c.fillStyle = color
    c.fillRect(x, y, width, height)
  }
  const chip = (x, y, width, height) => c.clearRect(x, y, width, height)
  // Scorching accumulates between the larger breaks on tougher variants.
  paint(0, 0, w, h, 'rgba(95,21,45,' + fraction * 0.32 + ')')
  function split(x, y, steps) {
    for (const [i, dx] of steps.entries()) {
      if (i >= Math.ceil(fraction * steps.length * 1.65)) break
      paint(x + dx + 1, y + i, 2, 1, '#ffb46b')
      paint(x + dx, y + i, 2, 1, ink)
    }
  }
  if (type === 'E') {
    // The plume shears off. A second blow takes the shield down to
    // the straps and dents the visor, leaving the eyes and tell intact.
    c.translate(0, row >= 2 ? col - 1 : col % 2)
    chip(0, 0, 8 + Math.round(6*fraction), 7)
    chip(0, 0, 7, 10)
    chip(0, 0, 16, 5)
    paint(11, 6, 5, 1, '#ffc65c')
    split(9, 18, [0, -1, -2, -2, -1, 0, -1, -2, -3, -3, -4, -5])
    if (wear >= 75) {
      chip(0, 17, 5, 16)
      chip(0, 21, 7, 11)
      chip(0, 24, 9, 5)
      paint(7, 21, 6, 6, ink)
      paint(8, 22, 4, 3, '#92516a')
      paint(9, 22, 3, 1, '#ffb46b')
      paint(9, 26, 4, 3, '#3a294e')
      split(14, 6, [0, -1, -2, -1, -1, -2, -3])
      chip(9, 6, 5, 2)
    }
  } else if (type === 'S') {
    // Missing ice spines, then an open, hollow spiral. The eyes and
    // the closed-shell animation stay legible during the charge.
    const shift = row >= 2 && (col === 2 || col === 3) ? 2 : 0
    c.translate(shift, 0)
    chip(0, 0, 13, 7)
    chip(0, 0, 15, 5)
    split(13, 6, [0,-1,-2,-1,0,1,1,0,-1,-2,-1,0,-1,-2,-3])
    if (wear >= 75) {
      chip(0, 0, 22, 7)
      chip(0, 5, 7, 6)
      paint(7, 10, 10, 8, '#ffac54')
      paint(6, 12, 12, 5, ink)
      paint(8, 10, 8, 8, ink)
      paint(9, 15, 5, 2, '#a02b50')
      split(18, 12, [0,1,2,2,3,4,5])
    }
  } else if (type === 'H') {
    chip(0, 0, 23, 7)
    chip(0, 5, 12, 6)
    chip(3, 12, 4, 4)
    paint(9, 7, 12, 2, '#281334')
    split(11, 7, [0,1,0,-1,-1,-2,-3,-4,-3,-4,-5,-5])
    chip(0, 23, 7, 12)
    chip(8, 27, 4, 9)
  } else if (type === 'B') {
    chip(0, 0, 13, 7)
    chip(0, 10, 6, 4)
    split(9, 8, [0,-1,0,0,-1,-2])
  } else if (type === 'M') {
    chip(0, 0, 4, 22)
    chip(6, 4, 3, 12)
    chip(29, 6, 3, 10)
  }
  if (cache.size >= 640) cache.clear()
  cache.set(key, canvas)
  return canvas
}
