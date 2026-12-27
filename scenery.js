import { LIMIT, rimDistance, groves } from './terrain.js'
import * as T from 'three'
import { V, tau, sides, mesh, group, bake, orb, hoop, rod, cyl, box, rock } from './models.js'
const { cos, sin, PI, pow, sqrt } = Math
const pearl = '#faf5de',
  dusk = '#464165',
  gold = '!#ffe469',
  cyan = '!#8ffeff'
const polar = (a, r, y) => V(sin(a) * r, y, -cos(a) * r)

// Indexed patches keep a continuous normal across bends. Foliage and the
// embossed garden walls share a buffer, including their baked occlusion.
function surfaces(parent) {
  const pos = [],
    rgb = [],
    index = []
  function patch(w, h, fn) {
    const base = pos.length / 3
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const [point, color, k = 1] = fn(i / w, j / h)
        const c = new T.Color(color)
        pos.push(point.x, point.y, point.z)
        rgb.push(c.r * k, c.g * k, c.b * k)
        if (i && j) {
          const b = base + j * (w + 1) + i
          index.push(b - w - 2, b - w - 1, b, b - w - 2, b, b - 1)
        }
      }
  }
  function finish() {
    if (!pos.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    geo.userData.baked = true
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    mat.userData.temp = true
    const o = mesh(parent, geo, mat)
    o.castShadow = o.receiveShadow = true
  }
  return { patch, finish }
}

// A curved central spine with a folded blade on either side.
function rosette(s, x, y, z, size, n, rand, violet = false) {
  for (let j = 0; j < n; j++) {
    const a = j * 2.4 + z,
      reach = size * (0.35 + (0.79 * j) / n),
      rise = size * (1.32 - (0.71 * j) / n) * (0.75 + rand() * 0.67)
    const c = new T.Color(violet ? '#ad39ae' : j % 3 ? '#2bab55' : '#6aac24')
    const tip = new T.Color(violet ? '#ffc686' : j % 5 ? '#c5ed34' : '#ff9943')
    s.patch(4, 8, (u, v) => {
      const side = (u - 0.5) * size * 0.37 * pow(sin(v * PI), 0.72)
      const t = reach * pow(v, 1.55)
      const p = V(
        x + t * sin(a) + side * cos(a),
        y + rise * sin(v * 2.22) - Math.abs(side) * 0.59,
        z + t * cos(a) - side * sin(a),
      )
      return [
        p,
        c.clone().lerp(tip, v * v * 0.92),
        (0.56 + 1.29 * v) * (u === 1 ? 0.67 : u === 0.5 ? 1.22 : 1),
      ]
    })
  }
}

