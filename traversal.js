import { V, group, bake, cyl, hoop, rod, plate, rock, sides, tau } from './models.js'
import { glow, station } from './world.js'
import { sparks } from './effects.js'
import { routes, LIMIT } from './terrain.js'

const blue = '!#27faff',
  gold = '!#ffcc47'
function padModel() {
  const g = group()
  cyl(g, '#152339', 0, -0.085, 0, 2.06, 0.27, 0.94, 12)
  cyl(g, '#317787', 0, 0.065, 0, 1.72, 0.06, 1, 12)
  for (const r of [1.86, 1.36]) hoop(g, blue, 0, 0.103, 0, r, 0.025, Math.PI / 2)
  for (let k = 0; k < 12; k++) {
    const a = (k * tau) / 12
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
  bake(crest)
  g.scale.setScalar(1.27)
  return g
}

export function buildRoutes(r) {
  r.flight = null
  const { pads, caches } = routes(r.stage)
  r.pads = pads.map(({ from: [x, z], to: [u, v], label }) => {
    const pad = r.add('Launch', x, z, padModel())
    pad.model.rotation.y = Math.atan2(u - x, v - z)
    pad.goal = V(u, r.ground(u, v), v)
    pad.label = label
    return pad
  })
  for (const [x, z] of caches) r.add('Cache', x, z, cacheModel())
}

// Keep combat available in flight. A mobility skill can break out early.
// Sample the flight corridor so even a launch from a valley clears the rim.
export function launch(r, pad) {
  if (r.flight || r.air > 0.12 || r.dash > 0) return
  const from = r.p.clone(),
    to = pad.goal
  let lift = 8 + Math.abs(to.y - from.y) * 0.34
  for (let k = 1; k < 24; k++) {
    const t = k / 24,
      p = from.clone().lerp(to, t)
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
  r.flight = { from, to, lift, age: 0, duration: 1.06 + from.distanceTo(to) * 0.012 }
  sparks(r, from, blue, 0.86)
  r.tone(145, 0.47, 0.082, 'triangle', 910)
}

export function fly(r, dt) {
  const f = r.flight
  const u = Math.min(1, (f.age += dt) / f.duration)
  r.p.copy(f.from).lerp(f.to, u)
  r.p.y += 4 * f.lift * u * (1 - u)
  r.jump = (f.to.y - f.from.y + 4 * f.lift * (1 - 2 * u)) / f.duration
  r.air = Math.max(0, r.p.y - r.ground(r.p.x, r.p.z))
  if (u >= 1) {
    r.flight = null
    r.jump = r.air = 0
    sparks(r, r.p.clone(), blue, 0.62)
  } else {
    const prev = Math.max(0, u - 0.047)
    const back = f.from.clone().lerp(f.to, prev)
    back.y += 4 * f.lift * prev * (1 - prev)
    for (const side of sides) {
      const d = V(0.19 * side, 0.47, 0)
      const o = rod(r.scene, blue, r.p.clone().add(d), back.clone().add(d), 0.044, 0.18)
      r.fx.push({
        o,
        life: 0.125,
        update(t) {
          o.scale.x = o.scale.z = 0.044 * (1 - t)
        },
      })
    }
  }
}

export function animatePads(r) {
  for (const pad of r.pads) {
    const arrows = pad.model.userData.arrows
    arrows.position.y = 0.97 + 0.33 * Math.sin(4.9 * r.t + pad.p.z)
    arrows.rotation.y = r.model.root.rotation.y - pad.model.rotation.y
  }
}

export const pillars = [-26, -18, 18, 26].flatMap((x) => [-17, 17].map((z) => ({ x, z })))
export function openSite(r, x, z) {
  const far = (p, rad) => Math.hypot(x - p.x, z - p.z) > rad
  if (!far(r.p, 6) || !far(r.gate, 14) || !pillars.every((p) => far(p, 3.6))) return false
  if (!r.objects.every((o) => far(o.p, 5)) || !r.pads.every((p) => far(p.goal, 3.4))) return false
  const y = r.ground(x, z)
  return sides.every(
    (s) => Math.abs(y - r.ground(x + s, z)) < 0.32 && Math.abs(y - r.ground(x, z + s)) < 0.32,
  )
}

export function scatterLoot(r) {
  // Sample all nine sectors before the next pass. No empty expansion strips
  // and no concentration of the loot budget near the initial spawn.
  const count = 36 + Math.min(9 * r.loops, 54)
  const span = LIMIT - 5
  const types = ['Chest', 'Chest', 'Drone', 'Chest', 'Market', 'Chest', 'Shrine']
  for (let j = 0; j < count; j++) {
    const sector = (j * 5) % 9
    for (let k = 0; k < 70; k++) {
      const roll = (cell) =>
        span * ((2 * ((k < 55 ? cell : Math.floor(Math.random() * 3)) + Math.random())) / 3 - 1)
      const x = roll(sector % 3),
        z = roll(Math.floor(sector / 3))
      if (!openSite(r, x, z)) continue
      r.add(types[j % types.length], x, z)
      break
    }
  }
}
