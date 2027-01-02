import { clearPath } from './terrain.js'
import { descent } from './traversal.js'
import { tau } from './models.js'
import { regions } from './world.js'
import { lords } from './foes.js'
import { items, tierNames, gear, enraged, rageThreshold, exposureTime } from './rules.js'
import { icon } from './icons.js'
export const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((x) => String(x).padStart(2, '0')).join(':')
const meter = (fraction, text = '', style = '', trail = 0) =>
  '<i class="' + style + '" style="background-image:linear-gradient(to right,#ffb866 ' +
  Math.round(trail * 100) + '%, transparent 0)"><u style="width:' +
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
          icon(d.warden ? 'easy' : d.healer ? 'plus' : 'cross') +
          '<span>' +
          (d.warden ? 'Warden' : d.healer ? 'Healing' : 'Gunner') +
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
  html('open-map', (r.touch ? 'Map' : '[ M ] Map') + '<span>' + r.visited.size + ' / 9</span>')
  let tasks = moon
    ? ['Defeat the Regent']
    : r.charged
      ? ['Use the charged gate']
      : !boss
        ? stage === 4
          ? ['Alignment · ' + (r.planet ? 'Planet' : 'Moon'), 'Activate the gate']
          : ['Find the teleporter']
        : [
            (r.inside ? (r.boss.hp > 0 ? 'Charge the gate' : 'Charge ×1.5') : 'Enter the dome') + ' (' + Math.floor(r.charge) + '%)',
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
        .join('') +
      (r.summitEnemies ? '<div class="trial">◆ Summit elites · ' + r.summitEnemies + ' left</div>' : '') +
      (r.barrier > 0 ? '<div class="ward">◇ Barrier · ' + Math.ceil(r.barrier) + 's</div>' : '') +
      (r.surges ? '<div class="surge">' + icon('bolt') + 'Lightning ×' + r.surges + '</div>' : '') +
      (r.boost > 0 ? '<div class="surge">Overclock · ' + Math.ceil(r.boost) + 's</div>' : '') +
      (r.trailSprint ? '<div class="surge">Trail sprint +25%</div>' : ''),
  )
  $('reward').hidden = !r.rewards.length || r.done
  if (r.rewards.length) html('reward', (r.touch ? '' : '[ V ] ') + 'Upgrade ×' + r.rewards.length)
  const threat = r.incoming()
  const state = (style, title, hint) =>
    '<b class="' + style + '">' + title + '</b><span>' + hint + '</span>'
  let status = ''
  if (threat) {
    const lane = threat.kind === 'rail' || threat.kind === 'bolt'
    status = state('danger', lane ? 'Sidestep' : 'Jump or dodge',
      ({ rail: 'Rail', bolt: 'Bolt', slam: 'Slam', bite: 'Bite', mortar: 'Mortar' })[threat.kind] +
      ' · ' + (Math.ceil(threat.seconds * 10) / 10).toFixed(1) + 's')
  } else if (r.flash > 0) status = state('danger', '−' + r.lastLoss + ' HP', 'Hit taken')
  else if (r.counterUntil > t) status = state('ready', 'Counter +40%',
    'Hit within ' + (Math.ceil((r.counterUntil - t) * 10) / 10).toFixed(1) + 's')
  else if (t - r.lastPerfect < 1.2) status = state('ready', 'Perfect evade', '30% cooldown refunded')
  else if (r.streak) status = state('momentum', r.streak + '× momentum',
    (5 - r.streak % 5) + ' to bounty · ' + Math.ceil(r.streakTimer) + 's')
  else if (r.cast && !r.cast.released && r.cast.i !== 0)
    status = state('aiming', 'Aiming', (r.cast.i === 4 ? gear[r.activeGear] : r.k.skills[r.cast.i])[0])
  html('combat-state', status)
  $('boss').hidden = !boss || boss.hp <= 0
  if (boss && boss.hp > 0) {
    $('boss').style.setProperty?.('--rage', rageThreshold * 100 + '%')
    const exposed = boss.stun > 0
    const resist = boss.resistUntil - t
    const fill = exposed ? boss.stun / exposureTime : resist > 0 ? resist / 6 : boss.stagger
    const label = exposed ? 'Exposed +25% · ' + boss.stun.toFixed(1) + 's'
      : resist > 0 ? 'Stagger immune · ' + Math.ceil(resist) + 's'
      : 'Stagger · ' + Math.floor(boss.stagger * 100) + '%'
    const trail = boss.damageTrail
    const lost = trail ? (trail.hp - boss.hp) * Math.max(0, 1 - (t - trail.t) / 0.44) : 0
    html(
      'boss',
      meter(boss.hp / boss.max, Math.ceil(boss.hp) + ' / ' + boss.max, '', (boss.hp + lost) / boss.max) +
        lords[stage] +
        (enraged(boss) ? ' <b class="phase">Enraged</b>' : '') +
        '<small>' +
        (boss.cue
          ? { rail: 'RAIL BEAM', fan: 'VOLLEY', slam: 'GROUND BREAK' }[boss.cue.kind] +
            (boss.cue.locked ? '  ·  LOCKED' : '  ·  AIMING')
          : label) +
        '</small><div class="stagger ' + (exposed ? 'exposed' : resist > 0 ? 'resist' : '') +
        '"><div style="width:' + Math.round(100 * fill) + '%"></div></div>',
    )
  }
  html(
    'vitals',
    r.k.name +
      ' &nbsp; Lv. ' +
      r.level +
      '<b>' +
      (r.burn > 0 || r.slow > 0
        ? [r.burn > 0 && 'Burn ' + Math.ceil(r.burn) + 's', r.slow > 0 && 'Frost ' + Math.ceil(r.slow) + 's']
            .filter(Boolean).join(' · ')
        : r.stealth > 0 ? 'Cloaked'
        : r.boost > 0 ? 'Overclock'
        : r.swap ? 'Siege' : gear[r.activeGear][0]) +
      '</b>' +
      meter(r.hp / r.max, Math.ceil(r.hp) + ' / ' + r.max, r.hp < r.max * 0.3 ? 'critical' : '',
        (r.hp + r.lastLoss * Math.max(0, r.flash / 0.31)) / r.max) +
      meter(r.xp / r.need),
  )
  html(
    'bag',
    r.inv
      .map((n, i) => (n ? '<div>' + icon(items[i][2]) + '<b>×' + n + '</b></div>' : ''))
      .join(''),
  )
  const f = r.flight
  const use = r.touch ? 'USE' : '[ E ]'
  if (f) {
    const ready = f.age >= descent * f.duration
    const message = f.armed ? 'Meteor armed' : ready ? use + ' · Strike now' : use + ' in gold'
    html('prompt', '<div class="landing ' + (f.armed ? 'armed' : ready ? 'window' : '') +
      '"><span>' + f.label + '</span><b>' + message + '</b><i style="--start:' + descent * 100 +
      '%"><em style="left:' + Math.floor(100 * f.age / f.duration) + '%"></em></i></div>')
  } else {
    const obj = r.near()
    html('prompt', obj && !(obj.type === 'Gate' && (moon || (boss && !r.charged)))
      ? use + ' &nbsp; ' + r.action(obj) : '')
  }
  html('feed', r.log.slice(r.touch ? -2 : -4).map((l) => l.text).join('<br>'))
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
    c.lineJoin='round'
    c.lineWidth = 3.6 * s
    c.strokeStyle = '#071026ef'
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
      const q = project(o.p, o.rotor ? 5.55 : lift ? 3.1 : 4.8)
      if (q && clearPath(p, o.p, stage, 2, lift ? 3 : 5))
        text(...q, o.rotor ? '◈ ' + o.label : lift ? '↑ ' + o.label : '◆ Free cache',
          o.rotor ? '#e7bcff' : lift ? '#92ffff' : '#ffdb67', 14)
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
    let q = project(e.p, e.boss ? 5.3 : e.type === 0 ? 1.49 : 1.65)
    if (!q || e.boss || !e.m.visible || !clearPath(cam.position, e.p, stage, 0, 0.5)) continue
    let [x, y] = q,
      width = s * (e === r.target ? 59 : 39)
    c.fillStyle = '#111021c9'
    c.fillRect(x - width / 2 - 2, y - 2, width + 4, 6 * s)
    if (e.damageTrail) {
      const fade = Math.max(0, 1 - (t - e.damageTrail.t) / 0.41)
      const delayed = e.hp + (e.damageTrail.hp - e.hp) * fade
      c.fillStyle = '#fff3c1'
      c.fillRect(x - width / 2, y, (width * delayed) / e.max, 3 * s)
    }
    c.fillStyle = e.elite === 2 ? '#7fffff' : e.elite ? '#ff7d39' : '#ff5360'
    c.fillRect(x - width / 2, y, (width * e.hp) / e.max, 3 * s)
    if (e.cue) {
      const a = e.cue
      c.fillStyle = a.locked ? '#ff446e' : '#ffe589'
      c.fillRect(x - width / 2, y + 5 * s, (width * a.elapsed) / (a.wind + a.lock), 2.4 * s)
    }
    if (e.elite || e === r.target) {
      const labels = [e.trial && '◆ Summit', e.elite && (e.elite === 1 ? 'Cinder' : 'Frost'),
        e === r.target && e.mob.name]
      text(x, y - 5, labels.filter(Boolean).join(' · '), e.trial ? '#ffd15c' : '#ffe9bc', 13)
    }
  }
  // Reserve short rows for overlapping hits without covering the reticle.
  const rows = []
  for (let n of r.numbers) {
    let q = project(n.p)
    if (q) {
      c.globalAlpha = Math.min(1, n.life * 3)
      const pop = Math.max(0, (n.life - 0.53) / 0.19)
      const drift = n.lane * (22 + 34 * Math.sqrt(1 - n.life / 0.72))
      const label = (n.electric ? 'ϟ ' : '') + (n.crit ? 'CRIT ' : '') + n.dmg +
        (n.hits > 1 ? ' · ' + n.hits + ' hits' : '')
      const lift = n.electric ? 62 : n.crit ? 39 : 17
      const font = (n.crit || n.electric ? 22 : 18) * (1 + 0.32 * pop ** 2)
      const half = Math.min(w / 2, (0.24 * label.length + 0.36) * font * s)
      const x = Math.min(w - half, Math.max(half, q[0] + drift * s))
      let y = q[1] - (lift + 7 * Math.sin(pop * Math.PI)) * s
      for (let j = 0; j < 4 && rows.some(row =>
        Math.abs(row.x - x) < half + row.half && Math.abs(row.y - y) < 21 * s); j++) y -= 23 * s
      y = Math.max(font * s, y)
      rows.push({ x, y, half })
      text(x, y, label, n.electric ? '#7dfaff' : n.crit ? '#ffdd55' : 'white', font)
      c.globalAlpha = 1
    }
  }
  for (let e of r.enemies) {
    if ((e.m.visible && project(e.p)) || e.p.distanceTo(p) > 21) continue
    let a = Math.atan2(e.p.x - p.x, p.z - e.p.z) - r.yaw
    c.save()
    c.translate(w * 0.5 + Math.sin(a) * w * 0.385, h * 0.5 - Math.cos(a) * h * 0.302)
    c.rotate(a)
    c.fillStyle = e.boss ? '#ff5840' : e.trial ? '#ffe13f' : '#ffca70'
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
  if (threat?.kind === 'bolt') {
    c.save()
    c.translate(x, y)
    c.rotate(threat.bearing)
    const radius = (38 + 39 * threat.seconds) * s
    c.strokeStyle = '#270d21'
    c.lineWidth = 7 * s
    c.beginPath()
    c.moveTo(-9 * s, -radius + 6 * s)
    c.lineTo(0, -radius)
    c.lineTo(9 * s, -radius + 6 * s)
    c.stroke()
    c.strokeStyle = threat.seconds < 0.35 ? '#ff5349' : '#ffdd69'
    c.lineWidth = 3.6 * s
    c.stroke()
    c.restore()
  }
  c.lineWidth = 2 * s
  c.strokeStyle = r.target ? '#ffb643' : 'white'
  c.shadowColor = '#081024'
  c.shadowBlur = 3*s
  c.beginPath()
  c.lineCap='round'
  c.arc(x, y, 6.4 * s, 0, tau)
  c.fillStyle=r.target?'#ffe690':'#defcff'
  c.fillRect(x-s,y-s,2*s,2*s)
  for (let j = 0; j < 4; j++) {
    let a = (tau * j) / 4
    c.moveTo(x + Math.cos(a) * 11 * s, y + Math.sin(a) * 11 * s)
    c.lineTo(x + Math.cos(a) * 16 * s, y + Math.sin(a) * 16 * s)
  }
  c.stroke()
  if (r.confirm && t - r.confirm.t < 0.19 && !r.done) {
    const f = (t - r.confirm.t) / 0.19
    const { rank } = r.confirm
    c.save()
    c.globalAlpha = 1 - f * f
    c.strokeStyle = rank === 3 ? '#ff6652' : rank === 2 ? '#ffdd55' : '#ffffff'
    c.lineWidth = (rank === 1 ? 1.9 : 3) * s
    if(rank>1){
      c.beginPath()
      for(let k=0;k<4;k++){
        const a=k*tau/4
        const radius=(14+13*Math.sqrt(f))*s
        c.moveTo(x+Math.cos(a-.17)*radius,y+Math.sin(a-.17)*radius)
        c.arc(x,y,radius,a-.17,a+.17)
      }
      c.stroke()
    }
    const inner = (9 + 6 * f) * s
    const outer = inner + (rank === 1 ? 4 : 8) * s
    c.beginPath()
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        c.moveTo(x + a * inner, y + b * inner)
        c.lineTo(x + a * outer, y + b * outer)
      }
    c.stroke()
    c.restore()
  }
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
    // Draw in normalized screen space so the flash follows all four edges.
    c.save()
    c.scale(w, h)
    let g = c.createRadialGradient(0.5, 0.5, 0.27, 0.5, 0.5, 0.7)
    g.addColorStop(0, '#ff000000')
    g.addColorStop(1, 'rgba(255,28,18,' + r.flash * 2 + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 1, 1)
    c.restore()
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
