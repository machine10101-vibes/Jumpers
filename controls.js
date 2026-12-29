import { settingKey } from './session.js'
// Store the requested distance, never a temporary change from a wall or sprint.
export const defaults = Object.freeze({
  zoom: 0,
  mouse: 100,
  touch: 100,
  invert: false,
  toggleSprint: false,
})
export const maxZoom = 30
export const baseDistance = 7.53
export const defaultPitch = 0.151
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const storageKey = settingKey('controls')
export function loadControls() {
  const settings = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    for (const key of ['zoom', 'mouse', 'touch']) {
      if (!Number.isFinite(saved?.[key])) continue
      settings[key] = key === 'zoom' ? clamp(saved.zoom, 0, maxZoom) : clamp(saved[key], 25, 200)
    }
    settings.invert = saved?.invert === true
    settings.toggleSprint = saved?.toggleSprint === true
  } catch {
    // Still allow changes for the current session in private browsing.
  }
  return settings
}
export function saveControls(settings) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
  } catch {}
}

export function look(run, dx, dy) {
  run.yaw += dx
  run.pitch = clamp(run.pitch + (run.controls.invert ? -dy : dy), -0.86, 1.05)
}

// A radial dead zone keeps a resting thumb stationary. Remap the rest of
// the travel continuously so a small correction doesn't jump to full speed.
export function stickVector(x, y) {
  const radius = Math.hypot(x, y)
  if (radius <= 0.12) return [0, 0]
  const gain = Math.min(1, (radius - 0.12) / 0.88) / radius
  return [x * gain, -y * gain]
}

// Only fingers on the playfield form a pinch. A thumb on the stick or
// on a skill must not change the zoom or steal the other finger's aim.
export class LookGesture {
  points = new Map()
  start(id, x, y) {
    if (this.points.size < 2) this.points.set(id, { x, y })
  }
  move(id, x, y) {
    const p = this.points.get(id)
    if (!p) return
    const dx = x - p.x,
      dy = y - p.y
    p.x = x
    p.y = y
    if (this.points.size === 1) return { dx, dy }
    const [a, b] = this.points.values()
    const other = p === a ? b : a
    const before = Math.hypot(x - dx - other.x, y - dy - other.y)
    const after = Math.hypot(x - other.x, y - other.y)
    return { pinch: before - after }
  }
}

// Trace from the pivot to the lens, including the far endpoint. Move inward
// immediately when obstructed, then ease back out instead of snapping.
export function cameraDistance(run, focus, view, extra, dt) {
  const normal = baseDistance + extra
  const target = normal + (baseDistance * run.controls.zoom) / 100
  const blend = 1 - Math.exp(-dt * 10)
  run.followDistance += (normal - run.followDistance) * blend
  let limit = run.cameraGap + (target - run.cameraGap) * blend
  const horizontal = view.x ** 2 + view.z ** 2
  for (const { x, z, radius } of run.obstacles) {
    const dx = focus.x - x,
      dz = focus.z - z
    if (Math.abs(dx) > limit + radius || Math.abs(dz) > limit + radius) continue
    const along = (dx * view.x + dz * view.z) / horizontal
    if (along <= 0) continue
    const across = (dx * view.z - dz * view.x) ** 2 / horizontal
    if (across >= radius ** 2) continue
    const near = along - Math.sqrt((radius ** 2 - across) / horizontal)
    limit = Math.min(limit, Math.max(1.4, near - 0.12))
  }
  const count = Math.ceil(limit / 0.4)
  for (let i = 1; i <= count; i++) {
    const d = (limit * i) / count
    if (focus.y - view.y * d < run.ground(focus.x - view.x * d, focus.z - view.z * d) + 0.56) {
      limit = Math.max(1.4, (limit * (i - 1)) / count)
      break
    }
  }
  run.cameraGap = limit
  // Keep the same target-assist cone and explosive range at every zoom.
  run.aimOffset = Math.max(0, run.cameraGap - run.followDistance)
  return run.cameraGap
}
