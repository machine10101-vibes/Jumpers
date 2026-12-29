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
