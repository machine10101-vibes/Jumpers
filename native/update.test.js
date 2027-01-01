import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { generateKeyPairSync, sign, constants, webcrypto } from 'node:crypto'

// Run the actual updater in isolation with a disposable test signing key.
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const key = publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
const script = readFileSync(new URL('./shell.html', import.meta.url), 'utf8')
  .split('<script>')
  .at(-1)
  .split('</script>')[0]
  .replace('__PUBKEY__', JSON.stringify(key))
  .replace('__VERSION__', '1')
  .replace('__PAYLOAD__', '"bundled"')
function release(build, html, shell = 1) {
  const data = Buffer.from([build, shell, html].join('\n'))
  const signature = sign('sha256', data, {
    key: privateKey,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  }).toString('base64')
  return { build, shell, html, signature }
}
async function load(remote, cache, android = false) {
  const screen = {}
  let start
  const controls = {}
  await runInNewContext(script, {
    location: { hostname: android ? 'appassets.androidplatform.net' : 'play.jumpers.example' },
    window: {
      JumpersEntry: {
        openGame(mobile, play) {
          if (mobile) start = play
          else play()
        },
      },
    },
    localStorage: { getItem: () => cache, setItem: (_, value) => (screen.cache = value) },
    document: {
      body: { classList: { remove() {} } },
      getElementById: (id) => (controls[id] ??= {}),
      open() {},
      close() {},
      write: (text) => (screen.playing = text),
    },
    requestAnimationFrame: (fn) => fn(),
    fetch: async (url) => {
      if (!remote) throw Error('offline')
      return url.endsWith('release.json')
        ? { ok: true, json: () => remote }
        : { ok: true, text: () => remote.html }
    },
    atob,
    Uint8Array,
    TextEncoder,
    crypto: webcrypto,
    AbortController,
    performance,
    setTimeout: (cb, ms) => {
      if (ms <= 1600) cb()
    },
    clearTimeout() {},
  })
  return { screen, start, controls }
}
test('the Android login gate runs before the hangar, even offline', async () => {
  const { screen, start } = await load(null, null, true)
  assert.equal(screen.playing, undefined)
  start()
  assert.equal(screen.playing, 'bundled')
})
test('verified updates persist and survive a connectivity failure or older publish', async () => {
  const { screen } = await load(release(3, 'updated'))
  assert.equal(screen.playing, 'updated')
  for (const source of [null, release(2, 'older')]) {
    const next = await load(source, screen.cache)
    assert.equal(next.screen.playing, 'updated')
  }
})
test('modified game, version, launcher requirement and cache are rejected', async () => {
  const original = release(2, 'trusted')
  for (const edit of [{ html: 'changed' }, { build: 3 }, { shell: 2 }]) {
    const changed = { ...original, ...edit }
    const { screen } = await load(changed, JSON.stringify(changed))
    assert.equal(screen.playing, 'bundled')
    assert.equal(screen.cache, undefined)
  }
})
test('a launcher upgrade offers an explicit choice', async () => {
  const { screen, controls } = await load(release(2, 'updated', 3))
  assert.equal(screen.playing, undefined)
  assert.equal(controls.open.hidden, false)
  controls.continue.onclick()
  assert.equal(screen.playing, 'updated')
})

import { apkAction, gameUpdates } from './game-updates.js'

function background() {
  const state = { calls: [], notices: [], saved: 'previous', remote: release(6, 'new game') }
  const updates = gameUpdates({
    build: 5, key,
    request: async (url, options) => {
      assert.equal(options.cache, 'no-store')
      assert.equal(options.credentials, 'omit')
      state.calls.push(url.split('/').at(-1))
      if (state.offline) throw Error('offline')
      return { ok: true, json: () => state.remote, text: () => state.remote.html }
    },
    storage: { setItem(k, value) {
      assert.equal(k, 'jumpers.verified.v1')
      if (state.full) throw Error('storage full')
      state.saved = value
    } },
    schedule(fn, ms) { state.next = fn; state.delay = ms },
    cancel() {},
    ready: value => state.notices.push(value),
  })
  return { ...updates, state }
}

test('foreground checks coalesce, stage one signed game and leave the current session alone', async () => {
  const { check, state } = background()
  await Promise.all([check(), check(), check()])
  assert.deepEqual(state.calls, ['release.json', 'build-6.html'])
  assert.deepEqual(state.notices, [6])
  assert.equal(state.delay, 900000)
  await state.next()
  state.remote = release(5, 'old')
  await check()
  assert.deepEqual(state.calls.slice(2), ['release.json', 'release.json'])
  const result = await load(null, state.saved, true)
  assert.equal(result.screen.playing, undefined)
  result.start()
  assert.equal(result.screen.playing, 'new game')
})

test('background updater preserves offline data on failures and recovers without a restart', async () => {
  const { check, state } = background()
  state.offline = true
  await check()
  assert.equal(state.delay, 60000)
  state.offline = false
  state.remote.html = 'unexpected data'
  await state.next()
  assert.equal(state.saved, 'previous')
  state.remote = release(6, 'new game')
  state.full = true
  await state.next()
  assert.equal(state.saved, 'previous')
  assert.deepEqual(state.notices, [])
  state.full = false
  await state.next()
  assert.deepEqual(state.notices, [6])
})


test('the signed game can offer APK recovery even when the older launcher never reports ready', () => {
  assert.equal(apkAction(0, 6, null, false, false), 'manual')
  for (const installed of [3, 4, 5]) {
    assert.equal(apkAction(installed, 6, null, false, false), 'checking')
    assert.equal(apkAction(installed, 6, null, false, true), 'manual')
    assert.equal(apkAction(installed, 6, null, true, true), 'install')
  }
  assert.equal(apkAction(6, 6, null, false, true), '')
  assert.equal(apkAction(7, 6, null, false, true), '')
})

test('download, failure, permission, confirmation and canceled installer use distinct actions', () => {
  const stage = state => apkAction(6, 7, state, state.status === 'ready', true)
  assert.equal(stage({ status: 'downloading' }), 'downloading')
  assert.equal(stage({ status: 'failed' }), 'retry')
  assert.equal(stage({ status: 'ready', allowed: false }), 'permission')
  assert.equal(stage({ status: 'ready', allowed: true, automatic: true }), 'opening')
  assert.equal(stage({ status: 'ready', allowed: true, automatic: false }), 'install')
})
