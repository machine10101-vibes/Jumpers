import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  defaults,
  baseDistance,
  cameraDistance,
  LookGesture,
  look,
  stickVector,
} from './controls.js'

test('pinching never rotates aim and releasing one finger resumes from its last location', () => {
  const g = new LookGesture()
  g.start(7, 40, 80)
  assert.deepEqual(g.move(7, 50, 90), { dx: 10, dy: 10 })
  g.start(5, 150, 90)
  assert.deepEqual(g.move(7, 70, 90), { pinch: 20 })
  assert.deepEqual(g.move(5, 170, 90), { pinch: -20 })
  g.points.delete(5)
  assert.deepEqual(g.move(7, 71, 88), { dx: 1, dy: -2 })
  assert.equal(g.move(5, 40, 30), undefined)
})

test('stick filters center jitter and caps diagonals at full speed', () => {
  assert.deepEqual(stickVector(0.08, -0.07), [0, 0])
  const [x, y] = stickVector(0.13, 0)
  assert.ok(x > 0 && x < 0.02 && y === 0)
  const diagonal = stickVector(-2, -2)
  assert.ok(Math.abs(Math.hypot(...diagonal) - 1) < 1e-10)
  assert.ok(diagonal[0] < 0 && diagonal[1] > 0)
})

test('invert affects only vertical look and keeps pitch bounded', () => {
  const r = { controls: { ...defaults, invert: true }, yaw: 0, pitch: 0 }
  look(r, 0.24, 0.3)
  assert.equal(r.pitch, -0.3)
  assert.equal(r.yaw, 0.24)
  look(r, 0, 10)
  assert.equal(r.pitch, -0.86)
  look(r, 0, -10)
  assert.equal(r.pitch, 1.05)
})

test('camera clears obstacles immediately and recovers smoothly to the requested zoom', () => {
  const r = {
    controls: { ...defaults, zoom: 30 },
    followDistance: baseDistance,
    cameraGap: baseDistance,
    obstacles: [],
    ground: () => 0,
  }
  const frame = () => cameraDistance(r, new Vector3(0, 3, 0), new Vector3(0, 0, -1), 0, 1 / 60)
  const first = frame()
  assert.ok(first > baseDistance && first < baseDistance * 1.3)
  for (let i = 0; i < 100; i++) frame()
  assert.ok(Math.abs(r.cameraGap - baseDistance * 1.3) < 0.001)
  assert.ok(Math.abs(r.cameraGap - r.aimOffset - baseDistance) < 0.001)
  r.obstacles.push({ x: 0, z: 6, radius: 1.5 })
  const clipped = frame()
  assert.ok(clipped < 4.5)
  r.obstacles = []
  const rebound = frame()
  assert.ok(rebound > clipped && rebound < 6)
  r.ground = (_, z) => (z > 3 ? 3 : 0)
  assert.ok(frame() <= 3)
  assert.equal(r.controls.zoom, 30)
})
