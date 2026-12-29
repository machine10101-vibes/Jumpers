import { LIMIT } from './terrain.js'
import { regions } from './world.js'

const size = 640
const projection = (n) => (0.5 + n / (2 * LIMIT)) * size
const world = (n) => (n - 0.5) * 2 * LIMIT
const colors = { player: '#ffffff', pad: '#45ffff', summit: '#ffd46a', visited: '#84f59c', sky: '#e298ff' }
const palettes = [
  [87, 150, 111], [197, 112, 61], [95, 158, 207],
  [185, 66, 81], [175, 98, 180], [100, 106, 175],
]

// Sample gameplay heights only when the map is opened. Shade the northwestern
// faces and draw four-metre contours to make both peaks and passes legible.
function relief(r, c, size = 1280) {
  const tint = palettes[r.stage]
  const pixels = c.createImageData(size, size)
  const row = new Float32Array(size)
  for (let j = 0; j < size; j++) {
    let prev
    for (let i = 0; i < size; i++) {
      const k = 4 * (j * size + i)
      const y = r.ground(world(i / size), world(j / size))
      const left = i ? prev : y,
        up = j ? row[i] : y
      const slope = ((y - left + y - up) * size) / (2 * LIMIT)
      const light = Math.min(1.45, Math.max(0.48, 0.85 + slope * 0.59))
      const level = Math.floor(y / 4)
      const contour = level !== Math.floor(left / 4) || level !== Math.floor(up / 4)
      const h = Math.max(0, (y + 19) / 54)
      const crest = Math.max(0, h - 0.76) * 214
      const line = contour
        ? level % 3
          ? 23
          : 46
        : i % (size / 8) === 0 || j % (size / 8) === 0
          ? 15
          : 0
      pixels.data[k] = (5 + h * tint[0] + crest) * light + line
      pixels.data[k + 1] = (23 + h * tint[1] + crest) * light + line
      pixels.data[k + 2] = (50 + h * tint[2] * 0.73 + crest) * light + line
      pixels.data[k + 3] = 255
      prev = row[i] = y
    }
  }
  const layer = document.createElement('canvas')
  layer.width = layer.height = size
  layer.getContext('2d').putImageData(pixels, 0, 0)
  return layer
}

