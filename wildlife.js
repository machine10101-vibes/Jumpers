import * as T from 'three'
import {
  V,
  sides,
  tau,
  group,
  mesh,
  shellPart,
  bake,
  rod,
  orb,
  rock,
  cyl,
  plate,
  box,
  hoop,
} from './models.js'

const { sin, cos, PI } = Math
const ink = '#15142b',
  bone = '#ffedc2',
  steel = '#9ea7cd'
const palettes = [
  // Five shell finishes per habitat, then the structural trim and luminous tissue.
  ['#b37744', '#ce602c', '#4da864', '#187977', '#a4b34a', '#ffe49e', '!#bfff59'],
  ['#e84627', '#937484', '#6a435c', '#d07022', '#47536c', '#ffb051', '!#ff5a13'],
  ['#5f8fe6', '#81dcd6', '#8768da', '#5b79a4', '#659fbd', '#dbfaff', '!#54edff'],
  ['#933acf', '#533bab', '#168288', '#b62873', '#653c85', '#eca3ff', '!#21f5e3'],
  ['#ce7441', '#b23773', '#d2932d', '#9c499b', '#cf4a46', '#fff3b9', '!#ffe55e'],
  ['#a39bce', '#82759a', '#4d5794', '#545db1', '#75a0ba', '#e2e4ff', '!#bc89ff'],
]
export function finish(mob, elite) {
  const palette = palettes[mob.stage]
  return {
    shell:
      elite === 1
        ? '#f8491a'
        : elite === 2
          ? '#1acfff'
          : palette[((mob.id % 5) + mob.type * 2) % 5],
    trim: palette[5],
    light: elite === 1 ? '!#ff9b45' : elite === 2 ? '!#83ffff' : palette[6],
    eye: elite === 2 ? '!#19dbff' : '!#ff3949',
  }
}

// Sweep a ridged, tapered blade through a quadratic curve. Flatten the
// cross section along the supplied plane so wings have a real leading edge.
function blade(p, color, a, control, b, width, normal = V(0, 0, 1), depth = 0.33) {
  const verts = [],
    idx = []
  const path = new T.QuadraticBezierCurve3(a, control, b)
  const widths = [0.32, 0.76, 1, 0.91, 0.66, 0.34, 0.014]
  widths.forEach((w, j) => {
    const t = j / (widths.length - 1),
      center = path.getPoint(t),
      tangent = path.getTangent(t)
    let edge = V().crossVectors(normal, tangent)
    if (edge.lengthSq() < 0.00001) edge.crossVectors(V(1, 0, 0), tangent)
    edge.normalize()
    const spine = V().crossVectors(tangent, edge)
    for (let k = 0; k < 6; k++) {
      const angle = (k * tau) / 6
      const v = center
        .clone()
        .addScaledVector(edge, cos(angle) * width * w)
        .addScaledVector(spine, sin(angle) * width * w * depth)
      verts.push(...v.toArray())
      if (j) {
        const i = (j - 1) * 6 + k,
          next = (j - 1) * 6 + ((k + 1) % 6)
        idx.push(i, next, i + 6, next, next + 6, i + 6)
      }
    }
  })
  for (let j = 1; j < 5; j++) idx.push(0, j + 1, j, 36, 36 + j, 37 + j)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  mesh(p, g, color)
}
const up = V(0, 1, 0),
  right = V(1, 0, 0)
function ridge(p, c, a, b, d, w, normal, depth) {
  blade(p, c.shell, a, b, d, w, normal, depth)
  const lift = (normal || V(0, 0, 1)).clone().multiplyScalar(w * (depth ?? 0.33) * 0.96)
  blade(
    p,
    c.trim,
    a.clone().addScaledVector(lift, 0.35),
    b.clone().addScaledVector(lift, 1.6),
    d,
    w * 0.16,
    normal,
    0.45,
  )
}

// Each region grows a different structure from the same socket. The larger
// versions also sit on the moving shoulders of the native guardian.
export function crest(p, stage, c, x, y, z, size, s) {
  const v = (a, b, d) => V(x + s * size * a, y + size * b, z + size * d)
  const root = v(0, 0, 0)
  if (stage === 0) {
    const fork = v(0.21, 0.36, -0.12)
    rod(p, '#643230', root, fork, size * 0.115, 0.6)
    for (let i = 0; i < 3; i++) {
      const end = v(0.78 - 0.34 * i, 0.42 + 0.26 * i, -0.28 - 0.11 * i)
      blade(p, i === 1 ? '#a9d83a' : '#278761', fork, v(0.43, 0.64, -0.02), end, 0.14 * size)
      rod(p, i === 1 ? c.light : '#f2d86c', fork, end, 0.022 * size, 0.1)
    }
    rock(p, c.trim, ...v(0.2, 0.37, 0.025).toArray(), 0.09 * size, 0.13 * size, 0.09 * size)
  } else if (stage === 1) {
    const axis = v(0.49, 0.82, -0.21).sub(root)
    for (let j = 0; j < 4; j++) {
      const a = root.clone().addScaledVector(axis, j * 0.23)
      const b = a.clone().addScaledVector(axis, 0.17)
      rod(p, j === 3 ? c.trim : ink, a, b, size * (0.24 - 0.026 * j), 0.96, 8)
      rod(p, c.light, b, b.clone().addScaledVector(axis, 0.07), size * (0.19 - 0.022 * j), 1, 8)
    }
    const end = root.clone().add(axis)
    rod(p, ink, end, end.clone().addScaledVector(axis, 0.04), 0.114 * size, 0.95, 8)
  } else if (stage === 2) {
    for (let i = 0; i < 3; i++) {
      const a = v(0.11 * i, 0, 0),
        b = v(0.16 + i * 0.25, 0.97 - i * 0.22, -0.3 + i * 0.14)
      const edge = a.clone().lerp(b, 0.68)
      rod(p, i === 1 ? c.trim : '#4586ea', a, edge, size * 0.096, 1.28, 5)
      rod(p, '#cefaff', edge, b, size * 0.123, 0.018, 5)
      rod(p, c.light, a.clone().add(V(0, 0, 0.108 * size)), b, 0.032 * size, 0.18, 4)
    }
  } else if (stage === 3) {
    const end = v(0.68, -0.45, 0.05)
    blade(p, c.trim, root, v(0.9, 1.5, -0.33), end, 0.1 * size, undefined, 0.91)
    for (let j = 0; j < 4; j++) {
      const a = v(0.69 - 0.045 * j, -0.39 - j * 0.116, 0.044)
      rock(p, c.light, ...a.toArray(), 0.059 * size, 0.081 * size, 0.062 * size)
    }
    rod(p, ink, end, v(0.55, -0.82, 0.06), size * 0.047, 0.28)
  } else if (stage === 4) {
    for (let i = 0; i < 3; i++) {
      const end = v(0.19 + i * 0.36, 0.99 - i * 0.31, -0.22)
      blade(p, i === 1 ? c.trim : '#fa7630', root, v(0.06, 0.72, 0.03), end, size * 0.154)
      rod(p, c.light, root, end, size * 0.023, 0.08)
    }
  } else {
    const center = v(0.32, 0.54, -0.08)
    rod(p, c.trim, root, center, size * 0.072, 0.5)
    hoop(p, c.trim, ...center.toArray(), 0.34 * size, 0.095)
    rock(
      p,
      c.light,
      ...v(0.32, 0.54, 0.004).toArray(),
      0.117 * size,
      0.239 * size,
      0.104 * size,
      0,
      0,
      -s * 0.26,
    )
    blade(p, c.shell, root, v(0.85, 0.06, -0.26), v(0.57, 1.03, -0.32), 0.12 * size)
  }
}

