import * as T from 'three'
import { V, mesh, group, rod, orb, bake } from './models.js'
import { glow } from './world.js'

// Hitscan weapons leave the full path on the contact frame. A hot pulse
// runs down that path while the wake cools, without adding travel latency.
const profiles = { round: 0, arrow: 1, shell: 2, star: 3, blade: 4, rail: 5, lightning: 6, jet: 7 }
const strip = new T.PlaneGeometry(1, 1, 112, 1)
const vertexShader = `
  uniform vec3 start, end, bend;
  uniform float width, age, noise;
  uniform int profile;
  varying vec2 v;
  varying float depth;
  vec3 path(float u){
    float k=4.*u*(1.-u);
    if(profile==6){
      // Pin both endpoints. Keep the larger bends in place as the forks flicker.
      float t=u*14.;
      vec3 a=vec3(1.83,4.79,2.19);
      vec3 arc=mix(sin(floor(t)*a),sin((floor(t)+1.)*a),fract(t));
      return mix(start,end,u)+k*(bend+noise*(arc+.15*sin(80.*u+age*14.+a)));
    }
    vec3 jitter=noise*vec3(sin(u*124.),cos(u*67.+age*6.),sin(82.*u));
    return mix(start,end,u)+k*(bend+jitter);
  }
  void main(){
    float u=uv.x;
    vec3 p=(viewMatrix*vec4(path(u),1.)).xyz;
    vec3 tangent=mat3(viewMatrix)*(path(u+.005)-path(u-.005));
    vec3 side=cross(tangent,p);
    side=dot(side,side)<1.e-10?vec3(1.,0.,0.):normalize(side);
    v=vec2(u,uv.y*2.-1.);
    depth=-p.z;
    p+=side*v.y*max(width*4.5,.005*depth);
    gl_Position=projectionMatrix*vec4(p,1.);
  }`
const fragmentShader = `
  uniform vec3 tint;
  uniform float age;
  uniform int profile;
  varying vec2 v;
  varying float depth;
  void main(){
    float u=v.x, d=abs(v.y);
    float behind=.08+1.48*age-u;
    float pulse=1.-smoothstep(.0,.19,abs(behind));
    float core=1.-smoothstep(.035,.21+.16*pulse,d+age*.14);
    float flow=sin(26.*u-14.*age)*.27;
    float braid=1.-smoothstep(.0,.09,abs(v.y-flow));
    float halo=pow(max(0.,1.-d),2.);
    if(profile==7){
      float opacity=(1.-age)*(1.-u)*smoothstep(2.8,5.1,depth);
      gl_FragColor=vec4(mix(tint,vec3(1.),core*.53),opacity*(.65*core+.78*halo));
      #include <colorspace_fragment>
      return;
    }
    if(profile==6){
      float line=1.-smoothstep(.05,.23,d);
      vec3 color=mix(tint,vec3(.7,1.,1.),line*(.64+.36*pulse));
      float alpha=(line+.54*halo)*smoothstep(.6,2.2,depth)*(1.-age*age);
      gl_FragColor=vec4(color,min(1.,alpha));
      #include <colorspace_fragment>
      return;
    }
    // The streak remains visible on frame one even when the head is
    // foreshortened or a close-range shot crosses in a single frame.
    float body=0.;
    float wake=.24*braid;
    if(profile==1 || profile==4){
      float x=behind*(profile==1 ? 8. : 5.);
      float fin=profile==1 ? .82*x : .78*sin(x*3.14159);
      body=(1.-smoothstep(fin,fin+.08,d))*smoothstep(-.04,.07,x)*(1.-smoothstep(.82,1.,x));
      wake=.52*(1.-smoothstep(.01,.095,abs(d-.32)))*pulse;
    }else if(profile==2 || profile==3){
      float head=length(vec2(behind*7.,d));
      body=1.-smoothstep(.32,.77,head);
      float twist=profile==2 ? .45*abs(sin(29.*u-9.*age)) : .55+.24*sin(34.*u-16.*age);
      wake=.59*(1.-smoothstep(.012,.13,abs(d-twist)))*(.31+pulse);
    }else if(profile==5){
      float helix=.54*cos(52.*u-11.*age);
      wake=.72*(1.-smoothstep(.02,.103,abs(d-abs(helix))))*(1.-age);
      body=.52*pulse*halo;
    }
    if(profile!=0)core*=.56+.44*pulse;
    float echo=1.-smoothstep(.013,.071,abs(d-.55-.111*cos(29.*u-age*16.)));
    float fleck=pow(.5+.5*cos(71.*u-43.*age),6.);
    float thin=echo*(.12+.47*fleck)*smoothstep(-.061,.074,behind)*(1.-age);
    float opacity=(core*.89+halo*(.33+pulse*.48)+wake+body+thin)*(1.-age*age);
    gl_FragColor=vec4(mix(tint,vec3(1.),min(1.,core*.85+.46*body)),opacity*smoothstep(.6,2.2,depth));
    #include <colorspace_fragment>
  }`

