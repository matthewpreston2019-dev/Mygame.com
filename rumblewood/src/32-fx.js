// Effects: a stateless GPU particle pool, immediate-mode marks (tracers, telegraphs, pools), screen shake,
// ambient life, and the 2D overlay for damage numbers and health bars.
const TILE = { soft: 0, smoke: 1, spark: 2, leaf: 3, ring: 4, star: 5, feather: 6, splat: 7, flash: 8, streak: 9, shock: 10, scorch: 11, chunk: 12, slash: 13, bubble: 14, plus: 15, flake: 16, paw: 17, ribbon: 18, flare: 19, drift: 20 };
const ADD = 32;   // added to a tile index: draw the quad as light
const FXM = { sprite: 0, ground: 1, stretch: 2, beam: 3 };

/** 8x4 sprite sheet, drawn here so no image files are needed. */
function fxAtlas() {
  const T = 128, Z = 1.5, cv = document.createElement('canvas'); cv.width = T * 8 * Z; cv.height = T * 4 * Z; const c = cv.getContext('2d'), rng = makeRng(31);
  const tile = (i, fn) => { c.save(); c.scale(Z, Z); c.translate((i % 8) * T + T / 2, Math.floor(i / 8) * T + T / 2); c.beginPath(); c.rect(-T / 2 + 2, -T / 2 + 2, T - 4, T - 4); c.clip(); fn(); c.restore(); };
  const rad = (r, stops) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`); return g; };
  const disc = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  tile(TILE.soft, () => { c.fillStyle = rad(60, [[0, 1], [0.25, 0.7], [0.6, 0.18], [1, 0]]); c.fillRect(-64, -64, 128, 128); });
  tile(TILE.smoke, () => { for (const [x, y, r, v] of [[-14, 10, 34, 205], [16, 12, 32, 215], [0, -14, 36, 235], [20, -10, 24, 245], [-20, -8, 26, 235], [-4, -20, 22, 255]]) { const g = c.createRadialGradient(x, y - r * 0.2, 0, x, y, r); g.addColorStop(0, `rgba(${v},${v},${v},1)`); g.addColorStop(0.72, `rgba(${v},${v},${v},.95)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; disc(x, y, r); } });
  tile(TILE.spark, () => { c.scale(0.16, 1); c.fillStyle = rad(58, [[0, 1], [0.4, 0.9], [1, 0]]); disc(0, 0, 58); });
  tile(TILE.leaf, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -52); c.bezierCurveTo(38, -26, 34, 26, 0, 50); c.bezierCurveTo(-34, 26, -38, -26, 0, -52); c.fill(); c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.moveTo(0, -52); c.bezierCurveTo(-38, -26, -34, 26, 0, 50); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, 58); c.stroke(); });
  tile(TILE.ring, () => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.shadowColor = '#fff'; c.shadowBlur = 5; c.beginPath(); c.arc(0, 0, 54, 0, TAU); c.stroke(); });
  tile(TILE.star, () => { c.fillStyle = rad(58, [[0, 1], [0.5, 0.95], [1, 0.5]]); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 13 : 58; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); });
  tile(TILE.feather, () => { c.rotate(0.12); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(24, -36, 22, 20, 3, 42); c.lineTo(-3, 42); c.bezierCurveTo(-22, 20, -24, -36, 0, -56); c.fill(); c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -46); c.lineTo(0, 58); for (let i = 0; i < 5; i++) { c.moveTo(0, -26 + i * 14); c.lineTo(i % 2 ? 18 : -18, -38 + i * 14); } c.stroke(); });
  tile(TILE.splat, () => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 38 + Math.sin(a * 5 + 1) * 6 + Math.sin(a * 9) * 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); for (let i = 0; i < 9; i++) { const a = rng() * TAU, r = 46 + rng() * 9; disc(Math.cos(a) * r, Math.sin(a) * r, 2.5 + rng() * 4.5); } c.fillStyle = 'rgba(0,0,0,.1)'; disc(4, 6, 27); c.fillStyle = '#fff'; disc(-2, 0, 25); });
  tile(TILE.flash, () => { c.fillStyle = rad(60, [[0, 1], [0.55, 0.95], [1, 0.1]]); c.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = i % 2 ? 20 : 40 + (i * 7 % 5) * 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.fillStyle = rad(34, [[0, 1], [0.6, 0.8], [1, 0]]); disc(0, 0, 34); });
  tile(TILE.streak, () => { for (let y = -62; y < 62; y++) { const k = (62 - y) / 124; const g = c.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${k ** 1.6})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-30, y, 60, 1.5); } });
  tile(TILE.shock, () => { c.fillStyle = rad(61, [[0, 0], [0.55, 0.02], [0.8, 0.35], [0.94, 1], [1, 0]]); disc(0, 0, 61); });
  tile(TILE.scorch, () => { c.fillStyle = rad(46, [[0, 0.95], [0.55, 0.75], [1, 0]]); disc(0, 0, 46); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rng() * 0.3, r = 44 + rng() * 16, w = 0.05 + rng() * 0.08; const g = c.createRadialGradient(0, 0, 10, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - w) * r, Math.sin(a - w) * r); c.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); c.fill(); } });
  tile(TILE.chunk, () => { c.fillStyle = '#fff'; c.beginPath(); for (const [x, y] of [[-34, -20], [6, -40], [38, -10], [26, 30], [-16, 36], [-40, 12]]) c.lineTo(x, y); c.fill(); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); for (const [x, y] of [[-40, 12], [-4, 2], [38, -10], [26, 30], [-16, 36]]) c.lineTo(x, y); c.fill(); });
  tile(TILE.slash, () => { c.translate(0, 18); for (let i = 0; i < 26; i++) { const k = i / 25; c.strokeStyle = `rgba(255,255,255,${0.09 + k * 0.16})`; c.lineWidth = lerp(26, 3, k); c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, lerp(50, 62, k), -Math.PI * 0.97 + k * 0.15, -Math.PI * 0.03 - k * 0.15); c.stroke(); } });
  tile(TILE.bubble, () => { c.fillStyle = 'rgba(255,255,255,.55)'; disc(0, 0, 46); c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 45, 0, TAU); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-15, -18, 13, 8, -0.7, 0, TAU); c.fill(); });
  tile(TILE.plus, () => { c.fillStyle = '#fff'; for (const [w, h] of [[24, 84], [84, 24]]) { c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 9); c.fill(); } });
  tile(TILE.flake, () => { c.strokeStyle = '#fff'; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i / 6 * TAU); c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -54); c.stroke(); c.lineWidth = 4.5; c.beginPath(); for (const [y, l] of [[-20, 11], [-34, 14], [-46, 8]]) { c.moveTo(0, y); c.lineTo(l, y - l * 0.8); c.moveTo(0, y); c.lineTo(-l, y - l * 0.8); } c.stroke(); c.restore(); } c.fillStyle = rad(26, [[0, 0.9], [1, 0]]); disc(0, 0, 26); });
  tile(TILE.paw, () => { c.fillStyle = rad(60, [[0, 1], [0.8, 0.95], [1, 0.7]]); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(20, -4, 32, 18, 26, 34); c.bezierCurveTo(20, 48, 8, 38, 0, 39); c.bezierCurveTo(-8, 38, -20, 48, -26, 34); c.bezierCurveTo(-32, 18, -20, -4, 0, 0); c.fill(); for (const [x, y, r] of [[-29, -6, 9.5], [-12, -25, 10.5], [12, -25, 10.5], [29, -6, 9.5]]) { c.beginPath(); c.ellipse(x, y, r * 0.85, r * 1.25, x * 0.012, 0, TAU); c.fill(); } });
  tile(TILE.ribbon, () => { c.strokeStyle = '#fff'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(-40, 28); c.bezierCurveTo(-44, -44, 4, -40, 0, 0); c.bezierCurveTo(-4, 40, 44, 44, 40, -28); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 5; c.beginPath(); c.moveTo(-34, 28); c.bezierCurveTo(-38, -36, 8, -34, 5, 0); c.stroke(); });
  tile(TILE.flare, () => { c.fillStyle = rad(34, [[0, 1], [0.3, 0.5], [1, 0]]); disc(0, 0, 34); for (const [r, w] of [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.5], [-Math.PI / 4, 0.5]]) { c.save(); c.rotate(r); c.scale(0.055, w); c.fillStyle = rad(60, [[0, 1], [0.35, 0.55], [1, 0]]); disc(0, 0, 60); c.restore(); } });
  tile(TILE.drift, () => { for (let i = 0; i < 26; i++) { const x = (rng() - 0.5) * 84, y = (rng() - 0.5) * 34, r = 9 + rng() * 17, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; disc(x, y, r); } });
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

