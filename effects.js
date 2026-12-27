import * as T from 'three'
import { V, tau, mesh, group, bake, rod, orb, put } from './models.js'
import { glow } from './world.js'

// A moving rim on a shared shell keeps air hits visible above uneven ground.
const shell = new T.SphereGeometry(1, 32, 18)
export function shockwave(r, center, color, radius) {
  const material = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) }, age: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 local;
      varying float facing;
      void main() {
        local = position;
        vec4 p = modelViewMatrix * vec4(position,1.);
        facing = dot(normalize(normalMatrix * normal),normalize(-p.xyz));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 local;
      varying float facing;
      uniform float age;
      uniform vec3 tint;
      void main() {
        float rim = pow(1.-clamp(facing,0.,1.),4.);
        float belt = abs(local.y + .28*local.x - .16*sin(4.*age));
        float band = 1.-smoothstep(.006,.047,belt);
        float ripple = 1.-smoothstep(.0,.018,abs(belt-.12-.25*age));
        float light = (.9*rim + band + .42*ripple)*(1.-age)*(1.-age);
        gl_FragColor=vec4(mix(tint,vec3(1.),.65*band),light);
        #include <colorspace_fragment>
      }`,
  })
  material.userData.temp = true
  const o = new T.Mesh(shell, material)
  o.position.copy(center)
  r.scene.add(o)
  r.fx.push({
    o, life: 0.36,
    update(f) {
      o.scale.setScalar(radius * (0.32 + 0.68 * (1 - (1 - f) ** 3)))
      material.uniforms.age.value = f
    },
  })
}

// A tapered strip with a white cutting edge and a translucent, fading wake.
export function arc(r, center, color, range, yaw, tilt = 0, span = 3.44, life = 0.267) {
  const geo = new T.PlaneGeometry(1, 1, 44, 1),
    pos = geo.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const u = (j % 45) / 44,
      theta = (u - 0.5) * span,
      outer = j < 45
    const radius = range * (outer ? 1 : 1 - 0.36 * Math.sin(Math.PI * u))
    pos.setXYZ(j, Math.sin(theta) * radius, 0, -Math.cos(theta) * radius)
  }
  geo.userData.baked = true
  const mat = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color.slice(1)) }, age: { value: 0 } },
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform vec3 tint;uniform float age;
   void main(){
     float edge=smoothstep(.86,.96,v.y);
     float blade=1.-smoothstep(.014,.076,abs(v.y-.61-.073*sin(17.*v.x-age*6.)));
     float wake=pow(.5+.5*sin(36.*v.y+7.*v.x),4.);
     float alpha=pow(v.y,2.31)+.38*blade+.21*wake*v.y;
     gl_FragColor=vec4(mix(tint,vec3(1.),edge),alpha*(1.-age));
     #include <colorspace_fragment>
   }`,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, geo, mat, ...center.toArray())
  o.rotation.order = 'YXZ'
  r.fx.push({
    o,
    life,
    update(f) {
      mat.uniforms.age.value = f
      o.rotation.set(0, -yaw - 0.22 + f * 0.52, tilt)
      o.scale.setScalar(0.59 + 0.54 * Math.sqrt(f))
    },
  })
}

// One batched burst of velocity-aligned splinters per impact.
export function sparks(r, p, col, size = 1) {
  if (size > 0.7 && r.burstLight) {
    r.burstLight.position.copy(p)
    r.burstLight.position.y += 0.48
    r.burstLight.color.set(col.slice(1))
    r.burstLight.intensity = Math.min(57, size * 26)
  }
  const o = group(r.scene, ...p.toArray())
  for (let j = 0; j < 34; j++) {
    const v = V(Math.random() - 0.5, Math.random() - 0.29, Math.random() - 0.5).normalize()
    rod(
      o,
      j % 4 === 0 ? '!#fffde5' : col,
      v.clone().multiplyScalar(0.34 + Math.random() * 0.63),
      v.multiplyScalar(0.96 + Math.random() * 0.88),
      0.009 + Math.random() * 0.021,
      0.04,
      4,
    )
  }
  bake(o)
  const m = o.children[0].material.clone()
  m.transparent = true
  m.blending = T.AdditiveBlending
  m.depthWrite = false
  m.userData.temp = true
  o.children[0].material = m
  r.fx.push({
    o,
    life: 0.32,
    update(f) {
      o.scale.setScalar(size * (0.09 + 1.13 * Math.sqrt(f)))
      o.position.y = p.y - 0.64 * f * f
      m.opacity = 1 - f * f
    },
  })
  const core = glow(r.scene, col.slice(1), ...p.toArray(), 4 * size)
  r.fx.push({
    o: core,
    life: 0.24,
    update(f) {
      core.material.opacity = 1 - f
    },
  })
}

