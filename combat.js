import { V, tau, plasma, pose } from './models.js'
import { arc, sparks, bladeTrail, fracture } from './effects.js'

const up = V(0, 1, 0)
const ranges = [0, 0, 0, 0, 5.8, 0, 4.9, 5.3, 0]
const counts = [1, 1, 1, 1, 3, 1, 4, 3, 1]
const cadence = {
  '0/3': [8, 0.088],
  '1/3': [4, 0.17],
  '4/3': [4, 0.224],
  '5/1': [5, 0.13],
  '5/3': [4, 0.16],
  '6/3': [6, 0.123],
  '7/3': [7, 0.112],
  '8/0': [2, 0.119],
  '8/3': [4, 0.231],
}
// The cast owns its timeline, including the target snapshot at release.
// No wall-clock timers can fire into a paused run or a new stage.
export function windup(r, i) {
  const id = r.id
  if (r.cast) return false
  const [beats, baseInterval] = cadence[id + '/' + i] || [1, 0.36]
  const rate = i === 0 ? (1 + 0.17 * r.inv[3]) * (r.boost > 0 ? 2 : 1) : 1
  const cycle = (r.swap && i === 0 ? 0.69 : (r.k.skills[i]?.[3] ?? 1)) / rate
  const wind = i === 0 ? Math.min(0.26, cycle * 0.46) : i === 3 ? 0.41 : i === 4 ? 0.23 : 0.252
  const interval = baseInterval / rate
  const hand =
    id === 0 || id === 6
      ? r.side % 2
      : id === 1 || (id === 2 && i !== 1) || (id === 3 && !r.swap) || (id === 7 && i === 1)
        ? 1
        : 0
  const combo = i === 0 && r.t - r.comboAt < 1.12 ? r.combo % counts[id] : 0
  const melee =
    (!!ranges[id] && i === 0 && combo !== counts[id] - 1) ||
    ((id === 2 || id === 7) && i === 1) ||
    (id === 4 && i === 3)
  const end = wind + interval * (beats - 1) + (i === 0 ? Math.min(0.16, 0.22 * cycle) : 0.165)
  r.cast = {
    i,
    hand,
    combo,
    wind,
    interval,
    beats,
    end,
    elapsed: 0,
    index: 0,
    melee,
    released: false,
  }
  if (i === 0) r.cd[0] = cycle
  else r.tone(170, wind, 0.029, 'sine', 620)
  return true
}
export function aimPoint(r) {
  if (r.target?.hp > 0) return r.target.p.clone()
  // Stop unguided explosives at the ground under the reticle.
  const point = r.cam.position.clone()
  for (let n = 0; n < 72; n++) {
    point.add(r.dir)
    if (n > 5 && point.y <= r.ground(point.x, point.z) + 0.04) break
  }
  return point
}
function muzzle(r, a) {
  const g = r.model.guns[a.hand],
    length = [0.47, 0.21, 0.716, 0.73, 1.82, 0.927, 1.03, 0.99, 0.39][r.id]
  return g.localToWorld(V(0, 0, length))
}
export function animatePilot(r, dt) {
  const a = r.cast
  r.focus.visible = false
  if (a) a.elapsed += dt
  const pending = a && !a.released
  const aim = pending ? aimPoint(r) : a?.point
  const pitch = aim
    ? Math.atan2(r.p.y + 1.63 - aim.y, Math.hypot(aim.x - r.p.x, aim.z - r.p.z))
    : r.pitch
  // Face a tracked target with the shoulders while travel and camera stay free.
  if (a && aim && !a.melee) {
    const dx = aim.x - r.p.x,
      dz = aim.z - r.p.z
    const x = -dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw)
    const z = dx * Math.sin(r.yaw) - dz * Math.cos(r.yaw)
    const limit = r.id === 1 ? 1.08 : 0.58
    const desired = Math.max(-limit, Math.min(limit, Math.atan2(x, z)))
    const previous = r.model.aimYaw ?? 0
    r.model.aimYaw = previous + (desired - previous) * (1 - Math.exp(-dt * 29))
  } else if (r.fire <= 0) r.model.aimYaw = 0
  pose(r.model, r.t, r, pitch)
  if (!a) return
  if (!a.trail && a.elapsed >= a.wind * 0.53 && (a.melee || (r.id === 6 && a.i === 3))) {
    a.trail = true
    const length = r.id === 4 ? 1.87 : 1.07
    for (const j of r.id === 6 && a.i === 3 ? [0, 1] : [a.hand])
      bladeTrail(r, a, r.model.guns[j], length, plasma[r.id])
  }
  if (pending) {
    if (a.elapsed < a.wind) {
      r.focus.visible = true
      r.focus.position.copy(muzzle(r, a))
      r.focus.rotation.z = r.t * 8
      r.focus.scale.setScalar((0.37 + a.elapsed / a.wind) * (a.i ? 1.26 : 0.68))
      return
    }
    a.released = true
    a.point = aim
    a.target = r.target
    a.origin = r.p.clone()
    a.dir = r.dir.clone()
    a.forward = V(Math.sin(r.yaw), 0, -Math.cos(r.yaw))
    a.yaw = r.yaw
    if (a.i === 0) {
      r.comboAt = r.t
      r.combo = a.combo + 1
      r.side++
    }
  }
  while (a.index < a.beats && a.elapsed >= a.wind + a.index * a.interval) {
    const j = a.index++
    if ((r.id === 8 && a.i === 0) || ((r.id === 6 || r.id === 0) && a.i === 3)) a.hand = j % 2
    if (!a.melee) {
      r.fire = 0.254
      r.fireHand = a.hand
    }
    release(r, a, muzzle(r, a), j)
    r.stealth = 0
  }
  if (a.elapsed >= a.end) r.cast = null
}

