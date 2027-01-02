import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { LIMIT, START, clearings, gateSite, height, routes, clearPath, network, trailDistance, obstacles } from './terrain.js'
// Exercise actual game logic with rendering, sound and input surfaces stubbed.
const noop = () => {}
const context = new Proxy(
  { canvas: { width: 960, height: 540 }, createRadialGradient: () => ({ addColorStop: noop }) },
  { get: (o, k) => o[k] ?? noop },
)
globalThis.document = { createElement: () => ({ getContext: () => context }) }
const { kits } = await import('./rules.js')
const { Run } = await import('./run.js')
function game(id = 0) {
  let el = {
    style: {},
    getContext: () => context,
    querySelectorAll: () =>
      Array.from({ length: 5 }, () => ({ parentElement: { querySelector: () => ({}) } })),
  }
  return new Run(
    { id, mode: 1, equip: 0, mods: [] },
    { cam: new T.PerspectiveCamera(63, 16 / 9, 0.05, 680), $: () => el, tone: noop, popup: noop },
  )
}
test('gate waits for both requirements, then planet and moon routes work', () => {
  let r = game()
  r.p.copy(r.gate)
  r.interact()
  r.immune = 999
  r.p.set(25, 0, 21)
  r.step(0.05)
  assert.equal(r.charge, 0)
  r.p.copy(r.gate)
  for (let i = 0; i < 456; i++) r.step(0.06)
  assert.equal(r.charge, 100)
  assert.ok(r.boss.hp > 0)
  r.interact()
  assert.equal(r.stage, 0)
  r.hit(r.boss, 1e6)
  r.interact()
  assert.equal(r.stage, 1)
  for (let i = 1; i <= 4; i++) {
    if (i === 4) {
      r.p.copy(r.objects.find((o) => o.type === 'Prong').p)
      r.interact()
      assert.ok(r.planet)
    }
    r.p.copy(r.gate)
    r.interact()
    r.hit(r.boss, 1e6)
    r.interact()
    assert.equal(r.stage, i)
    r.charge = 100
    r.interact()
  }
  assert.equal(r.loops, 1)
  assert.deepEqual([...r.relics], [0, 1, 2, 3, 4])
  assert.equal(r.stage, 0)
  assert.ok(r.inv.reduce((a, b) => a + b) >= 10)
  r.stage = 4
  r.enter()
  r.p.copy(r.gate)
  r.interact()
  r.hit(r.boss, 1e6)
  r.charge = 100
  r.interact()
  assert.equal(r.stage, 5)
  assert.ok(r.boss.hp > 0)
  r.hit(r.boss, 1e6)
  r.step(0.04)
  assert.deepEqual([...r.relics], [0, 1, 2, 3, 4])
  assert.ok(r.done)
})
function advance(r, seconds) {
  for (let j = 0; j < Math.ceil(seconds * 50 - 1e-7); j++) r.step(0.02)
}
function dummy(r, type = 0, distance = 3) {
  r.enemies = []
  r.spawnIn = 999
  r.immune = 999
  const e = r.spawn(type, r.p.x, r.p.z - distance)
  e.cd = 999
  e.hp = e.max = 1e6
  r.pitch = Math.atan2(r.p.y + 2.91 - e.p.y, distance)
  r.step(0.02)
  return e
}
test('zoom moves the camera along the sightline without extending unguided range or assist', async () => {
  const { aimPoint } = await import('./combat.js')
  const r = game()
  r.enemies = []
  r.spawnIn = 999
  r.pitch = 0
  r.step(0.02)
  const before = aimPoint(r)
  const origin = r.cam.position.clone()
  const direction = r.dir.clone()
  r.controls.zoom = 30
  advance(r, 1.2)
  assert.ok(r.cam.position.distanceTo(origin) > 2.2)
  assert.ok(before.distanceTo(aimPoint(r)) < 1e-5)
  assert.ok(direction.distanceTo(r.dir) < 1e-5)
  const e = r.spawn(1, r.p.x, r.p.z - 10)
  e.p.copy(origin).addScaledVector(direction, 17)
  r.aim()
  assert.equal(r.target, e)
  e.p.x += 1.75
  r.aim()
  assert.equal(r.target, undefined)
  r.stage = 1
  r.enter()
  assert.ok(Math.abs(r.cameraGap - 7.53 * 1.3) < 1e-6)
})

test('a short jump tap between frames is consumed once and sprint can toggle independently', () => {
  const r = game()
  r.press('Space')
  r.keys.delete('Space')
  r.step(0.02)
  assert.ok(r.air > 0)
  advance(r, 1.08)
  assert.equal(r.air, 0)
  r.controls.toggleSprint = true
  r.press('KeyF')
  r.keys.delete('KeyF')
  r.press('KeyW')
  const start = r.p.clone()
  r.step(0.04)
  assert.ok(start.distanceTo(r.p) > r.k.speed * 0.04 * 1.4)
  r.press('KeyF')
  r.keys.delete('KeyF')
  assert.equal(r.sprinting, false)
})

test('all nine pilots can deploy and attacks only damage after a windup', () => {
  assert.equal(kits.length, 9)
  for (let id = 0; id < kits.length; id++) {
    const r = game(id),
      e = dummy(r)
    for (let i of [0, 1, 3, 2, 4]) {
      const hp = e.hp
      if (i === 4 && r.activeGear === 0) r.hp = r.max - 1
      assert.equal(r.skill(i), true, kits[id].name + ' skill ' + i)
      assert.ok(r.cd[i] > 0)
      if (i === 2 || i === 4 || (id === 3 && i === 3)) continue
      const cast = r.cast
      assert.ok(cast.wind > 0)
      r.step(cast.wind * 0.5)
      assert.equal(e.hp, hp)
      assert.ok(r.focus.visible)
      advance(r, cast.end)
      assert.equal(cast.index, cast.beats)
      assert.ok(e.hp < hp, kits[id].name + ' damage ' + i)
      assert.equal(r.cast, null)
    }
    if (id === 3) assert.ok(r.swap && r.activeGear === 1)
    r.immune = 0
    r.harm(5000)
    assert.ok(r.done)
  }
})
test('a tap between frames fires once and a salvo releases in eight beats', () => {
  const r = game(),
    e = dummy(r)
  r.press('M1')
  r.keys.delete('M1')
  advance(r, 0.32)
  assert.equal(r.side, 1)
  const before = e.hp
  r.skill(3)
  advance(r, 0.45)
  assert.equal(r.cast.index, 1)
  assert.ok(e.hp < before)
  advance(r, 1)
  const salvo = r.numbers.filter((n) => n.enemy === e)
  assert.ok(salvo.reduce((sum, n) => sum + n.hits, 0) > 1)
  for (const n of salvo) assert.equal(n.dmg, (n.crit ? 78 : 39) * n.hits)
})
test('boss rail locks before firing and stepping outside its bounds evades damage', () => {
  for (const move of [false, true]) {
    const r = game(),
      e = dummy(r, 3, 11)
    e.cd = r.immune = 0
    advance(r, 0.75)
    assert.equal(e.cue.kind, 'rail')
    assert.ok(e.cue.locked)
    const aim = e.cue.target.clone()
    if (move) r.p.x += 3.35
    advance(r, 0.7)
    assert.equal(r.incoming()?.kind, move ? undefined : 'rail')
    assert.deepEqual(e.cue.target, aim)
    assert.equal(r.hp, r.max)
    advance(r, 0.4)
    assert.equal(r.hp < r.max, !move)
    assert.equal(e.cue, null)
  }
})
test('stunning a creature or killing its caster removes the pending warning', () => {
  for (let type = 0; type <= 2; type++) {
    const r = game(),
      e = dummy(r, type, type ? 12 : 2)
    e.cd = 0
    advance(r, 0.56)
    assert.ok(e.cue.locked)
    assert.equal(r.shots.length, 0)
    const old = e.cue
    e.stun = 1
    r.step(0.02)
    assert.equal(e.cue, null)
    assert.equal(old.ray.parent, null)
    e.stun = e.cd = 0
    advance(r, 0.56)
    const next = e.cue
    r.hit(e, 2e6)
    r.step(0.02)
    assert.equal(next.ray.parent, null)
    for (let m of next.zones) assert.equal(m.o.parent, null)
    assert.equal(r.shots.length, 0)
  }
})
test('changing stages clears pending follow-ups, input and enemy casts', () => {
  const r = game(8)
  dummy(r)
  r.skill(3)
  advance(r, 0.5)
  assert.ok(r.cast.released)
  r.press('M2')
  r.keys.delete('M2')
  r.enter()
  assert.equal(r.cast, null)
  assert.equal(r.buffer.size, 0)
  assert.equal(r.shots.length, 0)
})
test('shops, shrine, drone, scrap and crafting affect the same run inventory', () => {
  const r = game()
  const use = (type) => {
    r.p.copy(r.objects.find((o) => o.type === type && !o.used).p)
    r.interact()
  }
  r.gold = 0
  use('Chest')
  assert.match(r.action(r.near()), /Need \$\d+ more/)
  assert.equal(
    r.inv.reduce((a, b) => a + b),
    0,
  )
  r.gold = 1000
  assert.doesNotMatch(r.action(r.near()), /Need/)
  r.lock = noop
  r.popup = (_title, _body, options) => options[0][1]()
  for (let type of ['Chest', 'Market', 'Drone', 'Shrine']) use(type)
  assert.ok(r.gold < 1000)
  assert.equal(r.drones.length, 1)
  assert.equal(
    r.inv.reduce((a, b) => a + b),
    4,
  )
  assert.ok(r.enemies.filter((e) => e.elite).length >= 3)
  use('Scrapper')
  assert.ok(r.inv[9] > 0)
  let before = r.inv[9]
  use('Printer')
  assert.equal(r.inv[9], before - 1)
  use('Cauldron')
  assert.equal(
    r.inv.reduce((a, b) => a + b),
    5,
  )
})

