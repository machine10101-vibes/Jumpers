// The previous stage measured 78 * sqrt(3) metres on each axis.
// Multiplying both axes by sqrt(5) gives exactly five times its footprint.
export const LIMIT = 39 * Math.sqrt(3 * 5)
export const START = 118
export const HALF = 176,
  STEPS = 320
const CELL = (2 * HALF) / STEPS
const { sin, cos, hypot, abs, min, max } = Math
const mix = (a, b, k) => a + (b - a) * k
function smooth(a, b, t) {
  const u = max(0, min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

// Travel clockwise from the landing area. Three stops sit on high ground.
// The last point is the interior junction. Coordinates are [east,south,height].
// Launch and supply offsets are [east,north] from the landing area.
// Spokes list the rim stops connected to the junction.
// Plateaus and routes are built independently of the active portal.
const regions = [
  {
    spokes: [1, 3, 5, 7],
    launch: [
      [-13, 10],
      [13, 10],
    ],
    supplies: [
      [-3, 7],
      [5, 6],
      [-8, 3],
    ],
    stops: [
      [0, START, 12],
      [-66, 82, 5],
      [-108, -1, 33],
      [-84, -76, 10],
      [-9, -98, 36],
      [72, -69, 4],
      [100, 8, 32],
      [68, 94, 9],
      [0, 0, -5],
    ],
    names: [
      'Landing',
      'West orchard',
      'Crown oak',
      'Water gardens',
      'High lawn',
      'River bend',
      'East bluff',
      'Arboretum',
      'River flats',
    ],
    sites: [
      [-125, 68, 4],
      [-68, -124, 9],
      [48, -111, 4],
      [123, -56, 6],
      [125, 81, 8],
    ],
  },
  {
    spokes: [1, 3, 4, 6],
    launch: [
      [-14, 8],
      [9, 15],
    ],
    supplies: [
      [5, 7],
      [-6, 5],
      [-8, 13],
    ],
    stops: [
      [0, START, 6],
      [-83, 104, 12],
      [-95, 28, 37],
      [-118, -54, 2],
      [-38, -97, 33],
      [46, -116, 16],
      [107, -30, 38],
      [79, 61, 6],
      [0, 0, -8],
    ],
    names: [
      'Landing',
      'Sun dunes',
      'Red mesa',
      'Salt flats',
      'West butte',
      'Sand sea',
      'Needle rock',
      'Wind pass',
      'Canyon floor',
    ],
    sites: [
      [-130, 70, 8],
      [-114, -115, 10],
      [13, -65, 0],
      [107, -97, 5],
      [132, 34, 3],
    ],
  },
  {
    spokes: [2, 3, 5, 7],
    launch: [
      [-9, 14],
      [14, 8],
    ],
    supplies: [
      [-5, 6],
      [6, 10],
      [9, 3],
    ],
    stops: [
      [0, START, 15],
      [-58, 69, -4],
      [-116, 18, 35],
      [-65, -60, 14],
      [24, -119, 39],
      [89, -83, -3],
      [112, 27, 37],
      [56, 93, 3],
      [0, 0, -5],
    ],
    names: [
      'Landing',
      'Frozen bay',
      'White peak',
      'Ice bridge',
      'Polar crown',
      'North fjord',
      'Blue ridge',
      'South shelf',
      'Glass lake',
    ],
    sites: [
      [-129, 97, 10],
      [-120, -65, 5],
      [-39, -116, 8],
      [132, -42, 2],
      [111, 91, 5],
    ],
  },
  {
    spokes: [1, 3, 5, 7],
    launch: [
      [-11, 13],
      [11, 13],
    ],
    supplies: [
      [5, 6],
      [-5, 6],
      [10, 6],
    ],
    stops: [
      [0, START, 12],
      [-94, 94, 11],
      [-110, 0, 34],
      [-94, -94, 11],
      [0, -110, 34],
      [94, -94, 11],
      [110, 0, 34],
      [94, 94, 11],
      [0, 0, -13],
    ],
    names: [
      'Landing',
      'Relay 01',
      'West stack',
      'Relay 02',
      'North stack',
      'Relay 03',
      'East stack',
      'Relay 04',
      'Reactor core',
    ],
    sites: [
      [-133, 57, 10],
      [-46, -81, 1],
      [52, -126, 10],
      [129, -59, 5],
      [58, 52, -1],
    ],
  },
  {
    spokes: [1, 2, 5, 6],
    launch: [
      [-8, 15],
      [14, 9],
    ],
    supplies: [
      [6, 6],
      [-7, 8],
      [-11, 4],
    ],
    stops: [
      [0, START, 9],
      [-93, 73, 8],
      [-92, -19, 36],
      [-66, -118, 14],
      [23, -86, 34],
      [104, -89, 7],
      [111, -2, 39],
      [62, 65, 12],
      [0, 0, 18],
    ],
    names: [
      'Landing',
      'Orchid run',
      'Bell heights',
      'Twilight beds',
      'Moonflower',
      'Pollen sea',
      'Lantern peak',
      'Star grove',
      'Bloom heart',
    ],
    sites: [
      [-85, 129, 4],
      [-132, -83, 0],
      [-15, -134, 4],
      [73, -51, 2],
      [116, 78, 7],
    ],
  },
  {
    spokes: [2, 4, 6, 7],
    launch: [
      [-14, 9],
      [10, 14],
    ],
    supplies: [
      [-6, 10],
      [7, 5],
      [-8, 3],
    ],
    stops: [
      [0, START, 11],
      [-78, 86, 4],
      [-116, -22, 33],
      [-85, -109, -6],
      [7, -124, 30],
      [87, -68, 8],
      [116, 22, 36],
      [79, 110, -1],
      [0, 0, -12],
    ],
    names: [
      'Landing',
      'Ejecta ridge',
      'West spire',
      'Impact basin',
      'Apogee',
      'Rift',
      'East spire',
      'Echo crater',
      'Caldera',
    ],
    sites: [[0, 62, 2]],
  },
]
export function clearings(i) {
  return regions[i].sites
}
export function gateSite(stage, random = Math.random) {
  const sites = clearings(stage)
  if (stage === 5) return sites[0].slice(0, 2)
  const [x, z] = sites[Math.floor(random() * sites.length)]
  const a = random() * Math.PI * 2,
    offset = 2 * random()
  return [x + sin(a) * offset, z + cos(a) * offset]
}

// Every jump has a return pad. A traveller can circle the rim or cut through
// the centre. The landing point is always clear of the outgoing pads.
export function routes(i) {
  const { stops, names, spokes, launch, supplies } = regions[i],
    pads = [],
    skyways = [],
    caches = [2, 4, 6].map((k) => {
      // Keep the landing clear and leave the return pads within reach.
      const [x, z] = stops[k],
        scale = 1 + 4.6 / hypot(x, z)
      return [x * scale, z * scale]
    })
  function connect(a, b, links = pads) {
    const [x, z] = stops[a],
      [u, v] = stops[b],
      d = hypot(u - x, v - z)
    let from = [x + (10 * (u - x)) / d, z + (10 * (v - z)) / d]
    if (a === 0) {
      const [east, north] = launch[u < 0 ? 0 : 1]
      from = [east, START - north]
    }
    links.push({ from, to: [u, v], label: names[b], start: a, end: b })
  }
  for (let k = 0; k < 8; k++) {
    const next = (k + 1) % 8
    connect(k, next)
    connect(next, k)
    if (spokes.includes(k)) {
      connect(k, 8)
      connect(8, k)
    } else if (k !== 0) {
      connect(k, 8, skyways)
      connect(8, k, skyways)
    }
  }
  return { pads, skyways, caches, supplies, stops: stops.map(([x, z], id) => ({ id, x, z, name: names[id] })) }
}

// The map, ground material and running bonus share one route network.
// Keep the network independent of which clearing contains the portal.
const networks = []
export function network(stage) {
  if (networks[stage]) return networks[stage]
  const { stops, pads, skyways } = routes(stage)
  const paths = []
  const field = new Float32Array((STEPS + 1) ** 2).fill(8)
  const rocks = obstacles(stage)
  for (const pad of pads) {
    const { start, end } = pad
    if (start > end) continue
    const reverse = pads.find(p => p.start === end && p.end === start)
    const [x, z] = pad.from, [u, v] = reverse.from
    const length = hypot(u - x, v - z)
    const samples = Math.ceil(length / 2)
    const bend = [5, -6, 4, 0, -5, 3][stage] * (start % 2 ? 1 : -1)
    const points = [stops[start]]
    for (let j = 0; j <= samples; j++) {
      const t = j / samples
      const drift = bend * sin(Math.PI * t) * cos(4 * t + end)
      points.push({ x: mix(x, u, t) + drift * (v - z) / length,
        z: mix(z, v, t) - drift * (u - x) / length })
    }
    points.push(stops[end])
    // Pick the smallest detour that clears both supports of each arch.
    // The bends taper off at pad locations, preserving the return path.
    for (const offset of [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20]) {
      const trial = points.map((p, k) => {
        if (k <= 1 || k >= points.length - 2) return p
        const f = (k - 1) / samples
        // Keep short detours near the central arches local so the far
        // end of a spoke cannot swing into a grove on the outer ridge.
        const envelope = end === 8 ? 1 - smooth(15, 39, (1 - f) * length) : 1
        const shift = offset * sin(Math.PI * f) * envelope
        return { x: p.x + shift * (v - z) / length, z: p.z - shift * (u - x) / length }
      })
      if (trial.every(p => rocks.every(o => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 > (o.radius + 3.2) ** 2))) {
        points.splice(0, points.length, ...trial)
        break
      }
    }
    paths.push({ start, end, points })
    // Rasterize only the band surrounding each segment, once per biome.
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1], b = points[j]
      const dx = b.x - a.x, dz = b.z - a.z
      const len2 = max(0.0001, dx * dx + dz * dz)
      const low = (a, b) => Math.floor((min(a, b) + HALF - 6) / CELL)
      const high = (a, b) => Math.ceil((max(a, b) + HALF + 6) / CELL)
      for (let row = low(a.z, b.z); row <= high(a.z, b.z); row++) {
        for (let col = low(a.x, b.x); col <= high(a.x, b.x); col++) {
          const px = col * CELL - HALF - a.x, pz = row * CELL - HALF - a.z
          const t = max(0, min(1, (px * dx + pz * dz) / len2))
          const k = row * (STEPS + 1) + col
          field[k] = min(field[k], hypot(px - t * dx, pz - t * dz))
        }
      }
    }
  }
  return (networks[stage] = { stops, paths, skyways, field })
}
export const trailDistance = (x, z, stage) => sample(network(stage).field, x, z)

