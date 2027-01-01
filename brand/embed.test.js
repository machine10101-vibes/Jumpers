import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { branded } from './embed.mjs'

const source = name => readFileSync(new URL(name, import.meta.url))
test('play, download and startup all contain the same embedded portal mark', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jumpers-icons-'))
  try {
    for (const name of ['../index.html', '../launch/index.html', '../native/shell.html']) {
      const native = name.includes('/native/')
      const page = branded(source(name).toString(), native ? undefined : dir)
      assert.ok(page.includes(source('mark.png').toString('base64')))
      assert.match(page, /class="portalMark"/)
      if (native) continue
      const urls = [...page.matchAll(/<link rel="(?:apple-touch-)?icon" href="\.\/([^"?]+)/g)].map(m => m[1])
      assert.equal(urls.length, 3)
      for (const file of urls) {
        const actual = readFileSync(join(dir, file))
        assert.deepEqual(actual, source(file === 'favicon.ico' ? 'jumpers.ico' : file))
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('normal, round and themed Android icons share the Jumpers launcher resource', () => {
  const manifest = source('../native/android/AndroidManifest.xml').toString()
  for (const component of ['application', 'activity']) {
    const tag = manifest.split('<' + component + ' ')[1].split('>')[0]
    for (const attr of ['icon', 'roundIcon'])
      assert.ok(tag.includes('android:' + attr + '="@mipmap/ic_expedition"'))
  }
  for (const api of [26, 33]) {
    const xml = source('../native/res/mipmap-anydpi-v' + api + '/ic_expedition.xml').toString()
    assert.match(xml, /@drawable\/jumpers_foreground/)
    if (api === 33) assert.match(xml, /@drawable\/jumpers_mono/)
  }
  const fg = source('../native/res/drawable-xxxhdpi/jumpers_foreground.png')
  assert.deepEqual([fg.readUInt32BE(16), fg.readUInt32BE(20)], [432, 432])
})
