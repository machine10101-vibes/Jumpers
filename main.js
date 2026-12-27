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
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const cam = new T.PerspectiveCamera(36, 1, 0.05, 680)
// Touchscreen laptops can have a fine pointer and a physical keyboard.
let touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
document.body.classList.toggle('touch', touch)
function inputMode(useTouch) {
  if (touch === useTouch) return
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
const config = { id: 0, mode: 1, equip: 0, alt: false, mods: [false, false, false], shake: true }
const presets = ['High', 'Ultra', 'Adaptive']
let preset = 0
try {
  preset = Math.max(0, presets.indexOf(localStorage.getItem('jumpers.graphics')))
  const saved = JSON.parse(localStorage.getItem('jumpers.preferences'))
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
    localStorage.setItem('jumpers.preferences', JSON.stringify({ id, equip, alt, shake, sound }))
  } catch {}
}
const qualityName = () => 'Graphics · ' + presets[preset]
$('graphics').textContent = qualityName()
function cycleQuality() {
  preset = (preset + 1) % presets.length
  try {
    localStorage.setItem('jumpers.graphics', presets[preset])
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
  const ratio = preset === 1 ? Math.min(cap, 1.5 * devicePixelRatio) : quality * native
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
  renderer.setSize(224, 224, false)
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
  if (!run) return
  run.keys.clear()
  run.buffer.clear()
  run.jumpUntil = -1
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
  for (let [name, fn, primary] of actions) {
    let b = button(a, name, () => {
      close()
      fn?.()
    })
    if (primary) b.className = 'primary'
  }
  a.scrollTop = 0
}
function close() {
  modal = false
  $('modal').hidden = true
}
function controls() {
  popup(
    'Controls',
    '<p>Evade a hit with your movement skill to recover 30% of its cooldown. Chain kills within 5.5 seconds for a bounty every fifth kill. Taking a hit breaks the chain.</p>' +
    '<p><strong>WASD</strong> Move &nbsp; · &nbsp; <strong>Space</strong> Jump &nbsp; · &nbsp; <strong>F</strong> Sprint<br>Move the mouse to aim. Click the field to capture it or drag to look. Escape releases it.<br><strong>M1 / M2</strong> Fire / secondary &nbsp; · &nbsp; <strong>Shift</strong> Utility<br><strong>R</strong> Special &nbsp; · &nbsp; <strong>Q</strong> Equipment &nbsp; · &nbsp; <strong>E</strong> Interact<br><strong>Tab</strong> Inventory &nbsp; · &nbsp; <strong>P</strong> Pause</p><p>Use M or Pause → Terrain map to study the elevation. Stand on cyan arrows and jump or interact to launch. Gold beams mark free summit caches. Opening one summons two elites.</p><p>On touchscreens, push the stick fully to sprint. Drag the field to aim and hold the skill buttons to attack.</p><p>Aim as the cyan ring fills. Hold Fire for combos. Bright red ground marks lock in place before impact. Sidestep beam lanes and jump over circles.</p><p>High uses native resolution, Ultra supersamples where possible, and Adaptive scales to frame time.</p><p>Scout the hills for red-orange particles above the hidden gate. Defeat its guardian and stay inside the dome to charge it. Use the gate again to travel. On stage five, set the route at an outer prong before activation.</p>',
    [['Back', run ? pause : null, true]],
  )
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
function pause() {
  if (!run || run.done) return
  popup('Paused', run.inventory(), [
    ['Resume', lock, true],
    ['Terrain map · M', mapScreen],
    ['Controls', controls],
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
  run = new Run(config, { cam, $, tone, popup, lobby, start, touch, lock })
  lock()
}
$('start').onclick = start
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') e.preventDefault()
  if (e.repeat) return
  if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing) inputMode(false)
  if (modal) {
    if (e.code === 'KeyM' && document.querySelector('.atlas')) {
      close()
      lock()
      return
    }
    if (['Escape', 'Tab', 'KeyP'].includes(e.code) && !run?.done) {
      close()
      if (run) lock()
    }
    return
  }
  if (!run) {
    if (e.code === 'Enter' && document.activeElement === document.body) start()
    return
  }
  if (['Escape', 'KeyP', 'Tab'].includes(e.code)) return pause()
  if (e.code === 'KeyM' && !run.done) return mapScreen()
  if (e.code === 'Space') e.preventDefault()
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
canvas.onpointerdown = (e) => {
  if (modal) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  if (!run) return
  if (e.pointerType === 'mouse') {
    lock()
    run.press(e.button === 2 ? 'M2' : 'M1')
  }
}
window.addEventListener('pointercancel', () => clear())
window.addEventListener('pointerup', (e) => {
  if (drag?.id === e.pointerId) drag = null
  if (e.pointerType === 'mouse') run?.keys.delete(e.button === 2 ? 'M2' : 'M1')
})
document.addEventListener('pointerlockchange', () => {
  drag = null
  if (!document.pointerLockElement && run && !modal) clear()
})
window.addEventListener('pointermove', (e) => {
  if (modal) return
  let dx = e.movementX,
    dy = e.movementY
  if (document.pointerLockElement && (Math.abs(dx) > 260 || Math.abs(dy) > 260)) return
  if (!document.pointerLockElement) {
    if (drag?.id !== e.pointerId) return
    dx = e.clientX - drag.x
    dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
  }
  if (run) {
    let mult = e.pointerType === 'touch' ? 4.6 / innerWidth : 0.003
    run.yaw += dx * mult
    run.pitch = T.MathUtils.clamp(run.pitch + dy * mult, -0.86, 1.05)
  } else angle += dx * 0.014
})
function joystick(e) {
  let r = $('stick').getBoundingClientRect(),
    x = ((e.clientX - r.x) / r.width) * 2 - 1,
    y = ((e.clientY - r.y) / r.height) * 2 - 1
  let len = Math.max(1, Math.hypot(x, y))
  run.joy = [x / len, -y / len]
  $('stick').firstChild.style.transform =
    'translate(' + (x / len) * 4 + 'rem,' + (y / len) * 4 + 'rem)'
}
$('stick').onpointerdown = (e) => {
  stick = e.pointerId
  e.currentTarget.setPointerCapture(stick)
  joystick(e)
}
$('stick').onpointermove = (e) => {
  if (e.pointerId === stick && run) joystick(e)
}
$('stick').onlostpointercapture = () => {
  stick = null
  if (run) run.joy = [0, 0]
  $('stick').firstChild.style.transform = ''
}
$('hud').onpointerdown = (e) => {
  let b = e.target.closest('[data-key]')
  if (!b || !run || modal) return
  let key = b.dataset.key
  b.setPointerCapture(e.pointerId)
  run.press(key)
  b.onlostpointercapture = () => run?.keys.delete(key)
  if (key === 'KeyE') run.interact()
}
function loop(now) {
  let dt = Math.min(0.065, (now - last) / 1000)
  last = now
  if (!modal) {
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
    if (run) {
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
portraits()
lobby()
requestAnimationFrame(loop)
