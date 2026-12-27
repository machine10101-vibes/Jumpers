import { clearPath } from './terrain.js'
import { tau } from './models.js'
import { regions } from './world.js'
import { lords } from './foes.js'
import { items, tierNames, gear } from './rules.js'
import { icon } from './icons.js'
export const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((x) => String(x).padStart(2, '0')).join(':')
const meter = (fraction, text = '') =>
  '<i><u style="width:' +
  Math.min(100, Math.max(0, fraction * 100)) +
  '%"></u><span>' +
  text +
  '</span></i>'
export function draw(r) {
  const { ctx: c, cam, p, $, stats, boss, stage, t } = r,
    w = c.canvas.width,
    h = c.canvas.height,
    s = Math.max(0.7, Math.min(w / 1100, h / 619)),
    moon = stage === 5
  const html = (id, str) => {
    let el = $(id)
    if (el._value !== str) {
      el.innerHTML = str
      el._value = str
    }
  }

  html('gold', '<b>$</b><span>' + r.gold + '</span>')
  html(
    'squad',
    r.drones
      .map(
        (d) =>
          '<div>' +
          icon(d.healer ? 'plus' : 'cross') +
          '<span>' +
          (d.healer ? 'Healing' : 'Gunner') +
          ' drone</span></div>',
      )
      .join(''),
  )
  const band = Math.min(6, Math.floor(stats.pressure))
  const hues = ['#489b2f', '#9b9528', '#c0771e', '#af3726', '#ab183d', '#7a2372', '#54227d']
  html(
    'clock',
    '<div class="time"><span>' +
      (moon ? 'Moon' : 'Stage ' + (stage + 1)) +
      '</span>' +
      icon(['easy', 'medium', 'hard'][r.mode]) +
      '<b>' +
      clock(t) +
      '<sup>.' +
      String(Math.floor((t % 1) * 10)) +
      '</sup></b></div><div class="scale"><span style="background:' +
      hues[band] +
      '">' +
      tierNames[band] +
      '</span><span style="background:' +
      hues[Math.min(6, band + 1)] +
      '">' +
      (band === 6 ? 'Lv. ' + stats.level : tierNames[band + 1]) +
      '</span><em style="left:' +
      Math.round((stats.pressure % 1) * 49) +
      '%"></em></div>',
  )
  let tasks = moon
    ? ['Defeat the Regent']
    : r.charged
      ? ['Use the charged gate']
      : !boss
        ? stage === 4
          ? ['Alignment · ' + (r.planet ? 'Planet' : 'Moon'), 'Activate the gate']
          : ['Find the teleporter']
        : [
            (r.inside ? 'Charge the gate' : 'Enter the dome') + ' (' + Math.floor(r.charge) + '%)',
            'Defeat the boss',
          ]
  html(
    'objective',
    '<strong>Objectives</strong>' +
      tasks
        .map(
          (task, i) =>
            '<div class="' +
            (i === 0 && boss && !r.charged && !moon ? 'charge' : '') +
            '"><i>' +
            (!moon && boss && !r.charged && (i === 0 ? r.charge >= 100 : boss.hp <= 0) ? '✓' : '') +
            '</i>' +
            task +
            '</div>',
        )
        .join(''),
  )
  const threat = r.incoming()
  const state = (style, title, hint) =>
    '<b class="' + style + '">' + title + '</b><span>' + hint + '</span>'
  let status = ''
  if (threat) {
    const lane = threat.kind === 'rail'
    status = state('danger', lane ? 'Sidestep' : 'Jump or dodge',
      ({ rail: 'Rail', slam: 'Slam', bite: 'Bite', mortar: 'Mortar' })[threat.kind] +
      ' · ' + (Math.ceil(threat.seconds * 10) / 10).toFixed(1) + 's')
  } else if (r.flash > 0) status = state('danger', '−' + r.lastLoss + ' HP', 'Hit taken')
  else if (t - r.lastPerfect < 1.2) status = state('ready', 'Perfect evade', '30% utility cooldown refunded')
  else if (r.streak) status = state('momentum', r.streak + '× momentum',
    (5 - r.streak % 5) + ' to bounty · ' + Math.ceil(r.streakTimer) + 's')
  else if (r.cast && !r.cast.released && r.cast.i !== 0)
    status = state('aiming', 'Aiming', (r.cast.i === 4 ? gear[r.activeGear] : r.k.skills[r.cast.i])[0])
  html('combat-state', status)
  $('boss').hidden = !boss || boss.hp <= 0
  if (boss)
    html(
      'boss',
      meter(boss.hp / boss.max, Math.max(0, Math.ceil(boss.hp)) + ' / ' + boss.max) +
        lords[stage] +
        '<small>' +
        (boss.cue
          ? { rail: 'RAIL BEAM', fan: 'VOLLEY', slam: 'GROUND BREAK' }[boss.cue.kind] +
            (boss.cue.locked ? '  ·  LOCKED' : '  ·  AIMING')
          : regions[stage][0]) +
        '</small>',
    )
  html(
    'vitals',
    r.k.name +
      ' &nbsp; Lv. ' +
      r.level +
      '<b>' +
      (r.stealth > 0
        ? 'Cloaked'
        : r.boost > 0
          ? 'Overclock'
          : r.slow > 0
            ? 'Chilled'
            : r.burn > 0
              ? 'Burning'
              : r.swap
                ? 'Siege'
                : gear[r.activeGear][0]) +
      '</b>' +
      meter(r.hp / r.max, Math.ceil(r.hp) + ' / ' + r.max) +
      meter(r.xp / r.need),
  )
  html(
    'bag',
    r.inv
      .map((n, i) => (n ? '<div>' + icon(items[i][2]) + '<b>×' + n + '</b></div>' : ''))
      .join(''),
  )
  let obj = r.near()
  html(
    'prompt',
    obj && !(obj.type === 'Gate' && (moon || (boss && !r.charged)))
      ? (r.touch ? 'USE' : '[ E ]') + ' &nbsp; ' + r.action(obj)
      : '',
  )
  html('feed', r.log.map((l) => l.text).join('<br>'))
  let age = t - r.started
  html(
    'intro',
    age < 2.65 && !boss
      ? '<small>' +
          (moon
            ? 'FINAL ENCOUNTER'
            : 'STAGE 0' + (stage + 1) + ' &nbsp; / &nbsp; LOOP ' + (r.loops + 1)) +
          '</small>' +
          regions[stage][0]
      : '',
  )
  $('intro').style.opacity = Math.min(1, 2.65 - age)
  r.labels.forEach((el, i) => {
    const cd = r.cd[i]
    const str = !i || cd <= 0 ? '' : cd >= 1 ? String(Math.ceil(cd)) : (Math.ceil(cd * 10) / 10).toFixed(1)
    if (str !== el.textContent) el.textContent = str
    const button = el.parentElement
    button?.classList?.toggle('cooling', cd > 0)
    button?.classList?.toggle('ready', cd <= 0)
    if (i && cd > 0) {
      const duration = (i === 4 ? gear[r.activeGear] : r.k.skills[i])[3]
      el.style?.setProperty('--remaining', Math.ceil(100 * cd / duration) + '%')
    }
  })
  c.clearRect(0, 0, w, h)
  function project(point, y = 0) {
    let q = point.clone()
    q.y += y
    q.project(cam)
    if (q.z > 1 || q.z < -1 || Math.abs(q.x) > 1.02 || Math.abs(q.y) > 1.02) return null
    return [((q.x + 1) * w) / 2, ((1 - q.y) * h) / 2]
  }
  function text(x, y, str, col, size = 15) {
    c.textAlign = 'center'
    c.font = '700 ' + size * s + 'px "Barlow Condensed",sans-serif'
    c.lineWidth = 3 * s
    c.strokeStyle = '#10152bcd'
    c.strokeText(str, x, y)
    c.fillStyle = col
    c.fillText(str, x, y)
  }
  for (let o of r.objects) {
    if (o.used || o.type === 'Gate' || o.type === 'Prong') continue
    let d = p.distanceTo(o.p)
    if (o.type === 'Launch' || o.type === 'Cache') {
      const lift = o.type === 'Launch'
      if (d > (lift ? 25 : 39) || d < 3) continue
      const q = project(o.p, lift ? 3.1 : 4.8)
      if (q && clearPath(p, o.p, stage, 2, lift ? 3 : 5))
        text(...q, lift ? '↑ ' + o.label : '◆ Free cache', lift ? '#92ffff' : '#ffdb67', 14)
      continue
    }
    if (d > 18 || !clearPath(p, o.p, stage, 2, 1.3)) continue
    let q = project(o.p, o.type === 'Chest' ? 1.55 : 2.46)
    if (!q) continue
    let price = r.price(o)
    text(
      ...q,
      d < 9 ? o.type + (price ? ' $' + price : '') : price ? '$' + price : '◇',
      r.shortfall(o) ? '#ffb49b' : price ? '#ffe58b' : '#a2ffff',
      d < 14 ? 15 : 13,
    )
  }
  for (let e of r.enemies) {
    let q = project(e.p, e.boss ? 5.3 : 1.22)
    if (!q || e.boss || !e.m.visible || !clearPath(cam.position, e.p, stage, 0, 0.5)) continue
    let [x, y] = q,
      width = s * (e === r.target ? 59 : 39)
    c.fillStyle = '#111021c9'
    c.fillRect(x - width / 2 - 2, y - 2, width + 4, 6 * s)
    if (e.chip && t - e.chip.at < 0.46) {
      const lost = (e.chip.hp - e.hp) * Math.min(1, (0.46 - t + e.chip.at) / 0.32)
      c.fillStyle = '#ffefbf'
      c.fillRect(x - width / 2, y, width * (e.hp + lost) / e.max, 3 * s)
    }
    c.fillStyle = e.elite === 2 ? '#7fffff' : e.elite ? '#ff7d39' : '#ff5360'
    c.fillRect(x - width / 2, y, (width * e.hp) / e.max, 3 * s)
    if (e.cue) {
      const a = e.cue
      c.fillStyle = a.locked ? '#ff446e' : '#ffe589'
      c.fillRect(x - width / 2, y + 5 * s, (width * a.elapsed) / (a.wind + a.lock), 2.4 * s)
    }
    if (e.elite) text(x, y - 5, e.elite === 1 ? 'Cinder' : 'Frost', '#ffe9bc', 13)
  }
  for (let n of r.numbers) {
    let q = project(n.p)
    if (q) {
      c.globalAlpha = Math.min(1, n.life * 3)
      const pop = Math.max(0, (n.life - 0.53) / 0.19)
      const drift = (n.crit ? -1 : 1) * (19 + (0.72 - n.life) * 33)
      const label = (n.crit ? 'CRIT ' : '') + n.dmg + (n.hits > 1 ? ' · ' + n.hits + ' hits' : '')
      text(q[0] + drift * s, q[1] - (n.crit ? 39 : 17) * s, label,
        n.crit ? '#ffdd55' : 'white', (n.crit ? 22 : 18) * (1 + 0.32 * pop ** 2))
      c.globalAlpha = 1
    }
  }
  for (let e of r.enemies) {
    if ((e.m.visible && project(e.p)) || e.p.distanceTo(p) > 21) continue
    let a = Math.atan2(e.p.x - p.x, p.z - e.p.z) - r.yaw
    c.save()
    c.translate(w * 0.5 + Math.sin(a) * w * 0.385, h * 0.5 - Math.cos(a) * h * 0.302)
    c.rotate(a)
    c.fillStyle = e.boss ? '#ff5840' : '#ffca70'
    c.beginPath()
    c.moveTo(0, -7 * s)
    c.lineTo(5 * s, 5 * s)
    c.lineTo(0, 2 * s)
    c.lineTo(-5 * s, 5 * s)
    c.fill()
    c.restore()
  }
  let x = w / 2,
    y = h / 2
  c.lineWidth = 2 * s
  c.strokeStyle = r.target ? '#ffb643' : 'white'
  c.shadowColor = '#081024'
  c.shadowBlur = 3
  c.beginPath()
  c.arc(x, y, 7 * s, 0, tau)
  for (let j = 0; j < 4; j++) {
    let a = (tau * j) / 4
    c.moveTo(x + Math.cos(a) * 11 * s, y + Math.sin(a) * 11 * s)
    c.lineTo(x + Math.cos(a) * 16 * s, y + Math.sin(a) * 16 * s)
  }
  c.stroke()
  if (r.cast && !r.cast.released) {
    const f = r.cast.elapsed / r.cast.wind
    c.strokeStyle = '#57ffff'
    c.lineWidth = 3 * s
    c.beginPath()
    c.arc(x, y, 21 * s, -tau * 0.25, tau * (0.03 + 0.97 * f - 0.25))
    c.stroke()
  }
  if (r.impactPulse > 0) {
    c.strokeStyle = r.lastCrit ? '#ffe47a' : '#7ff8ff'
    c.lineWidth = 2.5 * s
    c.globalAlpha = Math.min(1, r.impactPulse * 3)
    c.beginPath()
    c.arc(x, y, (19 + (0.42 - r.impactPulse) * 30) * s, 0, tau)
    c.stroke()
    c.globalAlpha = 1
  }
  if (r.target?.hp > 0) {
    const q = project(r.target.p)
    if (q) {
      const [u, v] = q
      c.strokeStyle = '#ffefa3'
      c.lineWidth = 1.7 * s
      c.beginPath()
      for (const k of [-1, 1])
        for (const h of [-1, 1]) {
          c.moveTo(u + k * 8 * s, v + h * 16 * s)
          c.lineTo(u + k * 16 * s, v + h * 16 * s)
          c.lineTo(u + k * 16 * s, v + h * 8 * s)
        }
      c.stroke()
    }
  }
  if (r.t - r.comboAt < 1.12 && [4, 6, 7].includes(r.id)) {
    for (let i = 0; i < (r.id === 6 ? 4 : 3); i++) {
      c.fillStyle = i < r.combo ? '#9affff' : '#14162899'
      c.fillRect(x + s * (i * 9 - (r.id === 6 ? 16 : 12)), y + s * 28, 6.8 * s, 3 * s)
    }
  }
  c.shadowBlur = 0
  if (r.flash > 0) {
    let g = c.createRadialGradient(x, y, h * 0.24, x, y, w * 0.56)
    g.addColorStop(0, '#ff000000')
    g.addColorStop(1, 'rgba(255,28,18,' + r.flash * 2 + ')')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    if (r.hitBearing != null) {
      const bearing = r.hitBearing - r.yaw - Math.PI / 2
      c.save()
      c.globalAlpha = Math.min(1, r.flash * 5)
      c.lineWidth = 4 * s
      c.strokeStyle = '#ff4b36'
      c.shadowColor = '#ff1400'
      c.shadowBlur = 7 * s
      c.beginPath()
      c.arc(x, y, h * (0.159 - 0.093 * r.flash), bearing - 0.47, bearing + 0.47)
      c.stroke()
      c.restore()
    }
  }
}
