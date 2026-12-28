import { V, tau, plasma, pose } from './models.js'
import { tracer, discharge } from './flight.js'
import { arc, sparks, bladeTrail, fracture, implosion } from './effects.js'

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
    (id === 0 || id === 6) && i !== 3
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
  const point = r.cam.position.clone().addScaledVector(r.dir, r.aimOffset)
  for (let n = 0; n < 72; n++) {
    point.add(r.dir)
    if (n > 5 && point.y <= r.ground(point.x, point.z) + 0.04) break
  }
  return point
}
function weaponTip(id, hand) {
  const length = [0.47, 0.21, 0.716, 0.73, 1.82, 0.927, 1.03, 0.99, 0.39][id]
  if (id === 2 && !hand) return V(0, 0.067, 0.613)
  if (id === 7 && hand) return V(0, 0.13, 0.27)
  if (id === 6) return V(hand ? 0.131 : -0.131, 0.16, 1.04)
  const y = id === 0 || (id === 2 && hand) ? 0.06 : 0
  return V(0, y, length)
}
function muzzle(r, a, hand = a.hand) {
  return r.model.guns[hand].localToWorld(weaponTip(r.id, hand))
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
  const twin = r.id === 6 && (a.i === 3 || (a.i === 0 && !a.melee))
  if (!a.trail && a.elapsed >= a.wind * 0.53 && (a.melee || twin || (r.id === 7 && a.i === 3))) {
    a.trail = true
    for (const j of twin ? [0, 1] : [a.hand])
      bladeTrail(r, a, r.model.guns[j], weaponTip(r.id, j), plasma[r.id])
  }
  if (pending) {
    if (a.elapsed < a.wind) {
      r.focus.visible = true
      r.focus.position.copy(muzzle(r, a))
      r.focus.quaternion.copy(r.cam.quaternion)
      r.focus.userData.wind(a.elapsed / a.wind)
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
  if (r.id === 5 || r.id === 0) discharge(r, muzzle, tip, col, r.id === 5 ? 1.42 : 0.95)
  tracer(r, muzzle, tip, col, r.id === 5 ? 0.21 : 0.137, 0.21, V(), 0, 'rail')
  if (r.id === 6 || r.id === 4 || r.id === 7) {
    const tilt =
      r.id === 6
        ? muzzle
            .clone()
            .sub(base)
            .dot(V(-line.z, 0, line.x)) > 0
          ? 0.85
          : -0.85
        : 0.07
    const front = muzzle.clone().addScaledVector(line, 0.5)
    arc(r, front, col, 2.3, Math.atan2(line.x, -line.z), tilt, 2.76, 0.28, line)
  }
  sparks(r, muzzle, col, 0.78)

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
      r.strike(e, damage, 0.86)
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
      r.strike(e, damage)
    }
  }
}
function release(r, a, m, j) {
  const id = r.id,
    { i, point, target } = a,
    col = plasma[id]
  const shoot = (e, damage, coef = 1, rad = 0.052) => {
    const end = e?.p || point
    if (id === 0 || id === 2 || id === 3)
      discharge(r, m, end, col, i === 3 ? 1.5 : id === 3 ? 0.82 : 0.55)
    const bend =
      id === 1
        ? V(0, Math.min(1.8, m.distanceTo(end) * 0.08), 0)
        : id === 8
          ? V((j ? 1 : -1) * Math.cos(a.yaw), 0.57, (j ? 1 : -1) * Math.sin(a.yaw))
          : id === 6
            ? V(0, i === 1 ? 0.72 : 0, 0)
            : V()
    const shape =
      id === 1
        ? 'arrow'
        : id === 8
          ? 'star'
          : id === 6
            ? 'blade'
            : id === 2 && i === 3
              ? 'rail'
              : 'round'
    tracer(r, m, end, col, rad, shape === 'round' ? 0.125 : 0.195, bend, 0, shape)
    if (e?.hp > 0) {
      r.strike(e, damage, coef)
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
      discharge(r, m, point, col, 1.36)
      tracer(
        r,
        m,
        point,
        col,
        0.126,
        0.18,
        V(0, Math.min(1.7, m.distanceTo(point) * 0.055), 0),
        0,
        'shell',
      )
      r.blast(point, id === 5 ? 4 : 5, id === 5 ? 78 : 86)
      sparks(r, point, col, 1.86)
    } else if (id < 4)
      shoot(target, [15, 39, 34, 11][id], [0.7, 1, 1, 0.52][id], id === 1 ? 0.064 : 0.03)
    else if (id === 8) shoot(target?.hp > 0 ? target : forward()[0], 25, 0.61)
    else if (a.melee) sweep(r, a, col, id === 4 ? 54 : id === 6 ? 34 : 92)
    else {
      const power = id === 4 ? 92 : id === 6 ? 42 : 137
      pierce(r, m, point, col, power, 1.9)
      if (id === 6) pierce(r, muzzle(r, a, 1 - a.hand), point, col, power, 1.9)
      arc(r, r.p.clone().add(up), col, 5, a.yaw, 0.04)
    }
    return
  }
  if (i === 1) {
    if (id === 0 || id === 4) pierce(r, m, point, '!#5bffff', id === 4 ? 162 : 107, 2.65)
    else if (id === 1 || id === 6) {
      const enemies = id === 6 ? forward() : nearby()
      for (const e of enemies.slice(0, 5)) shoot(e, id === 1 ? 67 : 86, 0.8)
      if (!enemies.length) shoot(null, 0)
    } else if (id === 5) eruption(r, a, j, 4.5, 72)
    else if (id === 8) {
      implosion(r, point, col, 8.3, 0.47)
      r.beam(m, point, col, 0.116)
      for (const e of r.live) {
        if (e.boss || e.p.distanceTo(point) > 10) continue
        const radial = e.p.clone().sub(point)
        tracer(r, e.p, point, col, 0.055, 0.32, V(-radial.z * 0.31, 0.76, radial.x * 0.31))
        e.p.x += (point.x - e.p.x) * 0.81
        e.p.z += (point.z - e.p.z) * 0.81
      }
      r.blast(point, 10, 79, 1.62)
      arc(r, point, col, 8, 0, 0.05, tau)
    } else {
      if (id === 3 || id === 7) fracture(r, r.p, 10, col)
      arc(r, r.p.clone().add(up), col, id === 2 ? 7 : 10, 0, id === 2 ? -0.19 : 0.081, tau)
      r.blast(r.p, id === 2 ? 7 : 10, id === 2 ? 166 : id === 7 ? 138 : 103, id === 2 ? 0 : 2)
    }
    return
  }
  switch (id) {
    case 0: {
      const candidates = nearby()
      const e = candidates.includes(target) ? target : candidates[0]
      const spread = (j % 2 ? -1 : 1) * (1.5 + 0.54 * (j % 4))
      const bend = V(spread * Math.cos(a.yaw), 2.7 + 0.67 * (j % 3), spread * Math.sin(a.yaw))
      const end = e?.p || point
      discharge(r, m, m.clone().add(bend), '!#ff973c', 0.72)
      tracer(r, m, end, '!#ff742c', 0.096, 0.245, bend, 0, 'shell')
      if (e) {
        r.strike(e, 39, 0.44)
        sparks(r, e.p.clone(), col, 0.81)
      }
      break
    }
    case 1: {
      const center = target ? point : a.origin
      for (let k = 0; k < 6; k++) {
        const theta = (k * tau) / 6 + j * 2.4
        const distance = 1.1 + ((k * 5 + j * 3) % 10)
        const p = center.clone().add(V(Math.cos(theta) * distance, 0, Math.sin(theta) * distance))
        p.y = r.ground(p.x, p.z) + 0.07
        tracer(
          r,
          p.clone().add(V(-a.forward.x * 4, 12, -a.forward.z * 4)),
          p,
          col,
          0.068,
          0.235,
          V(),
          0,
          'arrow',
        )
        if (k % 2 === 0) sparks(r, p, col, 0.61)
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
      if (j === 0) fracture(r, r.p, 3.7, col)
      eruption(r, a, j, 4.2, 146)
      break
    case 8: {
      const center = target ? point : a.origin
      if (!j) implosion(r, center, col, 10, 3 * a.interval)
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
  if (r.id === 5) {
    const m = muzzle(r, a)
    tracer(r, m, p, col, 0.097, 0.18, V(0, 2.4 + j * 0.34, 0), 0, 'shell')
    discharge(r, m, p, col, 1.02)
  }
  r.beam(p, p.clone().add(V(0, 6, 0)), col, 0.35, 0.26)
  r.blast(p, 4.62, damage)
  fracture(r, p, 4.62, col)
  sparks(r, p, col, 2.25)
}
