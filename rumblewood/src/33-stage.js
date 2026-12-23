// Renderer ownership: quality tiers, render resolution, the HDR post-processing chain, GPU timing and the light rig.
const QUALITY = {
  low: { shadow: 1024, fx: 0.55, bloom: 3, ao: 0, msaa: 2, aniso: 2, blur: 1.2 },
  medium: { shadow: 2048, fx: 0.8, bloom: 4, ao: 0, msaa: 4, aniso: 4, blur: 1.6 },
  high: { shadow: 3072, fx: 1, bloom: 5, ao: 8, msaa: 4, aniso: 8, blur: 2 },
  ultra: { shadow: 4096, fx: 1.2, bloom: 6, ao: 12, msaa: 8, aniso: 16, blur: 2.4 },
};
/** What each quality preset switches on; every value can still be changed on its own afterwards. */
const PRESET = { low: { shadows: false, particles: 'low', aa: false }, medium: { shadows: true, particles: 'medium', aa: true }, high: { shadows: true, particles: 'high', aa: true }, ultra: { shadows: true, particles: 'high', aa: true } };
const RESOLUTIONS = { 720: [1280, 720], 900: [1600, 900], 1080: [1920, 1080] };
const PARTICLES = { low: 0.45, medium: 0.8, high: 1.15 };

const PASS_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const passMat = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, defines, vertexShader: PASS_VS, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, depthTest: false, depthWrite: false });
const val = v => ({ value: v });

/**
 * Scene -> multisampled half-float target -> ambient occlusion -> bloom pyramid -> grade -> canvas.
 * Everything lit above 1.0 (bulbs, fire, muzzle flashes, spells) blooms; snow and characters stay crisp.
 */
