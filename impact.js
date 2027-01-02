import { enraged } from './rules.js'
import { fragments } from './fragments.js'
import { V, plasma } from './models.js'
import { sparks, contactFlash, fracture, shockwave } from './effects.js'
import { ease, pulse } from './motion.js'

const up = V(0, 1, 0)
const variants = new WeakMap()
// Baked models share materials. Swap only the struck meshes, never mutate
// the common shader or create a material per hit.
function flash(m, root, shade) {
  if (m.shadeKey === shade || (!shade && !m.lit)) return
  m.shadeKey = shade
  if (!m.lit) {
    m.lit = []
    root.traverse((o) => {
      if (o.isMesh && o.material.isMeshPhongMaterial && !o.material.transparent)
        m.lit.push([o, o.material])
    })
  }
  for (const [o, base] of m.lit) {
    if (!shade) {
      o.material = base
      continue
    }
    if (!variants.has(base)) variants.set(base, new Map())
    const palette = variants.get(base)
    if (!palette.has(shade)) {
      const mat = base.clone()
      mat.onBeforeCompile = (shader, renderer) => {
        base.onBeforeCompile(shader, renderer)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float hitRim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float hotEdge=1.-smoothstep(.02,.13,abs(hitRim-.64));
          float impactSheen=.5+.5*sin(vViewPosition.y*25.+9.*hitRim);
          outgoingLight+=totalEmissiveRadiance*(.16+3.6*smoothstep(.24,.92,hitRim)+hotEdge*(1.4+1.1*impactSheen));
          #include <opaque_fragment>`,
        )
      }
      mat.customProgramCacheKey = () => base.customProgramCacheKey() + '-impact'
      mat.emissive.set(shade)
      // Preserve shaded armor panels during fast volleys.
      mat.emissiveIntensity = 0.31
      palette.set(shade, mat)
    }
    o.material = palette.get(shade)
  }
}

function impulse(t, root, source, strength) {
  const direction = root.position.clone().sub(source).setY(0)
  if (!direction.lengthSq()) direction.z = 1
  direction.normalize().applyAxisAngle(up, -root.rotation.y)
  return { t, x: direction.x, z: direction.z, strength }
}

export function hurt(r, source, loss, elite) {
  const direction =
    source ?? r.p.clone().add(V(0, 0, 1).applyAxisAngle(up, r.model.root.rotation.y))
  const h = (r.model.hurt = impulse(
    r.t,
    r.model.root,
    direction,
    Math.min(1.42, 0.46 + (loss / r.max) * 3.1),
  ))
  h.ice = elite === 2
  r.hitBearing = source ? Math.atan2(source.x - r.p.x, r.p.z - source.z) : null
  const contact = r.model.root.localToWorld(V(-h.x * 0.34, 1.34, -h.z * 0.29))
  sparks(
    r,
    contact,
    elite === 2 ? '!#72ddff' : '!#ff6343',
    0.83 * h.strength,
    contact.clone().sub(r.p).setY(0),
  )
  fragments(r, contact, h.ice ? '!#72ddff' : '!#ff6733', 0.58, contact.clone().sub(r.p))
  tintPilot(r)
}
export function tintPilot(r, extra = 0) {
  const age = r.t + extra - (r.model.hurt?.t ?? -1)
  flash(
    r.model,
    r.model.rig,
    age >= 0.112
      ? null
      : r.model.hurt?.ice
        ? age < 0.048
          ? '#72edff'
          : '#1378b4'
        : age < 0.048
          ? '#ff6038'
          : '#a32213',
  )
}
export function impact(r, e, dmg, crit, source) {
  const scale = Math.min(1.45, 0.32 + Math.sqrt(dmg / 104) * 0.68 + (crit ? 0.27 : 0))
  const h = (e.hurt = impulse(r.t, e.m, source, scale * (e.boss ? 0.38 : 1)))
  h.crit = crit
  const fatal = e.hp <= 0
  // Simultaneous splash hits share one confirmation. Prioritize the kill.
  const rank = fatal ? 3 : crit ? 2 : 1
  if (!r.confirm || r.confirm.t !== r.t || rank > r.confirm.rank) r.confirm = { t: r.t, rank }
  if (!e.damageTrail || r.t - e.damageTrail.t > 0.28) e.damageTrail = { t: r.t, hp: e.hp + dmg }
  else e.damageTrail.t = r.t
  tintEnemy(e, 0)
  contactFlash(r, e, (crit ? 1.49 : 1) * scale * (e.boss ? 1.7 : 1))
  if (crit || dmg >= 90) {
    const color = crit ? '#ffdf61' : '#ff8068'
    const radius = 0.85 + scale * 1.7
    shockwave(r, e.p, color, radius * (e.boss ? 1.38 : 0.78))
    if (e.type !== 1) fracture(r, e.p, radius, '!' + color)
  }
  if (crit || dmg >= 90 || fatal) {
    const contact = e.m.localToWorld(V(-h.x, 0, -h.z).multiplyScalar(e.boss ? 1.73 : 0.64))
    const back = source.clone().sub(e.p).setY(0)
    fragments(
      r,
      contact,
      crit ? '!#ffd665' : plasma[r.id],
      (fatal ? 1.26 : crit ? 0.81 : 0.68) * (e.boss ? 1.46 : 1),
      fatal ? back.clone().negate() : back,
    )
    sparks(r, contact, crit ? '!#ffcf46' : '!#ff8068', fatal ? 1.55 : crit ? 1.18 : 0.83, back)
  }
}
function tintEnemy(e, age) {
  flash(
    e,
    e.visual,
    age < 0.047 ? (e.hurt?.crit ? '#fff5bc' : '#ff8541') : age < 0.102 ? '#b2371c' : null,
  )
}