export function chart(r, popup, resume, back) {
  const { stops, paths, skyways } = r.network
  const distance = p => Math.hypot(r.p.x - p.x, r.p.z - p.z)
  const nearest = stops.reduce((a, b) => distance(a) < distance(b) ? a : b)
  const caches = r.objects.filter(o => o.type === 'Cache')
  const summit = p => caches.find(o => !o.used && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 8)
  popup(
    regions[r.stage][0],
    `<div class="atlas">
    <div class="map-view">
      <canvas width="1280" height="1280" aria-label="Select a stop, drag to pan, pinch or scroll to zoom"></canvas>
      <div class="map-tools">
        <button data-zoom="out" aria-label="Zoom out">−</button>
        <button data-zoom="reset" aria-label="Reset terrain view">Fit</button>
        <button data-zoom="in" aria-label="Zoom in">+</button>
      </div>
    </div>
    <aside><div class="survey">Explored ${r.visited.size} / ${stops.length} stops</div>
    <div class="stop-detail" aria-live="polite"></div>
    <div class="key">${[
      ['pad', 'Trail & pad'],
      ['sky', 'Skyway'],
      ['summit', 'Free cache'],
      ['visited', 'Visited'],
    ]
      .map(([key, label]) => `<span style="--key:${colors[key]}">${label}</span>`)
      .join('')}</div>
    <p>Tap a stop to inspect its routes. Sprint on marked trails for +25% speed.
    New stops charge lightning. ${r.visited.size === stops.length ? 'Both upgrades earned.' :
      'Next upgrade at ' + (r.visited.size < 5 ? 5 : 9) + ' stops.'}</p></aside>
    </div>`,
    [
      ['Resume', resume, true],
      ['Back', back],
    ],
  )
  const canvas = document.querySelector('.atlas canvas')
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  // Retain the current region's height image only. Visits and cache icons
  // are drawn afresh whenever the map opens.
  const terrain = r.mapRelief ??= relief(r, ctx)
  let zoom = 1, left = 0, top = 0, stop = nearest
  const px = p => projection(p.x) * zoom - left
  const py = p => projection(p.z) * zoom - top
  const clamp = n => Math.max(0, Math.min(n, (zoom - 1) * size))
  function marker(p, color, shape, radius, angle = 0) {
    ctx.save()
    ctx.translate(px(p), py(p))
    ctx.rotate(angle)
    ctx.beginPath()
    if (shape === 'arrow') {
      ctx.moveTo(0, -radius)
      ctx.lineTo(radius * 0.74, radius * 0.82)
      ctx.lineTo(0, radius * 0.54)
      ctx.lineTo(-radius * 0.74, radius * 0.82)
      ctx.closePath()
    } else if (shape === 'ring') ctx.rect(-radius, -radius, 2 * radius, 2 * radius)
    else ctx.arc(0, 0, radius, 0, 2 * Math.PI)
    ctx.strokeStyle = '#0b1528'
    ctx.lineWidth = radius > 5 ? 6 : 3
    ctx.stroke()
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
  }
  const detail = document.querySelector('.stop-detail')
  const links = [...paths, ...skyways.filter(p => p.start === 8).map(p =>
    ({ ...p, sky: true, points: [stops[p.start], stops[p.end]] }))]
  function draw() {
    ctx.drawImage(terrain, -left, -top, size * zoom, size * zoom)
    for (const { start, end, points, sky } of links) {
      const active = start === stop.id || end === stop.id
      ctx.beginPath()
      for (const [i, p] of points.entries()) {
        if (i) ctx.lineTo(px(p), py(p))
        else ctx.moveTo(px(p), py(p))
      }
      if (sky) ctx.setLineDash([10, 7])
      ctx.lineWidth = active ? 9 : 6
      ctx.strokeStyle = '#061528bb'
      ctx.stroke()
      ctx.lineWidth = active ? 4 : 2
      ctx.strokeStyle = sky ? colors.sky : active ? colors.pad : '#a2cbd8bd'
      ctx.stroke()
      if (sky) ctx.setLineDash([])
    }
    for (const { p } of r.pads) marker(p, colors.pad, 'circle', 5)
    for (const { p } of r.skyways) marker(p, colors.sky, 'ring', 5, Math.PI / 4)
    ctx.font = '700 24px "Barlow Condensed", sans-serif'
    ctx.textAlign = 'center'
    for (const p of stops) {
      const tint = summit(p) ? colors.summit : r.visited.has(p.id) ? colors.visited : '#e2e8f7'
      if (p === stop) {
        ctx.beginPath()
        ctx.arc(px(p), py(p), 30, 0, Math.PI * 2)
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 2
        ctx.stroke()
      }
      marker(p, tint, 'circle', 10)
      const x = px(p), y = py(p) + (p.z > 0 ? 49 : -35)
      ctx.strokeStyle = '#091125'
      ctx.lineWidth = 6
      ctx.strokeText(p.name, x, y, 145)
      ctx.fillStyle = tint
      ctx.fillText(p.name, x, y, 145)
      if (summit(p) && r.visited.has(p.id)) marker(p, colors.visited, 'circle', 4)
    }
    marker(r.p, colors.player, 'arrow', 15, r.yaw)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'left'
    ctx.fillText('↑ N', 14, 30)
    const metres = zoom < 1.65 ? 50 : zoom < 3 ? 25 : 10
    ctx.fillRect(16, 613, (projection(metres) - projection(0)) * zoom, 4)
    ctx.fillText(metres + ' m', 16, 605)
  }
  function inspect(selected, focus = false) {
    stop = selected
    if (focus) {
      left = clamp(projection(stop.x) * zoom - size / 2)
      top = clamp(projection(stop.z) * zoom - size / 2)
    }
    draw()
    const exits = links.filter(p => p.start === stop.id || p.end === stop.id)
    const state = r.visited.has(stop.id) ? 'Visited' : 'Unvisited'
    detail.innerHTML = `<h3>${stop.name}</h3><div>${state} · ${Math.round(distance(stop))} m away ·
      ${Math.round(r.ground(stop.x, stop.z))} m elevation</div>
      <div class="connections">${exits.map(({ start, end, sky }) => {
        const p = stops[start === stop.id ? end : start]
        return `<button data-stop="${p.id}" class="${sky ? 'sky' : ''}">${p.name}</button>`
      }).join('')}</div>`
  }
  detail.onclick = e => {
    const id = e.target.closest('[data-stop]')?.dataset.stop
    if (id != null) inspect(stops[Number(id)], true)
  }
  // Anchor the world coordinate beneath the wheel or pinch midpoint.
  function move(factor, from, to = from) {
    const old = zoom
    zoom = Math.max(1, Math.min(4, old * factor))
    left = clamp((left + from.x) * zoom / old - to.x)
    top = clamp((top + from.y) * zoom / old - to.y)
    draw()
  }
  document.querySelector('.map-tools').onclick = e => {
    const mode = e.target.closest('[data-zoom]')?.dataset.zoom
    if (mode) move(mode === 'in' ? 1.5 : mode === 'out' ? 1 / 1.5 : 0, { x: px(stop), y: py(stop) }, { x: size / 2, y: size / 2 })
  }
  const point = e => {
    const rect = canvas.getBoundingClientRect()
    return { x: size * (e.clientX - rect.left) / rect.width, y: size * (e.clientY - rect.top) / rect.height }
  }
  canvas.onwheel = e => {
    e.preventDefault()
    move(Math.exp(-Math.sign(e.deltaY) * 0.2), point(e))
  }
  const fingers = new Map()
  let tap
  function gesture() {
    const [a, b] = fingers.values()
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) } : a
  }
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, point(e))
    tap = fingers.size === 1 ? point(e) : null
  }
  canvas.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return
    const before = gesture()
    fingers.set(e.pointerId, point(e))
    const after = gesture()
    if (tap && Math.hypot(after.x - tap.x, after.y - tap.y) < 7) return
    move(before.span ? after.span / before.span : 1, tap || before, after)
    tap = null
  }
  canvas.onpointerup = e => {
    if (!fingers.delete(e.pointerId) || !tap) return
    const d = p => Math.hypot(px(p) - tap.x, py(p) - tap.y)
    inspect(stops.reduce((a, b) => d(a) < d(b) ? a : b))
    tap = null
  }
  canvas.onpointercancel = canvas.onlostpointercapture = e => fingers.delete(e.pointerId)
  inspect(nearest)
}
