import { workshop } from './workshop.js'
import { baseDistance, defaultPitch, defaults, cameraDistance, look } from './controls.js'
import { LIMIT, START, gateSite, clearPath, obstacles, network, trailDistance } from './terrain.js'
import {
  animatePads,
  armLanding,
  buildRoutes,
  fly,
  launch,
  scatterLoot,
  openSite,
  updateStations,
} from './traversal.js'
import { animateEnemy, fall, impact, hurt, tintPilot } from './impact.js'
import { collapse, locomotion } from './motion.js'
import * as T from 'three'
import { V, tau, group, orb, hoop, rock, plasma, pilot, dispose, rod } from './models.js'
import { height, landscape, shadow, station, glow, regions, shell } from './world.js'
import { kits, gear, items, scale, route, proc, enraged, exposureTime } from './rules.js'
import { relics } from './relics.js'
import { beast, lords } from './foes.js'
import { encounters, attackTiming } from './roster.js'
import { icon } from './icons.js'
import { windup, animatePilot } from './combat.js'
import { tracer, mortarShell } from './flight.js'
import { shock, shockwave, charge, sparks, arc, warning, energyColumn, fracture, ailment } from './effects.js'
import { draw, clock } from './hud.js'
const rand = Math.random,
  ri = (n) => Math.floor(n * rand()),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (x) => Math.min(LIMIT, Math.max(-LIMIT, x))
const types = ['Chest', 'Drone', 'Market', 'Shrine', 'Scrapper', 'Printer', 'Cauldron']
const upgradeChoices = () => [ri(3), 3 + ri(3), 6 + ri(3)]
const costs = [1, 1.6, 1.26, 1.1, 0, 0, 0]
const fanSpacing = 0.174
const hotkeys = ['M1', 'M2', 'ShiftLeft', 'KeyR', 'KeyQ']

// Intersect the bolt's path with the pilot's vertical cylinder. The warning
// and the hit use the same entry time, even when a frame spans the contact.
export function boltContact(p, shot, horizon) {
  const { o, v, life } = shot
  const x = o.position.x - p.x, z = o.position.z - p.z, y = o.position.y - p.y
  let near = 0, far = Math.min(horizon, life)
  const speed2 = v.x * v.x + v.z * v.z
  const gap = x * x + z * z - 0.88 ** 2
  if (speed2 > 1e-9) {
    const along = -(x * v.x + z * v.z)
    const d = along * along - gap * speed2
    if (d < 0) return Infinity
    near = Math.max(near, (along - Math.sqrt(d)) / speed2)
    far = Math.min(far, (along + Math.sqrt(d)) / speed2)
  } else if (gap > 0) return Infinity
  if (Math.abs(v.y) > 1e-9) {
    const a = -y / v.y, b = (2.42 - y) / v.y
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
  } else if (y < 0 || y > 2.42) return Infinity
  return near <= far ? near : Infinity
}

