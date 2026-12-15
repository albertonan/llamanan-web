// The backdrop is 272 × 340 native pixels, with 8 px of overscan on each side.
// Absolute positions avoid drift on turns, pauses and saved-game restores.
export function layerOffsets({ player, camera, width, boss }) {
  const x = (Math.min(1, Math.max(0, player.x / width)) - 0.5) * 16
  const lift = player.y - camera - (boss ? 1 : 0)
  return {
    wallX: -8 - Math.round(x),
    wallY: -16 + Math.round((camera * 20) / 3 + lift * 1.2),
    valleyX: -8 - Math.round(x * 0.45),
    valleyY: -16 + Math.round(Math.min(camera * 0.9, 112) + lift * 0.5),
    skyX: -8 - Math.round(x * 0.18),
    skyY: -16 + Math.round(Math.min(camera * 0.32, 60) + lift * 0.2),
  }
}

function surface(image) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  return ctx
}

// Extract the view through each opening once at load time. Extend the outer
// pixels behind the masonry so a pan never exposes a duplicate window frame.
function strip(ctx, image, x, y, w, h) {
  ctx.drawImage(image, x, y, w, h, x, y, w, h)
  ctx.drawImage(image, x, y, 1, h, x - 8, y, 8, h)
  ctx.drawImage(image, x + w - 1, y, 1, h, x + w, y, 8, h)
}

function tower(image, wall) {
  const sky = surface(image)
  sky.fillStyle = '#393668'
  sky.fillRect(0, 0, image.width, 92)
  sky.fillStyle = '#443d74'
  sky.fillRect(0, 92, image.width, image.height - 92)
  sky.fillStyle = '#7061a0'
  for (let i = 0; i < 60; i++) sky.fillRect((i * 73) % 272, 1 + ((i * 47) % 175), 1, 1)

  const valley = surface(image)
  valley.fillStyle = '#282345'
  valley.fillRect(0, 266, image.width, image.height - 266)
  for (const x of [63, 160]) {
    // Stepped tops of the two arches, then the straight jambs down to the sill.
    for (let y = 66; y < 91; y++) {
      const half = Math.round(Math.sqrt(25 ** 2 - (90 - y) ** 2))
      wall.clearRect(x + 24 - half, y, half * 2, 1)
    }
    wall.clearRect(x, 91, 49, 176)
    strip(sky, image, x, 92, 49, 28)
    strip(valley, image, x, 120, 49, 146)
  }
  // Dark mortar at the joint between consecutive storeys.
  wall.fillStyle = '#19132a'
  wall.fillRect(0, 0, image.width, 1)

  return { sky: sky.canvas, valley: valley.canvas, repeat: true }
}

function summit(image, wall) {
  const sky = surface(image)
  sky.fillStyle = '#190b29'
  sky.fillRect(0, 0, image.width, image.height)
  // Trace the inner edge of the large arch in cima.png, leaving the pillars
  // and parapet on the near plane while the red moon stays in the distance.
  const edge = [
    [19, 105],
    [24, 93],
    [34, 78],
    [47, 63],
    [60, 56],
    [75, 50],
    [90, 47],
    [139, 47],
    [145, 43],
    [230, 43],
  ]
  for (let i = 1; i < edge.length; i++) {
    const [top, start] = edge[i - 1]
    const [bottom, end] = edge[i]
    for (let y = top; y < bottom; y++) {
      const x = Math.round(start + ((end - start) * (y - top)) / (bottom - top))
      wall.clearRect(x, y, image.width - 2 * x, 1)
      strip(sky, image, x, y, image.width - 2 * x, 1)
    }
  }
  return { sky: sky.canvas }
}

export function prepareBackdrop(name, image) {
  const wall = surface(image)
  wall.drawImage(image, 0, 0)
  const split = { torre: tower, cima: summit }[name]
  return { wall: wall.canvas, ...split?.(image, wall) }
}

export function drawBackdrop(ctx, layers, game) {
  const { wall, sky, valley, repeat } = layers
  const { wallX, wallY, skyX, skyY, valleyX, valleyY } = layerOffsets(game)
  if (sky) {
    // The sky can move down past the top of the viewport at altitude.
    if (skyY > 0) ctx.drawImage(sky, 0, 0, sky.width, 1, skyX, 0, sky.width, skyY)
    ctx.drawImage(sky, skyX, skyY)
  }
  if (valley) ctx.drawImage(valley, valleyX, valleyY)
  if (repeat) {
    const y = wallY % wall.height
    ctx.drawImage(wall, wallX, y)
    if (y > 0) ctx.drawImage(wall, wallX, y - wall.height)
  } else {
    ctx.drawImage(wall, wallX, Math.max(ctx.canvas.height - wall.height, Math.min(0, wallY)))
  }
}
