import { V, tau, group, orb, rock, plate, box, cyl, hoop, rod, bake, sides } from './models.js'
import { rosters } from './roster.js'
import { finish, buildBody, regionalFeatures, guardian } from './wildlife.js'
import { glow } from './world.js'
const { sin, cos } = Math
export const lords = [
  'Briar Matron',
  'The Kiln',
  'Glacial Seraph',
  'Deep Conductor',
  'Sun Eater',
  'Regent of Silence',
]
export function beast(type, stage, elite, mob = rosters[stage][type * 5]) {
  const p = group(),
    boss = type === 3
  const colors = !boss && finish(mob, elite)
  const c = boss ? ['#d28841', '#cf3b28', '#8accff', '#904cd9', '#f6ac40', '#d9d9ff'][stage] : colors.shell
  const d = '#201831',
    l = boss ? '!#fff0a1' : colors.light,
    fire = elite === 2 ? '!#10ddff' : '!#ff373a'
  p.name = boss ? lords[stage] : mob.name
  const original = !boss && mob.id % 5 === 0
  if (!boss && !original) {
    buildBody(p, mob, colors)
  } else if (type === 0) {
    orb(p, d, 0, 0, 0, 0.65, 0.43, 0.89)
    orb(p, c, 0, 0.212, -0.067, 0.847, 0.456, 1.01)
    orb(p, d, 0, 0.038, 0.774, 0.479, 0.249, 0.279)
    for (const sign of sides) {
      orb(p, fire, sign * 0.242, 0.071, 1.002, 0.126, 0.085, 0.043, 0, sign * 0.21, sign * 0.22)
      rod(p, l, V(sign * 0.15, 0.054, 1.058), V(sign * 0.282, 0.081, 1.045), 0.022, 1.4)
      const jaw = group(p, sign * 0.188, -0.152, 0.844)
      p.userData.jaws ??= []
      p.userData.jaws.push(jaw)
      rod(jaw, d, V(), V(0.18 * sign, -0.153, 0.353), 0.091, 0.88)
      rod(
        jaw,
        '#ffe1b4',
        V(0.18 * sign, -0.153, 0.353),
        V(-0.056 * sign, -0.093, 0.567),
        0.088,
        0.075,
      )
      for (let i = 0; i < 3; i++) {
        const root = V(sign * (0.15 - i * 0.054), -0.143 + i * 0.013, 0.383 + i * 0.048)
        rod(jaw, '#ffe9cb', root, root.clone().add(V(-0.115 * sign, 0.013, 0.009)), 0.044, 0.03, 4)
      }
      bake(jaw)
    }
    for (let j = 0; j < 4; j++)
      rock(p, j === 0 ? '#f3d199' : d, 0, 0.637 - j * 0.041, 0.231 - 0.3 * j, 0.056, 0.083, 0.231)
    // Plates meet along the ridge, leaving a luminous gap down each side.
    for (let s of sides) {
      for (let j = 0; j < 3; j++) {
        const z = 0.456 - j * 0.43
        orb(
          p,
          j === 0 ? colors.trim : c,
          0.442 * s,
          0.38,
          z,
          0.408,
          0.33,
          0.408,
          0.052 * j,
          0,
          -0.46 * s,
        )
        rod(
          p,
          j === 0 ? l : d,
          V(0.339 * s, 0.597, z + 0.174),
          V(0.733 * s, 0.291, z + 0.184),
          0.037,
          0.44,
        )
      }
      rod(p, d, V(s * 0.227, 0.112, 0.793), V(s * 0.458, 0.444, 0.981), 0.032, 0.35)
      orb(p, l, s * 0.46, 0.453, 0.985, 0.038, 0.038, 0.038)
    }
    p.userData.legs = []
    for (let s of sides) {
      for (let i = -1; i <= 1; i++) {
        const hip = group(p, 0.26 * s, 0, i * 0.322)
        let a = V(0.561 * s, 0.091, i * 0.23)
        rod(hip, d, V(), a, 0.136, 0.96)
        orb(hip, c, a.x, a.y, a.z, 0.142, 0.162, 0.155)
        rod(hip, c, a, V(s * 0.702, -0.35, 0.28 * i + 0.067), 0.135, 0.66)
        rod(
          hip,
          l,
          a.clone().add(V(0.099 * s, 0, 0.024)),
          V(s * 0.787, -0.348, 0.28 * i + 0.088),
          0.017,
          0.44,
        )
        rod(hip, d, a, V(s * 0.841, -0.66, 0.33 * i + 0.12), 0.129, 0.1)
        cyl(hip, d, a.x + s * 0.114, a.y, a.z, 0.098, 0.057, 1, 10, 0, 0, Math.PI / 2)
        cyl(hip, l, a.x + s * 0.145, a.y, a.z, 0.046, 0.011, 1, 8, 0, 0, Math.PI / 2)
        rod(
          hip,
          '#c49c72',
          V(s * 0.77, -0.372, 0.295 * i + 0.117),
          V(s * 0.842, -0.619, 0.327 * i + 0.135),
          0.04,
          0.35,
        )
        bake(hip)
        p.userData.legs.push(hip)
      }
      rod(p, '#ffdfaa', V(s * 0.35, -0.12, 0.55), V(s * 0.241, -0.26, 1.05), 0.113, 0.21)
      orb(p, l, s * 0.221, 0.015, 0.827, 0.124, 0.085, 0.075)
    }
  } else if (type === 1) {
    orb(p, d, 0, 0, 0, 0.485, 0.607, 0.47)
    orb(p, c, 0, 0.28, -0.122, 0.562, 0.408, 0.498)
    for (const side of sides) {
      const vane = group(p, side * 0.512, 0, -0.08)
      p.userData.vanes ??= []
      p.userData.vanes.push(vane)
      for (let i = 0; i < 3; i++) {
        const end = V(side * (0.672 - i * 0.081), 0.428 - 0.383 * i, -0.48)
        rod(vane, c, V(), end, 0.159, 0.045, 5)
        const spur = end.clone().add(V(-side * 0.127, 0.122, -0.13))
        rod(vane, '#5c345d', V(0, 0.104, 0), spur, 0.085, 0.025, 4)
        rod(vane, l, spur, end, 0.023, 0.34, 5)
        rod(vane, fire, V(side * 0.11, 0.038, 0.127), end, 0.039, 0.21, 5)
      }
      bake(vane)
    }
    hoop(p, d, 0, 0, 0.381, 0.337, 0.194)
    orb(p, fire, 0, 0, 0.418, 0.258, 0.258, 0.125)
    orb(p, l, 0, 0, 0.501, 0.119, 0.119, 0.081)

    hoop(p, l, 0, 0, 0.384, 0.388, 0.035, 0.27)
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6
      rock(p, fire, 0.47 * Math.sin(a), 0.47 * Math.cos(a), 0.214, 0.072, 0.171, 0.084, 0, 0, -a)
    }
    hoop(p, c, 0, 0, 0, 0.713, 0.085, 0.32)
    for (let s of sides) rock(p, c, s * 0.624, 0.15, 0, 0.21, 0.676, 0.18, 0, 0, -s * 0.575)
    rock(p, fire, 0, -0.62, 0, 0.135, 0.49, 0.12)
    for (let j = 0; j < 7; j++) {
      let a = (tau * j) / 7
      rock(
        p,
        j % 2 ? fire : c,
        0.32 * Math.sin(a),
        0.47,
        0.32 * Math.cos(a),
        0.069,
        0.41 + 0.17 * Math.sin(a),
        0.093,
        0.3,
        0,
        0.14,
      )
    }
  } else if (type === 2) {
    cyl(p, d, 0, -0.46, 0, 0.723, 1, 0.6, 6)
    plate(p, c, 0, 0.111, 0, 1.51, 1.09, 0.97)
    plate(p, d, 0, 0.143, 0.43, 1.22, 0.36, 0.35)
    box(p, l, 0, 0.14, 0.62, 0.736, 0.089, 0.05)
    for (let j = 0; j < 3; j++) {
      plate(p, d, 0, -0.14 - j * 0.11, 0.48, 0.84, 0.061, 0.081)
      plate(p, j === 1 ? l : c, 0, -0.14 - j * 0.11, 0.533, 0.6, 0.02, 0.04)
    }
    p.userData.arms = []
    for (let s of sides) {
      const arm = group(p, s * 0.556, 0.41, 0)
      cyl(arm, d, 0, 0.15, 0.24, 0.273, 1.35, 1, 12, 1.09)
      cyl(arm, c, 0, 0.368, 0.65, 0.291, 0.191, 1, 12, 1.09)
      cyl(arm, l, 0, 0.477, 0.872, 0.162, 0.094, 1, 12, 1.09)
      for (let j = 0; j < 3; j++) {
        cyl(
          arm,
          j === 1 ? fire : '#a9b6dd',
          0,
          0.293 - j * 0.064,
          0.513 - j * 0.122,
          0.282,
          0.032,
          1,
          16,
          1.09,
        )
      }
      hoop(arm, '#c9cdf5', 0, 0.465, 0.849, 0.211, 0.136, 1.09 - Math.PI / 2)
      cyl(arm, fire, 0, 0.501, 0.92, 0.104, 0.022, 1, 16, 1.09)
      p.userData.arms.push(bake(arm))
    }
  } else {
    orb(p, d, 0, 0.16, 0, 0.91, 1.19, 0.69)
    rock(p, c, 0, 0.76, -0.15, 1.21, 0.91, 0.86)
    orb(p, fire, 0, 0.24, 0.636, 0.515, 0.52, 0.18)
    orb(p, l, 0, 0.24, 0.745, 0.25, 0.29, 0.19)
    // Beveled reactor housing, vents and articulated shoulder pauldrons.
    orb(p, d, 0, 0.91, -0.183, 1.058, 0.82, 0.79)
    hoop(p, d, 0, 0.243, 0.527, 0.747, 0.172)
    hoop(p, c, 0, 0.243, 0.67, 0.749, 0.079)
    for (let k = 0; k < 12; k++) {
      const a = (tau * k) / 12
      plate(
        p,
        k % 3 ? c : d,
        0.747 * sin(a),
        0.243 + 0.747 * cos(a),
        0.683,
        0.285,
        0.167,
        0.125,
        0.128,
        0,
        -a,
      )
      box(
        p,
        k % 3 ? fire : l,
        0.738 * sin(a),
        0.243 + 0.738 * cos(a),
        0.754,
        0.173,
        0.024,
        0.034,
        0,
        0,
        -a,
      )
    }
    for (const sign of sides) {
      orb(p, c, sign * 0.552, 1.018, 0.213, 0.59, 0.526, 0.454, 0, 0, sign * 0.37)
      rod(p, d, V(0.14 * sign, 1.084, 0.604), V(0.912 * sign, 1.341, 0.489), 0.091, 0.84)
      rod(p, l, V(0.19 * sign, 1.103, 0.684), V(0.805 * sign, 1.328, 0.577), 0.039, 0.43)
      rod(p, c, V(0.607 * sign, -0.1, 0.568), V(0.448 * sign, -0.712, 0.674), 0.157, 0.18, 5)
    }
    for (let j = 0; j < 3; j++)
      orb(p, c, 0, -0.43 - 0.247 * j, 0.23, 0.667 - 0.088 * j, 0.26, 0.467)
    p.userData.arms = []
    for (let s of sides) {
      const arm = group(p, s * 0.926, 0.33, 0)
      orb(arm, c, s * 0.164, 0.094, 0, 0.457, 0.659, 0.524, 0.13, 0, s * 0.53)
      rod(arm, d, V(), V(s * 0.574, -0.7, 0.19), 0.238)
      cyl(arm, d, s * 0.534, -0.91, 0.245, 0.352, 0.73, 0.92, 12)
      for (let k = 0; k < 6; k++) {
        let a = (tau * k) / 6
        plate(
          arm,
          c,
          s * 0.534 + 0.339 * sin(a),
          -0.836,
          0.245 + 0.339 * cos(a),
          0.271,
          0.683,
          0.118,
          -0.14,
          a,
          0,
        )
        plate(
          arm,
          fire,
          s * 0.534 + 0.391 * sin(a),
          -0.812,
          0.245 + 0.391 * cos(a),
          0.038,
          0.341,
          0.052,
          0,
          a,
          0,
        )
      }
      for (const y of [-1.102, -0.593])
        hoop(arm, '#e2b372', s * 0.534, y, 0.245, 0.41, 0.054, Math.PI / 2)
      for (let k = 0; k < 3; k++)
        plate(
          arm,
          k === 1 ? l : d,
          s * (0.214 + k * 0.087),
          0.334 - k * 0.141,
          0.491,
          0.391,
          0.049,
          0.061,
          0,
          0.08 * s,
          -s * 0.321,
        )
      cyl(arm, d, s * 0.534, -1.201, 0.245, 0.394, 0.118, 1, 12)
      cyl(arm, fire, s * 0.534, -1.267, 0.245, 0.378, 0.038, 1, 12)
      orb(arm, c, s * 0.534, -0.88, 0.245, 0.36, 0.63, 0.391)
      hoop(arm, l, s * 0.534, -0.925, 0.245, 0.338, 0.061, Math.PI / 2)
      for (let j = -1; j <= 1; j++)
        rod(
          arm,
          '#fff2be',
          V(s * 0.534 + 0.159 * j, -1.023, 0.293),
          V(s * 0.394 + 0.16 * j, -1.79, 0.78),
          0.115,
          0.036,
        )
      p.userData.arms.push(bake(arm))
      rod(p, c, V(s * 0.59, 1, 0), V(s * 0.964, 2.02, -0.38), 0.288, 0.025)
      for (let j = 0; j <= stage; j++)
        rock(
          p,
          j % 2 ? d : c,
          s * (1.04 + 0.24 * j),
          1.05 + 0.12 * j,
          -0.62,
          0.253,
          0.92 + 0.11 * j,
          0.32,
          0.08,
          0,
          -s * (0.49 + 0.113 * j),
        )
    }
    const mantle = group(p, 0, 0.64, -0.18)
    p.userData.mantle = mantle
    if (stage === 0) {
      for (let s of sides) {
        for (let j = 0; j < 4; j++) {
          orb(
            mantle,
            j % 2 ? '#c99554' : '#765334',
            s * (1.23 + j * 0.29),
            0.49 - j * 0.123,
            0.141 - j * 0.1,
            0.67,
            0.295,
            0.82,
            0.12,
            0,
            -s * 0.22,
          )
          orb(
            mantle,
            '#542439',
            s * (1.29 + j * 0.29),
            0.502 - j * 0.123,
            0.885 - j * 0.1,
            0.23,
            0.154,
            0.085,
            0.12,
            0,
            -s * 0.36,
          )
          orb(
            mantle,
            l,
            s * (1.29 + j * 0.29),
            0.502 - j * 0.123,
            0.941 - j * 0.1,
            0.147,
            0.064,
            0.06,
            0.12,
            0,
            -s * 0.36,
          )
          rod(
            mantle,
            '#f9d287',
            V(s * (1.26 + j * 0.29), 0.37 - j * 0.119, 0.14),
            V(s * (1.56 + j * 0.36), -0.19 - j * 0.24, 0.28),
            0.133,
            0.035,
          )
        }
        rod(p, c, V(s * 0.62, 0.2, 0.41), V(s * 0.36, -0.59, 1.08), 0.196, 0.045)
      }
    } else if (stage === 1) {
      for (let j = 0; j < 4; j++)
        hoop(mantle, j % 2 ? fire : d, 0, 0.3 + j * 0.33, -0.82, 1.48 - j * 0.14, 0.038, Math.PI / 2)
    } else if (stage === 2 || stage === 3) {
      for (const side of sides) {
        const trim = stage === 2 ? '#baf3ff' : '#cc72fa'
        for (let j = 0; j < 4; j++) {
          const x = side * (0.91 + j * 0.245), y = 0.31 - j * 0.095
          orb(mantle, j % 2 ? c : trim, x, y, -0.31, 0.343, 0.48, 0.84, 0.16, 0, -side * 0.26)
          rock(mantle, d, x, y, 0.49, 0.117, 0.293, 0.102, 0, 0, -side * 0.26)
          rock(mantle, l, x, y, 0.564, 0.045, 0.17, 0.047, 0, 0, -side * 0.26)
        }
      }
      hoop(mantle, l, 0, 0.052, -0.85, 1.64, 0.021, Math.PI / 2)
      for (let j = 0; j < 12; j++) {
        let a = (j * tau) / 12
        rod(
          mantle,
          j % 2 ? c : l,
          V(Math.sin(a) * 1.53, 0, Math.cos(a) * 0.8),
          V(Math.sin(a + 0.29) * 1.84, -1.96 + 0.52 * Math.cos(3 * a), Math.cos(a) * 0.94),
          0.055,
          0.19,
        )
      }
    } else {
      for (let j = 0; j < 9; j++) {
        let a = (tau * j) / 9
        rock(
          mantle,
          j % 3 ? c : l,
          2.24 * Math.sin(a),
          0.41 + 2.24 * Math.cos(a),
          -1,
          0.18,
          0.73,
          0.12,
          0,
          0,
          -a,
        )
      }
    }
    // Keep crown ornaments on the moving mantle and the lens on the torso.
    const gem = ['#b0eb71', '#62eaff', '#d1ffff', '#fc93ff', '#ffe780', '#bfadff'][stage]
    for (let sign of sides)
      for (let j = 0; j < 4; j++) {
        const x = sign * (1.04 + 0.31 * j),
          y = 0.58 - 0.127 * j
        if (stage === 0) {
          rock(mantle, gem, x, y + 0.344, 0.415, 0.166, 0.505, 0.112, 0.66, 0, -sign * 0.814)
          rod(
            mantle,
            '#547442',
            V(x, y + 0.061, 0.267),
            V(x + 0.359 * sign, y + 0.648, 0.589),
            0.042,
            0.12,
          )
        } else if (stage === 1) {
          plate(
            mantle,
            '#bebad3',
            sign * (1.48 - 0.144 * j),
            0.312 + 0.33 * j,
            0.198,
            0.243,
            0.255,
            0.399,
            0,
            0,
            sign * 0.32,
          )
          box(
            mantle,
            '!' + gem,
            sign * (1.48 - 0.144 * j),
            0.312 + 0.33 * j,
            0.41,
            0.175,
            0.043,
            0.04,
          )
        } else if (stage === 2) {
          rock(mantle, gem, x, 0.792 + 0.123 * j, -0.06, 0.202, 0.729, 0.176, 0, 0, -sign * 0.414)
          rock(
            mantle,
            '!#87d7ff',
            x,
            0.782 + 0.123 * j,
            0.094,
            0.051,
            0.476,
            0.051,
            0,
            0,
            -sign * 0.414,
          )
        } else if (stage === 3) {
          const v = V(x, y - 0.38, 0.659),
            tip = V(x + sign * 0.247, y - 1.57 + 0.219 * j, 0.553)
          rod(mantle, d, v, tip, 0.107, 0.37)
          rod(mantle, '!' + gem, v.clone().add(V(0, 0, 0.098)), tip, 0.022)
          orb(mantle, '!' + gem, ...tip.toArray(), 0.074, 0.122, 0.074)
        } else {
          const a = sign * (0.223 + j * 0.382)
          const tip = V(2.13 * sin(a), 0.402 + 2.13 * cos(a), -0.66)
          if (stage === 4)
            rod(
              mantle,
              gem,
              tip,
              tip.clone().add(V(0.604 * sin(a + 0.37), 0.604 * cos(a + 0.37), 0.199)),
              0.152,
              0.011,
              5,
            )
          else hoop(mantle, gem, ...tip.toArray(), 0.197, 0.127)
        }
      }
    hoop(p, d, 0, 0.24, 0.819, 0.346, 0.111)
    hoop(p, '!' + gem, 0, 0.24, 0.853, 0.312, 0.033)
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10
      box(
        p,
        gem,
        0.397 * sin(a),
        0.24 + 0.397 * cos(a),
        0.829,
        0.081,
        0.102,
        0.049,
        0,
        0,
        -a - 0.39,
      )
    }
    bake(mantle)
    // A concentric iris and alternating teeth frame the attack source.
    const energy = stage === 1 || stage === 2 ? '!#4befff' : fire
    hoop(p, d, 0, 0.238, 0.701, 0.565, 0.102)
    hoop(p, energy, 0, 0.238, 0.802, 0.476, 0.029)
    for (let j = 0; j < 18; j++) {
      let a = (tau * j) / 18
      rock(
        p,
        j % 3 === 0 ? l : c,
        0.57 * Math.sin(a),
        0.24 + 0.57 * Math.cos(a),
        0.778,
        0.046,
        j % 3 === 0 ? 0.137 : 0.07,
        0.093,
        0.2,
        0,
        -a,
      )
    }
    if (stage === 1) {
      const ceramic = '#e5e0dd'
      orb(p, d, 0, 0.27, -0.39, 1.63, 1.47, 1.06)
      for (let s of sides) {
        orb(p, ceramic, s * 0.936, 0.33, 0.036, 0.696, 1.28, 0.657, 0, 0, s * 0.32)
        orb(p, d, s * 0.948, 0.794, 0.586, 0.314, 0.349, 0.21)
        orb(p, energy, s * 0.951, 0.796, 0.766, 0.148, 0.148, 0.071)
        hoop(p, energy, s * 0.95, 0.796, 0.73, 0.225, 0.067)
        glow(p, '#43dfff', s * 0.95, 0.8, 0.822, 1.87)
      }
      orb(p, ceramic, 0, 1.303, -0.194, 1.172, 0.549, 0.792)
      hoop(p, '!#91eaff', 0, 0.3, -0.33, 2.013, 0.013, 0.43)
      orb(p, energy, 0, 0.246, 0.832, 0.386, 0.386, 0.203)
      orb(p, '!#ffffff', 0, 0.246, 0.967, 0.191, 0.191, 0.116)
    }
    if (stage > 1) hoop(p, l, 0, 0.95, -0.83, 1.68, 0.028)
    if (stage === 5)
      for (let i = 0; i < 12; i++) {
        let a = (tau * i) / 12
        rock(
          p,
          l,
          2.02 * Math.sin(a),
          0.95 + 2.02 * Math.cos(a),
          -0.91,
          0.087,
          0.268,
          0.082,
          0,
          0,
          -a,
        )
      }
  }
  if (original && type === 0)
    for (let s of sides)
      for (let i = 0; i < 3; i++) {
        rock(p, d, s * 0.558, 0.654, 0.493 - i * 0.431, 0.066, 0.039, 0.142, 0, 0, -0.41 * s)
        rock(p, l, s * 0.558, 0.689, 0.507 - i * 0.431, 0.024, 0.023, 0.071, 0, 0, -0.41 * s)
      }
  if (original && type === 1) {
    hoop(p, '#ffc387', 0, 0, 0.55, 0.233, 0.108)
    for (let j = 0; j < 8; j++)
      box(
        p,
        c,
        0.341 * sin((j * tau) / 8),
        0.341 * cos((j * tau) / 8),
        0.568,
        0.072,
        0.102,
        0.048,
        0,
        0,
        (-j * tau) / 8,
      )
  }
  if (original && type === 2)
    for (let s of sides)
      for (let j = 0; j < 3; j++)
        box(
          p,
          j === 1 ? l : '#939bcc',
          s * 0.524,
          -0.143 - 0.093 * j,
          0.489,
          0.119,
          0.034,
          0.087,
          0,
          0,
          s * 0.314,
        )
  if (boss) guardian(p, stage, c)
  else regionalFeatures(p, mob, colors)
  if (elite)
    for (let s of sides) {
      const y = type === 2 ? 0.475 : 0.543
      if (elite === 1) {
        rod(p, '#771c36', V(s * 0.233, y, -0.078), V(s * 0.543, y + 0.241, -0.219), 0.156, 0.64, 6)
        rod(
          p,
          '!#ff7937',
          V(s * 0.543, y + 0.241, -0.219),
          V(s * 0.604, y + 0.645, -0.33),
          0.098,
          0.021,
          6,
        )
      } else
        for (let j = 0; j < 3; j++)
          rock(
            p,
            j === 1 ? l : '#81ddff',
            s * (0.213 + 0.149 * j),
            y + 0.144,
            -0.247,
            0.102,
            0.548 - 0.084 * j,
            0.128,
            -0.319,
            0,
            -s * (0.23 + 0.176 * j),
          )
    }
  if (elite || type === 1 || boss) {
    const color = elite === 2 ? '#26beff' : elite === 1 ? '#ff4632'
      : boss ? ['#deff66', '#26beff', '#75f9ff', '#fa57fc', '#ff9531', '#bd9cff'][stage]
      : colors.light.slice(1)
    p.userData.aura = glow(p, color, 0, boss ? 0.24 : 0.1, 0.746, boss ? 2.7 : 1.8)
  }
  bake(p)
  p.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true
  })
  if (boss) p.scale.setScalar(2.16)
  return p
}