// The visual rig is below the facing pivot. A strike can move its mass
// without dragging a locked danger zone, changing aim, or moving the hitbox.
export function animateEnemy(r, e, t, dt, travel) {
  const { visual: v, cue: c } = e
  const { legs, mantle, arms, vanes, head, fins, tail, aura } = v.userData
  const kind = c?.kind ?? e.lastKind
  const time = c ? c.elapsed - c.wind - c.lock : 0.34 - e.recoil
  const loaded = c ? ease(c.elapsed / c.wind) : 0
  const recover = c ? 1 : ease(e.recoil / 0.34)
  const strike = ease(1 + time / (kind === 'slam' ? 0.21 : 0.125)) * recover
  const wind = loaded * (1 - strike)
  const bite = kind === 'bite',
    slam = kind === 'slam',
    fan = kind === 'fan',
    mortar = kind === 'mortar'
  const recoil = pulse(time, 0.064, 0.34)
  const h = e.hurt,
    age = r.t - (h?.t ?? -1)
  const stress = h ? pulse(age, 0.042, 0.245) * h.strength : 0
  const rebound = h ? pulse(age - 0.086, 0.081, 0.29) * h.strength : 0
  const x = stress * (h?.x || 0),
    z = stress * (h?.z || 0)
  if (h) tintEnemy(e, age)
  const stun = e.stun > 0 ? ease(e.stun / 0.18) : 0
  const sway = Math.sin(t * 5) * 0.05 * (1 - loaded)
  const tremor = stun * Math.sin(t * 34) * 0.057
  const pitch =
    kind === 'bolt' || kind === 'fan'
      ? Math.min(0.62, Math.max(-0.62, c?.pitch ?? e.aimPitch ?? 0)) * recover * (c ? loaded : 1)
      : 0
  // Transfer weight through the launch and let the extremities settle last.
  const spring = pulse(time + 0.122, 0.089, 0.263)
  const settle = pulse(time - 0.075, 0.094, 0.265)
  const flutter = Math.sin(time * 37) * pulse(time, 0.061, 0.32)
  const stagger = stress - 0.52 * rebound
  const rise = slam
    ? 1.13 * wind - 1.57 * strike
    : bite
      ? 0.19 * wind - 0.08 * strike
      : mortar
        ? -0.19 * wind
        : 0.19 * wind
  const shove = bite
    ? 0.97 * strike - 0.39 * wind
    : slam
      ? 0.85 * strike
      : -0.19 * wind - (e.boss ? 0.63 : 0.35) * recoil
  v.position.set(
    x * 0.32,
    rise +
      (bite
        ? 0.31 * spring - 0.12 * settle
        : slam
          ? 0.42 * settle
          : mortar
            ? 0.13 * recoil
            : 0.18 * recoil - 0.11 * settle) +
      0.12 * stress -
      0.18 * stun,
    shove + z * 0.41,
  )
  v.rotation.set(
    pitch +
      (slam ? -0.41 : bite ? -0.34 : -0.127) * wind +
      (slam ? 0.64 : bite ? 0.24 : 0.097) * strike -
      0.22 * recoil +
      0.28 * z -
      0.124 * rebound * (h?.z || 0) +
      0.38 * stun,
    tremor + 0.16 * x + (fan ? 0.24 * wind - 0.18 * strike : 0),
    sway - 0.36 * x + 0.13 * rebound * (h?.x || 0) + tremor,
  )
  const squeeze = 0.097 * stress + 0.093 * wind - 0.048 * strike
  v.scale.set(1 + squeeze * 0.45, 1 - squeeze, 1 + squeeze * 0.45).multiplyScalar(e.boss ? 2.16 : 1)
  if (legs) {
    e.stride = (e.stride || 0) + travel * (e.type === 2 ? 2.56 : 3.28)
    e.pace =
      (e.pace || 0) +
      (Math.min(1, travel / Math.max(0.001, dt * 3)) - (e.pace || 0)) * (1 - Math.exp(-dt * 19))
    legs.forEach((leg, i) => {
      const pairs = legs.length / 2
      const side = i < pairs ? -1 : 1
      const phase = e.stride + Math.PI * ((i % pairs) + (side > 0 ? 1 : 0))
      const step = e.pace * (1 - loaded)
      leg.rotation.y =
        side * (0.39 * Math.cos(phase) * step + 0.14 * wind - 0.32 * spring + 0.14 * settle)
      leg.rotation.z =
        side *
        (0.17 * stagger +
          0.09 * flutter +
          0.46 * Math.max(0, Math.sin(phase)) * step +
          0.22 * wind +
          0.29 * stress)
      const reach = bite && i % pairs === pairs - 1
      leg.rotation.x = (reach ? -1.09 * wind + 0.33 * strike : 0.18 * wind) + 0.24 * stun
      if (pairs <= 2) leg.rotation.x += Math.cos(phase) * step * 0.38
    })
  }
  v.userData.jaws?.forEach((jaw, j) => {
    const side = j ? 1 : -1
    jaw.rotation.y = side * (0.86 * wind - 0.17 * strike + 0.34 * stress + 0.25 * settle)
    jaw.rotation.x = -0.16 * wind + 0.28 * recoil + 0.082 * flutter + 0.14 * stagger
    jaw.rotation.z = side * (0.12 * spring - 0.19 * settle)
  })
  if (aura) aura.material.opacity = 0.41 + 0.13 * Math.sin(t * 4) + 0.36 * wind + 0.08 * recoil
  if (tail) {
    tail.rotation.y = 0.29 * Math.sin(t * 5) * (1 - wind) + 0.28 * x
    tail.rotation.x = (e.mob.form === 'scorpion' ? -0.36 * wind + 0.68 * strike : 0.24 * Math.sin(t * 6)) - 0.17 * recoil
  }
  if (head) {
    head.rotation.x = -0.18 * wind + 0.21 * strike + 0.26 * stress
    head.rotation.y = 0.13 * Math.sin(t * 2) * (1 - loaded) + 0.2 * x
    head.position.y = 1.24 + 0.064 * Math.cos(t * 3) + 0.12 * wind
    const rage = enraged(e) ? 1.45 : 1
    v.userData.rotors?.forEach((rotor, j) => {
      rotor.rotation.z += (j ? 1 : -1) * dt * (1.3 * rage + 7 * wind + 4 * recoil)
    })
    fins.forEach((fin, j) => {
      const side = j ? 1 : -1
      const sweep = Math.sin(t * [2, 3, 4, 2.7, 1.9, 1.6][r.stage] * rage)
      fin.rotation.y = side * (0.096 * sweep - 0.31 * wind + 0.54 * strike)
      fin.rotation.z = side * ((r.stage === 2 ? 0.21 : 0.074) * sweep + 0.3 * wind - 0.25 * recoil)
      fin.rotation.x = 0.16 * stagger + 0.14 * spring
    })
  }
  vanes?.forEach((wing, j) => {
    const side = j ? 1 : -1
    const form = e.mob.form
    const beat = form === 'wasp' ? 32 : form === 'kite' ? 11 : form === 'ray' ? 5 : 9
    if (form === 'medusa') {
      wing.rotation.z = side * (0.21 * Math.sin(t * 3.7) + 0.53 * wind - 0.19 * strike)
      wing.rotation.x = 0.23 * Math.sin(t * 4.5 + j) - 0.62 * recoil
      return
    }
    wing.rotation.x = -0.38 * wind + 0.56 * recoil - 0.19 * rebound - 0.31 * settle
    wing.rotation.y =
      side *
      (0.26 * Math.sin(t * beat) +
        0.066 * Math.sin(t * 18) +
        0.12 * flutter +
        0.84 * wind -
        0.82 * strike)
    wing.rotation.z = side * (0.11 + 0.32 * Math.cos(t * beat) + 0.52 * wind - 0.38 * stress)
  })
  arms?.forEach((arm, j) => {
    const side = j ? 1 : -1
    arm.rotation.y =
      side *
      (fan
        ? 0.52 * wind - 0.29 * spring
        : slam
          ? 0.32 * wind - 0.24 * settle
          : mortar
            ? 0.18 * wind
            : 0.21 * wind - 0.18 * recoil)
    // Mortar tubes recoil when the shell leaves, before the marked impact.
    if (mortar) {
      const launch = c ? pulse(c.elapsed - c.wind, 0.05, 0.39) : 0
      arm.rotation.x = -0.64 * wind - (j === e.attacks % 2 ? 0.49 : 0.06) * launch + 0.19 * stress
      arm.rotation.z = side * (0.23 * wind + 0.19 * stagger - 0.074 * settle)
      return
    }
    const lift = slam ? 2.72 : fan ? 1.31 : 1.47
    const release = slam ? 0.58 : fan ? 1.5 : 1.23
    arm.rotation.x =
      -(lift * wind + release * strike) -
      0.42 * recoil +
      (slam ? 0.47 : 0.21) * settle +
      0.19 * Math.cos(t * 3 + j) +
      0.117 * flutter -
      0.157 * rebound * (1 - loaded) +
      stress * 0.36
    arm.rotation.z =
      side * ((fan ? 1.22 : 0.49) * wind + (fan ? -0.18 : 0.12) * strike + 0.28 * stress)
  })
  if (mantle) {
    mantle.rotation.z =
      (r.stage >= 4 ? t * 0.34 : Math.sin(t * 3.4) * 0.086) +
      (fan ? 0.54 : 0.21) * wind -
      0.17 * recoil
    mantle.rotation.x = 0.21 * stagger - 0.16 * recoil + 0.078 * settle
    mantle.position.y = 0.64 + 0.121 * Math.cos(t * 3) + wind * 0.134
    mantle.scale.setScalar(1 + wind * 0.105 - recoil * 0.076)
  }
}