test('melee finishers reach distant targets and a gap resets the chain', () => {
  for (const [id, hits] of [
    [4, 3],
    [6, 4],
    [7, 3],
  ]) {
    const r = game(id),
      e = dummy(r, 0, 12)
    e.stun = 10 // Keep the dummy outside melee reach through the whole combo.
    for (let j = 0; j < hits; j++) {
      assert.ok(r.skill(0))
      assert.equal(r.cast.combo, j)
      advance(r, r.cd[0] + 0.04)
      assert.equal(e.hp < e.max, j === hits - 1)
    }
    advance(r, 1.2)
    r.skill(0)
    assert.equal(r.cast.combo, 0)
  }
})
test('wisp projectile follows its locked bearing and a later stun leaves it in flight', () => {
  const r = game(),
    e = dummy(r, 1, 12)
  e.cd = 0
  advance(r, 0.53)
  const target = e.cue.target.clone()
  assert.equal(r.shots.length, 0)
  r.p.x += 4
  advance(r, 0.32)
  assert.equal(r.shots.length, 1)
  const shot = r.shots[0]
  const bearing = target.clone().sub(shot.o.position).normalize()
  assert.ok(bearing.dot(shot.v.clone().normalize()) > 0.99999)
  assert.notEqual(target.x, r.p.x)
  e.stun = 1
  r.step(0.01)
  assert.equal(r.shots[0], shot)
})
test('guard, healing blink and charged equipment have distinct effects', () => {
  const b = game(7)
  b.immune = 0
  b.skill(2)
  b.harm(65)
  assert.equal(b.hp, b.max)
  advance(b, 2.02)
  assert.equal(b.guard.visible, false)
  const r = game(8),
    e = dummy(r)
  r.hp = r.max * 0.5
  r.skill(2)
  assert.ok(Math.abs(r.hp - 0.62 * r.max) < 0.001)
  r.equip = 1
  r.skill(4)
  assert.equal(e.hp, e.max)
  advance(r, 0.3)
  assert.ok(e.hp < e.max)
})

test('blade trails track the animated spear and expire after a spin', () => {
  const r = game(4)
  dummy(r, 0, 11)
  r.skill(3)
  advance(r, 0.61)
  const trail = r.fx.find((f) => f.o.geometry?.attributes.position.usage === T.DynamicDrawUsage)?.o
  assert.ok(trail && trail.geometry.drawRange.count > 0)
  const pos = trail.geometry.attributes.position
  const lastTip = new T.Vector3().fromBufferAttribute(pos, 1)
  advance(r, 0.06)
  assert.ok(lastTip.distanceTo(new T.Vector3().fromBufferAttribute(pos, 1)) > 0.25)
  advance(r, 0.51)
  assert.ok(r.fx.some((f) => f.o.material?.uniforms?.age && f.o.geometry?.type === 'PlaneGeometry'))
  advance(r, 1)
  assert.equal(trail.parent, null)
  assert.equal(r.fx.length, 0)
})
test('fast swings follow the tip between sparse frames on a nonuniform rig', async () => {
  const { bladeTrail } = await import('./effects.js')
  const gun = new T.Group()
  const rig = new T.Group()
  rig.scale.x = 0.82
  rig.add(gun)
  const tip = new T.Vector3(-0.131, 0.16, 1.04)
  const r = { t: 0, scene: new T.Scene(), fx: [], cast: { end: 1, elapsed: 0 } }
  bladeTrail(r, r.cast, gun, tip, '!#ff54bb')
  const trail = r.fx[0]
  trail.update()
  r.t += 0.065
  gun.rotation.y = Math.PI / 2
  trail.update()
  const g = trail.o.geometry
  assert.ok(g.drawRange.count >= 30)
  const read = (i) => new T.Vector3().fromBufferAttribute(g.attributes.position, i)
  assert.ok(read(1).distanceTo(gun.localToWorld(tip.clone())) < 1e-6)
  for (let i = 1; i <= g.drawRange.count / 3 + 1; i += 2) assert.ok(read(i).length() > 0.8)
  r.cast = null
  r.t += 0.2
  trail.update()
  assert.equal(g.drawRange.count, 0)
})

test('chain impacts bound debris, respect the ground and release their instance buffers', async () => {
  const { fragments } = await import('./fragments.js')
  const { dispose } = await import('./models.js')
  const r = { t: 2, scene: new T.Scene(), fx: [], ground: (x) => 2 + x * 0.2 }
  for (let j = 0; j < 24; j++) fragments(r, new T.Vector3(0, 2, 0), '!#ffcc44', 1.16)
  assert.equal(r.fx.length, 12)
  const burst = r.fx[0]
  const matrix = new T.Matrix4()
  for (let j = 0; j < 22; j++) {
    burst.update(j / 22)
    for (let k = 0; k < burst.o.count; k++) {
      burst.o.getMatrixAt(k, matrix)
      const p = new T.Vector3().setFromMatrixPosition(matrix)
      assert.ok(p.y >= r.ground(p.x))
    }
  }
  let buffers = 0
  for (const { o } of r.fx) {
    o.addEventListener('dispose', () => buffers++)
    o.material.addEventListener('dispose', () => buffers++)
    dispose(o)
  }
  assert.equal(buffers, 24)
})

test('gravity windup contracts, releases on cue and clears during a stage change', () => {
  const r = game(8)
  const enemy = dummy(r, 2, 6)
  const spiral = r.focus.children.find((o) => o.material?.uniforms?.progress)
  r.skill(3)
  advance(r, 0.12)
  const radius = spiral.scale.x
  advance(r, 0.22)
  assert.ok(spiral.scale.x < radius && r.focus.visible)
  assert.equal(enemy.hp, enemy.max)
  advance(r, 0.12)
  assert.equal(r.focus.visible, false)
  assert.equal(enemy.hitCount, 1)
  const field = r.fx.find((f) => f.o.geometry === spiral.geometry).o
  const location = field.position.clone()
  advance(r, 0.12)
  assert.ok(field.position.equals(location))
  let disposed = 0
  for (const o of [spiral, field]) o.material.addEventListener('dispose', () => disposed++)
  r.enter()
  assert.equal(disposed, 2)
  assert.equal(r.fx.length, 0)
  assert.equal(r.focus.visible, false)
})

test('a hovering enemy between the player and lens clears the view without despawning', () => {
  const r = game()
  const e = dummy(r, 1, 10)
  r.step(0.02)
  assert.ok(e.m.visible)
  e.p.copy(r.cam.position).lerp(r.p, 0.17)
  e.stun = 1
  for (let j = 0; j < 16; j++) {
    e.phase = (j * Math.PI) / 8
    r.step(0.02)
    assert.equal(e.m.visible, false)
  }
  assert.ok(r.live.includes(e))
  e.p.copy(r.p).add(new T.Vector3(0, 3, -6))
  r.step(0.02)
  assert.ok(e.m.visible)
})