function eyes(p, c, x, y, z, w) {
  for (const s of sides) {
    const angle = -s * 0.29
    orb(p, ink, s * x, y, z, w * 1.4, w * 0.74, w * 0.47, 0, s * 0.26, angle)
    orb(p, c.eye, s * x, y, z + w * 0.29, w, w * 0.44, w * 0.29, 0, s * 0.26, angle)
    rock(p, '!#fff4be', s * (x - 0.02), y, z + w * 0.58, w * 0.16, w * 0.39, w * 0.095)
  }
}

function legs(p, c, pairs, wide, height, length, stocky = false) {
  p.userData.legs = []
  for (const s of sides)
    for (let j = 0; j < pairs; j++) {
      const i = pairs === 1 ? 0 : (j * 2) / (pairs - 1) - 1
      const leg = group(p, s * wide * 0.46, 0, i * length)
      const knee = V(s * wide * 0.43, stocky ? -height * 0.32 : 0.12, i * 0.18)
      const toe = V(s * wide * 0.56, -height + 0.093, i * 0.25 + 0.09)
      const w = stocky ? 0.187 : 0.106
      rod(leg, ink, V(-s * 0.136, 0, -i * 0.089), knee, w * 1.2, 1)
      rod(
        leg,
        c.shell,
        V(-s * 0.09, 0.018, -i * 0.067),
        knee.clone().multiplyScalar(0.63),
        w * 1.28,
        1.13,
      )
      cyl(leg, ink, knee.x + s * w * 1.11, knee.y, knee.z, w * 0.72, w * 0.47, 1, 9, 0, 0, PI / 2)
      cyl(
        leg,
        c.trim,
        knee.x + s * w * 1.36,
        knee.y,
        knee.z,
        w * 0.39,
        w * 0.12,
        1,
        7,
        0,
        0,
        PI / 2,
      )
      rod(leg, c.shell, knee, toe, w * 1.28, 0.39)
      rock(leg, c.trim, ...knee.toArray(), w * 1.32, w * 1.55, w * 1.41)
      rod(leg, ink, knee.clone().lerp(toe, 0.55), toe, w * 0.93, 0.62)
      rod(
        leg,
        c.trim,
        knee.clone().add(V(0, 0, w)),
        toe.clone().add(V(0, 0.022, w * 0.64)),
        0.021,
        0.3,
      )
      for (const m of [-1, 1])
        rod(leg, bone, toe, V(toe.x + m * 0.059, -height, toe.z + 0.18), w * 0.44, 0.03, 5)
      p.userData.legs.push(bake(leg))
    }
}

function tail(p, c, form) {
  const high = form === 'scorpion'
  const root = group(p, 0, 0.02, -0.5)
  p.userData.tail = root
  const curve = new T.QuadraticBezierCurve3(
    V(),
    high ? V(0, 1.27, -1.23) : V(0, -0.41, -0.82),
    high ? V(0, 1.23, 0.53) : V(0, 0.24, -1.43),
  )
  for (let i = 0; i < 7; i++) {
    const a = curve.getPoint(i / 7),
      b = curve.getPoint((i + 1) / 7)
    const radius = high ? 0.148 : 0.164 - 0.016 * i
    rod(root, ink, a, b, radius * 0.76, 0.9)
    rod(root, i === 5 ? c.trim : c.shell, a, a.clone().lerp(b, 0.74), radius, 1.08, 8)
    rock(root, c.light, b.x, b.y + 0.048, b.z, radius * 0.46, radius * 0.51, radius * 0.49)
  }
  const tip = curve.getPoint(1)
  if (high) {
    orb(root, c.shell, ...tip.toArray(), 0.202, 0.162, 0.23)
    blade(root, bone, tip, V(0, 1.19, 1.06), V(0, 0.74, 1.18), 0.133, right, 0.74)
  } else
    for (const s of sides)
      blade(root, c.trim, tip, V(0.2 * s, 0.42, -1.68), V(0.34 * s, 0.32, -1.79), 0.095, up)
  bake(root)
}

