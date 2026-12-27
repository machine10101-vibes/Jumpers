import * as T from 'three'

// Start with the resolved, antialiased canvas. Blur only the bright pass at
// quarter resolution. The HUD is drawn separately and never goes through this.
export function lens(renderer) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null)
  quad.frustumCulled = false
  const size = new T.Vector2(),
    pixel = new T.Vector2()
  const targets = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { depthBuffer: false }))
  let source
  function pass(code) {
    return new T.ShaderMaterial({
      uniforms: {
        frame: { value: null },
        glare: { value: targets[0].texture },
        pixel: { value: pixel },
        axis: { value: new T.Vector2() },
        strength: { value: 1 },
      },
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
      varying vec2 v;
      uniform sampler2D frame,glare;
      uniform vec2 pixel,axis;
      uniform float strength;
      void main(){${code}}
      `,
    })
  }
  const isolate = pass(`
   vec3 sum=vec3(0.);
   for(int i=0;i<4;i++)for(int j=0;j<4;j++){
     vec3 c=texture2D(frame,v+(vec2(float(i),float(j))-1.5)*pixel).rgb;
     float peak=max(max(c.x,c.y),c.z);
     float hot=max(c.r,c.b);
     // Spare the green turf and leave some headroom in sunlit clouds.
     float gate=smoothstep(.84,1.,hot)*(.48+.52*smoothstep(.35,.94,peak-min(min(c.x,c.y),c.z)));
     sum+=c*c*gate;
   }
   gl_FragColor=vec4(sum/16.,1.);
  `)
  const blur = pass(`
   vec3 light=texture2D(frame,v).rgb*.19648;
   light+=.29691*(texture2D(frame,v+axis*1.41176).rgb+texture2D(frame,v-axis*1.41176).rgb);
   light+=.09447*(texture2D(frame,v+axis*3.29412).rgb+texture2D(frame,v-axis*3.29412).rgb);
   light+=.01038*(texture2D(frame,v+axis*5.17647).rgb+texture2D(frame,v-axis*5.17647).rgb);
   gl_FragColor=vec4(light,1.);
  `)
  const combine = pass(`
    vec3 c=texture2D(frame,v).rgb;
    vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
    vec3 surround=.25*(texture2D(frame,v+x).rgb+texture2D(frame,v-x).rgb+texture2D(frame,v+y).rgb+texture2D(frame,v-y).rgb);
    // Preserve thin geometry and avoid light outlines on silhouettes.
    vec3 contrast=abs(c-surround);
    vec3 sharp=mix(vec3(.39),vec3(.11),smoothstep(.04,.28,contrast));
    c+=clamp((c-surround)*sharp,vec3(-.041),vec3(.041));
    vec3 air=texture2D(glare,v).rgb;
    c+=air*strength*(1.-.78*c);
    float luma=dot(c,vec3(.23,.67,.10));
    c=mix(vec3(luma),c,1.054);
    c+=.031*(smoothstep(.2,.85,c)-.38);
    c+=vec3(.008,.014,.036)*(1.-smoothstep(.0,.4,luma));
    c*=1.-.18*smoothstep(.26,.75,length(v-.5));
    gl_FragColor=vec4(c,1.);
  `)
  function run(mat, input, output) {
    mat.uniforms.frame.value = input
    quad.material = mat
    renderer.setRenderTarget(output)
    renderer.render(quad, cam)
  }
  return function finish(stage) {
    renderer.getDrawingBufferSize(size)
    if (!size.x || !size.y) return
    if (source?.image.width !== size.x || source.image.height !== size.y) {
      source?.dispose()
      source = new T.FramebufferTexture(size.x, size.y)
      pixel.set(1 / size.x, 1 / size.y)
      for (const target of targets) target.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
    }
    renderer.copyFramebufferToTexture(source)
    const [a, b] = targets,
      axis = blur.uniforms.axis.value
    run(isolate, source, a)
    const radius = Math.max(0.75, Math.min(size.x, size.y) / 856)
    axis.set(radius / a.width, 0)
    run(blur, a.texture, b)
    axis.set(0, radius / a.height)
    run(blur, b.texture, a)
    combine.uniforms.strength.value = [0.4, 0.38, 0.68, 1.34, 0.69, 1.03][stage] ?? 0.64
    run(combine, source, null)
  }
}
