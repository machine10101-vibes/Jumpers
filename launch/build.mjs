import { branded } from '../brand/embed.mjs'
import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
const result = await build({
  entryPoints: ['launch/app.js'],
  outdir: 'dist/download',
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl' },
})
const file = (suffix) => result.outputFiles.find((x) => x.path.endsWith(suffix)).text
const credits = ['three', '@fontsource/barlow', '@fontsource/barlow-condensed']
  .map((p) => read('node_modules/' + p + '/LICENSE', 'utf8'))
  .join('\n')
mkdirSync('dist/download', { recursive: true })
const apkName = read('native/android/AndroidManifest.xml', 'utf8').match(/android:versionName="([0-9.]+)"/)[1]
const html =
  branded(read('launch/index.html', 'utf8'), 'dist/download')
    .replaceAll('__APK_NAME__', apkName)
    .replace('/*STYLE*/', () => file('.css'))
    .replace('/*APP*/', () => file('.js').replace(/<\/script/gi, '<\\/script')) +
  '\n<!--' +
  credits +
  '-->'
write('dist/download/index.html', html)
