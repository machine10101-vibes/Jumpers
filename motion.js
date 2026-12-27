// Animation runs on simulation time. Local +Z is forward and +X is the pilot's left.
const { sin, cos, PI, atan2, hypot, acos } = Math
const sat = (n) => Math.min(1, Math.max(0, n))
const mix = (x, y, k) => x + (y - x) * k
export const ease = (n) => {
  const u = sat(n)
  return u * u * (3 - 2 * u)
}
export const pulse = (t, rise, end) => ease(t / rise) * (1 - ease((t - rise) / (end - rise)))
const idle = { x: 0, z: 0, phase: 0, turn: 0, sprint: 0, air: 0, land: 0, drive: 0 }

export function locomotion(r, dt, dx, dz, speed, sprint) {
  if (!dt) return
  const g = (r.model.gait ??= { ...idle, yaw: r.yaw })
  const weight = r.id === 3 || r.id === 7
  const blend = 1 - Math.exp(-dt * (weight ? 12 : 18))
  const travel = hypot(dx, dz),
    stride = Math.max(dt * speed, travel, 0.00001)
  g.x = mix(g.x, dx / stride, blend)
  g.z = mix(g.z, dz / stride, blend)
  g.sprint = mix(g.sprint, +!!sprint, blend)
  const yaw = r.yaw - g.yaw
  g.turn = mix(g.turn, Math.max(-1, Math.min(1, atan2(sin(yaw), cos(yaw)) / (dt * 4))), blend)
  g.yaw = r.yaw
  // Keep the lead knee on takeoff. Restart from that foot when it touches down.
  if (!g.flying && r.air) g.lead = cos(g.phase) > 0 ? 1 : -1
  if (g.flying && !r.air) {
    g.landed = r.t - dt * 0.5
    g.force = sat(-g.vertical / 11)
    g.phase = g.lead > 0 ? 0 : PI
  }
  g.land = pulse(r.t - (g.landed ?? -1), 0.077, weight ? 0.36 : 0.275) * (g.force || 0)
  g.flying = r.air > 0
  g.vertical = r.jump
  g.air = mix(g.air, sat(r.air * 2.8), 1 - Math.exp(-dt * 23))
  g.drive = mix(g.drive, sat(travel / (speed * dt)), blend)
  if (r.id === 3 && !r.swap) g.rotor = (g.rotor || 0) + dt * (1 + 20 * ease(r.fire / 0.18))
  if (!g.flying && !(r.dash > 0 && r.id !== 7)) {
    // Measured travel drives the cycle. Bound cadence at extreme item stacks.
    g.phase += Math.min(dt * 17, (travel * (weight ? 1.49 : 1.43)) / (1 + 0.23 * g.sprint))
  }
}

// Two-link solve in the plane through the hip and ankle. Compensate for the
// small forward knee offset and the heel pivot on the mesh.
function leg(m, i, x, y, z, toe) {
  const h = m.legs[i],
    k = m.knees[i],
    f = m.feet[i]
  const drop = hypot(x, y),
    d = Math.min(1.028, Math.max(0.16, hypot(drop, z)))
  const upper = 0.535,
    lower = 0.493
  const a =
    atan2(-z, drop) -
    acos(Math.min(1, (d * d + upper * upper - lower * lower) / (2 * d * upper))) +
    0.08
  const b = acos(Math.min(1, (d * d - upper * upper - lower * lower) / (2 * upper * lower))) - 0.182
  const roll = atan2(x, y)
  h.rotation.set(a, 0, roll, 'ZXY')
  k.rotation.x = b
  f.rotation.set(toe - a - b, (i ? 1 : -1) * 0.1, -roll, 'XZY')
}

