import * as T from 'three'
import { V, tau, group, orb, hoop, rock, pose, pilot, dispose, rod } from './models.js'
import { height, landscape, shadow, station, glow, regions, shell } from './world.js'
import { kits, gear, items, scale, route, payment, scrap, proc } from './rules.js'
import { beast, lords } from './foes.js'
import { icon } from './icons.js'
import { draw, clock } from './hud.js'
const rand = Math.random,
  ri = (n) => Math.floor(n * rand()),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (x, r = 39) => Math.min(r, Math.max(-r, x))
const types = ['Chest', 'Drone', 'Market', 'Shrine', 'Scrapper', 'Printer', 'Cauldron']
const costs = [1, 1.6, 1.26, 1.1, 0, 0, 0]
const hotkeys = ['M1', 'M2', 'ShiftLeft', 'KeyR', 'KeyQ']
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
    this.xp = 0
    this.inv = Array(10).fill(0)
    this.hp = this.max
    this.keys = new Set()
    this.joy = [0, 0]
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
    return Math.floor((this.k.hp + 18 * (this.level - 1) + 30 * this.inv[4]) * (this.mods[2] ? 0.5 : 1))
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
    this.dust = landscape(this.scene, this.stage)
    this.model = pilot(this.id, this.alt)
    this.scene.add(this.model.root)
    this.p = this.model.root.position
    this.p.set(0, this.ground(0, 23), 23)
    this.shade = shadow(this.scene, 3)
    this.stats = scale(this.t, this.stage, this.loops, this.mode)
    this.yaw = 0
    this.pitch = 0.163
    this.jump = 0
    this.air = 0
    this.spawnIn = 3
    this.started = this.t
    this.lastHit = 0
    this.hp = this.max
    this.enemies = []
    this.fx = []
    this.marks = []
    this.numbers = []
    this.objects = []
    this.shots = []
    this.dash = 0
    this.stealth = 0
    this.boost = 0
    this.fire = 0
    this.slow = 0
    this.burn = 0
    this.flash = 0
    this.immune = 1
    this.droneCD = 0
    this.boss = null
    this.charge = 0
    this.planet = false
    this.gate = this.add('Gate', this.stage === 5 ? 0 : ri(19) - 9, -12 - ri(11)).p
    this.motes = group(this.scene, ...this.gate.toArray())
    for (let j = 0; j < 52; j++) {
      let a = rand() * tau
      rock(
        this.motes,
        j % 2 ? '!#ff4c27' : '!#ffb438',
        Math.sin(a) * (1 + 4 * rand()),
        rand() * 12,
        Math.cos(a) * (1 + rand() * 4),
        0.042,
        0.11,
        0.042,
      )
    }
    this.gateModel = this.objects.find((o) => o.type === 'Gate').model
    if (this.stage === 4) for (let s of [-1, 1]) this.add('Prong', this.gate.x + s * 4.7, this.gate.z)
    this.add('Chest', -3, 16)
    this.add('Market', 6, 12)
    this.add('Drone', -9, 7)
    types.slice(3).forEach((type, i) => this.add(type, [-13, 14, 16, -17][i], [-5, 5, -8, 8][i]))
    let budget = 15 + Math.min(this.loops * 6, 54)
    for (let j = 0; j < budget * 8 && this.objects.length < budget + (this.stage === 4 ? 10 : 8); j++) {
      let x = rand() * 68 - 34,
        z = rand() * 68 - 34
      if (this.objects.some((o) => dist(o.p, { x, z }) < 5) || dist(this.p, { x, z }) < 7) continue
      this.add(j % 3 === 0 ? types[ri(4)] : 'Chest', x, z)
    }
    for (let d of this.drones) {
      d.model = station('Drone')
      this.scene.add(d.model)
    }
    for (let j = 0; j < 4 * (this.mods[0] ? 2 : 1); j++)
      this.spawn(j % 3, [-1, 6, -10, 12][j % 4] + ri(3), [10, 3, -2, -9][j % 4] - ri(3))
    if (this.stage === 5) this.activate()
    this.bar()
  }
  bar() {
    const labels = this.touch
      ? ['Fire', 'Alt', 'Move', 'Skill', 'Gear']
      : ['M1', 'M2', 'Shift', 'R', 'Q']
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
          '<label></label><kbd>' +
          labels[i] +
          '</kbd></button>',
      )
      .join('')
    this.labels = [...this.$('bar').querySelectorAll('label')]
  }
  add(type, x, z) {
    let model = station(type)
    this.scene.add(model)
    let p = model.position
    p.set(x, this.ground(x, z), z)
    let o = { type, p, model, reward: ri(9), offers: [...new Set([ri(3), 3 + ri(3), 6 + ri(3)])] }
    this.objects.push(o)
    return o
  }
  price(o) {
    return Math.ceil((costs[types.indexOf(o.type)] || 0) * this.stats.price)
  }
  near() {
    return this.objects
      .filter(
        (o) =>
          !o.used &&
          dist(o.p, this.p) < (o.type === 'Gate' ? 3.3 : 2.85) &&
          !(o.type === 'Prong' && this.boss),
      )
      .sort((a, b) => dist(this.p, a.p) - dist(this.p, b.p))[0]
  }
  action(o) {
    switch (o.type) {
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
        return 'Scrap up to 10 of one item'
      default:
        return o.type + ' · $' + this.price(o)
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
      '</p><p>Equipment · ' +
      gear[this.activeGear][0] +
      ' — ' +
      gear[this.activeGear][1] +
      '</p>' +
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
  interact() {
    let o = this.near()
    if (!o || this.done) return
    const cost = this.price(o),
      kind = o.type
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
    if (cost > this.gold) {
      this.say('Need $' + (cost - this.gold) + ' more')
      return
    }
    const spend = () => {
      this.gold -= cost
      o.used = true
      dispose(o.model)
      this.puff(o.p, '!#ffcb55')
    }
    const pick = (title, arr, fn) =>
      this.popup(title, '', [
        ...arr.map((i) => [
          icon(items[i][2]) +
            items[i][0] +
            ' <small>' +
            items[i][1] +
            ' ' +
            (this.inv[i] ? ' ×' + this.inv[i] : '') +
            '</small>',
          () => {
            fn(i)
            this.lock()
          },
        ]),
        ['Cancel', this.lock],
      ])
    if (kind === 'Market')
      return pick('Choose one · $' + cost, o.offers, (i) => {
        spend()
        this.award(i)
      })
    if (kind === 'Scrapper') {
      let arr = this.inv.map((n, i) => (n && i < 9 ? i : -1)).filter((i) => i >= 0)
      if (!arr.length) return this.say('No items to scrap')
      return pick('Scrap up to 10', arr, (i) => {
        let n = scrap(this.inv, i)
        this.hp = Math.min(this.hp, this.max)
        this.say('+' + n + ' scrap')
      })
    }
    if (kind === 'Printer' || kind === 'Cauldron') {
      let total = kind === 'Printer' ? 1 : 3,
        next = payment(this.inv, total)
      if (!next) return this.say('Need ' + total + ' item' + (total > 1 ? 's' : ''))
      let pay = this.inv
        .map((n, i) => (n > next[i] ? n - next[i] + ' × ' + items[i][0] : ''))
        .filter(Boolean)
        .join(', ')
      return this.popup(
        kind,
        '<p>Spend ' +
          pay +
          ' for ' +
          (total === 1 ? 1 : 4) +
          ' × ' +
          items[o.reward][0] +
          '?</p><p>' +
          items[o.reward][1] +
          '</p>',
        [
          [
            'Trade',
            () => {
              this.inv = next
              this.award(o.reward, total === 1 ? 1 : 4)
              this.hp = Math.min(this.max, this.hp)
              if (total === 3) spend()
              this.lock()
            },
            true,
          ],
          ['Cancel', this.lock],
        ],
      )
    }
    spend()
    if (kind === 'Drone') {
      let model = station(kind)
      this.scene.add(model)
      let healer = this.drones.length % 2 === 1
      this.drones.push({ model, healer })
      this.say(healer ? 'Medic drone online' : 'Gunner drone online')
    } else if (kind === 'Shrine') {
      this.award(ri(9), 2)
      for (let j = 0; j < 3; j++) this.spawn(ri(3), undefined, undefined, true)
      this.say('Shrine awakened three elites')
    } else this.award(o.reward)
  }
  activate() {
    this.boss = this.spawn(3, this.gate.x, this.stage === 5 ? 0 : this.gate.z - 8)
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
          0.099,
          0.26,
          0.099,
        )
      }
    }
    this.tone(126, 1.2, 0.16, 'sawtooth', 31)
  }
  spawn(type, x, z, forceElite = false) {
    const a = rand() * tau,
      r = 14 + rand() * 12,
      boss = type === 3
    x = clamp(x ?? this.p.x + Math.sin(a) * r)
    z = clamp(z ?? this.p.z + Math.cos(a) * r)
    let elite =
      !boss && (forceElite || rand() < Math.min(0.44, 0.055 * this.stats.pressure)) ? 1 + ri(2) : 0
    let m = beast(type, this.stage, elite),
      p = m.position
    p.set(x, this.ground(x, z) + [0.69, 3.7, 1.1, 3.3][type], z)
    let hp = Math.round(
      (boss ? [1150, 1510, 1960, 2600, 3300, 5800][this.stage] : [57, 42, 111][type]) *
        this.stats.power *
        (elite ? 1.84 : 1) *
        (this.mods[0] && !boss ? 0.5 : 1),
    )
    this.scene.add(m)
    let e = {
      type,
      boss,
      p,
      m,
      hp,
      max: hp,
      elite,
      phase: rand() * tau,
      cd: 1 + rand(),
      stun: 0,
      shade: shadow(this.scene, boss ? 9 : 3),
      face: V(0, 0, 1),
      attacks: 0,
    }
    this.enemies.push(e)
    return e
  }
  beam(a, b, color = '!#ffd08b', r = 0.038, life = 0.11) {
    if (a.distanceToSquared(b) < 0.0001) return
    let o = rod(this.scene, color, a, b, r)
    this.fx.push({ o, life })
    if (r < 0.15) {
      let flash = glow(this.scene, color.replace('!', ''), ...a.toArray(), 1.65)
      this.fx.push({ o: flash, life: 0.083 })
      const flare = glow(this.scene, color.replace('!', ''), ...b.toArray(), 2.34)
      this.fx.push({ o: flare, life: 0.131 })
    }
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
  hit(e, base, coeff = 1, seen = new Set()) {
    if (!e || e.hp <= 0) return
    let crit =
      rand() < 0.05 + 0.1 * this.inv[2] ||
      (this.id === 2 && (this.stealth > 0 || e.face.dot(this.p.clone().sub(e.p)) < 0))
    let dmg = Math.round(base * this.amp * (crit ? 2 : 1))
    e.hp -= dmg
    this.numbers.push({
      p: e.p.clone().add(V(rand() - 0.5, e.boss ? 2 : 0.73, 0)),
      dmg,
      crit,
      life: 0.72,
    })
    if (e.hp <= 0) {
      this.puff(e.p, e.boss ? '!#ff6735' : '!#ffd475')
      this.kills++
      this.gold += (e.boss ? 49 : e.elite ? 19 : 8) * (this.mods[1] ? 2 : 1)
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
        this.say(lords[this.stage] + ' defeated')
      }
    }
    let others = this.live.filter((x) => x !== e && dist(x.p, e.p) < 17)
    if (proc(this.inv, 0, coeff, seen)) {
      let target = e.hp > 0 ? e : others[0]
      if (target) {
        let origin = e.p.clone().add(V(2, 6, 1))
        this.beam(origin, target.p, '!#ff6228', 0.114, 0.19)
        this.puff(target.p, '!#ff9f46')
        this.hit(target, 53 * coeff, 0.72, seen)
      }
    }
    if (proc(this.inv, 1, coeff, seen)) {
      let a = e.p
      for (let t of others.slice(0, 3)) {
        this.beam(a, t.p, '!#83ffff', 0.064, 0.22)
        this.hit(t, 34 * coeff, 0.48, seen)
        a = t.p
      }
    }
  }
  get need() {
    return 45 + this.level * 11
  }
  harm(amount, elite = 0) {
    if (this.immune > 0 || this.done) return
    this.hp -= (amount * this.stats.power) / (1 + 0.2 * this.inv[8])
    this.flash = 0.31
    this.lastHit = this.t
    this.immune = 0.36
    if (elite === 1) this.burn = 2.4
    if (elite === 2) this.slow = 1.7
    this.tone(147, 0.21, 0.079, 'triangle', 45)
    if (this.hp <= 0) this.end(false)
  }
  aim() {
    let cam = this.cam,
      d = cam.getWorldDirection(V())
    let targets = this.live
      .map((e) => {
        let delta = e.p.clone().sub(cam.position),
          depth = delta.dot(d)
        let offset = delta.addScaledVector(d, -depth).length()
        let radius = (e.boss ? 3 : 1.1) + (this.touch ? 0.11 : 0.036) * depth
        return {
          e,
          depth,
          offset,
          score: offset / Math.max(1, depth),
          eligible: depth > 2 && (offset <= radius || (this.id === 1 && offset < depth * 0.88)),
        }
      })
      .filter((x) => x.eligible)
      .sort((a, b) => a.score - b.score)
    this.target = targets[0]?.e
    this.dir = d
  }
  blast(center, radius, base, stun = 0) {
    let ring = hoop(this.scene, '!#ffb262', ...center.toArray(), radius, 0.016, Math.PI / 2)
    this.fx.push({ o: ring, life: 0.21 })
    for (let e of this.live)
      if (dist(center, e.p) <= radius) {
        this.hit(e, base, 0.55)
        e.stun = e.boss ? 0 : stun
      }
  }
  skill(i) {
    let id = this.id,
      tar = this.target
    if (this.cd[i] > 0) return
    let equip = this.activeGear,
      def = i === 4 ? gear[equip] : this.k.skills[i]
    let muzzle = this.p.clone().add(V(0.47, 1.56, 0).applyAxisAngle(V(0, 1, 0), -this.yaw))
    let aim = tar?.p || this.cam.position.clone().addScaledVector(this.dir, 65)
    const shoot = (dmg, coef, col, r) => {
      this.beam(muzzle, aim, col, r)
      this.hit(tar, dmg, coef)
    }
    this.cd[i] = def[3]
    if (i === 4) {
      if (equip === 0) this.hp = Math.min(this.max, this.hp + this.max * 0.55)
      if (equip === 1) this.blast(this.p, 19, 207)
      if (equip === 2) this.boost = 8
      this.tone(380, 0.43, 0.088, 'sine', 1290)
      this.say(def[0])
      return
    }
    if (i === 2) {
      this.tone(420, 0.24, 0.07, 'triangle', 51)
      if (id === 2) {
        this.stealth = 3
        this.immune = 0.65
        this.puff(this.p, '!#9679fe')
      } else {
        this.dash = id === 3 ? 0.45 : 0.233
        this.immune = this.dash + 0.18
        if (id === 1) this.jump = 10.7
      }
      return
    }
    if (id === 3 && i === 3) {
      this.swap = !this.swap
      ;[this.reserve, this.cd[4]] = [this.cd[4], this.reserve]
      this.say(this.swap ? 'Siege cannon' : 'Rotor cannon')
      this.tone(89, 0.43)
      this.labels[4].parentElement.querySelector('svg').outerHTML = icon(gear[this.activeGear][2])
      return
    }
    this.fire = 0.24
    this.tone(i ? 225 : id === 1 ? 690 : 365, i ? 0.29 : 0.105, 0.055, 'sawtooth', i ? 47 : 95)
    if (i === 0) {
      this.cd[0] = (this.swap ? 0.69 : def[3]) / (1 + 0.17 * this.inv[3]) / (this.boost > 0 ? 2 : 1)
      if (this.swap) {
        this.beam(muzzle, aim, '!#ff872e', 0.126)
        this.blast(aim, 5, 86)
        this.puff(aim, '!#ff7d36')
      } else
        shoot(
          [15, 39, 34, 11][id],
          [0.7, 1, 1, 0.52][id],
          ['!#fff3b0', '!#62ffeb', '!#ff7cdc', '!#fbc366'][id],
          id === 1 ? 0.063 : 0.03,
        )
    } else if (i === 1) {
      if (id === 0) {
        let line = aim.clone().sub(muzzle).normalize()
        this.beam(muzzle, muzzle.clone().addScaledVector(line, 68), '!#6affff', 0.133, 0.24)
        for (let e of this.live) {
          let rel = e.p.clone().sub(muzzle),
            along = rel.dot(line)
          if (along > 0 && rel.addScaledVector(line, -along).length() < (e.boss ? 4 : 2.65))
            this.hit(e, 107)
        }
      } else if (id === 1) {
        for (let e of this.live.sort((a, b) => dist(a.p, this.p) - dist(b.p, this.p)).slice(0, 5)) {
          this.beam(muzzle, e.p, '!#7bffbe', 0.051)
          this.hit(e, 67, 0.8)
        }
      } else this.blast(this.p, id === 2 ? 7 : 10, id === 2 ? 166 : 103, id === 3 ? 2 : 0)
    } else if (id === 0) {
      for (let j = 0; j < 8; j++) {
        let e = tar?.hp > 0 ? tar : this.live[0]
        if (!e) break
        let tip = muzzle.clone().add(V(rand() * 7 - 3, 2 + rand() * 5, rand() * 3))
        this.beam(muzzle, tip, '!#ffb85e', 0.048, 0.25)
        this.beam(tip, e.p, '!#ff763d', 0.057, 0.25)
        this.hit(e, 39, 0.44)
      }
    } else if (id === 1) {
      let center = tar?.p || this.p
      for (let j = 0; j < 24; j++) {
        let point = center.clone().add(V(rand() * 14 - 7, 0, rand() * 14 - 7))
        this.beam(point, point.clone().add(V(0, 12, 0)), '!#89fff1', 0.044, 0.36)
      }
      this.blast(center, 11, 264)
    } else {
      shoot(248, 1, '!#fa55a6', 0.171)
      if (tar?.hp <= 0) this.cd[i] = 0
    }
    this.stealth = 0
  }
  warn(p, r, delay, dmg, elite) {
    let center = V(p.x, this.ground(p.x, p.z) + 0.11, p.z)
    let ring = hoop(
      this.scene,
      elite === 2 ? '!#31e8ff' : '!#ff3929',
      ...center.toArray(),
      r,
      0.035,
      Math.PI / 2,
    )
    let core = glow(this.scene, '#ff412d', ...center.toArray(), r * 2, r * 2, 0.42)
    this.marks.push({ center, ring, core, r, delay, dmg, elite })
  }
  projectile(e, deviation = 0) {
    let v = this.p
      .clone()
      .add(V(0, 1.15, 0))
      .sub(e.p)
      .normalize()
      .applyAxisAngle(V(0, 1, 0), deviation)
      .multiplyScalar(e.boss ? 14 : 11)
    let o = orb(this.scene, e.elite === 2 ? '!#65ffff' : '!#ffca66', ...e.p.toArray(), 0.26, 0.26, 0.26)
    glow(o, e.elite === 2 ? '#008bff' : '#ff4214', 0, 0, 0, 8)
    this.shots.push({ o, v, life: 4, elite: e.elite, dmg: e.boss ? 21 : 11 })
  }
  enemyStep(e, dt) {
    let d = dist(e.p, this.p),
      dir = this.p.clone().sub(e.p).setY(0).normalize()
    let t = this.t + e.phase
    e.stun -= dt
    if (e.stun <= 0 && this.stealth <= 0) {
      e.cd -= dt
      if (e.cd > 0.48 || e.cd <= 0) {
        e.face.lerp(dir, Math.min(1, dt * 4)).normalize()
        e.m.rotation.y = Math.atan2(e.face.x, e.face.z)
        let desired = [1.6, 10, 17, 8][e.type],
          speed = [4.9, 3.6, 2, 2.9][e.type] * (1 + Math.min(0.7, this.stats.pressure * 0.07))
        if (d > desired) e.p.addScaledVector(dir, speed * dt)
        if ((e.type === 1 || (e.type === 0 && d > 5) || e.boss) && d < 24)
          e.p.addScaledVector(V(-dir.z, 0, dir.x), Math.sin(t * 0.75) * dt * 3.4)
        e.p.x = clamp(e.p.x)
        e.p.z = clamp(e.p.z)
      }
      if (e.cd <= 0 && d < [3.3, 27, 31, 40][e.type]) {
        e.cd = [1.65, 2.75, 3.69, 2.4 - this.stage * 0.116][e.type] + rand() * 0.32
        e.attacks++
        if (e.type === 0) this.warn(e.p, 3.55, 0.51, 14, e.elite)
        else if (e.type === 1) this.projectile(e)
        else if (e.type === 2) this.warn(this.p, 3.94, 1.24, 23, e.elite)
        else {
          let phase = e.hp < e.max * 0.47
          if (e.attacks % 2 === 0 || phase) {
            this.warn(this.p, 4.2, 0.94, 29, e.elite)
            if (this.stage >= 1)
              for (let s of [-1, 1])
                this.warn(this.p.clone().add(V(5 * s, 0, 2)), 3, 1.31, 21, this.stage === 2 ? 2 : 1)
          }
          if (e.attacks % 2 || phase) {
            let count = 1 + Math.ceil(this.stage * 0.6)
            for (let j = -count; j <= count; j++) this.projectile(e, j * 0.174)
          }
          if (this.stage >= 3 && e.attacks % 3 === 0) this.spawn(1, undefined, undefined, true)
          if (this.stage === 5 && phase && e.attacks % 2 === 0) this.warn(e.p, 8, 1.09, 40, 2)
        }
      }
    }
    let y = this.ground(e.p.x, e.p.z)
    e.p.y =
      y +
      [0.68, 3.63, 1.14, 3.31][e.type] +
      Math.sin(t * (e.type === 0 ? 12 : 3)) * (e.type === 1 ? 0.76 : e.boss ? 0.29 : 0.07)
    e.m.rotation.z = Math.sin(t * 6) * 0.053
    const { legs, mantle } = e.m.userData
    if (legs)
      legs.forEach((leg, i) => {
        const a = 11 * t + Math.PI * i
        leg.rotation.y = 0.23 * Math.cos(a)
        leg.rotation.x = 0.23 * Math.max(0, Math.sin(a))
      })
    if (mantle) {
      mantle.rotation.z = this.stage >= 4 ? t * 0.34 : Math.sin(t * 3.4) * 0.086
      mantle.position.y = 0.64 + 0.121 * Math.cos(t * 3)
    }
    e.m.scale.setScalar((e.boss ? 2.16 : 1) * (e.cd < 0.48 && e.cd > 0 ? 1.15 : 1))
    e.shade.position.set(e.p.x, y + 0.063, e.p.z)
  }
  threats(dt) {
    for (let m of this.marks) {
      m.delay -= dt
      m.core.material.opacity = Math.min(1, 1.1 - m.delay)
      if (m.delay <= 0) {
        if (dist(this.p, m.center) < m.r && this.air < 1.58) this.harm(m.dmg, m.elite)
        this.puff(m.center, '!#ff964a')
        dispose(m.ring)
        dispose(m.core)
      }
    }
    this.marks = this.marks.filter((m) => m.delay > 0)
    for (let b of this.shots) {
      b.life -= dt
      b.o.position.addScaledVector(b.v, dt)
      let p = b.o.position
      if (dist(this.p, p) < 0.88 && Math.abs(this.p.y + 1.21 - p.y) < 1.21) {
        this.harm(b.dmg, b.elite)
        b.life = 0
      }
      if (p.y < this.ground(p.x, p.z)) b.life = 0
      if (b.life <= 0) dispose(b.o)
    }
    this.shots = this.shots.filter((b) => b.life > 0)
  }
  move(dt) {
    let k = (x) => +this.keys.has(x),
      z = k('KeyW') - k('KeyS') + this.joy[1],
      x = k('KeyD') - k('KeyA') + this.joy[0]
    let forward = V(Math.sin(this.yaw), 0, -Math.cos(this.yaw)),
      right = V(-forward.z, 0, forward.x)
    let move = forward.clone().multiplyScalar(z).addScaledVector(right, x).clampLength(0, 1)
    let sprint = k('KeyF') || Math.hypot(...this.joy) > 0.86
    let speed =
      this.k.speed * (1 + 0.12 * this.inv[7]) * (sprint ? 1.51 : 1) * (this.slow > 0 ? 0.54 : 1)
    if (this.dash > 0) {
      this.p.addScaledVector(forward, dt * (this.id === 3 ? 24 : 39))
      let origin = this.p.clone().add(V(0, 1.1, 0))
      this.beam(origin, origin.clone().addScaledVector(forward, -2.36), '!#91ebff', 0.149, 0.13)
      if (this.id === 3)
        for (let e of this.live)
          if (dist(this.p, e.p) < 3 && this.t - (e.rammed ?? -2) > 0.6) {
            e.rammed = this.t
            this.hit(e, 125)
          }
    } else this.p.addScaledVector(move, speed * dt)
    this.p.x = clamp(this.p.x)
    this.p.z = clamp(this.p.z)
    // Pillar and tree collision stays in sync with the landmark positions.
    for (let x of [-26, -18, 18, 26])
      for (let z of [-17, 17]) {
        let delta = this.p
          .clone()
          .sub(V(x, 0, z))
          .setY(0)
        if (delta.length() < 1.52)
          this.p.addScaledVector(delta.clone().normalize(), 1.52 - delta.length())
      }
    let y = this.ground(this.p.x, this.p.z)
    if (this.air === 0 && k('Space')) this.jump = 10.5
    this.jump -= dt * 24
    this.air = Math.max(0, this.air + this.jump * dt)
    if (!this.air) this.jump = 0
    this.p.y = y + this.air
    this.shade.position.set(this.p.x, y + 0.044, this.p.z)
    this.model.root.rotation.y = Math.PI - this.yaw

    pose(this.model, this.t, move.length(), this.fire > 0 ? 1 : 0, Math.min(1, this.air), this.swap)
    const focus = this.p
      .clone()
      .add(V(0, 2.91, 0))
      .addScaledVector(right, 0.116)
    let view = forward.clone().multiplyScalar(Math.cos(this.pitch)).setY(-Math.sin(this.pitch))
    let gap = 6.23
    // Pull the camera forward when a masonry support would hide the player.
    for (let x of [-26, -18, 18, 26])
      for (let z of [-17, 17]) {
        let rel = focus.clone().sub(V(x, focus.y, z)),
          along = rel.dot(view)
        if (along > 0 && along < gap + 1 && rel.addScaledVector(view, -along).length() < 1.43)
          gap = Math.max(1.48, along - 1.52)
      }
    this.cam.position.copy(focus).addScaledVector(view, -gap)
    let cp = this.cam.position
    cp.y = Math.max(cp.y, this.ground(cp.x, cp.z) + 0.56)
    this.cam.lookAt(cp.clone().add(view))
    this.cam.updateMatrixWorld()
    this.aim()
  }
  step(dt) {
    if (this.done) return
    this.t += dt
    this.stats = scale(this.t, this.stage, this.loops, this.mode)
    for (let key of [
      'immune',
      'flash',
      'fire',
      'dash',
      'stealth',
      'boost',
      'slow',
      'burn',
      'reserve',
      'droneCD',
      'spawnIn',
    ])
      this[key] -= dt
    if (this.burn > 0) this.hp -= dt * 4
    if (this.hp <= 0) return this.end(false)
    if (this.t - this.lastHit > 4) this.hp = Math.min(this.max, this.hp + dt * this.max * 0.022)
    this.dust.position.y = Math.sin(this.t * 0.59) * 0.66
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
    for (let i = 0; i < 5; i++) {
      this.cd[i] = Math.max(0, this.cd[i] - dt)
      if (this.keys.has(hotkeys[i]) || (i === 2 && this.keys.has('ShiftRight'))) this.skill(i)
    }
    if (this.spawnIn <= 0 && this.enemies.length < (this.mods[0] ? 34 : 20)) {
      this.spawnIn = Math.max(1.17, 3.55 - this.stats.pressure * 0.21) * (this.boss ? 0.73 : 1)
      for (let n = 0; n < (this.mods[0] ? 2 : 1); n++) this.spawn(ri(3))
    }
    this.drones.forEach((d, i) => {
      let a = this.t + (i * tau) / this.drones.length,
        m = d.model
      m.position.copy(this.p).add(V(Math.sin(a) * 2, 2.5 + 0.21 * Math.cos(a * 2), Math.cos(a) * 2))
      m.scale.setScalar(0.52)
      if (this.droneCD <= 0) {
        if (d.healer) {
          this.hp = Math.min(this.max, this.hp + 6)
          this.beam(m.position, this.p, '!#85fb8c')
        } else {
          let e = this.live.sort((a, b) => dist(a.p, this.p) - dist(b.p, this.p))[0]
          if (e && dist(e.p, this.p) < 29) {
            this.beam(m.position, e.p, '!#75eaff')
            this.hit(e, 26, 0.45)
          }
        }
      }
    })
    if (this.droneCD <= 0) this.droneCD = 0.89
    for (let e of this.enemies) {
      if (e.hp > 0) this.enemyStep(e, dt)
      else {
        dispose(e.m)
        dispose(e.shade)
      }
    }
    this.enemies = this.live
    this.threats(dt)
    if (this.done) return
    if (this.boss && this.inside && this.stage !== 5)
      this.charge = Math.min(100, this.charge + (dt * 100) / 27)
    if (this.stage === 5 && this.boss.hp <= 0) return this.end(true)
    for (let f of this.fx) {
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
    this.done = true
    this.tone(won ? 275 : 166, 1, 0.132, 'triangle', won ? 915 : 30)
    this.popup(
      won ? 'Moon secured' : 'Signal lost',
      '<p>' +
        this.kills +
        ' kills · ' +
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