test('stride responds to actual travel and landing compression settles', () => {
  const r = game(4)
  dummy(r, 0, 20)
  const m = r.model
  const rest = m.rig.position.y
  r.keys.add('KeyD')
  advance(r, 0.36)
  assert.ok(m.gait.x < -0.9 && Math.abs(m.gait.z) < 0.01)
  r.keys.clear()
  r.keys.add('KeyS')
  advance(r, 0.38)
  assert.ok(m.gait.z < -0.9)
  r.keys.clear()
  r.step(0.02)
  const stop = m.gait.phase
  advance(r, 0.22)
  assert.equal(m.gait.phase, stop)
  r.keys.add('Space')
  r.step(0.02)
  r.keys.clear()
  advance(r, 0.32)
  assert.ok(m.gait.air > 0.9)
  assert.ok(Math.abs(m.legs[0].rotation.x - m.legs[1].rotation.x) > 0.4)
  advance(r, 0.58)
  assert.equal(r.air, 0)
  assert.ok(m.rig.position.y < rest - 0.11)
  advance(r, 0.42)
  assert.ok(Math.abs(m.rig.position.y - rest) < 0.035)
})

test('spear passes continuously through the contact pose and follows through', () => {
  const r = game(4)
  const e = dummy(r)
  e.stun = 3
  const tip = () => r.model.guns[0].localToWorld(new T.Vector3(0, 0, 1.87))
  r.skill(0)
  r.step(r.cast.wind - 0.062)
  const wind = tip()
  r.step(0.061)
  assert.equal(e.hp, e.max)
  const pre = tip()
  r.step(0.002)
  assert.ok(e.hp < e.max)
  const contact = tip()
  assert.ok(contact.distanceTo(pre) < 0.13)
  r.step(0.065)
  const after = tip()
  assert.ok(wind.x > contact.x + 0.65 && after.x < contact.x - 0.65)
})

test('a struck enemy alone flashes and tumbles without moving its hitbox', () => {
  const r = game()
  const e = dummy(r),
    other = r.spawn(0, r.p.x + 4, r.p.z - 3)
  other.stun = e.stun = 4
  const surface = (m) => m.visual.children.find((o) => o.material?.isMeshPhongMaterial)
  const original = surface(e).material
  assert.equal(surface(other).material, original)
  const z = e.p.z
  r.hit(e, 42)
  advance(r, 0.06)
  assert.notEqual(surface(e).material, original)
  assert.equal(surface(other).material, original)
  assert.equal(e.p.z, z)
  assert.ok(e.visual.position.z < -0.13)
  advance(r, 0.24)
  assert.equal(surface(e).material, original)
  assert.ok(Math.abs(e.visual.position.z) < 1e-6)
  r.hit(e, 2e6)
  const reward = r.gold
  advance(r, 0.22)
  assert.ok(!r.live.includes(e) && e.m.parent === r.scene)
  assert.ok(e.visual.position.z < -0.55)
  assert.equal(e.p.z, z)
  advance(r, 0.5)
  assert.equal(e.m.parent, null)
  assert.equal(r.gold, reward)
})

test('damage direction, immunity and the last pose respect simulation time', () => {
  const r = game(7)
  dummy(r)
  r.immune = 0
  r.harm(18, 1, r.p.clone().add(new T.Vector3(5, 0, 0)))
  const h = r.model.hurt
  assert.ok(h.x > 0.99)
  r.harm(80, 0, r.p.clone().add(new T.Vector3(-5, 0, 0)))
  assert.equal(r.model.hurt, h)
  advance(r, 0.06)
  assert.ok(r.model.rig.position.x > 0.04)
  advance(r, 0.34)
  assert.ok(Math.abs(r.model.rig.position.x) < 0.01)
  let count = 0
  r.popup = () => count++
  r.harm(5000)
  const time = r.t
  advance(r, 0.43)
  assert.ok(r.done && r.model.rig.position.y < 0.7)
  assert.equal(count, 0)
  advance(r, 0.68)
  assert.equal(r.t, time)
  assert.equal(count, 1)
  assert.equal(r.hp, 0)
})

test('Kestrel draws toward an offset target and relaxes the string on release', () => {
  const r = game(1),
    e = dummy(r, 1, 11)
  e.stun = 3
  e.p.x = r.p.x + 6
  r.pitch = 0
  r.skill(0)
  r.step(0.15)
  assert.equal(r.target, e)
  assert.ok(r.model.aimYaw < -0.38)
  const strings = r.model.guns[1].userData.strings
  assert.ok(strings.every((line) => line.scale.z > 3))
  r.step(0.077)
  assert.ok(strings.every((line) => line.scale.z === 1))
  assert.ok(e.hp < e.max)
})

test('guardian raises its arms for a slam and drives them down on the damage beat', () => {
  const r = game()
  r.p.copy(r.gate)
  r.activate()
  const e = r.boss
  e.attacks = 2
  e.cd = 0
  r.step(0.02)
  assert.equal(e.cue.kind, 'slam')
  advance(r, 1.12)
  const arm = e.visual.userData.arms[0]
  const high = e.visual.position.y
  assert.ok(arm.rotation.x < -2 && high > 0.9)
  assert.equal(e.attacks, 2)
  advance(r, 0.32)
  assert.equal(e.attacks, 3)
  assert.ok(arm.rotation.x > -1 && e.visual.position.y < -0.9)
  advance(r, 0.38)
  assert.ok(Math.abs(e.visual.position.y) < 0.02)
})

test('the lance finisher connects once if the tip has already passed a close enemy', () => {
  const r = game(4)
  const e = dummy(r, 0, 1.48)
  r.pitch = 0.29
  e.stun = 3
  const behind = r.spawn(0, r.p.x, r.p.z + 2)
  behind.stun = 3
  r.comboAt = r.t
  r.combo = 2
  r.skill(0)
  advance(r, 0.2)
  assert.ok(e.hp < e.max)
  assert.equal(r.numbers.length, 1)
  assert.equal(behind.hp, behind.max)
})

test('expanded regions have 5x the previous playable area, walkable grades and level gate arenas', () => {
  assert.ok(Math.abs((2 * LIMIT) ** 2 - 5 * (78 * Math.sqrt(3)) ** 2) < 1e-7)
  for (let i = 0; i < 6; i++) {
    let lo = Infinity,
      hi = -Infinity
    for (let x = -LIMIT; x <= LIMIT; x += 1)
      for (let z = -LIMIT; z <= LIMIT; z += 1) {
        const y = height(x, z, i)
        lo = Math.min(lo, y)
        hi = Math.max(hi, y)
        for (const [u, v] of [
          [x + 1, z],
          [x, z + 1],
        ])
          assert.ok(Math.abs(height(u, v, i) - y) < 1.2)
      }
    assert.ok(hi - lo > 38)
    for (const [x, z] of clearings(i)) {
      const y = height(x, z, i)
      for (let a = 0; a < 2 * Math.PI; a += 0.13) {
        // Full 13 m charging dome plus 2 m of random gate displacement.
        assert.ok(Math.abs(height(x + 15 * Math.cos(a), z + 15 * Math.sin(a), i) - y) < 0.05)
      }
      assert.ok(clearPath({ x, y, z }, { x: x + 12, y, z }, i, 1, 1))
    }
    for (const {
      from: [x, z],
    } of routes(i).pads) {
      for (let a = 0; a < 2 * Math.PI; a += 0.2)
        assert.ok(
          Math.abs(height(x + 2 * Math.cos(a), z + 2 * Math.sin(a), i) - height(x, z, i)) < 0.05,
        )
    }
  }
})

test('each portal can move between five sites without changing the terrain', () => {
  for (let i = 0; i < 5; i++) {
    const sites = clearings(i)
    assert.equal(new Set(sites.map(([x, z]) => x + ',' + z)).size, 5)
    sites.forEach(([x, z], j) => {
      const [u, v] = gateSite(i, () => (j + 0.5) / sites.length)
      assert.ok(Math.hypot(u - x, v - z) <= 2)
      assert.ok(Math.max(Math.abs(u), Math.abs(v)) + 13 < LIMIT)
      assert.ok(Math.hypot(u, v - START) > 40)
    })
  }
})