// Key the strike to the same beat that applies damage. Retain only its visual
// follow-through beyond the input lock so a new skill can interrupt recovery.
function action(m, r, t) {
  if (r?.cast) m.animation = { cast: r.cast, start: t - r.cast.elapsed }
  if (!m.animation) return null
  const { cast: a, start } = m.animation
  const time = t - start,
    hit = time - a.wind,
    last = hit - (a.beats - 1) * a.interval
  const heavy = m.id === 7 || m.id === 5
  const recovery = heavy ? 0.29 : a.melee ? 0.19 : 0.167
  if (last >= recovery) {
    m.animation = null
    return null
  }
  const prep = ease(time / (a.wind * 0.68))
  const fade = 1 - ease((last - 0.038) / (recovery - 0.038))
  const load = prep * (1 - ease((hit + a.wind * 0.44) / (a.wind * 0.44)))
  const strike = ease((hit + Math.min(0.12, a.wind * 0.54)) / Math.min(0.12, a.wind * 0.54))
  // Lighter wrists finish sooner. The return swing damps before resting.
  const follow = ease(hit / (heavy ? 0.092 : 0.065)) + 0.125 * pulse(hit - 0.033, 0.047, 0.133)
  const beat = Math.max(0, Math.min(a.beats - 1, Math.floor(hit / a.interval)))
  const since = hit - beat * a.interval
  const kick =
    (pulse(since, heavy ? 0.039 : 0.024, Math.min(heavy ? 0.192 : 0.142, a.interval)) -
      0.17 * pulse(since - 0.066, 0.041, 0.113)) *
    fade
  // The shoulder absorbs the recoil a beat after the wrist. Let its
  // motion overlap the next trigger pull on the faster automatic weapons.
  const absorb = (s) =>
    pulse(s, 0.062, heavy ? 0.235 : 0.164) - 0.28 * pulse(s - 0.092, 0.084, 0.207)
  const recoil = fade * (absorb(since) + (beat > 0 ? absorb(since + a.interval) : 0))
  const side = (a.hand ? 1 : -1) * ((m.id === 4 || m.id === 7) && a.combo === 1 ? -1 : 1)
  const sweep = a.melee ? side * (prep * (1 - strike) - 0.87 * follow) * fade : 0
  return {
    ...a,
    hit,
    last,
    beat,
    since,
    kick,
    recoil,
    load,
    strike,
    follow,
    sweep,
    weight: prep * fade,
  }
}

