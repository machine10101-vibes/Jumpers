import { LIMIT, rimDistance } from './terrain.js'
import * as T from 'three'
import { V, group, rock, rod, bake, mesh, tau } from './models.js'

// Assemble irregular ledges and windswept crowns directly in vertex buffers.
// A shared light direction keeps the broken edges readable against the haze.
export function horizon(scene, stage, h, soil, leaf, stone, trunk) {
  const v = [],
    colors = []
  const g = group(scene),
    rand = Math.random
  function face(a, b, c, tint) {
    v.push(...a, ...b, ...c)
    for (let j = 0; j < 3; j++) colors.push(...tint)
  }
  function batch() {
    let geo = new T.BufferGeometry()
    geo.userData.baked = true
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    let m = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
    m.userData.temp = true
    mesh(scene, geo, m)
  }
  function cliff(x, z, r, y, depth, floating = false) {
    const count = 10,
      base = new T.Color(stone),
      top = new T.Color(soil)
    const dirs = Array.from({ length: count }, (_, j) => {
      let a = (tau * j) / count,
        s = r * (0.86 + rand() * 0.27)
      return [Math.sin(a) * s, (rand() - 0.5) * 0.099 * r, Math.cos(a) * s]
    })
    let prev
    for (let [t, k, lum] of [
      [-1, floating ? 0.08 : 1.23, 0.41],
      [-0.53, 0.83, 0.52],
      [-0.23, 0.95, 0.46],
      [-0.09, 1.03, 0.69],
      [-0.022, 1, 0.89],
      [0, 0.94, 1],
      [0.015, 0.41, 1.1],
    ]) {
      let ring = dirs.map(([dx, dy, dz]) => [
        x + dx * k + t * r * 0.25,
        y + dy + depth * t,
        z + dz * k,
      ])
      if (prev)
        for (let j = 0; j < count; j++) {
          let q = (j + 1) % count
          let tint = (t >= 0 ? top : base)
            .clone()
            .multiplyScalar(lum * (0.73 + rand() * 0.42 + 0.29 * Math.sin((tau * j) / count)))
            .toArray()
          face(prev[j], prev[q], ring[j], tint)
          face(prev[q], ring[q], ring[j], tint)
          if (t > 0) face([x, y + 0.027 * depth, z], ring[j], ring[q], top.toArray())
        }
      prev = ring
    }
  }
  const treeColor = new T.Color('#9ab4d2')
  function tree(x, y, z, m) {
    const lean = (rand() - 0.5) * m * 0.26
    let a = V(x, y - 0.36, z),
      b = V(x + lean, y + m, z)
    rod(g, trunk, a, b, m * 0.024, 0.088, 6)
    for (let j = 0; j < 16; j++) {
      const angle = j * 2.4 + z,
        f = 0.26 + j * 0.045,
        k = m * (0.23 - 0.0097 * j) * (0.67 + rand() * 0.6)
      const d = Math.sin(angle),
        e = Math.cos(angle)
      let root = a.clone().lerp(b, f),
        tip = root.clone().add(V(d * k, m * 0.044, e * k))
      if (j % 2 === 0) {
        const col = new T.Color(trunk).toArray()
        face(
          root.toArray(),
          tip.toArray(),
          root
            .clone()
            .add(V(0, m * 0.026, 0))
            .toArray(),
          col,
        )
      }
      let col = treeColor
        .clone()
        .multiplyScalar(0.47 + f * 0.53 + rand() * 0.16)
        .toArray()
      for (let n = 0; n < 7; n++) {
        let t = 0.06 + rand() * 0.9,
          l = k * (0.25 + 0.68 * (1 - t)),
          s = n % 2 ? 1 : -1
        let q = root.clone().lerp(tip, t)
        const v1 = q.clone().add(V(-d * k * 0.26, m * 0.043, -e * k * 0.26))
        const end = q
          .clone()
          .add(
            V(
              d * l * 0.61 - e * s * l * 0.57,
              -0.022 * m - rand() * 0.054 * m,
              e * l * 0.61 + d * s * l * 0.57,
            ),
          )
        face(
          v1.toArray(),
          end.toArray(),
          q
            .clone()
            .add(V(d * k * 0.34, 0, e * k * 0.34))
            .toArray(),
          col,
        )
      }
    }
  }
  for (let j = 0; j < 32; j++) {
    const a = ((j + 0.23) * tau) / 32,
      range = rimDistance(a, 28 + rand() * 18),
      x = Math.sin(a) * range,
      z = Math.cos(a) * range
    const y = 4 + rand() * (stage === 2 ? 21 : 11) + Math.sin(a * 5) * 5
    cliff(x, z, 11 + rand() * 11, y, y + 21)
    if (stage === 2)
      for (let k = 0; k < 2; k++)
        tree(x + rand() * 14 - 7, y - 0.7, z + rand() * 14 - 7, 3 + rand() * 9)
  }
  for (let j = 0; j < 7; j++) {
    let a = (tau * j) / 7 + 0.45,
      x = Math.sin(a) * rimDistance(a, 11),
      z = Math.cos(a) * rimDistance(a, 11),
      y = 27 + rand() * 18
    cliff(x, z, 3 + rand() * 5, y, 9 + rand() * 10, true)
  }
  // Leave broad openings between the closer terraces.
  for (let [x, z, r, y] of [
    [-36, -47, 12, 8],
    [23, -51, 12, 14],
    [51, 4, 10, 7],
    [-49, 8, 10, 11],
    [9, 53, 10, 14],
    [-30, 46, 8, 8],
  ]) {
    const scale = (LIMIT + r + 8) / Math.max(Math.abs(x), Math.abs(z))
    x *= scale
    z *= scale
    y += 13
    cliff(x, z, r, y, 38)
    for (let j = 0; j < 5; j++) {
      let xx = x + (rand() - 0.5) * r,
        zz = z + (rand() - 0.5) * r
      if (stage === 2) tree(xx, y - 0.3, zz, 5 + rand() * 10)
      else rock(g, leaf, xx, y, zz, 1, 4 + rand() * 4, 1, 0.16, 0.14, 0.17)
    }
  }
  for (let j = 0; j < 88; j++) {
    let a = (j * tau) / 88,
      r = rimDistance(a, 6 + rand() * 6),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = h(x, z)
    rock(g, stone, x, y - 0.3, z, 2 + rand() * 3, 1 + rand() * 3, 3.8, 0.22, a)
    if (stage === 2 && j % 2 === 0) tree(x, y, z, 6 + rand() * 12)
  }
  if (stage === 2)
    for (let j = 0; j < 17; j++) {
      let a = j * 2.4,
        r = rimDistance(a, 2 + rand() * 4),
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      if (Math.abs(x) > 11) tree(x, h(x, z), z, 6 + rand() * 11)
    }
  batch()
  bake(g)
}
const noise = `
float hash21(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float wash(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);p=floor(p);
return mix(mix(hash21(p),hash21(p+vec2(1,0)),f.x),mix(hash21(p+vec2(0,1)),hash21(p+1.),f.x),f.y);}
`
export function skyMaterial(stage, sky, haze, tick) {
  return new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      tick,
      sky: { value: new T.Color(sky) },
      haze: { value: new T.Color(haze) },
      region: { value: stage },
    },
    vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      noise +
      `
 varying vec3 v;uniform vec3 sky,haze;uniform float region,tick;
 void main(){
 vec3 d=normalize(v-cameraPosition);float h=clamp(d.y,0.,1.);
 vec3 col=mix(haze,sky,smoothstep(-.09,.65,h));
 vec3 sun=normalize(vec3(-.44,.45,-1.));
 float r=length(d-sun);
 vec2 q=d.xz/(.31+h)*2.5;
 q.x+=tick*.012;float n=wash(q)*.52+wash(q*2.2)*.26+wash(q*4.6)*.14+wash(q*10.)*.08;
 if(region<1.5){
   float wisps=wash(q*vec2(12.,38.)+n*3.);
   float cloud=smoothstep(.52,.74,n+.038*(wisps-.5));
   col+=vec3(1.,.87,.69)*.17*exp(-38.*abs(n-.571))*(.47+wisps);
   col=mix(col,vec3(1.,.99,.93),cloud*.84);
   col+=vec3(1.,.73,.42)*(.55*exp(-r*4.)+.75*exp(-r*13.)+1.-smoothstep(.09,.093,r));
 }else{
   vec2 uv=d.xy/(1.39+abs(d.z));
   float nebula=exp(-7.*abs(uv.y-.24*uv.x-.15+.4*(n-.5)));
   col+=vec3(.42,.12,.28)*nebula*smoothstep(.35,.73,n);
   col+=vec3(.026,.23,.52)*pow(n,3.);
   vec2 stars=uv*127.;
   float phase=hash21(floor(stars));
   vec2 ray=abs(fract(stars)-.5);
   float halo=exp(-10.*length(ray));
   float flare=exp(-51.*min(ray.x,ray.y)-8.*max(ray.x,ray.y));
   col+=vec3(.67,.86,1.)*step(.986,phase)*(halo+flare)*(.84+.16*sin(tick*1.72+phase*951.));
   float star=hash21(floor(uv*350.));
   col+=smoothstep(.996,1.,star)*(1.-smoothstep(.0,.42,length(fract(uv*350.)-.5)));
   if(region==2.){
     float lane=d.y-.39-.08*sin(6.*d.x+.24*tick+1.8*d.z)-.027*sin(17.*d.x+tick*.14);
     float sheet=smoothstep(-.054,.002,lane)*exp(-max(0.,lane)*13.);
     col+=mix(vec3(.05,1.,.67),vec3(.27,.21,.89),smoothstep(.0,.13,lane))*sheet*(.55+.45*wash(d.xz*81.));
    }
    if(region<2.5||region==4.){
    col+=vec3(.43,.29,.2)*exp(-r*4.);
    if(r<.224)col=mix(col,vec3(1.,.91,.76),.42+.45*h+.095*sin(d.y*116.));
    float t=abs(length(vec2(d.x+.35,(d.y-.36-.27*(d.x+.35))*6.))-.397);
    if(d.z<0.&&t<.022&&(r>.22||d.y<.36+.27*(d.x+.35)))col+=.38;
   }
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  })
}
export function floorMaterial(stage, tick) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.userData.temp = true
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.biome = { value: stage }
    shader.uniforms.season = tick
    shader.vertexShader =
      'attribute float trail; varying float road; varying vec3 terrain; varying float upness;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrain=position;upness=abs(normal.y);road=trail;',
      )
    shader.fragmentShader =
      noise +
      'varying float road; varying vec3 terrain;varying float upness;uniform float biome,season;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 vec2 q=terrain.xz;
 float n=wash(q*.23)*.6+wash(q*.54)*.24+wash(q*1.72)*.1+wash(q*3.5)*.06;
 vec3 glow=vec3(0.);
 if(biome<.5){
   vec2 a=q+vec2(7.,0.),b=q-vec2(22.,-4.);
   float path=min(abs(length(a)-26.)-2.,abs(length(b)-20.)-1.33);
   float edge=abs(path-.22);
   float grain=wash(q*17.);
   diffuseColor.rgb*=.49+.62*smoothstep(.15,.8,n)+.14*grain;
   diffuseColor.rgb+=vec3(.076,.132,.002)*smoothstep(.55,.63,n+.13*grain);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.84,.75)*(.88+.15*n),1.-smoothstep(-.01,.055,path));
   diffuseColor.rgb+=vec3(.69,.75,.56)*(1.-smoothstep(.018,.081,edge));
   float seam=min(abs(fract(atan(a.y,a.x)*8.)-.5)*3.2,abs(fract(atan(b.y,b.x)*7.)-.5)*4.);
   diffuseColor.rgb*=1.-.2*(1.-smoothstep(.0,.012,seam))*(1.-smoothstep(-.05,.0,path));
 }else if(biome<1.5){
   float wave=q.y*11.+.93*sin(q.x*1.9)+n*9.;
   float ripple=sin(wave)*smoothstep(.17,.57,n)*(1.-smoothstep(.7,2.6,fwidth(wave)));
   float rim=smoothstep(.27,.98,terrain.y*.083+n);
   diffuseColor.rgb=mix(vec3(.73,.086,.008),vec3(1.,.365,.043),rim)*(.88+.18*n+.049*ripple+.095*wash(q*9.));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.66,.25),smoothstep(17.,24.,abs(q.x+7.*sin(q.y*.14))+2.*n));
   glow=vec3(.055,.009,.0)+vec3(1.,.74,.27)*smoothstep(.96,1.,wash(q*14.));
 }else if(biome==3.||biome==5.){
   vec2 cell=abs(fract(q/6.)-.5)*6.;
   float joint=min(cell.x,cell.y);
   float k=hash21(floor(q/6.));
   diffuseColor.rgb*=(.42+.63*smoothstep(.021,.068,joint))*(.74+.29*k+.24*n);
   vec2 p=abs(q);
   float oct=max(max(p.x,p.y),.7071*(p.x+p.y));
   float track=biome==3.?min(abs(oct-41.),min(abs(oct-70.),abs(oct-111.))):abs(length(p)-49.);
   float line=min(track,abs(track-1.3));
   float ticks=step(.76,fract((p.x+p.y*.59)*.31))*step(track,1.25);
   float intensity=1.-smoothstep(.06,.17,line)+.48*exp(-2.*line)+.62*ticks;
   if(biome==3.){
    float bolts=abs(max(abs(p.x-21.),abs(p.y-17.))-6.);
    intensity+=1.-smoothstep(.031,.101,bolts)+.24*exp(-2.*bolts);
    glow=vec3(1.,.22,.004)*intensity+vec3(1.,.65,.08)*smoothstep(.85,1.51,intensity)+vec3(.071,.003,.001)*smoothstep(19.,40.,oct);
   }else{
    glow=vec3(.016,.67,1.)*(intensity+(1.-smoothstep(.01,.048,joint))*.32*step(.47,k));
   }
   vec3 eye=normalize(cameraPosition-terrain);
   glow+=pow(1.-max(eye.y,0.),4.)*vec3(.17,.21,.34)*(.41+.51*k);
 }else{
   float patches=smoothstep(.41,.48,n)+smoothstep(.66,.74,n);
   diffuseColor.rgb*=.56+.4*patches+.13*wash(q*7.);
   diffuseColor.rgb*=mix(vec3(.65,.72,1.),vec3(1.),smoothstep(-.2,.4,terrain.y+n));
   if(biome==2.)glow+=vec3(.65,.84,.96)*smoothstep(.96,1.,wash(q*6.));
 }
 // Rock strata on steeper inclines, brighter caps and cooler low ground.
 float grade=1.-upness;
 float bank=smoothstep(.067,.206,grade+.067*(n-.5));
 float shelf=smoothstep(.18,.28,fract((terrain.y+.67*n)*.53));
 vec3 cliff=biome<.5?vec3(.099,.175,.152):biome<1.5?vec3(.39,.086,.051)
    :biome<2.5?vec3(.098,.15,.32):biome<3.5?vec3(.082,.018,.069)
    :biome<4.5?vec3(.182,.052,.197):vec3(.026,.06,.153);
 diffuseColor.rgb*=mix(vec3(.57,.72,.88),vec3(1.1,1.04,.97),smoothstep(-5.,9.,terrain.y));
 diffuseColor.rgb=mix(diffuseColor.rgb,cliff*(.48+.81*n+.29*shelf),bank*.85);
 if(biome==2.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.697,.87)*(.68+.53*n),smoothstep(7.,13.,terrain.y+2.*n)*(1.-bank));
 // Biome-specific surfaces follow the playable elevations.
 if(biome==0.){
   float water=1.-smoothstep(-4.95,-4.1,terrain.y+.44*n);
   float foam=1.-smoothstep(.06,.43,abs(terrain.y+4.41+.42*n));
   float glint=wash(vec2(q.x*1.6,q.y*.61-season*.91)+n*2.);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.005,.23,.27),vec3(.029,.65,.6),glint),water);
   glow+=water*vec3(.04,.15,.18)+vec3(.48,.85,.77)*(foam*.72+water*smoothstep(.73,.97,glint));
 }else if(biome==1.){
   float band=sin(terrain.y*2.+n*.92)+.55*sin(terrain.y*5.3);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.116,.045)*(.93+.18*band+.35*n),bank);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.72,.46)*(.74+.44*n),1.-smoothstep(-10.,-7.,terrain.y+n));
 }else if(biome==2.){
   float ice=(1.-smoothstep(-4.3,-2.5,terrain.y+n))*(1.-bank);
   float crack=abs(wash(q*.22+.18*n)-.5);
   vec3 frozen=mix(vec3(.015,.106,.205),vec3(.16,.57,.79),n);
   diffuseColor.rgb=mix(diffuseColor.rgb,frozen,ice);
   glow+=vec3(.22,.68,.89)*ice*(.24+.72*(1.-smoothstep(.002,.014,crack))+.16*wash(q*.09));
 }else if(biome==3.){
   float conduit=min(abs(q.x),abs(q.y));
   float hot=(1.-smoothstep(1.8,2.2,conduit))*(1.-smoothstep(0.,3.,terrain.y));
   glow+=vec3(1.,.21,.012)*hot*(.48+.57*wash(q*.24+season*.44)+.34*sin(q.x+q.y+season*3.));
 }else if(biome==4.){
   float a=6.*atan(q.y,q.x+.0001)+length(q)*.054;
   float vein=abs(cos(a)+.75+.18*(n-.5));
   float lights=smoothstep(.77,.97,wash(q*3.1))*(1.-smoothstep(.55,1.9,fwidth(q.x+q.y)));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.098,.39)*(.56+n),smoothstep(-1.,10.,terrain.y)*(1.-bank));
   glow+=vec3(.86,.22,.38)*(1.-smoothstep(.01,.066,vein))*(.62+.32*sin(.27*length(q)-season*1.7));
   glow+=vec3(.82,.29,.58)*lights;
 }else{
   float ash=wash(q*.067)*.44+.56*n;
   float rim=smoothstep(-1.,11.,terrain.y+4.*ash);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.34,.52)*(.46+ash),.76*rim);
   glow+=vec3(.032,.096,.21)*(1.-smoothstep(-11.,-3.,terrain.y+n));
 }
 // Fade out detail when a screen pixel covers more than one surface feature.
 float coverage=max(fwidth(q.x),fwidth(q.y));
 float closeup=1.-smoothstep(.035,.31,coverage);
 if(closeup>0.){
   float grit=wash(q*10.31);
   float fine=wash(q*4.81+n);
   float rugged=(grit-.5)*.145+(fine-.5)*.193;
   diffuseColor.rgb*=1.+rugged*closeup;
   if(biome<.5){
     float current=sin(q.x*6.+n*8.+season*.93)+sin(q.y*9.+fine+season*1.24);
     glow+=vec3(.28,.61,.55)*closeup*(1.-smoothstep(-5.1,-4.,terrain.y))*smoothstep(1.42,1.94,current);
   }else if(biome<1.5){
     float ridges=sin(23.*q.y+5.*sin(1.3*q.x+n)+n*15.);
     diffuseColor.rgb*=1.+.091*ridges*closeup*(1.-smoothstep(.036,.109,coverage));
   }else if(biome<2.5){
     float fissure=abs(wash(q*.93+.3*n)-.5);
     glow+=vec3(.24,.57,.72)*closeup*(1.-smoothstep(.0,.024,fissure))*smoothstep(.41,.65,fine);
   }else if(biome==4.){
     float filament=abs(fract(q.y*.86+2.1*n+sin(q.x*.59))-.5);
     glow+=vec3(.43,.147,.255)*closeup*(1.-smoothstep(.004,.056,filament))*smoothstep(.51,.76,fine);
   }else{
     vec2 cell=abs(fract(q/6.)-.5)*6.;
     float inset=abs(max(cell.x,cell.y)-2.75);
     float stud=length(cell-2.54);
     diffuseColor.rgb*=1.-.36*closeup*((1.-smoothstep(.012,.053,inset))+(1.-smoothstep(.059,.115,stud)));
     glow+=closeup*(biome==3.?vec3(1.,.41,.067):vec3(.24,.65,1.))*(1.-smoothstep(.021,.066,stud));
     if(biome==5.){
       float pit=length(fract(q*1.3)-.5)-.263;
       diffuseColor.rgb*=1.+closeup*step(.73,hash21(floor(q*1.3)))*(.24*exp(-27.*abs(pit))-.26*(1.-smoothstep(-.14,.01,pit)));
     }
   }
 }
 if(road<4.2){
   float grit=wash(q*2.3);
   float edge=road+(grit-.5)*(biome==3.?0.:.58);
   float wear=1.-smoothstep(2.35,3.55,edge);
   vec3 track=biome==0.?vec3(.55,.32,.12):biome==1.?vec3(.56,.153,.039):
     biome==2.?vec3(.07,.38,.62):biome==3.?vec3(.045,.062,.10):
     biome==4.?vec3(.22,.075,.32):vec3(.14,.19,.30);
   float rut=1.-smoothstep(.07,.25,abs(road-1.04));
   float tile=biome==3.?smoothstep(.01,.045,min(abs(fract(q.x*.48)-.5),abs(fract(q.y*.48)-.5))):1.;
   diffuseColor.rgb=mix(diffuseColor.rgb,track*(.65+.59*grit-.19*rut)*(.51+.49*tile),.79*wear);
   float trim=(1.-smoothstep(.027,.14,abs(road-2.6)))*(.6+.4*sin(q.x*.4+q.y*.4-season*2.));
   glow+=vec3(.16,.94,1.)*trim;
 }
 float border=${LIMIT.toFixed(5)}-max(abs(q.x),abs(q.y));
 float perimeter=(1.-smoothstep(.025,.13,abs(border)))*.85+
   (1.-smoothstep(.065,.15,abs(border-.54)))*step(.44,fract((q.x+q.y)*.44));
 glow+=vec3(.21,.86,1.)*perimeter;
 diffuseColor.rgb*=.48+.52*smoothstep(-2.,.2,border);
 `,
        )
        .replace('#include <opaque_fragment>', 'outgoingLight+=glow;\n#include <opaque_fragment>')
  }
  return mat
}