test('ridges screen each gate at spawn while high ground reveals its sparks', () => {
  for (let i = 0; i < 5; i++) {
    const summits = routes(i).caches.map(([x, z]) => ({ x, z, y: height(x, z, i) + 4 }))
    for (const [x, z] of clearings(i)) {
      const distance = Math.hypot(x, z - START)
      const camera = {
        x: (-x * 7.4) / distance,
        y: height(0, START, i) + 4.1,
        z: START - ((z - START) * 7.4) / distance,
      }
      for (let a = 0; a < Math.PI * 2; a += 0.5) {
        const gate = { x: x + 2 * Math.cos(a), y: height(x, z, i), z: z + 2 * Math.sin(a) }
        assert.equal(clearPath(camera, gate, i, 0, 4.2), false)
        assert.ok(summits.some((view) => clearPath(view, gate, i, 0, 10)))
      }
    }
  }
})

test('the launch network in every region connects nine stops with return trips', () => {
  for (let i = 0; i < 6; i++) {
    const { pads } = routes(i)
    const stops = new Map(pads.map(({ to }) => [to.join(','), to]))
    assert.equal(stops.size, 9)
    const edges = new Map([...stops.keys()].map((key) => [key, new Set()]))
    for (const {
      from: [x, z],
      to,
    } of pads) {
      const near = [...stops].filter(([, [u, v]]) => Math.hypot(x - u, z - v) < 19)
      assert.equal(near.length, 1)
      const key = near[0][0]
      assert.notEqual(key, to.join(','))
      edges.get(key).add(to.join(','))
    }
    const seen = new Set(['0,' + START])
    for (const start of seen)
      for (const end of edges.get(start)) {
        assert.ok(edges.get(end).has(start))
        seen.add(end)
      }
    assert.equal(seen.size, stops.size)
  }
})

test('all 72 trails follow pad pairs and leave clearance around solid scenery', () => {
  for (let i = 0; i < 6; i++) {
    const { stops, paths } = network(i)
    assert.equal(paths.length, 12)
    const rocks = obstacles(i)
    for (const { start, end, points } of paths) {
      assert.equal(points[0], stops[start])
      assert.equal(points.at(-1), stops[end])
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1], b = points[j]
        for (let k = 0; k <= 10; k++) {
          const x = a.x + (b.x - a.x) * k / 10
          const z = a.z + (b.z - a.z) * k / 10
          assert.ok(trailDistance(x, z, i) < 1, 'continuous running surface')
          assert.ok(rocks.every(o => Math.hypot(x - o.x, z - o.z) > o.radius + 2.6))
        }
      }
    }
  }
})

test('trail sprint and discoveries work on foot and reset on region change', () => {
  const r = game()
  const p = r.network.paths[0].points[5]
  r.p.set(p.x, r.ground(p.x, p.z), p.z)
  r.press('KeyW')
  r.press('KeyF')
  r.move(0.02)
  assert.ok(r.trailSprint)
  assert.ok(Math.abs(p.z - r.p.z - r.k.speed * 1.51 * 1.25 * 0.02) < 1e-6)
  r.keys.clear()
  const site = r.network.stops[1]
  r.p.set(site.x, r.ground(site.x, site.z), site.z)
  r.air = 4
  r.visitStop()
  assert.equal(r.surges, 0)
  r.air = 0
  r.step(0.02)
  r.step(0.02)
  assert.equal(r.surges, 1)
  assert.equal(r.beacons[0].model.visible, false)
  r.stage++
  r.enter()
  assert.equal(r.visited.size, 1)
  assert.equal(r.surges, 0)
})

test('lightning applies once per attack, skips drones and targets the closest two neighbors', () => {
  const r = game()
  const e = dummy(r, 0, 5)
  const near = [2, 3, 4, 16].map(x => r.spawn(0, x, e.p.z))
  r.surges = 2
  r.inv[2] = 10
  r.hit(e, 10, 0.45, new Set(), r.p.clone())
  assert.equal(r.surges, 2)
  r.cast = {}
  const before = e.hp
  r.strike(e, 20)
  assert.equal(before - e.hp, 104)
  assert.equal(r.surges, 1)
  assert.deepEqual(near.map(x => x.hp < x.max), [true, true, false, false])
  assert.equal(r.numbers.filter(n => n.electric).length, 3)
  r.t += 0.12
  r.strike(e, 20)
  assert.equal(r.surges, 1)
  r.cast = {}
  r.strike(e, 20)
  assert.equal(r.surges, 0)
})

test('all 144 launches clear the ground, and all summit caches reward exactly once per region', () => {
  const r = game(4)
  for (let i = 0; i < 6; i++) {
    if (i) {
      r.stage = i
      r.enter()
    }
    assert.equal(r.p.z, START)
    assert.equal(r.pads.length, 24)
    const loot = r.objects.filter((o) => ['Chest', 'Drone', 'Market', 'Shrine'].includes(o.type))
    assert.ok(loot.length >= 100)
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        assert.ok(loot.some((o) => x * o.p.x > 75 && z * o.p.z > 75))
      }
    for (const { p } of r.objects) {
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= LIMIT)
      assert.equal(p.y, r.ground(p.x, p.z))
    }
    for (const [index, pad] of r.pads.entries()) {
      r.p.copy(pad.p)
      if (index % 2 === 0) r.interact()
      else {
        r.keys.add('Space')
        r.move(0.02)
        r.keys.clear()
      }
      assert.ok(r.flight)
      assert.ok(r.flight.duration < 2.5 && r.flight.lift < 40)
      assert.ok(r.objects.every((o) => o.p.distanceTo(pad.goal) > 3))
      for (let j = 0; r.flight && j < 150; j++) {
        r.move(0.02)
        assert.ok(r.p.y >= r.ground(r.p.x, r.p.z) - 1e-5)
      }
      assert.equal(r.flight, null)
      assert.ok(r.p.distanceTo(pad.goal) < 1e-6)
    }
    const caches = r.objects.filter((o) => o.type === 'Cache')
    assert.equal(caches.length, 3)
    for (const cache of caches) {
      const before = r.inv[cache.reward],
        enemies = r.live.length
      r.p.copy(cache.p)
      r.interact()
      r.interact()
      assert.equal(r.inv[cache.reward], before + 1)
      assert.equal(r.live.length, enemies + 2)
      assert.ok(r.live.slice(-2).every((e) => e.elite))
    }
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        r.p.set(x * (LIMIT + 5), 0, z * (LIMIT + 5))
        r.move(0.02)
        assert.equal(r.p.x, x * LIMIT)
        assert.equal(r.p.z, z * LIMIT)
      }
  }
})

test('36 skyway launches cover the missing spokes and clear the terrain both ways', () => {
  const r = game()
  for (let stage = 0; stage < 6; stage++) {
    if (stage) { r.stage = stage; r.enter() }
    const spokes = r.launchers.filter(p => p.goal.x === 0 && p.goal.z === 0)
    assert.equal(spokes.length, 7)
    assert.equal(r.skyways.length, 6)
    const directions = r.network.skyways
    for (const {start, end} of directions) {
      assert.ok(directions.some(b => b.start === end && b.end === start))
      assert.ok(!routes(stage).pads.some(b => b.start === start && b.end === end))
    }
    for (const [i, pad] of r.skyways.entries()) {
      assert.ok(pad.rotor)
      assert.ok(r.objects.every(o => o === pad || o.p.distanceTo(pad.p) > 5))
      r.p.copy(pad.p)
      if (i % 2) {
        r.press('Space')
        r.move(.02)
        r.keys.clear()
      } else r.interact()
      assert.ok(r.flight && r.flight.duration < 2.6)
      assert.equal(r.flight.label, pad.label)
      assert.ok(r.flight.lift < 45)
      for (let j = 0; j < 140 && r.flight; j++) {
        r.move(.02)
        assert.ok(r.p.y >= r.ground(r.p.x, r.p.z) - 1e-5)
      }
      assert.equal(r.flight, null)
      assert.ok(r.p.distanceTo(pad.goal) < 1e-6)
    }
  }
  assert.equal(r.landings, 0)
})

