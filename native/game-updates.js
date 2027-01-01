// The embedded bootstrap still handles cold starts. This also runs in older
// launchers once they receive a signed game with the background check.
export const channel = 'https://machine10101-vibes.github.io/Jumpers/download/'
const cacheKey = 'jumpers.verified.v1'
const decode = (text) => Uint8Array.from(atob(text), c => c.charCodeAt(0))

export function gameUpdates({ build, key, storage, request, ready, schedule = setTimeout, cancel = clearTimeout }) {
  let active = false
  let staged = build
  let timer
  function later(ms) {
    cancel(timer)
    timer = schedule(check, ms)
  }
  async function check() {
    if (active) return
    active = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 30000)
    const get = async name => {
      const response = await request(channel + name, {
        credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal,
      })
      if (!response.ok) throw Error('Release unavailable')
      return response
    }
    let delay = 15 * 60 * 1000
    try {
      const { build: next, shell, signature } = await (await get('release.json')).json()
      if (!Number.isSafeInteger(next) || next <= staged) return
      if (!Number.isSafeInteger(shell) || shell < 1 || typeof signature !== 'string') return
      const html = await (await get('build-' + next + '.html')).text()
      if (!html || html.length > 4000000) throw Error('Invalid payload')
      const pub = await crypto.subtle.importKey('spki', decode(key), {
        name: 'RSA-PSS', hash: 'SHA-256',
      }, false, ['verify'])
      const valid = await crypto.subtle.verify({ name: 'RSA-PSS', saltLength: 32 }, pub,
        decode(signature), new TextEncoder().encode(next + '\n' + shell + '\n' + html))
      if (!valid) throw Error('Invalid signature')
      // One atomic write. Never evict a working offline game to make space.
      storage.setItem(cacheKey, JSON.stringify({ build: next, shell, signature, html }))
      staged = next
      ready(next)
    } catch {
      delay = 60000
    } finally {
      active = false
      clearTimeout(timeout)
      later(delay)
    }
  }
  return { check, later }
}

// The signed game also runs in pre-updater shells. Never infer the installed APK
// version from the game build, which can advance independently.
export function apkAction(installed, target, state, ready, expired) {
  if (ready) {
    if (state?.automatic) return 'opening'
    return state?.allowed === false ? 'permission' : 'install'
  }
  if (installed < 3) return 'manual'
  if (state?.status === 'failed') return 'retry'
  if (state?.status === 'downloading') return 'downloading'
  if (installed < target) return expired ? 'manual' : 'checking'
  return ''
}

export function watchAndroid(pem) {
  const { gameBuild, apkCode, apkName } = document.documentElement.dataset
  const build = Number(gameBuild)
  if (location.hostname !== 'appassets.androidplatform.net' || !build) return
  const installed = Number(/JumpersAndroid\/(\d+)/.exec(navigator.userAgent)?.[1] || 0)
  const modern = installed >= 6
  const lobby = document.getElementById('lobby')
  const hint = document.querySelector('#ready .rotate')
  const link = document.createElement('a')
  link.className = 'updateLink'
  hint.after(link)
  const dialog = document.createElement('dialog')
  dialog.className = 'apkNotice'
  dialog.setAttribute('aria-labelledby', 'apkHeading')
  dialog.innerHTML = `<div class="apkTitle"><i></i><div><small>JUMPERS / ANDROID</small>
    <h2 id="apkHeading"></h2></div></div><p></p><div class="apkActions">
    <a></a><button type="button">Later</button></div><a class="apkFallback">Download page</a>`
  document.body.append(dialog)
  const action = dialog.querySelector('.apkActions a')
  const fallback = dialog.querySelector('.apkFallback')
  fallback.href = channel
  dialog.querySelector('button').onclick = () => dialog.close()
  action.onclick = () => dialog.close()
  let pending = 0
  let expired = false
  let prompted = ''
  window.jumpersInHangar = () => !document.hidden && !lobby.hidden &&
    document.getElementById('bestiary').hidden && document.getElementById('modal').hidden &&
    !document.querySelector('dialog[open]')
  function render() {
    const state = window.jumpersApkState
    const mode = apkAction(installed, Number(apkCode), state, window.jumpersApkReady, expired)
    const labels = {
      manual: 'Get APK update', checking: 'Checking APK…', downloading: 'Downloading APK…',
      retry: 'Retry APK update', permission: 'Allow APK update', install: 'Install APK update',
      opening: 'Opening installer…',
    }
    const prompt = ['permission', 'install', 'manual'].includes(mode)
    const path = mode === 'retry' ? '/check-update' : mode === 'manual' ? channel : '/install-update'
    link.hidden = !mode && !pending
    hint.hidden = !link.hidden
    link.textContent = labels[mode] || (pending ? 'Restart for build ' + pending : '')
    if (prompt || mode === 'retry') link.href = path
    else if (!mode && pending) link.href = '/index.html'
    else link.removeAttribute('href')
    if (!prompt) {
      if (dialog.open) dialog.close()
      return
    }
    const named = installed < Number(apkCode) && state?.version === Number(apkCode)
    dialog.querySelector('h2').textContent = named ? 'Jumpers ' + apkName + ' is ready' :
      mode === 'manual' ? 'Update the Android app' : 'APK update ready'
    dialog.querySelector('p').textContent = mode === 'manual'
      ? 'Your game updated separately. Install the latest APK over Jumpers to update the app icon and launcher. Keep the app installed to retain your pilots.'
      : mode === 'permission'
        ? 'The download is verified. Allow installs from Jumpers, then return to confirm the update in Android.'
        : 'The new APK is downloaded. Confirm the update in Android to replace the launcher and refresh the app icon.' +
          (!modern ? ' If Android asks for permission, allow Jumpers and tap Install again.' : '')
    action.textContent = labels[mode]
    action.href = path
    fallback.hidden = mode === 'manual'
    const id = mode + ':' + (state?.version || apkCode)
    if (prompted !== id && window.jumpersInHangar()) {
      prompted = id
      dialog.showModal()
    }
  }
  function refresh() {
    if (!window.jumpersInHangar()) return
    if (modern) fetch('/apk-status', { cache: 'no-store' }).catch(() => {})
    else render()
  }
  window.addEventListener('jumpers-apk', render)
  new MutationObserver(refresh).observe(lobby, { attributes: true, attributeFilter: ['hidden'] })
  document.addEventListener('close', e => { if (e.target !== dialog) refresh() }, true)
  if (installed < Number(apkCode)) setTimeout(() => { expired = true; render() }, 45000)
  render()
  refresh()
  const updates = gameUpdates({
    build, key: pem.split('\n').filter(s => !s.startsWith('---')).join(''),
    storage: { setItem: (k, v) => localStorage.setItem(k, v) },
    request: (url, opts) => fetch(url, opts),
    ready(next) {
      pending = next
      render()
    },
  })
  // Never reload a run or interrupt login. The launcher verifies again on restart.
  window.addEventListener('online', updates.check)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { refresh(); updates.check() }
  })
  updates.later(60000)
}
