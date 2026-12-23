// Builds everything you see of the arena: terrain, water, scenery chunks, grass, cabins, storm wall.
// Every area is under snow, but each keeps its own cast: fresh white, spruce blue-green, glacier blue, gingerbread, aurora violet.
const BIOME_COL = ['#dfe8f0', '#b9d2d3', '#bfdcf2', '#e0bf98', '#c6b6e8'];
const BIOME_PATH = ['#a99a90', '#93877e', '#94a9c4', '#b07c50', '#8d7fb0'];
/** Warm light pools: radius in metres and colour per kind of light source. */
const GLOWS = { campfire: [7.5, [1, 0.5, 0.18]], lamp: [5.2, [1, 0.62, 0.26]], xmastree: [5.2, [0.95, 0.55, 0.34]], bigtree: [11, [1, 0.62, 0.3]], tower: [6, [0.9, 0.55, 0.3]], tent: [3.6, [0.8, 0.46, 0.25]], deadtree: [3.4, [0.75, 0.48, 0.24]], cactus: [2.8, [0.6, 0.4, 0.25]], cane: [2.6, [0.6, 0.4, 0.2]], mushroom: [3.6, [0.36, 0.3, 0.8]], pillar: [2.6, [0.55, 0.36, 0.18]] };
const WATER_Y = -0.34;

let noiseTex = null;
/** 256px tiling RGBA value-noise at four frequencies; every ground shader samples it. */
function getNoiseTex() {
  if (noiseTex) return noiseTex;
  const N = 256, d = new Uint8Array(N * N * 4), rng = makeRng(77), layers = [8, 16, 32, 64].map(f => { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rng(); return [f, g]; });
  const at = ([f, g], u, v) => { const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i, j) => g[(j % f) * f + (i % f)]; return lerp(lerp(q(xi, yi), q(xi + 1, yi), a), lerp(q(xi, yi + 1), q(xi + 1, yi + 1), a), b); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = layers.map(l => at(l, x / N, y / N)), k = (y * N + x) * 4; d[k] = 255 * (n[0] * 0.5 + n[1] * 0.3 + n[2] * 0.2); d[k + 1] = 255 * (n[1] * 0.55 + n[2] * 0.3 + n[3] * 0.15); d[k + 2] = 255 * (n[2] * 0.65 + n[3] * 0.35); d[k + 3] = 255 * (n[0] * 0.3 + n[3] * 0.7); }
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  return noiseTex;
}

let iceTex = null;
/** Tiling Voronoi texture for the frozen water: R = distance to the plate edge, G = plate id, B/A = the same at a finer scale. */
function getIceTex() {
  if (iceTex) return iceTex; const N = 256, d = new Uint8Array(N * N * 4), rng = makeRng(1224), layer = (C, ch) => { const P = []; for (let i = 0; i < C * C; i++) P.push([rng(), rng(), rng()]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * C, v = y / N * C, ci = Math.floor(u), cj = Math.floor(v); let a = 9, b = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((cj + j + C) % C) * C + (ci + i + C) % C], q = (ci + i + 0.1 + p[0] * 0.8 - u) ** 2 + (cj + j + 0.1 + p[1] * 0.8 - v) ** 2; if (q < a) { b = a; a = q; id = p[2]; } else if (q < b) b = q; } const k = (y * N + x) * 4 + ch; d[k] = 255 * clamp((Math.sqrt(b) - Math.sqrt(a)) * 1.3, 0, 1); d[k + 1] = 255 * id; } }; layer(6, 0); layer(15, 2);
  iceTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); iceTex.wrapS = iceTex.wrapT = THREE.RepeatWrapping; iceTex.magFilter = THREE.LinearFilter; iceTex.minFilter = THREE.LinearMipmapLinearFilter; iceTex.generateMipmaps = true; iceTex.needsUpdate = true; return iceTex;
}