function fxMaterial(map) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: U.uTime, uDay: U.uDay, map: { value: map } },
    vertexShader: /* glsl */`
      attribute vec4 aP, aV, aS, aC, aE; uniform float uTime; varying vec2 vU; varying vec4 vC; varying float vAdd;
      void main(){
        float life = aV.w, age = uTime-aP.w, t = age/max(life,1e-4); bool st = life < 0.;
        if (life == 0. || (!st && (t < 0. || t > 1.))) { gl_Position = vec4(2.,2.,2.,1.); return; }
        if (st) { t = 0.; age = 0.; }
        vec3 p = aP.xyz, v = aV.xyz, vel = v; float mode = aE.y, drag = aE.w, tile = mod(aE.x,32.); vAdd = step(31.5, aE.x);
        if (mode < 2.5) { float k = drag > .01 ? (1.-exp(-drag*age))/drag : age; p += v*k; vel = v*exp(-drag*age); p.y -= .5*aE.z*age*age; vel.y -= aE.z*age; if (aE.z > .01) p.y = max(p.y, .06); }
        float sz = st ? aS.x : mix(aS.x, aS.y, 1.-(1.-t)*(1.-t)), r = aS.z + (st ? 0. : aS.w*age);
        vec2 q = position.xy; vec4 mv;
        if (mode < .5) { float c = cos(r), s = sin(r); mv = viewMatrix*vec4(p,1.); mv.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c)*sz; }
        else if (mode < 1.5) { float c = cos(r), s = sin(r); float sy = st ? aS.y : sz; p.xz += vec2(c,-s)*q.x*sz + vec2(s,c)*q.y*sy; mv = viewMatrix*vec4(p,1.); }
        else if (mode < 2.5) { vec2 a = (viewMatrix*vec4(vel,0.)).xy; float l = length(a); vec2 d = l > 1e-3 ? a/l : vec2(0.,1.); mv = viewMatrix*vec4(p,1.); mv.xy += d*q.y*sz*(1.+l*.16) + vec2(-d.y,d.x)*q.x*sz; }
        else { vec4 a = viewMatrix*vec4(p,1.), b = viewMatrix*vec4(p+v,1.); vec2 d = normalize(b.xy-a.xy+vec2(1e-5,0.)); mv = mix(a,b,q.y+.5); mv.xy += vec2(-d.y,d.x)*q.x*sz; }
        vC = aC; vC.a *= st ? 1. : smoothstep(1., .4, t);
        vU = (vec2(mod(tile,8.), floor(tile*.125)) + vec2(q.x+.5, .5-q.y))*vec2(.125,.25);
        gl_Position = projectionMatrix*mv;
        // Big billboards are depth-tested as if they stood nearer, so the ground does not slice them along a straight line.
        if (mode < .5 && sz > .9) { vec4 n = projectionMatrix*vec4(mv.xy, min(mv.z + sz*.7, -1.), 1.); gl_Position.z = n.z/n.w*gl_Position.w; }
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec3 uDay; varying vec2 vU; varying vec4 vC; varying float vAdd;
      void main(){ vec4 t = texture2D(map, vU); float a = t.a*vC.a; if (a < .004) discard;
        gl_FragColor = vec4(vC.rgb*t.rgb, 1.); if (vAdd < .5) gl_FragColor.rgb *= mix(vec3(1.), uDay, .75);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb*a, a*(1.-vAdd)); }`,
  });
}

