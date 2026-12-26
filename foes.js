import { V, tau, group, orb, rock, plate, box, cyl, hoop, rod, bake, sides } from './models.js'
import { glow } from './world.js'
export const lords = [
  'Briar Matron',
  'The Kiln',
  'Glacial Seraph',
  'Deep Conductor',
  'Sun Eater',
  'Regent of Silence',
]
export function beast(type, stage, elite) {
  const p = group(),
    boss = type === 3
  const c =
    elite === 1
      ? '#f8491a'
      : elite === 2
        ? '#1acfff'
        : boss
          ? ['#d28841', '#cf3b28', '#8accff', '#904cd9', '#f6ac40', '#d9d9ff'][stage]
          : ['#b44157', '#ff924b', '#9271b6'][type]
  const d = '#201831',
    l = elite === 2 ? '!#83ffff' : '!#fff0a1',
    fire = elite === 2 ? '!#10ddff' : '!#ff373a'
  if (type === 0) {
    orb(p, d, 0, 0, 0, 0.65, 0.43, 0.89)
    rock(p, c, 0, 0.22, -0.06, 0.89, 0.52, 1.05)
    for (let s of sides) {
      for (let i = -1; i <= 1; i++) {
        let a = V(0.76 * s, -0.016, i * 0.53)
        rod(p, c, V(0, 0.021, i * 0.31), a, 0.145)
        rod(p, d, a, V(s * 1.03, -0.66, 0.63 * i + 0.18), 0.14, 0.12)
      }
      rod(p, '#ffdfaa', V(s * 0.35, -0.12, 0.55), V(s * 0.241, -0.26, 1.05), 0.113, 0.21)
      orb(p, l, s * 0.221, 0.015, 0.827, 0.124, 0.085, 0.075)
    }
  } else if (type === 1) {
    rock(p, d, 0, 0, 0, 0.479, 0.65, 0.48)
    rock(p, l, 0, 0, 0.266, 0.29, 0.348, 0.289)
    hoop(p, c, 0, 0, 0, 0.713, 0.085, 0.32)
    for (let s of sides) rock(p, c, s * 0.624, 0.15, 0, 0.21, 0.676, 0.18, 0, 0, -s * 0.575)
    rock(p, fire, 0, -0.62, 0, 0.135, 0.49, 0.12)
  } else if (type === 2) {
    cyl(p, d, 0, -0.46, 0, 0.723, 1, 0.6, 6)
    plate(p, c, 0, 0.111, 0, 1.51, 1.09, 0.97)
    plate(p, d, 0, 0.143, 0.43, 1.22, 0.36, 0.35)
    box(p, l, 0, 0.14, 0.62, 0.736, 0.089, 0.05)
    for (let s of sides) cyl(p, d, s * 0.56, 0.56, 0.24, 0.273, 1.35, 1, 8, 1.09)
  } else {
    orb(p, d, 0, 0.16, 0, 0.91, 1.19, 0.69)
    rock(p, c, 0, 0.76, -0.15, 1.21, 0.91, 0.86)
    orb(p, fire, 0, 0.24, 0.636, 0.515, 0.52, 0.18)
    orb(p, l, 0, 0.24, 0.745, 0.25, 0.29, 0.19)
    for (let j = 0; j < 3; j++) rock(p, c, 0, -0.43 - 0.247 * j, 0.23, 0.667 - 0.088 * j, 0.26, 0.467)
    for (let s of sides) {
      rock(p, c, s * 1.09, 0.424, 0, 0.457, 0.659, 0.524, 0.13, 0, s * 0.53)
      rod(p, d, V(s * 0.926, 0.33, 0), V(s * 1.5, -0.37, 0.19), 0.238)
      rock(p, c, s * 1.46, -0.55, 0.245, 0.36, 0.63, 0.391)
      for (let j = -1; j <= 1; j++)
        rod(
          p,
          '#fff2be',
          V(s * 1.46 + 0.159 * j, -0.693, 0.293),
          V(s * 1.32 + 0.16 * j, -1.46, 0.78),
          0.115,
          0.036,
        )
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
    if (stage > 1) hoop(p, l, 0, 0.95, -0.83, 1.68, 0.028)
    if (stage === 5)
      for (let i = 0; i < 12; i++) {
        let a = (tau * i) / 12
        rock(p, l, 2.02 * Math.sin(a), 0.95 + 2.02 * Math.cos(a), -0.91, 0.087, 0.268, 0.082, 0, 0, -a)
      }
  }
  if (elite || type === 1 || boss) glow(p, elite === 2 ? '#26beff' : '#ff4632', 0, 0.1, 0.746, 2.7)
  bake(p)
  if (boss) p.scale.setScalar(2.16)
  return p
}