export function charge(parent, col) {
  const o = group(parent)
  orb(o, '!#fcffff', 0, 0, 0, 0.096, 0.096, 0.096)
  glow(o, col.slice(1), 0, 0, 0, 1.76, 1.76, 1)
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6,
      v = V(Math.cos(a), Math.sin(a), 0.1)
    rod(o, col, v.clone().multiplyScalar(0.156), v.multiplyScalar(0.34), 0.022, 0.07)
  }
  bake(o)
  o.visible = false
  return o
}

// Sample the same terrain as physics. UVs describe either a disc or a lane.
// The longitudinal fill reaches its end exactly on the damage frame.
function groundPatch(r, center, rad, direction = null, length = 0) {
  const geo = new T.PlaneGeometry(
    1,
    1,
    Math.ceil(rad * 3),
    length ? Math.ceil(length * 1.5) : Math.ceil(rad * 3),
  )
  const pos = geo.attributes.position,
    uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    let u = (uv.getX(i) * 2 - 1) * rad,
      v = uv.getY(i)
    let x = center.x + (direction ? direction.z * u + direction.x * length * v : u)
    let z = center.z + (direction ? -direction.x * u + direction.z * length * v : (v * 2 - 1) * rad)
    pos.setXYZ(i, x, r.ground(x, z) + 0.078, z)
  }
  geo.userData.baked = true
  return geo
}
export function warning(r, center, rad, direction = null, length = 0) {
  const geo = groundPatch(r, center, rad, direction, length)
  const progress = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { progress, lane: { value: !!direction } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v; varying vec2 world;
    void main(){v=uv;world=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; varying vec2 world;uniform float progress; uniform bool lane;
    void main(){
      vec2 q=abs(2.*v-1.);
      float side=lane?max(q.x,q.y):length(q);
      if(side>1.)discard;
      float d=lane?v.y:side;
      float fill=1.-smoothstep(progress,progress+.025,d);
      float lip=smoothstep(.94,.99,side);
      float seam=abs(sin(world.x*1.8+sin(world.y*2.))+sin(world.y*2.1+sin(world.x*1.5)));
      float cracks=1.-smoothstep(.01,.08,seam);
      float wave=1.-smoothstep(.0,.018,abs(d-progress));
      float crackle=cracks*(.33+.67*fill);
      float ticks=lane?fract(v.y*18.-q.x*.57):fract(atan(v.x-.5,v.y-.5)*6.3662);
      float warn=step(.78,ticks)*smoothstep(.8,.83,side)*(1.-smoothstep(.9,.92,side));
      float heat=crackle*.31+fill*.49+lip+wave*.66+warn*.63;
      vec3 color=mix(vec3(.63,.002,.023),vec3(1.,.008,.051),fill+.22*crackle);
      color+=vec3(.68,.42,.25)*(lip+wave*.71+warn*.47)+crackle*vec3(.4,.078,.032);
      gl_FragColor=vec4(color,min(1.,.32+heat));
      #include <colorspace_fragment>
    }`,
  })
  mat.userData.temp = true
  const o = put(r.scene, new T.Mesh(geo, mat))
  return { o, progress }
}

// Depth fade keeps the bolt visible downrange when the camera is inside it.
export function energyColumn(r, a, b, color, radius, life) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      tint: { value: new T.Color(color.slice(1)) },
      age: { value: 0 },
      power: { value: radius > 0.7 ? 0.68 : 1 },
    },
    vertexShader: `varying vec2 v; varying float depth;
      void main(){v=uv; vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z; gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 v; varying float depth; uniform vec3 tint; uniform float age,power;
    void main(){
      float stripe=pow(max(0.,sin(v.x*62.83185+v.y*3.-age*11.)),5.);
      float alpha=(.54+stripe*.42)*power*(1.-age*age)*smoothstep(2.,6.9,depth);
      gl_FragColor=vec4(mix(tint,vec3(1.),stripe*.68),alpha);
      #include <colorspace_fragment>
    }`,
  })
  mat.userData.temp = true
  const o = rod(r.scene, mat, a, b, radius, 1, 20)
  r.fx.push({
    o,
    life,
    update(f) {
      mat.uniforms.age.value = f
      o.scale.x = o.scale.z = radius * (1 - f * f)
    },
  })
}

// Record both ends of the moving blade in world space. Age is measured in
// simulation seconds, so the trail freezes on pause and fades after recovery.
export function bladeTrail(r, attack, gun, reach, tint) {
  const segments = 24
  const geo = new T.PlaneGeometry(1, 1, 1, segments)
  const { position, uv } = geo.attributes
  geo.userData.baked = true
  position.setUsage(T.DynamicDrawUsage)
  uv.setUsage(T.DynamicDrawUsage)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { color: { value: new T.Color(tint.slice(1)) } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform vec3 color;
   void main(){
    float tip=1.-smoothstep(.0,.055,abs(v.x-.92));
    float streaks=.19+.14*sin(34.*v.x)+.21*tip;
    float a=(v.x*streaks+pow(v.x,3.)*.57)*v.y;
    gl_FragColor=vec4(mix(color,vec3(1.),tip),a);
    #include <colorspace_fragment>
   }`,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, geo, mat)
  o.frustumCulled = false
  const samples = []
  r.fx.push({
    o,
    life: attack.end - attack.elapsed + 0.21,
    update() {
      if (r.cast === attack) {
        const a = gun.localToWorld(V(0, 0, reach * 0.23))
        const b = gun.localToWorld(V(0, 0, reach * 1.13))
        if (samples.length === 0 || r.t - samples[0].t > 0.007) samples.unshift({ a, b, t: r.t })
      }
      while (samples.length > segments + 1 || (samples.length && r.t - samples.at(-1).t > 0.18))
        samples.pop()
      for (let i = 0; i < samples.length; i++) {
        const { a, b, t } = samples[i],
          fade = Math.max(0, 1 - (r.t - t) / 0.18)
        position.setXYZ(i * 2, a.x, a.y, a.z)
        position.setXYZ(i * 2 + 1, b.x, b.y, b.z)
        uv.setY(i * 2, fade)
        uv.setY(i * 2 + 1, fade)
      }
      geo.setDrawRange(0, Math.max(0, samples.length - 1) * 6)
      position.needsUpdate = uv.needsUpdate = true
    },
  })
}

// Radial fissures follow the same terrain mesh as the warning, with a short
// leading flash, a slower afterglow, and a narrow expanding shock front.
export function fracture(r, center, radius, color) {
  const geo = groundPatch(r, center, radius)
  const age = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { age, tint: { value: new T.Color(color.slice(1)) } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float age;uniform vec3 tint;
  void main(){
    float dist=length(v);
    float f=min(1.,.075+age*4.9);
    if(dist>f)discard;
    float a=atan(v.y,v.x)*2.546479;
    float jag=.072*abs(fract(dist*6.7+.23)*2.-1.)+.14*abs(fract(dist*3.1)*2.-1.);
    float crack=abs(fract(a+jag+.22*sin(floor(a+.5)*17.)*dist)-.5);
    float vein=1.-smoothstep(.006,.064,crack);
    float branch=1.-smoothstep(.0,.03,abs(fract(a*1.5-jag-dist*1.8)-.5));
    float energy=1.-smoothstep(.0,.053,abs(dist-f));
    float spark=(vein+.39*branch)*(1.-smoothstep(.43,1.,dist))+.9*energy*(1.-smoothstep(.07,.33,age));
    gl_FragColor=vec4(mix(tint,vec3(1.),energy*.59),spark*(1.-age));
    #include <colorspace_fragment>
  }`,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, geo, mat)
  r.fx.push({
    o,
    life: 0.61,
    update(f) {
      age.value = f
    },
  })
}

// A faceted white core and long tapered rays read even on a sunlit stage.
// All contacts share the geometry. Orient towards the camera but keep depth
// testing so a hit behind a second creature does not paint over it.
function makeGlint() {
  const xyz = [],
    colors = []
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const length = i % 6 === 0 ? 1 : i % 3 === 0 ? 0.66 : i % 2 ? 0.24 : 0.4
    const width = i % 3 === 0 ? 0.135 : 0.064
    const dx = Math.cos(a),
      dy = Math.sin(a)
    xyz.push(
      0,
      0,
      0,
      dx * 0.12 + dy * width,
      dy * 0.12 - dx * width,
      0,
      dx * length,
      dy * length,
      0,
      0,
      0,
      0,
      dx * length,
      dy * length,
      0,
      dx * 0.12 - dy * width,
      dy * 0.12 + dx * width,
      0,
    )
    colors.push(1, 1, 1, 1, 1, 1, 0.24, 0.57, 1, 1, 1, 1, 0.24, 0.57, 1, 1, 1, 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return g
}
const glint = makeGlint()
const white = new T.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
})
export function contactFlash(r, e, scale) {
  const star = new T.Mesh(glint, white)
  const toward = r.cam.position.clone().sub(e.p).normalize()
  star.position.copy(e.p).addScaledVector(toward, [1.15, 0.71, 0.91, 2.45][e.type])
  star.position.y += 0.13
  star.quaternion.copy(r.cam.quaternion)
  star.rotateZ(r.side % 2 ? -0.42 : 0.42)
  star.scale.setScalar(scale)
  r.scene.add(star)
  r.fx.push({
    o: star,
    life: 0.145,
    update(f) {
      star.scale.set(scale * (1 - f * f), scale * (1 - f) ** 2, 1)
    },
  })
}