function garden(g, s, h, rand) {
  const border = (a, r, y) => polar(a, rimDistance(a, 13) + r - 60, y * 2.3 - 3)
  const count = 8
  for (let j = 0; j < count; j++) {
    const angle = (u) => ((j + u - 0.32) * tau) / count
    const sill = (u) => 5.4 + 11.8 * pow(sin(PI * u), 2) * (1.15 - 0.52 * u)
    // Offset the crown relative to the sill. Two rising branches join at
    // each supporting fin, framing an open window onto the sky.
    s.patch(84, 7, (u, v) => {
      const r = 60 - 0.85 * sin(PI * v) + 0.6 * cos(tau * u)
      return [border(angle(u), r, -5 + v * (5 + sill(u))), pearl, 0.58 + 0.54 * v]
    })
    s.patch(84, 5, (u, v) => {
      const a = angle(u),
        cut = pow(Math.max(0, sin(PI * u)), 0.48)
      const lower = 3.6 + cut * (16 + 2.8 * sin(u * PI * 1.2))
      const upper = 26 + 3.4 * sin(a * 3)
      return [
        border(a, 60 + 3.2 * v - 0.47 * (1 - cut), lower + (upper - lower) * v),
        pearl,
        0.62 + 0.44 * v,
      ]
    })
    s.patch(84, 6, (u, v) => {
      const a = angle(u),
        cut = pow(Math.max(0, sin(PI * u)), 0.48),
        y = 3.6 + cut * (16 + 2.8 * sin(u * PI * 1.2))
      return [
        border(a, 60 - 0.47 * (1 - cut) + v * 4, y - 1.03 * sin(v * PI)),
        pearl,
        0.65 + 0.32 * cos(v * PI),
      ]
    })
    s.patch(84, 5, (u, v) => [
      border(angle(u), 60 + 0.6 * cos(tau * u) + v * 4, sill(u) + 0.65 * sin(v * PI)),
      pearl,
    ])
    // Sunken leaf beds with a narrow cream border and shadowed lower rim.
    function inset(u, v, offset = 0) {
      const k = 0.055 + 0.89 * u,
        a = angle(k),
        mid = (sill(k) + 0.3) * 0.5
      const dy = (sill(k) - 2.92) * pow(sin(u * PI), 0.38) * 0.5
      return border(
        a,
        58.18 + 0.6 * cos(tau * k) + 0.38 * sin(PI * v) + offset,
        mid + (2 * v - 1) * dy,
      )
    }
    s.patch(64, 14, (u, v) => [
      inset(u, v),
      '#68b528',
      0.38 + 0.65 * sin(v * PI) * (0.45 + 0.55 * sin(u * PI)),
    ])
    for (let k = 0; k < 48; k++) {
      const u = 0.06 + rand() * 0.88,
        v = 0.12 + rand() * 0.76,
        p = inset(u, v, -0.12),
        a = angle(u),
        lean = rand() * 2 - 1
      const r = 0.42 + rand() * 0.73
      s.patch(2, 3, (t, w) => {
        const width = ((t - 0.5) * sin(w * PI) + lean * w) * r
        const depth = 0.47 * w * r
        return [
          V(
            p.x + cos(a) * width - sin(a) * depth,
            p.y + w * r * (0.7 + 0.3 * cos(t * PI)),
            p.z + sin(a) * width + cos(a) * depth,
          ),
          k % 3 ? '#9cd336' : '#55ae25',
          0.35 + 0.65 * w,
        ]
      })
    }
    // Tapering overhead ribs cast sweeping shadows across the lawn.
    const a = angle(0)
    s.patch(35, 6, (u, v) => {
      const phi = a + u * 0.51,
        r = rimDistance(phi, 14) * (1 - u) + 21 * u
      const w = (v - 0.5) * (1.45 + 7.4 * pow(1 - u, 3) + u * 1.57)
      const p = polar(phi, r, 52 + 16.38 * sin(u * PI * 0.67) - 0.44 * sin(PI * v))
      p.x += cos(phi) * w
      p.z += sin(phi) * w
      return [p, pearl, 0.78 + 0.27 * sin(PI * v)]
    })
    for (let k = 0; k < 3; k++) {
      let p = polar(a + k * 0.221 + 0.17, rimDistance(a + k * 0.221 + 0.17, 6 + rand() * 3), 0)
      const y = h(p.x, p.z)
      if (k !== 2 || j % 2) basin(g, s, p.x, y, p.z, 1.96 + rand() * 2.43, rand)
    }
  }
  for (const [y, r, c, t] of [
    [66, 21.7, pearl, 0.092],
    [65.59, 19.91, cyan, 0.019],
    [66, 20.33, '#5b9579', 0.016],
  ])
    hoop(g, c, 0, y, 0, r, t, PI / 2)
  for (let i = 0; i < 389; i++) {
    let x = (rand() - 0.5) * (LIMIT + 4) * 2,
      z = (rand() - 0.5) * (LIMIT + 4) * 2
    if (Math.abs(Math.hypot(x + 7, z) - 26) < 2.8 || Math.abs(Math.hypot(x - 22, z + 4) - 20) < 2.5)
      continue
    if (h(x, z) < -4) continue
    const m = Math.max(Math.abs(x), Math.abs(z))
    rosette(s, x, h(x, z) - 0.08, z, (m > LIMIT ? 1.62 : 0.59) * (0.35 + rand()), 7, rand)
  }
}
function basin(g, s, x, y, z, r, rand) {
  cyl(g, '#7abdb6', x, y - 0.02, z, r * 0.74, r * 0.91, 1.26, 28)
  cyl(g, pearl, x, y + 0.41 * r, z, r * 0.98, 0.21 * r, 1.05, 36)
  cyl(g, '!#40d9d3', x, y + 0.54 * r, z, r * 0.97, 0.116 * r, 0.92, 36)
  hoop(g, '!#cbffff', x, y + 0.55 * r, z, r, 0.014, PI / 2)
  hoop(g, pearl, x, y + 0.61 * r, z, r * 0.72, 0.061, PI / 2)
  rosette(s, x, y + 0.56 * r, z, r, 13, rand)
}

