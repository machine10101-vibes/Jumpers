import './profile.css'
import { active, pilotKey, sessionKey } from './session.js'
export { settingKey } from './session.js'
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
async function derive(pass, salt) {
  const encoder = new TextEncoder()
  const material = await crypto.subtle.importKey('raw', encoder.encode(pass), 'PBKDF2', false, [
    'deriveBits',
  ])
  return hex(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 600000 },
      material,
      256,
    ),
  )
}
export function profiles(trigger, enter) {
  const ui = document.createElement('dialog')
  ui.className = 'pilotLogin'
  ui.setAttribute('aria-labelledby', 'pilotTitle')
  ui.innerHTML = `<form><button class="pilotX" type="button" aria-label="Close">×</button>
 <div class="pilotEyebrow">JUMPERS &nbsp; / &nbsp; LOCAL PILOT</div>
 <h2 id="pilotTitle"></h2>
 <p>Keep your loadout, graphics and controls on this device. Profiles stay in this browser or app.</p>
 <div class="pilotFields">
 <label>Pilot name<input name="pilot" required autocomplete="username" maxlength="16" minlength="2" pattern="[A-Za-z0-9_]{2,16}" title="Use 2–16 letters, numbers or underscores"></label>
 <label>Profile passphrase<input name="pass" type="password" autocomplete="current-password" minlength="8" maxlength="128" required></label>
 <p class="pilotTip">Use a unique passphrase of at least 8 characters. Local profiles have no recovery or cloud sync.</p>
 </div>
 <div role="alert"></div><button type="submit" class="pilotGo"></button><button type="button" class="pilotFlip"></button>
 </form>`
  document.body.append(ui)
  const $ = (s) => ui.querySelector(s),
    form = $('form'),
    go = $('.pilotGo'),
    flip = $('.pilotFlip'),
    error = $('[role=alert]')
  let create = false
  function show() {
    error.textContent = ''
    $('#pilotTitle').textContent = active ? active.name : create ? 'Create pilot' : 'Pilot login'
    $('.pilotFields').hidden = !!active
    form.pass.disabled = form.pilot.disabled = !!active
    form.pass.autocomplete = create ? 'new-password' : 'current-password'
    go.textContent = active ? 'Continue to hangar' : create ? 'Create & play' : 'Log in & play'
    flip.textContent = active
      ? 'Log out'
      : create
        ? 'I already have a pilot'
        : 'Create a local pilot'
  }
  if (trigger) {
    if (active) trigger.textContent = active.name
    trigger.onclick = () => {
      show()
      ui.showModal()
    }
  } else {
    ui.classList.add('entry')
    $('.pilotX').remove()
    $('#pilotTitle').tabIndex = -1
    $('#pilotTitle').setAttribute('autofocus', '')
    const guest = document.createElement('button')
    guest.className = 'guest'
    guest.type = 'button'
    guest.textContent = 'Play as guest'
    guest.onclick = () => {
      if (!go.disabled) {
        ui.close()
        enter()
      }
    }
    form.append(guest)
    ui.oncancel = (e) => e.preventDefault()
    show()
    ui.showModal()
  }
  if (trigger) $('.pilotX').onclick = () => ui.close()
  ui.onclose = () => form.reset()
  flip.onclick = () => {
    if (active) {
      sessionStorage.removeItem(sessionKey)
      location.reload()
      return
    }
    create = !create
    show()
    form.pass.value = ''
    form.pilot.focus()
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (active) return enter()
    if (go.disabled) return
    go.disabled = flip.disabled = true
    error.textContent = ''
    try {
      const name = form.pilot.value,
        id = name.toLowerCase(),
        key = pilotKey(id)
      const saved = JSON.parse(localStorage.getItem(key))
      if (create && saved) {
        error.textContent = 'This pilot already exists on this device.'
        return
      }
      const salt = saved?.salt || hex(crypto.getRandomValues(new Uint8Array(16)))
      const proof = await derive(form.pass.value, salt)
      if (!ui.open) return
      if (create) {
        if (localStorage.getItem(key)) {
          error.textContent = 'Pilot already exists.'
          return
        }
        localStorage.setItem(key, JSON.stringify({ name, salt, proof }))
      } else if (saved?.proof !== proof) {
        error.textContent = 'Check the pilot name and passphrase on this device.'
        return
      }
      sessionStorage.setItem(sessionKey, JSON.stringify({ id, proof }))
      ui.close()
      enter()
    } catch {
      error.textContent = 'Local profiles need secure storage. Enable site data or play as a guest.'
    } finally {
      go.disabled = flip.disabled = false
    }
  }
  return ui
}