class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.chain = [];
    const gl = r.getContext(); this.type = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType; this.maxSamples = gl.getParameter(gl.MAX_SAMPLES);
    this.pre = passMat({ t: val(null), px: val(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px;
      vec3 hot(vec2 u){ vec3 c = min(texture2D(t, u).rgb, vec3(14.)); float l = max(c.r, max(c.g, c.b)), k = smoothstep(.98, 1.7, l); return c*k/(1.+l*.22); }
      void main(){ gl_FragColor = vec4((hot(vUv+px*vec2(-.75,-.75))+hot(vUv+px*vec2(.75,-.75))+hot(vUv+px*vec2(-.75,.75))+hot(vUv+px*vec2(.75,.75)))*.25, 1.); }`);
    this.down = passMat({ t: val(null), px: val(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor = vec4((texture2D(t,vUv).rgb*4.+texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb)*.125, 1.); }`);
    this.up = passMat({ t: val(null), px: val(new THREE.Vector2()), k: val(1) }, `uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t,vUv+vec2(-px.x*2.,0.)).rgb+texture2D(t,vUv+vec2(px.x*2.,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y*2.)).rgb+texture2D(t,vUv+vec2(0.,-px.y*2.)).rgb+(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb)*2.; gl_FragColor = vec4(c*k/12., 1.); }`);
    Object.assign(this.up, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    const P = this.proj = { tDepth: val(null), uInv: val(new THREE.Vector4()), uNF: val(new THREE.Vector2(1, 260)), px: val(new THREE.Vector2()) };
    const VIEW = /* glsl */`uniform sampler2D tDepth; uniform vec4 uInv; uniform vec2 uNF, px;
      float lin(vec2 u){ float z = texture2D(tDepth, u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
      vec3 vp(vec2 u){ float z = lin(u); return vec3((u*2.-1.+uInv.zw)*uInv.xy*z, -z); }`;
    this.ao = passMat({ ...P }, /* glsl */`${VIEW}
      void main(){ vec3 p = vp(vUv);
        vec3 r = vp(vUv+vec2(px.x,0.))-p, l = p-vp(vUv-vec2(px.x,0.)), t = vp(vUv+vec2(0.,px.y))-p, b = p-vp(vUv-vec2(0.,px.y));
        vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(t.z)<abs(b.z)?t:b));
        const float R = 1.15; vec2 rs = R/(uInv.xy*-p.z*2.); rs = min(rs, vec2(.12)); vec2 g = mod(gl_FragCoord.xy, 4.); float a0 = (mod(g.x*2.+g.y*3., 4.)*4.+mod(g.y*2.+g.x, 4.))/16.*6.2831853, occ = 0.;
        for (int i = 0; i < AO_N; i++) { float f = (float(i)+.5)/float(AO_N), a = a0+f*6.2831853*3.236; vec3 v = vp(vUv+vec2(cos(a), sin(a))*rs*f)-p; float d2 = dot(v, v); occ += max(0., dot(v, n)-.035*-p.z*.06-.02)/(d2+.02)*smoothstep(R*R*1.4, 0., d2)*sqrt(d2); }
        gl_FragColor = vec4(clamp(1.-occ/float(AO_N)*2.1, 0., 1.), fract(-p.z*.25), floor(-p.z*.25)/64., 1.); }`, { AO_N: 8 });
    this.aoBlur = passMat({ t: val(null), px: val(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px; float z(vec4 c){ return (c.g+c.b*64.)*4.; }
      void main(){ vec4 c = texture2D(t, vUv); float z0 = z(c), s = c.r, w = 1.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec4 q = texture2D(t, vUv+(vec2(float(x), float(y))+.5)*px); float k = max(0., 1.-abs(z(q)-z0)*1.6); s += q.r*k; w += k; } gl_FragColor = vec4(s/w); }`);
    this.out = passMat({ tScene: val(null), tBloom: val(null), tAO: val(null), px: val(new THREE.Vector2()), uSharp: val(0.25), uBloom: val(0.62), uAO: val(0), uExp: val(1), uTime: U.uTime, uShade: val(new THREE.Vector3(1, 1, 1)), uLight: val(new THREE.Vector3(1, 1, 1)), uSat: val(1.08), uVig: val(0.3), uDesat: val(0) }, /* glsl */`
      uniform sampler2D tScene, tBloom, tAO; uniform vec2 px; uniform float uSharp, uBloom, uAO, uExp, uTime, uSat, uVig, uDesat; uniform vec3 uShade, uLight; ${GLSL_IGN}
      vec3 tone(vec3 c){ float p = max(c.r, max(c.g, c.b)); if (p < .74) return c; float q = 1.-.0676/(p+.26-.74); c *= q/p; return mix(vec3(q), c, 1./(.16*(p-q)+1.)); }
      vec3 enc(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4))-.055, step(vec3(.0031308), c)); }
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb;
        if (uSharp > 0.) { vec3 a = texture2D(tScene, vUv+vec2(px.x,0.)).rgb, b = texture2D(tScene, vUv-vec2(px.x,0.)).rgb, d = texture2D(tScene, vUv+vec2(0.,px.y)).rgb, e = texture2D(tScene, vUv-vec2(0.,px.y)).rgb;
          vec3 lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e))); c = clamp(c+(c*4.-a-b-d-e)*uSharp, lo, hi); }
        if (uAO > 0.) { float o = mix(1., texture2D(tAO, vUv).r, uAO*(1.-smoothstep(.8, 1.6, max(c.r, max(c.g, c.b))))); c *= mix(vec3(.2,.25,.42), vec3(1.), o); }
        c += texture2D(tBloom, vUv).rgb*uBloom; c = enc(tone(c*uExp));
        float l = dot(c, vec3(.3,.59,.11)); c *= mix(uShade, uLight, smoothstep(.12, .88, l)); c = mix(vec3(l), c, uSat*(1.-uDesat)); c = mix(c, c*c*(3.-2.*c), .22);
        vec2 q = vUv-.5; float v = dot(q, q); c *= 1.-smoothstep(.12, .62, v)*uVig; c += (ign(gl_FragCoord.xy+fract(uTime*7.)*37.)-.5)/255.; gl_FragColor = vec4(c, 1.); }`);
  }
  target(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: this.type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); }
  free() { for (const t of [this.main, this.aoA, this.aoB, ...this.chain]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } this.main = this.aoA = this.aoB = null; this.chain = []; }
  size(w, h, { samples, bloom, ao }) {
    const key = [w, h, samples, bloom, ao].join(); if (key === this.key) return; this.key = key; this.free(); this.w = w; this.h = h;
    this.main = this.target(w, h, { depthBuffer: true, samples: Math.min(samples, this.maxSamples) });
    if (ao) { const d = this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.format = THREE.DepthFormat; d.minFilter = d.magFilter = THREE.NearestFilter; const o = { type: THREE.UnsignedByteType }; this.aoA = this.target(w >> 1, h >> 1, { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.aoB = this.target(w >> 1, h >> 1, o); if (this.ao.defines.AO_N !== ao) { this.ao.defines.AO_N = ao; this.ao.needsUpdate = true; } }
    let a = w >> 1, b = h >> 1; for (let i = 0; i < bloom && a > 6 && b > 6; i++) { this.chain.push(this.target(a, b)); a >>= 1; b >>= 1; }
  }
  pass(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r, C = this.chain, O = this.out.uniforms, clear = r.autoClear; r.setRenderTarget(this.main); r.render(scene, cam);
    r.shadowMap.autoUpdate = false; r.autoClear = false;
    if (this.aoA) { const e = cam.projectionMatrix.elements; this.proj.tDepth.value = this.main.depthTexture; this.proj.uInv.value.set(1 / e[0], 1 / e[5], e[8], e[9]); this.proj.uNF.value.set(cam.near, cam.far); this.proj.px.value.set(1 / this.w, 1 / this.h); this.pass(this.ao, this.aoA); this.aoBlur.uniforms.t.value = this.aoA.texture; this.aoBlur.uniforms.px.value.set(2 / this.w, 2 / this.h); this.pass(this.aoBlur, this.aoB); O.tAO.value = this.aoB.texture; }
    this.pre.uniforms.t.value = this.main.texture; this.pre.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.pre, C[0]);
    for (let i = 1; i < C.length; i++) { this.down.uniforms.t.value = C[i - 1].texture; this.down.uniforms.px.value.set(1 / C[i - 1].width, 1 / C[i - 1].height); this.pass(this.down, C[i]); }
    for (let i = C.length - 1; i > 0; i--) { this.up.uniforms.t.value = C[i].texture; this.up.uniforms.px.value.set(0.5 / C[i].width, 0.5 / C[i].height); this.up.uniforms.k.value = 0.82; this.pass(this.up, C[i - 1]); }
    O.tScene.value = this.main.texture; O.tBloom.value = C[0].texture; O.px.value.set(1 / this.w, 1 / this.h); O.uAO.value = this.aoA ? 0.95 : 0; this.pass(this.out, null);
    r.autoClear = clear; r.shadowMap.autoUpdate = true;
  }
}

/** Measures how long the graphics card spends on a frame, when the browser exposes it. */
class GpuTimer {
  constructor(gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.q = []; this.free = []; this.ms = 0; this.on = null; }
  begin() { if (!this.ext || this.q.length > 5) return; const g = this.gl; this.on = this.free.pop() || g.createQuery(); g.beginQuery(this.ext.TIME_ELAPSED_EXT, this.on); }
  end() { if (!this.on) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.q.push(this.on); this.on = null; }
  poll() { const g = this.gl; if (!this.ext) return; if (g.getParameter(this.ext.GPU_DISJOINT_EXT)) { this.free.push(...this.q); this.q.length = 0; return; } while (this.q.length && g.getQueryParameter(this.q[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.q.shift(); this.ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.free.push(q); } }
}

class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.SRGBColorSpace; r.info.autoReset = false; r.setPixelRatio(1);
    const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); this.maxAniso = r.capabilities.getMaxAnisotropy(); this.timer = new GpuTimer(gl);
    this.post = new Post(r); this.autoK = 1; this.s = { res: 1080, scale: 100, shadows: true, particles: 'high', aa: true }; this.info = { calls: 0, tris: 0, programs: 0, textures: 0, geometries: 0 }; this.setQuality('high'); this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.post.key = ''; this.resize(); });
  }
  /** Friendly name of the graphics chip the browser picked. */
  get gpuName() { const m = this.gpu.match(/ANGLE \([^,]+, ([^,(]+)/); return (m ? m[1] : this.gpu).replace(/\s*(Direct3D|OpenGL|Vulkan|\/PCIe|Laptop GPU\/PCIe).*$/i, x => /Laptop/.test(x) ? ' Laptop GPU' : '').trim() || 'Unknown'; }
  get integrated() { return /Intel|Radeon(\(TM\)|™)? (Graphics|Vega|\d{3}M)|Vega \d/i.test(this.gpu) && !/Arc|Radeon RX/i.test(this.gpu); }
  get software() { return /SwiftShader|llvmpipe|Basic Render/i.test(this.gpu); }
  /** Guess a starting tier from the graphics chip; the governor in Game adjusts the render scale from there. */
  guess() { const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4; if (this.software) return 'low'; if (/RTX (20[56]0|[345]050)/i.test(this.gpu)) return 'high'; if (/RTX|Radeon RX|Arc\b|Apple M\d/i.test(this.gpu)) return 'ultra'; if (touch) return cores >= 6 ? 'medium' : 'low'; if (/GTX|Quadro/i.test(this.gpu)) return 'high'; return this.integrated || cores < 6 ? 'medium' : 'high'; }
  setQuality(q) { this.q = QUALITY[q] ? q : 'medium'; this.o = QUALITY[this.q]; setPropDetail(this.q); }
  /** Applies saved graphics options. Returns true when the world has to be rebuilt to show the change fully. */
  configure(s) {
    const q = s.quality === 'auto' ? this.guess() : s.quality, was = this.q, P = PRESET[q] || PRESET.high, auto = s.quality === 'auto', touch = matchMedia('(pointer: coarse)').matches; this.setQuality(q); this.autoK = 1;
    this.s = { res: s.res || (touch || q === 'low' ? 720 : 1080), scale: s.scale || 100, shadows: auto ? P.shadows || q !== 'low' : s.shadows, particles: auto ? P.particles : s.particles, aa: auto ? P.aa : s.aa }; this.resize(); return was !== this.q;
  }
  get fx() { return PARTICLES[this.s.particles] || 1; }
  get shadowSize() { return this.o.shadow; }
  resize() {
    const w = this.w = Math.max(1, innerWidth), h = this.h = Math.max(1, innerHeight), d = devicePixelRatio || 1, R = RESOLUTIONS[this.s.res] || RESOLUTIONS[1080]; let k = Math.sqrt(R[0] * R[1] / (w * h * d * d)); if (Math.abs(k - 1) < 0.12) k = 1; // close enough: map 1:1 to screen pixels
    this.outW = Math.round(w * d * k); this.outH = Math.round(h * d * k); this.aspect = w / h; if (this.canvas.width !== this.outW || this.canvas.height !== this.outH) this.r.setSize(this.outW, this.outH, false);
    const z = this.s.scale / 100 * this.autoK, lim = Math.min(1, 6000 / (Math.max(this.outW, this.outH) * z)); this.rw = Math.max(2, Math.round(this.outW * z * lim)); this.rh = Math.max(2, Math.round(this.outH * z * lim));
    this.post.size(this.rw, this.rh, { samples: this.s.aa ? this.o.msaa : 0, bloom: this.o.bloom, ao: this.o.ao }); this.post.out.uniforms.uSharp.value = this.rw < this.outW ? 0.32 : 0.14;
  }
  /** Compiles every material in the scene, hidden objects included, so nothing has to be built in the middle of a fight. */
  async warm(scene, cam) { const r = this.r; if (!r.compileAsync || this.lost) return; try { r.setRenderTarget(this.post.main); const job = r.extensions.has('KHR_parallel_shader_compile') ? r.compileAsync(scene, cam) : r.compile(scene, cam); r.setRenderTarget(null); await Promise.race([job, wait(6000)]); } catch { r.setRenderTarget(null); } }
  render(scene, cam) {
    if (this.lost) return; const I = this.r.info; I.reset(); this.timer.poll(); this.timer.begin(); this.post.render(scene, cam); this.timer.end(); const i = this.info; i.calls = I.render.calls; i.tris = I.render.triangles; i.textures = I.memory.textures; i.geometries = I.memory.geometries; i.programs = I.programs ? I.programs.length : 0;
  }
}
/** Sun with a texel-snapped shadow box that follows the action, plus sky/ground bounce. */
class LightRig {
  constructor(scene, stage, ext = 24) {
    this.sun = new THREE.DirectionalLight(0xfff0d0, 3.3); this.hemi = new THREE.HemisphereLight(0xbfdcff, 0x7a8a4a, 1.5); this.sun.castShadow = stage.s.shadows; this.scene = scene; this.setMap(stage.o.shadow);
    this.sun.shadow.normalBias = 0.07; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = stage.o.blur; this.ext(ext); scene.add(this.sun, this.sun.target, this.hemi);
    this.rx = new V3(0, 1, 0).cross(SUN_DIR).normalize(); this.ry = new V3().crossVectors(SUN_DIR, this.rx);
  }
  apply(stage) { this.sun.castShadow = stage.s.shadows; this.sun.shadow.radius = stage.o.blur; this.setMap(stage.o.shadow); }
  ext(e) { this.e = e; const c = this.sun.shadow.camera; Object.assign(c, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 160 }); c.updateProjectionMatrix(); }
  setMap(n) { const s = this.sun.shadow; if (s.mapSize.x === n) return; s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } }
  follow(x, z) {
    const t = this.sun.shadow.mapSize.x, k = this.e * 2 / t, p = _v.set(x, 0, z), a = Math.round(p.dot(this.rx) / k) * k, b = Math.round(p.dot(this.ry) / k) * k, c = p.dot(SUN_DIR);
    this.sun.target.position.copy(this.rx).multiplyScalar(a).addScaledVector(this.ry, b).addScaledVector(SUN_DIR, c); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_DIR, 80); this.sun.target.updateMatrixWorld();
  }
}
/** Points shared uniforms at the camera about to render. */
function syncCamera(cam, focus) {
  cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); U.uSunV.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse); U.uCam.value.copy(cam.position);
  if (focus) { U.uFocus.value.set(focus.x, 0.8, focus.z).applyMatrix4(cam.matrixWorldInverse); U.uFocusOn.value = 1; } else U.uFocusOn.value = 0;
}