export function fall(r, e) {
  const v = e.visual,
    h = e.hurt ?? { x: 0, z: -1 }
  const pos = v.position.clone(),
    rot = v.rotation.clone(),
    scale = v.scale.clone()
  const height = e.p.y - r.ground(e.p.x, e.p.z)
  const force = e.boss ? 0.58 : 1
  r.fx.push({
    o: e.m,
    life: e.boss ? 0.82 : 0.48,
    update(f) {
      const push = force * (1 - (1 - f) ** 3)
      const tumble = force * ease(f / 0.82)
      tintEnemy(e, f * 0.51)
      v.position.copy(pos)
      v.position.x += h.x * push * 1.45
      v.position.z += h.z * push * 1.45
      v.position.y += 2.19 * f * (1 - f) - height * f * f
      v.rotation.set(
        rot.x + 2.42 * h.z * tumble,
        rot.y + tumble * 0.66,
        rot.z - 2.42 * h.x * tumble,
      )
      v.scale.copy(scale).multiplyScalar(1 - ease((f - 0.44) / 0.55))
      const fold = pulse(f, 0.32, 0.82)
      v.scale.y *= 1 - 0.19 * fold
      v.scale.x *= 1 + 0.09 * fold
      if (v.userData.mantle) v.userData.mantle.rotation.x = 0.72 * fold
    },
  })
}
