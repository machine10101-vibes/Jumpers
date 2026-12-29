import { V, group, bake, cyl, hoop, rod, plate, rock, sides, tau } from './models.js'
import { glow, station } from './world.js'
import { sparks, fracture, shock, shockwave } from './effects.js'
import { tracer } from './flight.js'
import { routes, LIMIT, START } from './terrain.js'

const blue = '!#27faff',
  gold = '!#ffcc47'
const violet = '!#bc80ff'
export const descent = 0.6

// The central opening is wider than a pilot. Only the luminous inner
// vanes turn. The feet of the ring always point along the flight corridor.
function skywayModel(stage) {
  const g = group()
  const accent = ['!#88ffb4', '!#ffb269', '!#7eeaff', '!#ff697c', '!#ff92d6', '!#ecedff'][stage]
  const rotor = group(g, 0, 2.62, 0)
  rotor.name = 'rotor'
  cyl(g, '#1b1733', 0, 0, 0, 2.14, 0.29, 0.93, 12)
  hoop(g, violet, 0, 0.17, 0, 1.87, 0.025, Math.PI / 2)
  hoop(g, '#463453', 0, 2.62, 0, 2.38, 0.056)
  hoop(g, violet, 0, 2.62, 0, 2.23, 0.023)
  hoop(rotor, '!#eddfff', 0, 0, 0, 2.04, 0.008)
  for (const s of sides) {
    rod(g, '#272138', V(s * 1.65, 0, 0), V(s * 2.59, 2.61, 0), 0.41, 0.49)
    rock(g, '#8565a7', s * 2.57, 2.67, 0, 0.42, 1.47, 0.73, 0, 0, -s * 0.11)
    rock(g, violet, s * 2.57, 2.67, -0.59, 0.16, 0.95, 0.25)
    for (let j = -1; j <= 1; j++)
      rod(g, j === 1 ? accent : violet, V(s * 0.59, 0.2, j * 0.63 - 0.29), V(0, 0.2, j * 0.63 + 0.2), 0.07)
  }
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24
    const x = Math.sin(a), y = Math.cos(a)
    plate(g, i % 3 ? '#647092' : '#292239', 2.42 * x, 2.62 + 2.42 * y, 0, 0.5, 0.24, 0.51, 0, 0, -a)
    rock(rotor, i % 4 ? violet : accent, 2.06 * x, 2.06 * y, 0, 0.08, i % 4 ? 0.09 : 0.33, 0.14, 0, 0, -a)
  }
  bake(rotor)
  return bake(g)
}

// A fresh interaction on descent arms a single impact. Holding the launch
// button, leaving the arc with a dash, or changing regions grants nothing.
export function armLanding(r) {
  const f = r.flight
  if (!f || f.armed || f.age < descent * f.duration) return
  f.armed = true
  r.tone(449, 0.2, 0.063, 'triangle', 1360)
  shock(r, f.to, 10, gold, true)
}

function touchdown(r) {
  const center = r.p.clone().add(V(0, 1.2, 0))
  shock(r, r.p, 10, gold, false, 0.57)
  fracture(r, r.p, 7, violet)
  shockwave(r, center, '#cb96ff', 5)
  for (const s of sides) {
    tracer(r, center.clone().add(V(2.5 * s, 9, 0)), r.p.clone().add(V(s * 1.3, 0, 0)),
      gold, 0.06, 0.25, V(s, 0, 0), 0.14, 'lightning')
  }
  r.tone(164, 0.46, 0.1, 'triangle', 29)
  r.cameraJolt = Math.max(r.cameraJolt, 0.09)
  r.landings++
  r.barrier = 8
  for (const e of r.visibleTargets(center, 10)) {
    r.hit(e, 60, 0, new Set(), center)
    if (!e.boss && e.hp > 0) e.stun = Math.max(e.stun, 1.2)
  }
  r.say('Meteor strike · Barrier online')
}
function padModel() {
  const g = group()
  cyl(g, '#152339', 0, -0.085, 0, 2.06, 0.27, 0.94, 12)
  cyl(g, '#317787', 0, 0.065, 0, 1.72, 0.06, 1, 12)
  for (const r of [1.86, 1.36]) hoop(g, blue, 0, 0.103, 0, r, 0.025, Math.PI / 2)
  for (let k = 0; k < 12; k++) {
    const a = (k * tau) / 12
    for (const r of [1.211, 1.966])
      plate(
        g,
        k % 3 ? blue : '#ffeabb',
        Math.sin(a) * r,
        0.172,
        Math.cos(a) * r,
        0.054,
        0.029,
        0.155,
        0,
        a,
      )
    cyl(g, '#18364e', Math.sin(a) * 1.62, 0.209, Math.cos(a) * 1.62, 0.067, 0.017, 1, 6)
    plate(g, '#d1e7ef', Math.sin(a) * 1.62, 0.142, Math.cos(a) * 1.62, 0.56, 0.12, 0.33, 0, a)
  }
  const arrows = group(g)
  for (const s of sides) {
    for (const z of [-0.53, 0.15]) rod(g, blue, V(0.73 * s, 0.16, z), V(0, 0.16, z + 0.51), 0.087)
    for (const y of [0, 0.66, 1.32])
      rod(arrows, blue, V(0.62 * s, y, 0), V(0, y + 0.44, 0), 0.084, 0.56)
    cyl(g, blue, s * 1.46, 0.64, 0, 0.025, 1.18)
    glow(g, '#12eaff', s * 1.46, 0.22, 0, 2.4, 2.4, 0.65)
  }
  bake(g)
  bake(arrows)
  g.userData.arrows = arrows
  return g
}
function cacheModel() {
  const g = station('Chest')
  const crest = group(g)
  for (const s of sides) {
    plate(crest, '#ffca42', s * 0.77, 0.75, 0, 0.17, 1.03, 1.25)
    plate(crest, gold, s * 0.54, 1.2, 0, 0.068, 0.05, 1.02)
  }
  cyl(crest, gold, 0, 3.7, 0, 0.033, 5, 0.29)
  rock(crest, gold, 0, 2.54, 0, 0.38, 0.73, 0.38)
  hoop(crest, gold, 0, 2.54, 0, 0.68, 0.039)
  glow(g, '#ffa52a', 0, 2.54, 0, 4.6)
  for (let j = 0; j < 8; j++)
    rock(
      crest,
      '#ff9e46',
      0.681 * Math.sin((tau * j) / 8),
      2.54 + 0.681 * Math.cos((tau * j) / 8),
      0,
      0.051,
      0.135,
      0.053,
      0,
      0,
      (-tau * j) / 8,
    )
  bake(crest)
  g.scale.setScalar(1.27)
  return g
}

