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

export function watchAndroid(pem) {
  const build = Number(document.documentElement.dataset.gameBuild)
  if (location.hostname !== 'appassets.androidplatform.net' || !build) return
  const link = document.createElement('a')
  link.className = 'updateLink'
  const hint = document.querySelector('#ready .rotate')
  hint.after(link)
  let pending = 0
  function render() {
    const legacy = !navigator.userAgent.includes('JumpersAndroid/')
    link.hidden = !window.jumpersApkReady && !pending && !legacy
    hint.hidden = !link.hidden
    if (window.jumpersApkReady) {
      link.href = '/install-update'
      link.textContent = 'Install APK update'
    } else if (pending) {
      link.href = '/index.html'
      link.textContent = 'Restart for build ' + pending
    } else if (legacy) {
      link.href = channel
      link.textContent = 'Get APK auto-updates'
    }
  }
  window.addEventListener('jumpers-apk', render)
  render()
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
    if (!document.hidden) updates.check()
  })
  updates.later(60000)
}