function hunter(p, c, form) {
  const heavy = form === 'ram',
    tall = form === 'mantis',
    claw = form === 'scorpion'
  const w = heavy ? 0.61 : tall ? 0.345 : claw ? 0.54 : 0.39,
    h = tall ? 0.43 : heavy ? 0.23 : 0.09
  legs(
    p,
    c,
    claw ? 4 : tall ? 3 : 2,
    claw ? 1.02 : heavy ? 0.91 : 0.72,
    0.68,
    tall ? 0.25 : 0.43,
    heavy || form === 'hound',
  )
  orb(p, ink, 0, h - 0.07, 0, w, 0.395, 0.864)
  for (let j = 0; j < 4; j++) {
    const r = w * (1.12 - j * 0.116)
    orb(
      p,
      j === 1 ? c.trim : c.shell,
      0,
      h + 0.08 - 0.06 * j,
      0.29 - 0.29 * j,
      r,
      r * 0.86,
      0.404,
      0.22,
    )
    rock(p, ink, 0, h + 0.08 - 0.06 * j + r * 0.8, 0.29 - 0.29 * j, 0.083, 0.077, 0.153)
  }
  const z = tall ? 0.53 : 0.69,
    fw = tall ? 0.32 : heavy ? 0.47 : 0.35
  orb(p, ink, 0, h, z, fw, 0.35, 0.4)
  orb(p, c.shell, 0, h + 0.147, z, fw * 1.11, 0.281, 0.365)
  eyes(p, c, fw * 0.57, h + 0.063, z + 0.314, fw * 0.402)
  for (const s of sides) {
    const eye = V(s * fw * 0.58, h + 0.075, z + 0.317)
    ridge(
      p,
      c,
      V(s * 0.033, h + 0.113, z + 0.387),
      eye.clone().add(V(s * 0.09, 0.101, 0.021)),
      V(s * fw * 1.24, h + 0.19, z + 0.143),
      0.063,
    )
    for (let j = 0; j < 3; j++) {
      const a = V(s * (0.156 + j * 0.071), h + 0.36 - j * 0.046, z + 0.218 - j * 0.014)
      blade(
        p,
        j === 1 ? ink : c.trim,
        a,
        a.clone().add(V(s * 0.066, 0.053, -0.173)),
        a.clone().add(V(s * 0.096, -0.031, -0.294)),
        0.036,
      )
    }
    for (let j = 0; j < 3; j++) {
      const zz = 0.312 - j * 0.262
      const a = V(s * (w - 0.038) * (1 - 0.072 * j), h + 0.19 - j * 0.027, zz)
      const tip = V(s * (w + 0.277), h - 0.14, zz - 0.17)
      blade(p, c.shell, a, V(s * (w + 0.28), h + 0.226, zz - 0.052), tip, 0.134, right)
      rod(p, c.trim, a, tip, 0.031, 0.18)
    }
  }
  if (claw || form === 'hound') tail(p, c, form)
  if (heavy) {
    plate(p, c.trim, 0, h - 0.097, 1.072, 0.47, 0.252, 0.224)
    for (const s of sides) orb(p, ink, s * 0.096, h - 0.089, 1.183, 0.048, 0.065, 0.021)
  }
  p.userData.jaws = []
  for (const s of sides) {
    const jaw = group(p, s * (claw || tall ? 0.33 : 0.134), h - 0.11, claw || tall ? 0.29 : 0.834)
    if (claw || tall) {
      const wrist = V(s * 0.45, tall ? 0.41 : -0.085, 0.52)
      rod(jaw, ink, V(), wrist, 0.117, 0.73)
      rock(jaw, c.trim, ...wrist.toArray(), 0.159, 0.159, 0.164)
      if (tall) {
        ridge(jaw, c, wrist, V(0.69 * s, 1, 0.87), V(s * 0.03, 0.14, 1.03), 0.155)
        for (let i = 0; i < 4; i++)
          rod(
            jaw,
            bone,
            V((0.43 - i * 0.071) * s, 0.55 - i * 0.083, 0.82 + i * 0.042),
            V((0.28 - i * 0.071) * s, 0.39 - i * 0.083, 0.75 + i * 0.042),
            0.052,
            0.015,
            5,
          )
      } else {
        orb(jaw, c.shell, s * 0.46, -0.047, 0.75, 0.268, 0.223, 0.342)
        for (const m of [-1, 1])
          blade(
            jaw,
            m === 1 ? c.trim : c.shell,
            V(0.46 * s, -0.05, 0.74),
            V(0.41 * s, m * 0.345, 1.075),
            V(0.21 * s, m * 0.057, 1.29),
            0.131,
            right,
            0.77,
          )
      }
      rod(p, bone, V(s * 0.13, h - 0.11, z + 0.22), V(s * 0.06, h - 0.31, z + 0.5), 0.082, 0.05, 6)
    } else {
      orb(jaw, ink, s * 0.021, -0.04, 0.128, 0.156, 0.113, 0.241)
      blade(
        jaw,
        bone,
        V(s * 0.088, -0.04, 0.14),
        V(0.249 * s, heavy ? 0.008 : -0.32, 0.411),
        V(s * (heavy ? 0.36 : 0.119), heavy ? 0.372 : -0.196, 0.507),
        heavy ? 0.109 : 0.069,
        right,
        0.8,
      )
      if (heavy)
        ridge(
          p,
          c,
          V(s * 0.319, h + 0.159, z),
          V(s * 0.975, 0.92, 0.491),
          V(0.64 * s, 0.32, 0.964),
          0.183,
          undefined,
          0.91,
        )
      else {
        ridge(
          p,
          c,
          V(s * 0.254, h + 0.23, z),
          V(s * 0.38, 0.62, z - 0.1),
          V(s * 0.32, 0.78, 0.193),
          0.147,
        )
        for (let i = 0; i < 3; i++)
          blade(
            p,
            c.trim,
            V(s * 0.26, h + 0.01, z - 0.08),
            V(s * 0.61, 0.35, 0.38 - i * 0.16),
            V(s * 0.59, 0.168 - i * 0.106, 0.08 - i * 0.11),
            0.093,
          )
      }
    }
    p.userData.jaws.push(bake(jaw))
  }
}

