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
      ['Thruster dash', 'Dash in your move direction or forward at rest.', 'dash', 4],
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
  {
    name: 'Lancer',
    role: 'Vanguard',
    hp: 158,
    speed: 9.4,
    desc: 'Keep swinging to chain two wide cuts into a piercing energy thrust.',
    skills: [
      ['Tidal edge', 'Sweep twice, then fire a spear wave.', 'spear', 0.38],
      ['Skewer', 'Pierce a line with a charged lance.', 'shot', 3.8],
      ['Jet vault', 'Launch forward and upward.', 'wing', 3.3],
      ['Maelstrom', 'Spin three times, then shatter the ground.', 'orbit', 9],
    ],
  },
  {
    name: 'Comet',
    role: 'Bombardier',
    hp: 136,
    speed: 8,
    desc: 'Brace a plasma cannon or launch into the air to shell groups from above.',
    skills: [
      ['Plasma drum', 'Detonate a shell at the point of aim.', 'burst', 0.59],
      ['Carpet fire', 'Walk five blasts down a line.', 'storm', 5],
      ['Recoil jump', 'Blast backward into the air.', 'dash', 3.6],
      ['Solar rail', 'Channel a piercing beam in four pulses.', 'bolt', 10],
    ],
  },
  {
    name: 'Vesper',
    role: 'Duelist',
    hp: 119,
    speed: 10.2,
    desc: 'Cut with twin blades. Every fourth swing throws a pair of ranged crescents.',
    skills: [
      ['Scissor cut', 'Alternate blades. Fourth hit flies out.', 'twins', 0.24],
      ['Rose fan', 'Hurl knives at up to five enemies.', 'storm', 3.5],
      ['Afterimage', 'Phase through danger in your move direction.', 'dash', 2.6],
      ['Nightfall', 'Chain six cuts across visible targets.', 'blade', 9.5],
    ],
  },
  {
    name: 'Bastion',
    role: 'Sentinel',
    hp: 234,
    speed: 6.8,
    desc: 'Bring a furnace hammer and tower shield. Each third blow sends a shock downrange.',
    skills: [
      ['Forge hammer', 'Slam twice, then launch a shockwave.', 'hammer', 0.63],
      ['Shield quake', 'Stun enemies around you.', 'easy', 5.2],
      ['Iron guard', 'Block all damage for two seconds.', 'gear', 7],
      ['Fault line', 'Erupt the ground seven times ahead.', 'burst', 10],
    ],
  },
  {
    name: 'Orbit',
    role: 'Weaver',
    hp: 112,
    speed: 9,
    desc: 'Control a pair of gravity rings. Bind enemies in place and collapse the field.',
    skills: [
      ['Binary star', 'Fire a pair of staggered bolts.', 'orbit', 0.43],
      ['Gravity well', 'Pull nearby foes to the impact point.', 'cross', 5],
      ['Phase shift', 'Blink in your move direction and heal 12% HP.', 'wing', 6],
      ['Eclipse', 'Pulse three times, then implode.', 'burst', 11],
    ],
  },
]
export const gear = [
  ['Repair cell', 'Restore 55% of maximum health.', 'cell', 23],
  ['Arc mine', 'Blast all enemies within 19 m.', 'mine', 18],
  ['Overclock', 'Double fire rate for 8 seconds.', 'clock', 25],
]
export const items = [
  ['Rocket pod', 'Chance to fire a tracking missile.', 'pod'],
  ['Arc relay', 'Chance to jump lightning between foes.', 'relay'],
  ['Razor lens', '+10% critical chance.', 'lens'],
  ['Fuel pack', '+17% attack speed.', 'fuel'],
  ['Iron heart', '+30 maximum health.', 'heart'],
  ['Burn core', '+16% damage.', 'ember'],
  ['Leech fang', 'Restore 4 HP on kill.', 'fang'],
  ['Boot jets', '+12% move speed.', 'jets'],
  ['Halo', 'Reduce incoming damage.', 'halo'],
  ['Scrap', 'Spent first at printers and cauldrons.', 'scrap'],
]
export const tierNames = ['Calm', 'Rising', 'Severe', 'Brutal', 'Frenzy', 'Chaos', 'Abyss']
export const rageThreshold = 0.47
export const enraged = (enemy) => enemy.hp < enemy.max * rageThreshold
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

export const exposureTime = 2.4
