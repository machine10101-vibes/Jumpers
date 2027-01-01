// All opaque components are merged by station() after construction.
import {V, box, plate, cyl, orb, rod, rock, hoop, tau, sides} from './models.js'
const steel = '#475775', trim = '#a6bed1', black = '#121927', gold = '#ffb53c'
const quarter = Math.PI / 2

function pedestal(g, lamp) {
  cyl(g,steel,0,.27,0,.84,.13,.94,12)
  cyl(g,black,0,.36,0,.77,.08,.95,12)
  for(let j=0;j<12;j++){
    const a=tau*j/12
    box(g,j%3 ? trim : lamp,.77*Math.sin(a),.34,.77*Math.cos(a),.2,.04,.035,0,a)
  }
}

export function machine(g,type,c) {
  const lamp='!'+c
  pedestal(g,lamp)
  if (type==='Market') {
    // A double-sided supply counter, stocked with three sealed cartridges.
    plate(g,black,0,.65,0,1.42,.63,.85)
    plate(g,c,0,.89,0,1.65,.15,1.03)
    for(const i of [-1,0,1]){
      const hue=['#ffc052','#60e7bf','#8faaff'][i+1]
      const x=i*.43
      cyl(g,steel,x,1,0,.19,.12,1,8)
      cyl(g,hue,x,1.24,0,.136,.4,1,10)
      cyl(g,black,x,1.48,0,.15,.1,.85,10)
      cyl(g,'!'+hue,x,1.55,0,.1,.044,1,8)
      for(const s of sides) {
        box(g,black,x,1.24,.126*s,.16,.21,.02)
        box(g,'!'+hue,x,1.24,.143*s,.081,.079,.02,0,0,.785)
        plate(g,steel,x,.63,.44*s,.34,.27,.055)
        box(g,black,x,.64,.477*s,.24,.12,.02)
        box(g,lamp,x,.65,.493*s,.115,.027,.022)
      }
    }
    for(const s of sides){
      cyl(g,steel,s*.72,1.39,0,.07,1.1,1,8)
      cyl(g,lamp,s*.72,1.42,0,.076,.62,1,8)
      box(g,black,0,1.78,.39*s,1.62,.09,.12)
      box(g,lamp,0,1.75,.453*s,1.43,.034,.02)
      for(let i=-4;i<=4;i++){
        const col=i%2?c:'#dee2ce'
        box(g,col,i*.2,1.96,.29*s,.197,.088,.72,.36*s)
        plate(g,col,i*.2,1.8,.61*s,.196,.17,.07)
      }
    }
    plate(g,steel,0,2.095,0,1.87,.108,.18)
    for(const s of sides) box(g,lamp,.84*s,2.105,0,.085,.135,.21)
  } else if(type==='Scrapper') {
    // Armored hopper with interleaving teeth, striped lip and drive hubs.
    plate(g,black,0,.76,0,1.38,.89,.99)
    for(const s of sides){
      plate(g,c,0,.88,.51*s,1.33,.67,.11)
      box(g,black,0,.85,.572*s,1.12,.33,.03)
      for(let i=-3;i<=3;i++)box(g,gold,.145*i,.85,.6*s,.081,.26,.04,0,0,-.4)
      box(g,steel,0,.49,.55*s,1.47,.11,.21)
      plate(g,steel,0,1.22,.55*s,1.54,.18,.23)
      for(const k of sides){
        box(g,black,s*.72,.96,k*.43,.15,1.16,.18)
        cyl(g,trim,s*.72,1.51,k*.43,.102,.12,1,8)
      }
      for(let i=0;i<3;i++)
        cyl(g,[steel,c,black][i],(.75+.058*i)*s,.88,0,.34-.07*i,.12,1,10,0,0,quarter)
      cyl(g,lamp,.94*s,.88,0,.094,.048,1,8,0,0,quarter)
      cyl(g,black,0,1.37,.246*s,.17,1.37,1,12,0,0,quarter)
      for(let j=-3;j<=3;j++){
        const x=.18*j+.04*s
        cyl(g,trim,x,1.37,.246*s,.227,.082,1,8,0,0,quarter)
        for(let i=0;i<4;i++) {
          const a=quarter*i+j*.43
          box(g,steel,x,1.37+.233*Math.cos(a),.246*s+.233*Math.sin(a),.084,.094,.115,a)
        }
      }
      plate(g,c,.785*s,1.56,0,.125,.7,1.14,0,0,-s*.24)
      box(g,lamp,.87*s,1.9,0,.132,.052,1.13)
      for(let j=-2;j<=2;j++) box(g,black,.868*s,1.59,j*.17,.05,.29,.074,.27,0,-s*.24)
    }
  } else if(type==='Printer') {
    // Open gantry and extruder suspended over a luminous calibration bed.
    plate(g,steel,0,.53,0,1.51,.38,1.1)
    plate(g,black,0,.74,0,1.34,.1,.93)
    for(let i=-3;i<=3;i++){
      box(g,lamp,.16*i,.797,0,.01,.01,.82)
      box(g,lamp,0,.797,.12*i,1.06,.01,.01)
    }
    for(const s of sides){
      box(g,black,s*.678,1.37,0,.22,1.52,.51)
      plate(g,c,s*.744,1.37,0,.16,1.49,.53)
      for(const k of sides) {
        cyl(g,trim,s*.637,1.38,k*.29,.05,1.42,1,8)
        box(g,lamp,s*.726,1.38,k*.284,.047,1.05,.045)
        box(g,black,s*.47,.53,k*.56,.34,.17,.03)
        for(let j=-1;j<=1;j++)box(g,lamp,s*.47+j*.073,.53,k*.58,.043,.079,.02)
      }
      rod(g,trim,V(-.63,1.95,s*.13),V(.63,1.95,s*.13),.041)
    }
    plate(g,c,0,2.12,0,1.72,.22,.69)
    plate(g,steel,0,1.91,0,.52,.38,.57)
    cyl(g,gold,0,1.66,0,.088,.21,1.8,8)
    cyl(g,'!#eddbff',0,1.49,0,.022,.2)
    for(let j=0;j<6;j++)box(g,j===5?'!#d7bdff':c,0,.849+.078*j,0,.44,.056,.44,0,.57)
    hoop(g,lamp,0,1.38,0,.386,.043,quarter)
  } else {
    // Three induction coils cage a molten crucible.
    cyl(g,black,0,.64,0,.44,.62,1.45,12)
    cyl(g,steel,0,1,0,.64,.46,1.17,12)
    cyl(g,'!#ff62ba',0,1.244,0,.669,.032,1,24)
    for(let j=0;j<4;j++)hoop(g,j%2?lamp:gold,0,.64+j*.185,0,.58+.058*j,.045,quarter)
    hoop(g,black,0,1.26,0,.75,.096,quarter)
    for(let j=0;j<3;j++){
      const a=j*tau/3+.32
      const at=(r,y)=>V(r*Math.sin(a),y,r*Math.cos(a))
      rod(g,black,at(.61,.32),at(.93,1.35),.16,.91)
      rod(g,c,at(.93,1.32),at(.73,1.96),.136,.3)
      rod(g,lamp,at(.77,.49),at(1.064,1.35),.033)
      rock(g,'!#ffafed',...at(.73,1.96).toArray(),.083,.158,.083)
    }
    rock(g,'#ff84da',0,1.87,0,.268,.44,.268,0,.6,.14)
    hoop(g,'!#ffb0f3',0,1.86,0,.4,.04,1.05,0,.44)
    for(let j=0;j<15;j++){
      const a=j*2.4
      rock(g,'!#fff4b5',.41*Math.sin(a),1.32+(j%7)*.09,.41*Math.cos(a),.026,.045,.026)
    }
  }
}