function flyer(p, c, form) {
  const ray = form === 'ray',
    bee = form === 'wasp',
    bell = form === 'medusa'
  const w = ray ? 0.54 : bee ? 0.34 : bell ? 0.67 : 0.41
  if (bell) {
    shellPart(p, c.shell, [
      [-0.066, 0.67, 0.58],
      [0.11, 0.706, 0.596],
      [0.36, 0.56, 0.49],
      [0.53, 0.32, 0.354],
      [0.62, 0.094, 0.09],
    ])
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10
      const x = 0.623 * sin(a),
        z = 0.55 * cos(a)
      rod(p, c.trim, V(x, -0.049, z), V(0.54 * x, 0.533, 0.54 * z), 0.068, 0.33, 6)
      rock(p, c.light, x, 0.047, z, 0.06, 0.116, 0.067)
    }
    hoop(p, ink, 0, -0.053, 0, 0.647, 0.095, PI / 2)
    hoop(p, c.light, 0, -0.094, 0, 0.643, 0.032, PI / 2)
  } else {
    orb(p, ink, 0, 0, 0, w, ray ? 0.22 : 0.496, 0.646)
    orb(p, c.shell, 0, 0.133, -0.047, w * 1.09, ray ? 0.16 : 0.405, 0.62)
    if (bee) {
      for (let j = 0; j < 5; j++)
        orb(
          p,
          j % 2 ? ink : c.trim,
          0,
          -j * 0.084,
          -0.32 - j * 0.15,
          0.33 - j * 0.034,
          0.319 - j * 0.032,
          0.245,
        )
      rod(p, c.eye, V(0, -0.34, -0.98), V(0, -0.55, -1.43), 0.109, 0.024)
    } else if (ray) tail(p, c, form)
    else
      for (let j = -2; j <= 2; j++)
        blade(
          p,
          j % 2 ? c.trim : c.shell,
          V(0, 0.08, -0.27),
          V(j * 0.116, 0.071, -0.89),
          V(j * 0.22, -0.28, -1.405 + Math.abs(j) * 0.154),
          0.119,
          up,
        )
  }
  if (bee || form === 'kite') {
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        const base = V(s * (0.263 + 0.012 * j), 0.206 - j * 0.089, 0.33)
        blade(
          p,
          j === 1 ? c.trim : c.shell,
          base,
          V(0.461 * s, 0.28 - j * 0.09, 0.32),
          V(0.53 * s, 0.112 - j * 0.114, 0.03),
          0.083,
        )
      }
    }
  }
  const y = bell ? -0.27 : 0
  orb(p, ink, 0, y, 0.404, w * 0.99, 0.288, 0.269)
  if (bell || ray) {
    hoop(p, c.trim, 0, y, 0.623, 0.2, 0.18)
    orb(p, c.eye, 0, y, 0.625, 0.177, 0.177, 0.101)
    orb(p, c.light, 0, y, 0.704, 0.072, 0.106, 0.062)
  } else {
    eyes(p, c, 0.172, 0.04, 0.61, 0.145)
    blade(
      p,
      c.trim,
      V(0, -0.056, 0.596),
      V(0, 0.008, 0.929),
      V(0, -0.218, 0.836),
      0.108,
      right,
      0.86,
    )
  }
  p.userData.vanes = []
  for (const s of sides) {
    const wing = group(p, s * w * 0.61, y, 0)
    if (bell) {
      for (let j = 0; j < 4; j++) {
        const root = V(s * (j - 0.93) * 0.171, 0.189, (j % 2) * 0.32 - 0.28)
        const end = V(s * (j * 0.305 - 0.52), -1.48 + 0.225 * j, 0.217 - 0.19 * j)
        const joint = V(s * (0.32 - 0.13 * j), -0.46, -0.13)
        blade(wing, j % 2 ? c.shell : c.trim, root, joint, end, 0.071, undefined, 0.83)
        rock(wing, c.light, ...end.toArray(), 0.056, 0.143, 0.063)
      }
    } else if (ray) {
      blade(
        wing,
        c.shell,
        V(0, 0, 0),
        V(0.917 * s, 0.154, -0.081),
        V(1.38 * s, 0.333, -0.625),
        0.58,
        up,
        0.19,
      )
      for (let j = 0; j < 4; j++) {
        const root = V(0, 0.042, 0.29 - 0.21 * j)
        const tip = V(s * (1.38 - 0.221 * j), 0.331 - j * 0.074, -0.625 - j * 0.173)
        blade(
          wing,
          j ? c.shell : c.trim,
          root,
          V(s * 0.84, 0.19, 0.43 - 0.295 * j),
          tip,
          0.116,
          up,
          0.44,
        )
        rod(wing, c.light, V(0.081 * s, 0.122, 0.25 - 0.21 * j), tip, 0.025, 0.045)
      }
      blade(
        p,
        c.trim,
        V(s * 0.31, 0, 0.27),
        V(s * 0.736, 0, 0.683),
        V(s * 0.407, 0.119, 1.01),
        0.115,
        up,
      )
    } else if (bee) {
      for (const j of [0, 1]) {
        const end = V(s * (1.034 - 0.342 * j), 0.678 - 0.398 * j, -0.684 - 0.332 * j)
        const pivot = V(s * 0.82, 0.546 - j * 0.247, 0.067 - 0.391 * j)
        blade(wing, c.trim, V(), pivot, end, 0.222, up, 0.179)
        blade(wing, c.light, V(0.02 * s, 0.04, 0), pivot.clone().add(V(0, 0.037, 0)), end, 0.04, up)
        rod(wing, ink, V(), end, 0.026, 0.4)
      }
      for (let j = 0; j < 3; j++) {
        const knee = V(s * 0.477, -0.314, 0.097 - 0.21 * j)
        rod(p, ink, V(0, 0, knee.z), knee, 0.046, 1)
        rod(p, c.trim, knee, V(s * 0.268, -0.659, 0.284 - 0.301 * j), 0.048, 0.06)
      }
    } else {
      const elbow = V(s * 0.69, 0.463, 0.092)
      rod(wing, ink, V(), elbow, 0.166, 0.7)
      for (let j = 0; j < 7; j++) {
        const start = elbow.clone().multiplyScalar(1 - 0.127 * j)
        const tip = V(s * (1.45 - 0.1 * j), 0.41 - 0.144 * j, -0.25 - 0.133 * j)
        blade(
          wing,
          j % 2 ? c.trim : c.shell,
          start,
          V(s * 1.04, 0.681 - 0.141 * j, -0.476),
          tip,
          0.145,
        )
        rod(wing, c.light, start, tip, 0.022, 0.08)
      }
      blade(
        p,
        c.trim,
        V(s * 0.12, 0.17, 0.52),
        V(s * 0.368, 0.45, 0.49),
        V(s * 0.482, 0.56, 0.09),
        0.105,
      )
    }
    p.userData.vanes.push(bake(wing))
  }
}