test('arm only on descent, strike once, stun nearby mobs and absorb exactly one hit', () => {
  const r = game()
  r.enemies = []
  const pad = r.skyways[0]
  r.p.copy(pad.p)
  const {x,z} = pad.goal
  const near = r.spawn(0, x + 3, z), far = r.spawn(0, x + 11, z)
  const boss = r.spawn(3, x + 4, z)
  near.hp = near.max = 999
  r.surges = 1
  r.interact()
  r.interact()
  assert.ok(!r.flight.armed)
  while (r.flight.age < r.flight.duration * .7) r.move(.02)
  r.interact()
  r.interact()
  assert.ok(r.flight.armed)
  while (r.flight) r.move(.02)
  assert.equal(r.landings, 1)
  assert.equal(r.barrier, 8)
  assert.equal(r.surges, 1)
  assert.ok(near.stun > 0 && near.hp < near.max)
  assert.ok(boss.hp < boss.max && boss.stun === 0)
  assert.equal(far.hp, far.max)
  r.immune = 0
  const hp = r.hp
  r.harm(20, 1)
  assert.equal(r.hp, hp)
  assert.equal(r.burn, 0)
  assert.equal(r.barrier, 0)
  r.immune = 0
  r.harm(20)
  assert.ok(r.hp < hp)
  r.p.copy(r.pads[0].p)
  r.interact()
  r.flight.age = r.flight.duration * .8
  r.interact()
  assert.ok(r.flight.armed)
  r.skill(2)
  assert.equal(r.flight, null)
  assert.equal(r.barrier, 0)
})

test('bolt warning and impact share a swept volume and reject shots that miss', async () => {
  const {boltContact} = await import('./run.js')
  const p = new T.Vector3(0,0,0)
  const shot = {o:{position: new T.Vector3(0,1,-6)}, v: new T.Vector3(0,0,12), life: 2}
  assert.ok(Math.abs(boltContact(p, shot, 1) - 5.12 / 12) < 1e-6)
  assert.equal(boltContact(p, shot, .3), Infinity)
  shot.o.position.x = .91
  assert.equal(boltContact(p, shot, 1), Infinity)
  shot.o.position.set(0,3,-6)
  assert.equal(boltContact(p, shot, 1), Infinity)
  shot.v.set(0,-10,0)
  shot.o.position.z = 0
  assert.ok(Math.abs(boltContact(p, shot, 1) - .058) < 1e-6)
  shot.life = .05
  assert.equal(boltContact(p, shot, 1), Infinity)
})

test('one projectile returns per active evade and a dead caster cannot take another hit', () => {
  const r = game(7)
  const caster = dummy(r, 1, 6)
  const target = r.p.clone().add(new T.Vector3(0,1.1,0))
  r.immune = 0
  r.projectile(caster, target)
  r.projectile(caster, target)
  assert.equal(r.incoming().kind, 'bolt')
  r.p.x += 2
  assert.equal(r.incoming(), null)
  r.p.x -= 2
  r.skill(2)
  r.surges = 1
  r.threats(.75)
  assert.equal(r.shots.length, 0)
  assert.equal(r.returns, 1)
  assert.equal(r.surges, 1)
  assert.equal(r.hp, r.max)
  assert.equal(caster.hitCount, 1)
  assert.ok([22,44].includes(caster.max - caster.hp))
  r.projectile(caster, target)
  caster.hp = 0
  r.evaded = false
  r.threats(.75)
  assert.equal(r.returns, 1)
})

test('moving an undiscovered gate leaves both HUD and terrain map unchanged', async () => {
  const { draw } = await import('./hud.js')
  const { chart } = await import('./atlas.js')
  const r = game()
  r.move(0.02)
  const original = document.querySelector
  function capture(x, z) {
    r.gate.set(x, r.ground(x, z), z)
    const calls = [],
      ui = {}
    r.$ = (id) => (ui[id] ??= { style: {} })
    r.ctx = new Proxy(
      {
        canvas: context.canvas,
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      },
      { get: (target, key) => target[key] ?? ((...args) => calls.push([key, ...args])) },
    )
    document.querySelector = () => ({ getContext: () => r.ctx })
    draw(r)
    chart(
      r,
      (_title, html) => {
        ui.map = html
      },
      noop,
      noop,
    )
    return { calls, ui }
  }
  try {
    const first = capture(-48, 43)
    assert.deepEqual(capture(48, -45), first)
    assert.deepEqual(capture(-8, -42), first)
    assert.doesNotMatch(first.ui.map, /gate|teleporter|waypoint/i)
    assert.equal(first.ui.prompt.innerHTML, '')
  } finally {
    document.querySelector = original
  }
})

test('a mortar shell follows its locked patch and disappears on interruption', () => {
  const r = game()
  const e = dummy(r, 2, 12)
  e.cd = r.immune = 0
  advance(r, 0.55)
  const cue = e.cue
  assert.equal(cue.kind, 'mortar')
  const patch = cue.zones[0].o
  const shell = patch.children[0]
  const launch = shell.position.clone()
  r.p.x += 8
  advance(r, 0.39)
  assert.ok(shell.position.y > launch.y + 1)
  advance(r, 0.48)
  assert.ok(shell.position.distanceTo(cue.target) < 2.5)
  assert.equal(r.hp, r.max)
  e.stun = 1
  r.step(0.02)
  assert.equal(patch.parent, null)
  assert.equal(e.cue, null)
  assert.equal(e.attacks, 0)
})

test('guardian fan indicators match projectiles even at the phase change', () => {
  const r = game()
  const e = dummy(r, 3, 12)
  e.attacks = 1
  e.cd = 0
  advance(r, 0.88)
  const { rays } = e.cue
  const visible = () => rays.filter(({ line }) => line.visible)
  assert.equal(visible().length, 2)
  e.hp = 0.4 * e.max
  advance(r, 0.24)
  assert.equal(visible().length, 4)
  const paths = visible().map(({ line }) => new T.Vector3(0, 1, 0).applyQuaternion(line.quaternion))
  advance(r, 0.06)
  assert.equal(e.cue, null)
  assert.ok(rays.every(({ line }) => !line.parent))
  assert.equal(r.shots.length, 5)
  for (const d of paths) assert.ok(r.shots.some(({ v }) => d.angleTo(v) < 0.025))
})

test('tracers retain the release point and expire, including after a kill', () => {
  const r = game(0)
  const e = dummy(r, 2, 9)
  e.hp = 1
  r.skill(0)
  advance(r, 0.08)
  assert.equal(r.confirm.rank, 3)
  const trace = r.fx.find((f) => f.o.material?.uniforms?.bend).o
  const target = trace.material.uniforms.end.value
  const z = target.z
  e.p.z += 10
  assert.equal(target.z, z)
  advance(r, 0.86)
  assert.equal(trace.parent, null)
  assert.equal(r.fx.length, 0)
  assert.equal(r.numbers.length, 0)
})

test('Kestrel nocks an arrow during draw and releases it with the string', () => {
  const r = game(1)
  dummy(r, 1, 11)
  const { arrow, strings } = r.model.guns[1].userData
  r.skill(0)
  advance(r, 0.14)
  assert.equal(arrow.visible, true)
  assert.ok(Math.abs(arrow.position.z - (-0.07 - strings[0].scale.z * 0.172)) < 0.001)
  advance(r, 0.12)
  assert.equal(arrow.visible, false)
})

test('a shield block emits sparks without triggering damage or flinch', () => {
  const r = game(7)
  dummy(r)
  r.skill(2)
  advance(r, 0.22)
  r.harm(77)
  assert.equal(r.guard.userData.lastBlock, r.t)
  assert.equal(r.hp, r.max)
  assert.equal(r.model.hurt, undefined)
  assert.ok(r.fx.length > 0)
  advance(r, 0.45)
  assert.equal(r.fx.length, 0)
})

test('both Foundry cannons, Bulldoze and the Arc mine leave finite effects that expire', () => {
  const r = game(3)
  const e = dummy(r, 2, 3)
  e.stun = 10
  r.skill(0)
  advance(r, 0.2)
  assert.ok(e.hp < e.max)
  const afterRotor = e.hp
  assert.ok(r.skill(3))
  assert.ok(r.skill(0))
  advance(r, 0.5)
  assert.ok(e.hp < afterRotor)
  const afterShell = e.hp
  assert.ok(r.skill(4))
  advance(r, 0.3)
  assert.ok(e.hp < afterShell)
  const afterMine = e.hp
  assert.ok(r.skill(2))
  advance(r, 0.08)
  assert.ok(e.hp < afterMine)
  for (const { o } of r.fx) {
    o.updateMatrixWorld()
    o.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
  }
  advance(r, 1.1)
  assert.equal(r.fx.length, 0)
})