export function pose(m, t, r = null, pitch = 0) {
  const { id, rig, body, head } = m
  const g = m.gait ?? idle
  const a = action(m, r, t),
    w = a?.weight ?? 0
  const heavy = id === 3 || id === 7
  const walk = g.drive * (1 - g.air),
    pace = g.sprint * walk
  const cycle = g.phase,
    breath = sin(t * 2.86),
    step = sin(cycle) * walk
  const hold = (id < 4 || id === 5 || id === 8) && !a?.melee ? ease((r?.fire || 0) / 0.18) : 0
  const aim = Math.max(hold, w)
  const tracking = (m.aimYaw ?? 0) * aim
  const age = t - (m.utilityAt ?? -5)
  const duration = [0.31, 0.44, 0.43, 0.52, 0.61, 0.52, 0.29, 2.02, 0.36][id]
  const dash =
    pulse(age, 0.065, duration) * 0.4 +
    ease(age / 0.065) * (1 - ease((age - duration * 0.68) / (duration * 0.32))) * 0.6
  const guard = id === 7 ? ease(age / 0.12) * (1 - ease((age - 1.93) / 0.16)) : 0
  const drive = id === 7 ? 0 : dash
  const slide = id === 6 || id === 2 ? drive : 0
  const vault = id === 4 ? ease(age / 0.61) : 0
  const curl = sin(vault * PI)
  const hurt = m.hurt
  const flinch = hurt ? pulse(t - hurt.t, 0.046, 0.325) * hurt.strength : 0
  const hx = (hurt?.x || 0) * flinch,
    hz = (hurt?.z || 0) * flinch
  const sweep = a?.sweep || 0,
    kick = a?.kick || 0,
    load = a?.load || 0
  const spin = id === 4 && a?.i === 3
  const turns = spin ? sat(a.hit / (a.interval * 3)) : 0
  const leap = sin(turns * PI)
  const hammer = id === 7 && a && a.hand === 0 && a.i !== 4
  const shield = id === 7 && a?.i === 1
  const piston = id === 3 && a?.i === 1
  const cannon = id === 5 || (id === 3 && r?.swap)
  const braceShot = cannon || (id === 2 && a?.i === 3)
  // Start the transfer at the hips and let the head and weapon lag behind.
  const alternate =
    a && ((id === 0 && a.i === 3) || (id === 8 && a.i === 0) || (id === 6 && a.i === 3))
  const lead = alternate ? -cos((PI * Math.max(a.hit, 0)) / a.interval) : a ? (a.hand ? 1 : -1) : 0
  const absorb = a?.recoil || 0
  const shove = (braceShot ? 0.18 : 0.057) * absorb
  const counter = a?.melee && !spin ? pulse(a.hit - 0.046, 0.07, 0.21) * w : 0
  const plant = (1 - walk) * (1 - g.air) * (braceShot ? 0.18 : id === 1 ? 0.16 : 0.078) * w
  const wrench = (a?.melee ? 0.12 * sweep : 0.057 * lead * load) - 0.081 * lead * absorb
  const lunge = a && (a.melee || id === 4 || id === 6 || hammer) ? a.strike * w : 0
  const slam = hammer
    ? lunge * (a.i === 3 ? 1 - 0.54 * ease(a.hit / 0.23) : a.combo === 1 ? 0.42 : 1)
    : piston || shield
      ? a.strike * w * 0.59
      : spin
        ? ease((a.last + 0.105) / 0.105) * w
        : 0
  const twist =
    a?.melee && !spin
      ? sweep * 0.77
      : id === 6 && a?.i === 3
        ? 0.52 * sin((PI * a.hit) / a.interval) * w
        : 0
  const brace = heavy ? 0.074 : 0.03
  const returnStep = pulse(t - (g.landed ?? -2) - 0.139, 0.086, 0.262) * (g.force || 0)
  const height =
    1.082 +
    0.039 * returnStep -
    brace +
    0.017 * breath -
    (0.09 + 0.053 * cos(cycle * 2)) * walk -
    0.214 * g.land -
    0.226 * slide -
    0.09 * guard -
    0.115 * load -
    0.158 * slam -
    0.064 * counter -
    0.085 * flinch -
    (braceShot ? 0.079 : 0.03) * absorb +
    0.23 * leap
  rig.position.set(
    (heavy ? 0.051 : 0.067) * step +
      0.014 * sin(2 * cycle) * walk +
      0.055 * g.x +
      0.126 * hx +
      wrench,
    height,
    0.17 * lunge + 0.072 * counter - 0.108 * load + 0.093 * hz - shove,
  )
  rig.rotation.set(
    2 * PI * vault,
    2 * PI * 3 * turns,
    (id === 1 ? 0.53 : id === 8 ? -0.43 : 0) * drive,
    'YXZ',
  )
  const lean = (heavy ? 0.115 : 0.035) + 0.174 * walk + 0.145 * pace + 0.024 * breath
  const bank = g.turn * 0.14 - g.x * 0.17
  const thrust = id === 5 ? -0.59 : id === 6 ? 0.97 * g.z : id === 4 ? 0.39 : 0.59
  body.rotation.set(
    lean * (1 - aim * 0.82) +
      0.27 * g.land +
      thrust * drive +
      0.38 * curl +
      0.16 * lunge +
      0.41 * slam -
      0.23 * load -
      (braceShot ? 0.27 : 0.116) * absorb +
      0.35 * hz +
      0.17 * guard,
    0.16 * cos(cycle) * walk * (1 - aim) +
      0.35 * g.x * (1 - aim) +
      tracking +
      twist +
      0.18 * hx +
      (a?.melee ? 0 : lead * 0.142 * absorb) -
      0.25 * guard +
      (id === 1 ? -0.46 * w : id === 4 && !spin ? -0.23 * load : 0),
    bank -
      (id === 6 ? 0.72 * g.x * drive : 0) -
      0.054 * step +
      0.22 * sweep -
      0.31 * hx -
      0.24 * leap,
    'YXZ',
  )
  head.rotation.set(
    -body.rotation.x * 0.69 + 0.66 * pitch * aim + 0.17 * hz + 0.18 * g.land,
    -(body.rotation.y - tracking) * 0.79 + 0.122 * sin(t * 1.4) * (1 - aim) - g.turn * 0.23,
    0.093 * hx - bank * 0.4 + 0.021 * sin(t * 1.43) * (1 - aim) - 0.041 * step,
  )
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1
    const contact = s * cos(cycle),
      passing = s * sin(cycle)
    const lift = Math.max(0, -passing) ** 1.32 * walk
    const reach = (0.439 + 0.11 * g.sprint) * contact * (1 - g.air)
    const lead = s === g.lead ? 1 : 0
    const airborne = Math.max(g.air, curl, leap)
    const tuck = airborne * (lead ? 0.39 : 0.17) + 0.22 * curl
    const push = lunge * (1 - walk) * (1 - g.air) * (a?.hand === i ? -1 : 1)
    const drop = height - 0.099 - lift * (0.319 + 0.124 * g.sprint) - tuck - 0.22 * leap
    leg(
      m,
      i,
      s * (0.12 + 0.08 * guard + 0.07 * load) + reach * g.x * 0.84 - wrench * (1 - airborne),
      Math.max(0.16, drop),
      reach * g.z +
        0.051 * s +
        plant * s * (id === 1 ? 1 : -1) +
        0.29 * push -
        0.072 * counter +
        shove * (1 - airborne) +
        airborne * (lead ? 0.31 : -0.37) -
        0.24 * drive,
      -lift * (0.87 + 0.24 * contact) +
        0.133 * walk * Math.max(0, contact) ** 4 -
        airborne * (lead ? 0.27 : 1.07),
    )
    arms(m, i, {
      t,
      a,
      s,
      pitch,
      g,
      walk,
      pace,
      contact,
      drive,
      guard,
      w,
      hold,
      aim,
      r,
      kick,
      load,
      slam,
      spin,
      flinch,
      airborne,
    })
    if (m.tails[i])
      m.tails[i].rotation.set(
        0.087 * sin(t * 4 + i) + 0.55 * walk + 0.47 * drive + 0.25 * airborne,
        -0.31 * twist,
        s * 0.228 + 0.135 * sin(t * 3 + i) - 0.44 * bank,
      )
  }
}

