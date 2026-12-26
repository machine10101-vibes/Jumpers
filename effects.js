import * as T from 'three'
import { V, tau, mesh, group, bake, rod, orb, put } from './models.js'
import { glow } from './world.js'

// A tapered strip with a white cutting edge and a translucent, fading wake.
export function arc(r, center, color, range, yaw, tilt = 0, span = 3.44, life = 0.267) {
  const geo = new T.PlaneGeometry(1, 1, 44, 1),
    pos = geo.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const u = (j % 45) / 44,
      theta = (u - 0.5) * span,
      outer = j < 45
    const radius = range * (outer ? 1 : 1 - 0.22 * Math.sin(Math.PI * u))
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
     float edge=smoothstep(.84,.96,v.y);
     float alpha=pow(v.y,1.55)+.28*(1.-smoothstep(.0,.05,abs(v.y-.45)));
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
  const o = group(r.scene, ...p.toArray())
  for (let j = 0; j < 18; j++) {
    const v = V(Math.random() - 0.5, Math.random() - 0.29, Math.random() - 0.5).normalize()
    rod(
      o,
      j % 4 === 0 ? '!#fffde5' : col,
      v.clone().multiplyScalar(0.22 + Math.random() * 0.64),
      v.multiplyScalar(0.96 + Math.random() * 0.88),
      0.016 + Math.random() * 0.031,
      0.04,
      4,
    )
  }
  bake(o)
  r.fx.push({
    o,
    life: 0.25,
    update(f) {
      o.scale.setScalar(size * (0.09 + 1.13 * Math.sqrt(f)))
      o.position.y = p.y - 0.34 * f * f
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
export function warning(r, center, rad, direction = null, length = 0) {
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
      float heat=cracks*.14+fill*.38+lip+wave*.7;
      gl_FragColor=vec4(1.,.009+lip*.42+.21*wave,.064+.21*heat,min(1.,.23+heat));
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
      float alpha=(.54+stripe*.42)*power*(1.-age*age)*smoothstep(3.75,8.,depth);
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
