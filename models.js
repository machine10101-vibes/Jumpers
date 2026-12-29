import { pose } from './motion.js'
export { pose }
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
  ball = new T.IcosahedronGeometry(1, 2)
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
        : new T.MeshPhongMaterial({ color, shininess: 36, specular: 0x242433 }),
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
    shininess: 38,
    specular: 0x181824,
  }),
  basic = new T.MeshBasicMaterial({ vertexColors: true })
// Tight diffuse bands and a cool edge light for the painted metal silhouettes.
phong.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
 vec3 viewDir=normalize(vViewPosition);
 float facing=max(0.,dot(normal,viewDir));
 vec3 refl=reflect(-viewDir,normal);
 float gloss=dot(refl,normalize(vec3(-.48,.78,.35)));
 float key=dot(normal,normalize(vec3(.55,.81,.36)));
 float lightBand=.52+.25*smoothstep(-.21,-.05,key)+.23*smoothstep(.38,.51,key);
 vec3 enamel=diffuseColor.rgb;
 vec3 edge=vec3(.16,.43,.65)*pow(1.-facing,3.6)*(.31+.69*smoothstep(-.53,.57,normal.y));
 float strip=smoothstep(.26,.34,refl.y)-smoothstep(.44,.49,refl.y);
 vec3 spec=vec3(.14,.18,.255)*smoothstep(.83,.957,gloss)+vec3(.62,.68,.71)*smoothstep(.972,.991,gloss);
 vec3 bounce=(.013+.126*enamel)*vec3(.54,.86,1.)*smoothstep(-.1,.74,refl.y);
 float rimFilm=smoothstep(.55,.95,1.-facing);
 vec3 edgeTint=mix(vec3(.042,.12,.23),vec3(.34,.23,.11),smoothstep(-.25,.8,normal.y));
 float sheen=smoothstep(.925,.995,dot(refl,normalize(vec3(.67,.33,.75))));
 outgoingLight=outgoingLight*lightBand+edge+spec+bounce+strip*(.018+.085*enamel)
  +rimFilm*edgeTint+vec3(.12,.145,.19)*sheen;
 #include <opaque_fragment>`,
  )
}
export function dispose(p) {
  p.traverse((o) => {
    if (o.isLight) o.shadow?.dispose()
    if (o.isInstancedMesh) o.dispose()
    if (o.geometry?.userData.baked) o.geometry.dispose()
    if (o.material?.userData.temp) o.material.dispose()
  })
  p.removeFromParent()
}

