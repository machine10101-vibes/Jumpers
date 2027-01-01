import { watchAndroid } from './native/game-updates.js'
import updateKey from './native/update-public.pem'
import { profiles, settingKey } from './profile.js'
import {
  defaultPitch,
  defaults,
  loadControls,
  saveControls,
  look,
  LookGesture,
  maxZoom,
  stickVector,
} from './controls.js'
import { fieldGuide } from './bestiary.js'
import { chart } from './atlas.js'
import { lens } from './lens.js'
import './style.css'
import * as T from 'three'
import { pose, pilot, dispose } from './models.js'
import { hangar, light } from './world.js'
import { kits, gear } from './rules.js'
import { icon } from './icons.js'
import { Run } from './run.js'
const $ = (id) => document.getElementById(id)
const canvas = $('view')
function createRenderer() {
  try {
    return new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  } catch (error) {
    $('lobby').hidden = true
    $('modal').hidden = false
    document.querySelector('article').innerHTML =
      '<h2>WebGL 2 required</h2><p>Open the downloaded game in a browser with hardware acceleration enabled.</p>'
    throw error
  }
}
const renderer = createRenderer()
const finishFrame = lens(renderer)
const guide = fieldGuide($)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const cam = new T.PerspectiveCamera(36, 1, 0.05, 680)
// Touchscreen laptops can have a fine pointer and a physical keyboard.
let touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
document.body.classList.toggle('touch', touch)
function inputMode(useTouch) {
  if (touch === useTouch) return
  clear()
  touch = useTouch
  document.body.classList.toggle('touch', touch)
  if (touch && document.pointerLockElement) document.exitPointerLock()
  if (run) {
    run.touch = touch
    run.labelControls()
  } else if (!tab) details()
}
window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType) inputMode(e.pointerType !== 'mouse')
  },
  true,
)
let scene,
  model,
  run,
  angle = -0.35,
  time = 0,
  last = 0,
  sound = true,
  audio,
  tab = 0,
  drag,
  stick,
  modal = false
const settings = loadControls()
const held = new Map()
const gesture = new LookGesture()
let zoomTimer, saveTimer
const config = { id: 0, mode: 1, equip: 0, alt: false, mods: [false, false, false], shake: true }
const presets = ['High', 'Ultra', 'Adaptive']
let preset = 0
try {
  preset = Math.max(0, presets.indexOf(localStorage.getItem(settingKey('graphics'))))
  const saved = JSON.parse(localStorage.getItem(settingKey('preferences')))
  if (saved) {
    if (Number.isInteger(saved.id) && kits[saved.id]) config.id = saved.id
    if (Number.isInteger(saved.equip) && gear[saved.equip]) config.equip = saved.equip
    config.alt = saved.alt === true
    config.shake = saved.shake !== false
    sound = saved.sound !== false
  }
} catch {}
function remember() {
  const { id, equip, alt, shake } = config
  try {
    localStorage.setItem(settingKey('preferences'), JSON.stringify({ id, equip, alt, shake, sound }))
  } catch {}
}
const qualityName = () => 'Graphics · ' + presets[preset]
$('graphics').textContent = qualityName()
function cycleQuality() {
  preset = (preset + 1) % presets.length
  try {
    localStorage.setItem(settingKey('graphics'), presets[preset])
  } catch {}
  $('graphics').textContent = qualityName()
  quality = 1
  slowFrames = fastFrames = 0
  resize()
}
$('graphics').onclick = cycleQuality
let quality = 1,
  slowFrames = 0,
  fastFrames = 0