// Split a torus into separate ceramic plates, leaving the conduit inside visible.
function transit(g, x, y, z, r, angle, tilt, moon = false) {
  const joint = moon ? '#141f42' : '#775373',
    edge = moon ? cyan : gold
  const o = group(g, x, y, z)
  o.rotation.set(tilt, angle, 0, 'YXZ')
  hoop(o, joint, 0, 0, 0, r, 0.103)
  hoop(o, edge, 0, 0, 0.016 * r, r * 0.885, 0.017)
  hoop(o, moon ? '!#91aeff' : '!#fff6ab', 0, 0, 0.03 * r, r * 0.858, 0.004)
  const n = 24
  const piece = new T.TorusGeometry(r, r * 0.13, 16, 9, tau / n - 0.013)
  for (let j = 0; j < n; j++) {
    const a = (tau * j) / n
    const segment = mesh(
      o,
      piece,
      moon ? (j % 3 ? '#2a4262' : '#354b74') : j % 4 ? '#ece3d9' : '#ba99bc',
    )
    segment.rotation.z = a
    for (let s of sides) {
      const t = a + 0.126
      box(
        o,
        j % 4 ? joint : edge,
        r * cos(t),
        r * sin(t),
        s * 0.13 * r,
        0.12 * r,
        0.031 * r,
        0.02 * r,
        0,
        0,
        t,
      )
      box(
        o,
        edge,
        0.936 * r * cos(t),
        0.936 * r * sin(t),
        s * 0.12 * r,
        0.027 * r,
        0.029 * r,
        0.021 * r,
        0,
        0,
        t,
      )
    }
    if (j % 3 === 0)
      box(o, edge, r * cos(a), r * sin(a), 0.116 * r, 0.118 * r, 0.018 * r, 0.022 * r, 0, 0, a)
  }
  bake(o)
}
function desert(g, s, h, rand) {
  for (let j = 0; j < 15; j++) {
    const a = (j * tau) / 15 - 0.16,
      r = rimDistance(a, 18 + rand() * 20)
    const p = polar(a, r, -2)
    if (j % 3 === 0) transit(g, p.x, j ? 1 : 6, p.z, j ? 10 + rand() * 11 : 15, -a, j ? 0.69 : 0)
    else {
      const radius = 7 + rand() * 9
      orb(g, j % 2 ? '#ba92b6' : '#806694', p.x, -3, p.z, radius, radius * 0.71, radius * 0.83)
      for (let k = -2; k <= 2; k++) {
        const rad = radius * sqrt(1 - 0.099 * k * k)
        const ring = hoop(
          g,
          k ? '#684569' : cyan,
          p.x + 0.31 * k * radius,
          -3,
          p.z,
          rad,
          0.023,
          0,
          PI / 2,
        )
        ring.scale.y *= 0.72
        ring.scale.x *= 0.86
      }
    }
  }
  // Distant rolling sand ridges, beyond the play area.
  for (let k = 0; k < 3; k++)
    s.patch(144, 10, (u, v) => {
      const a = tau * u,
        r = rimDistance(a, 6) + k * 17 + v * 39
      const y = -6 + (9 + 5 * sin(a * 7 + k * 2) + k * 5 + 3 * cos(4 * a)) * sin(v * PI)
      return [polar(a, r, y), '#ffc569', 0.73 + 0.31 * sin(a * 5 - v)]
    })
  for (let i = 0; i < 54; i++) {
    const a = i * 2.4,
      p = polar(a, rimDistance(a, 3 + rand() * 6), 0),
      y = h(p.x, p.z)
    for (let j = 0; j < 5; j++) {
      const x = p.x + rand() * 3 - 1.5,
        z = p.z + rand() * 3 - 1.5
      rock(
        g,
        j ? '#d45620' : '#ffe178',
        x,
        y - 0.2,
        z,
        0.28,
        0.37 + rand() * 0.78,
        0.32,
        0.35,
        0,
        j * 0.13,
      )
    }
  }
}

