import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export const V = (...a) => new T.Vector3(...a),
  tau = Math.PI * 2,
  sides = [-1, 1]
export function put(parent, obj, x = 0, y = 0, z = 0) {
  parent?.add(obj)
  obj.position.set(x, y, z)
  return obj
}
export function group(p, ...a) {
  return put(p, new T.Group(), ...a)
}
const cube = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 1, 0.15),
  ico = new T.IcosahedronGeometry(1, 0),
  ball = new T.IcosahedronGeometry(1, 1)
const mats = new Map(),
  geos = new Map()
function cached(id, fn) {
  if (!geos.has(id)) geos.set(id, fn())
  return geos.get(id)
}
export function mat(color) {
  if (color.isMaterial) return color
  if (!mats.has(color))
    mats.set(
      color,
      color.startsWith('!')
        ? new T.MeshBasicMaterial({ color: color.slice(1) })
        : new T.MeshPhongMaterial({ color, flatShading: true, shininess: 24, specular: 0x242433 }),
    )
  return mats.get(color)
}
export function mesh(p, g, c, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
  const o = put(p, new T.Mesh(g, mat(c)), x, y, z)
  o.scale.set(w, h, d)
  o.rotation.set(rx, ry, rz)
  return o
}
export const box = (p, c, ...a) => mesh(p, cube, c, ...a),
  plate = (p, c, ...a) => mesh(p, round, c, ...a),
  orb = (p, c, ...a) => mesh(p, ball, c, ...a),
  rock = (p, c, ...a) => mesh(p, ico, c, ...a)
export const cyl = (p, c, x, y, z, r, h, k = 1, n = 10, ...a) =>
  mesh(
    p,
    cached('c' + k + '/' + n, () => new T.CylinderGeometry(k, 1, 1, n)),
    c,
    x,
    y,
    z,
    r,
    h,
    r,
    ...a,
  )
export const hoop = (p, c, x, y, z, r, t, ...a) =>
  mesh(
    p,
    cached('r' + t, () => new T.TorusGeometry(1, t, 6, 64)),
    c,
    x,
    y,
    z,
    r,
    r,
    r,
    ...a,
  )
export function rod(p, c, a, b, r, k = 1, n = 7) {
  let d = b.clone().sub(a)
  let obj = cyl(p, c, ...a.clone().lerp(b, 0.5).toArray(), r, d.length(), k, n)
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
  return obj
}
// Bake stationary pieces into two draw calls per articulated part.
export function bake(p) {
  for (let lit of [true, false]) {
    let gs = []
    for (let o of [...p.children]) {
      if (
        !o.isMesh ||
        o.material.transparent ||
        !!o.material.isMeshPhongMaterial !== lit ||
        o.material.vertexColors
      )
        continue
      o.updateMatrix()
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      g.deleteAttribute('uv')
      g.applyMatrix4(o.matrix)
      let data = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < data.length; i += 3) o.material.color.toArray(data, i)
      g.setAttribute('color', new T.BufferAttribute(data, 3))
      gs.push(g)
      p.remove(o)
    }
    if (gs.length) {
      let g = mergeGeometries(gs)
      g.userData.baked = true
      p.add(new T.Mesh(g, lit ? phong : basic))
    }
  }
  return p
}
const phong = new T.MeshPhongMaterial({
    vertexColors: true,
    flatShading: true,
    shininess: 18,
    specular: 0x181824,
  }),
  basic = new T.MeshBasicMaterial({ vertexColors: true })
export function dispose(p) {
  p.traverse((o) => {
    if (o.geometry?.userData.baked) o.geometry.dispose()
    if (o.material?.userData.temp) o.material.dispose()
  })
  p.removeFromParent()
}
const dark = '#171525',
  steel = '#535470',
  voidC = '#090c19',
  white = '#eee9d7'
export const suits = ['#ff5826', '#16c9b7', '#a371fc', '#f6af24'],
  lights = ['#9fffff', '#fcffc2', '#ff739f', '#8afffb']