// A shared sculpted rig. Each cross section is [height, half width, depth, forward offset].
export function shellPart(parent, color, profile, n = 28) {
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
const suits = [
  '#ff9a19',
  '#ed2449',
  '#3b82bd',
  '#f8ae2d',
  '#31cecb',
  '#ccff23',
  '#f92b89',
  '#ff6e1f',
  '#7741ff',
]
export const plasma = [
  '!#ffdc74',
  '!#95faff',
  '!#56ffdd',
  '!#ffc167',
  '!#46fff5',
  '!#68cdff',
  '!#ff54bb',
  '!#ffbc40',
  '!#ac86ff',
]
export function pilot(id, alt = false) {
  const heavy = id === 3,
    archer = id === 1,
    shade = id === 2
  const paint = alt ? bone : suits[id],
    accent = alt
      ? suits[id]
      : [
          '#ff5228',
          '#51194b',
          '#6a3635',
          '#ba3e1b',
          '#e6f5ff',
          '#233b72',
          '#662175',
          '#962236',
          '#84acff',
        ][id]
  const lamp = id >= 4 ? plasma[id] : shade ? '!#68ffdf' : archer ? '!#bbf9ff' : '!#fff4a4'
  const root = group(),
    rig = group(root, 0, 1.11, 0),
    body = group(rig),
    head = group(body, 0, 0.727, 0.025)
  const arms = [],
    fore = [],
    guns = [],
    legs = [],
    knees = [],
    feet = [],
    tails = []
  body.scale.x = [0.94, 0.86, 0.94, 1.46, 0.84, 1.08, 0.82, 1.26, 0.89][id]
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
  if (id >= 4) regalia(id, body, head, paint, accent, lamp)
  else if (id === 0) {
    cyl(head, ink, 0, 0.019, 0, 0.173, 0.085, 1.16, 20)
    // The visor stays luminous in the dark hangar and on the shadowed side of a slope.
    const visor = new T.ShaderMaterial({
      vertexShader: `varying vec3 N;varying vec3 view;void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);view=-p.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 N;varying vec3 view;void main(){
 vec3 n=normalize(N);
 vec3 ref=reflect(-normalize(view),n);
 float y=n.y+.18*n.x+.054*sin(6.*n.x+n.z);
 float sun=dot(n,normalize(vec3(-.38,.58,.83)));
 float edge=1.-clamp(dot(n,normalize(view)),0.,1.);
 vec3 c=mix(vec3(.051,.063,.13),vec3(.96,.43,.12),smoothstep(-.44,-.39,y));
 c=mix(c,vec3(.99,.78,.39),smoothstep(.08,.28,y));
 c=mix(c,vec3(.044,.052,.094),.86*(1.-smoothstep(.166,.211,abs(y-.036))));
 c+=vec3(.64,.93,1.)*(1.-smoothstep(.012,.024,abs(y-.029)))*smoothstep(.1,.37,abs(n.x));
 c=mix(c,vec3(1.,.997,.94),smoothstep(.41,.44,y));
 c*=.75+.24*smoothstep(-.64,.62,n.y);
 c+=pow(edge,2.8)*vec3(.33,.51,.69)+vec3(.19,.12,.08)*smoothstep(.89,.97,sun);
 c+=vec3(.31)*smoothstep(.985,.996,sun);
 c+=.12*smoothstep(.94,.98,cos(12.*ref.x))*smoothstep(.21,.3,y)*(1.-smoothstep(.31,.39,y));
 gl_FragColor=vec4(c,1.);}`,
    })
    visor.userData.temp = true
    const glass = group(head)
    mesh(
      glass,
      cached('dome', () => new T.SphereGeometry(1, 64, 44)),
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
  // Raised flanges wrap the breastplate and join the rear power cells.
  for (const s of sides) {
    rod(body, accent, V(0.08 * s, 0.424, 0.174), V(0.245 * s, 0.582, 0.125), 0.028, 0.72)
    rod(body, lamp, V(0.087 * s, 0.461, 0.19), V(0.168 * s, 0.546, 0.176), 0.011, 0.46)
    rod(body, ink, V(0.224 * s, 0.429, -0.19), V(0.182 * s, 0.645, -0.253), 0.042, 1.13)
    rod(body, steel, V(0.177 * s, 0.614, -0.267), V(0.142 * s, 0.673, -0.149), 0.039, 1.04)
    plate(body, paint, 0.173 * s, 0.227, -0.126, 0.107, 0.112, 0.134, 0, 0.41 * s, -0.28 * s)
    if (!heavy && !archer && !shade) {
      cyl(head, ink, 0.265 * s, 0.137, 0.002, 0.041, 0.014, 1, 12, 0, 0, Math.PI / 2)
      cyl(head, lamp, 0.274 * s, 0.137, 0.002, 0.025, 0.016, 1, 12, 0, 0, Math.PI / 2)
    }
  }
  // Split capacitor pack and harness.
  plate(body, ink, 0, 0.441, -0.206, 0.408, 0.411, 0.194)
  plate(body, shade ? accent : paint, 0, 0.459, -0.305, 0.287, 0.313, 0.091)
  plate(body, ink, 0, 0.434, -0.355, 0.163, 0.174, 0.033)
  for (let i = 0; i < 3; i++)
    for (const s of sides)
      box(
        body,
        i === 0 ? steel : lamp,
        s * 0.037,
        0.397 + i * 0.042,
        -0.384,
        0.079,
        0.016,
        0.017,
        0,
        0,
        s * 0.4,
      )
  plate(body, accent, 0, 0.586, -0.355, 0.194, 0.024, 0.026)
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
    if (shade || archer || id === 6 || id === 8) {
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
      rod(tail, lamp, V(s * 0.098, -0.317, -0.166), V(s * 0.072, -0.63, -0.216), 0.012, 0.51, 4)
      bake(tail)
    }
    if (heavy) {
      plate(body, accent, s * 0.34, 0.512, -0.19, 0.293, 0.74, 0.331)
      plate(body, paint, s * 0.34, 0.813, -0.19, 0.31, 0.19, 0.35)
      for (let j = 0; j < 4; j++)
        box(body, ink, s * 0.345, 0.37 + 0.075 * j, -0.359, 0.182, 0.04, 0.024)
    }
    let hip = group(rig, s * (heavy ? 0.236 : 0.12), 0, 0),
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
    plate(knee, midnight, 0, -0.237, -0.137, 0.078, 0.211, 0.036, 0.135)
    box(knee, lamp, 0, -0.213, -0.158, 0.024, 0.111, 0.011, 0.135)
    cyl(knee, steel, 0, -0.414, -0.05, 0.094, 0.032, 1, 12)
    const foot = group(knee, 0, -0.49, -0.05)
    feet.push(foot)
    plate(foot, accent, 0, -0.003, -0.098, 0.141, 0.068, 0.045)
    plate(foot, ink, 0, 0.01, 0.063, 0.183, 0.164, 0.314, -0.05)
    plate(foot, steel, 0, -0.02, 0.162, 0.18, 0.084, 0.152)
    plate(foot, ink, 0, -0.066, 0.072, 0.19, 0.043, 0.348)
    for (let k = 0; k < 4; k++)
      box(foot, steel, s * 0.089, -0.059, 0.004 + 0.061 * k, 0.026, 0.041, 0.028)
    plate(foot, paint, 0, 0.032, 0.166, 0.175, 0.043, 0.107, -0.13)
    bake(foot)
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
    cyl(upper, midnight, 0.119 * s, 0.007, 0, 0.069, 0.039, 1, 12, 0, 0, Math.PI / 2)
    cyl(upper, accent, 0.14 * s, 0.007, 0, 0.042, 0.012, 1, 12, 0, 0, Math.PI / 2)
    rod(upper, steel, V(0, -0.069, -0.112), V(0.03 * s, -0.251, -0.108), 0.022, 0.52)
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
      for (let j = 0; j < 3; j++)
        box(elbow, ink, 0.145 * s, -0.1 - j * 0.068, 0.02, 0.017, 0.032, 0.202)
    }
    if (id === 7 || id === 5) {
      plate(upper, accent, s * 0.044, 0, 0, 0.337, 0.31, 0.355, 0, 0, -s * 0.35)
      plate(upper, paint, s * 0.064, 0.08, 0, 0.336, 0.178, 0.394, 0, 0, -s * 0.35)
      plate(elbow, midnight, 0, -0.16, 0, 0.256, 0.318, 0.264)
      cyl(elbow, paint, 0, -0.2, 0, 0.154, 0.12, 1, 8)
      cyl(elbow, lamp, 0, -0.248, 0, 0.159, 0.024, 1, 8)
      hip.scale.x = id === 7 ? 1.33 : 1.1
      hip.position.x *= 1.34
      plate(knee, accent, 0, -0.159, 0.083, 0.204, 0.38, 0.132)
    } else if (id >= 4) {
      rock(upper, accent, s * 0.046, 0.04, -0.045, 0.129, 0.115, 0.247, 0.37, 0, -s * 0.3)
      rod(knee, lamp, V(s * 0.088, -0.138, 0.047), V(s * 0.067, -0.349, -0.022), 0.017, 0.31)
      rod(elbow, lamp, V(s * 0.087, -0.031, 0.031), V(s * 0.06, -0.244, 0.051), 0.014, 0.4)
    }
    const armorDepth = heavy ? 0.2 : id === 5 || id === 7 ? 0.164 : 0.112
    box(knee, ink, 0, -0.203, armorDepth, 0.127, 0.142, 0.024, -0.11)
    for (let j = 0; j < 3; j++) {
      box(
        knee,
        j === 0 ? lamp : steel,
        0,
        -0.156 - j * 0.042,
        armorDepth + 0.016 - j * 0.004,
        0.099 - j * 0.019,
        0.014,
        0.015,
        -0.11,
      )
      box(
        upper,
        j === 0 ? lamp : steel,
        s * 0.068,
        0.041 - j * 0.038,
        id === 5 || id === 7 ? 0.203 : heavy ? 0.163 : 0.131,
        0.089,
        0.016,
        0.024,
        0,
        0,
        -s * 0.29,
      )
    }
    cyl(hip, accent, 0, -0.328, 0.047, 0.112, 0.035, 1, 12)
    cyl(elbow, steel, 0, -0.296, 0.035, 0.082, 0.023, 1, 16)
    bake(knee)
    bake(hip)
    bake(upper)
    bake(elbow)
    if (id >= 4) weapon(id, gun, s, paint, accent, lamp)
    else if (archer && s === 1) {
      for (let k of sides) {
        let a = V(0, k * 0.41, 0.18),
          b = V(0, k * 0.681, 0.109),
          tip = V(0, k * 0.901, -0.07)
        rod(gun, midnight, V(), a, 0.038, 1.5)
        rod(gun, paint, a, b, 0.073, 0.446)
        rod(gun, ink, b, tip, 0.043, 0.29)
        const string = group(gun, ...tip.toArray())
        rod(string, lamp, V(), V(0, -k * 0.901, -0.172), 0.005)
        gun.userData.strings ??= []
        gun.userData.strings.push(string)
        rod(gun, lamp, V(0.041, k * 0.41, 0.187), V(0.028, k * 0.676, 0.119), 0.011)
      }
      const arrow = (gun.userData.arrow = group(gun))
      rod(arrow, lamp, V(), V(0, 0, 1.06), 0.013)
      rod(arrow, '!#fffef1', V(0, 0, 1.03), V(0, 0, 1.32), 0.064, 0.01, 4)
      for (const k of sides)
        rod(arrow, lamp, V(0, 0.071 * k, 0.025), V(0, 0, 0.237), 0.032, 0.21, 4)
      for (let k of sides) rod(arrow, paint, V(k * 0.072, 0, 0.031), V(0, 0, 0.27), 0.029, 0.01, 4)
      cyl(arrow, steel, 0, 0, 1.019, 0.033, 0.065, 1, 12, Math.PI / 2)
      bake(arrow)
      arrow.visible = false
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
    hardpoints(gun, id, s, paint, accent, lamp)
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
  trimSuit(body, head, id, paint, accent, lamp)
  bake(head)
  bake(body)
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  const model = { root, rig, body, head, legs, knees, feet, arms, fore, guns, id, tails }
  pose(model, 0)
  return model
}
// Each helmet has a distinctive faceplate and silhouette. The spines and vanes
// are part of the suit, so they turn with the torso in third person.
function regalia(id, b, h, c, a, l) {
  const gold = '#f6b844'
  shellPart(
    h,
    ink,
    [
      [-0.013, 0.104, 0.107, 0.064],
      [0.1, 0.192, 0.182, 0.065],
      [0.244, 0.219, 0.222, 0.003],
      [0.366, 0.163, 0.172, -0.039],
      [0.4, 0.059, 0.096, -0.056],
    ],
    18,
  )
  if (id === 4) {
    shellPart(h, a, [
      [0.21, 0.23, 0.247],
      [0.32, 0.225, 0.221, -0.015],
      [0.409, 0.138, 0.162, -0.068],
      [0.444, 0.037, 0.086, -0.115],
    ])
    rock(h, c, 0, 0.295, 0.088, 0.059, 0.176, 0.228, 0.32)
    for (const s of sides) {
      rod(h, l, V(0.009 * s, 0.09, 0.254), V(0.186 * s, 0.2, 0.18), 0.016, 1.5)
      rod(h, c, V(s * 0.195, 0.144, 0.023), V(s * 0.274, 0.389, -0.375), 0.078, 0.024, 4)
      rod(h, a, V(s * 0.173, 0.148, 0.148), V(s * 0.079, 0.008, 0.2), 0.06, 0.38, 4)
      for (let j = 0; j < 3; j++) {
        const start = V(s * (0.183 + j * 0.06), 0.42, -0.272),
          end = V(s * (0.37 + j * 0.207), 1.17 - j * 0.207, -0.65)
        rod(b, j === 1 ? c : a, start, end, 0.095, 0.047, 4)
        rod(b, l, start.clone().add(V(0, 0, -0.072)), end, 0.026, 0.1, 4)
      }
    }
    rock(b, l, 0, 0.516, 0.215, 0.076, 0.132, 0.039)
  } else if (id === 5) {
    orb(h, c, 0, 0.265, -0.083, 0.262, 0.245, 0.245)
    plate(h, a, 0, 0.19, 0.157, 0.459, 0.223, 0.194, 0.084)
    plate(h, ink, 0, 0.177, 0.245, 0.415, 0.167, 0.09)
    for (let j = -2; j <= 2; j++)
      plate(h, l, j * 0.063, 0.174, 0.295, 0.034, 0.094 - 0.016 * Math.abs(j), 0.018, 0.1, 0, -0.21)
    cyl(h, steel, 0, 0.054, 0.209, 0.111, 0.143, 0.74, 8, 1.58)
    for (const s of sides) {
      rod(h, midnight, V(s * 0.19, 0.21, -0.017), V(s * 0.32, 0.47, -0.15), 0.055, 0.47)
      orb(h, l, s * 0.32, 0.47, -0.15, 0.027, 0.027, 0.027)
      cyl(b, a, s * 0.224, 0.473, -0.407, 0.134, 0.733, 1, 12, 0.23)
      for (let k = 0; k < 3; k++)
        cyl(
          b,
          k === 1 ? c : l,
          s * 0.224,
          0.33 + 0.11 * k,
          -0.443 + 0.024 * k,
          0.141,
          0.065,
          1,
          12,
          0.23,
        )
      cyl(b, ink, s * 0.224, 0.113, -0.488, 0.159, 0.223, 0.66, 12, 0.23)
      cyl(b, l, s * 0.224, 0.001, -0.518, 0.132, 0.041, 1, 12, 0.23)
    }
  } else if (id === 6) {
    rock(h, c, 0, 0.278, -0.007, 0.244, 0.181, 0.262)
    for (const s of sides) {
      const base = V(s * 0.129, 0.257, -0.025),
        tip = V(0.334 * s, 0.61, -0.138)
      rod(h, a, base, tip, 0.127, 0.08, 4)
      rod(h, l, base.clone().add(V(0, 0, 0.113)), tip, 0.045, 0.04, 4)
      rod(h, c, V(0.203 * s, 0.232, 0.126), V(0.04 * s, 0.033, 0.213), 0.052, 0.51, 4)
      rock(h, l, 0.091 * s, 0.147, 0.238, 0.093, 0.024, 0.019, 0, 0.4 * s, 0.44 * s)
      for (let j = 0; j < 3; j++)
        rod(
          b,
          j === 1 ? l : a,
          V(0.154 * s, 0.546, -0.208),
          V(s * (0.424 + 0.123 * j), 0.089 - 0.142 * j, -0.583),
          0.082,
          0.079,
          4,
        )
    }
    for (let j = 0; j < 3; j++)
      cyl(b, j === 1 ? c : a, 0, 0.676 + j * 0.036, 0, 0.276, 0.079, 1, 14, 0.12, 0, j * 0.09)
  } else if (id === 7) {
    cyl(h, a, 0, 0.211, -0.024, 0.258, 0.317, 0.91, 10)
    cyl(h, gold, 0, 0.319, -0.013, 0.267, 0.065, 0.844, 10)
    plate(h, ink, 0, 0.183, 0.18, 0.386, 0.203, 0.192)
    plate(h, l, 0, 0.217, 0.284, 0.346, 0.04, 0.025)
    for (let j = -2; j <= 2; j++) box(h, gold, 0.056 * j, 0.106, 0.281, 0.022, 0.129, 0.023)
    for (let j = 0; j < 8; j++)
      rock(h, j === 0 ? l : c, 0, 0.389 - 0.019 * j, 0.128 - 0.071 * j, 0.048, 0.205, 0.103, -0.41)
    for (const s of sides) {
      rod(h, gold, V(0.193 * s, 0.15, -0.02), V(0.392 * s, 0.307, 0.037), 0.091, 0.63)
      rod(h, gold, V(0.392 * s, 0.307, 0.037), V(0.363 * s, 0.52, 0.095), 0.061, 0.041)
      for (let j = 0; j < 4; j++)
        plate(
          b,
          j === 3 ? gold : a,
          s * 0.211,
          0.268 - 0.089 * j,
          0.006,
          0.214,
          0.113,
          0.36,
          0,
          0,
          s * 0.2,
        )
      cyl(b, a, s * 0.229, 0.548, -0.34, 0.117, 0.567, 1, 8)
      cyl(b, l, s * 0.229, 0.818, -0.34, 0.077, 0.06)
    }
  } else {
    orb(h, midnight, 0, 0.195, -0.021, 0.242, 0.254, 0.251)
    for (let j = 0; j < 3; j++)
      hoop(h, j === 0 ? l : c, 0, 0.141 + j * 0.089, 0, 0.239 - j * 0.004, 0.062, 1.43, 0, 0.18)
    orb(h, ink, 0, 0.175, 0.188, 0.168, 0.176, 0.11)
    hoop(h, l, 0, 0.195, 0.275, 0.09, 0.143)
    rock(h, '!#fff7f6', 0, 0.197, 0.308, 0.034, 0.061, 0.032)
    hoop(b, a, 0, 0.918, -0.271, 0.43, 0.047, 0.05)
    hoop(b, l, 0, 0.918, -0.271, 0.391, 0.023, 0.05)
    for (let j = 0; j < 9; j++) {
      const t = (tau * j) / 9
      rock(
        b,
        j % 2 ? l : c,
        0.463 * Math.sin(t),
        0.918 + 0.463 * Math.cos(t),
        -0.274,
        0.038,
        0.113,
        0.064,
        0.067,
        0,
        -t,
      )
    }
    for (let j = 0; j < 4; j++)
      cyl(b, j % 2 ? c : midnight, 0, 0.051 - j * 0.096, 0, 0.283 + j * 0.041, 0.121, 0.868, 12)
  }
}

function weapon(id, g, s, c, a, l) {
  const light = '!#fffce3',
    gold = '#ffca58',
    front = Math.PI / 2
  if (id === 4 && s < 0) {
    rod(g, midnight, V(0, 0, -0.976), V(0, 0, 1.01), 0.036)
    for (let z of [-0.924, -0.248, 0.264, 0.809, 0.933])
      cyl(g, c, 0, 0, z, 0.051, 0.086, 1, 10, front)
    rod(g, a, V(0, 0, -0.919), V(0, 0, -1.226), 0.072, 0.026, 5)
    for (let k of sides) {
      let v = V(0, 0.151 * k, 1.182)
      rod(g, a, V(0, 0, 0.93), v, 0.059, 0.5, 4)
      rod(g, l, v, V(0, 0, 1.87), 0.042, 0.03, 4)
    }
    rock(g, l, 0, 0, 1.286, 0.056, 0.142, 0.557)
    rod(g, light, V(0.039, 0, 0.943), V(0.006, 0, 1.876), 0.022, 0.001, 5)
  } else if (id === 5 && s < 0) {
    cyl(g, midnight, 0, 0, 0.274, 0.259, 1.064, 1, 16, front)
    for (let [z, r, col] of [
      [-0.24, 0.225, c],
      [-0.169, 0.284, a],
      [0.19, 0.256, l],
      [0.274, 0.304, c],
      [0.67, 0.279, a],
      [0.778, 0.261, l],
      [0.815, 0.203, ink],
    ]) {
      cyl(g, col, 0, 0, z, r, 0.084, 1, 16, front)
    }
    for (let j = 0; j < 8; j++) {
      let t = (tau * j) / 8
      plate(
        g,
        j % 2 ? a : c,
        0.254 * Math.sin(t),
        0.254 * Math.cos(t),
        0.485,
        0.129,
        0.09,
        0.381,
        0,
        0,
        -t,
      )
    }
    orb(g, l, 0, 0, 0.854, 0.127, 0.127, 0.042)
    orb(g, light, 0, 0, 0.89, 0.068, 0.068, 0.022)
  } else if (id === 6) {
    rod(g, ink, V(0, 0, -0.203), V(0, 0, 0.259), 0.041)
    rod(g, a, V(0, -0.232, 0.18), V(0, 0.186, 0.11), 0.064, 0.85, 5)
    const tip = V(s * 0.131, 0.16, 1.04)
    rod(g, c, V(0, 0, 0.119), tip, 0.114, 0.034, 4)
    rod(g, l, V(0, 0.082, 0.13), tip, 0.053, 0.12, 4)
    rod(g, light, V(0.053 * s, 0.053, 0.13), tip, 0.019, 0.01, 4)
    rock(g, l, 0, 0, -0.217, 0.036, 0.043, 0.076)
  } else if (id === 7 && s < 0) {
    rod(g, ink, V(0, 0, -0.25), V(0, 0, 0.731), 0.06)
    for (let z of [-0.217, 0.183, 0.451]) cyl(g, gold, 0, 0, z, 0.081, 0.064, 1, 8, front)
    plate(g, a, 0, 0, 0.812, 0.424, 0.785, 0.391)
    for (let k of sides) {
      plate(g, c, 0, 0.308 * k, 0.816, 0.477, 0.22, 0.463)
      plate(g, l, 0, 0.387 * k, 0.816, 0.485, 0.04, 0.467)
      plate(g, steel, 0, 0.44 * k, 0.816, 0.496, 0.085, 0.472)
    }
    cyl(g, gold, 0, 0, 0.993, 0.149, 0.081, 1, 6, front)
    cyl(g, l, 0, 0, 1.041, 0.102, 0.026, 1, 6, front)
  } else if (id === 7) {
    for (const [z, col, w, h] of [
      [0.077, gold, 0.395, 0.647],
      [0.132, c, 0.359, 0.584],
      [0.177, a, 0.313, 0.516],
    ]) {
      const m = cyl(g, col, 0, 0.129, z, w, 0.079, 1, 6, front)
      m.scale.z = h
    }
    hoop(g, gold, 0, 0.134, 0.231, 0.21, 0.146)
    rock(g, l, 0, 0.13, 0.249, 0.106, 0.31, 0.074)
  } else if (id === 8) {
    for (let j = 0; j < 2; j++)
      hoop(g, j ? l : a, 0, 0, 0.297, 0.235 + j * 0.045, 0.051, 0.342 * s, j * 0.403 * s)
    orb(g, l, 0, 0, 0.283, 0.128, 0.128, 0.128)
    rock(g, light, 0, 0, 0.287, 0.048, 0.185, 0.156)
    for (let j = 0; j < 6; j++) {
      let t = (tau * j) / 6
      rock(g, c, 0.253 * Math.sin(t), 0.253 * Math.cos(t), 0.313, 0.043, 0.096, 0.064, 0, 0, -t)
    }
  }
}
// Seam piping and hardpoints live on the original joints. Bake them with
// the underlying plates so they do not cost a draw call per fastener.
function trimSuit(body, head, id, paint, accent, lamp) {
  const alloy = '#a8bcd1',
    front = Math.PI / 2
  for (const s of sides) {
    const p = V(0.024 * s, 0.46, 0.219),
      q = V(0.229 * s, 0.601, 0.156)
    rod(body, ink, p, q, 0.031, 0.65, 5)
    rod(body, alloy, p.add(V(0, 0.012, 0.019)), q.add(V(0, 0.013, 0.012)), 0.009, 0.62)
    rod(body, lamp, V(0.053 * s, 0.488, 0.237), V(0.14 * s, 0.549, 0.206), 0.008, 0.68)
    for (let j = 0; j < 3; j++) {
      const y = 0.15 + j * 0.049
      rod(
        body,
        j === 1 ? accent : steel,
        V(0.019 * s, y, 0.159),
        V(0.151 * s, y + 0.033, 0.099),
        0.018,
        0.74,
        5,
      )
      box(body, j === 1 ? lamp : alloy, s * 0.19, 0.342 + 0.056 * j, -0.371, 0.071, 0.012, 0.011)
    }
    cyl(body, ink, s * 0.194, 0.246, -0.282, 0.082, 0.028, 1, 16)
    cyl(body, alloy, s * 0.194, 0.503, -0.282, 0.094, 0.024, 1, 16)
    cyl(body, steel, s * 0.18, 0.434, -0.391, 0.029, 0.017, 1, 8, front)
    // Each helmet retains its original role silhouette.
    if (id === 0) {
      rod(head, paint, V(0.208 * s, 0.038, 0.069), V(0.15 * s, 0.023, 0.178), 0.035, 1, 6)
      rod(head, steel, V(0.16 * s, 0.028, 0.164), V(0.044 * s, 0.008, 0.206), 0.027, 1, 6)
      cyl(head, ink, 0.251 * s, 0.146, 0.014, 0.097, 0.043, 1, 16, 0, 0, front)
      cyl(head, lamp, 0.276 * s, 0.146, 0.014, 0.05, 0.013, 1, 12, 0, 0, front)
    } else if (id === 1) {
      for (let k = 0; k < 3; k++)
        rod(
          head,
          k === 1 ? lamp : accent,
          V(0.137 * s, 0.13 + 0.039 * k, 0.24),
          V(0.194 * s, 0.158 + 0.04 * k, 0.147),
          0.012,
          0.57,
        )
    } else if (id === 2) {
      rod(head, '#eaa448', V(0.079 * s, 0.323, 0.223), V(0.21 * s, 0.307, 0.134), 0.014, 0.63)
      rod(head, alloy, V(0.038 * s, 0.063, 0.191), V(0.167 * s, 0.139, 0.125), 0.019, 0.7)
      box(head, '!#78f3df', s * 0.082, 0.174, 0.193, 0.085, 0.011, 0.025, 0, s * 0.34, s * 0.1)
    } else if (id === 3) {
      plate(head, steel, s * 0.16, 0.162, 0.223, 0.063, 0.148, 0.037)
      for (let k = 0; k < 3; k++)
        box(head, lamp, s * 0.16, 0.123 + k * 0.039, 0.245, 0.041, 0.012, 0.012)
    } else if (id === 4) {
      rod(head, alloy, V(0.126 * s, 0.2, 0.205), V(0.199 * s, 0.391, -0.195), 0.027, 0.02, 4)
      rod(body, lamp, V(0.07 * s, 0.677, -0.251), V(0.328 * s, 0.936, -0.493), 0.026, 0.03, 4)
    } else if (id === 5) {
      cyl(head, accent, s * 0.23, 0.19, 0.052, 0.084, 0.09, 1, 12, 0, 0, front)
      cyl(head, lamp, s * 0.277, 0.19, 0.052, 0.048, 0.012, 1, 8, 0, 0, front)
    } else if (id === 6) {
      rod(head, lamp, V(0.067 * s, 0.079, 0.248), V(0.184 * s, 0.052, 0.192), 0.008, 0.05)
      rod(head, alloy, V(0.085 * s, 0.264, 0.184), V(0.193 * s, 0.339, 0.085), 0.021, 0.06, 4)
    } else if (id === 7) {
      for (let j = 0; j < 3; j++)
        box(
          head,
          '#ffc560',
          (0.034 + j * 0.047) * s,
          0.11,
          0.281,
          0.019,
          0.115,
          0.021,
          0,
          0,
          -s * 0.19,
        )
      rod(head, alloy, V(0.176 * s, 0.273, 0.266), V(0.246 * s, 0.398, 0.129), 0.031, 0.08, 4)
    } else {
      for (let j = 0; j < 4; j++) {
        const t = s * (0.42 + j * 0.54)
        rock(
          body,
          lamp,
          0.429 * Math.sin(t),
          0.918 + 0.429 * Math.cos(t),
          -0.27,
          0.024,
          0.057,
          0.026,
          0,
          0,
          -t,
        )
      }
    }
  }
  cyl(body, ink, 0, 0.491, 0.227, 0.071, 0.039, 1, 6, front)
  cyl(body, lamp, 0, 0.491, 0.251, 0.042, 0.018, 1, 3 + id, front)
  cyl(body, alloy, 0, 0.49, -0.398, 0.091, 0.033, 1, 8, front)
  cyl(body, ink, 0, 0.49, -0.423, 0.07, 0.021, 1, 8, front)
  cyl(body, lamp, 0, 0.49, -0.438, 0.047, 0.013, 1, 3 + id, front)
}
function hardpoints(g, id, s, paint, accent, lamp) {
  const front = Math.PI / 2,
    alloy = '#9eadc5'
  if (id === 0 || (id === 2 && s > 0)) {
    const z = id === 0 ? 0.465 : 0.71
    cyl(g, steel, 0, 0.06, z - 0.025, 0.061, 0.064, 1, 16, front)
    cyl(g, ink, 0, 0.06, z + 0.009, 0.039, 0.009, 1, 16, front)
    cyl(g, lamp, 0, 0.06, z + 0.016, 0.019, 0.006, 1, 12, front)
    plate(g, paint, 0, 0.128, 0.027, 0.13, 0.048, 0.226)
    for (let k = 0; k < 5; k++)
      box(g, k === 4 ? lamp : ink, 0, 0.148, -0.041 + 0.032 * k, 0.137, 0.014, 0.014, 0.14)
    plate(g, midnight, 0, -0.061, -0.023, 0.09, 0.209, 0.114, 0.17)
    rod(g, alloy, V(0, -0.092, 0.029), V(0, 0.005, 0.154), 0.013)
  } else if (id === 1 && s > 0) {
    for (let k of sides) {
      cyl(g, steel, 0, 0.688 * k, 0.097, 0.079, 0.082, 1, 16, 0, 0, front)
      cyl(g, lamp, 0, 0.688 * k, 0.097, 0.038, 0.099, 1, 8, 0, 0, front)
      rod(g, accent, V(0, 0.662 * k, 0.124), V(0, 0.378 * k, 0.282), 0.026, 0.42, 5)
      rod(g, alloy, V(0, 0.378 * k, 0.282), V(0, 0.201 * k, 0.107), 0.019, 0.52, 5)
    }
    hoop(g, paint, 0.064, 0.087, 0.113, 0.067, 0.139)
  } else if (id === 2) {
    for (let k of sides)
      rod(g, alloy, V(k * 0.047, 0.009, 0.073), V(0, 0.069, 0.575), 0.018, 0.055, 4)
    rod(g, accent, V(0, -0.118, 0.067), V(0, 0.14, 0.034), 0.041, 0.66, 5)
  } else if (id === 3 || (id === 5 && s < 0)) {
    const r = id === 5 ? 0.27 : 0.17
    for (let j = 0; j < 8; j++) {
      const t = (j * tau) / 8
      box(
        g,
        j % 2 ? paint : steel,
        r * Math.sin(t),
        r * Math.cos(t),
        0.092,
        0.057,
        0.055,
        0.204,
        0,
        0,
        -t,
      )
      box(
        g,
        lamp,
        r * 1.09 * Math.sin(t),
        r * 1.09 * Math.cos(t),
        0.079,
        0.013,
        0.019,
        0.093,
        0,
        0,
        -t,
      )
    }
    for (const z of id === 5 ? [0.72, 0.874] : [0.297, 0.348, 0.606]) {
      const radius = id === 5 ? (z > 0.8 ? 0.163 : 0.273) : 0.143
      hoop(g, z === 0.348 ? lamp : alloy, 0, 0, z, radius, 0.064)
    }
  } else if ((id === 4 && s < 0) || id === 6 || (id === 7 && s < 0)) {
    const radius = id === 7 ? 0.067 : 0.044
    for (let j = 0; j < 8; j++)
      cyl(g, j % 3 ? steel : accent, 0, 0, -0.176 + 0.044 * j, radius, 0.016, 1, 10, front)
    if (id === 4)
      for (const k of sides) {
        rod(g, alloy, V(0, 0.023 * k, 0.722), V(0, 0.196 * k, 1.193), 0.037, 0.53, 4)
        rod(g, paint, V(0, 0.196 * k, 1.193), V(0, 0.062 * k, 1.435), 0.031, 0.017, 4)
      }
    if (id === 6) {
      rod(g, alloy, V(-s * 0.042, -0.05, 0.19), V(s * 0.13, 0.155, 1.023), 0.023, 0.044, 4)
      cyl(g, lamp, 0, 0, 0.142, 0.045, 0.15, 1, 6, 0, 0, front)
    }
    if (id === 7)
      for (const k of sides) {
        cyl(g, ink, 0.223 * k, 0, 0.812, 0.147, 0.038, 1, 8, 0, 0, front)
        cyl(g, lamp, 0.245 * k, 0, 0.812, 0.084, 0.015, 1, 6, 0, 0, front)
        for (let j = -1; j <= 1; j++)
          box(g, alloy, 0, 0.481 * k, 0.814 + j * 0.127, 0.423, 0.033, 0.037)
      }
  } else if (id === 7 || id === 8) {
    const shield = id === 7
    for (let j = 0; j < 12; j++) {
      let t = (tau * (j + 0.5)) / 12
      let x = (shield ? 0.269 : 0.216) * Math.sin(t),
        y = (shield ? 0.13 : 0) + (shield ? 0.398 : 0.216) * Math.cos(t)
      box(
        g,
        j % 3 ? alloy : lamp,
        x,
        y,
        shield ? 0.22 : 0.319,
        0.021,
        j % 3 ? 0.045 : 0.087,
        0.034,
        0,
        0,
        -t,
      )
    }
    if (!shield) hoop(g, alloy, 0, 0, 0.325, 0.185, 0.046)
  }
}
