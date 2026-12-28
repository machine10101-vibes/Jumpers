import { height, HALF, STEPS, LIMIT, rimDistance, elevations, network } from './terrain.js'
export { height }
import { landmarks } from './scenery.js'
import { horizon, floorMaterial, skyMaterial } from './vista.js'
import * as T from 'three'
import {
  V,
  tau,
  put,
  group,
  mesh,
  cyl,
  box,
  plate,
  orb,
  hoop,
  rod,
  rock,
  bake,
  sides,
} from './models.js'
const rand = Math.random,
  pick = (a) => a[Math.floor(rand() * a.length)],
  PI = Math.PI
const metal = '#252238',
  dark = '#10101c',
  orange = '!#ff5339',
  ice = '!#94ffff'
function glowMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  let g = c.getContext('2d'),
    p = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [d, a] of [
    [0, 1],
    [0.13, 0.66],
    [0.39, 0.23],
    [1, 0],
  ])
    p.addColorStop(d, 'rgba(255,255,255,' + a + ')')
  g.fillStyle = p
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
const map = glowMap()
export function glow(p, col, x, y, z, w, h = w, opacity = 0.7) {
  const m = new T.SpriteMaterial({
    map,
    color: col,
    depthWrite: false,
    transparent: true,
    opacity,
    blending: T.AdditiveBlending,
  })
  m.userData.temp = true
  let o = put(p, new T.Sprite(m), x, y, z)
  o.scale.set(w, h, 1)
  return o
}
const shade = new T.MeshBasicMaterial({
  map,
  color: '#03051d',
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
})
const plane = new T.PlaneGeometry()
export function shadow(p, w) {
  return mesh(p, plane, shade, 0, 0.036, 0, w, w, 1, -PI / 2)
}
export function light(p, sky, ground, sun, intensity = 2) {
  p.add(new T.HemisphereLight(sky, ground, 1.78))
  const key = put(p, new T.DirectionalLight(sun, intensity), 6, 10, 4)
  put(p, new T.DirectionalLight('#9ceeff', 1.9), -4, 3, -5)
  return key
}
export function hangar(p) {
  p.background = new T.Color('#0b060e')
  p.fog = new T.FogExp2('#220a18', 0.078)
  light(p, '#d8b6ce', '#7b3551', '#ffdeba', 1.91)
  put(p, new T.PointLight('#ff2024', 34, 9), 1, 2, -2)
  const g = group(p)
  box(g, dark, 0, -0.28, 0, 25, 0.21, 24)
  for (let i = -9; i <= 9; i++) {
    for (let j = -6; j <= 4; j++) {
      box(g, '#35212d', i * 1.21, -0.17, j * 1.23, 1.184, 0.045, 1.21)
      for (let k = 0; k < 6; k++)
        box(g, dark, i * 1.21, -0.144, j * 1.23 - 0.48 + k * 0.191, 0.79, 0.003, 0.077)
    }
    box(g, metal, 1.34 * i, 3, -7, 1.31, 9, 0.6)
  }
  for (let s of sides) {
    for (let i = 0; i < 6; i++) {
      let x = s * (2.05 + i * 1.66)
      box(g, metal, x, 3, -4.9, 0.99, 8, 1.46)
      box(g, dark, x, 2.3, -4, 0.77, 7, 0.26)
      box(g, orange, x - s * 0.39, 3.17, -3.82, 0.038, 5, 0.09)
      glow(g, '#ff1125', x - s * 0.39, 2.4, -3.73, 0.7, 7)
      box(g, metal, x, 0.55, -3.71, 1.21, 1.6, 0.99)
      for (let j = 0; j < 4; j++) box(g, dark, x, 0.31 + j * 0.119, -3.2, 0.83, 0.064, 0.03)
      box(g, '!#ff9476', x, 1.08, -3.19, 0.47, 0.052, 0.04)
      glow(g, '#ff0a16', x, 1.06, -3.1, 1.5, 0.4)
      box(g, '!#ce1b26', s * (1.71 + i * 0.58), -0.129, 0, 0.032, 0.01, 12)
    }
    rod(g, metal, V(0, 6, -3.82), V(2.9 * s, 3, -3.82), 0.32)
    rod(g, orange, V(0, 5.64, -3.55), V(2.81 * s, 2.78, -3.55), 0.035)
    glow(g, '#ff1020', s * 1.35, 1.35, -2.8, 5, 5, 0.34)
  }
  cyl(g, '#2e1b28', 0, -0.09, 0, 1.59, 0.18, 1, 64)
  for (let r of [1.39, 1.55])
    hoop(g, r === 1.39 ? '!#a93c43' : '#502739', 0, 0.008, 0, r, 0.006, PI / 2)
  for (let j = 0; j < 80; j++) {
    let a = (tau * j) / 80
    box(
      g,
      j % 5 ? '#873945' : '!#ff5738',
      1.26 * Math.sin(a),
      0.011,
      1.26 * Math.cos(a),
      j % 5 ? 0.014 : 0.045,
      0.01,
      0.129,
      0,
      a,
    )
  }
  for (let k = 0; k < 24; k++) {
    const a = (tau * k) / 24
    box(
      g,
      k % 6 ? '#744054' : '!#ffb163',
      1.476 * Math.sin(a),
      0.009,
      1.476 * Math.cos(a),
      0.28,
      0.012,
      0.029,
      0,
      a,
    )
    cyl(g, metal, 1.09 * Math.sin(a), 0.004, 1.09 * Math.cos(a), 0.039, 0.014, 1, 6)
  }
  for (const sign of sides)
    for (let j = 0; j < 7; j++) {
      const x = sign * (0.43 + 0.29 * j),
        y = 5.28 - 0.284 * j
      box(g, '#e38568', x, y, -3.471, 0.123, 0.38, 0.054, 0, 0, -sign * 0.77)
      box(g, '!#fc6651', sign * 1.77, -0.137, j * 0.88 - 2.9, 0.064, 0.021, 0.672)
    }
  for (let j = 0; j < 210; j++)
    rock(g, '!#ff7842', (rand() - 0.5) * 14, rand() * 6, rand() * -4, 0.006, 0.01, 0.007)
  bake(g)
  shadow(p, 2.38)
}
export const regions = [
  ['Driftwood Basin', '#25b4f6', '#e3ffff', '#a3d6ce', '#78c513', '#bcfb15', '#124469', '#142f47'],
  ['Ember Shelf', '#ffbe63', '#fff3d9', '#ffd195', '#ea6110', '#ffb026', '#673952', '#492c52'],
  ['Glass Tundra', '#132555', '#6382ae', '#254168', '#829ccc', '#daf8ff', '#364878', '#38577e'],
  ['Ion Depths', '#11041b', '#cc1933', '#8e1527', '#4d0f30', '#81273c', '#181028', '#281427'],
  ['Vesper Fields', '#7c4ab4', '#ffb8be', '#77468c', '#823c79', '#ff93ae', '#38254f', '#4a306c'],
  ['The Hollow Moon', '#030519', '#122756', '#092147', '#2e4d70', '#536f94', '#181c41', '#2b2a64'],
]
export function landscape(scene, i) {
  let [, sky, haze, fog, soil, leaf, stone, trunk] = regions[i],
    h = (x, z) => height(x, z, i)
  scene.fog = new T.FogExp2(fog, [0.0046, 0.0051, 0.0057, 0.0047, 0.0054, 0.0041][i])
  const night = i === 3 || i === 5
  const key = light(
    scene,
    night ? '#959eff' : '#b7d4ff',
    i === 1 ? '#ff9664' : '#68517c',
    ['#fff7c2', '#ffe492', '#d1edff', '#ff7569', '#ffd7bc', '#b7ecff'][i],
    night ? 2.26 : 3.66,
  )
  scene.children.find((o) => o.isHemisphereLight).intensity = night ? 1.16 : 1.01
  const fill = scene.children.find((o) => o.isDirectionalLight && o !== key)
  fill.position.set(3, 2, 5)
  fill.intensity = night ? 0.86 : 0.51
  key.castShadow = true
  key.position.set(-168, 206, -84)
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -219,
    right: 219,
    top: 219,
    bottom: -219,
    near: 1,
    far: 532,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias = -0.00027
  key.shadow.normalBias = 0.085
  key.shadow.radius = 1.15
  const tick = (scene.userData.tick = { value: 0 })
  const bg = skyMaterial(i, sky, haze, tick)
  bg.userData.temp = true
  let dome = mesh(scene, new T.SphereGeometry(392, 36, 22), bg, 0, 0, 0)
  dome.geometry.userData.baked = true
  dome.renderOrder = 5
  let geo = new T.PlaneGeometry(HALF * 2, HALF * 2, STEPS, STEPS).rotateX(-PI / 2),
    pos = geo.attributes.position,
    colors = []
  const field = elevations(i),
    base = new T.Color(soil),
    accent = new T.Color(leaf),
    c = new T.Color()
  for (let j = 0; j < pos.count; j++) {
    let x = pos.getX(j),
      z = pos.getZ(j)
    c.copy(base).lerp(accent, 0.065 + 0.063 * Math.sin(x * 0.42 + Math.sin(z * 0.45)))
    pos.setY(j, field[j])
    colors.push(...c.toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('trail', new T.BufferAttribute(network(i).field, 1))
  geo.computeVertexNormals()
  geo.userData.baked = true
  let floorMat = floorMaterial(i, tick)
  floorMat.userData.temp = true
  mesh(scene, geo, floorMat).receiveShadow = true
  let g = group(scene)
  if (i === 2 || i === 4) horizon(scene, i, h, soil, leaf, stone, trunk)
  if (i === 2) {
    // Floating segmented transit rings frame the route without blocking traversal.
    const rim = stone
    const neon = '!#62f8ff'
    for (let [x, z, r, angle] of [
      [-8, -38, 13, -0.25],
      [29, -28, 9, -0.71],
      [-42, 8, 10, 1.31],
      [24, 43, 16, 0.39],
    ]) {
      const scale = (LIMIT + 23) / Math.max(Math.abs(x), Math.abs(z))
      x *= scale
      z *= scale
      r *= 1.8
      let y = h(x, z) + r * 0.71
      hoop(g, rim, x, y, z, r, 0.096, 0, angle)
      hoop(g, stone, x, y, z, r * 0.89, 0.031, 0, angle)
      hoop(g, neon, x, y, z, r * 0.874, 0.012, 0, angle)
      for (let k = 0; k < 12; k++) {
        let a = (tau * k) / 12,
          dir = V(Math.cos(a) * Math.cos(angle), Math.sin(a), -Math.cos(a) * Math.sin(angle))
        const point = V(x, y, z).addScaledVector(dir, r)
        rod(
          g,
          stone,
          point.clone().addScaledVector(dir, -0.134 * r),
          point.clone().addScaledVector(dir, 0.125 * r),
          0.143,
          1,
          6,
        )
        if (k % 3 === 0)
          orb(
            g,
            neon,
            ...point
              .clone()
              .addScaledVector(dir, -r * 0.146)
              .toArray(),
            0.295,
            0.295,
            0.295,
          )
      }
    }
    // Break up the skyline and move tree clusters into the midground.
    for (let j = 0; j < 26; j++) {
      const a = (tau * j) / 26,
        r = rimDistance(a, 5 + rand() * 6),
        x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        y = h(x, z),
        m = 4 + rand() * 8
      for (let k = -1; k <= 1; k++) {
        const v = V(x + k, y - 0.7, z),
          tip = V(x + k * 2.5, y + m / (1 + Math.abs(k)), z + 1)
        rod(g, k ? stone : trunk, v, tip, 0.82, 0.47, 5)
        rod(g, k ? soil : leaf, tip, tip.clone().add(V(k * 0.48, 1.59, 0)), 0.45, 0.01, 5)
      }
      for (let k = 0; k < 4; k++)
        rock(
          g,
          k % 2 ? stone : soil,
          x + rand() * 2 - 1,
          y,
          z + rand() * 2 - 1,
          rand() + 0.3,
          rand() * 1.58,
          rand() + 0.5,
        )
    }
    for (let a = -1; a <= 1; a += 2)
      for (let b = -1; b <= 1; b += 2) {
        const x = 22 * a,
          z = 17 * b
        for (let j = -1; j < 2; j += 2) {
          box(g, stone, x + 4 * j, h(x, z) + 2.5, z, 1.15, 14, 2)
          box(g, ice, x + 4 * j, h(x, z) + 5, z + 1.02, 0.11, 3, 0.07)
        }
        box(g, stone, x, h(x, z) + 9.3, z, 10.8, 1.46, 2.6)
        box(g, leaf, x, h(x, z) + 10.08, z, 11, 0.27, 2.73)
        for (let j = -6; j <= 6; j++) {
          let length = 1 + rand() * 3
          cyl(g, leaf, x + j * 0.58, h(x, z) + 9 - length * 0.5, z, 0.02, length, 17, 5)
        }
        for (let k of sides) {
          rod(g, stone, V(x + 4 * k, h(x, z) + 6, z), V(x + 1.1 * k, h(x, z) + 9, z), 0.53, 0.71, 6)
          rod(
            g,
            ice,
            V(x + 4 * k, h(x, z) + 6, z + 0.58),
            V(x + 1.1 * k, h(x, z) + 9, z + 0.58),
            0.049,
            1,
            6,
          )
        }
      }
  }
  landmarks(scene, i, h, glow)
  // Ground cover and windblown motes in one vertex buffer.
  let data = [],
    rgb = []
  for (let n = 0; n < [23500, 0, 14500, 0, 22500, 0][i]; n++) {
    let x = (rand() - 0.5) * (LIMIT + 2) * 2,
      z = (rand() - 0.5) * (LIMIT + 2) * 2,
      y = h(x, z) - 0.04
    if (!i && y < -4) continue
    if (
      !i &&
      (Math.abs(Math.hypot(x + 7, z) - 26) < 2.5 || Math.abs(Math.hypot(x - 22, z + 4) - 20) < 2.2)
    )
      continue
    if (i && n % 35 === 0) {
      rock(g, pick([leaf, stone, soil]), x, y, z, 0.1 + rand() * 0.34, rand() * 0.37, 0.22)
      continue
    }
    if (Math.sin(x * 0.57) + Math.cos(z * 0.65) < 0.2) continue
    let c = new T.Color(n % 12 === 0 ? '#efba65' : n % 3 ? leaf : soil).multiplyScalar(
      0.6 + rand() * 0.44,
    )
    for (let j = 0; j < 8; j++) {
      let dx = x + rand() * 0.39,
        dz = z + rand() * 0.39
      data.push(
        dx - 0.035,
        y,
        dz,
        dx + 0.035,
        y,
        dz,
        dx + rand() * 0.27 - 0.04,
        y + (i ? 0.16 : 0.08) + rand() * (i ? 0.42 : 0.177),
        dz + 0.11,
      )
      rgb.push(
        c.r * 0.39,
        c.g * 0.39,
        c.b * 0.39,
        c.r * 0.39,
        c.g * 0.39,
        c.b * 0.39,
        ...c.toArray(),
      )
    }
  }
  bake(g)
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  if (data.length) {
    let blades = new T.BufferGeometry()
    blades.userData.baked = true
    blades.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    blades.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    const normals = new Float32Array(data.length)
    for (let i = 1; i < data.length; i += 3) normals[i] = 1
    blades.setAttribute('normal', new T.BufferAttribute(normals, 3))
    let gm = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
    gm.userData.temp = true
    gm.onBeforeCompile = (shader) => {
      shader.uniforms.tick = tick
      shader.vertexShader =
        'uniform float tick;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
      float gust=sin(tick*2.+position.z*.53+position.x*.31);
      transformed.x+=.084*gust*step(.45,max(color.r,color.g));
     `,
        )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal*=faceDirection;',
      )
    }
    mesh(scene, blades, gm).receiveShadow = true
  }
  let dust = new T.BufferGeometry()
  dust.userData.baked = true
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 23940 }, (_, k) =>
        k % 3 === 1 ? rand() * 62 : (rand() - 0.5) * (LIMIT + 4) * 2,
      ),
      3,
    ),
  )
  const dm = new T.PointsMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    size: i === 2 ? 0.221 : 0.148,
    color: i === 1 ? '#ffff92' : i === 3 ? '#ff8121' : i === 4 ? '#ffb5e2' : '#c8ffff',
  })
  dm.userData.temp = true
  dm.onBeforeCompile = (shader) => {
    shader.uniforms.tick = tick
    shader.uniforms.fall = { value: [0.29, -0.39, -1.7, 1.5, 0.52, 0.08][i] }
    shader.vertexShader =
      'uniform float tick,fall;\n' +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
      transformed.y=mod(position.y+tick*fall*(.93+.26*cos(position.x)),62.)-17.;
      transformed.x+=sin(position.y+tick*.81)*.53;
      transformed.z+=cos(position.x*.58+tick*.49)*.58;
    `,
        )
        .replace(
          'gl_PointSize = size;',
          `
       gl_PointSize=size*(.8+.35*sin(position.z*6.+tick*1.6));
    `,
        )
  }
  return put(scene, new T.Points(dust, dm))
}
export function station(type, role = '') {
  let g = group(),
    c = {
      Chest: '#efa538',
      Shrine: '#f04365',
      Drone: '#56daf6',
      Market: '#57cf87',
      Printer: '#a995ff',
      Scrapper: '#ff975f',
      Cauldron: '#eb59e4',
      Gate: '#ec4432',
      Prong: '#f3cd75',
    }[type]
  cyl(g, metal, 0, 0.12, 0, 0.83, 0.26, 0.94, 8)
  if (type === 'Gate') {
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32
      box(
        g,
        i % 4 ? metal : c,
        1.812 * Math.sin(a),
        2 + 1.812 * Math.cos(a),
        0,
        0.213,
        i % 4 ? 0.161 : 0.279,
        0.213,
        0,
        0,
        -a,
      )
      box(
        g,
        i % 4 ? orange : '!#ffcb5b',
        1.801 * Math.sin(a),
        2 + 1.801 * Math.cos(a),
        0.116,
        0.046,
        0.125,
        0.04,
        0,
        0,
        -a,
      )
    }
    cyl(g, dark, 0, 0.08, 0, 3.1, 0.51, 0.93, 16)
    hoop(g, orange, 0, 0.38, 0, 2.54, 0.02, PI / 2)
    for (let s of sides) {
      rod(g, metal, V(s * 1.45, 0.32, 0), V(s * 2.25, 2, 0), 0.51, 0.76, 6)
      rod(g, c, V(s * 2.25, 2, 0), V(s * 1.4, 4.1, 0), 0.39, 0.01, 6)
    }
    hoop(g, orange, 0, 2, 0, 1.62, 0.035)
    hoop(g, dark, 0, 2, 0, 1.81, 0.064)
    rock(g, orange, 0, 2, 0, 0.36, 0.91, 0.36)
    glow(g, '#ff3120', 0, 2, 0, 6)
  } else if (type === 'Chest') {
    for (const s of sides)
      for (const k of sides) {
        box(g, '#ffc261', 0.47 * s, 0.71, 0.561 * k, 0.199, 0.186, 0.052)
        box(g, dark, 0.47 * s, 0.706, 0.594 * k, 0.115, 0.071, 0.044)
        for (let j = 0; j < 4; j++)
          box(g, '#a2754e', 0.757 * s, 0.452, j * 0.14 - 0.21, 0.026, 0.169, 0.061, 0.32)
      }
    plate(g, dark, 0, 0.63, 0, 1.38, 0.86, 0.96)
    plate(g, c, 0, 0.896, 0, 1.49, 0.423, 1.04)
    plate(g, '#774125', 0, 0.69, 0, 1.43, 0.127, 1.04)
    plate(g, '!#ff9524', 0, 0.735, 0, 1.432, 0.022, 1.047)
    plate(g, '#f4ca64', 0, 1.09, 0, 0.61, 0.081, 0.76)
    for (let j = -1; j <= 1; j++) box(g, dark, 0, 1.132, 0.164 * j, 0.344, 0.012, 0.056)
    for (let s of sides) {
      box(g, metal, 0.47 * s, 0.68, 0, 0.146, 0.9, 1.07)
      plate(g, metal, 0, 0.73, s * 0.546, 0.361, 0.282, 0.096)
      box(g, '!#ffff93', 0, 0.74, s * 0.602, 0.196, 0.086, 0.05)
      for (let k of sides) {
        plate(g, metal, s * 0.47, 0.33, k * 0.49, 0.206, 0.147, 0.159)
        cyl(g, '#76718e', s * 0.47, 0.938, k * 0.54, 0.038, 0.038, 1, 8, PI / 2)
      }
    }
  } else if (type === 'Shrine' || type === 'Prong') {
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8
      rock(
        g,
        c,
        0.64 * Math.sin(a),
        1.8 + 0.64 * Math.cos(a),
        0,
        0.061,
        type === 'Shrine' ? 0.176 : 0.092,
        0.075,
        0,
        0,
        -a,
      )
    }
    hoop(g, '!' + c, 0, 1.8, 0, 0.499, 0.024, 0, 0.73)
    cyl(g, metal, 0, 0.524, 0, 0.415, 0.104, 1, 10)
    cyl(g, '!' + c, 0, 0.602, 0, 0.407, 0.033, 1, 10)
    cyl(g, c, 0, 0.79, 0, 0.434, 1.15, 0.36, 5)
    rock(g, '!' + c, 0, 1.8, 0, 0.37, 0.72, 0.37)
    hoop(g, metal, 0, 1.8, 0, 0.642, 0.08)
  } else if (type === 'Drone') {
    const medic = role === 'Medic'
    if (role) c = medic ? '#50eba3' : '#ffab45'
    for (const s of sides) {
      hoop(g, metal, s * 0.542, 0.951, 0, 0.291, 0.118, PI / 2)
      cyl(g, '!' + c, s * 0.542, 0.965, 0, 0.093, 0.069, 1, 12)
      for (let j = 0; j < 3; j++)
        box(g, c, s * 0.542, 0.96, 0, 0.046, 0.016, 0.525, 0, (j * PI) / 3)
      if (medic) {
        for (const a of [0, PI / 2])
          box(g, '!#deffef', s * 0.543, 0.825, 0.282, 0.172, 0.049, 0.042, 0, 0, a)
      } else if (role) {
        cyl(g, metal, s * 0.34, 0.572, 0.274, 0.092, 0.402, 1, 10, PI / 2)
        hoop(g, orange, s * 0.34, 0.572, 0.479, 0.066, 0.25)
      }
    }
    hoop(g, metal, 0, 0.778, 0.312, 0.181, 0.162)
    orb(g, c, 0, 0.74, 0, 0.44, 0.31, 0.34)
    for (let s of sides) cyl(g, dark, s * 0.542, 0.86, 0, 0.273, 0.18)
    orb(g, ice, 0, 0.78, 0.247, 0.169, 0.15, 0.14)
  } else {
    for (let s of sides) {
      const z = 0.489 * s
      for (let i = -3; i <= 3; i++) {
        const h =
          type === 'Market'
            ? 0.142 + 0.074 * Math.sin(i * 2)
            : type === 'Printer'
              ? 0.083
              : type === 'Scrapper'
                ? 0.24
                : 0.211 - 0.018 * i * i
        box(g, '!' + c, 0.091 * i, 0.819, z, 0.052, h, 0.032, 0, 0, type === 'Scrapper' ? 0.317 : 0)
      }
      plate(g, dark, 0, 0.529, z, 0.865, 0.104, 0.152)
      box(g, c, 0, 0.547, z * 1.16, 0.657, 0.034, 0.023)
      for (let j = 0; j < 3; j++)
        box(g, j ? dark : ice, 0.301 - j * 0.078, 1.357, z * 1.054, 0.056, 0.056, 0.022)
    }
    plate(g, metal, 0, 0.97, 0, 1.22, 1.64, 0.88)
    plate(g, c, 0, 1.59, 0, 1.38, 0.54, 1)
    for (let s of sides) {
      plate(g, metal, 0.628 * s, 0.88, 0, 0.17, 1.13, 0.74)
      plate(g, c, 0.627 * s, 0.482, 0, 0.196, 0.26, 0.833)
      for (let j = 0; j < 3; j++) box(g, dark, 0.714 * s, 1.122 - j * 0.138, 0, 0.037, 0.056, 0.438)
      plate(g, c, 0, 1.21, 0.509 * s, 0.176, 0.098, 0.044)
    }
    cyl(g, metal, 0, 1.878, 0, 0.36, 0.126, 0.8, 8)
    cyl(g, ice, 0, 1.951, 0, 0.169, 0.012, 1, 8)
    for (let s of sides) {
      box(g, ice, 0, 1.58, s * 0.51, 0.88, 0.115, 0.02)
      box(g, dark, 0, 0.8, s * 0.45, 0.94, 0.51, 0.02)
    }
  }
  bake(g)
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  shadow(g, type === 'Gate' ? 7 : 2.9)
  return g
}
export function shell(p, r) {
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    uniforms: { tick: { value: 0 } },
    vertexShader: `varying vec3 n,v,local;void main(){
 local=position;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec3 n,v,local;uniform float tick;
 void main(){
 float rim=1.-abs(dot(normalize(n),normalize(v)));
 float a=atan(local.z,local.x);
 float y=local.y+sin(a*9.+tick)*.077+sin(a*24.+tick*2.)*.035;
 float streak=pow(max(0.,sin(a*7.+tick+sin(y*3.))),5.);
 float band=1.-smoothstep(.01,.056,abs(y-1.09));
 float shear=1.-smoothstep(.02,.14,abs(y-4.-.35*sin(a*4.-tick)));
 float meshLine=1.-smoothstep(.012,.048+fwidth(a),abs(sin(a*18.+tick*.21)));
 float sweep=exp(-3.*abs(y-mod(tick*2.,13.)));
 float k=(.083+.45*sweep)*meshLine+.094*sweep+.033+.86*smoothstep(.52,1.,rim)+.64*band+shear*(.25+.7*streak)+streak*.4*smoothstep(8.,12.,y);
 gl_FragColor=vec4(1.,.082+.37*streak,.19,k);
 }`,
  })
  m.userData.temp = true
  const sphere = mesh(p, new T.SphereGeometry(r, 128, 80), m)
  sphere.geometry.userData.baked = true
  const axis = group(p)
  cyl(axis, orange, 0, 7, 0, 0.017, 17)
  hoop(axis, '!#ff5222', 0, 0.32, 0, 1.6, 0.019, Math.PI / 2)
  for (let i = 0; i < 42; i++) {
    const a = (tau * i) / 42
    rock(
      axis,
      i % 2 ? '!#ff6547' : '!#ffbf67',
      Math.cos(a) * 12.7,
      0.42 + rand() * 1.85,
      Math.sin(a) * 12.7,
      0.038,
      0.29,
      0.038,
      0,
      0,
      0.55,
    )
  }
  bake(axis)
  return m.uniforms.tick
}