function arms(m, i, state) {
  const {
    t,
    a,
    s,
    pitch,
    g,
    walk,
    pace,
    contact,
    drive,
    guard,
    w,
    hold,
    aim,
    r,
    kick,
    load,
    slam,
    spin,
    flinch,
    airborne,
  } = state
  const id = m.id,
    arm = m.arms[i],
    elbow = m.fore[i],
    gun = m.guns[i]
  const active = a?.hand === i,
    heavy = id === 3 || id === 7
  const swing = contact * walk * (heavy ? 0.38 : 0.66)
  const rest = [1.35, 0, 1.35, 0.86, -0.74, 0.67, 0.91, i ? 0.064 : 0.49, -0.09][id]
  let x = 0.061 + 0.034 * cos(t * 2.86) + swing + 0.23 * walk + 0.32 * drive + 0.17 * airborne
  let y = 0,
    z = s * ((heavy ? 0.3 : 0.16) + 0.13 * walk + 0.33 * airborne)
  let bend = -0.28 - 0.59 * walk - 0.27 * pace - 0.32 * airborne
  let gx = rest,
    gy = 0,
    gz = 0

  // Lower the lance to trail beside the hip when sprinting. Let the other
  // arm counterbalance the shaft instead of mirroring the weapon hand.
  if (id === 4 && !i) {
    x = 0.18 + 0.28 * walk + 0.15 * swing + 0.46 * drive
    z -= 0.155
    bend = -0.31 - 0.31 * walk
    gx = -0.62 + 0.43 * walk
    gy = -0.86 - 1.22 * walk
    gz = 0.19 + 0.26 * walk
  }
  if (id === 8) bend -= 0.73
  if (id === 1 && i) gz = -0.29 - 0.44 * walk
  const both = id === 0 || id === 8 || (id === 6 && !a?.melee)
  const raised = Math.max(active || both ? w : 0, both || i === r?.fireHand ? hold : 0)
  const pulseHand = (id === 8 && a?.i === 0) || (id === 0 && a?.i === 3) ? a.beat % 2 === i : active
  const recoil = pulseHand
    ? kick * (id === 2 && a?.i === 3 ? 1.62 : id === 3 && !r?.swap ? 0.52 : 1)
    : 0
  if (raised) {
    const aimPitch = Math.max(-1, Math.min(1, pitch)) - m.body.rotation.x
    x = mix(x, -1.28 + 0.78 * aimPitch, raised) - 0.18 * recoil
    z = mix(z, s * 0.068, raised)
    bend = mix(bend, -0.29 + 0.22 * aimPitch, raised) - 0.29 * recoil
    gx = mix(gx, 1.57, raised) + 0.24 * recoil
    gy = mix(gy, -0.066 * s, raised)
    gz *= 1 - raised
    // Roll the firing wrist back into line, with less movement on the bow.
    gz += s * (id === 1 ? 0.07 : 0.27) * recoil
    y += s * 0.102 * recoil
  }
  if (id === 0 && a?.i === 3) {
    x -= 0.45 * w
    y += s * (0.34 * w + 0.15 * recoil)
    gx -= 0.41 * w
    z += s * 0.14 * w
  }
  if (id === 2 && a?.i === 3 && !i) {
    // Brace the pistol under the barrel with the free hand.
    x = mix(x, -0.92, w)
    bend = mix(bend, -0.83, w)
    y += 0.89 * w
    z += 0.24 * w
  }
  if (id === 3) {
    const change = pulse(t - (m.switchAt ?? -1), 0.145, 0.41) * (1 - raised)
    if (i) gz = r ? g.rotor || 0 : t
    const selected = r?.swap ? 0 : 1
    x -= change * (i === selected ? 1.13 : 0.38)
    z += s * 0.42 * change
    bend -= 0.55 * change
    if (a?.i === 1) {
      x += 0.92 * load
      bend -= 0.86 * load
      gx -= 0.06 * load
      x += (i === selected ? 0.31 : 0.7) * a.strike * w
      z += s * 0.42 * load
    }
  }
  if (id === 8) {
    gz = t * s * 1.5
    if (a?.i === 1 || a?.i === 0) {
      const gather = a.i === 1 ? 0.8 : 0.39
      y += s * (gather * load - 0.26 * w * a.strike)
      z += s * gather * load
      x -= (pulseHand ? 0.36 : 0.12) * load
    }
    if (a?.i === 3) {
      z += s * (0.94 - 0.54 * cos(a.hit * 6)) * w
      x -= (0.67 + 0.29 * kick - 0.85 * ease((a.last + 0.14) / 0.14)) * w
      gz += s * (5.7 + a.hit * 4.6) * w
      y += s * 0.33 * sin((2 * PI * a.hit) / a.interval) * w
    }
  }
  if (id === 1) {
    // String draw is repeated for each arrow of Rain. The draw hand
    // releases just past the cheek and the bow stays extended.
    const draw = a
      ? a.hit < 0
        ? ease(a.elapsed / a.wind)
        : 1 -
          ease(a.since / 0.043) +
          (a.beat < a.beats - 1 ? ease((a.since - 0.055) / (a.interval - 0.055)) : 0)
      : 0
    if (i) {
      if (a?.i === 3) x -= 0.82 * w
      y = 0.34 * Math.max(w, hold)
      gy += 0.1 * w
      const arrow = gun.userData.arrow
      arrow.visible = draw > 0.055
      arrow.position.z = -0.242 - 0.504 * draw
      const snap = a?.since >= 0 ? 0.18 * sin(143 * a.since) * Math.exp(-27 * a.since) : 0
      for (const segment of gun.userData.strings) {
        segment.scale.z = 1 + 2.93 * draw
        segment.rotation.y = snap * 0.49
      }
    } else {
      const ready = Math.max(hold, w)
      x = mix(x, -1.09 + 1.39 * draw, ready)
      bend = mix(bend, -0.75 - 1.76 * draw, ready)
      z = mix(z, 0.69 - 0.96 * draw, ready)
      y = 0.57 * ready
    }
  }
  if (id === 5 && i) {
    x = mix(x, -0.83, aim) + 0.14 * kick
    z = mix(z, -0.48, aim)
    y = -0.58 * aim
    bend = mix(bend, -1.04, aim)
  }
  if (id === 7 && i) {
    const block = Math.max(guard, active ? w : 0)
    x = mix(x, -0.74, block)
    z = mix(z, -0.26, block)
    bend = mix(bend, -0.83, block)
    gx = mix(gx, 1.5, block)
    gy = 0.25 * guard
    const blockKick = pulse(t - (r?.guard?.userData.lastBlock ?? -1), 0.03, 0.21) * guard
    bend -= 0.48 * blockKick
    gx += 0.26 * blockKick
    z += 0.18 * blockKick
    if (a?.i === 1) {
      x += 0.61 * load - 0.47 * a.strike * w
      bend += 0.58 * a.strike * w
      y -= 0.31 * w
    }
  }
  if (a) {
    const blade = a.melee && id !== 7 && !spin
    if (blade && active) {
      // Sweep through the forward vector at contact. Wrist trails the
      // shoulder on the backswing then rolls over during the backcut.
      const cut = a.sweep
      const roll = pulse(a.hit, 0.076, 0.19) * w
      bend -= 0.39 * roll
      gz += s * 0.62 * roll
      x -= 0.31 * load - 0.26 * a.follow * w
      y = 0.64 * cut
      z += s * 0.21 * w
      gy += 0.71 * cut
      gz += 0.79 * cut
      gx += 0.19 * w + 0.34 * cut * (a.combo % 2 ? -1 : 1)
    } else if ((blade || id === 4) && !active) {
      x += 0.54 * w
      z += s * 0.66 * w
      bend -= 0.21 * load
    }
    if (id === 4 && !i) {
      if (spin) {
        y -= 0.98 * w
        gy -= 0.51 * w
        x += 0.66 * slam - 0.36 * load
        gx -= 0.25 * slam
      } else if (!blade) {
        x += 1.16 * load
        bend -= 0.79 * load
        gx -= 0.37 * load
      }
    }
    if (id === 7 && !i && active) {
      const backhand = a.i === 0 && a.combo === 1
      x -= (backhand ? 0.53 : 1.45) * load - 0.52 * slam
      if (backhand) {
        y += 0.91 * a.sweep
        gy += 0.68 * a.sweep
        gx -= 0.41 * a.follow * w
      }
      bend -= 0.5 * load
      y -= 0.26 * load
      gx += 0.33 * load
      gz += 0.59 * a.sweep
      bend -= 0.27 * pulse(a.hit, 0.09, 0.24) * w
    }
    if (id === 6 && !a.melee && a.i !== 3) {
      // Cross blades during the draw, throw them apart through the release.
      const open = 0.82 * a.follow * w - 0.91 * load
      y += s * open
      gy += s * 0.49 * open
      gz += s * w * 0.81
      x += s * 0.22 * w
    }
    if (id === 6 && a.i === 3) {
      const scissor = sin((PI * a.hit) / a.interval) * w
      y += 0.94 * scissor
      z += s * 0.46 * w
      gy += 0.68 * scissor
      gx += s * 0.5 * scissor
    }
  }
  if (a?.i === 4) {
    // Open both arms on the radial mine pulse.
    x = mix(x, -0.91, w)
    bend = mix(bend, -0.69, w)
    y = s * (1.16 * a.strike * w - 0.47 * load)
    z += s * 0.52 * w
  }
  // Wrist roll trails the elbow. Smoothly return from each separate beat.
  if (a) {
    const lag = pulse(a.since - 0.022, 0.061, 0.181) * w
    const active = a.hand === i || a.i !== 0 ? 1 : 0.26
    const torque = active * lag * (a.melee ? 0.219 : id === 1 ? 0.041 : 0.103)
    gz += s * torque
    bend -= torque * 0.54
    z += s * 0.049 * lag
  }
  bend += 0.046 * walk * sin(t * 2.86 + s * 0.6) - 0.112 * g.land
  arm.rotation.set(x + 0.23 * flinch, y, z + s * 0.16 * flinch, 'YXZ')
  elbow.rotation.x = bend - 0.27 * flinch
  gun.rotation.set(gx, gy, gz, 'YXZ')
}