function furnace(g, glow) {
  const distance = LIMIT * Math.SQRT2 + 14,
    count = Math.ceil((tau * distance) / 30)
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count
    const wall = group(g, ...polar(a, distance, 0).toArray())
    wall.rotation.y = -a
    box(wall, '#240e26', 0, 14, -2, 31, 40, 4)
    box(wall, '#571333', 0, 5, 0.1, 28, 13, 0.69)
    for (const y of [0.8, 10, 25]) {
      box(wall, '#170d21', 0, y, 1, 31, 1.46, 3.4)
      box(wall, '!#ff4522', 0, y, 2.72, 31, 0.118, 0.12)
    }
    for (const sign of sides) {
      const amber = '!#ffb128'
      box(wall, '#321029', 13.27 * sign, 11, 2, 2.94, 29, 5.7, 0, 0, -0.07 * sign)
      box(wall, amber, 13.1 * sign, 11.8, 4.85, 0.117, 22, 0.192, 0, 0, -0.07 * sign)
      const points = [
        [0, 4],
        [4, 4],
        [7, 7],
        [10, 7],
        [14, 3],
        [16, 3],
      ]
      for (let j = 1; j < points.length; j++) {
        const at = (k) => V(sign * points[k][0], points[k][1], 0.51)
        rod(wall, j % 3 ? amber : '!#ff6a22', at(j - 1), at(j), 0.109)
      }
      for (let j = 0; j < 4; j++)
        box(wall, '!#ff9a18', sign * (7.4 + j * 1.2), 12.3, 1, 0.46, 1.7, 0.31, 0, 0, -0.63 * sign)
    }
    box(wall, '#2f1126', 0, 16, 1.4, 8, 8, 1.38, 0, 0, PI / 4)
    box(wall, '!#ff7321', 0, 16, 2.11, 5, 5, 0.13, 0, 0, PI / 4)
    box(wall, '#771637', 0, 16, 2.19, 4.6, 4.6, 0.13, 0, 0, PI / 4)
    glow(wall, '#ff370a', 0, 4, 1, 29, 7, 0.64)
    glow(wall, '#ff540d', 0, 16, 2.33, 16, 14, 0.52)
    bake(wall)
  }
  for (let i = 0; i < 3; i++)
    hoop(g, i === 1 ? '!#ff8837' : '#381424', 0, 54 + i * 1.32, 0, 64 - i * 3, 0.016, PI / 2)
}
function moon(g, h, rand, glow) {
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7 + 0.29,
      p = polar(a, rimDistance(a, 31), 0)
    transit(g, p.x, 2, p.z, 22 + (i % 3) * 7, -a, -0.28, true)
    for (let k = 0; k < 2; k++)
      hoop(
        g,
        k ? '!#82dfff' : '#283964',
        p.x,
        1,
        p.z,
        27 + (i % 3) * 7 + 2 * k,
        k ? 0.005 : 0.051,
        -0.28,
        -a,
      )
  }
  for (let i = 0; i < 92; i++) {
    const a = i * 2.4,
      r = rimDistance(a, 7 + rand() * 43),
      w = 1 + rand() * 6
    const p = polar(a, r, rand() * 48 - 11),
      y = p.y
    const floating = i % 3 === 1,
      length = floating ? -22 : 58
    box(g, i % 2 ? '#0c1732' : '#1c2c5c', p.x, y - length / 2, p.z, w, Math.abs(length), w)
    box(g, i % 2 ? '!#abafff' : cyan, p.x, y, p.z, w + 0.03, 0.057, w + 0.03)
    if (i % 9 === 1) {
      box(g, '!#ffac48', p.x, y - 1.5, p.z, w * 0.85, 2.94, w * 0.85)
      glow(g, '#ff4310', p.x, y - 2, p.z, 13, 13, 0.8)
    }
  }
  for (let j = 0; j < 94; j++) {
    const x = (rand() - 0.5) * (LIMIT + 4) * 2,
      z = (rand() - 0.5) * (LIMIT + 4) * 2
    for (let k = 0; k < 12; k++) {
      const dx = x + rand() * 3,
        dz = z + rand() * 2
      const len = 0.09 + rand() * 0.54
      box(g, k % 3 ? '#359bb3' : '!#31f5ef', dx, h(dx, dz) + len * 0.41, dz, 0.163, len, 0.163)
    }
  }
}
export function landmarks(scene, i, h, glow) {
  const g = group(scene),
    s = surfaces(g)
  // Repeatable scenery, independent of the run's randomized enemies and loot.
  let seed = 7589 + i
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (i === 0) garden(g, s, h, rand)
  if (i === 1) desert(g, s, h, rand)
  if (i === 3) furnace(g, glow)
  const flower = i === 4 ? fields(g, s, h, rand, glow) : null
  if (i === 5) moon(g, h, rand, glow)
  for (const site of groves(i)) {
    const { x, z, size } = site
    if (i === 4) flower(x, z, 13 * size, true)
    else feature(g, x, h(x, z), z, i, size, rand)
  }
  if (i !== 2)
    for (const x of [-26, -18, 18, 26])
      for (const z of [-17, 17]) {
        const y = h(x, z)
        if (i === 0 || i === 1)
          for (let j = 0; j < 12; j++) {
            const a = (j * PI) / 6
            box(
              g,
              j % 3 ? pearl : gold,
              x + sin(a) * 1.186,
              y + 0.801,
              z + cos(a) * 1.186,
              0.145,
              0.744,
              0.128,
              0,
              a,
            )
          }
        if (i === 4) flower(x, z, Math.abs(x) === 18 ? 8 : 12, true)
        else if (!i) basin(g, s, x, y, z, 1.38, rand)
        else if (i === 1) {
          const k = x < 0 ? 1 : -1
          cyl(g, dusk, x, y + 0.39, z, 1.28, 2.84, 0.85, 16)
          cyl(g, pearl, x, y + 1.43, z, 1.21, 0.72, 0.96, 16)
          hoop(g, gold, x, y + 1.87, z, 1, 0.054, PI / 2)
          orb(g, '#997ea6', x, y + 1.69, z, 1, 1.1, 1)
          if (Math.abs(x) === 26) transit(g, x + 4 * k, y + 3, z, 4.13, 0, 0)
        } else {
          const tint = i === 3 ? '!#ff9e29' : cyan
          const height = i === 3 ? 7 : 4 + (Math.abs(x) === 18 ? 1 : 6)
          box(
            g,
            i === 3 ? '#481b34' : '#19274d',
            x,
            y + height * 0.5 - 0.4,
            z,
            2.12,
            height + 1.2,
            2.12,
          )
          for (let j = 0; j < 4; j++) {
            const a = PI * 0.5 * j
            box(
              g,
              tint,
              x + 1.061 * cos(a),
              y + height * 0.62,
              z + 1.061 * sin(a),
              0.043,
              height * 0.67,
              0.068,
              0,
              -a,
            )
          }
          for (let j = 0; j < 4; j++)
            box(
              g,
              j === 3 ? tint : '#53618f',
              x,
              y + height * (0.14 + 0.055 * j),
              z,
              2.239,
              0.084,
              2.239,
            )
          box(g, tint, x, y + height + 0.4, z, 2.02, 0.41, 2.02)
          box(g, '#161331', x, y + height + 1.03, z, 2.1, 0.91, 2.1)
          glow(g, i === 3 ? '#ff5714' : '#29c0ff', x, y + height + 0.32, z, 7, 4)
        }
      }
  s.finish()
  bake(g)
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true
  })
}

