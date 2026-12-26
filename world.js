import { horizon, floorMaterial } from './vista.js'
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
  for (let j = 0; j < 145; j++)
    rock(g, '!#ff7842', (rand() - 0.5) * 14, rand() * 6, rand() * -4, 0.006, 0.01, 0.007)
  bake(g)
  shadow(p, 2.38)
}
export const regions = [
  ['Driftwood Basin', '#157edd', '#d1ffff', '#4293c5', '#588b22', '#beee39', '#124469', '#142f47'],
  ['Ember Shelf', '#ffc052', '#fff3d9', '#e69960', '#e86717', '#ffbf20', '#673952', '#492c52'],
  ['Glass Tundra', '#132555', '#6382ae', '#254168', '#829ccc', '#daf8ff', '#364878', '#38577e'],
  ['Ion Depths', '#08092d', '#44469c', '#462055', '#531734', '#bf3745', '#181028', '#281427'],
  ['Vesper Fields', '#7c4ab4', '#ffb8be', '#77468c', '#823c79', '#ff93ae', '#38254f', '#4a306c'],
  ['The Hollow Moon', '#080a29', '#6978c9', '#414683', '#575582', '#becbfb', '#181c41', '#2b2a64'],
]
export function height(x, z, i) {
  let f = i + 1
  return (
    2.13 * Math.sin(0.119 * x + f) * Math.cos(0.142 * z) +
    0.76 * Math.sin(0.228 * z + 0.1 * x + f) +
    0.62 * Math.cos(x * 0.23 - z * 0.06)
  )
}
export function landscape(scene, i) {
  let [, sky, haze, fog, soil, leaf, stone, trunk] = regions[i],
    h = (x, z) => height(x, z, i)
  scene.fog = new T.FogExp2(fog, 0.016)
  const key = light(scene, '#d6e6ff', '#7064a3', i === 0 ? '#fff9bd' : '#ffdfa4', 2.48)
  key.castShadow = true
  key.position.set(-34, 55, -26)
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -54,
    right: 54,
    top: 54,
    bottom: -54,
    near: 1,
    far: 156,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias = -0.00027
  key.shadow.normalBias = 0.042
  key.shadow.radius = 1.15
  const bg = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { sky: { value: new T.Color(sky) }, haze: { value: new T.Color(haze) } },
    vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 v;uniform vec3 sky,haze;
 void main(){
 vec3 d=normalize(v);float h=clamp(d.y*1.25,0.,1.);
 vec3 col=mix(haze,sky,smoothstep(0.,.78,h));
 float r=length(d-normalize(vec3(-.44,.45,-1.)));
 col+=vec3(.43,.29,.2)*exp(-r*4.);
 if(r<.224)col=mix(col,vec3(1.,.91,.76),.42+.45*h+.095*sin(d.y*116.));
 float t=abs(length(vec2(d.x+.35,(d.y-.36-.27*(d.x+.35))*6.))-.397);
 if(d.z<0.&&t<.022&&(r>.22||d.y<.36+.27*(d.x+.35)))col+=.38;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  })
  bg.userData.temp = true
  let dome = mesh(scene, new T.SphereGeometry(180, 36, 22), bg, 0, 0, 0)
  dome.geometry.userData.baked = true
  dome.renderOrder = 5
  let geo = new T.PlaneGeometry(104, 104, 86, 86).rotateX(-PI / 2).toNonIndexed(),
    pos = geo.attributes.position,
    colors = []
  for (let j = 0; j < pos.count; j += 3) {
    let x = pos.getX(j),
      z = pos.getZ(j)
    let c = new T.Color(soil)
      .lerp(
        new T.Color(leaf),
        0.08 + 0.072 * Math.sin(x * 0.42 + Math.sin(z * 0.45)) + 0.013 * rand(),
      )
      .multiplyScalar(0.98 + rand() * 0.028)
    for (let k = j; k < j + 3; k++) {
      pos.setY(k, h(pos.getX(k), pos.getZ(k)))
      colors.push(...c.toArray())
    }
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  geo.userData.baked = true
  let floorMat = floorMaterial(i)
  floorMat.userData.temp = true
  mesh(scene, geo, floorMat).receiveShadow = true
  let g = group(scene)
  horizon(scene, i, h, soil, leaf, stone, trunk)
  function tree(o, x, y, z, m) {
    cyl(o, trunk, x, y + m * 0.36, z, m * 0.04, m * 0.84, 0.46, 6)
    for (let k = 0; k < 4; k++) {
      let r = m * (0.265 - 0.043 * k)
      if (i === 1 || i === 5)
        rock(o, leaf, x, y + m * (0.67 + 0.1 * k), z, r * 0.4, r, r * 0.4, 0.26)
      else if (i === 0 || i === 2)
        cyl(o, k === 3 ? leaf : stone, x, y + m * (0.54 + 0.135 * k), z, r, 0.33 * m, 0.02, 8)
      else orb(o, k === 3 ? leaf : soil, x, y + m * (0.69 + 0.096 * k), z, r, r * 0.54, r)
    }
  }
  // Floating segmented transit rings frame the route without blocking traversal.
  const rim = i === 0 || i === 1 ? '#fdf6cf' : stone
  const neon = i === 3 || i === 4 ? '!#ff8726' : '!#62f8ff'
  for (let [x, z, r, angle] of [
    [-8, -38, 13, -0.25],
    [29, -28, 9, -0.71],
    [-42, 8, 10, 1.31],
    [24, 43, 16, 0.39],
  ]) {
    let y = h(x, z) + r * 0.56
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
    if (i === 0 || i === 4) continue
    let a = (tau * j) / 26,
      r = 32 + rand() * 6,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = h(x, z)
    let m = 4 + rand() * 8
    if (i === 1 && j % 3 === 0) {
      cyl(g, stone, x, y + 3, z, 1.6, 7, 0.8, 8)
      for (let k = 0; k < 3; k++) cyl(g, '!#ff983b', x, y + 5 + k * 0.64, z, 1.44, 0.15, 1, 8)
      for (let k = 0; k < 10; k++)
        rock(
          g,
          k % 2 ? '!#ff6129' : '!#ffdd6b',
          x + rand() * 2 - 1,
          y + 7 + rand(),
          z + rand() - 0.5,
          0.51,
          rand() * 3 + 0.61,
          0.55,
          0.17,
        )
      continue
    }
    if (i === 3) {
      cyl(g, trunk, x, y + 0.45 * m, z, 0.27, m, 1.4, 7)
      cyl(g, '!#f99bfc', x, y + 0.85 * m, z, 2.22, 0.24, 0.92, 9)
      rock(g, leaf, x, y + 0.9 * m, z, 3.21, 1.41, 3.21)
      for (let k = 0; k < 6; k++) {
        let a = (k * tau) / 6
        cyl(
          g,
          leaf,
          x + 1.92 * Math.sin(a),
          y + 0.85 * m - 1,
          z + 1.92 * Math.cos(a),
          0.025,
          2,
          0.98,
          4,
        )
        orb(
          g,
          '!#66fff9',
          x + 1.92 * Math.sin(a),
          y + 0.85 * m - 2,
          z + 1.92 * Math.cos(a),
          0.07,
          0.17,
          0.07,
        )
      }
      continue
    }
    if (i === 1 || i === 2 || i === 5) {
      for (let k = -1; k <= 1; k++) {
        const v = V(x + k, y - 0.7, z),
          tip = V(x + k * 2.5, y + m / (1 + Math.abs(k)), z + 1)
        rod(g, k ? stone : trunk, v, tip, 0.82, 0.47, 5)
        rod(g, k ? soil : leaf, tip, tip.clone().add(V(k * 0.48, 1.59, 0)), 0.45, 0.01, 5)
      }
    } else {
      tree(g, x, y, z, m)
      for (let k = 0; k < 5; k++) {
        let dir = V(Math.cos(k * 2.4), 0, Math.sin(k * 2.4))
        let p = V(x, y + m * (0.32 + 0.086 * k), z),
          q = p.clone().addScaledVector(dir, m * 0.21)
        q.y += 0.153 * m
        rod(g, trunk, p, q, 0.14, 0.064)
        rock(g, k % 2 ? leaf : soil, q.x, q.y, q.z, m * 0.182, m * 0.11, m * 0.192)
      }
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
        box(g, stone, x + 4 * j, h(x, z) + 4, z, 1.15, 11, 2)
        box(g, ice, x + 4 * j, h(x, z) + 5, z + 1.02, 0.11, 3, 0.07)
      }
      box(g, stone, x, h(x, z) + 9.3, z, 10.8, 1.46, 2.6)
      box(g, leaf, x, h(x, z) + 10.08, z, 11, 0.27, 2.73)
      if (i === 2)
        for (let j = -6; j <= 6; j++) {
          let length = 1 + rand() * 3
          cyl(g, leaf, x + j * 0.58, h(x, z) + 9 - length * 0.5, z, 0.02, length, 17, 5)
        }
      if (i === 4 || i === 5) {
        hoop(g, i === 5 ? ice : '!#ffbc76', x, h(x, z) + 6, z, 2.76, 0.025, 0, 0.2)
        rock(g, leaf, x, h(x, z) + 6, z, 0.7, 2.22, 0.7)
      }
      for (let j = 0; j < 22; j++) {
        const len = 0.34 + rand() * 2.7,
          dx = x + rand() * 9.9 - 4.95
        rod(
          g,
          soil,
          V(dx, h(x, z) + 10, z + 1.29),
          V(dx + 0.22, h(x, z) + 9 - len, z + 1.36),
          0.042,
          0.26,
          4,
        )
        for (let q = 0; q < 4; q++)
          rock(
            g,
            q % 2 ? leaf : soil,
            dx + rand() * 0.23,
            h(x, z) + 9.44 - (len * q) / 4,
            z + 1.37,
            0.184,
            0.264,
            0.113,
            0.29,
            0,
            q % 2 ? 0.4 : -0.43,
          )
      }
    }
  bake(g)
  // Clusters of broad leaves around the basin and the fields.
  if (i === 0 || i === 4) {
    for (let n = 0; n < 112; n++) {
      const x = rand() * 80 - 40,
        z = rand() * 80 - 40,
        y = h(x, z)
      if (Math.abs(x - 7 * Math.sin(z * 0.12) - 3) < 2) continue
      let size = (0.27 + 0.71 * rand()) * (Math.abs(x) > 28 ? 1.9 : 0.78)
      for (let k = 0; k < 8; k++) {
        const a = k * 2.4 + n,
          u = Math.sin(a),
          v = Math.cos(a)
        const v1 = V(x, y - 0.11, z)
        const v2 = V(x + u * size * 0.44, y + size * (0.36 + 0.26 * rand()), z + v * size * 0.44)
        const tip = V(x + u * size, y + size * (0.25 + rand() * 0.73), z + v * size)
        rod(g, leaf, v1, v2, size * 0.033, 3.21, 4)
        rod(g, k % 3 ? leaf : soil, v2, tip, size * 0.104, 0.01, 4)
      }
      if (n % 3 === 0) {
        rod(g, leaf, V(x, y, z), V(x, y + size * 1.31, z), 0.021)
        for (let k = 0; k < 5; k++) {
          let a = (tau * k) / 5
          rock(
            g,
            i ? '!#ffb872' : '!#ff5395',
            x + size * 0.121 * Math.sin(a),
            y + size * 1.28,
            z + size * 0.121 * Math.cos(a),
            size * 0.101,
            size * 0.156,
            size * 0.092,
            0.49,
            a,
          )
        }
        orb(g, '!#ffe87c', x, y + size * 1.379, z, 0.076, 0.068, 0.076)
      }
    }
  }
  // Ground cover and windblown motes in one vertex buffer.
  let data = [],
    rgb = []
  for (let n = 0; n < (i === 5 ? 450 : 4300); n++) {
    let x = rand() * 84 - 42,
      z = rand() * 84 - 42,
      y = h(x, z) - 0.04
    if (n % 8 === 0) {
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
        y + 0.16 + rand() * 0.42,
        dz + 0.11,
      )
      rgb.push(...c.toArray(), ...c.toArray(), ...c.toArray())
    }
  }
  bake(g)
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  let blades = new T.BufferGeometry()
  blades.userData.baked = true
  blades.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  blades.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  let gm = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  gm.userData.temp = true
  mesh(scene, blades, gm)
  let dust = new T.BufferGeometry()
  dust.userData.baked = true
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 2700 }, (_, k) => (k % 3 === 1 ? rand() * 17 : rand() * 86 - 43)),
      3,
    ),
  )
  const dm = new T.PointsMaterial({ size: 0.065, color: i === 1 ? '#ffff92' : '#c8ffff' })
  dm.userData.temp = true
  return put(scene, new T.Points(dust, dm))
}
export function station(type) {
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
    cyl(g, orange, 0, 15, 0, 0.037, 30)
  } else if (type === 'Chest') {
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
    cyl(g, c, 0, 0.79, 0, 0.434, 1.15, 0.36, 5)
    rock(g, '!' + c, 0, 1.8, 0, 0.37, 0.72, 0.37)
    hoop(g, metal, 0, 1.8, 0, 0.642, 0.08)
  } else if (type === 'Drone') {
    orb(g, c, 0, 0.74, 0, 0.44, 0.31, 0.34)
    for (let s of sides) cyl(g, dark, s * 0.542, 0.86, 0, 0.273, 0.18)
    orb(g, ice, 0, 0.78, 0.247, 0.169, 0.15, 0.14)
  } else {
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
 float k=.033+.86*smoothstep(.52,1.,rim)+.64*band+shear*(.25+.7*streak)+streak*.4*smoothstep(8.,12.,y);
 gl_FragColor=vec4(1.,.082+.37*streak,.19,k);
 }`,
  })
  m.userData.temp = true
  const sphere = mesh(p, new T.SphereGeometry(r, 72, 44), m)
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
