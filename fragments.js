import * as T from 'three'
import { V } from './models.js'

// One draw per burst. Dark, tumbling faces stay legible against bright skies,
// with a hot fractured edge on the side that caught the impact.
const facet = new T.OctahedronGeometry(1)
const pivot = new T.Object3D()
const up = V(0, 1, 0)
export function fragments(r, origin, color, size, bias = V()) {
  // Bound debris independently of hit confirmations during chain reactions.
  if (r.fx.filter((f) => f.o.geometry === facet).length >= 12) return
  const count = size > 1 ? 21 : 12
  const mat = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color.slice(1)) }, age: { value: 0 } },
    vertexShader: `
      varying float light,edge; varying vec3 local;
      void main(){
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        light=.5+.5*dot(n,normalize(vec3(.5,1.,.3)));
        edge=position.y;local=position;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying float light,edge; varying vec3 local;
      uniform vec3 tint;
      uniform float age;
      void main(){
        float heat=pow(max(0.,1.-age*1.85),3.)+smoothstep(.05,.6,edge)*(1.-age);
        float ridge=min(abs(local.x),min(abs(local.y),abs(local.z)));
        heat+=.53*(1.-smoothstep(.015,.091,ridge))*(1.-age);
        gl_FragColor=vec4(vec3(.028,.033,.064)+vec3(.31,.36,.45)*pow(light,4.)+heat*tint*1.7,1.);
        #include <colorspace_fragment>
      }`,
  })
  mat.userData.temp = true
  const o = new T.InstancedMesh(facet, mat, count)
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
  o.frustumCulled = false
  r.scene.add(o)
  const force = bias.clone().setY(0).normalize()
  const pieces = Array.from({ length: count }, (_, i) => {
    const a = i * 2.399963 + r.t * 9
    const speed = 2.7 + (4 * ((i * 7) % 13)) / 13
    const v = V(
      Math.cos(a) * speed,
      3 + (4 * ((i * 5) % 11)) / 11,
      Math.sin(a) * speed,
    ).addScaledVector(force, 4.1)
    return {
      v: v.multiplyScalar(Math.sqrt(size)),
      p: origin.clone(),
      spin: 8 + i * 0.63,
      width: size * (0.055 + (0.096 * ((i * 3) % 7)) / 7),
    }
  })
  let previous = 0
  const life = 0.46 + Math.min(0.25, size * 0.14)
  r.fx.push({
    o,
    life,
    update(f) {
      const dt = (f - previous) * life
      previous = f
      mat.uniforms.age.value = f
      pieces.forEach(({ p, v, width, spin }, i) => {
        p.addScaledVector(v, dt)
        p.y -= 12 * dt * dt
        v.y -= 24 * dt
        const floor = r.ground(p.x, p.z) + width * 0.42
        if (p.y < floor) {
          p.y = floor
          if (v.y < 0) v.reflect(up).multiplyScalar(0.37)
        }
        const d = width * (1 - T.MathUtils.smoothstep(f, 0.51, 1))
        pivot.position.copy(p)
        pivot.rotation.set(i + f * spin, spin - f * 6, i * 3 - f * spin * 0.7)
        pivot.scale.set(d, d * 1.63, d * 0.53)
        pivot.updateMatrix()
        o.setMatrixAt(i, pivot.matrix)
      })
      o.instanceMatrix.needsUpdate = true
    },
  })
}