const impacts = [
  [0, 0, 51, 21],
  [-89, -101, 39, 17],
  [86, 100, 37, 15],
  [88, -61, 29, 14],
  [-66, 75, 25, 13],
  [-131, 59, 19, 10],
  [40, -95, 17, 10],
  [-107, -40, 18, 9],
  [57, 33, 17, 8],
]
function octagon(x, z) {
  return max(abs(x), abs(z), Math.SQRT1_2 * (abs(x) + abs(z)))
}
function shape(x, z, i) {
  const ax = abs(x),
    az = abs(z),
    r = hypot(x, z)
  const ripple = sin(x * 0.133 + z * 0.086) + 0.52 * cos(x * 0.22 - z * 0.135)
  switch (i) {
    case 0: {
      // Two channels braid around a long central island.
      const bend = 22 * sin(z * 0.039) + 9 * sin(z * 0.079 + 0.8)
      const width = 34 * (1 - smooth(20, 102, az))
      const d = abs(abs(x - bend) - width)
      const valley = -6 + smooth(5, 26, d) * 11 + smooth(32, 81, d) * 8
      const hills = 6 * cos(x * 0.048 + sin(z * 0.061)) + 5 * sin(z * 0.067 - x * 0.013) + ripple
      return valley + hills * smooth(6, 31, d) + 0.3 * sin(z * 0.065)
    }
    case 1: {
      // A sandstone escarpment above wind-carved dunes.
      const cut = abs(x + 0.54 * z - 14 * sin(z * 0.054))
      const dune = sin(z * 0.125 + x * 0.068 + 1.7 * sin(x * 0.035))
      const escarpment =
        11 * smooth(20, 38, cut) + 10 * smooth(46, 64, cut) + 9 * smooth(80, 92, cut)
      const shelves = cos(0.048 * z + 0.028 * x) * 6 + 4 * sin(0.064 * x)
      return -10 + escarpment + (3 * dune + shelves + ripple) * smooth(9, 45, cut) + 1.7 * dune
    }
    case 2: {
      // Glacial tongues cut into a tilted snowfield on either shore.
      const inlet = abs(x + 0.69 * z + 9 * sin(z * 0.057))
      const shore = min(inlet, abs(z - 0.38 * x - 6 * sin(0.083 * x)) + 10)
      const ice = -6 + smooth(19, 45, shore) * 17 + smooth(48, 71, shore) * 11
      const folds = 4 * cos((x - z) * 0.14 + sin(z * 0.064)) + 5 * sin((x + z) * 0.069) + ripple
      return ice + smooth(22, 43, shore) * folds + 0.25 * sin(z * 0.18 + x * 0.064)
    }
    case 3: {
      // Sunken turbine, elevated octagonal lanes and four radial trenches.
      const oct = octagon(x, z)
      const lane = min(ax, az)
      const deck =
        -13 +
        25 * smooth(14, 41, oct) -
        15 * smooth(47, 65, oct) +
        22 * smooth(78, 105, oct) -
        11 * smooth(114, 129, oct)
      return (
        deck -
        10 * (1 - smooth(5, 18, lane)) * smooth(26, 40, oct) +
        9 * smooth(105, 130, min(ax, az))
      )
    }
    case 4: {
      // Six curling petals of high ground divided by deep gullies.
      const curl = 6 * Math.atan2(z, x) + r * 0.054
      const petal = 0.5 + 0.5 * cos(curl)
      const high = 23 * smooth(0.12, 0.91, petal) + 6 * cos(0.093 * r + sin(curl))
      return -6 + high * smooth(8, 43, r) + 21 * (1 - smooth(10, 33, r)) + 1.3 * ripple
    }
    case 5: {
      // Overlapping craters with raised rims and shallow ejecta.
      let y = 4 + 1.25 * ripple + 3 * cos(x * 0.047 + z * 0.021)
      for (const [u, v, w, depth] of impacts) {
        const d = hypot(x - u, z - v) / w
        y += depth * (1.53 * smooth(0.35, 1.02, d) - 0.53 * smooth(1.02, 1.47, d) - 1)
      }
      return y
    }
  }
}

