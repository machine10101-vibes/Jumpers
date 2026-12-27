import { LIMIT } from './terrain.js'
import { regions } from './world.js'

const size = 640
const projection = (n) => (0.5 + n / (2 * LIMIT)) * size
const world = (n) => (n - 0.5) * 2 * LIMIT
const colors = { player: '#ffffff', pad: '#45ffff' }

// Sample gameplay heights only when the map is opened. Shade the northwestern
// faces and draw four-metre contours to make both peaks and passes legible.
function relief(r, c, size = 1280) {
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
      pixels.data[k] = (9 + h * h * 86) * light + line
      pixels.data[k + 1] = (19 + h * 111) * light + line
      pixels.data[k + 2] = (39 + h * 99) * light + line
      pixels.data[k + 3] = 255
      prev = row[i] = y
    }
  }
  return pixels
}

export function chart(r, popup, resume, back) {
  popup(
    regions[r.stage][0],
    `<div class="atlas">
    <canvas width="1280" height="1280" aria-label="Terrain contours, launch pads and current position"></canvas>
    <aside><strong>Stage map</strong>
    <div class="altitude">Valley <i></i> Summit</div>
    <div class="key">${[
      ['player', 'You'],
      ['pad', 'Launch pad'],
    ]
      .map(([key, label]) => `<span style="--key:${colors[key]}">${label}</span>`)
      .join('')}</div>
    <p>Each contour marks 4 m of elevation. Closely spaced lines show steep climbs.</p></aside>
    </div>`,
    [
      ['Resume', resume, true],
      ['Back', back],
    ],
  )
  const canvas = document.querySelector('.atlas canvas')
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  const terrain = relief(r, ctx)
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
  ctx.putImageData(terrain, 0, 0)
  for (const { p } of r.pads) marker(p, colors.pad, 'circle', 6)
  marker(r.p, colors.player, 'arrow', 17, r.yaw)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 21px "Barlow Condensed", sans-serif'
  ctx.fillText('↑ N', 14, 30)
  ctx.fillRect(16, 613, projection(50) - projection(0), 4)
  ctx.fillText('50 m', 16, 605)
}