export class Run {
  constructor(config, ui) {
    Object.assign(this, config, ui)
    this.k = kits[this.id]
    this.t = 0
    this.stage = 0
    this.loops = 0
    this.gold = 0
    this.level = 1
    this.kills = 0
    this.streak = 0
    this.streakTimer = 0
    this.perfectDodges = 0
    this.counters = this.breaks = 0
    this.totalDamage = 0
    this.bestStreak = 0
    this.rewards = []
    this.relics = new Set()
    this.reviveUsed = false
    this.summits = 0
    this.landings = 0
    this.returns = 0
    this.xp = 0
    this.inv = Array(10).fill(0)
    this.hp = this.max
    this.keys = new Set()
    this.buffer = new Map()
    this.joy = [0, 0]
    this.controls ??= { ...defaults }
    this.cd = [0, 0, 0, 0, 0]
    this.reserve = 0
    this.swap = false
    this.drones = []
    this.log = []
    this.done = false
    this.ctx = this.$('overlay').getContext('2d')
    this.enter()
  }
  get max() {
    return Math.floor(
      (this.k.hp + 18 * (this.level - 1) + 30 * this.inv[4]) * (this.mods[2] ? 0.5 : 1),
    )
  }
  get amp() {
    return (this.mods[2] ? 2 : 1) * (1 + 0.16 * this.inv[5]) * (1 + 0.135 * (this.level - 1))
  }
  get activeGear() {
    return this.swap ? (this.equip + 1) % gear.length : this.equip
  }
  get live() {
    return this.enemies.filter((e) => e.hp > 0)
  }
  get charged() {
    return this.charge >= 100 && this.boss?.hp <= 0
  }
  get inside() {
    return dist(this.p, this.gate) < 13
  }
  ground(x, z) {
    return height(x, z, this.stage)
  }
  enter() {
    if (this.scene) dispose(this.scene)
    this.scene = new T.Scene()
    landscape(this.scene, this.stage)
    this.obstacles = obstacles(this.stage)
    this.network = network(this.stage)
    this.mapRelief = null
    this.visited = new Set([0])
    this.surges = 0
    this.surgeAt = -1
    this.trailSprint = false
    this.barrier = 0
    this.burstLight = new T.PointLight('#ffffff', 0, 8, 1.65)
    this.scene.add(this.burstLight)
    this.model = pilot(this.id, this.alt)
    this.scene.add(this.model.root)
    this.p = this.model.root.position
    this.p.set(0, this.ground(0, START), START)
    this.shade = shadow(this.scene, 3)
    this.stats = scale(this.t, this.stage, this.loops, this.mode)
    this.yaw = 0
    this.pitch = defaultPitch
    this.followDistance = baseDistance
    this.cameraGap = baseDistance * (1 + this.controls.zoom / 100)
    this.aimOffset = 0
    this.sprinting = false
    this.jumpUntil = -1
    this.jump = 0
    this.air = 0
    this.spawnIn = 3
    this.started = this.t
    this.lastHit = 0
    this.hp = this.max
    this.enemies = []
    this.drawMob = encounters(this.stage)
    this.summitEnemies = 0
    this.fx = []

    this.buffer.clear()
    this.evaded = false
    this.lastPerfect = -99
    this.counterUntil = 0
    this.lastLoss = 0
    this.cast = null
    this.combo = this.side = 0
    this.comboAt = -2
    this.focus = charge(this.scene, plasma[this.id])
    this.guard = hoop(this.model.root, plasma[this.id], 0, 1.22, 0.59, 1.18, 0.036)
    this.guard.visible = false
    this.numbers = []
    this.confirm = null
    this.objects = []
    this.shots = []
    this.dash = 0
    this.stealth = 0
    this.boost = 0
    this.fire = 0
    this.slow = 0
    this.burn = 0
    this.statusFX = {}
    this.flash = 0
    this.impactPulse = 0
    this.cameraJolt = 0
    this.lastCrit = false
    this.streak = 0
    this.streakTimer = 0
    this.immune = 1
    this.droneCD = 0
    this.boss = null
    this.charge = 0
    this.planet = false
    this.gate = this.add('Gate', ...gateSite(this.stage)).p
    this.motes = group(this.scene, ...this.gate.toArray())
    for (let j = 0; j < 78; j++) {
      let a = rand() * tau
      rock(
        this.motes,
        j % 2 ? '!#ff4c27' : '!#ffb438',
        Math.sin(a) * (1 + 4 * rand()),
        rand() * 12,
        Math.cos(a) * (1 + rand() * 4),
        j%3?.054:.087,
        j%3?.194:.325,
        .054,0,a,.18,
      )
    }
    this.gateModel = this.objects.find((o) => o.type === 'Gate').model
    if (this.stage === 4)
      for (let s of [-1, 1]) this.add('Prong', this.gate.x + s * 4.7, this.gate.z)
    buildRoutes(this)
    // Preserve a reliable crafting stop near the middle of every run.
    types.slice(3).forEach((type, i) => {
      const cx = [-15, 15, 14, -14][i],
        cz = [-6, 6, -9, 8][i]
      for (let k = 0; k < 250; k++) {
        const x = cx + Math.sin(k * 2.4) * Math.sqrt(k),
          z = cz + Math.cos(k * 2.4) * Math.sqrt(k)
        if (openSite(this, x, z)) {
          this.add(type, x, z)
          return
        }
      }
      this.add(type, cx, cz)
    })
    scatterLoot(this)
    updateStations(this)
    for (let d of this.drones) {
      d.model = station('Drone',d.warden?'Warden':d.healer?'Medic':'Gunner')
      this.scene.add(d.model)
    }
    for (let j = 0; j < 4 * (this.mods[0] ? 2 : 1); j++)
      this.spawn(undefined, [-1, 6, -10, 12][j % 4] + ri(3), START - [12, 19, 23, 29][j % 4] - ri(3))
    this.zone = null
    if (this.stage === 5) this.activate()
    this.bar()
  }
  labelControls() {
    const labels = this.touch
      ? ['Fire', 'Alt', 'Move', 'Skill', 'Gear']
      : ['M1', 'M2', 'Shift', 'R', 'Q']
    // Retain the original buttons and pointer captures when input changes.
    this.$('bar')
      .querySelectorAll('kbd')
      .forEach((el, i) => {
        el.textContent = labels[i]
      })
  }
  bar() {
    let slots = [...this.k.skills, gear[this.activeGear]]
    this.$('bar').innerHTML = slots
      .map(
        ([name, desc, svg], i) =>
          '<button data-key="' +
          hotkeys[i] +
          '" title="' +
          name +
          ' · ' +
          desc +
          '">' +
          icon(svg) +
          '<label></label><kbd></kbd></button>',
      )
      .join('')
    this.labelControls()
    this.labels = [...this.$('bar').querySelectorAll('label')]
  }
  add(type, x, z, model = station(type)) {
    this.scene.add(model)
    let p = model.position
    p.set(x, this.ground(x, z), z)
    let o = { type, p, model, reward: ri(9), offers: upgradeChoices() }
    this.objects.push(o)
    return o
  }
  price(o) {
    return Math.ceil((costs[types.indexOf(o.type)] || 0) * this.stats.price)
  }
  shortfall(o) {
    return Math.max(0, this.price(o) - this.gold)
  }
  near() {
    return this.objects
      .filter(
        (o) =>
          !o.used &&
          !this.flight &&
          Math.abs(o.p.y - this.p.y) < 2.35 &&
          dist(o.p, this.p) < (o.type === 'Gate' ? 3.3 : 2.85) &&
          !(o.type === 'Prong' && this.boss),
      )
      .sort((a, b) => dist(this.p, a.p) - dist(this.p, b.p))[0]
  }
  action(o) {
    switch (o.type) {
      case 'Launch':
        return (o.rotor ? 'Skyway to ' : 'Launch to ') + o.label
      case 'Cache':
        return 'Free cache · Defeat both elites for a bonus'
      case 'Gate':
        return this.charged
          ? 'Jump to ' + regions[route(this.stage, this.loops, this.planet).stage][0]
          : this.boss
            ? 'Charging · ' + Math.floor(this.charge) + '%'
            : 'Activate gate' + (this.stage === 4 ? ' → ' + (this.planet ? 'Planet' : 'Moon') : '')
      case 'Prong':
        return 'Align to ' + (this.planet ? 'Moon · final battle' : 'Planet · repeat stages')
      case 'Printer':
        return 'Print ' + items[o.reward][0] + ' · 1 item'
      case 'Cauldron':
        return 'Cauldron · 3 items for 4 ' + items[o.reward][0]
      case 'Scrapper':
        return 'Recycle items or sell scrap'
      default:
        return o.type + ' · $' + this.price(o) +
          (this.shortfall(o) ? ' · Need $' + this.shortfall(o) + ' more' : '')
    }
  }
  say(text) {
    this.log.push({ text, until: this.t + 4 })
    this.log = this.log.slice(-4)
  }
  inventory() {
    return (
      '<p>' +
      this.k.name +
      ' · Level ' +
      this.level +
      ' · ' +
      regions[this.stage][0] +
      ' · ' +
      clock(this.t) +
      '</p><div class="score-grid">' +
      [
        ['Kills', this.kills],
        ['Damage', this.totalDamage.toLocaleString()],
        ['Best chain', this.bestStreak + '×'],
        ['Evades', this.perfectDodges],
      ].map(([label, value]) => '<div><b>' + value + '</b>' + label + '</div>').join('') +
      '</div><p>Counters ' + this.counters + ' · Guardian breaks ' + this.breaks +
      ' · Drones ' + this.fleet() + '</p><p>Equipment · ' +
      gear[this.activeGear][0] +
      ' — ' +
      gear[this.activeGear][1] +
      '</p><p>Health ' + Math.ceil(this.hp) + ' / ' + this.max +
      ' &nbsp; · &nbsp; XP ' + this.xp + ' / ' + this.need +
      ' &nbsp; · &nbsp; ' + this.streak + '× chain</p>' +
      (this.summits ? '<p>Summits cleared · ' + this.summits + '</p>' : '') +
      (this.landings || this.returns ? '<p>Meteor strikes ' + this.landings +
        ' &nbsp; · &nbsp; Shots returned ' + this.returns + '</p>' : '') +
      [...this.relics].map(i => {
        const { color, name, effect } = relics[i]
        return '<p><b style="color:' + color + '">' + name + '</b> · ' +
          (i === 4 && this.reviveUsed ? 'Spent' : effect) + '</p>'
      }).join('') +
      this.inv
        .map((n, i) => (n ? '<p>' + n + ' × ' + items[i][0] + ' — ' + items[i][1] + '</p>' : ''))
        .join('')
    )
  }
  award(i, n = 1) {
    this.inv[i] += n
    this.say('+' + n + ' ' + items[i][0] + ' · ' + items[i][1])
    if (i === 4) this.hp = Math.min(this.max, this.hp + 30 * n)
    this.tone(550, 0.3, 0.07, 'sine', 1160)
  }
  chooseReward(resume = this.lock) {
    const offers = this.rewards[0]
    if (this.done || !offers) return
    this.popup(
      'Choose an upgrade',
      '<p class="reward-note">Keep one item for this run. ' +
        (this.rewards.length > 1 ? this.rewards.length + ' choices banked.' : 'You can decide later.') +
        '</p>',
      [
        ...offers.map(i => [
          icon(items[i][2]) + '<span><strong>' + items[i][0] + '</strong><small>' +
          items[i][1] + '</small></span><b>×' + this.inv[i] + ' → ' + (this.inv[i] + 1) + '</b>',
          () => {
            if (this.done || this.rewards[0] !== offers) return
            this.rewards.shift()
            this.award(i)
            shockwave(this, this.p.clone().add(V(0, 1, 0)), '#ffd05d', 2.3)
            resume()
          },
        ]),
        ['Decide later', resume],
      ],
    )
  }
  fleet() {
    const medics = this.drones.filter(d => d.healer).length
    const wards = this.drones.filter(d => d.warden).length
    return (this.drones.length - medics - wards) + ' gunner / ' + medics + ' medic / ' + wards + ' warden'
  }
  interact() {
    if (this.flight && !this.done) return armLanding(this)
    let o = this.near()
    if (!o || this.done) return
    const cost = this.price(o),
      kind = o.type
    if (kind === 'Launch') {
      launch(this, o)
      return
    }
    if (kind === 'Gate') {
      if (this.charged) {
        Object.assign(this, route(this.stage, this.loops, this.planet))
        this.enter()
        this.tone(100, 0.9, 0.1, 'triangle', 950)
      } else if (!this.boss) this.activate()
      return
    }
    if (kind === 'Prong') {
      this.planet = !this.planet
      this.say(this.planet ? 'Planet aligned · loop' : 'Moon aligned · finale')
      return
    }
    if (this.shortfall(o) && kind !== 'Market' && kind !== 'Drone') {
      this.say('Need $' + this.shortfall(o) + ' more')
      return
    }
    const spend = () => {
      this.gold -= cost
      o.used = true
      // Stations share geometry. Release it when the region is unloaded.
      o.model.visible = false
      this.puff(o.p, '!#ffcb55')
    }
    if (['Market','Scrapper','Printer','Cauldron','Drone'].includes(kind))
      return workshop(this, o, spend)
    spend()
    if (kind === 'Cache') {
      this.award(o.reward)
      this.say('Defeat both marked elites for an extra upgrade')
      const trial = { remaining: 2, offers: o.offers }
      this.summitEnemies += 2
      for (const type of [1, 0]) {
        const elite = this.spawn(type, undefined, undefined, true)
        elite.trial = trial
        tracer(this, o.p.clone().add(V(0, 2, 0)), elite.p, '!#ffc447', 0.08, 0.55, V(0, 5, 0), 0, 'star')
      }
    } else if (kind === 'Shrine') {
      this.award(ri(9), 2)
      for (let j = 0; j < 3; j++) this.spawn(ri(3), undefined, undefined, true)
      this.say('Shrine awakened three elites')
    } else this.award(o.reward)
  }
  activate() {
    this.boss = this.spawn(3, this.gate.x, this.stage === 5 ? this.gate.z + 11 : this.gate.z - 8)
    this.gateModel.visible = false
    if (this.stage !== 5) {
      this.zone = group(this.scene, ...this.gate.toArray())
      this.fieldTime = shell(this.zone, 13)
      for (let j = 0; j < 88; j++) {
        let a = (tau * j) / 88,
          x = Math.sin(a) * 13,
          z = Math.cos(a) * 13
        rock(
          this.zone,
          '!#ff5939',
          x,
          this.ground(x + this.gate.x, z + this.gate.z) - this.gate.y + 0.13,
          z,
          0.039,
          0.132,
          0.039,
        )
      }
    }
    this.tone(126, 1.2, 0.16, 'sawtooth', 31)
  }
  spawn(type, x, z, forceElite = false) {
    const mob = type === 3 ? null : this.drawMob(type)
    if (mob) type = mob.type
    const a = rand() * tau,
      r = 14 + rand() * 12,
      boss = type === 3
    if (x == null && z == null) {
      // Reflect edge spawns into the field instead of stacking them on the player.
      for (let j = 0; j < 12; j++) {
        x = clamp(this.p.x + Math.sin(a + j * 2.4) * r)
        z = clamp(this.p.z + Math.cos(a + j * 2.4) * r)
        if (
          dist(this.p, { x, z }) > 12 &&
          this.obstacles.every((p) => dist({ x, z }, p) > p.radius + 1)
        )
          break
      }
    }
    x = clamp(x)
    z = clamp(z)
    let elite =
      !boss && (forceElite || rand() < Math.min(0.44, 0.055 * this.stats.pressure)) ? 1 + ri(2) : 0
    let visual = beast(type, this.stage, elite, mob),
      m = group(),
      p = m.position
    m.add(visual)
    p.set(x, this.ground(x, z) + [0.69, 3.7, 1.1, 3.3][type], z)
    let hp = Math.round(
      (boss ? [1150, 1510, 1960, 2600, 3300, 5800][this.stage] : [57, 42, 111][type] * mob.vitality) *
        this.stats.power *
        (elite ? 1.84 : 1) *
        (this.mods[0] && !boss ? 0.5 : 1),
    )
    this.scene.add(m)
    let e = {
      type,
      boss,
      mob,
      p,
      m,
      visual,
      hp,
      max: hp,
      elite,
      phase: rand() * tau,
      cd: 1 + rand(),
      stun: 0,
      stagger: 0,
      resistUntil: 0,
      shade: shadow(this.scene, boss ? 9 : 3),
      face: V(0, 0, 1),
      attacks: 0,
      flare: charge(visual, '!#ff5266'),
      cue: null,
      recoil: 0,
      lastKind: null,
    }
    this.enemies.push(e)
    return e
  }
  beam(a, b, color = '!#ffd08b', r = 0.038, life = 0.11) {
    if (a.distanceToSquared(b) < 0.0001) return
    if (r >= 0.15) return energyColumn(this, a, b, color, r, life)
    tracer(this, a, b, color, r, life)
  }
  puff(p, c) {
    const flare = glow(this.scene, c.slice(1), ...p.toArray(), 4)
    this.fx.push({ o: flare, life: 0.14 })
    for (let i = 0; i < 9; i++) {
      let o = rock(this.scene, c, p.x, p.y, p.z, 0.117, 0.15, 0.128)
      this.fx.push({
        o,
        v: V(rand() - 0.5, rand() - 0.23, rand() - 0.5).multiplyScalar(7),
        life: 0.21 + rand() * 0.21,
      })
    }
  }
  visitStop() {
    if (this.flight || this.air > 0.25) return
    const stop = this.network.stops.find(s => !this.visited.has(s.id) && dist(this.p, s) <= 13)
    if (!stop) return
    this.visited.add(stop.id)
    this.surges++
    const beacon = this.beacons.find(b => b.stop === stop)
    tracer(this, beacon.model.position, this.p.clone().add(V(0, 1.2, 0)), '!#04a8cb', 0.054, 0.35,
      V(0, 1.8, 0), 0.13, 'lightning')
    this.say(stop.name + ' · Lightning charged')
    // Stop zero is already visited at deployment.
    if ((this.visited.size - 1) % 4 === 0) {
      this.rewards.push(upgradeChoices())
      this.say('Explored ' + (this.visited.size - 1) + ' new stops · Upgrade available')
    }
    this.tone(445, 0.27, 0.05, 'triangle', 1300)
    if (!this.barrier) shock(this, this.p, 4.8, '!#66eaff', false, 0.72)
  }
  // Base weapon damage keeps gear scaling and random crits from causing stun loops.
  pressureGuardian(e, base) {
    if (this.t < e.resistUntil) return
    e.stagger += base * (e.cue ? 1.6 : 1) / (380 + this.stage * 32)
    if (e.stagger < 1) return
    if (e.cue) {
      this.cancelCue(e)
      e.attacks++
    }
    e.stagger = 0
    e.cd = 0.45
    e.recoil = 0
    e.stun = exposureTime
    e.resistUntil = this.t + exposureTime + 6
    this.breaks++
    this.shots = this.shots.filter(b => {
      if (b.caster !== e) return true
      dispose(b.o)
      return false
    })
    if (this.relics.has(2)) {
      shockwave(this, e.p, relics[2].color, 14)
      for (const foe of this.live) {
        if (foe.boss || foe.p.distanceToSquared(e.p) > 14 ** 2) continue
        this.cancelCue(foe)
        foe.stun = Math.max(foe.stun, 2)
        sparks(this, foe.p, '!#a7eeff', 0.72)
      }
    }
    this.tone(250, 0.38, 0.08, 'triangle', 48)
    shockwave(this, e.p, '#70ffed', 7)
    sparks(this, e.p, '!#afffff', 1.9)
  }
  // Spend one charge per weapon release, including multi-target attacks.
  // Drones and item triggers call hit directly and cannot consume a charge.
  strike(e, base, coeff = 1, source = this.p, cast = this.cast) {
    if (!e || e.hp <= 0) return
    // A miss preserves the counter. Every beat of the connecting cast benefits.
    if (cast && !cast.counter && !cast.beforeEvade && this.counterUntil > this.t) {
      cast.counter = true
      this.counterUntil = 0
      this.counters++
      this.tone(490, 0.16, 0.04, 'triangle', 1500)
      shockwave(this, e.p, '#84ffca', 3.4)
    }
    if (cast?.counter) base *= 1.4
    if (e.boss) {
      if (e.stun > 0) base *= 1.25
      else this.pressureGuardian(e, base)
    }
    if (!this.surges || cast?.surged || this.t === this.surgeAt)
      return this.hit(e, base, coeff, new Set(), source)
    this.surges--
    this.surgeAt = this.t
    if (cast) cast.surged = true
    const origin = e.p.clone().add(V(0, 10, 0))
    this.tone(930, 0.22, 0.044, 'sawtooth', 74)
    const targets = this.visibleTargets(e.p, 12).filter(t => t !== e).slice(0, 2)
    this.arcStrike(origin, e, base + 32, coeff, source)
    for (const enemy of targets) {
      if (enemy.hp > 0) this.arcStrike(e.p, enemy, 32, 0, e.p)
    }
  }
  arcStrike(from, enemy, base, coeff, source) {
    tracer(this, from, enemy.p, '!#1443dd', 0.075, 0.31, V(), 0.46, 'lightning')
    tracer(this, from, enemy.p, '!#036fc0', 0.032, 0.21, V(0.52, 0.65, 0.1), 0.22, 'lightning')
    shockwave(this, enemy.p, '#4cdfff', enemy.boss ? 4.7 : 2.1)
    this.hit(enemy, base, coeff, new Set(), source, true)
  }
  hit(e, base, coeff = 1, seen = new Set(), source = this.p, electric = false) {
    if (!e || e.hp <= 0) return
    let crit =
      rand() < 0.05 + 0.1 * this.inv[2] ||
      (this.id === 2 && (this.stealth > 0 || e.face.dot(this.p.clone().sub(e.p)) < 0))
    let dmg = Math.round(base * this.amp * (crit ? 2 : 1))
    this.totalDamage += Math.min(dmg, e.hp)
    this.impactPulse = Math.max(this.impactPulse, crit ? 0.52 : 0.24)
    this.cameraJolt = Math.max(this.cameraJolt, Math.min(0.12, 0.018 + dmg / 3600))
    this.lastCrit = crit
    const calm = e.boss && !enraged(e)
    e.hp -= dmg
    if (calm && e.hp > 0 && enraged(e)) {
      shockwave(this, e.p, '#ff4c21', 5.4)
      this.tone(225, 0.74, 0.072, 'sawtooth', 42)
      this.say('Guardian enraged · Faster attacks')
    }
    impact(this, e, dmg, crit, source)
    // Group a short burst per target, keeping critical rolls separate.
    const previous = this.numbers.find((n) => n.enemy === e && n.crit === crit && n.electric === electric && this.t - n.start < 0.27)
    if (previous) {
      previous.dmg += dmg
      previous.hits++
      previous.life = 0.72
    } else {
      e.hitCount = (e.hitCount || 0) + 1
      this.numbers.push({
        lane: (crit ? -1 : 1) * (e.hitCount % 2 ? 1 : 1.5),
        p: e.p.clone().add(V(0, e.boss ? 2 : 0.73, 0)),
        enemy: e, start: this.t, hits: 1, dmg, crit, electric, life: 0.72,
      })
    }
    if (e.hp <= 0) {
      this.kills++
      if (e.trial) {
        this.summitEnemies--
        if (--e.trial.remaining === 0) {
          this.summits++
          this.rewards.push(e.trial.offers)
          this.say('Summit secured · Upgrade available')
          this.tone(523, 0.43, 0.063, 'sine', 1568)
          tracer(this, e.p, this.p.clone().add(V(0, 1, 0)), '!#ffce53', 0.13, 0.5, V(0, 4, 0), 0, 'star')
        }
      }
      this.streak = this.streakTimer > 0 ? this.streak + 1 : 1
      this.bestStreak = Math.max(this.bestStreak, this.streak)
      this.streakTimer = 5.5
      this.gold += (e.boss ? 49 : e.elite ? 19 : 8) * (this.mods[1] ? 2 : 1)
      if (this.streak % 5 === 0) {
        const bounty = this.streak + 1
        this.gold += bounty
        if (this.relics.has(0) && this.hp < this.max && this.hp > 0) {
          this.hp = Math.min(this.max, this.hp + this.max * 0.08)
          shockwave(this, this.p, relics[0].color, 2.6)
        }
        this.say('Momentum bounty +$' + bounty)
        this.tone(720, 0.2, 0.05, 'triangle', 1180)
      } else if (this.streak >= 3) this.say(this.streak + ' kill momentum')
      this.xp += e.boss ? 45 : 12
      this.hp = Math.min(this.max, this.hp + this.inv[6] * 4)
      while (this.xp >= this.need) {
        this.xp -= this.need
        this.level++
        this.hp = Math.min(this.max, this.hp + 24)
        this.say('Level ' + this.level)
        this.tone(780, 0.35)
      }
      if (e.boss) {
        this.award(ri(9), 2)
        const relic = relics[this.stage]
        if (e === this.boss && relic && !this.relics.has(this.stage)) {
          this.relics.add(this.stage)
          this.say(lords[this.stage] + ' defeated · ' + relic.name + ' acquired')
          shockwave(this, this.p, relic.color, 4)
        } else this.say(lords[this.stage] + ' defeated')
      }
    }
    let others = this.live.filter((x) => x !== e && dist(x.p, e.p) < 17)
    if (proc(this.inv, 0, coeff, seen)) {
      let target = e.hp > 0 ? e : others[0]
      if (target) {
        let origin = e.p.clone().add(V(2, 6, 1))
        tracer(this, origin, target.p, '!#ff6228', 0.114, 0.19, V(1.53, 0.68, -0.74))
        this.puff(target.p, '!#ff9f46')
        this.hit(target, 53 * coeff, 0.72, seen, origin)
      }
    }
    if (proc(this.inv, 1, coeff, seen)) {
      let a = e.p
      for (let t of others.slice(0, 3)) {
        tracer(this, a, t.p, '!#83ffff', 0.064, 0.22, V(0, 0.5, 0), 0.21)
        this.hit(t, 34 * coeff, 0.48, seen, a)
        a = t.p
      }
    }
  }
  get need() {
    return 45 + this.level * 11
  }
  harm(amount, elite = 0, source = null) {
    if (this.done) return
    if (this.immune > 0) {
      if (this.guard.visible && this.t > (this.guard.userData.lastBlock ?? -1) + 0.08) {
        this.guard.userData.lastBlock = this.t
        const contact = this.model.guns[1].localToWorld(V(0, 0.13, 0.28))
        sparks(this, contact, plasma[7], 0.97, contact.clone().sub(this.p).setY(0))
      }
      const activeDodge = this.dash > 0 || this.stealth > 0 || (this.id === 7 && this.guard.visible)
      if (activeDodge && !this.evaded) {
        this.evaded = true
        this.cd[2] = Math.max(0, this.cd[2] - this.k.skills[2][3] * 0.3)
        this.lastPerfect = this.t
        this.counterUntil = this.t + 4
        if (this.cast?.released) this.cast.beforeEvade = true
        this.perfectDodges++
        if (this.relics.has(1)) this.boost = Math.max(this.boost, 2)
        this.impactPulse = Math.max(this.impactPulse, 0.42)
        this.lastCrit = false
        shockwave(this, this.p.clone().add(V(0, 1.2, 0)), '#62ffff', 2.4)
        this.tone(690, 0.12, 0.04, 'triangle', 1240)
        sparks(this, this.p.clone().add(V(0, 1.3, 0)), '!#7ff8ff', 0.72)
        return true
      }
      return
    }
    if (this.barrier > 0) {
      this.barrier = 0
      this.immune = 0.36
      const center = this.p.clone().add(V(0, 1.2, 0))
      shockwave(this, center, '#c185ff', 2.25)
      sparks(this, center, '!#bf88ff', 1)
      this.tone(520, 0.17, 0.06, 'triangle', 94)
      this.say('Barrier absorbed hit')
      return
    }
    if (this.streak > 2) this.say('Momentum broken')
    this.streak = 0
    this.streakTimer = 0
    const loss = (amount * this.stats.power) / (1 + 0.2 * this.inv[8])
    this.lastLoss = Math.ceil(Math.min(loss, this.hp))
    this.hp -= loss
    hurt(this, source, loss, elite)
    this.flash = 0.31
    this.cameraJolt = Math.max(this.cameraJolt, Math.min(0.16, 0.035 + loss / this.max * 0.18))
    this.lastHit = this.t
    this.immune = 0.36
    if (elite) {
      const key = elite === 1 ? 'burn' : 'slow'
      this[key] = elite === 1 ? 2.4 : 1.7
      if (this.statusFX[key]?.life > 0) this.statusFX[key].life = this[key]
      else this.statusFX[key] = ailment(this, key)
    }
    this.tone(147, 0.21, 0.079, 'triangle', 45)
    if (this.hp <= 0) this.end(false)
  }
  visibleTargets(from, range, lift = 0) {
    const distance = e => e.p.distanceToSquared(from)
    return this.live
      .filter(e => distance(e) <= range * range && clearPath(from, e.p, this.stage, lift))
      .sort((a, b) => distance(a) - distance(b))
  }
  aim() {
    let cam = this.cam,
      d = cam.getWorldDirection(V())
    let targets = this.live
      .map((e) => {
        let delta = e.p.clone().sub(cam.position).addScaledVector(d, -this.aimOffset),
          depth = delta.dot(d)
        let offset = delta.addScaledVector(d, -depth).length()
        let radius = (e.boss ? 3 : 1.1) + (this.touch ? 0.11 : 0.036) * depth
        return {
          e,
          depth,
          offset,
          score: offset / Math.max(1, depth),
          eligible:
            e.p.clone().sub(this.p).dot(d) > -0.38 &&
            depth > 2 &&
            clearPath(this.p, e.p, this.stage, 1.53) &&
            (offset <= radius || (this.id === 1 && offset < depth * 0.88)),
        }
      })
      .filter((x) => x.eligible)
      .sort((a, b) => a.score - b.score)
    this.target = targets[0]?.e
    this.dir = d
  }
  blast(center, radius, base, stun = 0) {
    const mine = this.cast?.i === 4
    shock(this, center, radius, mine ? '!#ff9945' : plasma[this.id], this.id === 8 && !mine)
    for (let e of this.live)
      if (dist(center, e.p) <= radius) {
        this.strike(e, base, 0.55, center)
        if (!e.boss) e.stun = Math.max(e.stun, stun)
      }
  }
  press(key) {
    if (key === 'KeyF' && this.controls.toggleSprint && !this.keys.has(key))
      this.sprinting = !this.sprinting
    this.keys.add(key)
    if (key === 'Space') this.jumpUntil = this.t + 0.15
    const i = hotkeys.indexOf(key === 'ShiftRight' ? 'ShiftLeft' : key)
    if (i === 2) this.pendingDash = this.dashVector()
    if (i !== -1)
      this.buffer.set(
        i,
        this.t + (this.cast ? Math.max(0.22, this.cast.end - this.cast.elapsed + 0.13) : 0.22),
      )
  }
  skill(i) {
    if (this.done || this.cd[i] > 0) return false
    const id = this.id,
      equip = this.activeGear,
      def = i === 4 ? gear[equip] : this.k.skills[i]
    if (i === 2) {
      this.evaded = false
      this.model.utilityAt = this.t
      this.tone(420, 0.24, 0.07, 'triangle', 51)
      if (id === 2) {
        this.stealth = 3
        this.immune = 0.65
        this.puff(this.p, '!#9679fe')
      } else if (id === 7) {
        this.dash = this.immune = 2
        this.guard.visible = true
      } else {
        this.flight = null
        this.dashDirection = this.buffer.has(2) ? this.pendingDash : this.dashVector()
        this.dash = id === 3 ? 0.45 : id === 6 ? 0.179 : 0.233
        this.immune = this.dash + 0.18
        if (id === 1 || id === 4 || id === 5) this.jump = id === 4 ? 13.5 : 10.7
        if (id === 8) this.hp = Math.min(this.max, this.hp + 0.12 * this.max)
      }
    } else if (i === 4 && equip !== 1) {
      if (equip === 0 && this.hp >= this.max) {
        if (this.buffer.delete(i)) this.say('Full health · Repair cell saved')
        return false
      }
      if (equip === 0) this.hp = Math.min(this.max, this.hp + this.max * 0.55)
      else this.boost = 8
      this.tone(380, 0.43, 0.088, 'sine', 1290)
      this.say(def[0])
    } else if (id === 3 && i === 3) {
      if (this.cast) return false
      this.swap = !this.swap
      this.model.switchAt = this.t
      ;[this.reserve, this.cd[4]] = [this.cd[4], this.reserve]
      this.say(this.swap ? 'Siege cannon' : 'Rotor cannon')
      this.tone(89, 0.43)
      this.labels[4].parentElement.querySelector('svg').outerHTML = icon(gear[this.activeGear][2])
      this.labels[4].parentElement.title = gear[this.activeGear].slice(0, 2).join(' · ')
    } else if (!windup(this, i)) return false
    if (i !== 0) this.cd[i] = def[3]
    return true
  }
  projectile(e, aim, deviation = 0, origin = e.p) {
    let v = aim
      .clone()
      .sub(origin)
      .normalize()
      .applyAxisAngle(V(0, 1, 0), deviation)
      .multiplyScalar(e.boss ? 14 : 11)
    let o = orb(
      this.scene,
      e.elite === 2 ? '!#65ffff' : '!#ffca66',
      ...origin.toArray(),
      0.26,
      0.26,
      0.26,
    )
    glow(o, e.elite === 2 ? '#008bff' : '#ff4214', 0, 0, 0, 8)
    // Taper the tail against the velocity so side-on volleys read clearly.
    const tail = v.clone().normalize().multiplyScalar(-6.55)
    rod(o, e.elite === 2 ? '!#50bfff' : '!#ff5619', V(), tail, 0.65, 0.015)
    rod(o, '!#fffbc1', V(), tail.clone().multiplyScalar(1.33), 0.26, 0.01)
    const corona = hoop(o, e.elite === 2 ? '!#bffaff' : '!#ff913e', 0, 0, 0, 1.42, 0.056)
    corona.quaternion.setFromUnitVectors(V(0, 0, 1), v.clone().normalize())
    this.shots.push({ o, corona, v, caster: e, life: 4, elite: e.elite, dmg: e.boss ? 21 : 11 })
  }
  cancelCue(e) {
    if (!e.cue) return
    dispose(e.cue.ray)
    for (const { line } of e.cue.rays || []) dispose(line)
    for (const m of e.cue.zones) dispose(m.o)
    e.flare.visible = false
    e.cue = null
  }
  prepare(e) {
    const { kind, wind, lock } = attackTiming(e.type, e.attacks)
    const ray = rod(this.scene, '!#ff7889', V(), V(0, 1, 0), 0.013)
    e.cue = { kind, elapsed: 0, wind, lock, ray, zones: [], locked: false }
    e.flare.visible = true
    e.flare.position.set(0, e.boss ? 0.25 : 0.12, e.boss ? 0.981 : [0.93, 0.64, 0.67][e.type])
  }
  lockTarget(e, c) {
    c.locked = true
    const zone = (center, rad, dmg, dir = null, length = 0) => {
      c.zones.push({ ...warning(this, center, rad, dir, length), center, rad, dmg, dir, length })
    }
    if (c.kind === 'rail') {
      const dir = c.target.clone().sub(e.p).setY(0).normalize()
      if (!dir.lengthSq()) dir.copy(e.face)
      // Clip both the danger strip and damage at the first ridge along the locked sightline.
      const range = Math.max(1, dist(e.p, c.target))
      let length = 46
      for (let d = 0.5; d <= length; d += 0.5) {
        const y = e.p.y + (c.target.y - e.p.y) * Math.min(1, d / range)
        if (this.ground(e.p.x + dir.x * d, e.p.z + dir.z * d) >= y) {
          length = d
          break
        }
      }
      zone(e.p.clone(), 2.63, 32, dir, length)
    } else if (c.kind === 'bite') zone(e.p.clone(), 3.55, 14)
    else if (c.kind === 'mortar') zone(c.target.clone(), 3.94, 23)
    else if (c.kind === 'slam') {
      zone(c.target.clone(), 4.2, 29)
      if (this.stage >= 1) {
        const right = V(e.face.z, 0, -e.face.x)
        const front = c.target.clone().addScaledVector(e.face, 2)
        for (const s of [-1, 1]) zone(front.clone().addScaledVector(right, s * 5), 3, 21)
      }
      if (this.stage === 5 && enraged(e)) zone(e.p.clone(), 8, 40)
    }
    if (c.kind === 'mortar') {
      c.shell = mortarShell(this, e, c.zones[0])
      e.flare.visible = false
    }
    if (c.kind === 'fan') {
      c.origin = e.p.clone()
      c.rays = []
      const max = 2 + Math.ceil(this.stage * 0.6)
      for (let j = -max; j <= max; j++) {
        if (!j) continue
        const line = rod(this.scene, '!#ff7085', V(), V(0, 1, 0), 0.012)
        c.rays.push({ line, index: j })
      }
    }
    if (e.boss) this.tone(290, c.lock, 0.043, 'sine', 920)
  }
  inZone({ dir, center, rad, length }) {
    if (!dir) return dist(this.p, center) <= rad && this.air < 1.58
    const dx = this.p.x - center.x, dz = this.p.z - center.z
    const along = dir.x * dx + dir.z * dz
    return along >= 0 && along <= length && Math.abs(dir.x * dz - dir.z * dx) <= rad
  }
  incoming() {
    let first = null
    for (const e of this.enemies) {
      const c = e.cue
      if (!c?.locked || e.hp <= 0 || !c.zones.some(z => this.inZone(z))) continue
      const seconds = c.wind + c.lock - c.elapsed
      if (!first || seconds < first.seconds) first = { kind: c.kind, seconds }
    }
    for (const shot of this.shots) {
      const seconds = boltContact(this.p, shot, 0.82)
      if (!Number.isFinite(seconds) || (first && seconds >= first.seconds)) continue
      const from = shot.o.position
      const contact = from.clone().addScaledVector(shot.v, seconds)
      if (clearPath(from, contact, this.stage))
        first = { kind: 'bolt', seconds, bearing: Math.atan2(-shot.v.x, shot.v.z) - this.yaw }
    }
    return first
  }
  fanCount(e) {
    return 1 + Math.ceil(this.stage * 0.6) + (enraged(e) ? 1 : 0)
  }
  releaseCue(e, c) {
    e.attacks++
    e.lastKind = c.kind
    e.aimPitch = c.pitch
    e.recoil = 0.34
    if (c.kind === 'bolt' || c.kind === 'fan') {
      sparks(
        this,
        e.flare.getWorldPosition(V()),
        e.elite === 2 ? '!#60ecff' : '!#ff6432',
        e.boss ? 1.67 : 0.67,
        e.face,
      )
    }
    if (c.kind === 'bolt') this.projectile(e, c.target)
    if (c.kind === 'fan') {
      const count = this.fanCount(e)
      for (let j = -count; j <= count; j++) this.projectile(e, c.target, j * fanSpacing, c.origin)
    }
    // Overlapping slam circles are one impact, including the lunar shockwave.
    const impact = c.zones.reduce((max, z) => this.inZone(z) ? Math.max(max, z.dmg) : max, 0)
    if (impact) this.harm(impact, c.kind === 'rail' ? 0 : e.elite || (this.stage === 2 && e.boss ? 2 : 0), e.p)
    for (const z of c.zones) {
      const { dir, center, rad, length } = z
      if (dir) {
        let start = e.p.clone().add(V(0, 0.44, 0))
        // Follow the floor profile using the same axis as the warning.
        for (let j = 1; j <= 10; j++) {
          const p = center.clone().addScaledVector(dir, (j * length) / 10)
          p.y = this.ground(p.x, p.z) + 1.24
          this.beam(start, p, '!#58ceff', 1.16, 0.24)
          this.beam(start, p, '!#ffffff', 0.267, 0.192)
          if (j % 2 && p.distanceTo(this.cam.position) > 6) sparks(this, p, '!#62edff', 1.74)
          start = p
        }
        this.tone(103, 0.46, 0.097, 'sawtooth', 32)
      } else {
        const p = V(center.x, this.ground(center.x, center.z) + 0.18, center.z)
        const color = e.elite === 2 ? '!#44eeff' : '!#ff673a'
        if (c.kind !== 'bite') {
          this.beam(p, p.clone().add(V(0, 7, 0)), color, 0.36, 0.24)
          fracture(this, p, rad, color)
        }
        if (c.kind === 'bite') {
          const jaw = p
            .clone()
            .addScaledVector(e.face, 1.51)
            .add(V(0, 0.67, 0))
          for (let s of [-1, 1])
            arc(this, jaw, color, 1.8, -e.m.rotation.y + Math.PI, s * 0.67, 2.47, 0.19)
        }
        shock(this, p, rad, color)
        sparks(this, p, color, 1.73)
      }
    }
    if (e.boss && this.stage >= 3 && e.attacks % 3 === 0) this.spawn(1, undefined, undefined, true)
    e.cd = (e.boss ? 1.16 - this.stage * 0.068 : [1.02, 1.88, 2.08][e.type] * e.mob.recovery) + rand() * 0.26
    if (e.boss && enraged(e)) e.cd *= 0.62
    this.cancelCue(e)
  }
  advanceCue(e, dt) {
    const c = e.cue
    c.elapsed += dt
    if (!c.locked) {
      c.target = this.p.clone().add(V(0, 1.1, 0))
      const forward = c.target.clone().sub(e.p).setY(0)
      c.pitch = Math.atan2(e.p.y - c.target.y, forward.length())
      if (forward.lengthSq() > 0.01) e.face.copy(forward.normalize())
      e.m.rotation.y = Math.atan2(e.face.x, e.face.z)
      if (c.elapsed >= c.wind) this.lockTarget(e, c)
    }
    const f = Math.max(0, (c.elapsed - c.wind) / c.lock)
    for (let m of c.zones) m.progress.value = f
    c.shell?.(Math.min(f, 1))
    for (const { line, index } of c.rays || []) {
      line.visible = Math.abs(index) <= this.fanCount(e)
      if (!line.visible) continue
      const path = c.target
        .clone()
        .sub(c.origin)
        .applyAxisAngle(V(0, 1, 0), index * fanSpacing)
      line.position.copy(c.origin).addScaledVector(path, 0.5)
      line.scale.set(0.009 + f * 0.012, path.length(), 0.009 + f * 0.012)
      line.quaternion.setFromUnitVectors(V(0, 1, 0), path.normalize())
    }
    const a = c.locked && c.kind === 'fan' ? c.origin : e.flare.getWorldPosition(V()),
      line = c.target.clone().sub(a)
    c.ray.visible = !c.zones.length
    c.ray.position.copy(a).lerp(c.target, 0.5)
    c.ray.scale.set(c.locked ? 0.024 : 0.012, line.length(), c.locked ? 0.024 : 0.012)
    c.ray.quaternion.setFromUnitVectors(V(0, 1, 0), line.normalize())
    e.flare.rotation.z = this.t * 2
    const heat = c.elapsed / (c.wind + c.lock)
    e.flare.userData.wind(Math.min(1, heat))
    e.flare.scale.setScalar(
      (0.39 + heat * (e.boss ? 1.74 : 1.21)) * (1 + 0.1 * f * Math.sin(f * 28)),
    )
    if (f >= 1) this.releaseCue(e, c)
  }
  spreadPack(e, dt) {
    let x = 0, z = 0
    for (const other of this.enemies) {
      if (other === e || other.hp <= 0 || (other.type === 1) !== (e.type === 1)) continue
      const dx = e.p.x - other.p.x, dz = e.p.z - other.p.z
      const gap = other.boss ? 3.6 : e.type === 0 && other.type === 0 ? 1.65 : 2.65
      const sq = dx * dx + dz * dz
      if (sq >= gap * gap) continue
      const d = Math.sqrt(sq)
      const force = 1 - d / gap
      x += d ? force * dx / d : Math.cos(e.phase)
      z += d ? force * dz / d : Math.sin(e.phase)
    }
    const step = dt * 4 / Math.max(1, Math.hypot(x, z))
    e.p.x += x * step
    e.p.z += z * step
    if (e.type === 1) return
    // Ground units slide around the same solid trunks and rocks as the pilot.
    for (const rock of this.obstacles) {
      const dx = e.p.x - rock.x, dz = e.p.z - rock.z
      const sq = dx * dx + dz * dz
      if (sq >= rock.radius * rock.radius) continue
      const d = Math.sqrt(sq)
      const nx = d ? dx / d : 1, nz = d ? dz / d : 0
      const side = (nx * e.face.z - nz * e.face.x < 0 ? -1 : 1) * dt * 2
      e.p.x = rock.x + nx * rock.radius - nz * side
      e.p.z = rock.z + nz * rock.radius + nx * side
    }
  }
  enemyStep(e, dt) {
    let d = dist(e.p, this.p),
      dir = this.p.clone().sub(e.p).setY(0).normalize()
    let t = this.t + e.phase
    const blocked =
      (e.type === 1 || e.boss) && d < 42 && !clearPath(e.p, this.p, this.stage, 0, 1.1)
    e.stun -= dt
    e.recoil = Math.max(0, e.recoil - dt)
    const oldX = e.p.x,
      oldZ = e.p.z
    if (e.stun > 0 || this.stealth > 0) {
      if (e.cue) {
        this.cancelCue(e)
        e.cd = 0.45
      }
    } else if (e.cue) this.advanceCue(e, dt)
    else {
      e.cd -= dt
      if (e.recoil <= 0) {
        e.face.lerp(dir, Math.min(1, dt * 4)).normalize()
        e.m.rotation.y = Math.atan2(e.face.x, e.face.z)
        const desired = blocked ? 2 : (e.mob?.range ?? 8),
          speed = [4.9, 3.6, 2, 2.9][e.type] * (e.mob?.pace ?? 1) *
            (1 + Math.min(0.7, this.stats.pressure * 0.07))
        if (d > desired) e.p.addScaledVector(dir, speed * dt)
        else if (!blocked && (e.type === 1 || e.type === 2) && d < desired * 0.55)
          e.p.addScaledVector(d ? dir : e.face, -speed * dt * 0.65)
        const strafe = e.mob?.strafe ?? 1
        if (strafe && (e.type !== 0 || d > 5) && d < 24)
          e.p.addScaledVector(V(-dir.z, 0, dir.x), Math.sin(t * 0.75) * dt * 3.4 * strafe)
        if (!e.boss) this.spreadPack(e, dt)
        e.p.x = clamp(e.p.x)
        e.p.z = clamp(e.p.z)
      }
      if (e.cd <= 0 && !blocked && d < [3.3, 27, 31, 40][e.type]) this.prepare(e)
    }
    const c = e.cue,
      wind = c ? Math.min(1, c.elapsed / c.wind) : 0
    const y = this.ground(e.p.x, e.p.z)
    e.p.y =
      y +
      [0.68, 3.63, 1.14, 3.31][e.type] +
      Math.sin(t * (e.type === 0 ? 12 : 3)) * (e.type === 1 ? 0.76 : e.boss ? 0.29 : 0.07) +
      wind * [0.16, 0.27, -0.14, 0.28][e.type]
    animateEnemy(this, e, t, dt, Math.hypot(e.p.x - oldX, e.p.z - oldZ))
    // Cull models crossing the narrow space between the lens and the player.
    // The lock indicators and damage volumes still use the actual enemy position.
    const fromLens = e.p.clone().sub(this.cam.position)
    // Use the center of the hover cycle so wingbeats cannot toggle occlusion.
    if (e.type === 1) fromLens.y = y + 3.63 - this.cam.position.y
    const depth = fromLens.dot(this.dir)
    const radius = e.boss ? 4.65 : 1.56
    e.m.visible =
      depth >= Math.min(this.cameraGap - 0.82, radius + 2.4) ||
      fromLens.addScaledVector(this.dir, -depth).length() > radius + 0.6
    e.shade.position.set(e.p.x, y + 0.063, e.p.z)
  }
  threats(dt) {
    for (let b of this.shots) {
      const contact = boltContact(this.p, b, dt)
      const p = b.o.position.addScaledVector(b.v, Math.min(contact, dt, b.life))
      b.life -= dt
      b.corona.scale.setScalar(1.36 + 0.25 * Math.sin(b.life * 22))
      if (p.y < this.ground(p.x, p.z)) b.life = 0
      else if (Number.isFinite(contact)) {
        const perfect = this.harm(b.dmg, b.elite, p.clone().sub(b.v))
        const caster = b.caster
        if (perfect && caster?.hp > 0 && clearPath(p, caster.p, this.stage)) {
          this.returns++
          this.say('Shot returned · Double base damage')
          tracer(this, p, caster.p, '!#69ffd8', 0.088, 0.29, V(0, 1.3, 0), 0, 'arrow')
          shockwave(this, caster.p, '#62fdd2', 1.9)
          const other = this.relics.has(3) && this.visibleTargets(caster.p, 12).find(t => t !== caster)
          this.hit(caster, b.dmg * 2, 0, new Set(), p)
          if (other?.hp > 0) this.arcStrike(caster.p, other, b.dmg, 0, p)
        }
        b.life = 0
      }
      if (b.life <= 0) {
        if (this.cam.position.distanceToSquared(p) > 8)
          sparks(this, p.clone(), b.elite === 2 ? '!#6de6ff' : '!#ff992c', 0.68)
        dispose(b.o)
      }
    }
    this.shots = this.shots.filter((b) => b.life > 0)
  }
  dashVector() {
    const ahead = V(Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    if (this.id === 5) return ahead.negate()
    if ([0, 6, 8].includes(this.id)) {
      const intent = this.moveInput(ahead)
      if (intent.lengthSq() > 0.01) return intent.normalize()
    }
    return ahead
  }
  moveInput(forward) {
    const k = (key) => +this.keys.has(key)
    const z = k('KeyW') - k('KeyS') + this.joy[1]
    const x = k('KeyD') - k('KeyA') + this.joy[0]
    return V(forward.x * z - forward.z * x, 0, forward.z * z + forward.x * x).clampLength(0, 1)
  }
  move(dt) {
    const oldX = this.p.x,
      oldZ = this.p.z
    const k = (x) => +this.keys.has(x)
    look(
      this,
      (k('ArrowRight') - k('ArrowLeft')) * dt * 2.5,
      (k('ArrowDown') - k('ArrowUp')) * dt * 1.65,
    )
    let forward = V(Math.sin(this.yaw), 0, -Math.cos(this.yaw)),
      right = V(-forward.z, 0, forward.x)
    const move = this.moveInput(forward)
    const sprint =
      (this.controls.toggleSprint ? this.sprinting : k('KeyF')) || Math.hypot(...this.joy) > 0.86
    const jumping = k('Space') || this.t <= this.jumpUntil
    if (!this.air) this.jumpUntil = -1
    let speed =
      this.k.speed * (1 + 0.12 * this.inv[7]) * (sprint ? 1.51 : 1) * (this.slow > 0 ? 0.54 : 1)
    this.trailSprint = !!sprint && move.lengthSq() > 0 && !this.flight && !this.air &&
      this.dash <= 0 && trailDistance(this.p.x, this.p.z, this.stage) <= 2.6
    if (this.trailSprint) speed *= 1.25
    this.guard.visible = this.id === 7 && this.dash > 0
    if (!this.flight && !this.air && jumping) {
      const pad = this.launchers.find((o) => dist(o.p, this.p) < 2.35)
      if (pad) launch(this, pad)
    }
    const flying = !!this.flight
    if (flying) fly(this, dt)
    else if (this.dash > 0 && this.id !== 7) {
      const travel = this.dashDirection
      this.p.addScaledVector(travel, Math.min(dt, this.dash) * (this.id === 3 ? 24 : 39))
      let origin = this.p.clone().add(V(0, 1.1, 0))
      // Two tapered engine streaks leave the backpack rather than the crosshair.
      for (let side of [-1, 1]) {
        const nozzle = origin
          .clone()
          .addScaledVector(right, side * 0.211)
          .add(V(0, 0.31, 0))
        const tip = nozzle
          .clone()
          .addScaledVector(travel, -2.55)
          .add(V(0, -0.51, 0))
        const streak = rod(this.scene, plasma[this.id], nozzle, tip, 0.086, 0.024)
        this.fx.push({
          o: streak,
          life: 0.115,
          update(f) {
            streak.scale.x = streak.scale.z = 0.086 * (1 - f)
          },
        })
      }
      if (!this.jetTime || this.t > this.jetTime) {
        this.jetTime = this.t + 0.063
        sparks(this, origin.clone().addScaledVector(travel, -0.65), plasma[this.id], 0.39)
      }
      if (this.id === 3)
        for (let e of this.live)
          if (dist(this.p, e.p) < 3 && this.t - (e.rammed ?? -2) > 0.6) {
            e.rammed = this.t
            const contact = this.p.clone().lerp(e.p, 0.58)
            contact.y = this.p.y + 1.22
            sparks(this, contact, plasma[3], 1.15, travel)
            arc(this, contact, plasma[3], 1.85, this.yaw, 0.11, 2.6, 0.16)
            this.strike(e, 125, 1, this.p, null)
          }
    } else this.p.addScaledVector(move, speed * dt)
    this.p.x = clamp(this.p.x)
    this.p.z = clamp(this.p.z)
    if (!flying) {
      for (const { x, z, radius } of this.obstacles) {
        const dx = this.p.x - x,
          dz = this.p.z - z,
          d = Math.hypot(dx, dz)
        if (d < radius) {
          this.p.x = x + (d ? dx / d : 1) * radius
          this.p.z = z + (d ? dz / d : 0) * radius
        }
      }
    }
    const y = this.ground(this.p.x, this.p.z)
    if (!flying) {
      if (this.air === 0 && jumping) this.jump = Math.max(10.5, this.jump)
      // In the air use absolute height, so rising slopes catch the feet
      // and a downhill jump continues smoothly over a lip.
      if (this.air > 0 || this.jump > 0) {
        this.jump -= dt * 24
        this.air = Math.max(0, this.p.y + this.jump * dt - y)
        if (!this.air) this.jump = 0
      }
      this.p.y = y + this.air
    }
    if (this.guard.visible) {
      const age = this.t - (this.guard.userData.lastBlock ?? -1)
      this.guard.scale.setScalar(1.18 + 0.27 * Math.max(0, 1 - age / 0.21))
    }
    this.shade.position.set(this.p.x, y + 0.044, this.p.z)
    this.model.root.rotation.y = Math.PI - this.yaw

    this.walk = move.length()
    const dx = this.p.x - oldX,
      dz = this.p.z - oldZ
    locomotion(
      this,
      dt,
      -(dx * right.x + dz * right.z),
      dx * forward.x + dz * forward.z,
      speed,
      sprint,
    )
    const focus = this.p
      .clone()
      .add(V(0, 2.91, 0))
      .addScaledVector(right, 0.116)
    let view = forward.clone().multiplyScalar(Math.cos(this.pitch)).setY(-Math.sin(this.pitch))
    const extra = (sprint ? this.walk * 0.61 : 0) + (this.dash > 0 && this.id !== 7 ? 1.11 : 0)
    const gap = cameraDistance(this, focus, view, extra, dt)
    this.cam.position.copy(focus).addScaledVector(view, -gap)
    let cp = this.cam.position
    cp.y = Math.max(cp.y, this.ground(cp.x, cp.z) + 0.56)
    this.cam.lookAt(cp.clone().add(view))
    this.cam.updateMatrixWorld()
    if (this.shake !== false && this.cameraJolt > 0) {
      const kick = this.cameraJolt * (0.45 + 0.55 * Math.sin(this.t * 41) ** 2)
      this.cam.position.x += Math.sin(this.t * 53) * kick
      this.cam.position.y += Math.cos(this.t * 47) * kick * 0.7
      this.cam.lookAt(cp.clone().add(view))
      this.cam.updateMatrixWorld()
    }
    this.aim()
  }
  step(dt) {
    if (this.done) return this.finish(dt)
    this.t += dt
    this.burstLight.intensity *= Math.exp(-dt * 17)
    this.stats = scale(this.t, this.stage, this.loops, this.mode)
    for (let key of [
      'immune',
      'barrier',
      'flash',
      'fire',
      'stealth',
      'boost',
      'slow',
      'burn',
      'reserve',
      'droneCD',
      'spawnIn',
      'streakTimer',
      'impactPulse',
      'cameraJolt',
    ])
      this[key] -= dt
    this.streakTimer = Math.max(0, this.streakTimer)
    this.impactPulse = Math.max(0, this.impactPulse)
    this.cameraJolt = Math.max(0, this.cameraJolt)
    if (this.streakTimer <= 0) this.streak = 0
    // Guard expires before incoming damage. Moving dashes integrate the last partial frame first.
    if (this.id === 7) this.dash -= dt
    if (this.burn > 0 && !(this.id === 7 && this.dash > 0)) this.hp -= dt * 4
    if (this.hp <= 0) return this.end(false)
    if (this.t - this.lastHit > 4) this.hp = Math.min(this.max, this.hp + dt * this.max * 0.022)
    this.scene.userData.tick.value = this.t
    if (this.stealth > 0 && rand() < 0.14) this.puff(this.p, '!#8251ce')
    this.motes.rotation.y += dt * 0.44
    if (this.boss) {
      this.gateModel.visible = this.charged
      this.motes.visible = this.stage !== 5
      if (this.zone) this.zone.visible = !this.charged
      if (this.zone && this.fieldTime) this.fieldTime.value = this.t
    }
    for (let o of this.motes.children) o.position.y = (o.position.y + dt * 2.6) % 12
    this.move(dt)
    if (this.id !== 7) this.dash -= dt
    this.visitStop()
    updateStations(this)
    animatePads(this)
    tintPilot(this)
    for (let i = 0; i < 5; i++) this.cd[i] = Math.max(0, this.cd[i] - dt)
    animatePilot(this, dt)
    const inFlight = this.cast
    for (const i of [2, 4, 3, 1, 0]) {
      if (this.buffer.get(i) < this.t) this.buffer.delete(i)
      if (
        (this.buffer.has(i) ||
          this.keys.has(hotkeys[i]) ||
          (i === 2 && this.keys.has('ShiftRight'))) &&
        this.skill(i)
      )
        this.buffer.delete(i)
    }
    if (!inFlight && this.cast) animatePilot(this, 0)
    // Retire stragglers left several hills behind. Keep bosses and
    // committed attacks alive and never award a kill for travelling.
    if (this.spawnIn <= 0) {
      this.enemies = this.enemies.filter((e) => {
        if (e.boss || e.trial || e.cue || e.hp <= 0 || dist(this.p, e.p) < 128) return true
        dispose(e.m)
        dispose(e.shade)
        return false
      })
    }
    if (this.spawnIn <= 0 && this.enemies.length < (this.mods[0] ? 34 : 20)) {
      this.spawnIn = Math.max(1.17, 3.55 - this.stats.pressure * 0.21) * (this.boss ? 0.73 : 1)
      for (let n = 0; n < (this.mods[0] ? 2 : 1); n++) this.spawn()
    }
    this.drones.forEach((d, i) => {
      let a = this.t + (i * tau) / this.drones.length,
        m = d.model
      m.position.copy(this.p).add(V(Math.sin(a) * 2, 2.5 + 0.21 * Math.cos(a * 2), Math.cos(a) * 2))
      m.scale.setScalar(0.52)
      if (this.droneCD <= 0) {
        if (d.warden) {
          if (this.t < d.readyAt || this.barrier > 0 || !this.visibleTargets(m.position, 18).length) return
          d.readyAt = this.t + 22
          this.barrier = 5
          this.beam(m.position, this.p, '!#cb9bff')
          this.say('Warden · Barrier online')
        } else if (d.healer) {
          if (this.hp >= this.max && this.burn <= 0 && this.slow <= 0) return
          for (const effect of ['burn','slow']) {
            this[effect] = Math.max(0, this[effect] - 0.6)
            if (this.statusFX[effect]) this.statusFX[effect].life = this[effect]
          }
          this.hp = Math.min(this.max, this.hp + 6)
          this.beam(m.position, this.p, '!#85fb8c')
        } else {
          const targets = this.visibleTargets(m.position, 29)
          const e = targets.includes(this.target) ? this.target : targets[0]
          if (e) {
            this.beam(m.position, e.p, '!#75eaff')
            this.hit(e, 26, 0.45, new Set(), m.position)
          }
        }
      }
    })
    if (this.droneCD <= 0) this.droneCD = 0.89
    for (let e of this.enemies) {
      if (e.hp > 0) this.enemyStep(e, dt)
      else {
        this.cancelCue(e)
        fall(this, e)
        dispose(e.shade)
      }
    }
    this.enemies = this.live
    this.threats(dt)
    if (this.done) return
    if (this.boss && this.inside && this.stage !== 5)
      this.charge = Math.min(100, this.charge + (dt * 100) / (this.boss.hp > 0 ? 27 : 18))
    if (this.stage === 5 && this.boss.hp <= 0) return this.end(true)
    this.visuals(dt)
  }
  visuals(dt) {
    for (let f of this.fx) {
      if (f.update) {
        f.initial ??= f.life
        f.update(1 - f.life / f.initial)
      }
      if (f.v) f.o.position.addScaledVector(f.v, dt)
      if ((f.life -= dt) <= 0) dispose(f.o)
    }
    this.fx = this.fx.filter((f) => f.life > 0)
    this.numbers = this.numbers.filter((n) => {
      n.p.y += dt * 1.71
      return (n.life -= dt) > 0
    })
    this.log = this.log.filter((l) => l.until > this.t)
    draw(this)
  }
  end(won) {
    if (this.done) return
    if (!won && this.hp <= 0 && this.relics.has(4) && !this.reviveUsed) {
      this.reviveUsed = true
      this.hp = this.max * 0.25
      this.immune = 1.5
      for (const key of ['burn', 'slow']) {
        this[key] = 0
        if (this.statusFX[key]) this.statusFX[key].life = 0
      }
      this.say('Last Light · Revived')
      this.tone(440, 0.52, 0.07, 'sine', 1320)
      shockwave(this, this.p, relics[4].color, 7)
      return
    }
    this.done = true
    this.hp = Math.max(0, this.hp)
    for (const e of this.enemies) this.cancelCue(e)
    this.focus.visible = false
    this.outro = { won, age: 0 }
    this.tone(won ? 275 : 166, 1, 0.132, 'triangle', won ? 915 : 30)
  }
  // Stop the simulation on the fatal frame. Only play the final reaction
  // and let existing visual effects finish before showing the results.
  finish(dt) {
    if (!this.outro) return
    const { won } = this.outro
    this.outro.age += dt
    this.flash = Math.max(0, this.flash - dt)
    this.burstLight.intensity *= Math.exp(-dt * 14)
    tintPilot(this, this.outro.age)
    if (!won) collapse(this.model, this.outro.age, this.air)
    this.visuals(dt)
    if (this.outro.age < (won ? 0.88 : 0.72)) return
    this.outro = null
    this.popup(
      won ? 'Moon secured' : 'Signal lost',
      '<p>' +
        this.loops +
        ' loops · $' +
        this.gold +
        ' unspent</p>' +
        this.inventory(),
      [
        ['New run', this.start, true],
        ['Return to hangar', this.lobby],
      ],
    )
  }
}