const maps = []
function build(i) {
  const n = STEPS + 1
  const grid = new Float32Array(n * n)
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++)
      grid[row * n + col] = shape(col * CELL - HALF, row * CELL - HALF, i)

  // Propagate a grade bound along the edges and diagonals, in both directions.
  const rise = CELL * 0.79
  for (const sign of [1, -1]) {
    for (let j = 0; j < n * n; j++) {
      const k = sign === 1 ? j : n * n - 1 - j,
        column = j % n
      let y = grid[k]
      if (column) y = min(y, grid[k - sign] + rise)
      if (j >= n) {
        y = min(y, grid[k - n * sign] + rise)
        if (column) y = min(y, grid[k - (n + 1) * sign] + rise * Math.SQRT2)
        if (column < n - 1) y = min(y, grid[k - (n - 1) * sign] + rise * Math.SQRT2)
      }
      grid[k] = y
    }
  }
  // Break sightlines from the landing area with a short ridge above each
  // basin. Keep the flanks open so a climb or launch gives a better view.
  if (i < 5)
    for (const [x, z, y] of clearings(i)) {
      const distance = hypot(x, z - START)
      const nx = -x / distance,
        nz = (START - z) / distance
      const crest = 32 + sin(i + x * 0.1)
      const top = max(y + 11, (regions[i].stops[0][2] + 5 + y) * 0.5 + 4)
      for (let row = 0; row < n; row++) {
        const dz = row * CELL - HALF - z
        for (let col = 0; col < n; col++) {
          const dx = col * CELL - HALF - x,
            k = row * n + col
          const across = dx * nz - dz * nx
          const along = dx * nx + dz * nz - crest + 0.95 * sin(across * 0.24 + i)
          const d = Math.sqrt(along * along + 0.55 * across * across + 5)
          grid[k] = max(grid[k], top - 0.73 * (d - 2.4))
        }
      }
    }
  // Flatten the actual launch and loot footprints with a ramp back to
  // the surrounding slopes. The grade above also limits the ramp gradient.
  const flats = [
    ...clearings(i).map(([x, z, y]) => [x, z, 16.6, y]),
    ...regions[i].stops.map(([x, z, y], k) => [x, z, k === 0 ? 21 : 14, y]),
  ]
  const apron = new Float32Array(grid.length).fill(32)
  const anchors = []
  for (const [x, z, r, level] of flats) {
    let y = level ?? grid[Math.round((z + HALF) / CELL) * n + Math.round((x + HALF) / CELL)]
    for (const [ax, az, ar, ay] of anchors) {
      const gap =
        max(0, (i === 3 ? octagon(x - ax, z - az) : hypot(x - ax, z - az)) - ar - r) * 0.81
      y = max(ay - gap, min(ay + gap, y))
    }
    anchors.push([x, z, r, y])
    // Beyond this radius the bound exceeds the full elevation range.
    const reach = r + 100,
      first = (v) => max(0, Math.floor((v + HALF - reach) / CELL))
    const last = (v) => min(n, Math.ceil((v + HALF + reach) / CELL))
    const end = last(x)
    for (let row = first(z); row < last(z); row++) {
      const dz = row * CELL - HALF - z
      for (let col = first(x); col < end; col++) {
        const k = row * n + col,
          dx = col * CELL - HALF - x
        const distance = Math.sqrt(dx * dx + dz * dz)
        apron[k] = min(apron[k], distance - r)
        const radius = i === 3 ? octagon(dx, dz) : distance
        const bound = 0.81 * max(0, radius - r)
        grid[k] = max(y - bound, min(y + bound, grid[k]))
      }
    }
  }
  // Break up the smooth ramps with foothills, outcrops and glacial ribs.
  // Fade relief away from flat arenas, water and the glacier floor.
  if (i !== 3)
    for (let k = 0; k < grid.length; k++) {
      const t = smooth(0, 19, apron[k])
      if (!t) continue
      const x = (k % n) * CELL - HALF,
        z = Math.floor(k / n) * CELL - HALF
      let uplift
      if (i === 0)
        uplift =
          2.6 * sin(x * 0.082 + sin(z * 0.084)) * cos(z * 0.089) + 0.62 * sin(z * 0.17 + x * 0.104)
      if (i === 1) uplift = 1.88 * sin(z * 0.079 - x * 0.116) + 0.34 * cos(grid[k] * 0.68)
      if (i === 2)
        uplift = 2.18 * (abs(sin(x * 0.11 - z * 0.067)) - 0.5) + 1.44 * cos(x * 0.068 + z * 0.09)
      if (i === 4)
        uplift =
          2.92 * cos(Math.atan2(z, x) * 12 + hypot(x, z) * 0.074) * smooth(38, 100, hypot(x, z))
      if (i === 5) uplift = 1.62 * sin(x * 0.102 + z * 0.077) + 0.41 * cos(z * 0.224 - x * 0.173)
      grid[k] += 0.81 * uplift * t * (i === 0 || i === 2 ? smooth(-5, 4, grid[k]) : 1)
    }
  return grid
}