function battery(p, c, form) {
  const turtle = form === 'tortoise',
    snake = form === 'wyrm',
    crab = form === 'crab'
  const h = snake ? 0.39 : turtle ? -0.151 : crab ? -0.04 : 0.23
  if (snake) {
    shellPart(p, ink, [
      [-1.09, 0.514, 0.377, 0.208],
      [-0.93, 0.63, 0.475, 0.127],
      [-0.57, 0.27, 0.34, -0.19],
      [-0.29, 0.22, 0.311, -0.27],
      [0.157, 0.373, 0.32, 0],
      [0.53, 0.41, 0.44, 0.07],
    ])
    for (let j = 0; j < 6; j++) {
      const a = j / 5
      plate(
        p,
        j % 2 ? c.shell : c.trim,
        0,
        -0.93 + 0.22 * j,
        0.552 - 0.512 * sin(PI * a),
        0.55 - 0.19 * sin(PI * a),
        0.19,
        0.183,
        0.452 * cos(PI * a),
      )
    }
    for (const s of sides) {
      blade(
        p,
        c.shell,
        V(0.174 * s, -0.279, 0),
        V(s * 1.265, 0.469, -0.38),
        V(0.303 * s, 1.009, -0.283),
        0.384,
      )
      blade(
        p,
        c.trim,
        V(0.198 * s, -0.244, 0.061),
        V(s * 1.16, 0.462, -0.201),
        V(0.292 * s, 0.919, -0.194),
        0.079,
      )
    }
  } else {
    legs(
      p,
      c,
      crab ? 4 : turtle ? 2 : 1,
      crab ? 1.151 : turtle ? 0.959 : 0.615,
      1.1,
      crab ? 0.4 : 0.5,
      true,
    )
    if (turtle || crab) {
      orb(p, ink, 0, h, 0, 0.787, 0.537, 0.861)
      orb(p, c.shell, 0, h + 0.19, -0.095, 0.886, turtle ? 0.627 : 0.38, 0.981)
      for (let j = 0; j < 9; j++) {
        const a = (tau * j) / 9
        cyl(
          p,
          j % 3 ? c.shell : c.trim,
          0.63 * sin(a),
          h + (turtle ? 0.453 : 0.251),
          0.65 * cos(a) - 0.09,
          0.282,
          0.222,
          0.673,
          6,
          0.327 * cos(a),
          0,
          -0.327 * sin(a),
        )
      }
      for (const s of sides)
        if (crab) {
          for (const d of [-1, 1])
            blade(
              p,
              d < 0 ? c.shell : c.trim,
              V(s * 0.52, -0.137, 0.138),
              V(s * 1.499, -0.19 + d * 0.409, 0.955),
              V(s * 0.84, -0.106 + d * 0.092, 1.31),
              0.176,
              right,
              0.964,
            )
        }
    } else {
      plate(p, ink, 0, h - 0.157, 0, 0.79, 1.123, 0.666)
      plate(p, c.shell, 0, h, 0.022, 1.016, 0.872, 0.83)
      for (const s of sides) {
        plate(p, c.trim, s * 0.411, h + 0.246, 0.413, 0.184, 0.603, 0.174, 0, 0, s * 0.25)
        rod(p, ink, V(s * 0.33, 0.475, -0.21), V(s * 0.36, 1.08, -0.3), 0.057, 0.388)
        rock(p, c.light, s * 0.36, 1.08, -0.3, 0.062, 0.108, 0.059)
      }
    }
  }
  const offset = turtle || crab ? 0.766 : 0.401
  if (turtle) {
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7
      const point = V(0.758 * sin(a), 0.175, 0.833 * cos(a) - 0.092)
      rod(p, ink, point, point.clone().add(V(0, 0.273, 0)), 0.226, 0.742, 6)
      rod(
        p,
        c.trim,
        point.clone().add(V(0, 0.269, 0)),
        point.clone().add(V(0, 0.292, 0)),
        0.165,
        0.906,
        6,
      )
      rock(p, c.light, point.x, 0.495, point.z, 0.057, 0.041, 0.073)
    }
  }
  if (crab || turtle)
    for (const s of sides) {
      for (let j = 0; j < 3; j++)
        rock(
          p,
          c.trim,
          s * (0.43 + 0.137 * j),
          h - 0.06,
          0.754 - 0.138 * j,
          0.066,
          0.139,
          0.181,
          -0.1,
          s * 0.4,
          -s * 0.4,
        )
    }
  if (snake)
    for (const s of sides) {
      rod(p, bone, V(s * 0.195, 0.357, 0.62), V(s * 0.157, 0.105, 0.739), 0.053, 0.018)
      for (let j = 0; j < 3; j++)
        rock(
          p,
          c.light,
          s * (0.52 + 0.044 * j),
          0.167 + j * 0.14,
          0.019,
          0.052,
          0.1,
          0.056,
          0,
          0,
          -s * 0.21,
        )
    }
  orb(p, ink, 0, h, offset, 0.406, 0.303, 0.296)
  plate(p, c.trim, 0, h + 0.152, offset + 0.157, 0.689, 0.11, 0.283, 0.231)
  eyes(p, c, 0.18, h + 0.027, offset + 0.235, 0.129)
  for (let j = 0; j < 3; j++)
    box(
      p,
      j === 1 ? c.light : c.shell,
      0,
      h - 0.097 - j * 0.054,
      offset + 0.274 - j * 0.024,
      0.298,
      0.022,
      0.047,
    )
  p.userData.arms = []
  for (const s of sides) {
    const arm = group(
      p,
      s * (crab ? 0.721 : snake ? 0.61 : 0.52),
      turtle ? 0.38 : crab ? 0.28 : 0.416,
      turtle ? -0.32 : -0.06,
    )
    const r = snake ? 0.161 : turtle ? 0.262 : 0.198
    const axis = V(0, 0.489, 0.872)
    const at = (t) => axis.clone().multiplyScalar(t)
    rod(arm, ink, at(-0.45), at(1), r, 1, 12)
    rod(arm, steel, V(-0.29 * s, -0.081, -0.1), V(0.19 * s, 0.09, 0.153), 0.16, 0.74, 10)
    for (const i of [-1, 1]) {
      rod(arm, c.trim, V(i * r * 1.1, 0.14, 0.22), V(i * r * 1.29, 0.474, 0.794), 0.044, 0.5)
      rod(arm, ink, V(i * 0.061, 0.459, 0.79), V(i * 0.061, 0.77, 0.864), 0.041, 0.63)
    }
    for (let j = 0; j < 5; j++) {
      const base = -0.405 + j * 0.291
      rod(
        arm,
        j === 4 ? c.trim : c.shell,
        at(base),
        at(base + 0.197),
        r * 1.26,
        0.91,
        crab ? 6 : 12,
      )
      rod(arm, c.light, at(base + 0.197), at(base + 0.227), r * 1.046, 0.97, 12)
    }
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5
      const ridge = V(r * sin(a), r * 0.872 * cos(a), -r * 0.489 * cos(a))
      rod(
        arm,
        steel,
        at(0.06).addScaledVector(ridge, 1.24),
        at(0.834).addScaledVector(ridge, 1.24),
        0.024,
        0.89,
      )
    }
    rod(arm, c.eye, at(0.997), at(1.01), r * 0.704, 0.94, 12)
    rod(arm, c.light, at(1.01), at(1.025), r * 0.387, 0.97, 10)
    p.userData.arms.push(bake(arm))
  }
}