// Blend from the actual fatal pose (including a midair attack) to a buckled
// stance, then tip the whole body onto the ground around the pelvis.
export function collapse(m, age, air) {
  const { rig, body, head } = m
  const impact = pulse(age, 0.085, 0.31)
  const buckle = ease((age - 0.055) / 0.32)
  const settle = ease((age - 0.19) / 0.43)
  const side = (m.hurt?.x ?? 0) < 0 ? -1 : 1
  function rotate(node, x, y, z, k) {
    const start = (node.userData.finalPose ??= node.quaternion.clone())
    const end = node.quaternion.clone().setFromEuler(node.rotation.clone().set(x, y, z))
    node.quaternion.copy(start).slerp(end, k)
  }
  m.drop ??= rig.position.clone()
  rig.position.set(
    m.drop.x + side * 0.43 * settle,
    mix(m.drop.y, 0.59, buckle) - (0.31 + air) * settle + 0.069 * pulse(age - 0.532, 0.055, 0.196),
    m.drop.z - 0.18 * impact + 0.25 * settle,
  )
  rotate(rig, 0.31 * settle, 0, -side * 1.42, settle)
  rotate(body, -0.6 * impact + 0.46 * buckle, side * 0.19, -side * 0.14, ease(age / 0.09))
  rotate(head, 0.42 * buckle, 0, side * 0.14, buckle)
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1
    rotate(m.legs[i], i ? -0.55 : -1.36, 0, s * 0.29, buckle)
    rotate(m.knees[i], i ? 1.9 : 1.57, 0, 0, buckle)
    rotate(m.feet[i], -0.68, 0, 0, buckle)
    rotate(m.arms[i], -0.29 - 0.85 * settle, 0, s * (0.16 + 0.96 * impact), ease(age / 0.18))
    rotate(m.fore[i], -0.71, 0, 0, buckle)
    rotate(m.guns[i], 1.61, s * 0.41, 0, buckle)
  }
}