export function dock(g,role,c) {
  if(!role){
    pedestal(g,'!#67eeff')
    for(const s of sides){
      box(g,steel,s*.62,.52,0,.22,.4,.48)
      for(const k of sides) {
        rod(g,steel,V(s*.64,.5,k*.2),V(s*.9,1.25,k*.38),.09,.8)
        rod(g,c,V(s*.9,1.25,k*.38),V(s*.73,1.55,k*.3),.089,.58)
        box(g,'!#84faff',s*.74,1.53,k*.31,.14,.068,.14)
      }
    }
    cyl(g,black,0,.57,0,.43,.28,.84,10)
    hoop(g,'!#89faff',0,.72,0,.31,.04,quarter)
  }
  if (!role) return
  for(const s of sides){
    const x=s*.542
    hoop(g,'!'+c,x,.884,0,.298,.052,quarter)
    for(let j=0;j<10;j++){
      const a=tau*j/10
      box(g,j%5?steel:trim,x+.29*Math.sin(a),.978,.29*Math.cos(a),.12,.105,.082,0,a)
    }
    rod(g,steel,V(s*.21,.76,-.19),V(s*.46,1.12,-.49),.049)
    orb(g,'!'+c,s*.46,1.12,-.49,.048,.048,.048)
    plate(g,trim,s*.23,.96,.08,.166,.18,.38,0,0,-s*.42)
    if(role==='Warden')plate(g,c,s*.31,.7,.31,.18,.36,.07,0,s*.36,-s*.28)
  }
  hoop(g,trim,0,.78,.349,.149,.14)
  orb(g,black,0,.78,.37,.14,.14,.082)
  orb(g,'!'+c,0,.78,.424,.09,.09,.049)
  orb(g,'!#ffffff',-.028,.816,.463,.025,.025,.012)
}