export function tracer(r, a, b, color, width, life, bend = V(), noise = 0, profile = 'round') {
  if (a.distanceToSquared(b) < 0.0001) return
  const age = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: {
      age,
      start: { value: a.clone() },
      end: { value: b.clone() },
      bend: { value: bend },
      noise: { value: noise },
      profile: { value: profiles[profile] },
      width: { value: width },
      tint: { value: new T.Color(color.slice(1)) },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: profile === 'lightning' || profile === 'jet' ? T.NormalBlending : T.AdditiveBlending,
    vertexShader,
    fragmentShader,
  })
  mat.userData.temp = true
  const o = mesh(r.scene, strip, mat)
  o.frustumCulled = false
  r.fx.push({
    o,
    life,
    update(f) {
      age.value = f
    },
  })
}

// A short blast cone in the shot direction and two lateral jets, aligned
// with the weapon even when the player turns away after firing.
export function discharge(r, origin, end, color, size) {
  const forward = end.clone().sub(origin)
  if (forward.lengthSq() < 0.0001) return
  const o = group(r.scene, ...origin.toArray())
  const aim = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), forward.normalize())
  rod(o, '!#fffce4', V(), V(0, 0, 1.18), 0.115, 0.01, 5)
  for (const side of [-1, 1]) {
    rod(o, color, V(), V(0.46 * side, 0, 0.31), 0.076, 0.02, 4)
    rod(o, color, V(), V(0, 0.27 * side, 0.49), 0.062, 0.01, 4)
  }
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3
    rod(
      o,
      j % 2 ? color : '!#fff6d1',
      V(0.107 * Math.cos(a), 0.107 * Math.sin(a), 0.22),
      V(0.25 * Math.cos(a), 0.25 * Math.sin(a), j % 2 ? 0.588 : 0.769),
      0.021,
      0.032,
      4,
    )
  }
  bake(o)
  const halo = glow(o, color.slice(1), 0, 0, 0.24, 2.25)
  r.fx.push({
    o,
    life: 0.105,
    update(f) {
      const pulse = size * (1 - f * f)
      o.scale.set(pulse, pulse, pulse * (0.67 + 0.48 * Math.sin(f * Math.PI)))
      o.quaternion.copy(aim)
      o.rotateZ(f * 1.2)
      halo.material.opacity = 0.86 * (1 - f)
    },
  })
}

// This is a child of the locked warning, so interruption removes the shell
// and its trail immediately. Ground contact uses the exact warning clock.
export function mortarShell(r, e, zone) {
  const color = e.elite === 2 ? '!#62edff' : '!#ff672a'
  const arm = e.visual.userData.arms[e.attacks % 2]
  const start = arm.localToWorld(V(0, 0.477, 0.87))
  const end = zone.center.clone()
  end.y = r.ground(end.x, end.z) + 0.12
  const lift = 3.6 + start.distanceTo(end) * 0.22
  const body = group(zone.o)
  orb(body, '!#fffbd5', 0, 0, 0, 0.23, 0.23, 0.31)
  for (let j = 0; j < 5; j++) {
    const a = j * Math.PI * 0.4
    rod(
      body,
      '#963f40',
      V(0.19 * Math.cos(a), 0.19 * Math.sin(a), 0.168),
      V(0.29 * Math.cos(a), 0.29 * Math.sin(a), -0.46),
      0.071,
      0.32,
      4,
    )
    rod(body, color, V(0.19 * Math.cos(a), 0.19 * Math.sin(a), 0), V(0, 0, -2.4), 0.09, 0.01)
  }
  bake(body)
  glow(body, color.slice(1), 0, 0, 0, 2.9)
  const tangent = V()
  return (f) => {
    body.position.lerpVectors(start, end, f)
    body.position.y += 4 * lift * f * (1 - f)
    tangent.subVectors(end, start)
    tangent.y += 4 * lift * (1 - 2 * f)
    body.quaternion.setFromUnitVectors(V(0, 0, 1), tangent.normalize())
    body.rotateZ(f * 12)
  }
}
