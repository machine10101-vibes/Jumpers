// Rasterize the Jumpers chevrons into a Win32 icon resource.
import { writeFileSync } from 'node:fs'
const n = 64,
  b = Buffer.alloc(62 + n * n * 4 + (n * n) / 8)
b.writeUInt16LE(1, 2)
b.writeUInt16LE(1, 4)
b[6] = b[7] = n
b[10] = 1
b[12] = 32
b.writeUInt32LE(b.length - 22, 14)
b.writeUInt32LE(22, 18)
b.writeUInt32LE(40, 22)
b.writeUInt32LE(n, 26)
b.writeUInt32LE(n * 2, 30)
b[34] = 1
b[36] = 32
b.writeUInt32LE(n * n * 4, 42)
for (let x = 0; x < n; x++)
  for (let y = 0; y < n; y++) {
    const d = Math.abs(x - 31.5)
    const mark =
      (d < 24 && y >= 10 + d * 0.96 && y < 23 + d * 0.42) ||
      (d < 18 && y >= 27 + d * 0.91 && y < 36 + d * 0.41) ||
      (d < 7 && y > 41 + d && y <= 51)
    b.writeUInt32LE(mark ? 0xffff753c : 0xff101523, 62 + 4 * ((63 - y) * n + x))
  }
writeFileSync('dist/win/brand.ico', b)