export function buildRoutes(r) {
  r.flight = null
  const ward = r.ward = group(r.scene)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6
    const x = Math.sin(a), z = Math.cos(a)
    rock(ward, violet, x, 0, z, 0.094, 0.24, 0.066, 0, a)
    rod(ward, '!#f8dcff', V(x, 0, z), V(Math.sin(a - 0.32), -0.04, Math.cos(a - 0.32)), 0.025, 0.06)
  }
  bake(ward)
  ward.visible = false
  const beacon = group()
  rock(beacon, '!#eaffff', 0, 0, 0, 0.28, 0.94, 0.28)
  hoop(beacon, blue, 0, 0, 0, 1.1, 0.031, 0, 0, 0.7)
  for (const sign of sides) {
    hoop(beacon, '#162e50', 0, 0, 0, 1.28, 0.045, 0, sign * 0.58)
    rock(beacon, blue, sign * 0.64, 0, 0, 0.16, 0.51, 0.16, 0, 0, -sign * 0.38)
    rod(beacon, blue, V(0, sign * 1.26, 0), V(0, sign * 1.95, 0), 0.075, 0.03)
  }
  bake(beacon)
  r.beacons = r.network.stops.slice(1).map(stop => {
    const model = beacon.clone()
    const y = r.ground(stop.x, stop.z) + 2.7
    model.position.set(stop.x, y, stop.z)
    r.scene.add(model)
    return { stop, model, y }
  })
  const { pads, skyways, caches, supplies } = routes(r.stage)
  const arch = skywayModel(r.stage)
  function buildPad({ from: [x, z], to: [u, v], label }, aerial) {
    const pad = r.add('Launch', x, z, aerial ? arch.clone() : padModel())
    if (aerial) pad.rotor = pad.model.getObjectByName('rotor')
    pad.model.rotation.y = Math.atan2(u - x, v - z)
    pad.goal = V(u, r.ground(u, v), v)
    pad.label = label
    return pad
  }
  r.pads = pads.map(p => buildPad(p, false))
  r.skyways = skyways.map(p => buildPad(p, true))
  r.launchers = [...r.pads, ...r.skyways]
  supplies.forEach(([x, north], k) => r.add(['Chest', 'Market', 'Drone'][k], x, START - north))
  for (const [x, z] of caches) r.add('Cache', x, z, cacheModel())
}

// Leave vertically and ease into each landing, leaving headroom for
// silhouettes close to either end without an oversized midair arc.
const travel = (t) => t * t * (3 - 2 * t)

// Keep combat available in flight. A mobility skill can break out early.
// Sample the flight corridor so even a launch from a valley clears the rim.
export function launch(r, pad) {
  if (r.flight || r.air > 0.12 || r.dash > 0) return
  const from = r.p.clone(),
    to = pad.goal
  let lift = 8 + Math.abs(to.y - from.y) * 0.34
  const steps = Math.ceil(from.distanceTo(to) / 0.75)
  for (let k = 1; k < steps; k++) {
    const t = k / steps,
      p = from.clone().lerp(to, travel(t))
    let terrain = r.ground(p.x, p.z)
    // Reserve headroom above the arches, mushroom caps and tower crowns.
    if (Math.abs(Math.abs(p.z) - 17) < 5 && Math.abs(Math.abs(p.x) - 22) < 9) {
      const side = Math.sign(p.x),
        z = Math.sign(p.z) * 17
      const crown = Math.max(...[18, 22, 26].map((x) => r.ground(x * side, z)))
      terrain = Math.max(terrain, crown + [3, 7, 11, 9, 15, 12][r.stage])
    }
    lift = Math.max(lift, (terrain - p.y) / (4 * t * (1 - t)) + 3)
  }
  r.flight = { from, to, lift, age: 0, label: pad.label, tint: pad.rotor ? violet : blue,
    duration: 1.06 + from.distanceTo(to) * 0.009 }
  sparks(r, from, r.flight.tint, 0.86)
  r.tone(145, 0.47, 0.082, 'triangle', 910)
}

