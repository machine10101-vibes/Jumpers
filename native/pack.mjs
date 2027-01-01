import { branded } from '../brand/embed.mjs'
import { build as bundle } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { createPrivateKey, sign, verify, constants } from 'node:crypto'
const dir = process.env.JUMPERS_KEYS
const build = Number(process.argv[2])
if (!dir || !Number.isSafeInteger(build) || build < 1)
  throw Error('Set JUMPERS_KEYS and supply an increasing build number')
const file = (p) => read(p, 'utf8')
const pub = file('native/update-public.pem')
const manifest = file('native/android/AndroidManifest.xml')
const code = manifest.match(/android:versionCode="(\d+)"/)[1]
const name = manifest.match(/android:versionName="([0-9.]+)"/)[1]
const html = file('dist/index.html').replace(/data-game-build="\d+"/, `data-game-build="${build}" data-apk-code="${code}" data-apk-name="${name}"`)
if (!html.includes('data-game-build="' + build + '"')) throw Error('Missing game build tag')
// This is the minimum compatible updater protocol, independent of the native APK version.
const shell = 1
const padding = constants.RSA_PKCS1_PSS_PADDING
const message = Buffer.from(build + '\n' + shell + '\n' + html)
const key = createPrivateKey({
  key: file(dir + '/update.pem'),
  passphrase: file(dir + '/password').trim(),
})
const signature = sign('sha256', message, { key, padding, saltLength: 32 }).toString('base64')
if (
  !verify(
    'sha256',
    message,
    { key: pub, padding, saltLength: 32 },
    Buffer.from(signature, 'base64'),
  )
)
  throw Error('Wrong signing key')
mkdirSync('dist/download', { recursive: true })
mkdirSync('dist/assets', { recursive: true })
write('dist/index.html', html)
write('dist/download/release.json', JSON.stringify({ build, shell, signature }))
write('dist/download/build-' + build + '.html', html)
const login = await bundle({
  entryPoints: ['native/login.js'],
  outdir: 'dist',
  globalName: 'JumpersEntry',
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl' },
})
const part = (suffix) => login.outputFiles.find((f) => f.path.endsWith(suffix)).text
const bootstrap = branded(file('native/shell.html'))
  .replace('/*LOGIN_STYLE*/', () => part('.css'))
  .replace('/*LOGIN_JS*/', () => part('.js').replace(/<\/script/gi, '<\\/script'))
  .replace(
    '__PUBKEY__',
    JSON.stringify(
      pub
        .split('\n')
        .filter((s) => !s.startsWith('---'))
        .join(''),
    ),
  )
  .replace('__VERSION__', build)
  .replace('__PAYLOAD__', () => JSON.stringify(html).replaceAll('<', '\\u003c'))
write('dist/assets/index.html', bootstrap)
