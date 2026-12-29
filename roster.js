// Five species per attack family. Regional names follow the order in world.regions.
// Vitality, pace and recovery are multipliers on the existing difficulty curve.
const species = [
  // Ground hunters
  [
    'scarab',
    1,
    1,
    1,
    1.6,
    1,
    [
      'Bark Scarab',
      'Coal Scarab',
      'Rime Scarab',
      'Pulse Scarab',
      'Saffron Scarab',
      'Eclipse Scarab',
    ],
  ],
  [
    'hound',
    0.84,
    1.24,
    0.93,
    1.9,
    0.35,
    ['Bramble Hound', 'Cinder Jackal', 'Glacier Wolf', 'Static Hyena', 'Dusk Fox', 'Crater Hound'],
  ],
  [
    'mantis',
    0.9,
    1.08,
    0.87,
    2.4,
    1.45,
    ['Orchid Reaper', 'Slag Sickle', 'Prism Mantis', 'Arc Carver', 'Sun Scythe', 'Pale Harvester'],
  ],
  [
    'scorpion',
    1.16,
    0.85,
    1.09,
    2.2,
    0.54,
    ['Resin Sting', 'Lava Stinger', 'Needleback', 'Volt Tail', 'Honey Barb', 'Void Scorpion'],
  ],
  [
    'ram',
    1.1,
    0.92,
    1.11,
    1.35,
    0,
    ['Root Boar', 'Kiln Ram', 'Frost Tusk', 'Coil Bison', 'Amber Horn', 'Meteor Ram'],
  ],
  // Hovering shooters
  [
    'wisp',
    1,
    1,
    1,
    10,
    1,
    ['Pollen Wisp', 'Flare Wisp', 'Snow Wisp', 'Phase Wisp', 'Sundrop', 'Echo Wisp'],
  ],
  [
    'ray',
    1.12,
    0.96,
    1.06,
    14,
    1.36,
    ['Canopy Ray', 'Thermal Skate', 'Ice Sail', 'Plasma Manta', 'Silk Glider', 'Lunar Ray'],
  ],
  [
    'wasp',
    0.78,
    1.3,
    0.89,
    7,
    1.12,
    ['Vine Wasp', 'Forge Hornet', 'Frost Gnat', 'Spark Wasp', 'Coronal Bee', 'Dust Wasp'],
  ],
  [
    'medusa',
    1.23,
    0.73,
    1.14,
    17,
    0.36,
    ['Spore Bell', 'Cinder Bloom', 'Crystal Jelly', 'Livewire', 'Lantern Bell', 'Gravity Bell'],
  ],
  [
    'kite',
    0.87,
    1.09,
    0.91,
    12,
    1.16,
    ['Thorn Kite', 'Ash Kestrel', 'Mirror Owl', 'Storm Crow', 'Golden Ibis', 'Night Vulture'],
  ],
  // Heavy artillery
  [
    'turret',
    1,
    1,
    1,
    17,
    0,
    ['Husk Battery', 'Smelter', 'Shiver Pod', 'Dynamo', 'Daybreak Cannon', 'Null Battery'],
  ],
  [
    'crab',
    1.13,
    0.82,
    1.05,
    15,
    0.36,
    ['Mangrove Crab', 'Magma Crab', 'Blue Claw', 'Relay Crab', 'Topaz Claw', 'Moon Crab'],
  ],
  [
    'walker',
    0.93,
    1.18,
    0.94,
    19,
    0,
    [
      'Seed Walker',
      'Blast Strider',
      'Ice Walker',
      'Tesla Strider',
      'Star Strider',
      'Orbital Walker',
    ],
  ],
  [
    'tortoise',
    1.29,
    0.62,
    1.18,
    13,
    0,
    [
      'Moss Bastion',
      'Obsidian Shell',
      'Floe Fortress',
      'Capacitor',
      'Solar Bastion',
      'Darkside Shell',
    ],
  ],
  [
    'wyrm',
    0.78,
    1.33,
    0.86,
    21,
    0.26,
    ['Fern Cobra', 'Fumarole', 'Snow Adder', 'Current Wyrm', 'Halo Cobra', 'Rift Serpent'],
  ],
]

export const rosters = Array.from({ length: 6 }, (_, stage) =>
  species.map(([form, vitality, pace, recovery, range, strafe, names], id) => ({
    id,
    stage,
    form,
    name: names[stage],
    type: Math.floor(id / 5),
    vitality,
    pace,
    recovery,
    range,
    strafe,
  })),
)

// Shuffle each family independently, then interleave. A wave of three always
// has one of each role. Scripted reinforcements cannot deplete the natural deck.
export function encounters(stage, random = Math.random) {
  const list = rosters[stage]
  const draw = (choices) => {
    const bag = []
    return () => {
      if (!bag.length) bag.push(...choices)
      return bag.splice(Math.floor(random() * bag.length), 1)[0]
    }
  }
  const roles = [0, 1, 2]
  const role = draw(roles)
  const families = roles.map((type) => list.filter((m) => m.type === type))
  const regular = families.map(draw)
  const reinforcement = families.map(draw)
  return (type) => (type == null ? regular[role()]() : reinforcement[type]())
}

// The field guide and combat animation sample the same attack timelines.
export function attackTiming(type, attacks) {
  const kind = type === 3 ? ['rail', 'fan', 'slam'][attacks % 3] : ['bite', 'bolt', 'mortar'][type]
  const wind = [0.22, 0.44, 0.47, 0.54][type]
  const lock = { bite: 0.46, bolt: 0.33, mortar: 1, rail: 1.16, fan: 0.59, slam: 0.89 }[kind]
  return { kind, wind, lock }
}