// Oversized lantern flowers frame the distant islands. Bell and petal
// profiles share a stem so there is no floating geometry at the base.
function fields(g, s, h, rand, glow) {
  const flower = (x, z, m, lit) => {
    const y = h(x, z),
      r = m * 0.41
    const top = y + m
    cyl(g, '#4c2454', x, y + 0.4 * m, z, m * 0.093, 1.27 * m, 0.32, 9)
    s.patch(72, 12, (u, v) => {
      const a = tau * u,
        flute = cos(a * 9)
      const d = r * (0.16 + v * (0.88 + 0.089 * flute))
      return [
        V(x + sin(a) * d, top + r * (0.71 - 0.86 * v * v + 0.056 * v * flute), z + cos(a) * d),
        v > 0.8 ? '#ff9368' : v > 0.61 ? '#ea4d82' : '#923497',
        0.83 + 0.2 * flute,
      ]
    })
    orb(g, '#ec536e', x, top - 0.03 * r, z, r * 0.87, r * 0.29, r * 0.87)
    hoop(g, '!#ffba5e', x, top - 0.124 * r, z, r * 0.848, 0.029, PI / 2)
    if (lit) {
      glow(g, '#fc4b86', x, top - 0.26 * r, z, 3.2 * r, 1.7 * r, 0.66)
      for (let k = 0; k < 9; k++) {
        const a = (k * tau) / 9,
          u = x + sin(a) * 0.73 * r,
          v = z + cos(a) * 0.73 * r,
          d = r * (0.42 + 0.71 * rand())
        const lip = V(x + sin(a) * r * 1.126, top - 0.094 * r, z + cos(a) * r * 1.126)
        rod(
          g,
          '#ffb582',
          V(x + sin(a) * r * 0.875, top + 0.273 * r, z + cos(a) * r * 0.875),
          lip,
          0.033 * r,
          0.62,
          5,
        )
        rock(g, '#ff9391', ...lip.toArray(), 0.086 * r, 0.131 * r, 0.081 * r, 0, a, 0.34)
        rock(g, '#fc975e', u, top - d + 0.112 * r, v, 0.071 * r, 0.082 * r, 0.072 * r)
        cyl(g, '#b95086', u, top - 0.5 * d, v, 0.022 * r, d, 0.46, 5)
        rock(g, k % 2 ? '!#fc79c0' : '!#ffe47b', u, top - d, v, 0.048 * r, 0.12 * r, 0.048 * r)
      }
    }
  }
  for (let j = 0; j < 26; j++) {
    const p = polar(2.4 * j, rimDistance(2.4 * j, 5 + rand() * 9), 0)
    flower(p.x, p.z, 7 + rand() * 16, j % 3 === 0)
  }
  for (let j = 0; j < 243; j++) {
    const x = (rand() - 0.5) * (LIMIT + 4) * 2,
      z = (rand() - 0.5) * (LIMIT + 4) * 2
    rosette(
      s,
      x,
      h(x, z) - 0.06,
      z,
      0.32 + rand() * (Math.abs(x) > LIMIT ? 1.8 : 0.54),
      6,
      rand,
      true,
    )
    if (j % 3 === 0) flower(x, z, 0.44 + rand() * 0.64, false)
  }
  return flower
}

