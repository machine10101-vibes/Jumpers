import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
// Exercise actual game logic with rendering, sound and input surfaces stubbed.
const noop = () => {}
const context = new Proxy(
  { canvas: { width: 960, height: 540 }, createRadialGradient: () => ({ addColorStop: noop }) },
  { get: (o, k) => o[k] ?? noop },
)
globalThis.document = { createElement: () => ({ getContext: () => context }) }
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
    { cam: new T.PerspectiveCamera(63, 16 / 9, 0.05, 240), $: () => el, tone: noop, popup: noop },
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
  assert.ok(r.done)
})
test('all four pilots fire and use skills, equipment and cooldowns', () => {
  for (let id = 0; id < 4; id++) {
    let r = game(id)
    r.step(0.04)
    r.target = r.enemies[0]
    for (let i of [0, 1, 2, 3, 4]) r.skill(i)
    assert.ok(r.cd[0] > 0 && r.cd[1] > 0 && r.cd[2] > 0 && r.cd[4] > 0)
    if (id === 3) assert.ok(r.swap && r.activeGear === 1)
    r.immune = 0
    r.harm(5000)
    assert.ok(r.done)
  }
})
test('shops, shrine, drone, scrap and crafting affect the same run inventory', () => {
  const r = game()
  const use = (type) => {
    r.p.copy(r.objects.find((o) => o.type === type && !o.used).p)
    r.interact()
  }
  r.gold = 0
  use('Chest')
  assert.equal(
    r.inv.reduce((a, b) => a + b),
    0,
  )
  r.gold = 1000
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
