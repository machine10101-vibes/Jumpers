import { branded } from './brand/embed.mjs'
import { build, context } from 'esbuild'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
const req = createRequire(import.meta.url)
const read = (p) => readFileSync(p, 'utf8')
const dir = dirname(req.resolve('@fontsource/barlow/600.css'))
const files = (
  await build({
    entryPoints: ['main.js'],
    outdir: 'dist',
    write: false,
    bundle: true,
    minify: true,
    loader: { '.woff2': 'dataurl', '.pem': 'text' },
    legalComments: 'inline',
  })
).outputFiles
const asset = (ext) => files.find((f) => f.path.endsWith(ext)).text
const credits = [join(dir, 'LICENSE'), join(dirname(req.resolve('three')), '../LICENSE')]
  .map(read)
  .join('\n')
const html = branded(read('index.html'), 'dist')
  .replace('<!--style-->', () => '<style>' + asset('.css') + '</style>')
  .replace('<!--script-->', () => '<script>' + asset('.js') + '</script>\n<!--\n' + credits + '\n-->')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
if (process.argv.includes('--serve')) {
  const ctx = await context({ stdin: { contents: '' }, write: false })
  await ctx.serve({ servedir: 'dist', port: 8080, host: '127.0.0.1' })
  console.log('Open http://127.0.0.1:8080')
}
