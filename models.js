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
// Tight diffuse bands and a cool edge light for the painted metal silhouettes.
phong.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
 float facing=max(0.,dot(normal,normalize(vViewPosition)));
 float edge=1.-smoothstep(.06,.30,facing);
 float key=dot(normal,normalize(vec3(.55,.8,.3)));
 float inkBand=smoothstep(-.14,-.08,key)*.27+smoothstep(.5,.54,key)*.26;
 outgoingLight=outgoingLight*(.57+inkBand)+edge*(.012+diffuseColor.rgb*.23)*vec3(.72,.87,1.);
 #include <opaque_fragment>`,
  )
}
export function dispose(p) {
  p.traverse((o) => {
    if (o.geometry?.userData.baked) o.geometry.dispose()
    if (o.material?.userData.temp) o.material.dispose()
  })
  p.removeFromParent()
}

// A shared sculpted rig. Each cross section is [height, half width, depth, forward offset].
function shellPart(parent, color, profile, n = 12) {
  const v = [],
    idx = []
  for (let j = 0; j < profile.length; j++) {
    const [y, w, d, z = 0] = profile[j]
    for (let k = 0; k < n; k++) {
      const a = (tau * k) / n
      v.push(w * Math.sin(a), y, d * Math.cos(a) + z)
      if (j) {
        let u = (j - 1) * n + k,
          t = (j - 1) * n + ((k + 1) % n)
        idx.push(u, t, u + n, t, t + n, u + n)
      }
    }
  }
  let last = (profile.length - 1) * n
  for (let k = 1; k < n - 1; k++) idx.push(0, k + 1, k, last, last + k, last + k + 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(parent, geo, color)
}
const ink = '#0d1022',
  midnight = '#1b1c36',
  steel = '#545979',
  bone = '#f8efda'
const suits = ['#ff9a19', '#ed2449', '#3b82bd', '#f8ae2d']
export function pilot(id, alt = false) {
  const heavy = id === 3,
    archer = id === 1,
    shade = id === 2
  const paint = alt ? bone : suits[id],
    accent = alt ? suits[id] : ['#ff5228', '#51194b', '#6a3635', '#ba3e1b'][id]
  const lamp = shade ? '!#68ffdf' : archer ? '!#bbf9ff' : '!#fff4a4'
  const root = group(),
    body = group(root, 0, 1.11, 0),
    head = group(body, 0, 0.727, 0.025)
  const arms = [],
    fore = [],
    guns = [],
    legs = [],
    knees = [],
    tails = []
  body.scale.x = heavy ? 1.46 : archer ? 0.86 : 0.94
  shellPart(body, midnight, [
    [-0.125, 0.202, 0.145],
    [0.012, 0.226, 0.173],
    [0.19, 0.182, 0.135],
    [0.45, 0.278, 0.174],
    [0.62, 0.29, 0.137],
    [0.734, 0.113, 0.097],
  ])
  shellPart(body, heavy ? paint : shade ? accent : paint, [
    [0.255, 0.225, 0.15],
    [0.386, 0.278, 0.191],
    [0.55, 0.338, 0.21],
    [0.65, 0.301, 0.185],
    [0.702, 0.177, 0.13],
  ])
  shellPart(body, ink, [
    [0.285, 0.238, 0.171],
    [0.367, 0.281, 0.189],
  ])
  cyl(body, ink, 0, 0.064, 0, 0.235, 0.081, 1, 12).scale.z = 0.181
  plate(body, steel, 0, 0.065, 0.177, 0.114, 0.087, 0.043)
  cyl(body, ink, 0, 0.73, 0, 0.146, 0.1, 1.08)
  if (id === 0) {
    cyl(head, ink, 0, 0.019, 0, 0.173, 0.085, 1.16, 20)
    // The visor stays luminous in the dark hangar and on the shadowed side of a slope.
    const visor = new T.ShaderMaterial({
      vertexShader: `varying vec3 N;varying vec3 view;void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);view=-p.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 N;varying vec3 view;void main(){
 vec3 n=normalize(N);
 float y=n.y+.18*n.x+.054*sin(6.*n.x+n.z);
 float edge=1.-clamp(dot(n,normalize(view)),0.,1.);
 vec3 c=mix(vec3(.59,.34,.23),vec3(.95,.78,.46),smoothstep(-.63,-.61,y));
 c=mix(c,vec3(1.,.93,.71),smoothstep(-.09,-.07,y));
 c=mix(c,vec3(1.,.997,.94),smoothstep(.41,.44,y));
 c+=pow(edge,3.)*vec3(.23,.36,.46);
 gl_FragColor=vec4(c,1.);}`,
    })
    visor.userData.temp = true
    const glass = group(head)
    mesh(
      glass,
      cached('dome', () => new T.SphereGeometry(1, 36, 24)),
      visor,
      0,
      0.192,
      0.021,
      0.253,
      0.25,
      0.271,
    )

    cyl(head, paint, 0, -0.022, 0, 0.174, 0.08, 1.21, 16)
    rod(head, steel, V(-0.226, 0.16, -0.055), V(-0.25, 0.483, -0.122), 0.011)
    orb(head, lamp, -0.25, 0.483, -0.122, 0.016, 0.016, 0.016)
  } else if (archer) {
    shellPart(
      head,
      paint,
      [
        [-0.018, 0.127, 0.115, 0.067],
        [0.115, 0.201, 0.193, 0.04],
        [0.245, 0.235, 0.231],
        [0.36, 0.197, 0.183, -0.035],
        [0.448, 0.081, 0.113, -0.071],
      ],
      16,
    )
    orb(head, ink, 0, 0.152, 0.174, 0.167, 0.154, 0.123)
    for (let j = 0; j < 2; j++)
      orb(head, lamp, 0, 0.116 + j * 0.121, 0.291, 0.048 + j * 0.015, 0.048 + j * 0.013, 0.029)
    for (let j = 0; j < 8; j++)
      rock(
        head,
        j % 2 ? paint : accent,
        0,
        0.32 - j * 0.057,
        -0.16 - j * 0.077,
        0.082,
        0.093,
        0.149,
        -0.53,
      )
  } else if (shade) {
    orb(head, ink, 0, 0.154, 0, 0.206, 0.259, 0.202)
    cyl(head, midnight, 0, 0.291, 0, 0.423, 0.055, 0.96, 18, 0, 0, -0.135)
    cyl(head, paint, 0, 0.398, -0.024, 0.241, 0.22, 0.73, 12, 0, 0, -0.135)
    cyl(head, ink, 0, 0.338, -0.024, 0.25, 0.063, 0.94, 12, 0, 0, -0.135)
    orb(head, lamp, 0.047, 0.175, 0.19, 0.061, 0.061, 0.034)
  } else {
    plate(head, ink, 0, 0.071, 0.062, 0.402, 0.35, 0.364)
    plate(head, accent, 0, 0.238, 0, 0.51, 0.154, 0.486)
    cyl(head, steel, 0, 0.063, 0.272, 0.121, 0.117, 1, 12, Math.PI / 2)
    orb(head, lamp, 0, 0.067, 0.326, 0.083, 0.083, 0.026)
  }
  // Split capacitor pack and harness.
  plate(body, ink, 0, 0.441, -0.206, 0.408, 0.411, 0.194)
  plate(body, shade ? accent : paint, 0, 0.459, -0.305, 0.287, 0.313, 0.091)
  plate(body, ink, 0, 0.434, -0.355, 0.163, 0.174, 0.033)
  for (let i = 0; i < 3; i++)
    box(body, i === 2 ? '!#aaffff' : steel, 0, 0.389 + i * 0.043, -0.376, 0.116, 0.019, 0.01)
  for (let s of sides) {
    cyl(body, ink, 0.192 * s, 0.418, -0.341, 0.069, 0.083, 1, 12, Math.PI / 2)
    cyl(body, '!#a6efff', 0.192 * s, 0.418, -0.39, 0.04, 0.025, 1, 12, Math.PI / 2)
  }

  for (let s of sides) {
    let x = s * 0.194
    rod(body, ink, V(s * 0.098, 0.298, 0.171), V(s * 0.207, 0.655, 0.137), 0.033, 1.18)
    cyl(body, steel, s * 0.118, 0.332, 0.203, 0.046, 0.036, 1, 10, Math.PI / 2)
    orb(body, lamp, s * 0.118, 0.332, 0.226, 0.028, 0.028, 0.014)
    plate(body, accent, x, 0.047, 0.067, 0.103, 0.143, 0.21)
    if (!shade && !heavy) {
      cyl(head, ink, 0.219 * s, 0.139, 0.002, 0.079, 0.053, 1, 12, 0, 0, Math.PI / 2)
      cyl(head, paint, 0.248 * s, 0.139, 0.002, 0.064, 0.026, 1, 12, 0, 0, Math.PI / 2)
    }
    cyl(body, steel, x, 0.453, -0.281, 0.081, 0.432, 0.98, 10)
    cyl(body, ink, x, 0.453, -0.282, 0.087, 0.297, 1, 10)
    cyl(body, paint, x, 0.576, -0.282, 0.094, 0.071)
    cyl(body, '!#9afaff', x, 0.239, -0.282, 0.062, 0.051, 0.91)
    if (shade || archer) {
      let tail = group(body, s * 0.129, 0.666, -0.182)
      tails.push(tail)
      shellPart(
        tail,
        shade ? accent : paint,
        [
          [-(shade ? 1.24 : 0.91), 0.044, 0.016, -0.383],
          [-0.651, 0.103, 0.026, -0.24],
          [-0.325, 0.129, 0.045, -0.194],
          [0, 0.135, 0.054],
        ],
        6,
      )
      bake(tail)
    }
    if (heavy) {
      plate(body, accent, s * 0.34, 0.512, -0.19, 0.293, 0.74, 0.331)
      plate(body, paint, s * 0.34, 0.813, -0.19, 0.31, 0.19, 0.35)
      for (let j = 0; j < 4; j++) box(body, ink, s * 0.345, 0.37 + 0.075 * j, -0.359, 0.182, 0.04, 0.024)
    }
    let hip = group(root, s * (heavy ? 0.236 : 0.12), 1.115, 0),
      knee = group(hip, 0, -0.533, 0.043)
    legs.push(hip)
    knees.push(knee)
    shellPart(hip, midnight, [
      [-0.547, 0.08, 0.084, 0.036],
      [-0.368, 0.097, 0.106, 0.044],
      [-0.172, 0.135, 0.139],
      [-0.02, 0.129, 0.134],
      [0.048, 0.093, 0.101],
    ])
    cyl(hip, ink, 0, -0.204, 0.009, 0.14, 0.069, 0.976)
    plate(hip, shade ? accent : ink, s * 0.122, -0.233, 0.007, 0.079, 0.241, 0.139, 0, 0, -s * 0.11)
    plate(hip, steel, s * 0.162, -0.163, 0.003, 0.016, 0.035, 0.102)
    orb(knee, ink, 0, 0, 0, 0.099, 0.105, 0.111)
    plate(knee, heavy ? paint : steel, 0, 0.003, 0.082, 0.138, 0.148, 0.081, -0.13)
    shellPart(knee, ink, [
      [-0.519, 0.082, 0.093, -0.053],
      [-0.343, 0.073, 0.09, -0.051],
      [-0.168, 0.085, 0.088, -0.032],
      [-0.027, 0.091, 0.088],
    ])
    shellPart(
      knee,
      shade ? midnight : paint,
      [
        [-0.389, 0.087, 0.103, -0.046],
        [-0.198, 0.115, 0.13, -0.031],
        [-0.102, 0.115, 0.126, -0.011],
      ],
      9,
    )
    cyl(knee, accent, 0, -0.138, -0.016, 0.116, 0.032)
    plate(knee, ink, 0, -0.48, 0.013, 0.183, 0.164, 0.314, -0.05)
    plate(knee, steel, 0, -0.51, 0.112, 0.18, 0.084, 0.152)
    plate(knee, ink, 0, -0.556, 0.022, 0.19, 0.043, 0.348)
    if (heavy) {
      hip.scale.x = 1.6
      knee.scale.z = 1.36
      plate(knee, paint, 0, -0.205, 0.067, 0.215, 0.33, 0.124)
    }
    hip.rotation.z = s * 0.126
    let upper = group(body, 0.339 * s, 0.559, 0),
      elbow = group(upper, 0, -0.346, -0.035),
      gun = group(elbow, 0, -0.346, 0.031)
    arms.push(upper)
    fore.push(elbow)
    guns.push(gun)
    shellPart(upper, ink, [
      [-0.393, 0.062, 0.068, -0.024],
      [-0.223, 0.089, 0.102, -0.023],
      [-0.066, 0.107, 0.106],
      [0.054, 0.093, 0.083],
    ])
    orb(upper, heavy ? paint : shade ? accent : midnight, 0, 0.006, 0, 0.129, 0.135, 0.139)
    plate(upper, paint, 0.085 * s, 0.003, 0, 0.085, 0.169, 0.226, 0, 0, -0.16 * s)
    box(upper, bone, 0.13 * s, 0.016, 0, 0.009, 0.027, 0.124)
    orb(elbow, steel, 0, 0, 0, 0.073, 0.077, 0.079)
    shellPart(
      elbow,
      shade ? accent : paint,
      [
        [-0.287, 0.061, 0.068, 0.026],
        [-0.113, 0.092, 0.094],
        [-0.024, 0.089, 0.086],
      ],
      9,
    )
    cyl(elbow, ink, 0, -0.277, 0.029, 0.075, 0.066)
    plate(elbow, ink, 0, -0.347, 0.037, 0.143, 0.169, 0.157)
    for (let j = 0; j < 3; j++)
      plate(elbow, steel, 0.054 * s, -0.304 - j * 0.039, 0.071, 0.035, 0.03, 0.085)
    if (heavy) {
      upper.scale.x = 1.54
      upper.scale.z = 1.33
      plate(upper, accent, 0, -0.017, 0, 0.317, 0.332, 0.312)
      plate(elbow, paint, 0, -0.186, 0, 0.288, 0.414, 0.312)
      for (let j = 0; j < 3; j++) box(elbow, ink, 0.145 * s, -0.1 - j * 0.068, 0.02, 0.017, 0.032, 0.202)
    }
    bake(knee)
    bake(hip)
    bake(upper)
    bake(elbow)
    if (archer && s === 1) {
      for (let k of sides) {
        let a = V(0, k * 0.41, 0.18),
          b = V(0, k * 0.681, 0.109),
          tip = V(0, k * 0.901, -0.07)
        rod(gun, midnight, V(), a, 0.038, 1.5)
        rod(gun, paint, a, b, 0.073, 0.446)
        rod(gun, ink, b, tip, 0.043, 0.29)
        rod(gun, lamp, tip, V(0, 0, -0.242), 0.005)
        rod(gun, lamp, V(0.041, k * 0.41, 0.187), V(0.028, k * 0.676, 0.119), 0.011)
      }
      rock(gun, lamp, 0, 0, 0.136, 0.044, 0.098, 0.053)
    } else if (heavy) {
      cyl(gun, midnight, 0, 0, 0.13, 0.173, 0.361, 1, 10, Math.PI / 2)
      for (let j = 0; j < (s > 0 ? 5 : 1); j++) {
        let a = (tau * j) / 5,
          r = s > 0 ? 0.085 : 0,
          x = r * Math.sin(a),
          y = r * Math.cos(a)
        cyl(gun, steel, x, y, 0.457, r ? 0.041 : 0.133, 0.53, 1, 10, Math.PI / 2)
        cyl(gun, ink, x, y, 0.725, r ? 0.031 : 0.102, 0.017, 1, 10, Math.PI / 2)
      }
      cyl(gun, accent, 0, 0, 0.596, 0.153, 0.074, 1, 10, Math.PI / 2)
    } else if (!archer) {
      if (shade && s < 0) rod(gun, lamp, V(0, 0, 0.071), V(0, 0.067, 0.613), 0.07, 0.012, 4)
      else {
        plate(gun, ink, 0, 0.075, 0.121, 0.106, 0.141, 0.463)
        plate(gun, steel, 0, 0.128, 0.134, 0.117, 0.065, 0.337)
        cyl(gun, ink, 0, 0.06, 0.372, 0.049, shade ? 0.663 : 0.179, 1, 10, Math.PI / 2)
        plate(gun, accent, 0, 0.06, 0.276, 0.125, 0.107, 0.104)
        if (shade) cyl(gun, steel, 0, 0.197, 0.143, 0.057, 0.231, 1, 10, Math.PI / 2)
      }
    }
    bake(gun)
  }
  if (shade || archer)
    for (let i = 0; i < 3; i++)
      cyl(
        body,
        shade ? '#357486' : accent,
        0,
        0.676 + i * 0.043,
        0.037,
        0.244,
        0.076,
        0.97,
        12,
        -0.16,
        0,
        (i - 1) * 0.086,
      )
  bake(head)
  bake(body)
  const model = { root, body, head, legs, knees, arms, fore, guns, id, tails }
  pose(model, 0)
  return model
}
export function pose(m, t, walk = 0, fire = 0, air = 0, swap = false) {
  const step = t * 11.4,
    bob = Math.sin(2.7 * t) * 0.012,
    heavy = m.id === 3
  m.body.position.y = 1.11 + bob + walk * 0.038 * Math.abs(Math.cos(step))
  m.body.rotation.set(
    0.19 * walk + 0.044 * fire,
    Math.cos(step) * 0.106 * walk * (1 - fire),
    0.023 * Math.sin(t * 1.1),
  )
  m.head.rotation.y = Math.sin(t * 1.4) * 0.124 * (1 - fire)
  m.head.rotation.x = -0.12 * walk + 0.048 * Math.cos(t)
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      a = s * Math.sin(step) * walk
    m.legs[i].rotation.x = 0.597 * a - air * (i ? 0.585 : -0.226) - walk * 0.17
    m.knees[i].rotation.x =
      0.063 + Math.max(0, s * Math.cos(step)) * 0.785 * walk + air * (i ? 0.744 : 0.377)
    let up = fire && (m.id !== 3 || swap === !i)
    m.arms[i].rotation.z = s * (heavy ? 0.278 : 0.169) + 0.082 * a
    m.arms[i].rotation.x = up ? -1.27 : 0.43 * a + 0.061 + bob
    m.fore[i].rotation.x = up ? -0.25 : -0.258 - 0.322 * walk
    m.guns[i].rotation.x = m.id === 1 ? (up ? 1.48 : 0) : up ? 1.48 : heavy ? 0.86 : 1.35
    if (m.tails[i])
      m.tails[i].rotation.set(
        0.077 * Math.sin(t * 4 + i) + 0.46 * walk,
        0,
        s * 0.228 + 0.135 * Math.sin(t * 3 + i),
      )
  }
}
