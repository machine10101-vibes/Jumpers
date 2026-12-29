import { fragments } from './fragments.js'
import * as T from 'three'
import { V, tau, mesh, group, rod, orb, put } from './models.js'
import { glow } from './world.js'

// A moving rim on a shared shell keeps air hits visible above uneven ground.
const shell = new T.SphereGeometry(1, 64, 36)
// One draw call per ailment. Reuse the geometry for both rising embers
// and the ring of ice splinters that forms around a chilled pilot's boots.
const motes = new T.InstancedBufferGeometry()
const crystal = new T.OctahedronGeometry(1)
motes.setAttribute('position', crystal.attributes.position)
motes.instanceCount = 44
motes.setAttribute(
  'phase',
  new T.InstancedBufferAttribute(
    Float32Array.from({ length: motes.instanceCount }, (_, i) => i / motes.instanceCount),
    1,
  ),
)
export function ailment(r, key) {
  const ice = key === 'slow'
  const mat = new T.ShaderMaterial({
    uniforms: { elapsed: { value: 0 }, ice: { value: ice } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute float phase;
      uniform float elapsed;
      uniform bool ice;
      varying float brightness;
      void main() {
        float seed=fract(phase*16.18);
        float t=fract(seed + elapsed*(ice ? 1.3 : 1.6+phase));
        float a=phase*6.283185 + (ice ? elapsed*1.7 : .34*sin(t*5.+seed*7.));
        float radius=ice ? .63+.16*seed : .31+.22*seed;
        float h=ice ? .08+.43*t : .48+seed*.73+t*1.18;
        brightness=sin(3.14159*t);
        vec3 p=position*vec3(.047,ice ? .19 : .128,.047)*brightness;
        p.xz+=vec2(cos(a),sin(a))*(radius+p.y*.46);
        if(!ice)p.xz+=vec2(sin(phase*6.+t*8.),cos(phase*8.+t*11.))*.088*t;
        else p.y+=.057*cos(a*6.+elapsed*6.);
        p.y+=h;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform bool ice;
      varying float brightness;
      void main() {
        vec3 tint=ice ? vec3(.12,.77,1.) : vec3(1.,.12,.009);
        gl_FragColor=vec4(mix(tint,vec3(1.),.62*pow(brightness,5.)),brightness*.85);
        #include <colorspace_fragment>
      }`,
  })
  mat.userData.temp = true
  const o = new T.Mesh(motes, mat)
  o.frustumCulled = false
  r.scene.add(o)
  const start = r.t
  const fx = {
    o,
    life: r[key],
    update() {
      o.position.copy(r.p)
      mat.uniforms.elapsed.value = r.t - start
    },
  }
  r.fx.push(fx)
  return fx
}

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
        float orbit=abs(local.y-.21*local.z+.08*cos(6.*age));
        float web=1.-smoothstep(.004,.022,abs(orbit-.37*age));
        float light = (.77*rim + band + .42*ripple+.52*web)*(1.-age)*(1.-age);
        gl_FragColor=vec4(mix(tint,vec3(1.),.65*band),light);
        #include <colorspace_fragment>
      }`,
  })
  material.userData.temp = true
  const o = new T.Mesh(shell, material)
  o.position.copy(center)
  r.scene.add(o)
  r.fx.push({
    o,
    life: 0.36,
    update(f) {
      o.scale.setScalar(radius * (0.32 + 0.68 * (1 - (1 - f) ** 3)))
      material.uniforms.age.value = f
    },
  })
}

// A tapered strip with a white cutting edge and a translucent, fading wake.
export function arc(
  r,
  center,
  color,
  range,
  yaw,
  tilt = 0,
  span = 3.44,
  life = 0.267,
  travel = null,
) {
  const subdivisions = 104
  const geo = new T.PlaneGeometry(1, 1, subdivisions, 1),
    pos = geo.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const u = (j % (subdivisions + 1)) / subdivisions,
      theta = (u - 0.5) * span,
      outer = j <= subdivisions
    const radius = range * (outer ? 1 : 1 - (span >= tau ? 0.176 : 0.36 * Math.sin(Math.PI * u)))
    if (tilt < 0) geo.attributes.uv.setX(j, 1 - u)
    pos.setXYZ(j, Math.sin(theta) * radius, 0, -Math.cos(theta) * radius)
  }
  geo.userData.baked = true
  const mat = new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Color(color.slice(1)) },
      age: { value: 0 },
      ring: { value: span >= tau },
    },
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform vec3 tint;uniform float age;uniform bool ring;
   void main(){
     float edge=smoothstep(.86,.96,v.y);
     float blade=1.-smoothstep(.014,.076,abs(v.y-.61-.073*sin(17.*v.x-age*6.)));
     float wake=pow(.5+.5*sin(36.*v.y+7.*v.x-age*8.),4.);
     float head=.54+.65*smoothstep(0.,.46,age);
     float crest=ring ? pow(.5+.5*cos(18.84956*v.x-14.*age),5.) : 1.-smoothstep(.0,.18,abs(v.x-head+.06));
     float reveal=ring?1.:(1.-smoothstep(head-.09,head+.04,v.x))*smoothstep(-.36,.04,v.x-age*.52);
     float filament=1.-smoothstep(.003,.019,abs(v.y-.78-.053*cos(21.*v.x+age*8.)));
     float echo=1.-smoothstep(.005,.026,abs(v.y-.35-.19*v.x-.07*sin(9.*v.x)));
     float alpha=pow(v.y,2.87)+.34*blade+.21*wake*v.y+.39*crest*v.y+.51*filament+.27*echo;
     gl_FragColor=vec4(mix(tint,vec3(1.),min(1.,edge+.39*crest)),alpha*reveal*(1.-age));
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
      if (travel) o.position.copy(center).addScaledVector(travel, f * 26)
      o.rotation.set(0, -yaw + Math.sign(tilt) * (0.15 - f * 0.42), tilt)
      o.scale.setScalar(0.76 + 0.26 * (1 - (1 - f) ** 4))
    },
  })
}

