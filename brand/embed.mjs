import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'

const asset = (name) => new URL(name, import.meta.url)

// Keep the mark inside signed pages, including offline Android and Windows startup.
export function branded(template, output) {
  const mark = readFileSync(asset('mark.png')).toString('base64')
  const style = `<style>:root{--jumpers-logo:url("data:image/png;base64,${mark}")}</style>`
  if (!output) return template.replace('<!--brand-->', style)
  mkdirSync(output, { recursive: true })
  const favicon = 'jumpers-v7.png'
  const touch = 'touch-v7.png'
  copyFileSync(asset('jumpers.ico'), output + '/favicon.ico')
  for (const file of [favicon, touch]) copyFileSync(asset(file), output + '/' + file)
  const icons = `<link rel="icon" href="./favicon.ico?v=7" sizes="16x16 24x24 32x32 48x48 64x64 256x256">
    <link rel="icon" href="./${favicon}" type="image/png" sizes="48x48">
    <link rel="apple-touch-icon" href="./${touch}" sizes="180x180">`
  return template.replace('<!--brand-->', icons + '\n    ' + style)
}