// Keep the pilot in the open space between or above the hangar panels.
// In combat preserve peripheral vision as the player narrows the window.
const stackedHangar = matchMedia('(max-aspect-ratio: 11/10)')
function frameCamera(playing) {
  const w = Math.max(1, innerWidth),
    h = Math.max(1, innerHeight)
  const aspect = w / h
  cam.aspect = aspect
  cam.clearViewOffset()
  if (playing) {
    // Aim for at least 64 degrees horizontally, capped on very tall screens.
    const vertical = 2 * Math.atan(Math.tan(T.MathUtils.degToRad(32)) / aspect)
    cam.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(vertical), 59, 92)
    cam.updateProjectionMatrix()
  } else {
    const stacked = stackedHangar.matches
    const scale = stacked ? 0.49 : Math.min(1, aspect / 1.56)
    cam.fov = 2 * T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(18)) / scale))
    cam.setViewOffset(w, h, stacked ? 0 : -0.056 * w, stacked ? 0.255 * h : 0, w, h)
  }
}
function resize() {
  let w = Math.max(1, innerWidth),
    h = Math.max(1, innerHeight)
  const cap = Math.min(
    3840 / Math.max(w, h),
    Math.sqrt(8294400 / (w * h)),
    renderer.capabilities.maxTextureSize / Math.max(w, h),
  )
  const native = Math.min(devicePixelRatio, cap)
  const ratio = preset === 1 ? Math.min(cap, 1.75 * devicePixelRatio) : preset===0 ? Math.min(cap,Math.max(1.125,native)) : quality * native
  renderer.shadowMap.enabled = preset !== 2 || quality > 0.8
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
  frameCamera(!!run)
  $('overlay').width = Math.floor(w * native)
  $('overlay').height = Math.floor(h * native)
  // Resizing clears WebGL even while the simulation is paused.
  if (modal && scene) {
    renderer.render(run?.scene ?? scene, cam)
    if (preset !== 2) finishFrame(run?.stage)
  }
}
window.addEventListener('resize', resize)
function tone(f = 330, d = 0.12, v = 0.04, type = 'sine', end = f * 0.55) {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
  let o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime
  o.type = type
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(end, t + d)
  g.gain.setValueAtTime(v, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(g).connect(audio.destination)
  o.start()
  o.stop(t + d)
}
function button(p, html, fn, active = false, title = '') {
  let b = document.createElement('button')
  b.innerHTML = html
  b.classList.toggle('active', active)
  b.onclick = () => {
    tone(580, 0.095)
    fn()
  }
  if (title) b.title = title
  p.append(b)
  return b
}
function portraits() {
  const s = new T.Scene()
  light(s, '#fffafa', '#dbb7bb', '#fff0ed', 2)
  renderer.setSize(384, 384, false)
  let camera = new T.PerspectiveCamera(30, 1, 0.05, 12)
  camera.position.set(-0.79, 2.21, 2.06)
  camera.lookAt(0, 1.94, 0)
  kits.forEach((k, i) => {
    let m = pilot(i)
    if (i === 4) m.guns[0].visible = false
    s.add(m.root)
    renderer.render(s, camera)
    button(
      $('portraits'),
      '<img alt="' + k.name + '" src="' + canvas.toDataURL() + '">',
      () => select(i),
      false,
      k.name,
    )
    dispose(m.root)
  })
  resize()
}
const keys = ['M1', 'M2', 'Shift', 'R', 'Q']
function select(i) {
  config.id = i
  let k = kits[i]
  if (model) dispose(model.root)
  model = pilot(i, config.alt)
  scene.add(model.root)
  angle = i === 7 ? 0.26 : i === 4 ? -0.09 : -0.35
  Array.from($('portraits').children).forEach((b, j) => b.classList.toggle('active', i === j))
  $('index').textContent = '0' + (i + 1) + ' / ' + String(kits.length).padStart(2, '0')
  $('title').innerHTML = '<h2>' + k.name + '</h2><small>' + k.role + '</small>'
  $('bio').textContent = k.desc
  details()
}
function details() {
  let d = $('details'),
    k = kits[config.id]
  $('overview').classList.toggle('active', tab === 2)
  $('skills').classList.toggle('active', !tab)
  $('load').classList.toggle('active', tab === 1)
  d.replaceChildren()
  if (tab === 2) {
    d.innerHTML =
      '<div class="summary"><strong>' +
      k.role +
      '</strong><p>' +
      k.desc +
      '</p><p>Base health &nbsp; ' +
      k.hp +
      ' HP</p><p>Move speed &nbsp; ' +
      k.speed +
      ' m/s</p><p>Equipment &nbsp; ' +
      gear[config.equip][0] +
      '</p></div>'
    return
  }
  if (!tab)
    for (let [i, [name, text, svg, cooldown]] of k.skills.entries()) {
      d.insertAdjacentHTML(
        'beforeend',
        '<div class="row"><div class="icon">' +
          icon(svg) +
          '</div><div><strong>' +
          name +
          (i ? ' <small>· ' + cooldown + 's</small>' : '') +
          '</strong><p>' +
          text +
          '</p></div><kbd>' +
          (touch ? ['Fire', 'Alt', 'Move', 'Skill'][i] : keys[i]) +
          '</kbd></div>',
      )
    }
  else {
    gear.forEach(([name, text, svg], i) =>
      button(
        d,
        icon(svg) + '<div>' + name + '<small>' + text + '</small></div>',
        () => {
          config.equip = i
          details()
        },
        config.equip === i,
      ),
    )
    button(
      d,
      icon('cube') + ' Suit &nbsp; / &nbsp; ' + (config.alt ? 'Polar' : 'Original'),
      () => {
        config.alt = !config.alt
        select(config.id)
      },
      config.alt,
    )
  }
}
$('overview').onclick = () => {
  tab = 2
  details()
}
$('skills').onclick = () => {
  tab = 0
  details()
}
$('load').onclick = () => {
  tab = 1
  details()
}
const modes = [
  ['Scout', 'Slower enemy growth and reduced damage.', '#8aebcc', 'easy'],
  ['Standard', 'A steady climb in enemy strength and loot prices.', '#ffae69', 'medium'],
  ['Cataclysm', 'More punishing attacks and faster scaling.', '#ff605c', 'hard'],
]
const mods = [
  ['Swarm', 'Twice the foes, half their HP.', 'storm'],
  ['Windfall', 'Double gold from kills.', 'cube'],
  ['Glass', 'Double damage, half health.', 'burst'],
]
function options() {
  $('modes').replaceChildren()
  $('mods').replaceChildren()
  modes.forEach(
    ([name, _, col, svg], i) =>
      (button(
        $('modes'),
        icon(svg),
        () => {
          config.mode = i
          options()
        },
        config.mode === i,
        name,
      ).style.color = col),
  )
  $('diff').textContent = modes[config.mode][0]
  $('info').textContent = modes[config.mode][1]
  mods.forEach(([name, text, svg], i) =>
    button(
      $('mods'),
      icon(svg) + '<div>' + name + '<small>' + text + '</small></div>',
      () => {
        config.mods[i] = !config.mods[i]
        options()
      },
      config.mods[i],
    ),
  )
}
function clear() {
  drag = stick = null
  gesture.points.clear()
  held.clear()
  document.querySelectorAll('#hud .held').forEach((el) => el.classList.remove('held'))
  $('stick').classList.remove('sprint')
  $('zoomInfo').hidden = true
  if (!run) return
  run.sprinting = false
  run.jumpUntil = -1
  run.keys.clear()
  run.buffer.clear()
  run.joy = [0, 0]
  $('stick').firstChild.style.transform = ''
}
function popup(title, html, actions) {
  clear()
  modal = true
  if (document.pointerLockElement) document.exitPointerLock()
  $('modal').hidden = false
  let a = document.querySelector('article')
  a.innerHTML = '<h2>' + title + '</h2>' + html
  for (let [name, fn, primary, disabled] of actions) {
    let b = button(a, name, () => {
      close()
      fn?.()
    })
    if (primary) b.className = 'primary'
    b.disabled = !!disabled
    if (b.querySelector('.part')) b.classList.add('choice')
    if (name === 'Leave') b.classList.add('leave')
  }
  const bench = a.querySelector('.bench')
  a.style.setProperty('--station-color', bench?.style.getPropertyValue('--station-color') || '')
  if (bench) {
    const toolbar = document.createElement('div')
    toolbar.className = 'bench-actions'
    const leave = a.querySelector('.leave')
    for (const child of a.querySelectorAll('button:not(.choice,.primary,.leave)')) toolbar.append(child)
    if (leave) toolbar.append(leave)
    a.append(toolbar)
  }
  a.scrollTop = 0
}
function close() {
  modal = false
  $('modal').hidden = true
}
function controls() {
  const slider = (key, name, min, max) => `
    <label class="adjust"><span>${name}</span>
    <input type="range" min="${min}" max="${max}" step="1" name="${key}">
    <output></output></label>`
  popup(
    'Controls & view',
    `<section class="preferences">
      ${slider('zoom', 'Zoom out', 0, maxZoom)}
      ${slider('mouse', 'Mouse sensitivity', 25, 200)}
      ${slider('touch', 'Touch sensitivity', 25, 200)}
      <div class="switches">
        <label><input type="checkbox" name="invert">Invert vertical aim</label>
        <label><input type="checkbox" name="toggleSprint">Tap F to toggle sprint</label>
      </div>
    </section>
    <div class="guide">
      <section><h3>Keyboard & mouse</h3>
        <p><b>WASD</b> Move · <b>F</b> Sprint · <b>Space</b> Jump<br>
        <b>Mouse / arrows</b> Aim · <b>C</b> Level camera<br>
        <b>Wheel / − / +</b> Zoom · <b>0</b> Reset zoom<br>
        <b>Left / right click</b> Fire / secondary<br>
        <b>Shift</b> Utility · <b>R</b> Special · <b>Q</b> Gear<br>
        <b>E</b> Use · <b>M</b> Map · <b>P / Tab</b> Pause</p>
      </section>
      <section><h3>Touch</h3>
        <p>Drag the field or slide your thumb while holding <b>Fire</b> or <b>Alt</b> to aim. Push the stick fully to sprint.</p>
        <p>Pinch two fingers together to zoom out. Spread them to move closer. Tap the magnifier to cycle through default, +15% and +30%.</p>
      </section>
    </div>
    <details class="playTips"><summary>Combat, exploration & graphics</summary>
      <p>Violet skyways link the outer stops to the center. During any launch, press E or tap Use when the marker reaches gold. Your landing blasts nearby enemies and blocks one hit for eight seconds.</p>
      <p>A moving chevron warns of an incoming bolt. Time your movement skill to deflect the first bolt back at its attacker.</p>
      <p>Click the field to capture the mouse or drag to look. Escape releases it. Aim as the cyan ring fills. Hold Fire for combos. Step out of red lanes and jump over circles.</p>
      <p>Dodge or block a hit to refund 30% of your movement cooldown. Land your next attack within 4 seconds for +40% damage.</p>
      <p>Hit a guardian as it aims to fill the blue stagger bar faster. Fill it to interrupt the attack and deal 25% more weapon damage for 2.4 seconds.</p>
      <p>Kill within 5.5 seconds to keep your chain. Every fifth kill earns a bounty. Taking a hit breaks the chain.</p>
      <p>Use the terrain map to study the hills. Jump or interact on cyan arrows to launch. Gold beams mark summit caches guarded by elites. Find the red-orange sparks above the gate, defeat the guardian and charge the dome. On stage five, set the route at an outer prong before activation.</p>
      <p>Defeat a pair of marked elites or visit four new stops to earn an upgrade. Tap Upgrade, press V or use Pause to choose one of three items. Earned choices carry over to your next region.</p>
      <p>High uses native resolution, Ultra supersamples where possible, and Adaptive scales to frame time.</p>
    </details>`,
    [['Back', run ? pause : null, true]],
  )
  const panel = document.querySelector('.preferences')
  const inputs = panel.querySelectorAll('input')
  function sync() {
    for (const el of inputs) {
      const value = settings[el.name]
      if (el.type === 'checkbox') el.checked = value
      else {
        el.value = Math.round(value)
        el.nextElementSibling.textContent =
          (el.name === 'zoom' && value > 0 ? '+' : '') + el.value + '%'
      }
    }
  }
  panel.oninput = (e) => {
    const el = e.target
    settings[el.name] = el.type === 'checkbox' ? el.checked : el.valueAsNumber
    sync()
    saveControls(settings)
  }
  const reset = button(panel.parentElement, 'Restore defaults', () => {
    Object.assign(settings, defaults)
    sync()
    saveControls(settings)
  })
  reset.className = 'resetControls'
  const footer = document.createElement('div')
  footer.className = 'controlActions'
  const article = panel.parentElement
  footer.append(article.querySelector('.primary'), reset)
  article.append(footer)
  sync()
}
$('help').onclick = controls
function toggle() {
  sound = !sound
  remember()
  $('sound').innerHTML = icon(sound ? 'sound' : 'mute')
  tone()
}
$('sound').onclick = toggle
$('sound').innerHTML = icon(sound ? 'sound' : 'mute')
function mapScreen() {
  chart(run, popup, lock, pause)
}
$('open-map').onclick = () => {
  if (run && !run.done && !modal) mapScreen()
}
function pause() {
  if (!run || run.done) return
  popup('Paused', run.inventory(), [
    ['Resume', lock, true],
    ...(run.rewards.length ? [['Choose upgrade ×' + run.rewards.length, () => run.chooseReward(pause)]] : []),
    ['Terrain map · M', mapScreen],
    ['Controls & view', controls],
    [
      'Camera shake · ' + (config.shake ? 'On' : 'Off'),
      () => {
        config.shake = run.shake = !config.shake
        remember()
        pause()
      },
    ],
    [
      qualityName(),
      () => {
        cycleQuality()
        pause()
      },
    ],
    [
      'Audio · ' + (sound ? 'On' : 'Off'),
      () => {
        toggle()
        pause()
      },
    ],
    [
      'Abandon run',
      () =>
        popup('End this run?', '', [
          ['Keep playing', lock, true],
          ['Return to hangar', lobby],
        ]),
    ],
  ])
}
$('pause').onclick = pause
$('reward').onclick = () => {
  if (run && !modal) run.chooseReward()
}
function lobby() {
  clear()
  if (run) dispose(run.scene)
  run = null
  quality = 1
  slowFrames = fastFrames = 0
  resize()
  $('lobby').hidden = false
  $('hud').hidden = true
  scene = new T.Scene()
  hangar(scene)
  select(config.id)
  options()
  cam.position.set(0, 1.51, 5.68)
  cam.lookAt(0, 1.16, 0)
}
function lock() {
  if (!touch && !document.pointerLockElement) {
    try {
      canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      /* Drag to look when embedded. */
    }
  }
}
function start() {
  remember()
  tone(152, 0.57, 0.1, 'triangle', 600)
  dispose(scene)
  if (run) dispose(run.scene)
  $('lobby').hidden = true
  $('hud').hidden = false
  frameCamera(true)
  run = new Run(config, { controls: settings, cam, $, tone, popup, lobby, start, touch, lock })
  lock()
}
$('start').onclick = start
window.addEventListener('contextmenu', (e) => e.preventDefault())
function zoom(value) {
  settings.zoom = T.MathUtils.clamp(value, 0, maxZoom)
  const label = settings.zoom < 0.5 ? 'Default' : '+' + Math.round(settings.zoom) + '%'
  $('zoomInfo').textContent = 'Camera  ·  ' + label
  $('zoomInfo').hidden = false
  clearTimeout(zoomTimer)
  zoomTimer = setTimeout(() => {
    $('zoomInfo').hidden = true
  }, 950)
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => saveControls(settings), 150)
}
window.addEventListener('pagehide', () => saveControls(settings))
$('zoom').onclick = () => {
  if (!run || modal || run.done) return
  zoom(settings.zoom < 15 ? 15 : settings.zoom < maxZoom ? maxZoom : 0)
}
canvas.addEventListener(
  'wheel',
  (e) => {
    if (!run || modal || run.done || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    const pixels = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1)
    zoom(settings.zoom + T.MathUtils.clamp(pixels / 20, -5, 5))
  },
  { passive: false },
)

