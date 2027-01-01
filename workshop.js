import { icon } from './icons.js'
import { items } from './rules.js'
import { station } from './world.js'

const colors = {Market:'#68f7b9', Scrapper:'#ffad63', Printer:'#bca1ff', Cauldron:'#ff8fdb', Drone:'#65ebff'}
const titles = {Market:'Field market', Scrapper:'Salvage bench', Printer:'Item printer', Cauldron:'Fusion cauldron', Drone:'Drone bay'}
const item = i => items[i][0]
const count = a => a.reduce((sum, n) => sum + n, 0)

// Quote the payment without mutating the inventory. Use scrap, then the largest
// stacks. A printer never takes its own product. Keep hearts last on equal stacks.
export function quote(inv, cost, exclude = -1) {
  const next = inv.slice()
  for (let n = 0; n < cost; n++) {
    let index = 9
    if (!next[index]) {
      index = -1
      for (let i = 0; i < 9; i++) {
        if (i === exclude || !next[i]) continue
        if (index < 0 || next[i] > next[index] || (index === 4 && next[i] === next[index])) index = i
      }
    }
    if (index < 0) return null
    next[index]--
  }
  return next
}

function option(glyph, title, detail, badge) {
  return '<span class="part">' + icon(glyph) + '<strong>' + title + '</strong><small>' +
    detail + '</small><b>' + badge + '</b></span>'
}

