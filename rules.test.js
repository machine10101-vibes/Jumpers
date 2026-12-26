import test from 'node:test'
import assert from 'node:assert/strict'
import { proc, payment, scrap, route, scale } from './rules.js'
test('mixed payment prioritizes scrap and never mutates inventory before confirmation', () => {
  const inv = [4, 2, 0, 0, 0, 0, 0, 0, 0, 2]
  assert.deepEqual(
    payment(inv, 3, () => 0),
    [3, 2, 0, 0, 0, 0, 0, 0, 0, 0],
  )
  assert.equal(payment(inv, 9), null)
  assert.equal(inv[9], 2)
})
test('scrapper limits a transaction to ten copies', () => {
  let inv = [15, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  assert.equal(scrap(inv, 0), 10)
  assert.equal(inv[0], 5)
  assert.equal(inv[9], 10)
  assert.equal(scrap(inv, 9), 0)
})
test('each item gets one trigger per proc chain, subject to coefficient', () => {
  let seen = new Set(),
    inv = [1, 1]
  assert.equal(
    proc(inv, 0, 0.5, seen, () => 0.15),
    false,
  )
  assert.equal(
    proc(inv, 0, 1, seen, () => 0.15),
    true,
  )
  assert.equal(
    proc(inv, 1, 1, seen, () => 0.1),
    true,
  )
  assert.equal(
    proc(inv, 0, 1, seen, () => 0),
    false,
  )
  assert.equal(
    proc(inv, 1, 1, seen, () => 0),
    false,
  )
})
test('both alignments keep pressure increasing', () => {
  assert.deepEqual(route(4, 2, true), { stage: 0, loops: 3 })
  assert.deepEqual(route(4, 2, false), { stage: 5, loops: 2 })
  let last = scale(20, 4, 2, 1)
  assert.ok(scale(21, 4, 2, 1).power > last.power)
  for (let [stage, loops] of [
    [0, 3],
    [5, 2],
  ])
    assert.ok(scale(20, stage, loops, 1).price > last.price)
})