/** Instanced quads. Used as a ring buffer (particles) or refilled every frame (marks). */
class QuadPool {
  constructor(n, mat, order) {
    this.n = n; this.i = 0; const g = this.geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', q.attributes.position); g.setIndex(q.index);
    this.a = {}; for (const k of ['aP', 'aV', 'aS', 'aC', 'aE']) { const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); this.a[k] = at; }
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; this.lo = n; this.hi = 0; this.wrapped = false;
  }
  put(x, y, z, vx, vy, vz, life, s0, s1, rot, spin, col, alpha, tile, mode, grav, drag) {
    const i = this.i, k = i * 4, { aP, aV, aS, aC, aE } = this.a;
    aP.array[k] = x; aP.array[k + 1] = y; aP.array[k + 2] = z; aP.array[k + 3] = U.uTime.value; aV.array[k] = vx; aV.array[k + 1] = vy; aV.array[k + 2] = vz; aV.array[k + 3] = life;
    aS.array[k] = s0; aS.array[k + 1] = s1; aS.array[k + 2] = rot; aS.array[k + 3] = spin; aC.array[k] = col[0]; aC.array[k + 1] = col[1]; aC.array[k + 2] = col[2]; aC.array[k + 3] = alpha; aE.array[k] = tile; aE.array[k + 1] = mode; aE.array[k + 2] = grav; aE.array[k + 3] = drag;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (++this.i >= this.n) { this.i = 0; this.wrapped = true; }
  }
  flush() {
    this.geo.instanceCount = this.wrapped ? this.n : this.i; if (this.lo > this.hi) return;
    for (const k in this.a) { const at = this.a[k]; at.clearUpdateRanges(); at.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); at.needsUpdate = true; } this.lo = this.n; this.hi = 0;
  }
  reset() { this.i = 0; this.wrapped = false; this.lo = this.n; this.hi = 0; }
}

