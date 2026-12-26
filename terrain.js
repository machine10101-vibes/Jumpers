// The playable footprint is a square. Scale both axes equally for 3x the area.
export const LIMIT = 39 * Math.sqrt(3)
export const START = 47
export const HALF = 88,
  STEPS = 220
const CELL = (2 * HALF) / STEPS
const { sin, cos, hypot, abs, min, max } = Math
const mix = (a, b, k) => a + (b - a) * k
function smooth(a, b, t) {
  const u = max(0, min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

// Each pair of summits is reached by an uphill approach or a chain of lifts.
// The gate shelf stays wide enough for the complete charging circle and prongs.
export const landscapes = [
  {
    gate: [-8, -42, -3],
    start: 8,
    summits: [
      [-5, 15],
      [6, 12],
    ],
  },
  {
    gate: [10, -43, 1],
    start: 4,
    summits: [
      [6, 12],
      [-6, 17],
    ],
  },
  {
    gate: [-12, -41, 0],
    start: 9,
    summits: [
      [-7, 18],
      [4, 14],
    ],
  },
  {
    gate: [0, -44, -2],
    start: 10,
    summits: [
      [4, 12],
      [4, 12],
    ],
  },
  {
    gate: [9, -40, 1],
    start: 7,
    summits: [
      [-4, 17],
      [8, 16],
    ],
  },
  {
    gate: [0, -35, 1],
    start: 11,
    summits: [
      [0, 14],
      [0, 14],
    ],
  },
]

// Build every clearing on every visit. Choosing the active one never
// changes the terrain, so the relief map cannot reveal a new gate.
export function clearings(i) {
  const center = landscapes[i].gate
  if (i === 5) return [center]
  const [nw, ne, sw, se] = [
    [3, -2, 1, 4],
    [-4, 1, 3, -3],
    [2, -1, -1, 3],
    [2, 2, 0, 0],
    [-3, 4, 3, -2],
  ][i]
  return [center, [-48, -45, nw], [48, -45, ne], [-48, 43, sw], [48, 43, se]]
}

export function gateSite(stage, random = Math.random) {
  const sites = clearings(stage)
  if (stage === 5) return sites[0].slice(0, 2)
  const [x, z] = sites[Math.floor(random() * sites.length)]
  const a = random() * Math.PI * 2,
    offset = 2 * random()
  return [x + Math.sin(a) * offset, z + Math.cos(a) * offset]
}

export function routes(i) {
  const pads = [],
    caches = []
  for (const side of [-1, 1]) {
    const [z] = landscapes[i].summits[side < 0 ? 0 : 1]
    caches.push([side * 51, z])
    pads.push(
      {
        from: [side * 12, 36],
        to: [side * 27, 7],
        label: ['Foothills', 'Dune pass', 'Ice shelf', 'Inner ring', 'Flower pass', 'Crater rim'][
          i
        ],
      },
      { from: [side * 26, 2], to: [side * 47, z], label: 'Summit cache' },
      {
        from: [side * 47, z - 8],
        to: [side * 21, -32],
        label: [
          'North bluff',
          'Far dunes',
          'North pass',
          'Upper deck',
          'North meadow',
          'Outer ring',
        ][i],
      },
    )
  }
  return { pads, caches }
}

// Squared-off benches for the engineered stages, rounded rock shelves elsewhere.
function shape(x, z, i) {
  const { gate, start, summits } = landscapes[i]
  const ax = abs(x),
    az = abs(z)
  const r = hypot(x, z)
  const oct = max(ax, az, 0.7071 * (ax + az))
  const ripple = 0.64 * sin(x * 0.18 + z * 0.12) + 0.42 * sin(x * 0.31 - z * 0.17)
  let y
  switch (i) {
    case 0: {
      // A winding stream bed between two grass-covered terraces.
      const d = abs(x - 8 * sin(z * 0.103))
      y =
        -3.5 +
        smooth(3, 19, d) * 5 +
        smooth(24, 49, d) * 5 +
        3 * cos(z * 0.128 + x * 0.048) +
        ripple
      y += 7 * smooth(28, 52, az) * smooth(20, 44, ax)
      break
    }
    case 1: {
      // Parallel dunes interrupted by a diagonal canyon.
      const ridge = z * 0.179 + x * 0.085 + sin(x * 0.092)
      y =
        3 +
        4.1 * cos(ridge) +
        2.6 * sin(ridge * 0.54 - 0.47) +
        ripple -
        6 * (1 - smooth(3, 15, abs(x + 0.42 * z - 6))) +
        8 * smooth(38, 61, ax)
      break
    }
    case 2: {
      // A glacial divide with alternating troughs and high snowfields.
      const divide = abs(x + 10 * sin(z * 0.079))
      y =
        -4 +
        14 * (1 - smooth(2, 24, divide)) +
        smooth(24, 53, divide) * 14 +
        2.2 * cos(0.15 * z) +
        1.3 * ripple +
        5 * smooth(34, 63, az)
      break
    }
    case 3: // Low reactor pit, octagonal ring, raised outer decks.
      y =
        -6 +
        smooth(8, 22, oct) * 12 -
        smooth(24, 35, oct) * 7 +
        smooth(37, 55, oct) * 11 -
        5 * smooth(3, 14, min(ax, az)) * (1 - smooth(42, 53, oct))
      break
    case 4: {
      // Overlapping flower-shaped mesas and a saddle through the middle.
      const blooms =
        cos(x * 0.132 + sin(z * 0.087)) * cos(z * 0.145) + 0.44 * sin(x * 0.096 + z * 0.099)
      y = -5 + 13 * smooth(-0.66, 0.86, blooms) + 1.5 * ripple + 6 * smooth(32, 55, r)
      break
    }
    case 5: // A sunken lunar court and concentric ramps with four raised spurs.
      y =
        -4 +
        11 * smooth(10, 26, r) -
        6 * smooth(27, 39, r) +
        12 * smooth(40, 62, r) +
        4 * (1 - smooth(2, 14, abs(ax - az)))
  }
  const [z0, peak] = summits[x < 0 ? 0 : 1]
  const d = hypot(ax - 48, z - z0)
  y = mix(y, peak - 6, 1 - smooth(17, 28, d))
  y = mix(y, peak, 1 - smooth(10, 19, d))
  y = mix(y, start, 1 - smooth(12, 30, hypot(x, (z - START) * 0.84)))
  y = mix(y, gate[2], 1 - smooth(17, 34, hypot(x - gate[0], z - gate[1])))
  return y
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
      const crest = 28 + sin(i + x * 0.1)
      const top = max(landscapes[i].start + 2, y + 10)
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
  const { pads, caches } = routes(i)
  const flats = [
    ...clearings(i).map(([x, z, y]) => [x, z, 16, y]),
    ...pads.map(({ from }) => [...from, 3]),
    ...caches.map((point) => [...point, 2]),
  ]
  const anchors = []
  for (const [x, z, r, level] of flats) {
    let y = level ?? grid[Math.round((z + HALF) / CELL) * n + Math.round((x + HALF) / CELL)]
    for (const [ax, az, ar, ay] of anchors) {
      const gap = max(0, hypot(x - ax, z - az) - ar - r) * 0.81
      y = max(ay - gap, min(ay + gap, y))
    }
    anchors.push([x, z, r, y])
    for (let row = 0; row < n; row++) {
      const dz = row * CELL - HALF - z
      for (let col = 0; col < n; col++) {
        const k = row * n + col,
          dx = col * CELL - HALF - x
        const bound = 0.81 * max(0, Math.sqrt(dx * dx + dz * dz) - r)
        grid[k] = max(y - bound, min(y + bound, grid[k]))
      }
    }
  }
  return grid
}

export function elevations(i) {
  return (maps[i] ??= build(i))
}

// Sample the same two triangles as PlaneGeometry after its -90 degree X rotation.
export function height(x, z, i) {
  const data = elevations(i)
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