function pierce(r, muzzle, point, col, damage, width) {
  const line = point.clone().sub(muzzle).normalize()
  // A thrust can put the weapon tip past a nearby creature before the
  // energy wave starts. Cover that section too, without a second damage roll.
  const base = r.p.clone().add(V(0, 1.31, 0))
  const shaft = muzzle.clone().sub(base)
  const length = shaft.length()
  shaft.normalize()
  if (ranges[r.id] && line.dot(shaft) < 0) line.copy(shaft)
  const tip = muzzle.clone().addScaledVector(line, 72)
  r.beam(muzzle, tip, col, 0.139, 0.186)
  sparks(r, muzzle, col, 0.78)
  r.beam(muzzle, tip, '!#ffffff', 0.064, 0.135)
  for (let e of r.live) {
    let rel = e.p.clone().sub(muzzle),
      along = rel.dot(line)
    const local = e.p.clone().sub(base)
    const projection = local.dot(shaft)
    const close =
      ranges[r.id] &&
      projection > 0 &&
      projection <= length &&
      local.addScaledVector(shaft, -projection).length() < 1.38 + (e.boss ? 2 : 0)
    if (
      close ||
      (along > 0 &&
        along <= 72 &&
        rel.addScaledVector(line, -along).length() < width + (e.boss ? 2 : 0))
    ) {
      sparks(r, e.p.clone(), col, 1.1)
      r.hit(e, damage, 0.86)
    }
  }
}
function sweep(r, a, col, damage) {
  const range = ranges[r.id]
  const center = r.p.clone().add(V(0, 1.19, 0))
  arc(r, center, col, range, a.yaw, (a.combo % 2 ? 1 : -1) * 0.22)
  for (let e of r.live) {
    const v = e.p.clone().sub(center)
    if (v.length() < range + (e.boss ? 2 : 0) && v.dot(a.forward) > -0.53) {
      sparks(r, e.p.clone(), col, 0.88)
      r.hit(e, damage)
    }
  }
}
function release(r, a, m, j) {
  const id = r.id,
    { i, point, target } = a,
    col = plasma[id]
  const shoot = (e, damage, coef = 1, rad = 0.052) => {
    r.beam(m, e?.p || point, col, rad)
    if (e?.hp > 0) {
      r.hit(e, damage, coef)
      if (damage >= 30) sparks(r, e.p.clone(), col, 0.51)
    }
  }
  // Only scan for automatic follow-ups when the skill actually needs one.
  const nearby = () => r.visibleTargets(r.p, 72, 1.53)
  const forward = () => nearby().filter(e => e.p.clone().sub(r.p).normalize().dot(a.dir) > 0.18)
  r.tone(
    a.melee ? 870 : i ? 248 : 395,
    a.melee ? 0.19 : i ? 0.25 : 0.1,
    0.047,
    a.melee ? 'triangle' : 'sawtooth',
    a.melee ? 124 : i ? 46 : 90,
  )
  if (i === 4) {
    r.blast(r.p, 19, 207)
    arc(r, r.p.clone().add(up), '!#ff9866', 16, 0, 0.02, tau)
    return
  }
  if (i === 0) {
    if (r.swap || id === 5) {
      r.beam(m, point, col, 0.126)
      r.blast(point, id === 5 ? 4 : 5, id === 5 ? 78 : 86)
      sparks(r, point, col, 1.86)
    } else if (id < 4)
      shoot(target, [15, 39, 34, 11][id], [0.7, 1, 1, 0.52][id], id === 1 ? 0.064 : 0.03)
    else if (id === 8) shoot(target?.hp > 0 ? target : forward()[0], 25, 0.61)
    else if (a.melee) sweep(r, a, col, id === 4 ? 54 : id === 6 ? 34 : 92)
    else {
      const power = id === 4 ? 92 : id === 6 ? 42 : 137
      pierce(r, m, point, col, power, 1.9)
      if (id === 6)
        pierce(r, r.model.guns[1 - a.hand].localToWorld(V(0, 0, 0.93)), point, col, power, 1.9)
      arc(r, r.p.clone().add(up), col, 5, a.yaw, 0.04)
    }
    return
  }
  if (i === 1) {
    if (id === 0 || id === 4) pierce(r, m, point, '!#5bffff', id === 4 ? 162 : 107, 2.65)
    else if (id === 1 || id === 6) {
      const enemies = id === 6 ? forward() : nearby()
      for (const e of enemies.slice(0, 5)) shoot(e, id === 1 ? 67 : 86, 0.8)
      if (!enemies.length) r.beam(m, point, col)
    } else if (id === 5) eruption(r, a, j, 4.5, 72)
    else if (id === 8) {
      r.beam(m, point, col, 0.116)
      for (const e of r.live) {
        if (e.boss || e.p.distanceTo(point) > 10) continue
        r.beam(e.p.clone(), point, col, 0.035, 0.32)
        e.p.x += (point.x - e.p.x) * 0.81
        e.p.z += (point.z - e.p.z) * 0.81
      }
      r.blast(point, 10, 79, 1.62)
      arc(r, point, col, 8, 0, 0.05, tau)
    } else {
      arc(r, r.p.clone().add(up), col, 7, 0, 0.081, tau)
      r.blast(r.p, id === 2 ? 7 : 10, id === 2 ? 166 : id === 7 ? 138 : 103, id === 2 ? 0 : 2)
    }
    return
  }
  switch (id) {
    case 0: {
      const candidates = nearby()
      const e = candidates.includes(target) ? target : candidates[0]
      const tip = m.clone().add(V(Math.sin(j * 3.4) * 3, 2 + Math.random() * 4, 1))
      r.beam(m, tip, '!#ffb85e', 0.048, 0.2)
      r.beam(tip, e?.p || point, '!#ff763d', 0.075, 0.21)
      if (e) {
        r.hit(e, 39, 0.44)
        sparks(r, e.p.clone(), col, 0.81)
      }
      break
    }
    case 1: {
      const center = target ? point : a.origin
      for (let k = 0; k < 6; k++) {
        const p = center.clone().add(V(Math.random() * 14 - 7, 0, Math.random() * 14 - 7))
        r.beam(p.clone().add(V(0, 12, 0)), p, col, 0.041, 0.29)
      }
      r.blast(center, 11, 66)
      break
    }
    case 2:
      shoot(target, 248, 1, 0.171)
      if (target?.hp <= 0) r.cd[i] = 0
      break
    case 4:
      if (j === 3) fracture(r, r.p, 8.2, col)
      arc(r, r.p.clone().add(up), col, 8.2, r.yaw, j % 2 ? 0.17 : -0.14, tau)
      r.blast(r.p, 8.2, j === 3 ? 164 : 68, j === 3 ? 1 : 0)
      break
    case 5:
      pierce(r, m, point, col, 101, 2.86)
      break
    case 6: {
      const front = forward()
      const e = front[j % front.length]
      arc(r, e?.p || point, col, 2.8, a.yaw, j % 2 ? -0.8 : 0.8)
      shoot(e, 69, 0.52)
      break
    }
    case 7:
      eruption(r, a, j, 4.2, 146)
      break
    case 8: {
      const center = target ? point : a.origin
      arc(r, center, col, 11 - j * 2, 0, 0.04, tau, 0.36)
      r.blast(center, 10, j === 3 ? 235 : 54, j === 3 ? 0 : 0.37)
      sparks(r, center, col, j === 3 ? 4 : 1.3)
      break
    }
  }
}
function eruption(r, a, j, spacing, damage) {
  const col = plasma[r.id]
  const p = a.origin.clone().addScaledVector(a.forward, 3 + spacing * j)
  p.y = r.ground(p.x, p.z) + 0.23
  r.beam(p, p.clone().add(V(0, 6, 0)), col, 0.35, 0.26)
  r.blast(p, 4.62, damage)
  fracture(r, p, 4.62, col)
  sparks(r, p, col, 2.25)
}