export function pilot(id, alt = false) {
  const heavy = id === 3,
    bow = id === 1,
    spy = id === 2
  let c = alt ? white : suits[id],
    trim = alt ? suits[id] : heavy ? '#f1e3b8' : spy ? '#432d66' : bow ? '#e9faf5' : '#ffc143',
    light = '!' + lights[id]
  const root = group(),
    body = group(root, 0, 1.09, 0),
    head = group(body, 0, 0.74, 0),
    arms = [],
    legs = [],
    guns = []
  body.scale.x = heavy ? 1.28 : bow ? 0.91 : 1
  plate(body, dark, 0, 0.28, 0, 0.67, 0.74, 0.41)
  plate(body, steel, 0, 0.04, 0, 0.69, 0.14, 0.46)
  plate(body, c, 0, 0.46, 0, 0.78, 0.42, 0.5)
  for (let j = 0; j < 3; j++)
    plate(body, voidC, 0, 0.08 + j * 0.085, 0.225, 0.43 - j * 0.03, 0.057, 0.04)
  plate(body, trim, 0, 0.34, 0.245, 0.22, 0.19, 0.07)
  box(body, voidC, 0, 0.36, 0.288, 0.14, 0.115, 0.04)
  box(body, light, 0, 0.36, 0.312, 0.084, 0.041, 0.01)
  cyl(body, dark, 0, 0.68, 0, 0.285, 0.12, 1.04, 12)
  plate(body, dark, 0, 0.41, -0.31, 0.54, 0.61, 0.29)
  plate(body, c, 0, 0.45, -0.465, 0.42, 0.36, 0.07)
  for (let i = 0; i < 3; i++)
    box(body, light, 0, 0.35 + 0.068 * i, -0.511, 0.26 - i * 0.045, 0.026, 0.02)
  if (heavy) {
    plate(head, voidC, 0, 0.1, 0, 0.54, 0.35, 0.45)
    plate(head, trim, 0, 0.29, -0.02, 0.6, 0.15, 0.53)
    orb(head, light, 0, 0.12, 0.23, 0.12, 0.12, 0.06)
    hoop(head, steel, 0, 0.12, 0.25, 0.125, 0.18)
    box(head, c, 0, 0.0, 0.24, 0.33, 0.07, 0.05)
  } else {
    orb(head, spy ? dark : c, 0, 0.21, -0.015, 0.337, 0.36, 0.316)
    plate(head, voidC, 0, 0.185, 0.145, 0.543, 0.276, 0.392, -0.1)
    plate(head, steel, 0, 0.035, 0.208, 0.34, 0.16, 0.242, -0.2)
    plate(head, dark, 0, 0.012, 0.295, 0.25, 0.107, 0.09)
    for (let i = -1; i <= 1; i++) box(head, voidC, i * 0.05, 0.018, 0.34, 0.017, 0.065, 0.012)
    plate(head, trim, 0, 0.387, 0.074, 0.144, 0.119, 0.48, 0.22)
    if (spy) {
      rock(head, c, 0, 0.37, -0.19, 0.395, 0.37, 0.45, -0.25)
      plate(head, c, 0, 0.375, 0.15, 0.64, 0.14, 0.44, 0.16)
    }
    if (bow)
      for (let j = 0; j < 6; j++)
        rock(head, j % 2 ? c : dark, 0, 0.42 - 0.035 * j, -0.29 - j * 0.106, 0.115, 0.132, 0.205)
  }
  for (let s of sides) {
    if (!heavy) {
      plate(head, c, s * 0.253, 0.1, 0.134, 0.102, 0.245, 0.29, -0.22, 0, s * 0.13)
      cyl(head, steel, s * 0.319, 0.209, 0, 0.134, 0.072, 1, 12, 0, 0, Math.PI / 2)
      cyl(head, light, s * 0.36, 0.209, 0, 0.07, 0.025, 1, 12, 0, 0, Math.PI / 2)
      plate(
        head,
        light,
        s * 0.105,
        0.211,
        0.349,
        0.193,
        bow ? 0.078 : 0.043,
        0.023,
        0,
        0,
        s * (spy ? 0.61 : 0.18),
      )
      if (bow || s === -1)
        rod(
          head,
          trim,
          V(0.31 * s, 0.19, -0.04),
          V(0.38 * s, bow ? 0.69 : 0.58, -0.19),
          bow ? 0.068 : 0.024,
          0.35,
        )
      if (spy || bow) {
        plate(body, spy ? '#e32c58' : trim, 0, 0.687, 0.1, 0.64, 0.15, 0.5)
        plate(body, spy ? '#ca2353' : c, s * 0.27, 0.17, -0.5, 0.21, 1.08, 0.045, 0.36, 0, s * 0.16)
      }
    }
    plate(body, steel, 0.26 * s, 0.065, 0.188, 0.16, 0.16, 0.134)
    plate(body, c, 0.284 * s, 0.46, 0.242, 0.25, 0.29, 0.084, -0.08, 0, -s * 0.19)
    box(body, trim, 0.276 * s, 0.5, 0.29, 0.154, 0.032, 0.021, 0, 0, -s * 0.19)
    cyl(body, steel, 0.275 * s, 0.375, -0.353, 0.082, 0.54, 1, 8)
    cyl(body, light, 0.275 * s, 0.085, -0.353, 0.064, 0.052)
    if (heavy) plate(body, c, s * 0.335, 0.685, -0.31, 0.28, 0.36, 0.4)
    let hip = group(root, s * (heavy ? 0.277 : 0.183), 1.04, 0)
    legs.push(hip)
    hip.rotation.z = s * 0.145
    plate(hip, dark, 0, -0.247, 0, heavy ? 0.398 : 0.29, 0.536, 0.33)
    plate(hip, steel, 0.082 * s, -0.24, 0.01, 0.193, 0.296, 0.36)
    plate(hip, c, 0.113 * s, -0.21, 0.023, 0.152, 0.203, 0.37)
    orb(hip, voidC, 0, -0.51, 0, 0.146, 0.148, 0.15)
    plate(hip, trim, 0, -0.506, 0.129, 0.221, 0.193, 0.132, -0.19)
    plate(hip, dark, 0, -0.748, -0.049, 0.227, 0.421, 0.247)
    plate(hip, c, 0.015 * s, -0.738, 0.034, heavy ? 0.355 : 0.245, 0.312, 0.236, 0.085)
    box(hip, trim, 0.014 * s, -0.667, 0.158, 0.183, 0.031, 0.022)
    plate(hip, voidC, 0, -0.957, 0.023, heavy ? 0.4 : 0.289, 0.182, 0.475)
    plate(hip, steel, 0, -0.941, 0.171, heavy ? 0.39 : 0.29, 0.134, 0.221)
    let arm = group(body, s * 0.486, 0.54, 0)
    arms.push(arm)
    arm.rotation.z = s * (heavy ? 0.16 : 0.205)
    let width = heavy ? 0.425 : bow ? 0.213 : 0.274
    plate(arm, dark, 0, -0.22, 0, width, 0.511, width)
    plate(arm, c, 0, -0.018, 0, width * 1.37, 0.285, width * 1.5, 0, 0, -s * 0.12)
    plate(arm, trim, s * width * 0.55, -0.041, 0, 0.078, 0.204, width * 1.27, 0, 0, -s * 0.12)
    box(arm, light, 0, -0.02, width * 0.76, width * 0.7, 0.033, 0.012)
    plate(arm, steel, 0, -0.462, 0.031, width, 0.273, width, 0.15)
    plate(arm, c, s * 0.02, -0.53, 0.074, width * 1.05, 0.29, width * 1.16, -0.27)
    plate(arm, voidC, 0, -0.745, 0.136, width * 0.92, 0.24, width * 0.94)
    let gun = group(arm, 0, -0.72, 0.16)
    guns.push(gun)
    if (bow && s === 1) {
      for (let j of sides) {
        rod(gun, dark, V(), V(0, j * 0.54, 0.25), 0.069, 1.16)
        rod(gun, c, V(0, j * 0.54, 0.25), V(0, j * 0.99, -0.04), 0.106, 0.21)
        rod(gun, light, V(0, j * 0.99, -0.04), V(0, 0, -0.23), 0.007)
        rod(gun, light, V(0.066, j * 0.51, 0.253), V(0.035, j * 0.89, 0.006), 0.019)
      }
    } else if (!bow) {
      if (heavy) {
        for (let j = 0; j < (s === 1 ? 5 : 1); j++) {
          let a = (tau * j) / 5
          let r = s === 1 ? 0.127 : 0
          cyl(
            gun,
            steel,
            r * Math.sin(a),
            0.06 + r * Math.cos(a),
            0.46,
            r ? 0.066 : 0.18,
            0.718,
            1,
            9,
            Math.PI / 2,
          )
          cyl(
            gun,
            light,
            r * Math.sin(a),
            0.06 + r * Math.cos(a),
            0.825,
            r ? 0.04 : 0.12,
            0.024,
            1,
            9,
            Math.PI / 2,
          )
        }
        cyl(gun, dark, 0, 0.06, 0.186, 0.258, 0.38, 1, 10, Math.PI / 2)
      } else if (spy && s === -1) {
        rod(gun, light, V(0, 0.06, 0.09), V(0, 0.36, 0.88), 0.09, 0.02, 4)
      } else {
        plate(gun, dark, 0, 0.125, 0.158, 0.177, 0.207, 0.646)
        plate(gun, trim, 0, 0.174, 0.206, 0.186, 0.093, 0.515)
        cyl(gun, steel, 0, 0.106, 0.54, 0.074, spy ? 0.51 : 0.18, 1, 8, Math.PI / 2)
        box(gun, light, s * 0.095, 0.167, 0.174, 0.01, 0.035, 0.21)
        if (spy) plate(gun, voidC, 0, 0.271, 0.088, 0.091, 0.111, 0.294)
      }
    }
    gun.rotation.x = bow ? 0 : heavy ? 0.44 : 0.99
    bake(gun)
    bake(hip)
    bake(arm)
  }
  bake(head)
  bake(body)
  return { root, body, head, legs, arms, guns, id }
}
export function pose(m, t, walk = 0, fire = 0, air = 0, swap = false) {
  let bob = Math.sin(t * 2) * 0.014
  m.body.position.y = 1.09 + bob + walk * 0.055 * Math.abs(Math.cos(t * 12))
  m.head.rotation.y = Math.sin(t * 1.4) * 0.085 * (1 - fire)
  m.body.rotation.x = 0.135 * walk + fire * 0.052
  for (let i = 0; i < 2; i++) {
    let s = i ? 1 : -1,
      a = Math.sin(t * 12) * s * walk
    m.legs[i].rotation.x = a * 0.595 + air * (i ? -0.62 : 0.29)
    let raised = fire && (m.id !== 3 || swap === !i)
    m.arms[i].rotation.x = raised ? -1.39 : 0.41 * a - 0.112 + bob
    m.guns[i].rotation.x = raised ? 1.26 : m.id === 1 ? 0 : m.id === 3 ? 0.44 : 0.99
  }
}