export function elevations(i) {
  return (maps[i] ??= build(i))
}

// Sample the same two triangles as PlaneGeometry after its -90 degree X rotation.
export function height(x, z, i) {
  return sample(elevations(i), x, z)
}
function sample(data, x, z) {
  const u = min(STEPS, max(0, (x + HALF) / CELL)),
    v = min(STEPS, max(0, (z + HALF) / CELL))
  const col = min(STEPS - 1, Math.floor(u)),
    row = min(STEPS - 1, Math.floor(v))
  const k = row * (STEPS + 1) + col,
    dx = u - col,
    dz = v - row
  const b = data[k + 1],
    c = data[k + STEPS + 1]
  if (dx + dz <= 1) return data[k] * (1 - dx - dz) + b * dx + c * dz
  return data[k + STEPS + 2] * (dx + dz - 1) + b * (1 - dz) + c * (1 - dx)
}

// Line-of-sight sampling for aim assistance, enemy targeting and loot labels.
export function clearPath(from, to, i, lift = 0, offset = 0) {
  const dx = to.x - from.x,
    dz = to.z - from.z
  const count = Math.ceil(hypot(dx, dz) / 1.2)
  for (let j = 1; j < count; j++) {
    const t = j / count
    if (height(from.x + dx * t, from.z + dz * t, i) > mix(from.y + lift, to.y + offset, t) - 0.07)
      return false
  }
  return true
}

