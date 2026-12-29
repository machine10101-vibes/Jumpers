import { LIMIT } from './terrain.js'
import { regions } from './world.js'

const size = 640
const projection = (n) => (0.5 + n / (2 * LIMIT)) * size
const world = (n) => (n - 0.5) * 2 * LIMIT
const colors = { player: '#ffffff', pad: '#45ffff', summit: '#ffd46a', visited: '#84f59c' }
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
      const light = Math.min(1.4, Math.max(0.42, 1 + ((y - left + y - up) * 1.9 * size) / 640))
      const level = Math.floor(y / 4)
      const contour = level !== Math.floor(left / 4) || level !== Math.floor(up / 4)
      const h = Math.max(0, (y + 20) / 56)
      const line = contour
        ? level % 3
          ? 34
          : 61
        : i % (size / 8) === 0 || j % (size / 8) === 0
          ? 15
          : 0
      pixels.data[k] = (8 + h * tint[0]) * light + line
      pixels.data[k + 1] = (16 + h * tint[1]) * light + line
      pixels.data[k + 2] = (32 + h * tint[2]) * light + line
      pixels.data[k + 3] = 255
      prev = row[i] = y
    }
  }
  return pixels
}

export function chart(r, popup, resume, back) {
  const { stops, paths } = r.network
  const distance = p => Math.hypot(r.p.x - p.x, r.p.z - p.z)
  const nearest = stops.reduce((a, b) => distance(a) < distance(b) ? a : b)
  const caches = r.objects.filter(o => o.type === 'Cache')
  const summit = p => caches.find(o => !o.used && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 8)
  popup(
    regions[r.stage][0],
    `<div class="atlas">
    <canvas width="1280" height="1280" aria-label="Select a stop to inspect connecting trails"></canvas>
    <aside><div class="survey">Explored ${r.visited.size} / ${stops.length} stops</div>
    <div class="stop-detail" aria-live="polite"></div>
    <div class="key">${[
      ['player', 'You'],
      ['pad', 'Launch pad'],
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
  function marker(p, color, shape, radius, angle = 0) {
    ctx.save()
    ctx.translate(projection(p.x), projection(p.z))
    ctx.rotate(angle)
    ctx.beginPath()
    if (shape === 'arrow') {
      ctx.moveTo(0, -radius)
      ctx.lineTo(radius * 0.74, radius * 0.82)
      ctx.lineTo(0, radius * 0.54)
      ctx.lineTo(-radius * 0.74, radius * 0.82)
      ctx.closePath()
    } else ctx.arc(0, 0, radius, 0, 2 * Math.PI)
    ctx.strokeStyle = '#0b1528'
    ctx.lineWidth = radius > 5 ? 6 : 3
    ctx.stroke()
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
  }
  const detail = document.querySelector('.stop-detail')
  function inspect(stop) {
    const links = []
    ctx.putImageData(terrain, 0, 0)
    for (const path of paths) {
      const { start, end, points } = path
      const active = start === stop.id || end === stop.id
      if (active) links.push(stops[start === stop.id ? end : start])
      ctx.beginPath()
      for (const [i, p] of points.entries()) {
        if (i) ctx.lineTo(projection(p.x), projection(p.z))
        else ctx.moveTo(projection(p.x), projection(p.z))
      }
      ctx.lineWidth = active ? 9 : 6
      ctx.strokeStyle = '#061528bb'
      ctx.stroke()
      ctx.lineWidth = active ? 4 : 2
      ctx.strokeStyle = active ? colors.pad : '#a2cbd8bd'
      ctx.stroke()
    }
    for (const { p } of r.pads) marker(p, colors.pad, 'circle', 5)
    ctx.font = '700 21px "Barlow Condensed", sans-serif'
    ctx.textAlign = 'center'
    for (const p of stops) {
      const tint = summit(p) ? colors.summit : r.visited.has(p.id) ? colors.visited : '#e2e8f7'
      if (p === stop) {
        ctx.beginPath()
        ctx.arc(projection(p.x), projection(p.z), 30, 0, Math.PI * 2)
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 2
        ctx.stroke()
      }
      marker(p, tint, 'circle', 10)
      const x = projection(p.x), y = projection(p.z) + (p.z > 0 ? 48 : -35)
      ctx.strokeStyle = '#091125'
      ctx.lineWidth = 6
      ctx.strokeText(p.name, x, y)
      ctx.fillStyle = tint
      ctx.fillText(p.name, x, y)
      if (summit(p) && r.visited.has(p.id)) marker(p, colors.visited, 'circle', 4)
    }
    marker(r.p, colors.player, 'arrow', 15, r.yaw)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'left'
    ctx.fillText('↑ N', 14, 30)
    ctx.fillRect(16, 613, projection(50) - projection(0), 4)
    ctx.fillText('50 m', 16, 605)
    const state = r.visited.has(stop.id) ? 'Visited' : 'Unvisited'
    detail.innerHTML = `<h3>${stop.name}</h3><div>${state} · ${Math.round(distance(stop))} m away ·
      ${Math.round(r.ground(stop.x, stop.z))} m elevation</div>
      <div class="connections">${links.map(p => `<button data-stop="${p.id}">${p.name}</button>`).join('')}</div>`
  }
  detail.onclick = e => {
    const id = e.target.closest('[data-stop]')?.dataset.stop
    if (id != null) inspect(stops[Number(id)])
  }
  canvas.onclick = e => {
    const rect = canvas.getBoundingClientRect()
    const x = world((e.clientX - rect.left) / rect.width)
    const z = world((e.clientY - rect.top) / rect.height)
    const d = p => Math.hypot(p.x - x, p.z - z)
    inspect(stops.reduce((a, b) => d(a) < d(b) ? a : b))
  }
  inspect(nearest)
}
