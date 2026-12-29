import test from 'node:test'
import assert from 'node:assert/strict'
import { encounters, rosters } from './roster.js'

test('each natural cycle covers all forms even with identical random rolls and scripted adds', () => {
  for (const stage of rosters.keys())
    for (const roll of [0, 0.5, 0.999999]) {
      const draw = encounters(stage, () => roll)
      for (let cycle = 0; cycle < 3; cycle++) {
        const seen = new Set()
        for (let i = 0; i < 15; i++) {
          const forced = draw(i % 3)
          assert.equal(forced.type, i % 3)
          const mob = draw()
          assert.equal(mob.stage, stage)
          assert.ok(mob.range < [3.3, 27, 31][mob.type])
          seen.add(mob.form)
        }
        assert.equal(seen.size, 15)
      }
    }
})