export function buildBody(p, mob, c) {
  const build = [hunter, flyer, battery][mob.type]
  build(p, c, mob.form)
}
export function regionalFeatures(p, mob, c) {
  const { form, stage, type } = mob
  const height = {
    scarab: 0.47,
    hound: 0.284,
    mantis: 0.681,
    scorpion: 0.245,
    ram: 0.56,
    wisp: 0.43,
    ray: 0.146,
    wasp: 0.344,
    medusa: 0.484,
    kite: 0.38,
    turret: 0.51,
    crab: 0.29,
    walker: 0.524,
    tortoise: 0.456,
    wyrm: 0.56,
  }[form]
  const x = [0.236, 0.164, 0.253][type]
  for (const s of sides)
    crest(
      p,
      stage,
      c,
      x * s,
      height,
      form === 'scorpion' ? 0.34 : -0.109,
      0.61 + 0.045 * (mob.id % 5),
      s,
    )
}

// Boss head stays over the reactor while the mantle follows the attack.
// Side appendages have independent joints for the charge and release.
export function guardian(p, stage, shell) {
  const trim = palettes[stage][5],
    light = palettes[stage][6]
  const c = { shell, trim, light, eye: light }
  const head = group(p, 0, 1.24, 0.415)
  p.userData.head = head
  p.userData.fins = []
  const mask = [0.51, 0.592, 0.466, 0.497, 0.485, 0.404][stage]
  shellPart(head, ink, [
    [-0.302, 0.211, 0.177, 0.188],
    [-0.046, mask, 0.31, 0.187],
    [0.33, mask * 0.87, 0.344, 0.063],
    [0.62, 0.263, 0.3, -0.051],
    [0.68, 0.102, 0.17, -0.098],
  ])
  eyes(head, c, mask * 0.44, 0.108, 0.468, 0.168)
  for (const s of sides) {
    ridge(
      head,
      c,
      V(s * 0.059, -0.232, 0.43),
      V(s * 0.572, 0.064, 0.537),
      V(s * (mask + 0.26), 0.604, 0.078),
      0.126,
    )
    ridge(
      head,
      c,
      V(s * 0.026, 0.158, 0.553),
      V(s * 0.316, 0.422, 0.554),
      V(s * mask, 0.684, 0.107),
      0.127,
    )
    for (let j = 0; j < 3; j++) {
      const a = V(s * (0.268 + 0.043 * j), 0.413 - j * 0.064, 0.469 - j * 0.012)
      rod(head, light, a, a.clone().add(V(s * 0.073, 0.09, -0.027)), 0.018, 0.37, 5)
    }
    const joint = group(p, s * 1.076, 1.01, -0.588)
    p.userData.fins.push(joint)
    regalia(p, joint, stage, s)
    if (stage === 0) {
      const branch = V(s * 0.739, 0.963, 0.034)
      rod(joint, '#67372c', V(), branch, 0.163, 0.642)
      for (let i = 0; i < 4; i++) {
        const a = branch.clone().multiplyScalar(0.32 + 0.216 * i)
        const b = a.clone().add(V(s * (0.438 + 0.169 * i), 0.532 - 0.134 * i, 0.037))
        rod(joint, shell, a, b, 0.087, 0.59)
        blade(
          joint,
          trim,
          b,
          b.clone().add(V(0.199 * s, 0.292, 0.1)),
          b.clone().add(V(0.15 * s, 0.619 - i * 0.053, 0.12)),
          0.08,
          undefined,
          0.78,
        )
        crest(joint, 0, c, b.x, b.y, 0.106, 0.45, s)
      }
    } else if (stage === 1) {
      for (let j = 0; j < 3; j++) {
        const base = V(s * (0.233 + j * 0.394), -0.54 - j * 0.229, 0)
        const axis = V(s * (0.244 + 0.2 * j), 1.8 - j * 0.129, -0.24)
        const at = (t) => base.clone().addScaledVector(axis, t)
        rod(joint, ink, base, at(1), 0.226, 0.964, 10)
        for (let k = 0; k < 6; k++) {
          rod(
            joint,
            k < 3 ? shell : steel,
            at(0.086 + k * 0.15),
            at(0.186 + k * 0.15),
            0.262,
            0.92,
            10,
          )
          rod(joint, light, at(0.186 + k * 0.15), at(0.236 + k * 0.15), 0.233, 1, 10)
        }
        rod(joint, '!#ffc871', at(0.99), at(1.23), 0.197, 0.047, 8)
      }
    } else if (stage === 2) {
      for (let j = 0; j < 8; j++) {
        const a = V(0, 0.163 - 0.134 * j, 0)
        const b = V(s * (2.28 - 0.128 * j), 1.697 - j * 0.398, -0.315)
        const knot = V(s * (1.46 - 0.05 * j), 0.17 - 0.16 * j, 0.03)
        blade(joint, j % 2 ? shell : trim, a, knot, b, 0.225, undefined, 0.61)
        rod(joint, light, knot, b, 0.037, 0.05, 5)
      }
    } else if (stage === 3) {
      for (let i = 0; i < 5; i++) {
        const a = V(0, 0.116 - i * 0.239, 0.155)
        const end = V(s * (1.86 - i * 0.34), -0.77 - i * 0.454, 0.864)
        const path = new T.QuadraticBezierCurve3(
          a,
          V(s * (2.42 - 0.276 * i), 2.19 - i * 0.967, 0.117),
          end,
        )
        for (let k = 0; k < 9; k++) {
          const u = path.getPoint(k / 9),
            v = path.getPoint((k + 1) / 9)
          rod(joint, k % 3 === 1 ? shell : ink, u, v, 0.132 - k * 0.009, 0.92)
          rod(
            joint,
            light,
            u.clone().add(V(0, 0, 0.101)),
            v.clone().add(V(0, 0, 0.093)),
            0.028,
            0.99,
            5,
          )
        }
        rock(joint, light, ...end.toArray(), 0.091, 0.196, 0.106)
      }
    } else if (stage === 4) {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.37 - 0.78
        const b = V(s * (0.94 + 1.135 * cos(a)), 0.14 + 1.68 * sin(a), 0.025)
        const end = b.clone().add(V(s * 0.37, 0.79, -0.22))
        blade(joint, i % 2 ? shell : '#ef5432', V(), b, end, 0.292)
        blade(joint, light, V(0, 0, 0.077), b.clone().add(V(0, 0.11, 0.18)), end, 0.047)
      }
    } else {
      const pivot = V(s * 1.142, 0.011, 0.15)
      rod(joint, trim, V(), pivot, 0.109, 0.26)
      for (let j = 0; j < 2; j++) {
        const sign = j ? 1 : -1
        const end = V(s * 0.878, sign * 1.963, 0.074)
        const control = V(s * 2.469, sign * 1.022, 0.044)
        ridge(joint, c, pivot, control, end, 0.262)
        for (let i = 0; i < 4; i++) {
          const a = i * 0.34 + 0.11
          rock(
            joint,
            light,
            s * (1.08 + 0.286 * sin(a * 2.41)),
            sign * (0.27 + i * 0.372),
            0.347,
            0.067,
            0.111,
            0.057,
          )
        }
      }
      hoop(joint, trim, ...pivot.toArray(), 0.433, 0.077)
      rock(joint, light, ...pivot.toArray(), 0.184, 0.412, 0.184)
    }
    bake(joint)
  }
  if (stage === 0 || stage === 2)
    blade(head, trim, V(0, 0.14, 0.551), V(0, -0.181, 0.976), V(0, -0.386, 0.552), 0.125, right, 1)
  if (stage === 1)
    for (let j = 0; j < 4; j++)
      plate(head, light, 0, 0.344 + j * 0.067, 0.41 - j * 0.049, 0.217 - j * 0.024, 0.031, 0.061)
  if (stage === 3)
    for (let j = -1; j <= 1; j++)
      blade(
        head,
        trim,
        V(j * 0.106, 0.097, 0.521),
        V(j * 0.243, -0.395, 0.773),
        V(j * 0.28, -0.187, 0.863),
        0.054,
        undefined,
        0.85,
      )
  if (stage >= 4) {
    hoop(head, trim, 0, 0.796, 0.021, 0.409, 0.084)
    rock(head, light, 0, 0.792, 0.036, 0.151, 0.337, 0.151)
    for (const s of sides)
      ridge(
        head,
        c,
        V(s * 0.288, 0.324, 0.21),
        V(0.722 * s, 0.871, 0.044),
        V(0.361 * s, 1.442, -0.197),
        0.138,
      )
  }
  bake(head)
}