// Convert a circular skyline into one that clears the four playable corners.
export function rimDistance(angle, padding = 0) {
  return (LIMIT + padding) / max(abs(sin(angle)), abs(cos(angle)))
}

// Reserve the same footprints for rendering, player collision and loot.
// Keep trunks and spires out of the jump corridors and all potential arenas.
const outcrops = []
export function groves(i) {
  if (outcrops[i]) return outcrops[i]
  const result = [],
    { pads, skyways, caches } = routes(i)
  let seed = 1913 + 149 * i
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sites = clearings(i)
  const lines = [...pads, ...skyways].map((p) => [p.from, p.to])
  for (const site of sites) for (const summit of caches) lines.push([site, summit])
  for (let j = 0; j < 1450 && result.length < 48; j++) {
    const x = 282 * rand() - 141,
      z = 282 * rand() - 141
    if (max(abs(x), abs(z)) < 34 || hypot(x, z - START) < 26) continue
    if (result.some((p) => hypot(x - p.x, z - p.z) < 19)) continue
    if (sites.some(([a, b]) => hypot(x - a, z - b) < 23)) continue
    if (regions[i].stops.some(([a, b]) => hypot(x - a, z - b) < 21)) continue
    if (
      lines.some(([[u, v], [a, b]]) => {
        const dx = a - u,
          dz = b - v
        const t = min(1, max(0, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz)))
        return hypot(x - u - dx * t, z - v - dz * t) < 9
      })
    )
      continue
    const y = height(x, z, i)
    if (i === 0 && y < 0) continue
    if (abs(height(x + 1, z, i) - y) + abs(height(x, z + 1, i) - y) > 0.82) continue
    const size = 0.72 + rand() * 0.62
    result.push({ x, z, size, radius: [1.2, 2.65, 1.88, 2.44, 1.41, 2][i] * size + 0.35 })
  }
  return (outcrops[i] = result)
}
export function obstacles(i) {
  const inner = [-26, -18, 18, 26].flatMap((x) => [-17, 17].map((z) => ({ x, z, radius: 1.52 })))
  return [...inner, ...groves(i)]
}
