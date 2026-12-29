import { kits } from '../rules.js'
import { rotation } from './rotation.js'
import * as T from 'three'
import { pilot, pose, dispose, V, group, box, rock, hoop, cyl, bake, put } from '../models.js'
import { glow, shadow } from '../world.js'
const { sin, cos, PI } = Math,
  TAU = PI * 2
// Dusk above an orbital platform. The distant sky is rendered once per resize.
function sky() {
  const material = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      aspect: { value: 1 },
      focus: { value: new T.Vector2(0.74, 0.55) },
      scale: { value: 1 },
    },
    vertexShader: 'varying vec2 xy;void main(){xy=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `varying vec2 xy;uniform float aspect,scale;uniform vec2 focus;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 u=fract(p),i=floor(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 float fb(vec2 p){float n=0.,f=.5;for(int i=0;i<5;i++){n+=f*noise(p);p=mat2(1.68,-1.19,1.19,1.68)*p+3.2;f*=.51;}return n;}
 void main(){
  vec2 p=(xy-focus)*vec2(aspect,1.)/scale;
  float y=p.y+.07*p.x;
  float n=fb(p*vec2(3.8,8.)+13.);
  float smoke=fb(p*vec2(6.8,19.)+n*2.);
  vec3 col=mix(vec3(.025,.042,.096),vec3(.23,.33,.52),(1.-smoothstep(-.16,.47,y+n*.12)));
  float fire=exp(-2.3*abs(p.x+.064)-5.*abs(y+.081));
  col+=vec3(1.55,.49,.17)*fire*(.43+n*1.44);
  col+=vec3(.53,.245,.29)*smoothstep(.36,.81,smoke)*(.29+fire);
  col+=vec3(.23,.33,.45)*smoothstep(.48,.93,n);
  vec2 s=p*186.;float star=hash(floor(s));
  col+=vec3(.72,.86,1.)*smoothstep(.984,1.,star)*(1.-smoothstep(.0,.34,length(fract(s)-.5)))*smoothstep(-.18,.21,p.y);
  vec2 q=p-vec2(-.5,.222);
  float d=length(q),r=.177;
  vec3 norm=normalize(vec3(q,sqrt(max(0.,r*r-d*d))));
  float sun=max(0.,dot(norm,normalize(vec3(.83,-.56,-.19))));
  float terrain=fb(vec2(q.x*12.,q.y*36.)+vec2(1.4,-.44)*norm.z+n*.6);
  vec3 moon=vec3(.06,.084,.16)+vec3(.53,.42,.41)*sun*(.35+.7*terrain);
  moon+=vec3(1.,.59,.37)*pow(sun,4.)*pow(1.-norm.z,2.);
  col=mix(col,moon,1.-smoothstep(r-.001,r+.001,d));
  col+=vec3(1.,.68,.46)*exp(-85.*abs(r-d))*max(0.,sun)*.65;
  col=mix(col,vec3(.215,.228,.32)+vec3(.62,.296,.082)*fire, .49*smoothstep(.45,.82,smoke)*(1.-smoothstep(.0,.22,y)));
  col+=(hash(gl_FragCoord.xy)-.5)*.035;
  gl_FragColor=vec4(col,1.);
 }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1000
  return mesh
}
export function showcase() {
  const canvas = document.createElement('canvas')
  canvas.className = 'survivorCanvas'
  canvas.setAttribute('aria-hidden', 'true')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(31, 1, 0.04, 125)
  const skybox = sky(),
    back = new T.Scene(),
    target = new T.WebGLRenderTarget(1, 1)
  back.add(skybox)
  target.texture.colorSpace = T.SRGBColorSpace
  scene.background = target.texture
  const mobile = matchMedia('(max-aspect-ratio:11/10)'),
    short = matchMedia('(max-height:619px)'),
    still = matchMedia('(prefers-reduced-motion:reduce)')
  let seed = 3945
  function rand() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647
  }
  scene.fog = new T.FogExp2('#916271', 0.029)
  scene.add(new T.HemisphereLight('#e0edff', '#a87c8a', 1.26))
  put(scene, new T.DirectionalLight('#ffe4bf', 2.21), -5, 7, 5)
  put(scene, new T.DirectionalLight('#739dff', 2.06), 6, 2, 1)
  put(scene, new T.DirectionalLight('#ff7946', 4.8), -3, 1, -5)
  put(scene, new T.DirectionalLight('#fff1d5', 2.95), 3, 4, -4)
  const geo = group(scene)
  for (let k = 0; k < 3; k++) {
    const far = 10 + 8 * k
    for (let j = -27; j <= 19; j++) {
      const x = j * (0.89 + k * 0.41),
        z = -far + rand() * 3
      const top = -0.7 + rand() * (1.6 + k * 1.63) + Math.sin(j * 0.59 + k) * 0.73
      const h = top + 10
      const color = ['#141a28', '#20263b', '#3e405b'][k]
      rock(geo, color, x, -10, z, 2.3 + rand() * 2.15, h, 2.7, 0.04, rand(), (rand() - 0.5) * 0.43)
      for (let l = 0; l < 3; l++) {
        const w = 0.14 + rand() * 0.36,
          u = x + rand() - 0.5,
          v = top - rand() * 0.73
        box(geo, color, u, v - 4, z, w, 8, w, 0, 0.39)
        if (rand() > 0.55) box(geo, '!#ffc496', u, v + 0.01, z, 0.038, 0.116, 0.035)
        if (rand() > 0.67)
          for (let t = 0; t < 4; t++)
            box(geo, '!#ffab73', u, v - 0.36 - t * 0.15, z + w * 0.58, w * 0.54, 0.031, 0.027)
      }
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = (rand() - 0.5) * 17,
      y = rand() * 6 - 1.14,
      z = -4 - rand() * 6
    const r = 0.042 + 0.18 * Math.pow(rand(), 2)
    rock(geo, '#242539', x, y, z, r, r * (0.73 + rand()), r, 0.51, rand() * 5, rand() * 4)
  }
  bake(geo)
  const stage = group(scene),
    rim = group(scene)
  const steel = '#192138',
    onyx = '#101426',
    alloy = '#59667e',
    bright = '!#ff7b34',
    ivory = '!#fff2b6'
  const circle = (o, col, r, y, w) => hoop(o, col, 0, y, 0, r, w, PI / 2)
  cyl(stage, onyx, 0, -0.56, 0, 1.97, 1.02, 1.06, 72)
  cyl(stage, steel, 0, -0.074, 0, 1.74, 0.14, 1.025, 72)
  for (const r of [0.79, 1.16, 1.42, 1.85]) circle(stage, r === 1.16 ? bright : alloy, r, 0, 0.006)
  for (let i = 0; i < 64; i++) {
    const a = (TAU * i) / 64
    const panel = (r, y, w, h, d, c) => box(stage, c, r * sin(a), y, r * cos(a), w, h, d, 0, a)
    panel(1.71, -0.07, 0.153, 0.142, 0.36, i % 4 === 0 ? alloy : steel)
    panel(1.67, 0.005, 0.062, 0.016, 0.196, i % 4 === 0 ? bright : onyx)
    panel(1.96, -0.158, 0.171, 0.039, 0.027, i % 8 === 0 ? ivory : bright)
    panel(1.94, -0.26, 0.131, 0.13, 0.12, onyx)
    panel(1.29, 0.007, i % 4 === 0 ? 0.036 : 0.012, 0.009, 0.106, i % 4 === 0 ? ivory : alloy)
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      let x = sign * (2.41 + i * 0.47),
        y = -0.57 + i * 0.07,
        z = -1.27 - i * 0.17
      box(stage, onyx, x, y, z, 0.46, 1.81, 0.58, 0, 0.22)
      box(stage, steel, x, y + 0.7, z + 0.32, 0.39, 0.77, 0.24)
      box(stage, i % 3 ? bright : ivory, x, y + 0.89, z + 0.453, 0.32, 0.042, 0.04)
    }
  }
  bake(stage)
  shadow(scene, 2.26)
  rim.position.set(0, 1.36, -1.43)
  rim.rotation.x = -0.14
  const ring = group(rim)
  for (const [r, t, c] of [
    [1.62, 0.051, onyx],
    [1.73, 0.034, steel],
    [1.515, 0.009, ivory],
    [1.56, 0.008, bright],
    [1.84, 0.002, bright],
  ])
    hoop(ring, c, 0, 0, 0, r, t)
  for (let i = 0; i < 96; i++) {
    const a = (TAU * i) / 96
    const panel = (r, z, w, h, d, c) => box(ring, c, r * sin(a), r * cos(a), z, w, h, d, 0, 0, -a)
    panel(1.655, 0.065, 0.097, 0.191, 0.09, i % 4 === 0 ? alloy : steel)
    panel(1.626, 0.115, 0.079, 0.031, 0.022, i % 8 === 0 ? ivory : bright)
    if (i % 8 === 0) {
      panel(1.76, 0.13, 0.199, 0.197, 0.131, onyx)
      panel(1.76, 0.2, 0.133, 0.036, 0.016, bright)
      panel(1.91, 0.034, 0.019, 0.147, 0.048, ivory)
    }
    if (i % 8 !== 0) panel(1.47, 0.09, 0.008, 0.068, 0.012, ivory)
  }
  bake(ring)
  const portal = new T.Mesh(
    new T.PlaneGeometry(4.5, 4.5),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { time: { value: 0 } },
      vertexShader:
        'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;uniform float time;
    void main(){
      float r=length(p),a=atan(p.y,p.x);
      float line=abs(r-1.512);
      float strand=abs(r-1.46+.042*sin(a*5.+time)+.032*sin(a*9.-time));
      float caustic=pow(.5+.5*sin(11.*a+sin(a*18.)+r*17.-time),4.);
      float value=.71*exp(-9.*line)+.22*exp(-2.5*line)+.68*exp(-156.*strand)+.22*caustic*exp(-4.*line);
      gl_FragColor=vec4(1.,.31+.36*exp(-45.*line),.09,value);
    }`,
    }),
  )
  portal.position.z = 0.155
  rim.add(portal)
  glow(scene, '#ff5717', -0.96, 1.78, -1.07, 2.8, 2.8, 0.55)
  glow(scene, '#ff6f2a', 1.37, 1.09, -1.28, 3.8, 3.8, 0.53)
  glow(scene, '#ff9253', -1.49, 1.39, -1.1, 2.56, 0.048, 0.86)
  glow(scene, '#ff9253', 1.48, 1.39, -1.1, 3.64, 0.062, 0.78)
  const sparks = group(scene)
  for (let j = 0; j < 194; j++) {
    const size = 0.002 + rand() * 0.007
    rock(
      sparks,
      j % 2 ? bright : ivory,
      (rand() - 0.5) * 11,
      rand() * 5 - 1.2,
      rand() * 4 - 2,
      size,
      size * 2.56,
      size,
      0,
      0,
      -0.71,
    )
  }
  bake(sparks)
  const hero = group(scene)
  const reel = rotation(kits.length, still.matches)
  const events = new AbortController()
  const observer = new ResizeObserver(resize)
  let surface, handlers
  let m,
    spin = -0.48,
    yaw = -0.48,
    pitch = 0,
    px = 0,
    py = 0,
    down = null,
    view = 0,
    prev = 0,
    changeAt = 0
  function announce() {
    const { toggle, update } = surface
    if (toggle) {
      toggle.title = reel.paused ? 'Resume survivor rotation' : 'Pause survivor rotation'
      toggle.setAttribute('aria-label', toggle.title)
      toggle.dataset.paused = String(reel.paused)
    }
    update?.(kits[view], view, reel.paused)
  }
  function select(index) {
    reel.select(index)
    change()
  }
  function change() {
    const index = reel.index
    if (m) dispose(m.root)
    m = pilot(index)
    hero.add(m.root)
    view = index
    spin = index === 7 ? 0.24 : index === 4 ? -0.72 : -0.5
    yaw = spin - (still.matches ? 0 : 0.52)
    changeAt = performance.now()
    announce()
  }
  function frame(t) {
    const reduced = still.matches
    const seconds = reduced ? 1 : t / 1000
    const move = T.MathUtils.clamp((t - changeAt) / 540, 0, 1)
    const smooth = 1 - Math.pow(1 - move, 3)
    const dt = T.MathUtils.clamp((t - prev) * 0.001, 0, 0.09)
    const k = 1 - Math.exp(-13 * dt)
    prev = t
    if (!reel.paused && !down && !reduced) spin += dt * 0.18
    yaw += (spin - yaw) * k
    pose(m, seconds)
    if (view === 0) {
      m.arms[0].rotation.x = -0.81
      m.fore[0].rotation.x = -0.69
      m.guns[0].rotation.x = 1.35
      m.arms[0].rotation.y = 0.27
      m.arms[0].rotation.z = -0.16
      m.arms[1].rotation.z = 0.24
      m.arms[1].rotation.x = 0.39
    }
    hero.rotation.y = yaw
    hero.rotation.x = pitch
    hero.position.y = 0.024 + (reduced ? 0 : 0.19 * (1 - smooth))
    ring.rotation.z = seconds * 0.046
    sparks.position.y = sin(seconds * 0.52) * 0.22
    sparks.position.x = cos(seconds * 0.46) * 0.25
    portal.material.uniforms.time.value = seconds
    cam.position.x += ((reduced ? 0 : px * 0.19) - cam.position.x) * k
    cam.position.y += (1.85 + (reduced ? 0 : py * 0.14) - cam.position.y) * k
    cam.lookAt(0, 1.19, 0)
    renderer.render(scene, cam)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const { area, landing } = surface
    const compact = mobile.matches,
      low = short.matches && !compact
    const bounds = area.getBoundingClientRect()
    const rect = canvas.getBoundingClientRect()
    let cx = (bounds.left + bounds.width / 2 - rect.left) / w
    let cy = (bounds.top + bounds.height / 2 - rect.top) / h
    let span = (3.25 * h) / Math.max(1, Math.min(bounds.height, bounds.width * 1.25))
    if (landing) {
      cx = compact ? 0.5 : 0.74
      cy = compact ? (bounds.bottom - rect.top + 14) * 0.5 / h : 0.462
      span = compact ? (2.94 * h) / Math.max(235, bounds.height - 22) : low ? 4.37 : 4.15
    }
    cam.aspect = w / h
    cam.position.set(0, 1.85, span / (2 * Math.tan((cam.fov * PI) / 360)))
    cam.setViewOffset(w, h, (0.5 - cx) * w, (0.5 - cy) * h, w, h)
    cam.updateProjectionMatrix()
    const d = Math.min(devicePixelRatio || 1, 1.85, 2400 / w, 2100 / h)
    renderer.setPixelRatio(d)
    renderer.setSize(w, h, false)
    skybox.material.uniforms.aspect.value = w / h
    skybox.material.uniforms.scale.value = 4.15 / span
    skybox.material.uniforms.focus.value.set(cx, 1 - cy)
    target.setSize(Math.floor(w * d), Math.floor(h * d))
    renderer.setRenderTarget(target)
    renderer.render(back, cam)
    renderer.setRenderTarget(null)
  }
  // Move the same WebGL context between the page and its modal. This also
  // keeps a hand-picked survivor, viewing angle and pause state intact.
  function mount(next) {
    const previous = surface
    surface = next
    const { area, host, toggle } = next
    handlers?.abort()
    handlers = new AbortController()
    const options = { signal: handlers.signal }
    observer.disconnect()
    down = null
    pitch = 0
    host.prepend(canvas)
    area.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return
      down = { x: e.clientX, y: e.clientY, spin, id: e.pointerId }
      reel.select(view)
      area.setPointerCapture(e.pointerId)
    }, options)
    area.addEventListener('pointermove', (e) => {
      if (down?.id !== e.pointerId) return
      spin = down.spin + (e.clientX - down.x) * 0.012
      pitch = T.MathUtils.clamp((e.clientY - down.y) * 0.002, -0.12, 0.12)
    }, options)
    area.addEventListener('lostpointercapture', () => {
      down = null
      pitch = 0
    }, options)
    toggle?.addEventListener('click', () => {
      reel.pause(!reel.paused)
      announce()
    }, options)
    observer.observe(canvas)
    observer.observe(area)
    if (!m) change()
    else announce()
    resize()
    return () => (previous ? mount(previous) : destroy())
  }
  function destroy() {
    renderer.setAnimationLoop(null)
    handlers?.abort()
    events.abort()
    observer.disconnect()
    dispose(scene)
    target.dispose()
    for (const mesh of [portal, skybox]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
  const options = { signal: events.signal }
  window.addEventListener('pointermove', (e) => {
    px = e.clientX / innerWidth - 0.5
    py = e.clientY / innerHeight - 0.5
  }, options)
  document.addEventListener('visibilitychange', () => reel.tick(performance.now(), true), options)
  still.addEventListener('change', () => {
    reel.pause(still.matches)
    announce()
  }, options)
  let last = -100
  renderer.setAnimationLoop((t) => {
    if (!m) return
    const hidden = document.hidden || surface.blocked?.()
    if (reel.tick(t, hidden || down)) change()
    const idle = still.matches && !down && t - changeAt > 1000
    const fps = idle ? 8 : mobile.matches || short.matches ? 30 : 60
    if (hidden || t - last < 1000 / fps - 1) return
    last = t
    frame(t)
  })
  return { mount, select, step: (direction) => select(view + direction), destroy }
}