// Ridge and luminous midrib share a curve so the highlights follow moving fins.
function plume(p, a, mid, tip, width, shell, vein) {
  blade(p, shell, a, mid, tip, width, undefined, 0.58)
  blade(p, vein, a.clone().add(V(0, 0, 0.02)), mid.clone().add(V(0, 0, width)), tip, width * 0.1)
}

function regalia(p, joint, stage, s) {
  if (stage === 0) {
    // Three scales of foliage, from a canopy at the antlers to a skirt at the wrists.
    for (let j = 0; j < 6; j++) {
      const t = j / 5
      const base = V(s * (0.12 + 0.78 * t), 0.16 + 0.33 * t, 0)
      const tip = V(s * (-0.48 + 2.67 * t), 1.97 - 0.87 * t * t, 0.16)
      const mid = V(s * (t * 1.5 - 0.37), 1.37, 0.28)
      plume(joint, base, mid, tip, 0.235,
        j % 2 ? '#61b441' : '#137556', '!#dafa75')
      const node = new T.QuadraticBezierCurve3(base, mid, tip).getPoint(0.48)
      rock(joint, '!#ffbd53', node.x, node.y, node.z + 0.13, 0.082, 0.13, 0.08)
    }
    for (let j = 0; j < 5; j++) {
      const x = 0.73 + j * 0.235
      plume(p, V(s * x, 0.75, 0.49), V(s * (x + 0.68), 0.06, 0.78),
        V(s * (x + 0.41), -1.55 + j * 0.28, 0.42), 0.24,
        j % 2 ? '#218f54' : '#77b932', '!#d4f76e')
    }
    for (let j = 0; j < 7; j++) {
      const a = tau * j / 7
      rock(p, j % 2 ? '#ff8532' : '#ed3864', s * 1.47 + 0.21 * sin(a), 0.65 + 0.21 * cos(a),
        0.905, 0.13, 0.25, 0.1, 0, 0, -a)
    }
    rock(p, '!#ffed8b', s * 1.47, 0.65, 1.01, 0.16, 0.16, 0.1)
  } else if (stage === 1) {
    // Ceramic collars, inset ember vanes and counter-rotating impellers.
    const x = s * 1.94
    const rotor = group(p, x, 0.39, 0.56)
    p.userData.rotors ??= []
    p.userData.rotors.push(rotor)
    cyl(p, ink, x, 0.39, 0, 0.78, 1.04, 0.89, 16, PI / 2)
    for (let j = 0; j < 16; j++) {
      const a = tau * j / 16
      box(p, j % 4 ? steel : '#fd6925', x + 0.72 * sin(a), 0.39 + 0.72 * cos(a),
        0.4, 0.252, 0.16, 0.35, 0, 0, -a)
      box(rotor, j % 2 ? '!#ff5819' : '!#ffc140', 0.415 * sin(a), 0.415 * cos(a), 0, 0.102, 0.426, 0.065, 0, 0, -a + 0.48 * s)
    }
    cyl(rotor, '#ab2022', 0, 0, 0.05, 0.27, 0.15, 0.81, 8, PI / 2)
    rock(rotor, '!#fff597', 0, 0, 0.16, 0.145, 0.145, 0.1)
    bake(rotor)
    for (let j = 0; j < 4; j++) {
      const y = 0.23 - 0.18 * j
      box(p, ink, s * 1.04, y, 0.68, 0.57, 0.142, 0.16, 0, 0, s * 0.28)
      box(p, '!#ff6e23', s * 1.04, y, 0.77, 0.41, 0.045, 0.04, 0, 0, s * 0.28)
    }
  } else if (stage === 2) {
    for (let j = 0; j < 7; j++) {
      const x = 0.57 + j * 0.21
      const y = 0.24 + 0.31 * sin(j * 0.53)
      const tip = V(s * (x + 0.23), y - 2.17 + j * 0.16, 0.3)
      const root = V(s * x, y, 0.19)
      rod(joint, '#5573ad', V(s * 0.12, 0.04, 0), root, 0.098, 0.59, 5)
      rod(joint, j % 2 ? '#437fc9' : '#99edff', root, tip, 0.195, 0.01, 5)
      rod(joint, '!#98faff', root.clone().add(V(0, 0, 0.18)), tip, 0.042, 0.01, 4)
    }
    for (let j = 0; j < 4; j++) {
      const tip = V(s * (0.13 + j * 0.35), 2.99 - j * 0.27, 0.21)
      const mid = V(s * (0.16 + j * 0.18), 1.94, 0.3)
      rod(p, '#b8fcff', mid, tip, 0.18, 0.015, 5)
      rod(p, '#327eb3', mid, V(s * 0.36, 1.26, 0), 0.18, 0.2, 5)
      rock(p, '!#63eaff', mid.x, mid.y, 0.46, 0.062, 0.14, 0.06)
    }
    for (let j = 0; j < 4; j++)
      plume(p, V(s * 0.57, 0.68 - j * 0.22, 0.68), V(s * 1.1, 0.21 - j * 0.22, 0.89),
        V(s * (1.62 - 0.15 * j), 0.52 - j * 0.44, 0.54), 0.155, '#5590c6', '!#bbfaff')
  } else if (stage === 3) {
    for (let j = 0; j < 4; j++) {
      const x = s * (2.24 - 0.397 * j), y = 0.39 - j * 0.74
      const root = V(s * 0.49, 0.48 - j * 0.12, 0)
      plume(joint, root, V(x * 0.71, y + 1.23, 0.69), V(x, y, 0.88),
        0.15, '#7130aa', '!#ff7fff')
      rock(joint, '#2d1158', x, y, 0.88, 0.245, 0.33, 0.24)
      rock(joint, '!#36ffec', x, y, 1.06, 0.148, 0.226, 0.12)
      for (const sign of sides)
        blade(joint, '#e597ff', V(x, y + 0.32, 0.93), V(x + 0.51 * sign, y, 1.03),
          V(x + sign * 0.07, y - 0.51, 1), 0.062)
    }
    for (let j = 0; j < 4; j++)
      plume(p, V(s * (0.57 + 0.18 * j), 0.38, 0.84), V(s * (0.52 + 0.29 * j), -1.38, 0.77),
        V(s * (0.13 + j * 0.64), -1.47 - 0.44 * sin(j), -0.43), 0.127, '#482685', '!#60ffe9')
  } else if (stage === 4) {
    for (let j = 0; j < 8; j++) {
      const a = s * (0.101 + j * 0.21)
      const at = (r, z) => V(r * sin(a), 0.62 + r * cos(a), z)
      rod(p, '#bf5523', at(1.68, -0.95), at(2.53, -0.88), 0.12, 0.04, 4)
      rock(p, '!#ffdc60', ...at(2.05, -0.75).toArray(), 0.08, 0.19, 0.065, 0, 0, -a)
    }
    for (let j = 0; j < 5; j++) {
      const t = j / 4
      plume(joint, V(s * 0.09, -0.22, 0.07), V(s * (1.9 - t * 0.79), -0.34 - t, 0.94),
        V(s * (2.15 - t * 1.62), -1.19 - t * 1.47, 0.13), 0.253,
        j % 2 ? '#fe8030' : '#cb3827', '!#ffe557')
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.89 - 0.26 * j
      plume(p, V(s * 0.56, y, 0.74), V(s * 1.37, y - 0.68, 0.93),
        V(s * (2 - j * 0.23), y + 0.24, 0.53), 0.175, '#a74025', '!#ffe282')
    }
  }
}
