import test from 'node:test'
import assert from 'node:assert/strict'
import { rotation } from './rotation.js'
import { kits } from '../rules.js'

test('preview cycles every survivor in roster order and wraps', () => {
  const reel = rotation(kits.length)
  for (let i = 0; i < kits.length; i++) {
    const t = 6000 * i
    assert.equal(reel.index, i)
    if (i === 0) reel.tick(t)
    assert.equal(reel.tick(t + 5999), false)
    assert.equal(reel.tick(t + 6000), true)
  }
  assert.equal(reel.index, 0)
})
test('manual selection resets timing, reduced motion and hidden time hold selection', () => {
  const reel = rotation(kits.length, true)
  reel.tick(0)
  assert.equal(reel.tick(8000), false)
  reel.pause(false)
  reel.tick(8100)
  reel.tick(14000)
  assert.equal(reel.select(-1), kits.length - 1)
  reel.tick(14100)
  assert.equal(reel.tick(15000), false)
  reel.tick(15100, true)
  assert.equal(reel.tick(35000), false)
  assert.equal(reel.tick(40100), true)
  assert.equal(reel.index, 0)
})
