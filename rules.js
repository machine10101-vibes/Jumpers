export const kits = [
  {
    name: 'Striker',
    role: 'Gunner',
    hp: 140,
    speed: 8,
    desc: 'Twin sidearms and a rocket salvo. Keep firing while you dodge.',
    skills: [
      ['Twin sparks', 'Alternate pistols at high speed.', 'bolt', 0.131],
      ['Breach round', 'Pierce a line of targets.', 'shot', 3.5],
      ['Thruster dash', 'Burst forward through attacks.', 'dash', 4],
      ['Skyfall', 'Launch eight seeking rockets.', 'storm', 10],
    ],
  },
  {
    name: 'Kestrel',
    role: 'Tracker',
    hp: 104,
    speed: 9.7,
    desc: 'Smart arrows lock on while you move. Light armor favors distance.',
    skills: [
      ['Homing bow', 'Track the nearest threat in view.', 'bow', 0.374],
      ['Split flight', 'Fire at up to five targets.', 'storm', 3],
      ['Slipstream', 'Blink forward and vault skyward.', 'dash', 3.4],
      ['Star shower', 'Rain arrows on a wide area.', 'burst', 8],
    ],
  },
  {
    name: 'Wraith',
    role: 'Ambusher',
    hp: 121,
    speed: 8.7,
    desc: 'Strike from behind or out of stealth for guaranteed critical hits.',
    skills: [
      ['Needler', 'Fire a precision round.', 'shot', 0.31],
      ['Night blade', 'Slash nearby enemies.', 'blade', 3],
      ['Vanish', 'Disappear for three seconds or until you attack.', 'eye', 6],
      ['Execution', 'Heavy shot. A kill resets its cooldown.', 'cross', 9],
    ],
  },
  {
    name: 'Foundry',
    role: 'Heavy',
    hp: 215,
    speed: 6.7,
    desc: 'An armored two-weapon chassis. Each firing mode carries its own equipment.',
    skills: [
      ['Rotor / Siege', 'Chain gun or explosive shells.', 'gear', 0.097],
      ['Shock piston', 'Stun nearby hostiles.', 'burst', 5],
      ['Bulldoze', 'Charge with invulnerable armor.', 'dash', 5],
      ['Reconfigure', 'Switch weapon and equipment.', 'swap', 0.6],
    ],
  },
]
export const gear = [
  ['Repair cell', 'Restore 55% of maximum health.', 'plus', 23],
  ['Arc mine', 'Blast all enemies within 19 m.', 'burst', 18],
  ['Overclock', 'Double fire rate for 8 seconds.', 'bolt', 25],
]
export const items = [
  ['Rocket pod', 'Chance to fire a tracking missile.', 'storm'],
  ['Arc relay', 'Chance to jump lightning between foes.', 'bolt'],
  ['Razor lens', '+10% critical chance.', 'cross'],
  ['Fuel pack', '+17% attack speed.', 'dash'],
  ['Iron heart', '+30 maximum health.', 'plus'],
  ['Burn core', '+16% damage.', 'burst'],
  ['Leech fang', 'Restore 4 HP on kill.', 'blade'],
  ['Boot jets', '+12% move speed.', 'wing'],
  ['Halo', 'Reduce incoming damage.', 'gear'],
  ['Scrap', 'Spent first at printers and cauldrons.', 'cube'],
]
export const tierNames = ['Calm', 'Rising', 'Severe', 'Brutal', 'Frenzy', 'Chaos', 'Abyss']
export function scale(seconds, stage, loops, mode) {
  let index = stage + loops * 5
  let pressure = (seconds / 110 + index * 0.642) * [0.68, 1, 1.38][mode]
  return {
    level: 1 + Math.floor(pressure * 2),
    power: [0.76, 1, 1.25][mode] * (1 + pressure * 0.34),
    price: Math.ceil(13 + pressure * 5),
    pressure,
  }
}
export function route(stage, loops, planet) {
  return stage === 4 && planet ? { stage: 0, loops: loops + 1 } : { stage: stage + 1, loops }
}
export function scrap(inv, i) {
  if (i < 0 || i >= 9) return 0
  let n = Math.min(inv[i], 10)
  inv[i] -= n
  inv[9] += n
  return n
}
export function payment(inv, cost, random = Math.random) {
  let next = inv.slice()
  while (cost-- > 0) {
    let pool = next.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0)
    if (!pool.length) return null
    next[next[9] > 0 ? 9 : pool[Math.floor(random() * pool.length)]]--
  }
  return next
}
// One Set is shared by all hits descending from the same root hit.
export function proc(inv, index, coeff, seen, random = Math.random) {
  if (
    !inv[index] ||
    seen.has(index) ||
    random() >= Math.min(0.87, [0.19, 0.23][index] * inv[index]) * coeff
  )
    return false
  seen.add(index)
  return true
}
