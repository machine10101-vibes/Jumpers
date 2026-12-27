import './style.css'
import { profiles } from '../profile.js'
import { kits } from '../rules.js'
import { showcase } from './scene.js'
const $ = (id) => document.getElementById(id)
const guide = $('guide')
$('requirements').onclick = () => guide.showModal()
guide.querySelector('button').onclick = () => guide.close()
const login = profiles($('login'), () => location.assign($('play').href))
const area = document.querySelector('.rotate')
let current = 0,
  display = () => {}
try {
  display = showcase($('horizon'), area)
} catch (error) {
  console.error(error)
  $('no3d').hidden = false
}
const dots = kits.map((k, i) => {
  const b = document.createElement('button')
  b.title = k.name
  b.setAttribute('aria-label', 'Preview ' + k.name)
  b.onclick = () => show(i)
  $('dots').append(b)
  return b
})
function show(i) {
  current = (i + kits.length) % kits.length
  const k = kits[current]
  $('role').textContent = k.role
  $('name').textContent = k.name
  dots.forEach((b, j) => b.setAttribute('aria-pressed', current === j))
  display(current)
}
$('prev').onclick = () => show(current - 1)
$('next').onclick = () => show(current + 1)
window.onkeydown = (e) => {
  if (guide.open || login.open) return
  if (e.key === 'ArrowRight') show(current + 1)
  if (e.key === 'ArrowLeft') show(current - 1)
}
show(0)
let audio
$('sound').onclick = async () => {
  if (!audio) {
    audio = new AudioContext()
    const master = audio.createGain()
    master.gain.value = 0.022
    master.connect(audio.destination)
    for (const hz of [55, 82.41, 110.12, 164.81, 220, 329.63]) {
      const voice = audio.createOscillator(),
        volume = audio.createGain(),
        lfo = audio.createOscillator(),
        depth = audio.createGain()
      voice.frequency.value = hz
      volume.gain.value = 0.5
      lfo.frequency.value = 0.04 + hz * 0.00031
      depth.gain.value = 0.47
      lfo.connect(depth).connect(volume.gain)
      voice.connect(volume).connect(master)
      lfo.start()
      voice.start()
    }
  }
  const on = $('sound').getAttribute('aria-pressed') !== 'true'
  await (on ? audio.resume() : audio.suspend())
  $('sound').setAttribute('aria-pressed', String(on))
}