const C_ = Object.fromEntries(Object.entries({ white: '#ffffff', fire: '#ff8a1e', ember: '#ffcf4a', red: '#ff3b2f', smoke: '#6a6b7c', dust: '#e6eef8', snow: '#eaf6ff', ice: '#8fe0ff', slime: '#63e03c', toxic: '#b7ff4a', gold: '#ffc02e', honey: '#ffb01f', heal: '#6dff9a', violet: '#b06bff', storm: '#c84bff', pink: '#ff7fae', water: '#d6f3ff', wood: '#a86b3c', ink: '#171019', gourd: '#ff8a1e', sky: '#5fd6e8', leaf: '#7cc142' }).map(([k, v]) => [k, hexLin(v)]));
const hot = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

class FX {
  constructor(scene) {
    this.scene = scene; const mat = fxMaterial(fxAtlas()); this.mat = mat; this.trauma = 0; this.shakeK = 1; this.sx = this.sy = 0; this.view = { x: 0, z: 0, r: 26 }; this.detail = 1; this.amb = 0; this.t = 0;
    this.prints = new QuadPool(1300, mat, 1); this.printN = 0; scene.add(this.prints.mesh); this.decals = new QuadPool(160, mat, 2); this.marks = new QuadPool(700, mat, 3); this.parts = new QuadPool(5000, mat, 4); for (const p of [this.decals, this.marks, this.parts]) scene.add(p.mesh);
  }
  clear() { for (const p of [this.prints, this.decals, this.marks, this.parts]) { p.reset(); p.geo.instanceCount = 0; p.a.aV.array.fill(0); for (const k in p.a) { p.a[k].clearUpdateRanges(); p.a[k].needsUpdate = true; } } this.trauma = 0; }
  near(x, z, pad = 0) { return Math.abs(x - this.view.x) < this.view.r + pad && Math.abs(z - this.view.z) < this.view.r + pad; }
  /** One particle. add: glows. */
  p(o) { this.parts.put(o.x, o.y, o.z, o.vx || 0, o.vy || 0, o.vz || 0, o.life, o.s0, o.s1 ?? o.s0, o.rot ?? Math.random() * TAU, o.spin || 0, o.c, o.a ?? 1, o.tile + (o.add ? ADD : 0), o.mode || 0, o.g || 0, o.drag || 0); }
  /** A burst sharing one recipe; o.v = speed range, o.up = vertical range, dir/arc = cone. */
  burst(n, x, y, z, o) {
    n = Math.max(1, Math.round(n * this.detail));
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? Math.random() * TAU : o.dir + rand(-1, 1) * (o.arc || 0.4), v = rand(o.v[0], o.v[1]), c = Array.isArray(o.c[0]) ? pick(o.c) : o.c, r = o.r ? Math.sqrt(Math.random()) * o.r : 0, b = Math.random() * TAU;
      this.p({ x: x + Math.sin(b) * r, y: y + (o.h ? Math.random() * o.h : 0), z: z + Math.cos(b) * r, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: o.up ? rand(o.up[0], o.up[1]) : 0, life: rand(o.life[0], o.life[1]), s0: rand(o.s[0], o.s[1]), s1: (o.s1 ?? 0) * rand(0.8, 1.2), spin: o.spin ? rand(-o.spin, o.spin) : 0, c, a: o.a, tile: o.tile, add: o.add, mode: o.mode, g: o.g, drag: o.drag });
    }
  }
  /** Paw print pressed into the snow. */
  print(x, z, yaw, side, s) { this.prints.put(x + Math.cos(yaw) * side, 0.032 + (this.printN = (this.printN + 1) % 32) * 0.0006, z - Math.sin(yaw) * side, 0, 0, 0, 34, s, s, yaw + Math.PI, 0, [0.3, 0.4, 0.62], 0.46, TILE.paw, FXM.ground, 0, 0); }
  /** Camera-facing glint redrawn every frame. */
  sprite0(x, y, z, s, c, a) { this.marks.put(x, y, z, 0, 0, 0, -1, s, s, 0, 0, c, a, TILE.flare + ADD, FXM.sprite, 0, 0); }
  /** Expanding ring or flash lying on the ground. */
  ring(x, z, s0, s1, c, life = 0.4, a = 1, tile = TILE.shock, y = 0.12) { this.p({ x, y, z, life, s0, s1, c, a, tile, add: true, mode: FXM.ground, rot: 0 }); }
  glow(x, y, z, s, c, life = 0.16, a = 1) { if (s > 1.1) DynLights.add(x, y, z, Math.min(11, 1.6 + s * 1.7), hot(c, 0.62 * a), life * 1.5); this.p({ x, y, z, life, s0: s, s1: s * 0.7, c, a, tile: TILE.soft, add: true }); }
  decal(x, z, s, c, a, tile, life = 14, rot = Math.random() * TAU) { if (this.map && this.map.waterAt(x, z) > 0.02) return; this.decals.put(x, 0.045 + Math.random() * 0.02, z, 0, 0, 0, life, s, s, rot, 0, c, a, tile, FXM.ground, 0, 0); }
  // ---- immediate-mode marks, valid for one frame ----
  mark(x, z, w, h, rot, c, a, tile, add = true, y = 0.09) { this.marks.put(x, y, z, 0, 0, 0, -1, w, h, rot, 0, c, a, tile + (add ? ADD : 0), FXM.ground, 0, 0); }
  beam(x, y, z, dx, dy, dz, w, c, a = 1, tile = TILE.streak, add = true) { this.marks.put(x, y, z, dx, dy, dz, -1, w, w, 0, 0, c, a, tile + (add ? ADD : 0), FXM.beam, 0, 0); }
  sprite(x, y, z, s, rot, c, a, tile, add = true) { this.marks.put(x, y, z, 0, 0, 0, -1, s, s, rot, 0, c, a, tile + (add ? ADD : 0), FXM.sprite, 0, 0); }

  shake(k, x, z) { if (x !== undefined) k *= smooth(20, 4, hyp(x - this.view.x, z - this.view.z)); this.trauma = Math.min(1, Math.max(this.trauma, this.trauma * 0.6 + k)); }
  begin() { this.marks.reset(); }
  update(dt) {
    this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.9); const k = this.trauma ** 2 * this.shakeK, t = this.t * 31;
    this.sx = (noise2(t, 1) - 0.5) * 2 * k; this.sy = (noise2(1, t) - 0.5) * 2 * k; this.sr = (noise2(t, t) - 0.5) * k;
  }
  flush() { this.prints.flush(); this.decals.flush(); this.marks.flush(); this.parts.flush(); }

  // ---- recipes ------------------------------------------------------------------------------------------
  boom(x, z, r, kind) {
    const slime = kind === 'slime', ice = kind === 'ice', smoke = kind === 'smoke', c1 = slime ? C_.toxic : ice ? C_.ice : smoke ? C_.violet : C_.ember, c2 = slime ? C_.slime : ice ? C_.snow : smoke ? C_.violet : C_.fire;
    this.glow(x, 0.9, z, r * 2.6, hot(c1, 1.4), 0.2); this.p({ x, y: 0.8, z, life: 0.13, s0: r * 0.9, s1: r * 1.8, c: [1.6, 1.5, 1.3], a: 1, tile: TILE.flash, add: true });
    this.ring(x, z, r * 0.5, r * 2.25, hot(c2, 1.5), 0.38); this.ring(x, z, r * 0.3, r * 1.7, C_.white, 0.24, 0.6);
    this.burst(16, x, 0.6, z, { v: [r * 0.5, r * 2.2], up: [0.5, 5], life: [0.25, 0.55], s: [r * 0.24, r * 0.42], s1: r * 0.08, c: [hot(c1, 1.5), hot(c2, 1.4), hot(c2, 1)], tile: TILE.smoke, drag: 4, spin: 4, add: !ice });
    this.burst(14, x, 0.5, z, { v: [r * 0.4, r * 1.3], up: [1, 4], life: [0.6, 1.25], s: [r * 0.18, r * 0.3], s1: r * 0.62, c: ice ? C_.snow : slime ? hexLin('#3f8f2c') : smoke ? hexLin('#7a5f94') : [hexLin('#6b5a58'), hexLin('#8c7768')], a: ice ? 0.8 : 0.62, tile: TILE.smoke, drag: 3.5, spin: 1.5 });
    this.burst(12, x, 0.4, z, { v: [r * 0.6, r * 2], up: [2, 6], life: [0.5, 1], s: [0.2, 0.36], s1: 0.12, c: C_.snow, a: 0.9, tile: TILE.smoke, g: 11, drag: 1.4, spin: 3 }); this.burst(18, x, 0.5, z, { v: [4, 15], up: [2, 10], life: [0.35, 0.8], s: [0.1, 0.2], s1: 0.02, c: hot(c1, 1.8), tile: TILE.spark, mode: FXM.stretch, g: 17, drag: 1, add: true });
    if (!smoke) this.decal(x, z, r * 1.9, slime ? hexLin('#4a8f1f') : ice ? hexLin('#dff3ff') : C_.ink, slime ? 0.5 : 0.62, slime ? TILE.splat : TILE.scorch, 12);
  }
  chunks(x, y, z, c, n = 10, k = 1) { this.burst(n, x, y, z, { v: [1.5, 6 * k], up: [2.5, 7 * k], life: [0.5, 1.05], s: [0.13, 0.3], s1: 0.06, c, tile: TILE.chunk, g: 20, drag: 0.8, spin: 11, h: 0.4 }); }
  puff(x, z, c, n = 6, s = 0.5, v = 2) { this.burst(n, x, 0.15, z, { v: [v * 0.4, v], up: [0.3, 1.1], life: [0.35, 0.7], s: [s * 0.45, s * 0.7], s1: s * 1.5, c, a: 0.5, tile: TILE.smoke, drag: 4, spin: 1 }); }
  sparks(x, y, z, dir, c, n = 6, arc = 0.8, v = 9) { this.burst(n, x, y, z, { dir, arc, v: [v * 0.3, v], up: [0.5, 5], life: [0.14, 0.36], s: [0.09, 0.16], s1: 0.02, c, tile: TILE.spark, mode: FXM.stretch, g: 14, add: true }); }
  plusses(x, z, n = 7) { this.burst(n, x, 0.4, z, { v: [0.1, 0.8], up: [1.2, 2.6], life: [0.6, 1.1], s: [0.22, 0.34], s1: 0.1, c: C_.heal, tile: TILE.plus, r: 0.7, h: 0.8, drag: 0.8 }); }
  confetti(x, z) { this.burst(70, x, 1.2, z, { v: [1, 7], up: [6, 13], life: [1.6, 3], s: [0.16, 0.28], s1: 0.12, c: [C_.gold, C_.red, C_.sky, C_.heal, C_.violet, C_.pink], tile: TILE.chunk, g: 6, drag: 1.4, spin: 9 }); }
  lightning(x, z) {
    let px = x + rand(-1.5, 1.5), py = 15, pz = z - 3; for (let i = 0; i < 9; i++) { const k = (i + 1) / 9, nx = lerp(px, x, k) + rand(-1, 1) * (1 - k) * 1.6, ny = 15 * (1 - k), nz = lerp(pz, z, k) + rand(-1, 1) * (1 - k); for (const [w, c, l] of [[1.5, hot(C_.storm, 0.9), 0.24], [0.34, [2, 1.7, 2.2], 0.17]]) this.parts.put(px, py, pz, nx - px, ny - py, nz - pz, l, w, w * 0.3, 0, 0, c, 1, TILE.spark + ADD, FXM.beam, 0, 0); px = nx; py = ny; pz = nz; }
    this.glow(x, 1, z, 9, hot(C_.storm, 1.3), 0.26); this.ring(x, z, 1, 5.8, hot(C_.storm, 1.6), 0.4); this.sparks(x, 0.4, z, undefined, hot(C_.storm, 2), 16, 0.8, 13); this.decal(x, z, 4.2, C_.ink, 0.7, TILE.scorch, 12); this.puff(x, z, C_.smoke, 7, 1, 4);
  }

  /** Little things in the air on top of the snowfall: spindrift, ice glitter, sugar dust, aurora motes, and glints on lanterns. */
  ambient(dt, map, wv, rate = 1) {
    this.amb += dt * 13 * this.detail * rate; const V = this.view;
    while (this.amb > 1) {
      this.amb--; const x = V.x + rand(-19, 19), z = V.z + rand(-17, 13), sh = map.shore(x, z), b = sh < 0 ? -1 : map.biome(x, z), q = Math.random();
      if (q < 0.22 || b === BIOME.SNOW && q < 0.5) this.p({ x: x - 4, y: rand(0.15, 0.7), z, vx: rand(2.6, 5), vy: rand(0, 0.25), vz: rand(0.2, 1.1), life: rand(1.6, 2.8), s0: rand(1.2, 2.2), s1: rand(3, 4.6), c: C_.snow, a: b === BIOME.SNOW ? 0.3 : 0.17, tile: TILE.drift, spin: 0.15, rot: rand(-0.3, 0.3) });
      else if (b === BIOME.GLOW) this.p({ x, y: rand(0.3, 2.6), z, vx: rand(-0.4, 0.4), vy: rand(0.05, 0.4), vz: rand(-0.4, 0.4), life: rand(2.5, 5), s0: rand(0.14, 0.26), s1: 0.04, c: hot(pick([C_.toxic, C_.sky, C_.violet]), 1.7), a: 0.9, tile: TILE.soft, add: true });
      else if (b === BIOME.PINE && q < 0.5) this.p({ x, y: rand(3, 6), z, vx: rand(0.2, 1), vy: -rand(0.5, 0.9), vz: rand(-0.4, 0.4), life: rand(4, 6), s0: 0.15, s1: 0.11, c: hexLin(pick(['#3f8a63', '#c98f3e', '#2f6f52'])), tile: TILE.leaf, spin: rand(-2.5, 2.5) });
      else this.p({ x, y: rand(0.4, 2.8), z, vx: rand(0.1, 0.7), vy: rand(-0.3, 0.05), vz: rand(-0.3, 0.3), life: rand(1.6, 3.4), s0: rand(0.1, 0.2), s1: 0.03, c: hot(b === BIOME.DUNE ? C_.gold : C_.ice, 1.5), a: 0.8, tile: q < 0.7 ? TILE.star : TILE.flare, add: true, spin: rand(-2, 2) });
    }
    for (const l of wv.lamps) if (this.near(l.x, l.z)) this.sprite0(l.x, l.y, l.z, l.s * (0.94 + 0.06 * Math.sin(this.t * 5 + l.x)), l.c, 0.5 * U.uWarmK.value);
    for (const f of wv.fires) if (this.near(f.x, f.z)) { if (Math.random() < dt * 26) this.burst(1, f.x, 0.25, f.z, { v: [0, 0.4], up: [1.2, 2.4], life: [0.35, 0.7], s: [0.35, 0.6], s1: 0.08, c: [hot(C_.fire, 1.6), hot(C_.ember, 1.5)], tile: TILE.smoke, add: true, spin: 2, r: 0.16 }); if (Math.random() < dt * 5) this.burst(1, f.x, 1.2, f.z, { v: [0.1, 0.5], up: [1, 1.7], life: [1.6, 2.6], s: [0.3, 0.45], s1: 1.4, c: hexLin('#8b8791'), a: 0.24, tile: TILE.smoke, spin: 0.5 }); this.mark(f.x, f.z, 5.5, 5.5, 0, C_.fire, 0.16 + noise2(this.t * 7, f.x) * 0.1, TILE.soft); }
    for (const r of wv.roofs) if (r.k > 0.5 && this.near(r.smoke.x, r.smoke.z) && Math.random() < dt * 5) this.p({ x: r.smoke.x, y: r.smoke.y - 0.2, z: r.smoke.z, vx: rand(0.2, 0.7), vy: rand(0.8, 1.3), vz: rand(-0.15, 0.15), life: rand(2, 3.2), s0: 0.35, s1: 1.7, c: hexLin('#e9e6e2'), a: 0.36, tile: TILE.smoke, spin: 0.5 });
  }
}

