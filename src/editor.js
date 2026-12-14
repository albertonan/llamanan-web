import { example, validMap } from './level.js'
import { clamp } from './game.js'
import { drawMap, tile } from './render.js'
import { label, t } from './text.js'

export function createEditor(ctx, saved, save, dialog) {
  const canvas = ctx.canvas
  const get = (id) => document.getElementById(id)
  const tools = ['↕', '#', 'E', 'o', '+', 'C', '×']
  const history = []
  let rows = validMap(saved) ? saved : example()
  let offset = 0,
    selected = 0,
    drag
  const buttons = tools.map((type, i) => {
    const button = document.createElement('button')
    button.className = 'box'
    if (i === 0 || i === 6) button.textContent = type
    else {
      const icon = document.createElement('canvas')
      icon.width = icon.height = 60
      const pen = icon.getContext('2d')
      pen.imageSmoothingEnabled = false
      tile(pen, type, 10, type === 'E' ? 28 : 5)
      button.append(icon)
    }
    button.onclick = () => {
      selected = i
      draw()
    }
    get('palette').append(button)
    return button
  })

  function draw() {
    drawMap(ctx, rows, offset)
    buttons.forEach((b, i) => {
      label(b, t.draw[i])
      b.setAttribute('aria-pressed', selected === i)
    })
    get('tool').textContent = t.draw[selected] + ' · ' + Math.floor(offset)
    get('undo').disabled = !history.length
  }

  function record(before) {
    if (before.join('') === rows.join('')) return
    history.push(before)
    if (history.length > 50) history.shift()
    save(rows)
    draw()
  }
  get('undo').onclick = () => {
    rows = history.pop()
    save(rows)
    draw()
  }
  get('reset').onclick = () =>
    dialog(t.reset, '<p>' + t.replace + '</p>', [
      [
        t.reset,
        () => {
          const before = rows
          rows = example()
          offset = 0
          record(before)
          draw()
        },
      ],
      [t.cancel],
    ])
  get('editorHelp').onclick = () => dialog(t.help, '<p>' + t.instructions + '</p>', [[t.editor]])
  const active = () => !get('editor').hidden && !get('stage').hidden
  function scroll(y) {
    offset = clamp(y, 0, rows.length - 16)
    draw()
  }
  canvas.onwheel = (e) => {
    if (!active()) return
    e.preventDefault()
    scroll(offset - Math.sign(e.deltaY) * 2)
  }
  function paint(e) {
    const rect = canvas.getBoundingClientRect()
    if (!selected) return scroll(drag.offset + ((e.clientY - drag.top) * 16) / rect.height)
    const x = Math.floor(((e.clientX - rect.left) * 16) / rect.width)
    const y = Math.floor(offset + ((rect.bottom - e.clientY) * 16) / rect.height)
    if (x < 0 || x >= 16 || !rows[y] || rows[y][x] === 'C') return
    const type = selected === 6 ? '.' : tools[selected]
    if (type === 'C') rows = rows.map((row) => row.replace('C', '.'))
    rows[y] = rows[y].slice(0, x) + type + rows[y].slice(x + 1)
    draw()
  }
  canvas.onpointerdown = (e) => {
    if (!active() || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { top: e.clientY, offset, before: rows.slice(), id: e.pointerId }
    paint(e)
  }
  canvas.onpointermove = (e) => {
    if (drag?.id === e.pointerId) paint(e)
  }
  canvas.onlostpointercapture = (e) => {
    if (drag?.id !== e.pointerId) return
    record(drag.before)
    drag = null
  }
  return { draw, map: () => rows }
}