// Each shard follows its own ballistic path. Share one set of triangles
// across bursts, including volleys that hit multiple enemies at once.
function splinters() {
  const shape = [],
    velocity = []
  for (let j = 0; j < 54; j++) {
    const y = (j + 0.5) / 27 - 1
    const a = j * 2.399963
    const radius = Math.sqrt(1 - y * y)
    const speed = 0.7 + (1.4 * ((17 * j) % 37)) / 37
    const v = V(radius * Math.cos(a), y + 0.34, radius * Math.sin(a)).multiplyScalar(speed)
    for (const [x, w] of [
      [0, 0],
      [1, -1],
      [1, 1],
    ]) {
      shape.push(x, w, j)
      velocity.push(...v.toArray())
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(shape, 3))
  geo.setAttribute('velocity', new T.Float32BufferAttribute(velocity, 3))
  return geo
}
const shards = splinters()
export function sparks(r, p, col, size = 1, direction = V()) {
  if (size > 0.7 && r.burstLight) {
    r.burstLight.position.copy(p)
    r.burstLight.position.y += 0.48
    r.burstLight.color.set(col.slice(1))
    r.burstLight.intensity = Math.min(57, size * 26)
  }
  const age = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: {
      age,
      tint: { value: new T.Color(col.slice(1)) },
      bias: { value: direction.clone().normalize().multiplyScalar(1.16) },
      seed: { value: r.t * 29 },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 velocity;
      uniform vec3 bias;
      uniform float age,seed;
      varying float heat;
      void main(){
        float f=min(1.,age*(1.+.38*fract(.32*position.z)));
        float s=sin(seed),c=cos(seed);
        vec3 dir=velocity;
        dir.xz=mat2(c,s,-s,c)*dir.xz;
        dir+=bias;
        float t=max(0.,f-.108*(1.-position.x)*(1.-f));
        vec3 p=dir*(.08+2.36*t-1.1*t*t);
        p.y-=1.31*t*t;
        vec4 view=modelViewMatrix*vec4(p,1.);
        vec2 delta=(mat3(modelViewMatrix)*(dir*(2.36-2.2*t)-vec3(0.,2.62*t,0.))).xy;
        vec2 side=vec2(-delta.y,delta.x)/max(.001,length(delta));
        view.xy+=side*position.y*(1.-f)*(.014+.029*fract(.41*position.z))*length(modelMatrix[0].xyz);
        heat=position.x*(1.-f);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying float heat;uniform vec3 tint;
      void main(){
        gl_FragColor=vec4(mix(tint,vec3(1.),heat*heat),min(1.,heat*3.));
        #include <colorspace_fragment>
      }`,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, shards, mat, ...p.toArray())
  o.scale.setScalar(size)
  o.frustumCulled = false
  r.fx.push({
    o,
    life: 0.39,
    update(f) {
      age.value = f + 0.055
    },
  })
  const core = glow(r.scene, col.slice(1), ...p.toArray(), 3.2 * size)
  r.fx.push({
    o: core,
    life: 0.19,
    update(f) {
      core.material.opacity = 0.83 * (1 - f) ** 2
    },
  })
}

// Concentric fronts track terrain, with inward spirals for gravity attacks.
export function shock(r, center, radius, col, inward = false, intensity = 1) {
  const geo = groundPatch(r, center, radius)
  const age = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { age, inward: { value: inward }, tint: { value: new T.Color(col.slice(1)) }, intensity: { value: intensity } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    varying vec2 v; uniform float age, intensity; uniform bool inward; uniform vec3 tint;
    void main(){
      float r=length(v);
      if(r>1.)discard;
      float a=atan(v.y,v.x);
      float f=inward?1.-age*age:.06+.94*(1.-pow(1.-age,3.));
      float d=inward?r-f:f-r;
      float lip=1.-smoothstep(.002,.028,abs(d));
      float jet=pow(.5+.5*cos(32.*a+sin(13.*a)+r*7.),4.);
      float spiral=pow(.5+.5*cos(5.*a+r*13.+age*8.),6.);
      float mist=(1.-smoothstep(0.,.28,d))*smoothstep(-.015,.01,d);
      float trail=mist*(.19+.65*(inward?spiral:jet));
      float echo=1.-smoothstep(0.,.013,abs(d-.088));
      float wakes=pow(.5+.5*cos(111.*d+sin(a*15.)),8.)*mist;
      float alpha=(lip+trail+.42*echo+.23*wakes)*(1.-age*age);
      gl_FragColor=vec4(mix(tint,vec3(1.),lip*.65),alpha*intensity);
      #include <colorspace_fragment>
    }`,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, geo, mat)
  r.fx.push({
    o,
    life: inward ? 0.46 : 0.34,
    update(f) {
      age.value = f
    },
  })
}

// Three tapered ribbons share a single mesh. Local Z is the vortex axis.
// At small scale they gather around a charging muzzle. Orbit turns the
// same field upright and draws it down to the locked point.
function windings() {
  const geo = new T.PlaneGeometry(1, 1, 64, 5)
  const idx = []
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i <= 64; i++) {
      const n = 65 * row + i
      geo.attributes.position.setXYZ(n, i / 64, (row % 2) - 0.5, (Math.floor(row / 2) * tau) / 3)
      if (row % 2 === 0 && i < 64) idx.push(n, n + 65, n + 1, n + 65, n + 66, n + 1)
    }
  }
  geo.setIndex(idx)
  return geo
}
const coils = windings()
function vortex(parent, color) {
  const mat = new T.ShaderMaterial({
    uniforms: { progress: { value: 0 }, tint: { value: new T.Color(color.slice(1)) } },
    depthWrite: false,
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float progress;
      varying vec2 v;
      void main(){
        float u=position.x;
        float a=position.z+3.8*u-7.1*progress;
        float w=position.y*.165*sin(3.14159*u);
        float r=.09+.88*u+w;
        vec3 p=vec3(r*cos(a),r*sin(a),.24*sin(a+2.*position.z)*u+.33*u*u+w);
        v=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float progress;
      uniform vec3 tint;
      varying vec2 v;
      void main(){
        float core=1.-smoothstep(.012,.096,abs(v.y-.22));
        float light=pow(.5+.5*cos(12.566*v.x+progress*14.),4.);
        float strength=sin(3.14159*v.x)*(.129+.15*pow(.5+.5*cos(79.*v.x-9.*light),4.)+.31*light+.7*core+.18*(1.-smoothstep(.1,.45,abs(v.y))));
        gl_FragColor=vec4(mix(tint,vec3(1.),core*light),strength);
        #include <colorspace_fragment>
      }`,
  })
  mat.userData.temp = true
  const o = mesh(parent, coils, mat)
  o.frustumCulled = false
  return o
}
export function implosion(r, center, color, radius, life) {
  const o = vortex(r.scene, color)
  o.position.copy(center)
  o.rotation.x = -Math.PI / 2
  r.fx.push({
    o,
    life,
    update(f) {
      o.material.uniforms.progress.value = f
      o.scale.setScalar(radius * (1 - f * f))
    },
  })
}
export function charge(parent, col) {
  const o = group(parent)
  orb(o, '!#fcffff', 0, 0, 0, 0.096, 0.096, 0.096)
  glow(o, col.slice(1), 0, 0, 0, 1.76, 1.76, 1)
  const spiral = vortex(o, col)
  o.userData.wind = (f) => {
    spiral.material.uniforms.progress.value = f
    spiral.scale.setScalar(1.28 - f * 0.92)
  }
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
      float inner=1.-smoothstep(.005,.015,abs(side-.755));
      float lock=1.-smoothstep(.016,.041,abs(side-(.97-.74*progress)));
      float heat=crackle*.24+fill*.49+lip+wave*.66+warn*.63+.41*inner+.32*lock;
      vec3 color=mix(vec3(.63,.002,.023),vec3(1.,.008,.051),fill+.22*crackle);
      color+=vec3(.68,.42,.25)*(lip+wave*.71+warn*.47+.38*lock)+crackle*vec3(.4,.078,.032);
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
      float front=1.-smoothstep(.0,.17,abs(v.y-age*1.54));
      float band=pow(.5+.5*cos(18.84956*v.x-31.41593*v.y+age*18.),6.);
      float alpha=(.237+.16*pow(.5+.5*sin(41.*v.y+age*21.),7.)+stripe*.4+.24*band+.45*front)*power*(1.-age*age)*smoothstep(2.,6.9,depth);
      gl_FragColor=vec4(mix(tint,vec3(1.),stripe*.56+front*.34),alpha);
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
export function bladeTrail(r, attack, gun, tip, tint) {
  const segments = 40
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
    float fiber=1.-smoothstep(.003,.027,abs(v.x-.61-.07*sin(11.*v.y)));
    float streaks=.14+.106*sin(34.*v.x)+.39*tip+.29*fiber;
    float a=(v.x*streaks+pow(v.x,3.)*.57)*v.y;
    gl_FragColor=vec4(mix(color,vec3(1.),tip),a);
    #include <colorspace_fragment>
   }`,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, geo, mat)
  o.frustumCulled = false
  const samples = []
  let previous
  r.fx.push({
    o,
    life: attack.end - attack.elapsed + 0.21,
    update() {
      if (r.cast === attack && (!previous || r.t - previous.t > 0.007)) {
        const p = gun.getWorldPosition(V())
        // Rigs can have nonuniform shoulder scaling. Sample the actual tip.
        const offset = gun.localToWorld(tip.clone()).sub(p)
        const current = { p, offset, t: r.t }
        previous ??= current
        // Interpolate rotations, not endpoints. A fast spin should still
        // follow the blade radius when only a few frames span a swing.
        const rotation = new T.Quaternion().setFromUnitVectors(
          previous.offset.clone().normalize(),
          offset.clone().normalize(),
        )
        const steps = Math.max(1, Math.ceil(previous.offset.angleTo(offset) / 0.28))
        for (let j = 1; j <= steps; j++) {
          const t = j / steps
          const pivot = V().lerpVectors(previous.p, current.p, t)
          const reach = previous.offset
            .clone()
            .applyQuaternion(new T.Quaternion().slerp(rotation, t))
          reach.setLength(T.MathUtils.lerp(previous.offset.length(), offset.length(), t))
          samples.unshift({
            a: pivot.clone().addScaledVector(reach, 0.17),
            b: pivot.add(reach),
            t: previous.t + (current.t - previous.t) * t,
          })
        }
        previous = current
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
  fragments(r, center, color, Math.min(1.52, 0.74 + radius * 0.073))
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
  const cut = r.cast?.melee || (r.id === 6 && r.cast?.i === 3)
  const diagonal = (r.cast?.i === 3 ? r.cast.index : r.side) % 2 ? -1 : 1
  star.rotateZ(diagonal * (cut ? 0.82 : 0.35))
  star.scale.setScalar(scale)
  r.scene.add(star)
  r.fx.push({
    o: star,
    life: 0.172,
    update(f) {
      const stretch = cut ? 1.4 + 1.27 * Math.sin(f * Math.PI) : 1 + 0.28 * Math.sin(f * Math.PI)
      star.scale.set(scale * stretch * (1 - f * f), scale * (cut ? 0.56 : 1) * (1 - f) ** 2, 1)
    },
  })
}