// Distinct silhouettes provide bearings from the ground as well as in flight.
// Their trunks, bases and rims share the collision sites from terrain.js.
function feature(g, x, y, z, i, size, rand) {
  const m = size
  if (i === 0) {
    // Split-trunk trees with tiered foliage and trailing vines.
    cyl(g, '#333047', x, y + 4 * m, z, 0.98 * m, 12 * m, 0.54, 7)
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4 + x,
        d = (j ? 3 + rand() * 2 : 0) * m
      const u = x + sin(a) * d,
        v = z + cos(a) * d,
        top = y + (j ? 8 + rand() * 4 : 14) * m
      rod(g, '#423951', V(x, y + 4 * m, z), V(u, top, v), 0.53 * m, 0.38, 6)
      rock(g, '#126161', u, top, v, 4.65 * m, 2.6 * m, 4.1 * m, 0, a, 0.14)
      rock(
        g,
        j % 2 ? '#44a762' : '#77c64e',
        u,
        top + 1.16 * m,
        v,
        4.44 * m,
        2.16 * m,
        4.23 * m,
        0,
        a,
        0.16,
      )
      for (let t of sides) {
        const angle = a + t * 0.8
        rock(
          g,
          j % 2 ? '#93ce53' : '#70bc58',
          u + sin(angle) * 3.48 * m,
          top + 1.039 * m,
          v + cos(angle) * 3.48 * m,
          1.77 * m,
          0.963 * m,
          1.219 * m,
          -0.41,
          angle,
          0.24,
        )
      }
      rock(g, '#cddd54', u, top + 2.36 * m, v, 3.1 * m, 1.23 * m, 2.88 * m, 0, a, 0.12)
      for (let k = 0; k < 3; k++) {
        const px = u + sin(k + a) * 2.82 * m,
          pz = v + cos(k + a) * 2.82 * m,
          l = (1 + rand() * 4) * m
        rock(
          g,
          '#65bc68',
          px + 0.149 * m,
          top - 0.73 * l,
          pz,
          0.192 * m,
          0.459 * m,
          0.168 * m,
          0.22,
          a,
          0.56,
        )
        cyl(g, '#1a6255', px, top - l / 2, pz, 0.076 * m, l, 0.72, 4)
        rock(g, '!#ffce4d', px, top - l, pz, 0.1 * m, 0.33 * m, 0.11 * m)
      }
    }
  } else if (i === 1) {
    // Sandstone spires with undercut caps and eroded mineral bands.
    const lean = rand() - 0.5,
      cap = 2.6 + rand() * 1.94
    for (let j = 0; j < 9; j++) {
      const w = (j === 7 ? cap : j === 8 ? cap * 0.84 : 2.2 + 0.36 * cos(j * 1.28 + x)) * m
      const c = [
        '#622e41',
        '#863246',
        '#c45232',
        '#f28c50',
        '#983635',
        '#d96738',
        '#7d2940',
        '#b94831',
        '#ffd080',
      ][j]
      cyl(
        g,
        c,
        x + j * lean * m * 0.28,
        y + (j * 2 - 0.72) * m,
        z,
        w,
        2.33 * m,
        0.84 + rand() * 0.25,
        7,
        0,
        x + j * 0.132,
        0.085 * lean,
      )
      cyl(
        g,
        j % 2 ? '#ffb673' : '#903543',
        x + j * lean * m * 0.28,
        y + (j * 2 - 0.182) * m,
        z,
        w * 1.073,
        0.116 * m,
        1,
        7,
        0,
        x + j * 0.132,
        0.085 * lean,
      )
      if (j >= 3) {
        const a = j * 2.4 + x
        rock(
          g,
          c,
          x + sin(a) * w * 0.66,
          y + (j * 2 - 0.39) * m,
          z + cos(a) * w * 0.62,
          w * 0.76,
          m * 1.46,
          w * 0.59,
          lean,
          a,
          0.18,
        )
      }
    }
  } else if (i === 2) {
    // Translucent-looking ice blades with brilliant edges and dark cores.
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4 + z,
        d = j ? 1.2 * m : 0,
        height = (j ? 4 + rand() * 7 : 16) * m
      const base = V(x + d * sin(a), y - 1.6, z + d * cos(a))
      const tip = base.clone().add(V(2.1 * d * sin(a), height, 2.1 * d * cos(a)))
      const shoulder = base.clone().lerp(tip, 0.77)
      rod(g, j % 2 ? '#367cb1' : '#63c6e8', base, shoulder, 1.19 * m, 0.71, 5)
      const facet = shoulder.clone().add(V(0.68 * m * sin(a), 0, 0.68 * m * cos(a)))
      rod(
        g,
        '#b4edff',
        base
          .clone()
          .lerp(tip, 0.29)
          .add(V(m * sin(a), 0, m * cos(a))),
        facet,
        0.102 * m,
        0.73,
        4,
      )
      rod(g, '!#ecffff', facet, tip, 0.074 * m, 0.023, 4)
      rod(g, '#c7efff', shoulder, tip, 0.85 * m, 0.01, 5)
      rod(g, '!#90ffff', base.clone().add(V(0, 0, 0.92 * m)), tip, 0.066 * m, 0.31, 4)
    }
  } else if (i === 3) {
    // Radiator fins around a vertical stack, glowing exhaust at the crown.
    const h = 17 * m
    cyl(g, '#29142f', x, y + h / 2 - 1, z, 2.35 * m, h + 2, 1, 8)
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4
      for (let k = 0; k < 4; k++)
        box(
          g,
          k === 3 ? '#ed9b55' : '#401e3a',
          x + sin(a) * 2.491 * m,
          y + h * (0.301 + 0.174 * k),
          z + cos(a) * 2.491 * m,
          1.134 * m,
          0.254 * m,
          0.337 * m,
          0,
          a,
        )
      box(
        g,
        '#7e3553',
        x + sin(a) * 2.2 * m,
        y + h * 0.45,
        z + cos(a) * 2.2 * m,
        1.01 * m,
        h * 1.06,
        0.48 * m,
        0,
        a,
      )
      box(
        g,
        '!#ff8b13',
        x + sin(a) * 2.46 * m,
        y + h * 0.6,
        z + cos(a) * 2.46 * m,
        0.16 * m,
        h * 0.58,
        0.09 * m,
        0,
        a,
      )
    }
    for (let j = 0; j < 5; j++) {
      cyl(
        g,
        j % 2 ? '!#ff7022' : '#42172b',
        x,
        y + h + j * 0.68 * m,
        z,
        (j % 2 ? 2.61 : 3.2) * m,
        0.73 * m,
        1,
        12,
      )
    }
    cyl(g, '!#ffdf77', x, y + h + 3.12 * m, z, 2.54 * m, 0.12 * m, 1, 12)
  } else {
    // Fractured lunar columns with suspended slabs above each fault.
    const a = x * 0.4
    for (let j = 0; j < 4; j++) {
      const u = x + j * 0.5 * m * sin(a),
        v = z + j * 0.5 * m * cos(a)
      for (let k = 0; k < 4; k++) {
        const t = a + j * 0.11 + (k * PI) / 2
        box(
          g,
          j === 3 ? '#b68155' : '#4773a7',
          u + sin(t) * 1.431 * m,
          y + (1 + j * 5) * m,
          v + cos(t) * 1.431 * m,
          0.376 * m,
          3.296 * m,
          0.063 * m,
          0,
          t,
          j * 0.042,
        )
        box(
          g,
          cyan,
          u + sin(t) * 1.472 * m,
          y + (1 + j * 5) * m,
          v + cos(t) * 1.472 * m,
          0.061 * m,
          1.761 * m,
          0.062 * m,
          0,
          t,
          j * 0.042,
        )
      }
      box(
        g,
        '#151c43',
        u,
        y + (1 + j * 5) * m,
        v,
        2.84 * m,
        4.15 * m,
        2.84 * m,
        0,
        a + j * 0.11,
        j * 0.042,
      )
      box(
        g,
        j === 3 ? '!#edb456' : '!#6bdcfa',
        u,
        y + (3.06 + j * 5) * m,
        v,
        2.86 * m,
        0.14 * m,
        2.86 * m,
        0,
        a + j * 0.11,
        j * 0.042,
      )
    }
    for (let j = 0; j < 8; j++) {
      const b = a + j * 2.4
      rock(
        g,
        j % 3 ? '#334168' : '#626f96',
        x + sin(b) * 5 * m,
        y + (10 + j) * m,
        z + cos(b) * 5 * m,
        1.1 * m,
        0.6 * m,
        1.32 * m,
        b,
        a,
      )
    }
  }
}