window.addEventListener('keydown', (e) => {
  if (login.open) return
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
  if (guide.open) {
    guide.key(e.key)
    return
  }
  if (modal) {
    if (e.repeat) return
    if (e.code === 'KeyM' && document.querySelector('.atlas')) {
      close()
      lock()
    } else if (['Escape', 'KeyP'].includes(e.code) && !run?.done) {
      close()
      if (run) lock()
    } else if (e.code === 'Tab' && run && !run.done && !document.querySelector('.preferences')) {
      e.preventDefault()
      close()
      lock()
    }
    return
  }
  if (!run) {
    if (!e.repeat && e.code === 'Enter' && document.activeElement === document.body) start()
    return
  }
  if (run.done) return
  if (['Tab', 'Space'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  inputMode(false)
  if (['Escape', 'KeyP', 'Tab'].includes(e.code)) return pause()
  if (e.code === 'KeyM') return mapScreen()
  if (e.code === 'KeyV') return run.chooseReward()
  if (['Minus', 'NumpadSubtract'].includes(e.code)) return zoom(settings.zoom + 5)
  if (['Equal', 'NumpadAdd'].includes(e.code)) return zoom(settings.zoom - 5)
  if (['Digit0', 'Numpad0'].includes(e.code)) return zoom(0)
  if (e.code === 'KeyC') {
    run.pitch = defaultPitch
    return
  }
  run.press(e.code)
  if (e.code === 'KeyE') run.interact()
})
window.addEventListener('keyup', (e) => run?.keys.delete(e.code))
window.addEventListener('blur', () => {
  clear()
  if (run && !modal) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && run && !modal) pause()
})

// Mouse events report each button in a chord. Pointer events alone only
// report the first press and last release, leaving Fire stuck after Alt.
canvas.onmousedown = (e) => {
  if (touch || modal || !run || run.done) return
  if (e.button !== 0 && e.button !== 2) return
  lock()
  run.press(e.button === 2 ? 'M2' : 'M1')
}
window.addEventListener('mouseup', (e) => {
  if (!touch && (e.button === 0 || e.button === 2)) run?.keys.delete(e.button === 2 ? 'M2' : 'M1')
})
canvas.onpointerdown = (e) => {
  if (modal || run?.done) return
  if (e.pointerType !== 'mouse') {
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    gesture.start(e.pointerId, e.clientX, e.clientY)
  } else if (!document.pointerLockElement) {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
}
document.addEventListener('pointerlockchange', () => {
  drag = null
  if (!document.pointerLockElement && run && !modal && !touch) clear()
})
function turn(dx, dy, finger) {
  if (!run) {
    angle += dx * 0.014
    return
  }
  const scale = finger
    ? ((4.6 / Math.max(innerWidth, innerHeight)) * settings.touch) / 100
    : (0.003 * settings.mouse) / 100
  look(run, dx * scale, dy * scale)
}
window.addEventListener('pointermove', (e) => {
  if (modal || run?.done) return
  if (e.pointerType !== 'mouse') {
    const aim = held.get(e.pointerId)
    if (aim && (aim.key === 'M1' || aim.key === 'M2')) {
      turn(e.clientX - aim.x, e.clientY - aim.y, true)
      aim.x = e.clientX
      aim.y = e.clientY
      return
    }
    const delta = gesture.move(e.pointerId, e.clientX, e.clientY)
    if (!delta) return
    if (delta.pinch !== undefined) {
      if (run) zoom(settings.zoom + (delta.pinch * 110) / Math.min(innerWidth, innerHeight))
    } else turn(delta.dx, delta.dy, true)
    return
  }
  if (document.pointerLockElement) {
    if (Math.abs(e.movementX) <= 260 && Math.abs(e.movementY) <= 260)
      turn(e.movementX, e.movementY, false)
  } else if (drag?.id === e.pointerId) {
    turn(e.clientX - drag.x, e.clientY - drag.y, false)
    drag.x = e.clientX
    drag.y = e.clientY
  }
})
function joystick(e) {
  const rect = $('stick').getBoundingClientRect()
  const [x, y] = stickVector(
    ((e.clientX - rect.x) / rect.width) * 2 - 1,
    ((e.clientY - rect.y) / rect.height) * 2 - 1,
  )
  run.joy = [x, y]
  $('stick').firstChild.style.transform = 'translate(' + x * 4 + 'rem,' + -y * 4 + 'rem)'
  $('stick').classList.toggle('sprint', Math.hypot(x, y) > 0.86)
}
$('stick').onpointerdown = (e) => {
  if (stick != null || !run || modal || run.done) return
  stick = e.pointerId
  e.currentTarget.setPointerCapture(stick)
  joystick(e)
}
$('stick').onpointermove = (e) => {
  if (e.pointerId === stick && run) joystick(e)
}
$('hud').onpointerdown = (e) => {
  const b = e.target.closest('[data-key]')
  if (!b || !run || modal || run.done) return
  const key = b.dataset.key
  b.setPointerCapture(e.pointerId)
  held.set(e.pointerId, { key, x: e.clientX, y: e.clientY })
  b.classList.add('held')
  run.press(key)
  if (key === 'KeyE') run.interact()
}
function releasePointer(e) {
  const id = e.pointerId
  gesture.points.delete(id)
  if (drag?.id === id) drag = null
  if (stick === id) {
    stick = null
    if (run) run.joy = [0, 0]
    $('stick').firstChild.style.transform = ''
    $('stick').classList.remove('sprint')
  }
  const action = held.get(id)
  if (action) {
    held.delete(id)
    if (![...held.values()].some((other) => other.key === action.key)) {
      run?.keys.delete(action.key)
      document.querySelector('[data-key="' + action.key + '"]')?.classList.remove('held')
    }
  }
  if (e.pointerType === 'mouse' && e.type === 'pointercancel') {
    run?.keys.delete('M1')
    run?.keys.delete('M2')
  }
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  window.addEventListener(type, releasePointer)
function loop(now) {
  let dt = Math.min(0.065, (now - last) / 1000)
  last = now
  if (!modal && !login.open) {
    time += dt
    // Only scale the WebGL buffer. Overlay and text stay at display resolution.
    if (run && preset === 2) {
      slowFrames = dt > 0.046 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
      fastFrames = dt < 0.02 ? fastFrames + 1 : 0
      if (slowFrames >= 9 && quality > 0.56) {
        quality = Math.max(0.56, quality - 0.15)
        slowFrames = 0
        resize()
      } else if (fastFrames >= 150 && quality < 1) {
        quality = Math.min(1, quality + 0.08)
        fastFrames = 0
        resize()
      }
    }
    if (guide.open) guide.render(renderer, dt)
    else if (run) {
      run.step(dt)
      renderer.render(run.scene, cam)
    } else {
      pose(model, time)
      model.root.rotation.y = angle + Math.sin(time * 0.68) * 0.088
      renderer.render(scene, cam)
    }
    if (preset !== 2) finishFrame(run?.stage)
  }
  requestAnimationFrame(loop)
}
const login = profiles($('pilotLogin'), () => location.reload())
portraits()
lobby()
requestAnimationFrame(loop)
watchAndroid(updateKey)