class WorldView {
  constructor(map, scene, quality) {
    this.map = map; this.scene = scene; this.q = quality; this.group = new THREE.Group(); scene.add(this.group); this.span = (MAP_R + 26) * 2; this.half = this.span / 2; this.roofs = []; this.fires = []; this.glows = []; this.lamps = []; this.dispose = []; const an = { low: 1, medium: 4, high: 8, ultra: 16 }[quality] || 4; for (const t of [getNoiseTex(), getIceTex()]) if (t.anisotropy !== an) { t.anisotropy = an; t.needsUpdate = true; }
  }
  *build() {
    this.bakeMasks(); yield 0.25;
    this.terrain(); yield 0.45;
    this.water(); this.chunks(); yield 0.75;
    this.grass(); yield 0.9;
    this.cabins(); this.stormWall(); this.lightMap(); yield 1;
  }
  mesh(geo, mat, cast = true, recv = true, parent = this.group) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; parent.add(m); m.updateMatrix(); this.dispose.push(geo); return m; }

  /** Paints every static light into one map-wide texture, so hundreds of lamps cost a single texture read per pixel. */
  lightMap() {
    const C = 768, cv = document.createElement('canvas'); cv.width = cv.height = C; const c = cv.getContext('2d'), K = C / WARM_SPAN, P = v => (v + WARM_SPAN / 2) * K; c.fillStyle = '#000'; c.fillRect(0, 0, C, C); c.globalCompositeOperation = 'lighter';
    for (const l of this.glows) { const x = P(l.x), y = P(l.z), r = l.r * K, g = c.createRadialGradient(x, y, 0, x, y, r), rgb = l.c.map(v => Math.round(Math.sqrt(v) * 205)); for (let i = 0; i <= 8; i++) { const t = i / 8, a = (1 - t * t) ** 1.5 / (1 + t * 1.4); g.addColorStop(t, `rgba(${rgb},${a.toFixed(3)})`); } c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    const t = this.tWarm = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.dispose.push(t); U.uWarm.value = t;
  }

  // ---- masks --------------------------------------------------------------------------------------------
  bakeMasks() {
    const N = 320, m = this.map, S = this.span, H = this.half, col = new Uint8Array(N * N * 4), msk = new Uint8Array(N * N * 4), hgt = new Uint16Array(N * N), pal = BIOME_COL.map(hexLin); this.N = N;
    this.hf = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N * S - H, z = (j + 0.5) / N * S - H, k = j * N + i, w = m.biomeWeights(x, z), h = m.height(x, z), s = m.shore(x, z); let r = 0, g = 0, b = 0;
      for (let q = 0; q < 5; q++) { const p = w[q] ** 1.6; r += pal[q][0] * p; g += pal[q][1] * p; b += pal[q][2] * p; msk[k * 4 + 3] += 0; } const n = w.reduce((a, v) => a + v ** 1.6, 0);
      col[k * 4] = 255 * Math.sqrt(r / n); col[k * 4 + 1] = 255 * Math.sqrt(g / n); col[k * 4 + 2] = 255 * Math.sqrt(b / n); col[k * 4 + 3] = 255;
      msk[k * 4] = 255 * clamp(smooth(5.4, 2.6, s) + smooth(-0.06, -0.3, h), 0, 1); msk[k * 4 + 1] = 255 * w[2]; msk[k * 4 + 2] = 255 * w[3]; msk[k * 4 + 3] = 255 * w[4];
      this.hf[k] = h; hgt[k] = THREE.DataUtils.toHalfFloat(h);
    }
    const tex = (d, f, t) => { const q = new THREE.DataTexture(d, N, N, f, t); q.magFilter = q.minFilter = THREE.LinearFilter; q.needsUpdate = true; this.dispose.push(q); return q; };
    this.tCol = tex(col, THREE.RGBAFormat, THREE.UnsignedByteType); this.tMask = tex(msk, THREE.RGBAFormat, THREE.UnsignedByteType); this.tHeight = tex(hgt, THREE.RedFormat, THREE.HalfFloatType); this.col = col;
    // trails and plazas are painted as soft strokes
    const C = 1024, cv = document.createElement('canvas'); cv.width = cv.height = C; const c = cv.getContext('2d', { willReadFrequently: true }), K = C / S, P = v => (v + H) * K; c.fillStyle = '#000'; c.fillRect(0, 0, C, C); c.lineCap = c.lineJoin = 'round'; c.globalCompositeOperation = 'lighten';
    for (let i = 0; i < 7; i++) { const v = Math.round((i + 1) / 7 * 255); c.strokeStyle = c.fillStyle = `rgb(${v},0,0)`; c.lineWidth = lerp(4.6, 1.5, i / 6) * K; for (const p of m.paths) { c.beginPath(); p.forEach((q, n) => (n ? c.lineTo(P(q.x), P(q.z)) : c.moveTo(P(q.x), P(q.z)))); c.stroke(); } for (const p of m.pois) { c.beginPath(); c.arc(P(p.x), P(p.z), Math.max(0, p.clear * 0.92 + 1.2 - i * 0.34) * K, 0, TAU); c.fill(); } for (const b of m.crates) if (i > 2) { c.beginPath(); c.arc(P(b.x), P(b.z), (1.25 - i * 0.12) * K, 0, TAU); c.fill(); } }
    for (const f of m.floors) if (f.round) for (let i = 0; i < 5; i++) { c.fillStyle = `rgb(0,${Math.round((i + 1) / 5 * 255)},0)`; c.beginPath(); c.arc(P(f.x), P(f.z), (f.round + 1 - i * 0.3) * K, 0, TAU); c.fill(); }
    this.pathPx = c.getImageData(0, 0, C, C).data; this.C = C; this.tPath = new THREE.CanvasTexture(cv); this.tPath.flipY = false; this.tPath.colorSpace = THREE.NoColorSpace; this.dispose.push(this.tPath);
  }
  pathAt(x, z) { const C = this.C, i = clamp(Math.floor((x + this.half) / this.span * C), 0, C - 1), j = clamp(Math.floor((z + this.half) / this.span * C), 0, C - 1); return this.pathPx[(j * C + i) * 4] / 255; }
  groundCol(x, z) { const N = this.N, i = clamp(Math.floor((x + this.half) / this.span * N), 0, N - 1), j = clamp(Math.floor((z + this.half) / this.span * N), 0, N - 1), k = (j * N + i) * 4, f = v => (v / 255) ** 2; return [f(this.col[k]), f(this.col[k + 1]), f(this.col[k + 2])]; }

  // ---- terrain ------------------------------------------------------------------------------------------
  terrain() {
    const m = new THREE.MeshLambertMaterial(), u = { tN: { value: getNoiseTex() }, tCol: { value: this.tCol }, tMask: { value: this.tMask }, tPath: { value: this.tPath }, uSpan: { value: this.span } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D tN,tCol,tMask,tPath; uniform float uSpan; ${GLSL_ZONE} ${GLSL_GLOW}
        float drift(vec2 w){ return texture2D(tN, w*.021).x*1.5+texture2D(tN, w*.093+.37).y*.55+texture2D(tN, w*.31).z*.16; }
        float gSnow, gHard;`)
        .replace('#include <color_fragment>', `
        vec2 w = vW.xz, uv = w/uSpan+.5; vec4 n1 = texture2D(tN, w*.021), n2 = texture2D(tN, w*.093+.37), n3 = texture2D(tN, w*.31);
        vec3 bc = texture2D(tCol, uv + (n2.xy-.5)*.006).rgb; bc *= bc; vec4 mk = texture2D(tMask, uv); vec4 pt = texture2D(tPath, uv);
        // wind-packed snow: soft blue hollows, brighter crests, fine grain
        float crest = smoothstep(.42,.6, n1.x*.55+n2.y*.45), hollow = smoothstep(.56,.72, n2.x*.5+n1.y*.5);
        vec3 g = bc*mix(vec3(.86,.9,.98), vec3(1.04,1.03,1.0), crest); g = mix(g, bc*vec3(.72,.82,1.0), hollow*.38); g *= .95+.1*n3.z;
        // sastrugi on the ridge and swirls of cinnamon on the gingerbread flats
        g *= 1. + mk.g*.07*sin(w.x*1.7+w.y*.9+n1.x*18.+n2.y*5.); g = mix(g, vec3(.42,.2,.08), mk.b*smoothstep(.55,.72,n2.z*.55+n1.y*.5)*.5); g *= 1.+mk.a*.12*sin(n1.x*22.+uTime*.25);
        gSnow = 1.; float thin = smoothstep(.58,.74, n2.z*.5+n3.y*.28+n1.y*.25)*(1.-mk.g)*(1.-mk.b*.6);
        g = mix(g, mix(vec3(.2,.23,.13), vec3(.24,.2,.32), mk.a)*(.7+.6*n3.y), thin*.5);
        // trodden trails: churned grey-brown snow with a bright shovelled lip
        float pm = pt.r + (n2.y-.5)*.42 + (n3.x-.5)*.22; float p = smoothstep(.45,.6,pm), lip = smoothstep(.26,.45,pm)*(1.-p);
        vec3 pc = mix(vec3(.4,.34,.31), vec3(.3,.4,.56), mk.g*.85); pc = mix(pc, vec3(.44,.23,.1), mk.b*.85); pc = mix(pc, vec3(.31,.26,.46), mk.a*.75);
        float slush = smoothstep(.36,.74,n3.y*.5+n2.z*.3+n1.y*.25); pc = mix(pc*(.86+.24*n3.z), vec3(.6,.64,.73), .22+slush*.42); pc *= 1.-.16*smoothstep(.75,1.,pt.r); g = mix(g, g*1.1+.05, lip*.8); g = mix(g, pc, p*.86); gSnow *= 1.-p*.8;
        // frozen shore and the bed under the ice
        float sm = smoothstep(.42,.58, mk.r + (n2.x-.5)*.4); vec3 sc = mix(vec3(.62,.7,.8), vec3(.6,.5,.42), mk.b*.6)*(.88+.24*n3.y); sc = mix(sc, sc*vec3(.42,.52,.62), smoothstep(-.06,-.42,vW.y)); g = mix(g, sc, sm*.9); gSnow *= 1.-sm*.7;
        // flagstones around the great tree, snow packed into the joints
        gHard = 0.; float st = smoothstep(.4,.6, pt.g+(n2.y-.5)*.7); if (st > 0.) { float r = length(w), an = atan(w.y,w.x); float ring = floor(r/1.35), cnt = 6.+ring*5.; vec2 q = vec2(fract(an/6.2832*cnt+ring*.37), fract(r/1.35)); vec2 e = min(q,1.-q)*vec2(6.2832*max(r,.6)/cnt,1.35); float gap = smoothstep(.03,.12, min(e.x,e.y)+(n3.x-.5)*.1); float id = fract(sin(mod(floor(an/6.2832*cnt+ring*.37),cnt)*17.3+ring*41.7)*431.5);
          vec3 fc = vec3(.36,.35,.4)*(.78+.34*id)*(.88+.24*n3.z); float pile = smoothstep(.55,.68,n2.x*.6+n3.y*.35+n1.y*.12); gHard = st*gap*(1.-pile); g = mix(g, mix(bc*.98, fc, gap*(1.-pile)), st); gSnow = mix(gSnow, 1.-gHard, st); }
        diffuseColor.rgb = g;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 Wn = normalize((vec4(normal, 0.)*viewMatrix).xyz); { float e = .16, h0 = drift(w), hx = drift(w+vec2(e,0.)), hz = drift(w+vec2(0.,e)); vec3 bn = normalize(vec3((h0-hx)/e*(.3+.35*gSnow), 1., (h0-hz)/e*(.3+.35*gSnow))); Wn = normalize(Wn+vec3(bn.x,0.,bn.z)); normal = normalize((viewMatrix*vec4(Wn, 0.)).xyz); }`)
        .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = smoothstep(-.12, .98, dot( geometryNormal, directLight.direction ));'))
        .replace('#include <opaque_fragment>', `
        vec3 Vw = normalize(uCam-vW); float lit = dot(outgoingLight, vec3(.33)); outgoingLight += diffuseColor.rgb*glowAt(vW, Wn);
        outgoingLight += sparkle(vW)*gSnow*vec3(1.5,1.7,2.1)*(.25+lit)*1.6; outgoingLight += gHard*pow(max(0., dot(Wn, normalize(Vw+vec3(-.45,.81,.36)))), 40.)*.25;
        outgoingLight = zoneTint(outgoingLight, vW);\n#include <opaque_fragment>`);
    };
    this.terrainMat = m; this.dispose.push(m);
    const T = 5, step = this.span / T, seg = 46, map = this.map, H = this.half, hh = (x, z) => map.height(x, z);
    for (let cj = 0; cj < T; cj++) for (let ci = 0; ci < T; ci++) {
      const g = new THREE.BufferGeometry(), n = seg + 1, P = new Float32Array(n * n * 3), Nn = new Float32Array(n * n * 3), I = new Uint16Array(seg * seg * 6), x0 = -H + ci * step, z0 = -H + cj * step, d = step / seg, hs = new Float32Array((n + 2) * (n + 2));
      for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) hs[(j + 1) * (n + 2) + i + 1] = hh(x0 + i * d, z0 + j * d);
      const Hh = (i, j) => hs[(j + 1) * (n + 2) + i + 1]; let q = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; P[k] = x0 + i * d; P[k + 1] = Hh(i, j); P[k + 2] = z0 + j * d; const nx = Hh(i - 1, j) - Hh(i + 1, j), nz = Hh(i, j - 1) - Hh(i, j + 1), l = Math.hypot(nx, 2 * d, nz); Nn[k] = nx / l; Nn[k + 1] = 2 * d / l; Nn[k + 2] = nz / l; }
      for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * n + i; I[q++] = a; I[q++] = a + n; I[q++] = a + 1; I[q++] = a + 1; I[q++] = a + n; I[q++] = a + n + 1; }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); this.mesh(g, m, false);
    }
  }

  // ---- water --------------------------------------------------------------------------------------------
  water() {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...U, tN: { value: getNoiseTex() }, tI: { value: getIceTex() }, tH: { value: this.tHeight }, tMask: { value: this.tMask }, uSpan: { value: this.span } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec3 vW; uniform sampler2D tN,tI,tH,tMask; uniform float uSpan; uniform vec3 uDay, uSkyC; ${GLSL_ZONE} ${GLSL_GLOW}
        void main(){ vec2 w = vW.xz, uv = w/uSpan+.5; bool inside = all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)));
          float h = inside ? texture2D(tH,uv).r : -3.4; float d = max(0., ${WATER_Y.toFixed(2)}-h); float k = smoothstep(.0,1.5,d);
          vec4 n = texture2D(tN, w*.045), n2 = texture2D(tN, w*.17+.3); vec2 wob = (n.yz-.5)*.05+vec2(sin(uTime*.35+w.y*.2),cos(uTime*.3+w.x*.2))*.004;
          vec4 I = texture2D(tI, w*.042+wob), J = texture2D(tI, w*.11+.31+wob.yx);
          // plates: big sheets offshore, broken pack ice where animals wade
          float shallow = 1.-smoothstep(.25,.95,d), gap = mix(.035,.13,shallow)+.03*sin(uTime*.6+I.g*20.), plate = smoothstep(gap, gap+.045, I.r)*mix(1., smoothstep(.05,.1,J.b), shallow*.9);
          vec4 a = texture2D(tN, w*.07+vec2(uTime*.013,uTime*.009)), b = texture2D(tN, w*.09-vec2(uTime*.011,-uTime*.014)); float ca = smoothstep(.05,.0,abs(a.y-b.y));
          vec3 open = mix(vec3(.05,.3,.38), vec3(.008,.07,.17), k)+ca*.1*vec3(.5,.9,1.);
          vec3 ice = mix(vec3(.38,.66,.78), vec3(.1,.33,.52), k)*(.82+.36*I.g); ice = mix(ice, vec3(.62,.82,.92), smoothstep(.55,.75,n.y*.6+n2.x*.4)*.5);
          float crack = smoothstep(.022,.0,abs(J.r-.06-n2.y*.06))*.5+smoothstep(.03,.0,abs(J.b-.03))*.35; ice += crack*vec3(.5,.65,.72)*.55; ice += smoothstep(gap+.13,gap+.04,I.r)*vec3(.25,.33,.38)*.7;
          float snowy = smoothstep(.5,.64, n.x*.55+n2.z*.25+I.g*.22)*smoothstep(gap+.03,gap+.16,I.r); ice = mix(ice, vec3(.78,.86,.95), snowy*.88);
          vec3 col = mix(open, ice, plate)*uDay; vec3 V = normalize(uCam-vW), N = normalize(vec3((n2.x-.5)*.12*(1.-plate*.6)+(I.g-.5)*.05, 1., (n2.y-.5)*.12*(1.-plate*.6)+(I.r-.5)*.03));
          float fr = pow(1.-max(0.,dot(N,V)), 3.), sp = pow(max(0.,dot(N, normalize(V+vec3(-.451,.816,.364)))), 90.); col += uSkyC*fr*.5*(1.-snowy*.8); col += uDay*sp*.6*(1.-snowy);
          vec3 gl = glowAt(vec3(vW.x,.6,vW.z), N); col += gl*mix(vec3(.22), vec3(.6,.65,.7), max(snowy,plate*.4)); col += sparkle(vW)*snowy*uDay*.8;
          float rime = smoothstep(.2,.03,d+(n2.x-.5)*.16); col = mix(col, vec3(.8,.88,.96)*uDay+gl*.7, rime*.85);
          float al = clamp(mix(.62,.97,smoothstep(0.,.8,d))+plate*.3+rime*.5,0.,1.)*smoothstep(.0,.03,d);
          col = zoneTint(col, vW); gl_FragColor = vec4(col, al);
          #include <colorspace_fragment>
        }`,
    });
    const w = this.mesh(new THREE.PlaneGeometry(520, 520), m, false, false); w.rotation.x = -Math.PI / 2; w.position.y = WATER_Y; w.updateMatrix(); w.renderOrder = 1; this.dispose.push(m);
    const deep = this.mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ color: '#0a2c4c' }), false, false); deep.rotation.x = -Math.PI / 2; deep.position.y = -3.6; deep.updateMatrix(); this.dispose.push(deep.material);
  }

  // ---- scenery ------------------------------------------------------------------------------------------
  chunks() {
    const map = this.map, CS = 20, B = new Map(), key = (x, z) => Math.floor(x / CS) + ',' + Math.floor(z / CS), get = (x, z, big) => { const k = key(x, z) + (big ? 'b' : 's'); if (!B.has(k)) B.set(k, new GeoBuilder('world')); return B.get(k); }, post = (x, z) => { const k = key(x, z) + 'p'; if (!B.has(k)) B.set(k, new GeoBuilder('world')); return B.get(k); };   // big = fades in front of the player, post = thin things that never need to
    const rng = makeRng(map.seed + 5), wall = L('#8e6240');
    for (const o of map.obstacles) {
      const g = o.kind === 'lamp' || o.kind === 'cane' ? post(o.x, o.z) : get(o.x, o.z, true), y = Math.min(0, map.height(o.x, o.z)), t = 0.9 + rng() * 0.2, tint = [t * (0.95 + rng() * 0.1), t, t * (0.95 + rng() * 0.1)];
      if (o.kind === 'wall') {   // stacked logs
        const alongX = o.hw > o.hd, len = (alongX ? o.hw : o.hd) * 2 + 0.24;
        for (let i = 0; i < 4; i++) { const c = L(PLANK[(i + Math.floor(o.x)) & 3]); g.add(cyl(0.235, 0.235, len, 9), { mat: alongX ? M4(o.x, 0.22 + i * 0.42, o.z, 0, 0, Math.PI / 2) : M4(o.x, 0.22 + i * 0.42, o.z, Math.PI / 2), color: c }); for (const s of [-1, 1]) g.add(new THREE.CircleGeometry(0.2, 9), { mat: alongX ? M4(o.x + s * (len / 2 + 0.005), 0.22 + i * 0.42, o.z, 0, s * Math.PI / 2, 0) : M4(o.x, 0.22 + i * 0.42, o.z + s * (len / 2 + 0.005), 0, s > 0 ? 0 : Math.PI, 0), color: L('#ecc992') }); }
      } else if (o.kind === 'fence') { const alongX = o.hw > o.hd, n = 5, len = (alongX ? o.hw : o.hd) * 2; for (let i = 0; i < n; i++) { const p = (i / (n - 1) - 0.5) * len * 0.94; g.add(new THREE.BoxGeometry(0.2, 0.95 + (i % 2) * 0.1, 0.12), { mat: M4(o.x + (alongX ? p : 0), 0.48, o.z + (alongX ? 0 : p), 0, alongX ? 0 : Math.PI / 2, (i % 3 - 1) * 0.04), color: L(PLANK[i % 4]) }); } for (const yy of [0.35, 0.72]) g.add(new THREE.BoxGeometry(len, 0.12, 0.1), { mat: M4(o.x, yy, o.z, 0, alongX ? 0 : Math.PI / 2, 0).multiply(M4(0, 0, -0.1)), color: wall }); }
      else if (o.kind === 'ruinwall') { let x = -o.hw + 0.05, i = 0; while (x < o.hw - 0.3) { const w = 0.7 + rng() * 0.45, h = 0.75 + rng() * 0.75, s = new Sculpt().box([0, h / 2, 0], [w / 2, h / 2, 0.4], 0.09, '#c4baa2', { k: 0.03 }), q = new GeoBuilder(); s.into(q, { cell: 0.13 }); stamp(g, q.build(), M4(o.x, 0, o.z, 0, -o.rot, 0).multiply(M4(x + w / 2, 0, 0, 0, (rng() - 0.5) * 0.12, 0)), tint); x += w + 0.03; i++; } }
      else { const kind = o.kind, v = kind === 'pillar' ? o.v : kind === 'statue' || kind === 'tower' || kind === 'log' || kind === 'stump' ? 0 : o.v; const yaw = o.t === 'b' ? -o.rot : -o.spin; stamp(g, propGeometry(kind, v), M4(o.x, y, o.z, 0, yaw + (kind === 'statue' ? 0 : 0), 0, o.scale), tint); if (kind === 'campfire') this.fires.push(o); if (kind === 'lamp') this.lamps.push({ x: o.x, y: 2.6, z: o.z, s: 1.9, c: [1.5, 0.95, 0.42] }); if (kind === 'xmastree' || kind === 'bigtree') this.lamps.push({ x: o.x, y: (kind === 'bigtree' ? 7.95 : 5.42 * o.scale), z: o.z, s: kind === 'bigtree' ? 4.2 : 2, c: [1.6, 1.15, 0.5] }); const G = GLOWS[kind]; if (G && (kind !== 'mushroom' || o.v !== 0)) this.glows.push({ x: o.x, z: o.z, r: G[0] * Math.max(1, o.scale), c: kind === 'mushroom' ? [[0, 0, 0], [0.4, 0.26, 0.85], [0.16, 0.6, 0.6]][o.v] : G[1] }); }
    }
    for (const d of map.decor) { const y = d.kind === 'floe' ? WATER_Y + 0.02 : d.kind === 'stepstone' ? WATER_Y - 0.06 : map.height(d.x, d.z); stamp(get(d.x, d.z, false), propGeometry(d.kind, d.v), M4(d.x, y, d.z, 0, d.spin, 0, d.scale)); }
    for (const b of map.bridges) {
      const g = get(b.x, b.z, false), R = M4(b.x, 0, b.z, 0, -b.rot, 0), n = Math.round(b.len / 0.62);
      for (let i = 0; i < n; i++) { const p = (i + 0.5) / n - 0.5, y = 0.06 + Math.cos(p * Math.PI) * 0.16; g.add(new THREE.BoxGeometry(b.w * 2 + 0.3 + (i % 3) * 0.1, 0.13, 0.55), { mat: R.clone().multiply(M4((i % 2) * 0.05, y, p * b.len, 0, (rng() - 0.5) * 0.06, 0)), color: L(PLANK[i % 4]) }); }
      for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const p = i / 5 - 0.5; g.add(cyl(0.1, 0.12, 1.0, 7), { mat: R.clone().multiply(M4(s * b.w, 0.45, p * b.len * 0.96)), color: L('#7a4f2e') }); g.add(new THREE.SphereGeometry(0.13, 8, 6), { mat: R.clone().multiply(M4(s * b.w, 1.0, p * b.len * 0.96)), color: [3.0, 1.75, 0.62], gloss: 3.3 }); } for (let i = 0; i < 10; i++) { const p = (i + 0.5) / 10 - 0.5, sag = 0.82 - Math.abs(Math.sin(((i + 0.5) / 2) * Math.PI)) * 0.12; g.add(cyl(0.035, 0.035, b.len * 0.1, 5), { mat: R.clone().multiply(M4(s * b.w, sag, p * b.len * 0.96, Math.PI / 2)), color: L('#1f7a4c') }); const q = R.clone().multiply(M4(s * b.w, sag + 0.02, p * b.len * 0.96)).elements; bulb(g, q[12], q[13], q[14], i, 0.055); } }
      for (const t of [-0.4, 0, 0.4]) this.glows.push({ x: b.x - Math.sin(b.rot) * b.len * t, z: b.z + Math.cos(b.rot) * b.len * t, r: 4.2, c: [0.7, 0.44, 0.2] });
    }
    this.sceneryMat = litMaterial({ sway: true, dissolve: true, rim: 0.22, snow: true, side: THREE.DoubleSide }); this.decorMat = litMaterial({ sway: true, rim: 0.12, snow: true, side: THREE.DoubleSide }); this.dispose.push(this.sceneryMat, this.decorMat);
    for (const [k, g] of B) if (g.count) this.mesh(g.build(), k.endsWith('b') ? this.sceneryMat : this.decorMat, !k.endsWith('s'));
  }

  // ---- grass --------------------------------------------------------------------------------------------
  grassMat(tall) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 tint; varying vec3 vW; varying float vT; uniform float uTime,uWind; uniform vec3 uPush, uClear;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.,1.,0.);')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= tint;')
        .replace('#include <project_vertex>', `
        vec4 wp = instanceMatrix*vec4(transformed,1.); vec2 o = vec2(instanceMatrix[3][0],instanceMatrix[3][2]); float t = position.y/${tall ? '1.7' : '.42'}; vT = t;
        float ph = o.x*.3+o.y*.22; vec2 wd = vec2(sin(uTime*1.5+ph)*.6+sin(uTime*3.7+ph*3.1)*.2, cos(uTime*1.2+ph*1.3)*.35)*uWind; wp.xz += wd*t*t*${tall ? '.26' : '.11'};
        vec2 dv = o-uPush.xy; float dl = length(dv)+.001, pr = smoothstep(${tall ? '2.1,.5' : '1.1,.2'},dl)*uPush.z; wp.xz += dv/dl*pr*t*${tall ? '1.0' : '.3'}; wp.y *= 1.-pr*${tall ? '.6' : '.55'};
        float gone = smoothstep(uClear.z, uClear.z+1.5, distance(o,uClear.xy)); wp.y *= gone; wp.xz = mix(o, wp.xz, gone); vW = wp.xyz; vec4 mvPosition = modelViewMatrix*wp; gl_Position = projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix*wp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying float vT; ${GLSL_ZONE} ${GLSL_GLOW}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.87,.96), smoothstep(${tall ? '.5,.98' : '.35,.95'}, vT)*${tall ? '.62' : '.78'}*uSnow);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `outgoingLight *= mix(${tall ? '.45' : '.7'},1.1,vT); outgoingLight += diffuseColor.rgb*glowAt(vW, vec3(0.,1.,0.)); outgoingLight = zoneTint(outgoingLight, vW);\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'grass' + tall; this.dispose.push(m); return m;
  }
  grass() {
    const FROST = ['#6f9a63', '#4d8472', '#a9d0e4', '#b97a41', '#8b78cf'].map(hexLin);
    const map = this.map, CS = 20, per = { low: 0.35, medium: 0.9, high: 1.7, ultra: 2.5 }[this.q] || 0.9, rng = makeRng(map.seed + 9), cells = new Map(), bush = new Map();
    const push = (M, x, z, m, c) => { const k = Math.floor(x / CS) + ',' + Math.floor(z / CS); if (!M.has(k)) M.set(k, []); M.get(k).push([m, c]); };
    const area = Math.PI * MAP_R * MAP_R * per; const inFloor = (x, z) => map.floors.some(f => Math.abs(x - f.x) < f.hw + 0.3 && Math.abs(z - f.z) < f.hd + 0.3);
    for (let i = 0; i < area; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng()) * MAP_R, x = Math.cos(a) * d, z = Math.sin(a) * d; const p = this.pathAt(x, z); if (p > 0.3) continue;
      const cl = noise2(x * 0.16, z * 0.16 + 40); if (cl < 0.4 && rng() > 0.25) continue; const N = this.N, h = this.hf[clamp(Math.floor((z + this.half) / this.span * N), 0, N - 1) * N + clamp(Math.floor((x + this.half) / this.span * N), 0, N - 1)]; if (h < -0.05 || map.shore(x, z) < 5.2 || inFloor(x, z) || map.onBridge(x, z, 0.3)) continue;
      const bw = map.biomeWeights(x, z), g = [0, 0, 0]; for (let q = 0; q < 5; q++) for (let c = 0; c < 3; c++) g[c] += FROST[q][c] * bw[q]; const v = 0.92 + rng() * 0.34, s = (0.65 + rng() * 0.6) * (0.75 + cl * 0.55), w = 1 + rng() * 0.12; push(cells, x, z, M4(x, 0, z, 0, rng() * TAU, 0, [s, s * (0.8 + rng() * 0.5), s]), [g[0] * v * w, g[1] * v, g[2] * v * 0.92]);
    }
    const T = [['#5e9a5c', '#a6cf8f'], ['#3f8468', '#86bfa6'], ['#86b9d8', '#dff2ff'], ['#b8762f', '#eebd7c'], ['#5a6cc4', '#b997f2']].map(p => p.map(hexLin));
    for (const b of map.bushes) { const n = Math.round(b.r * b.r * (this.q === 'low' ? 5 : 8)), c = T[b.b]; for (let i = 0; i < n; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / n) * b.r * 0.97, x = b.x + Math.cos(a) * d + (rng() - 0.5) * 0.25, z = b.z + Math.sin(a) * d + (rng() - 0.5) * 0.25; if (map.height(x, z) < -0.15) continue; const k = 0.85 + rng() * 0.3, e = 1 - (d / b.r) ** 3 * 0.3; push(bush, x, z, M4(x, 0, z, 0, rng() * TAU, 0, [1, k * e, 1]), mixCol(c[0], c[1], rng() * 0.45).map(v => v * (0.88 + rng() * 0.24))); } }
    const tuft = new GeoBuilder(); for (let i = 0; i < 5; i++) blade(tuft, 0, 0, 0.3 + (i % 3) * 0.06, 0.055, 0.17 + (i % 2) * 0.07, i / 5 * TAU, [0.9, 0.93, 0.9], [1.12, 1.12, 1]);
    const big = new GeoBuilder(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.06 + (i % 3) * 0.08; blade(big, Math.cos(a) * r, Math.sin(a) * r, 1.2 + (i % 4) * 0.17, 0.12, 0.42 + (i % 3) * 0.13, a, [0.75, 0.82, 0.75], [1.1, 1.08, 0.95], 2); }
    const make = (M, geo, mat, cast) => { for (const list of M.values()) { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color']) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index); const im = new THREE.InstancedMesh(g, mat, list.length), tint = new Float32Array(list.length * 3); list.forEach(([m, c], i) => { im.setMatrixAt(i, m); tint.set(c, i * 3); }); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); im.computeBoundingSphere(); im.receiveShadow = true; im.castShadow = cast; im.matrixAutoUpdate = false; this.group.add(im); this.dispose.push(g, im); } };
    make(cells, tuft.build(), this.grassMat(false), false); make(bush, big.build(), this.grassMat(true), false);
  }

  // ---- cabins and storm ---------------------------------------------------------------------------------
  cabins() {
    for (const f of this.map.floors) {
      if (!f.roof) continue; const fl = new GeoBuilder(), rf = new GeoBuilder(), n = 12, rc = [['#b8323a', '#9f2a32'], ['#1f7a5c', '#1a684e'], ['#8a5a34', '#7a4f2e']][f.v].map(hexLin);
      for (let i = 0; i < n; i++) fl.add(new THREE.BoxGeometry(f.hw * 2 / n - 0.03, 0.08, f.hd * 2), { mat: M4(f.x - f.hw + (i + 0.5) * f.hw * 2 / n, 0.03, f.z), color: L(PLANK[(i * 3) % 4]) });
      fl.add(new THREE.CircleGeometry(1.35, 26), { mat: M4(f.x, 0.085, f.z, -Math.PI / 2), color: rc[0] }); fl.add(new THREE.RingGeometry(1.0, 1.15, 26), { mat: M4(f.x, 0.09, f.z, -Math.PI / 2), color: L('#fff0d6') });
      fl.add(new THREE.BoxGeometry(1.3, 0.75, 0.7), { mat: M4(f.x + f.hw - 1, 0.4, f.z - f.hd + 0.7), color: L('#8a5a34') }); fl.add(new THREE.SphereGeometry(0.16, 9, 7), { mat: M4(f.x + f.hw - 1, 0.95, f.z - f.hd + 0.7), color: [3, 1.8, 0.65], gloss: 3.4 });
      const W = f.hw + 0.65, D = f.hd + 0.75, h0 = 1.65, h1 = 4.1, sl = Math.hypot(D, h1 - h0), an = Math.atan2(h1 - h0, D), rows = 6;
      for (const s of [-1, 1]) for (let r = 0; r < rows; r++) { const t = (r + 0.5) / rows, cols = 9; for (let c = 0; c < cols; c++) rf.add(new THREE.BoxGeometry(W * 2 / cols - 0.04, 0.13, sl / rows + 0.16), { mat: M4(f.x - W + (c + 0.5) * W * 2 / cols, lerp(h0, h1, t) + 0.07 + (r % 2 ^ c % 2) * 0.03, f.z + s * D * (1 - t), s * an, 0, 0), color: mixCol(rc[(r + c) % 2], [1, 0.9, 0.75], ((r * 7 + c * 3) % 5) * 0.025) }); }
      rf.add(cyl(0.16, 0.16, W * 2 + 0.1, 8), { mat: M4(f.x, h1 + 0.12, f.z, 0, 0, Math.PI / 2), color: L('#7a4f2e') }); rf.add(new THREE.BoxGeometry(0.8, 1.7, 0.8), { mat: M4(f.x + f.hw * 0.5, h1 - 0.1, f.z - 1.1), color: L('#9a9186') }); rf.add(new THREE.BoxGeometry(1.0, 0.2, 1.0), { mat: M4(f.x + f.hw * 0.5, h1 + 0.75, f.z - 1.1), color: L('#7d756b') });
      for (const sx of [-1, 1]) { const g = new THREE.BufferGeometry(), X = f.x + sx * (f.hw + 0.05); g.setAttribute('position', new THREE.Float32BufferAttribute([X, h0, f.z - D + 0.6, X, h0, f.z + D - 0.6, X, h1 - 0.35, f.z], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([sx, 0, 0, sx, 0, 0, sx, 0, 0], 3)); g.setIndex(sx > 0 ? [0, 2, 1] : [0, 1, 2]); rf.add(g, { color: L('#b57c48') }); }
      // eaves, ridge and gables in lights, a wreath over each gable, icicles, a glowing chimney
      for (const s of [-1, 1]) { lightString(rf, [f.x - W, h0 + 0.02, f.z + s * (D + 0.12)], [f.x + W, h0 + 0.02, f.z + s * (D + 0.12)], 0.1, 24, -2, 0.075); for (const q of [-1, 1]) lightString(rf, [f.x + s * (W + 0.08), h0 + 0.1, f.z + q * D], [f.x + s * (W + 0.08), h1 + 0.15, f.z], 0.02, 13, -1, 0.07);
        for (let i = 0; i < 26; i++) { const x = f.x - W + (i + 0.5) / 26 * W * 2, l = 0.14 + ((i * 37) % 11) / 11 * 0.3; rf.add(new THREE.ConeGeometry(0.04, l, 5), { mat: M4(x, h0 - l / 2 + 0.02, f.z + s * (D + 0.05), Math.PI), color: L('#cfeaff'), gloss: -0.95 }); }
        const X = f.x + s * (W + 0.1); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; rf.add(new THREE.SphereGeometry(0.13, 6, 5), { mat: M4(X, h0 + 1.05 + Math.sin(a) * 0.42, f.z + Math.cos(a) * 0.42), color: L(i % 2 ? '#1f7a4c' : '#2c9160'), gloss: -0.1 }); if (i % 2) bulb(rf, X + s * 0.12, h0 + 1.05 + Math.sin(a) * 0.42, f.z + Math.cos(a) * 0.42, i >> 1, 0.05); } for (const q of [-1, 1]) rf.add(new THREE.TorusGeometry(0.15, 0.06, 5, 10), { mat: M4(X + s * 0.1, h0 + 0.62, f.z + q * 0.15, 0, Math.PI / 2, q * 0.4), color: L('#d11f30'), gloss: -0.6 }); }
      rf.add(new THREE.BoxGeometry(0.62, 0.1, 0.62), { mat: M4(f.x + f.hw * 0.5, h1 + 0.84, f.z - 1.1), color: [2.8, 0.9, 0.25], gloss: 3.5 }); this.glows.push({ x: f.x, z: f.z, r: 8.5, c: [1, 0.58, 0.26] }); for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) this.glows.push({ x: f.x + a * (f.hw + 1.4), z: f.z + b * (f.hd + 1.4), r: 4.2, c: [0.7, 0.42, 0.2] });
      this.mesh(fl.build(), this.decorMat, false); const mat = litMaterial({ flash: true, rim: 0.2, snow: true, side: THREE.DoubleSide }), roof = this.mesh(rf.build(), mat); this.dispose.push(mat); this.roofs.push({ f, mat, roof, k: 1, smoke: { x: f.x + f.hw * 0.5, y: h1 + 1, z: f.z - 1.1 } });
    }
  }
  stormWall() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, tN: { value: getNoiseTex() } },
      vertexShader: 'varying vec2 vU; varying vec3 vW; uniform vec4 uZone; void main(){ vU = uv; vec3 p = position; p.xz = p.xz*uZone.z+uZone.xy; vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `varying vec2 vU; varying vec3 vW; uniform vec4 uZone; uniform float uTime; uniform sampler2D tN; void main(){ float a = vU.x*uZone.z*.35; float n = texture2D(tN, vec2(a*.35+uTime*.02, vU.y*.55-uTime*.11)).x, n2 = texture2D(tN, vec2(a*.8-uTime*.03, vU.y*1.1-uTime*.2)).y;
        float k = pow(1.-vU.y,1.7)*smoothstep(.36,.75,n*.6+n2*.5)*1.1 + pow(1.-vU.y,9.)*.8; float fl = smoothstep(.985,1.,sin(a*31.+vU.y*9.+uTime*3.)*sin(a*17.3-uTime*2.1+vU.y*63.)); gl_FragColor = vec4((mix(vec3(.4,.16,1.),vec3(.85,.5,1.),n2)*k+vec3(.7,.8,1.)*fl*pow(1.-vU.y,.8)*.7)*uZone.w*.8, 1.); }` });
    this.storm = this.mesh(new THREE.CylinderGeometry(1, 1, 6, 128, 1, true).translate(0, 3, 0), m, false, false); this.storm.frustumCulled = false; this.storm.renderOrder = 5; this.dispose.push(m);
  }
  update(dt, focus) { for (const r of this.roofs) { const f = r.f, inside = focus && Math.abs(focus.x - f.x) < f.hw + 0.5 && Math.abs(focus.z - f.z) < f.hd + 0.7; r.k = damp(r.k, inside ? 0 : 1, 9, dt); r.mat.userData.u.uFade.value = r.k; r.mat.transparent = r.k < 0.98; r.roof.visible = r.k > 0.02; r.roof.castShadow = r.k > 0.5; } }
  destroy() { this.scene.remove(this.group); for (const d of this.dispose) d.dispose(); }
}