test('changing input labels keeps the current combat buttons and cooldown display', () => {
  const hints = Array.from({ length: 5 }, () => ({ textContent: '' }))
  const bar = {
    querySelectorAll: (selector) => {
      assert.equal(selector, 'kbd')
      return hints
    },
  }
  const r = game()
  r.$ = (id) => {
    assert.equal(id, 'bar')
    return bar
  }
  r.cd[3] = 8
  const skill = r.labels[3]
  skill.textContent = '8'
  r.touch = true
  r.labelControls()
  assert.deepEqual(
    hints.map((el) => el.textContent),
    ['Fire', 'Alt', 'Move', 'Skill', 'Gear'],
  )
  r.touch = false
  r.labelControls()
  assert.deepEqual(
    hints.map((el) => el.textContent),
    ['M1', 'M2', 'Shift', 'R', 'Q'],
  )
  assert.equal(r.cd[3], 8)
  assert.equal(r.labels[3], skill)
  assert.equal(skill.textContent, '8')
})

test('kill momentum rewards an uninterrupted chain and expires cleanly', () => {
  const r = game()
  r.spawnIn = 999
  for (let i = 0; i < 5; i++) {
    const e = r.spawn(0, r.p.x + 4 + i, r.p.z - 4)
    e.hp = e.max = 1
    r.hit(e, 1e6)
  }
  assert.equal(r.kills, 5)
  assert.equal(r.streak, 5)
  assert.equal(r.totalDamage, 5)
  assert.equal(r.streakTimer, 5.5)
  assert.ok(r.gold > 40)
  advance(r, 5.7)
  assert.equal(r.streak, 0)
  assert.equal(r.bestStreak, 5)
})

test('active dodge reports a perfect evade without changing health', () => {
  const r = game(7)
  const hp = r.hp
  r.harm(80)
  assert.equal(r.perfectDodges, 0)
  r.skill(2)
  r.harm(80, 0, r.p.clone().add(new T.Vector3(4, 0, 0)))
  assert.equal(r.hp, hp)
  assert.equal(r.perfectDodges, 1)
  assert.ok(r.impactPulse > 0)
  assert.ok(Math.abs(r.cd[2] - 4.9) < 1e-6)
  advance(r, 0.44)
  const cd = r.cd[2]
  r.harm(80)
  assert.equal(r.cd[2], cd)
  assert.equal(r.perfectDodges, 1)
})

test('a tap just before landing jumps once and older taps expire', () => {
  const r = game()
  dummy(r, 1, 15)
  const tap = () => {
    r.press('Space')
    r.keys.delete('Space')
  }
  tap()
  advance(r, 0.2)
  assert.ok(r.air > 0)
  tap()
  advance(r, 0.8)
  assert.equal(r.air, 0)
  tap()
  advance(r, 0.79)
  tap()
  advance(r, 0.18)
  assert.ok(r.air > 0 && r.jump > 0)
  advance(r, 1)
  assert.equal(r.air, 0)
})

test('rapid critical hits share one total per enemy and expire with the shockwave', () => {
  const r = game()
  const e = dummy(r)
  r.inv[2] = 10
  r.hit(e, 20)
  r.hit(e, 15)
  assert.equal(r.numbers.length, 1)
  assert.equal(r.numbers[0].dmg, 70)
  assert.equal(r.numbers[0].hits, 2)
  assert.equal(e.damageTrail.hp, e.max)
  const wave = r.fx.find(f => f.o.geometry?.type === 'SphereGeometry')
  assert.ok(wave)
  advance(r, 0.8)
  assert.equal(wave.o.parent, null)
  assert.equal(r.numbers.length, 0)
})

test('automatic target selection skips covered, distant and defeated foes', () => {
  const r = game(1)
  const near = dummy(r, 0, 4)
  const far = r.spawn(0, 0, START - 80)
  const hidden = r.spawn(0, 0, START - 6)
  hidden.p.y = r.p.y - 30
  const dead = r.spawn(0, 0, START - 3)
  dead.hp = 0
  assert.equal(clearPath(r.p, hidden.p, 0, 1.53), false)
  assert.ok(far.p.distanceTo(r.p) > 72)
  assert.deepEqual(r.visibleTargets(r.p, 72, 1.53), [near])
})

test('summit pairs grant one deferred choice each, even across regions', () => {
  const r = game()
  const caches = r.objects.filter(o => o.type === 'Cache')
  r.enemies = []
  for (const cache of caches.slice(0, 2)) {
    cache.reward = 4
    r.p.copy(cache.p)
    r.interact()
  }
  assert.equal(r.summitEnemies, 4)
  const [a, b, c, d] = r.live
  r.hit(a, 1e5)
  r.hit(c, 1e5)
  assert.equal(r.rewards.length, 0)
  r.hit(b, 1e5)
  r.hit(b, 1e5)
  assert.equal(r.rewards.length, 1)
  r.hit(d, 1e5)
  assert.equal(r.summitEnemies, 0)
  assert.equal(r.summits, 2)
  r.stage++
  r.enter()
  assert.equal(r.rewards.length, 2)
  const choices = r.rewards[0]
  assert.equal(new Set(choices).size, 3)
  let actions
  r.popup = (_, __, buttons) => { actions = buttons }
  r.chooseReward(noop)
  actions[3][1]()
  assert.equal(r.rewards.length, 2)
  r.chooseReward(noop)
  assert.equal(r.rewards[0], choices)
  const before = r.inv[choices[1]]
  actions[1][1]()
  actions[1][1]()
  assert.equal(r.inv[choices[1]], before + 1)
  assert.equal(r.rewards.length, 1)
  assert.equal(r.rewards[0], caches[1].offers)
})

test('burn and frost refresh without duplicate particles and Iron Guard blocks burn ticks', () => {
  const r = game(7)
  r.enemies = []
  r.spawnIn = 99
  r.immune = 0
  r.harm(1, 1)
  const embers = r.statusFX.burn
  advance(r, 0.44)
  r.harm(1, 1)
  assert.equal(r.statusFX.burn, embers)
  advance(r, 0.42)
  r.harm(1, 2)
  const ice = r.statusFX.slow
  assert.ok(ice.o.parent && embers.o.parent)
  r.skill(2)
  const hp = r.hp
  advance(r, 1.8)
  assert.equal(r.hp, hp)
  assert.equal(ice.o.parent, null)
  advance(r, 0.4)
  assert.equal(embers.o.parent, null)
})

test('guardian enters the faster phase only once and the HUD matches the attack pattern', () => {
  const r = game()
  const e = r.boss = dummy(r, 3, 9)
  const ui = {}
  r.$ = id => ui[id] ??= { style: {} }
  e.hp = e.max * 0.47
  const before = r.fanCount(e)
  r.hit(e, 5)
  r.hit(e, 5)
  r.visuals(0.01)
  assert.equal(r.fanCount(e), before + 1)
  assert.equal(r.log.filter(entry => entry.text.includes('enraged')).length, 1)
  assert.match(ui.boss.innerHTML, /Enraged/)
})

const { icon } = await import('./icons.js')
const { gear, items } = await import('./rules.js')
const { pilot, pose, dispose } = await import('./models.js')
const { beast } = await import('./foes.js')
const { station } = await import('./world.js')
test('inventory art is unique and independent of ability glyphs', () => {
  const symbols = [...gear, ...items].map((row) => icon(row[2]))
  assert.equal(new Set(symbols).size, symbols.length)
  assert.ok(!symbols.includes(icon('cube')))
})
test('both finishes, elite silhouettes and guardian trim have finite bounds', () => {
  const check = (o) => {
    o.updateMatrixWorld(true)
    o.traverse((child) => {
      if (!child.isMesh) return
      child.geometry.computeBoundingSphere()
      assert.ok(Number.isFinite(child.geometry.boundingSphere.radius))
      assert.ok(child.matrixWorld.elements.every(Number.isFinite))
    })
    dispose(o)
  }
  for (let i = 0; i < kits.length; i++)
    for (const polar of [true, false]) {
      const m = pilot(i, polar)
      pose(m, 1)
      check(m.root)
    }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) check(beast(i, 0, j))
  for (let i = 0; i < 6; i++) check(beast(3, i, 0))
  for (const role of ['Gunner', 'Medic']) check(station('Drone', role))
})

