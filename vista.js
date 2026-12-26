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
  const treeColor = new T.Color(stage === 2 ? '#9ab4d2' : stage === 0 ? '#113a48' : leaf)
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
      range = 62 + rand() * 24,
      x = Math.sin(a) * range,
      z = Math.cos(a) * range
    const y = 6 + rand() * 27 + Math.sin(a * 5) * 7
    cliff(x, z, 11 + rand() * 11, y, y + 21)
    if (stage === 0 || stage === 2 || stage === 4)
      for (let k = 0; k < 2; k++)
        tree(x + rand() * 14 - 7, y - 0.7, z + rand() * 14 - 7, 3 + rand() * 9)
  }
  for (let j = 0; j < 7; j++) {
    let a = (tau * j) / 7 + 0.45,
      x = Math.sin(a) * 62,
      z = Math.cos(a) * 62,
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
    cliff(x, z, r, y, 24)
    for (let j = 0; j < 5; j++) {
      let xx = x + (rand() - 0.5) * r,
        zz = z + (rand() - 0.5) * r
      if (stage === 0 || stage === 2 || stage === 4) tree(xx, y - 0.3, zz, 5 + rand() * 10)
      else rock(g, leaf, xx, y, zz, 1, 4 + rand() * 4, 1, 0.16, 0.14, 0.17)
    }
  }
  for (let j = 0; j < 88; j++) {
    let a = (j * tau) / 88,
      r = 45 + rand() * 5,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = h(x, z)
    rock(g, stone, x, y - 0.3, z, 2 + rand() * 3, 1 + rand() * 3, 3.8, 0.22, a)
    if ((stage === 0 || stage === 2 || stage === 4) && j % 2 === 0) tree(x, y, z, 6 + rand() * 12)
  }
  if (stage === 0 || stage === 2 || stage === 4)
    for (let j = 0; j < 17; j++) {
      let a = j * 2.4,
        r = 27 + rand() * 10,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      if (Math.abs(x) > 11) tree(x, h(x, z), z, 6 + rand() * 11)
    }
  batch()
  bake(g)
}
export function floorMaterial(stage) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.userData.temp = true
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.biome = { value: stage }
    shader.vertexShader =
      'varying vec3 terrain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrain=position;',
      )
    shader.fragmentShader =
      `
 varying vec3 terrain; uniform float biome;
 float hash21(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float wash(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);p=floor(p);
 return mix(mix(hash21(p),hash21(p+vec2(1,0)),f.x),mix(hash21(p+vec2(0,1)),hash21(p+1.),f.x),f.y);}
 ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 vec2 q=terrain.xz;
 float n=wash(q*.23)*.6+wash(q*.54)*.24+wash(q*1.72)*.1+wash(q*3.5)*.06;
 float patches=smoothstep(.47,.51,n)+smoothstep(.66,.68,n);
 diffuseColor.rgb*=.57+.45*patches+.13*wash(q*7.);
 diffuseColor.rgb*=mix(vec3(.65,.72,1.),vec3(1.),smoothstep(-.2,.4,terrain.y+n));
 if(biome<.5){
    float path=abs(q.x-7.*sin(q.y*.12)-3.);
    float trail=1.-smoothstep(1.8,2.04,path+.44*n);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.66,.48)*(.86+.2*n),trail);
    diffuseColor.rgb+=vec3(.12,.21,.001)*smoothstep(.58,.72,n);
 }else if(biome>2.5&&biome<3.5||biome>4.5){
    vec2 cell=abs(fract(q/6.)-.5)*6.;
    float joint=min(cell.x,cell.y);
    diffuseColor.rgb*=.54+.5*smoothstep(.027,.07,joint);
    float border=abs(max(abs(q.x),abs(q.y))-33.);
    diffuseColor.rgb+=vec3(1.,.19,.015)*(1.-smoothstep(.095,.53,border));
    if(biome>4.5)diffuseColor.rgb+=vec3(.02,.45,.72)*(1.-smoothstep(.013,.05,joint));
 }
 `,
      )
  }
  return mat
}