export function workshop(r, o, spend, selection = {}) {
  const kind = o.type
  const cost = r.price(o)
  const inv = r.inv.slice()
  const cash = r.gold
  let closed = false
  const actions = []
  // Only commit the offer that was displayed, once, at the original station.
  function add(label, commit, disabled = false, primary = false) {
    actions.push([label, () => {
      if (disabled || closed || r.done || o.used || !r.objects.includes(o) ||
          r.near() !== o || cash !== r.gold || r.price(o) !== cost ||
          inv.some((n,i) => n !== r.inv[i])) return
      closed = true
      commit()
    }, primary, disabled])
  }
  function show(note, extra = '') {
    if (kind !== 'Drone') add('Leave', r.lock)
    const header = '<div class="bench" style="--station-color:' + colors[kind] + '">' +
      '<div class="wallet"><b>$' + cash + '</b><span>' + inv[9] + ' SCRAP</span></div>' +
      '<p>' + note + '</p>' + extra + '</div>'
    r.popup(titles[kind], header, actions)
  }
  const reopen = choice => workshop(r, o, spend, choice)
  const gain = (i,n) => option(items[i][2], item(i), items[i][1], inv[i] + ' → ' + (inv[i]+n))
  if (kind === 'Market') {
    const stock = o.offers
    for (const i of stock) add(gain(i,1), () => {
      if (stock !== o.offers) return
      spend()
      r.award(i)
      r.lock()
    }, cash < cost)
    const fee = Math.ceil(cost / 3)
    if (!o.refreshed) add('Refresh all three · $' + fee, () => {
      if (o.refreshed) return
      o.refreshed = true
      o.offers = stock.map((i,k) => 3*k + (i + 1 + Math.floor(Math.random()*2)) % 3)
      r.gold -= fee
      reopen()
    }, cash < cost + fee)
    return show('Choose one for <b>$' + cost + '</b> · ' +
      (cash < cost ? 'Need $' + (cost-cash) + ' more' : '$' + (cash-cost) + ' left after purchase') +
      (o.refreshed ? ' · Stock refreshed' : ''))
  }
  if (kind === 'Scrapper') {
    const one = selection.one !== false
    inv.slice(0,9).forEach((owned,i) => {
      if (!owned) return
      const qty = one ? 1 : Math.min(owned,10)
      const lost = i === 4 ? qty * (r.mods[2] ? 15 : 30) : 0
      add(option(items[i][2], item(i), owned + ' → ' + (owned-qty) + ' kept' +
        (lost ? ' · −' + lost + ' max HP' : ''), '+' + qty + ' scrap'), () => {
        r.inv[i] -= qty
        r.inv[9] += qty
        r.hp = Math.min(r.hp,r.max)
        r.say('+' + qty + ' scrap · ' + item(i))
        r.lock()
      })
    })
    if (inv.slice(0,9).some(n=>n>1))
      add(one ? 'Switch to stack · max 10' : 'Switch to single', () => reopen({one:!one}))
    const sale = Math.max(1,Math.floor(r.stats.price / 3))
    add('Sell 1 scrap · +$' + sale, () => {
      r.inv[9]--
      r.gold += sale
      r.say('Sold 1 scrap · +$' + sale)
      r.lock()
    }, !inv[9])
    return show(count(inv) === inv[9] ? 'No equipment to recycle. Sell spare scrap for gold.' :
      'Recycle <b>' + (one ? 'one copy' : 'up to ten copies') + '</b> of the item you select.')
  }
  if (kind === 'Printer' || kind === 'Cauldron') {
    const print = kind === 'Printer'
    const output = o.reward
    const other = o.offers.find(i=>i!==output)
    const split = !print && selection.split
    const qty = print ? selection.qty || 1 : 3
    const next = quote(inv, qty, print ? output : selection.protect)
    const results = split ? [[output,2],[other,2]] : [[output,print ? qty : 4]]
    const payment = next ? next.map((n,i) => n < inv[i] ? (inv[i]-n) + ' × ' + item(i) : '').filter(Boolean).join(' + ') : ''
    const outcome = results.map(([i,n]) => '<div>' + icon(items[i][2]) + '<span><strong>' + n + ' × ' +
      item(i) + '</strong><small>' + items[i][1] + '</small></span></div>').join('')
    const loss = next ? Math.max(0,inv[4]-next[4]-(results.find(([i])=>i===4)?.[1]||0)) : 0
    add(print ? 'Print ×' + qty : 'Fuse items', () => {
      r.inv = next
      for (const [i,n] of results) r.award(i,n)
      r.hp = Math.min(r.hp,r.max)
      if (!print) spend()
      r.lock()
    }, !next, true)
    if (print) {
      const limit = Math.min(3,count(inv)-inv[output])
      for(let n=1;n<=limit;n++) if (n!==qty) add('Set quantity · ' + n, () => reopen({qty:n}))
    } else {
      add(split ? 'Use original recipe' : 'Split 2 + 2 · ' + item(other), () => reopen({...selection,split:!split}))
      const choices = inv.slice(0,9).flatMap((n,i) => n && count(inv)-n>=3 ? [i] : [])
      if (choices.length && inv[9]<3) {
        const nextProtected = choices[choices.indexOf(selection.protect)+1]
        add(nextProtected == null ? 'Clear protection' : 'Protect ' + item(nextProtected), () => reopen({...selection,protect:nextProtected}))
      }
    }
    const note = print ? 'Scrap first. Keep all copies of the item you print.' :
      'One use · Scrap first, then duplicates' + (selection.protect != null ? ' · Keeping ' + item(selection.protect) : '')
    return show(note, '<div class="recipe"><section><small>PAYMENT</small><strong>' +
      (payment || (print ? 'Need another item' : 'Need 3 items')) +
      '</strong>' + (loss ? '<em>−' + loss*(r.mods[2]?15:30) + ' max HP</em>' : '') +
      '</section><b>→</b><section>' + outcome + '</section></div>')
  }
  const hire = role => () => {
    const model = station('Drone', role)
    spend()
    r.scene.add(model)
    r.drones.push({model, healer:role==='Medic', warden:role==='Warden', readyAt:0})
    r.say(role + ' drone online')
    r.lock()
  }
  add(option('cross','Gunner','Focuses on your target within 29 m.','26 DMG / 0.89s'), hire('Gunner'), cash < cost)
  add(option('plus','Medic','Heals and cuts burns and slows by 0.6s.','6 HP / 0.89s'), hire('Medic'), cash < cost)
  add('Leave',r.lock)
  add(option('easy','Warden','5s barrier against one hit within 18 m.','22s CD'), hire('Warden'), cash < cost)
  show('Recruit for <b>$' + cost + '</b> · ' + (cash < cost ? 'Need $' + (cost-cash) + ' more' : r.fleet()))
}