test('all six stages rotate 15 different regular mobs before repeating, independently of the guardian and reinforcements', async () => {
  const { rosters } = await import('./roster.js')
  const { lords } = await import('./foes.js')
  const r = game()
  const names = new Set()
  for (let stage = 0; stage < 6; stage++) {
    if (stage) {
      r.stage = stage
      r.enter()
    }
    r.step(0.016)
    // The moon starts its boss automatically.
    if (!r.boss) r.activate()
    assert.equal(r.boss.visual.name, lords[stage])
    assert.equal(r.boss.mob, null)
    assert.equal(r.boss.visual.userData.fins.length, 2)
    const pack = r.enemies.filter(e => !e.boss)
    assert.equal(pack.length, 4)
    for (let type = 0; type < 3; type++) {
      const add = r.spawn(type, undefined, undefined, true)
      assert.equal(add.mob.type, type)
      assert.ok(add.elite)
    }
    while (pack.length < 15) pack.push(r.spawn())
    assert.equal(new Set(pack.map(e => e.mob.form)).size, 15)
    assert.deepEqual(new Set(pack.map(e => e.mob)), new Set(rosters[stage]))
    for (let i = 0; i < 15; i += 3) {
      assert.deepEqual(pack.slice(i, i + 3).map(e => e.type).sort(), [0, 1, 2])
    }
    for (const e of pack) {
      names.add(e.visual.name)
      assert.equal(e.visual.name, e.mob.name)
      assert.ok(e.hp > 0)
      r.prepare(e)
      assert.equal(e.cue.kind, ['bite', 'bolt', 'mortar'][e.type])
      r.enemyStep(e, e.cue.wind + 0.01)
      assert.ok(e.cue.locked)
      r.enemyStep(e, e.cue.lock)
      assert.equal(e.cue, null)
      assert.equal(e.attacks, 1)
      assert.ok(e.cd > 0)
      e.visual.updateMatrixWorld(true)
      e.visual.traverse(child => {
        assert.ok(child.matrixWorld.elements.every(Number.isFinite), e.visual.name)
        if (child.isMesh) {
          child.geometry.computeBoundingSphere()
          assert.ok(Number.isFinite(child.geometry.boundingSphere.radius), e.visual.name)
        }
      })
    }
  }
  assert.equal(names.size, 90)
  dispose(r.scene)
})

test('directional dash captures a tap and travels the same distance at different frame rates', () => {
  const r = game()
  r.spawnIn = 999
  r.enemies = []
  const start = r.p.clone()
  for (const dt of [1 / 24, 1 / 60, 1 / 120]) {
    r.p.copy(start)
    r.yaw = 0
    r.cd[2] = 0
    r.press('KeyD')
    r.press('ShiftLeft')
    r.keys.clear()
    r.step(dt)
    r.yaw = Math.PI
    while (r.dash > 0) r.step(dt)
    assert.ok(Math.abs(r.p.x - start.x - 39 * 0.233) < 1e-6)
    assert.equal(r.p.z, start.z)
  }
  r.yaw = 0
  r.joy = [-0.5, -0.5]
  for (const id of [0, 6, 8]) {
    r.id = id
    assert.ok(r.dashVector().distanceTo(new T.Vector3(-1, 0, 1).normalize()) < 1e-6)
  }
  r.id = 5
  assert.equal(r.dashVector().z, 1)
})

test('perfect blocks empower a single new attack sequence, preserving misses and excluding procs', () => {
  const r = game(7), e = dummy(r)
  r.inv[2] = 10
  r.cast = { released: true }
  r.skill(2)
  r.harm(10)
  const until = r.counterUntil
  assert.equal(until, r.t + 4)
  r.strike(e, 10)
  r.hit(e, 10)
  assert.equal(e.max - e.hp, 40)
  r.cast = {}
  r.strike(null, 10)
  assert.equal(r.counterUntil, until)
  r.cast = {}
  r.strike(e, 10)
  r.strike(e, 10)
  assert.equal(e.max - e.hp, 96)
  assert.equal(r.counters, 1)
  r.cast = {}
  r.strike(e, 10)
  assert.equal(e.max - e.hp, 116)
  r.cd[2] = 0
  r.skill(2)
  r.harm(10)
  r.t += 4.1
  r.strike(e, 10)
  assert.equal(r.counters, 1)
})

test('guardian stagger interrupts a locked rail, exposes the boss and prevents repeat breaks', () => {
  const r = game(), e = r.boss = dummy(r, 3, 11)
  e.cd = r.immune = 0
  r.inv[2] = 10
  r.hit(e, 800)
  assert.equal(e.stagger, 0)
  advance(r, 0.76)
  const cue = e.cue
  assert.ok(cue.locked)
  r.strike(e, 200)
  assert.ok(e.stagger > 0.8 && e.stagger < 1)
  r.blast(e.p, 3, 40, 1)
  assert.equal(e.cue, null)
  assert.equal(cue.ray.parent, null)
  assert.ok(cue.zones.every(z => !z.o.parent))
  assert.equal(e.stun, 2.4)
  assert.equal(r.breaks, 1)
  const hp = e.hp
  r.strike(e, 100)
  assert.equal(hp - e.hp, 250)
  advance(r, 2.5)
  assert.equal(r.hp, r.max)
  assert.ok(e.stun <= 0)
  r.strike(e, 500)
  assert.equal(e.stagger, 0)
  r.t = e.resistUntil
  r.strike(e, 500)
  assert.equal(r.breaks, 2)
})

test('packs spread, ranged mobs back away and locked casters hold position', () => {
  const r = game(), a = dummy(r, 0, 1.3)
  const b = r.spawn(0, a.p.x, a.p.z)
  const ranged = r.spawn(2, r.p.x, r.p.z + 3)
  for (const e of [a, b, ranged]) e.cd = 999
  advance(r, 0.36)
  assert.ok(a.p.distanceTo(b.p) > 0.8)
  assert.ok(ranged.p.z > r.p.z + 3.1)
  ranged.cd = 0
  advance(r, 0.56)
  assert.ok(ranged.cue.locked)
  const { x, z } = ranged.p
  r.spawn(2, x, z)
  advance(r, 0.1)
  assert.equal(ranged.p.x, x)
  assert.equal(ranged.p.z, z)
})

test('repair is saved at full health and drone recruitment only charges for a confirmed role', () => {
  const r = game()
  r.press('KeyQ')
  r.keys.clear()
  r.step(0.02)
  assert.equal(r.cd[4], 0)
  assert.equal(r.buffer.has(4), false)
  r.hp -= 10
  assert.ok(r.skill(4))
  assert.equal(r.hp, r.max)
  const o = r.objects.find(o => o.type === 'Drone')
  r.p.copy(o.p)
  r.lock = noop
  r.gold = 500
  let actions
  r.popup = (_, __, options) => { actions = options }
  r.interact()
  actions[2][1]()
  assert.equal(r.gold, 500)
  assert.equal(r.drones.length, 0)
  r.interact()
  const price = r.price(o)
  actions[1][1]()
  actions[0][1]()
  assert.equal(r.gold, 500 - price)
  assert.equal(r.drones.length, 1)
  assert.ok(r.drones[0].healer)
  r.stage++
  r.enter()
  r.hp -= 10
  r.droneCD = 0
  r.step(0.02)
  assert.equal(r.hp, r.max - 4)
})

test('each set of four new stops banks one choice that carries through a gate', () => {
  const r = game()
  for (const stop of r.network.stops) {
    r.p.set(stop.x, r.ground(stop.x, stop.z), stop.z)
    r.visitStop()
    r.visitStop()
    assert.equal(r.rewards.length, Math.floor((r.visited.size - 1) / 4))
  }
  assert.equal(r.surges, 8)
  r.stage++
  r.enter()
  assert.equal(r.visited.size, 1)
  assert.equal(r.rewards.length, 2)
  for (const offers of r.rewards) assert.equal(new Set(offers).size, 3)
})

test('gunner follows a visible aimed target then falls back when it leaves range', () => {
  const r = game()
  const aimed = dummy(r, 0, 10)
  const close = r.spawn(0, r.p.x + 4, r.p.z - 1)
  const model = station('Drone', 'Gunner')
  r.scene.add(model)
  r.drones.push({ model, healer: false })
  r.droneCD = 0
  r.step(0.02)
  assert.ok(r.target === aimed)
  assert.ok(aimed.hp < aimed.max)
  assert.equal(close.hp, close.max)
  aimed.p.z -= 40
  const before = aimed.hp
  r.droneCD = 0
  r.step(0.02)
  assert.equal(aimed.hp, before)
  assert.ok(close.hp < close.max)
})