export function fly(r, dt) {
  const f = r.flight
  const u = Math.min(1, (f.age += dt) / f.duration)
  r.p.copy(f.from).lerp(f.to, travel(u))
  r.p.y += 4 * f.lift * u * (1 - u)
  r.jump = ((f.to.y - f.from.y) * 6 * u * (1 - u) + 4 * f.lift * (1 - 2 * u)) / f.duration
  r.air = Math.max(0, r.p.y - r.ground(r.p.x, r.p.z))
  if (u >= 1) {
    r.flight = null
    r.jump = r.air = 0
    sparks(r, r.p.clone(), f.tint, 0.62)
    if (f.armed) touchdown(r)
  } else {
    const prev = Math.max(0, u - 0.047)
    const back = f.from.clone().lerp(f.to, travel(prev))
    back.y += 4 * f.lift * prev * (1 - prev)
    for (const side of sides) {
      const d = V(Math.cos(r.yaw) * side, 0, Math.sin(r.yaw) * side)
      const nozzle = r.p.clone().addScaledVector(d, 0.32)
      nozzle.y += 0.69
      const tip = back.clone().addScaledVector(d, 0.84)
      tracer(r, nozzle, tip, f.armed ? gold : f.tint, f.armed ? 0.069 : 0.043, 0.1, V(), 0, 'jet')
    }
  }
}

export function animatePads(r) {
  r.ward.visible = r.barrier > 0
  if (r.ward.visible) {
    r.ward.position.copy(r.p)
    r.ward.position.y += 0.94 + 0.13 * Math.sin(4 * r.t)
    r.ward.rotation.y = 2.6 * r.t
    r.ward.scale.setScalar(Math.min(1, r.barrier * 2))
  }
  for (const pad of r.skyways) {
    if (pad.model.visible) pad.rotor.rotation.z = r.t * 1.29
  }
  for (const { stop, model, y } of r.beacons) {
    model.visible = !r.visited.has(stop.id) && model.position.distanceToSquared(r.p) < 110 ** 2
    if (!model.visible) continue
    model.position.y = y + 0.31 * Math.sin(r.t * 2.6 + stop.id)
    model.rotation.y = r.t * 1.58 + stop.id
  }
  for (const pad of r.pads) {
    if (!pad.model.visible) continue
    const arrows = pad.model.userData.arrows
    arrows.position.y = 0.97 + 0.33 * Math.sin(4.9 * r.t + pad.p.z)
    arrows.rotation.y = r.model.root.rotation.y - pad.model.rotation.y
  }
}

export function openSite(r, x, z) {
  const far = (p, rad) => Math.hypot(x - p.x, z - p.z) > rad
  if (!far(r.p, 6) || !far(r.gate, 14) || !r.obstacles.every((p) => far(p, p.radius + 2.1)))
    return false
  if (!r.objects.every((o) => far(o.p, 5)) || !r.pads.every((p) => far(p.goal, 3.4))) return false
  const y = r.ground(x, z)
  return sides.every(
    (s) => Math.abs(y - r.ground(x + s, z)) < 0.32 && Math.abs(y - r.ground(x, z + s)) < 0.32,
  )
}

export function scatterLoot(r) {
  // Sample every sector once per pass. Keep several items within
  // sprinting range even on the far side of a mountain.
  const cells = 7,
    budget = 3 * cells * cells + Math.min(21 * r.loops, 84)
  const types = ['Chest', 'Chest', 'Drone', 'Chest', 'Market', 'Chest', 'Shrine']
  const span = LIMIT - 5
  const templates = new Map()
  for (let j = 0; j < budget; j++) {
    const sector = (j * 17) % (cells * cells)
    const roll = (cell) => span * ((2 * (cell + Math.random())) / cells - 1)
    for (let k = 0; k < 85; k++) {
      const x = roll(sector % cells),
        z = roll(Math.floor(sector / cells))
      if (Math.hypot(x, z - START) < 21 || !openSite(r, x, z)) continue
      // Share the baked geometry for identical stations in this region.
      const type = types[(j + Math.floor(j / (cells * cells)) * 3) % types.length]
      if (!templates.has(type)) templates.set(type, station(type))
      r.add(type, x, z, templates.get(type).clone())
      break
    }
  }
}

// The distant stations would otherwise submit hundreds of tiny meshes.
export function updateStations(r) {
  for (const o of r.objects) {
    if (o.used || o.type === 'Gate' || o.type === 'Prong') continue
    const range = o.type === 'Launch' || o.type === 'Cache' ? 148 : 78
    o.model.visible = (r.p.x - o.p.x) ** 2 + (r.p.z - o.p.z) ** 2 < range * range
  }
}
