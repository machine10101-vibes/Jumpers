import * as T from 'three'
import { rosters, attackTiming } from './roster.js'
import { beast, lords } from './foes.js'
import { animateEnemy } from './impact.js'
import { regions, light, glow } from './world.js'
import { dispose, group, hoop, bake, box, tau } from './models.js'
import { relics } from './relics.js'
import './bestiary.css'

// Use the hangar's existing renderer. Only the displayed creature is allocated.
export function fieldGuide($) {
  const panel = $('bestiary'),
    area = $('specimen')
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.01, 150)
  scene.background = new T.Color('#080c1b')
  const haze = glow(scene, '#ffffff', 0, 0, 0, 1, 1, 0.24)
  const stand = group(scene)
  const accent = ['#bafa7f', '#ff9966', '#89edff', '#ff98ea', '#ffcf65', '#cbb5ff']
  const state = { stage: 0, t: 0 }
  let index = 0,
    enemy,
    angle,
    elapsed,
    radius,
    center,
    lift,
    zoom = 1,
    speed = 1,
    filter = -1
  const pointers = new Map()
  const filters = [...$('guideFilters').children]
  light(scene, '#e8ebff', '#9f728b', '#fff3df', 2.15)
  const rim = new T.DirectionalLight()
  rim.position.set(3, 2, -4)
  scene.add(rim)
  const deck = group(scene)
  for (const r of [1, 1.09]) hoop(deck, '!#5688ad', 0, 0, 0, r, 0.004, Math.PI / 2)
  for (let j = 0; j < 72; j++) {
    const a = (tau * j) / 72
    box(
      deck,
      j % 6 ? '!#385779' : '!#a6dbff',
      Math.sin(a) * 1.043,
      0,
      Math.cos(a) * 1.043,
      0.009,
      0.002,
      j % 6 ? 0.024 : 0.066,
      0,
      a,
    )
  }
  bake(deck)
  function frame() {
    if (!enemy) return
    const box = area.getBoundingClientRect(),
      w = innerWidth,
      h = innerHeight
    const dim = Math.max(1, Math.min(box.width, box.height))
    const dist = (radius * 3.78 * h) / (dim * zoom)
    camera.position.set(0, dist * 0.226, dist)
    camera.lookAt(0, 0, 0)
    camera.setViewOffset(w, h, (w - box.width) / 2 - box.x, (h - box.height) / 2 - box.y, w, h)
  }
  function select(i) {
    if (enemy) dispose(enemy.visual)
    const stage = state.stage
    const count = rosters[stage].length + 1
    index = (i + count) % count
    const mob = rosters[stage][index],
      type = mob?.type ?? 3,
      boss = type === 3
    const visual = beast(type, stage, 0, mob)
    stand.add(visual)
    enemy = { visual, mob, type, boss, stun: 0, recoil: 0, attacks: 0, hp: 1, max: 1 }
    angle = -0.44
    elapsed = 0
    stand.rotation.y = 0
    stand.position.y = 0
    const bounds = new T.Box3()
    stand.updateMatrixWorld(true)
    visual.traverse((o) => {
      if (o.isMesh) bounds.expandByObject(o, true)
    })
    center = bounds.getCenter(new T.Vector3()).y
    const size = bounds.getSize(new T.Vector3())
    radius = Math.max(size.x, size.y, size.z) * 0.5
    lift = type === 1 ? 0.19 : 0
    deck.position.y = bounds.min.y - center - lift - 0.025
    deck.scale.setScalar(radius * 0.9)
    haze.position.set(0, -0.35 * radius, -1.5 * radius)
    haze.scale.setScalar(radius * 6.4)
    haze.material.color.set(accent[stage])
    $('mobClass').textContent =
      ['Ground hunter', 'Flying shooter', 'Heavy artillery', 'Guardian'][type] + '   /   Drag to turn'
    $('mobName').textContent = visual.name
    const relic = boss && relics[stage]
    $('noteTitle').textContent = relic ? '◆  Run relic  /  ' + relic.name : boss ? '◆  Final encounter' : '◆  Field notes'
    $('noteBody').textContent = relic ? relic.effect : [
      'Leap over the bite or pull away once its target locks.',
      'A perfect evade can send a bolt back for double base damage.',
      'Leave the marked circle before the shell lands. Save a dash for overlapping strikes.',
      'Break the Regent to clear its bolts. Expect an extra slam at close range when enraged.',
    ][type]
    const picker = $('attackPicker')
    picker.replaceChildren()
    for (let j = 0; j < (boss ? 3 : 1); j++) {
      const button = document.createElement('button')
      button.textContent = attackTiming(type, j).kind
      button.onclick = () => attack(j)
      picker.append(button)
    }
    $('replayAttack').hidden = !boss
    indicate(0)
    timeline(attackTiming(type, 0), 'Ready', 0)
    for (const [j, button] of [...$('guideList').children].entries())
      button.setAttribute('aria-pressed', j === index)
    $('guideList').children[index].scrollIntoView({ block: 'nearest' })
    setZoom(1)
  }
  function applyFilter(role) {
    filter = role
    filters.forEach((button, j) => button.setAttribute('aria-pressed', j - 1 === role))
    const buttons = [...$('guideList').children]
    let count = 0
    buttons.forEach((button, i) => {
      const type = rosters[state.stage][i]?.type ?? 3
      button.hidden = role !== -1 && type !== role
      if (!button.hidden) count++
    })
    $('guideCount').textContent = role < 0 ? '15 species + guardian' : count + ' / 16 shown'
    select(buttons[index].hidden ? buttons.findIndex(b => !b.hidden) : index)
  }
  filters.forEach((button, i) => button.onclick = () => applyFilter(i - 1))
  function move(step) {
    const buttons = $('guideList').children
    let next = index
    do {
      next = (next + step + buttons.length) % buttons.length
    } while (buttons[next].hidden)
    if (next !== index) select(next)
  }
  function region(n) {
    const stage = (state.stage = (n + regions.length) % regions.length)
    panel.style.setProperty('--accent', accent[stage])
    rim.color.set(accent[stage])
    rim.intensity = 1.75
    $('regionIndex').textContent = 'Region 0' + (stage + 1) + ' / 06'
    $('regionName').textContent = regions[stage][0]
    const list = $('guideList')
    list.replaceChildren()
    const names = rosters[stage].map((m) => m.name).concat(lords[stage])
    names.forEach((name, i) => {
      const button = document.createElement('button')
      button.textContent = name
      button.onclick = () => select(i)
      list.append(button)
    })
    applyFilter(filter)
  }
  function indicate(i) {
    const buttons = [...$('attackPicker').children]
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', j === i % buttons.length))
  }
  function timeline(cue, phase, time) {
    const total = cue.wind + cue.lock
    const track = $('guideTrack')
    track.style.setProperty('--lock', 100 * cue.wind / total + '%')
    track.firstElementChild.style.transform = 'scaleX(' + Math.min(1, time / total) + ')'
    $('guidePhase').textContent = phase
    $('guideTime').textContent = Math.max(0, total - time).toFixed(2) + ' s'
  }
  function attack(i) {
    const cue = attackTiming(enemy.type, i)
    elapsed = 0
    enemy.attacks = i
    enemy.recoil = 0
    enemy.cue = { ...cue, elapsed }
    indicate(i)
    timeline(cue, 'Windup', elapsed)
  }
  $('guideSpeed').onclick = () => {
    speed = speed === 1 ? 0.5 : 1
    $('guideSpeed').textContent = speed + '×'
    $('guideSpeed').setAttribute('aria-pressed', speed === 0.5)
  }
  function close() {
    pointers.clear()
    dispose(enemy.visual)
    enemy = null
    panel.hidden = true
    $('lobby').hidden = false
    $('guideOpen').focus()
  }
  $('guideOpen').onclick = () => {
    $('lobby').hidden = true
    panel.hidden = false
    region(state.stage)
    $('guideClose').focus()
  }
  $('guideClose').onclick = close
  $('earlierRegion').onclick = () => region(state.stage - 1)
  $('laterRegion').onclick = () => region(state.stage + 1)
  $('replayAttack').onclick = () => attack(enemy.cue ? enemy.attacks + 1 : enemy.attacks)
  function setZoom(z) {
    zoom = T.MathUtils.clamp(z, 0.75, 2.5)
    $('fitGuide').textContent = Math.round(zoom * 100) + '%'
    frame()
  }
  $('zoomInGuide').onclick = () => setZoom(zoom + 0.25)
  $('zoomOutGuide').onclick = () => setZoom(zoom - 0.25)
  $('fitGuide').onclick = () => {
    angle = -0.44
    setZoom(1)
  }
  area.onwheel = e => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    setZoom(zoom - Math.sign(e.deltaY) * 0.12)
  }
  area.onpointerdown = e => {
    if (pointers.size >= 2) return
    area.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
  }
  area.onpointermove = e => {
    const point = pointers.get(e.pointerId)
    if (!point) return
    const other = [...pointers.values()].find(v => v !== point)
    const gap = other && point.distanceTo(other)
    if (!other) angle += (e.clientX - point.x) * 0.014
    point.set(e.clientX, e.clientY)
    if (gap > 2) setZoom(zoom * point.distanceTo(other) / gap)
  }
  area.onlostpointercapture = e => pointers.delete(e.pointerId)
  window.addEventListener('resize', frame)
  return {
    get open() {
      return !panel.hidden
    },
    key(key) {
      if (key === 'Escape') close()
      if (key === 'ArrowLeft') move(-1)
      if (key === 'ArrowRight') move(1)
    },
    render(renderer, dt) {
      dt *= speed
      state.t += dt
      const cue = enemy.cue
      if (cue) {
        elapsed += dt
        cue.elapsed = elapsed
        if (elapsed >= cue.wind + cue.lock) {
          enemy.lastKind = cue.kind
          enemy.cue = null
          enemy.recoil = 0.34
          enemy.attacks++
          timeline(cue, 'Released', elapsed)
        } else {
          cue.locked = elapsed >= cue.wind
          timeline(cue, cue.locked ? 'Locked' : 'Windup', elapsed)
        }
      } else enemy.recoil = Math.max(0, enemy.recoil - dt)
      animateEnemy(state, enemy, state.t, dt, 0)
      stand.rotation.y = angle + Math.sin(state.t * 0.8) * 0.11
      stand.position.y = -center + lift * Math.sin(state.t * 2.3) * 0.66
      renderer.render(scene, camera)
    },
  }
}