// Use the actual station actions, including stale callbacks and cancellations.
function openWorkshop(r, type) {
  const o = r.objects.find(o => o.type === type && !o.used)
  r.p.copy(o.p)
  r.lock = noop
  const menu = {o}
  r.popup = (title, note, buttons) => Object.assign(menu, {title, note, buttons})
  menu.press = label => {
    const action = menu.buttons.find(([text]) => text.includes(label))
    assert.ok(action, label)
    assert.ok(!action[3], label)
    action[1]()
  }
  r.interact()
  return menu
}

test('market previews a shortfall and can refresh all three offers once without double charging', () => {
  const r = game()
  const m = openWorkshop(r,'Market')
  assert.match(m.note,/Need/)
  m.buttons[0][1]()
  assert.equal(r.gold,0)
  r.gold = 64
  r.interact()
  const old = m.o.offers
  const stale = m.buttons[0][1]
  m.press('Refresh all')
  stale()
  assert.equal(r.gold,58)
  assert.ok(m.o.offers.every((v,i) => v !== old[i]))
  assert.equal(m.buttons.length,4)
  const buy = m.buttons[0][1]
  buy()
  buy()
  assert.equal(r.gold,41)
  assert.equal(r.inv.reduce((a,b)=>a+b),1)
})
test('scrapper preserves spares by default, caps stacks and pays for scrap once', () => {
  const r = game()
  r.inv[4] = 12
  r.hp = r.max
  const m = openWorkshop(r,'Scrapper')
  m.press('Iron heart')
  assert.equal(r.inv[4],11)
  assert.equal(r.hp,r.max)
  r.interact()
  m.press('Switch to stack')
  m.press('Iron heart')
  assert.equal(r.inv[4],1)
  assert.equal(r.inv[9],11)
  r.interact()
  const sell = m.buttons.find(([s])=>s.includes('Sell'))[1]
  sell()
  sell()
  assert.equal(r.inv[9],10)
  assert.equal(r.gold,4)
})
test('printer rejects self-payment and commits the exact batch quote once', () => {
  const r = game()
  const m = openWorkshop(r,'Printer')
  m.o.reward = 5
  r.inv[5] = 2
  r.interact()
  assert.ok(m.buttons[0][3])
  r.inv[9] = 3
  r.interact()
  m.press('Set quantity · 3')
  assert.match(m.note,/3 × Scrap/)
  const print = m.buttons[0][1]
  print()
  print()
  assert.equal(r.inv[5],5)
  assert.equal(r.inv[9],0)
  assert.ok(!m.o.used)
})
test('split fusion keeps the protected stack and spends exactly three items once', () => {
  const r = game()
  const m = openWorkshop(r,'Cauldron')
  m.o.reward = 5
  m.o.offers = [2,5,7]
  r.inv[4] = 3
  r.inv[6] = 2
  r.inv[9] = 1
  r.interact()
  m.press('Protect Iron heart')
  m.press('Split 2 + 2')
  assert.match(m.note,/2 × Leech fang/)
  m.press('Fuse items')
  assert.deepEqual(r.inv,[0,0,2,0,3,2,0,0,0,0])
  assert.ok(m.o.used)
})
test('medic cleanses at full health and Warden guards only near threats, even after a gate', () => {
  const r = game()
  r.gold = 500
  openWorkshop(r,'Drone').press('Medic')
  openWorkshop(r,'Drone').press('Warden')
  assert.match(r.fleet(), /1 medic \/ 1 warden/)
  r.stage++
  r.enter()
  r.enemies = []
  r.slow = 2
  r.step(.02)
  assert.ok(Math.abs(r.slow - 1.38)<.001)
  assert.equal(r.barrier <= 0,true)
  r.spawn(0,r.p.x+4,r.p.z)
  r.droneCD = 0
  r.step(.02)
  assert.equal(r.barrier,5)
  r.immune = 0
  const hp = r.hp
  r.harm(10)
  assert.equal(r.hp,hp)
  r.droneCD = 0
  r.step(.02)
  assert.ok(r.barrier <= 0)
})

test('locked rail stops at cover and Briar Seed heals only on a bounty', () => {
  const r = game()
  const boss = r.boss = dummy(r, 3, 12)
  r.prepare(boss)
  const ground = r.ground
  r.ground = (x, z) => z > boss.p.z + 5 ? 1000 : -1000
  r.advanceCue(boss, 0.56)
  const strip = boss.cue.zones[0]
  assert.equal(strip.length, 5.5)
  assert.equal(r.inZone(strip), false)
  r.ground = ground
  r.hit(boss, 1e8, 0)
  assert.ok(r.relics.has(0))
  r.stage++
  r.enter()
  r.inv.fill(0)
  r.hp = r.max / 2
  r.xp = 0
  r.streak = 3
  r.streakTimer = 5
  const hp = r.hp
  r.hit(dummy(r), 1e8, 0)
  assert.equal(r.hp, hp)
  r.hit(dummy(r), 1e8, 0)
  assert.equal(r.hp, hp + r.max * 0.08)
})

test('fan locks its launch point and Kiln Heart preserves longer boosts', () => {
  const r = game(7)
  const e = dummy(r, 3, 10)
  e.attacks = 1
  r.prepare(e)
  r.advanceCue(e, 0.6)
  const origin = e.p.clone()
  e.p.y += 1
  r.advanceCue(e, 0.6)
  assert.equal(r.shots.length, 3)
  assert.ok(r.shots.every(b => b.o.position.equals(origin)))
  r.relics.add(1)
  r.skill(2)
  assert.ok(r.harm(5))
  assert.equal(r.boost, 2)
  r.boost = 7
  r.evaded = false
  assert.ok(r.harm(5))
  assert.equal(r.boost, 7)
})

test('slam rotates with aim and Frost Bell interrupts only nearby adds', () => {
  const r = game()
  const e = dummy(r, 3, 10)
  r.stage = 2
  e.p.copy(r.p).setX(r.p.x - 10)
  e.attacks = 2
  r.prepare(e)
  r.advanceCue(e, 0.55)
  const [main, left, right] = e.cue.zones
  assert.equal(left.center.x, main.center.x + 2)
  assert.equal(Math.abs(left.center.z - right.center.z), 10)
  r.p.copy(main.center).lerp(left.center, 0.5)
  const hits = []
  r.harm = damage => hits.push(damage)
  r.advanceCue(e, 1)
  assert.deepEqual(hits, [29])
  const near = r.spawn(1, e.p.x + 2, e.p.z)
  near.p.copy(e.p).addScalar(1)
  const far = r.spawn(0, e.p.x + 22, e.p.z)
  far.p.copy(e.p).setX(e.p.x + 15)
  r.prepare(near)
  r.relics.add(2)
  r.pressureGuardian(e, 600)
  assert.equal(near.stun, 2)
  assert.equal(near.cue, null)
  assert.equal(far.stun, 0)
})

test('breaking a guardian clears only its volley and Forked Coil arcs once', () => {
  const r = game(7)
  const caster = dummy(r, 1, 6)
  const e = r.spawn(3, r.p.x + 3, r.p.z - 6)
  const add = r.spawn(1, r.p.x + 4, r.p.z - 6)
  const target = r.p.clone().add(new T.Vector3(0, 1.1, 0))
  r.projectile(caster, target)
  r.projectile(e, target)
  const bolt = r.shots[1].o
  r.pressureGuardian(e, 600)
  assert.equal(r.shots.length, 1)
  assert.equal(bolt.parent, null)
  r.relics.add(3)
  r.skill(2)
  r.threats(0.75)
  assert.equal(r.returns, 1)
  assert.equal(caster.hitCount, 1)
  assert.equal([e, add].filter(foe => foe.hp < foe.max).length, 1)
})

test('cleared gate accelerates only inside and Last Light cannot refresh across loops', () => {
  const r = game()
  r.p.copy(r.gate)
  r.interact()
  r.immune = 999
  r.step(0.05)
  const rate = r.charge
  r.hit(r.boss, 1e6)
  r.step(0.05)
  assert.ok(Math.abs(r.charge - 2.5 * rate) < 1e-6)
  const charge = r.charge
  r.p.x += 38
  r.step(0.05)
  assert.equal(r.charge, charge)
  r.relics.add(4)
  r.burn = r.slow = 2
  r.hp = 0.01
  r.step(0.05)
  assert.equal(r.hp, r.max / 4)
  assert.equal(r.immune, 1.5)
  assert.equal(r.burn + r.slow, 0)
  assert.match(r.inventory(), /Spent/)
  r.enter()
  r.immune = 0
  r.harm(1e6)
  assert.equal(r.done, true)
})