/** Screen-space layer: crisp damage numbers, names and health bars over the 3D view. */
class Overlay {
  constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d'); this.nums = []; this.v = new V3(); }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = Math.min(dpr, 2); this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr); this.k = clamp(h / 820, 0.72, 1.35); }
  begin(cam) { this.cam = cam; const c = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
  at(x, y, z) { const v = this.v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, on: Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15 }; }
  /** Hits on one target within a moment merge into a single growing number, so shotguns read as one blow. */
  number(t, n, kind, y = 2.1) {
    const e = this.nums.find(q => q.t === t && q.kind === kind && q.age < 0.32); if (e) { e.n += n; e.age = Math.min(e.age, 0.05); e.pop = 1; return; }
    if (this.nums.length > 26) this.nums.shift(); this.nums.push({ t, n, kind, age: 0, x: t.x + rand(-0.35, 0.35), z: t.z, y, dx: rand(-20, 20), pop: 1 });
  }
  text(s, x, y, size, fill, line = 'rgba(12,20,18,.85)', lw = 0.22, font = 'Rammetto One') { const c = this.c; c.font = `${size}px "${font}", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * lw; c.strokeStyle = line; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y); }
  drawNumbers(dt) {
    const K = { hit: ['#ffffff', 21], crit: ['#ffd23f', 29], me: ['#ff6a55', 23], armor: ['#9fdcff', 19], heal: ['#7dff9f', 23], storm: ['#dca0ff', 19] }, c = this.c;
    for (const e of this.nums) {
      e.age += dt; e.pop = Math.max(0, e.pop - dt * 7); const p = this.at(e.x, e.y, e.z); if (!p.on) continue; const [col, s] = K[e.kind] || K.hit, k = e.age / 0.95, up = (1 - (1 - Math.min(1, k * 1.4)) ** 3) * 42 * this.k;
      c.globalAlpha = k > 0.6 ? clamp((1 - k) / 0.4, 0, 1) : 1; this.text((e.kind === 'heal' ? '+' : '') + Math.round(e.n), p.x + e.dx * k, p.y - up, s * this.k * (1 + e.pop * 0.42) * clamp(0.85 + e.n / 5200, 0.85, 1.35), col);
    }
    c.globalAlpha = 1; this.nums = this.nums.filter(e => e.age < 0.95);
  }
  roundBar(x, y, w, h, r, fill) { const c = this.c; c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
  /** Health bar with a trailing damage ghost and an armour strip. */
  bar(f, vis, col, name, alpha = 1, big = false) {
    const p = this.at(f.x, (big ? 2.45 : 2.3) + f.y + vis.barY, f.z); if (!p.on) return; const c = this.c, k = this.k, w = (big ? 82 : 66) * k, h = (big ? 9 : 7) * k, x = p.x - w / 2, y = p.y - h / 2, q = clamp(f.hp / f.maxHp, 0, 1), g = clamp(vis.ghost, 0, 1);
    c.globalAlpha = alpha; this.roundBar(x - 2, y - 2, w + 4, h + 4, h * 0.6, 'rgba(10,18,16,.78)'); if (g > q) this.roundBar(x, y, w * g, h, h * 0.42, '#fff1cf'); if (q > 0.01) this.roundBar(x, y, Math.max(h, w * q), h, h * 0.42, col); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x + 2, y + 1, Math.max(0, w * q - 4), h * 0.28);
    if (f.armor > 0) { this.roundBar(x - 2, y - 6 * k - 2, w * clamp(f.armor / MAX_ARMOR, 0, 1) + 4, 5 * k + 2, 3, 'rgba(10,18,16,.78)'); this.roundBar(x, y - 6 * k, Math.max(3, w * clamp(f.armor / MAX_ARMOR, 0, 1)), 3.4 * k, 1.7 * k, '#7fd6ff'); }
    if (name) { c.font = `700 ${Math.round(12.5 * k)}px Figtree, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 3.4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(10,18,16,.75)'; const ty = y - (f.armor > 0 ? 12 : 6) * k; c.strokeText(name, p.x, ty); c.fillStyle = big ? '#ffe7ad' : '#fff'; c.fillText(name, p.x, ty); }
    c.globalAlpha = 1;
  }
}
