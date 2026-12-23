// Shared look: uniforms, the stylised lit material, and a geometry accumulator.
const V3 = THREE.Vector3;
/** sRGB hex -> linear [r,g,b] for vertex colours. */
const _col = new THREE.Color();
const hexLin = h => { _col.set(h); return [_col.r, _col.g, _col.b]; };
const mixCol = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const SUN_DIR = new V3(-0.52, 0.94, 0.42).normalize();
const U = {
  uTime: { value: 0 },
  uZone: { value: new THREE.Vector4(0, 0, 999, 0) },     // x, z, radius, strength
  uFocus: { value: new V3(0, 0, -20) },                  // player position in view space (foliage in front of it dissolves)
  uFocusOn: { value: 0 },
  uSunV: { value: new V3(0, 1, 0) },                     // sun direction in view space
  uClear: { value: new V3(0, 0, -9) },                   // x, z, radius: no grass here (menu foreground)
  uPush: { value: new V3(0, 0, 0) },                     // x, z, radius: grass bends away from this
  uWind: { value: 1 },
  uCam: { value: new V3() },                             // camera position (snow sparkle)
  uDay: { value: new V3(1, 1, 1) }, uSkyC: { value: new V3(0.5, 0.65, 0.9) }, // daylight for unlit shaders, and the sky they reflect
  uSnow: { value: 0.8 },                                 // how much snow lies on trees, roofs and rocks; grows during a match
  uWarm: { value: null }, uWarmK: { value: 1 },          // baked light pools of lanterns, trees and fires, and their strength
  uDyn: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 1)) }, uDynC: { value: [0, 1, 2, 3].map(() => new V3()) }, // moving lights: x, y, z, radius + colour
};
/** Side length in metres covered by the light map. */
const WARM_SPAN = 192;
/** Up to four moving lights per frame (explosions, muzzle flashes, spells, fires). The weakest one is replaced. */
const DynLights = {
  list: [], add(x, y, z, r, c, life = 0.25) { if (this.list.length > 11) this.list.shift(); this.list.push({ x, y, z, r, c, life, t: 0 }); },
  update(dt, fx, fz) {
    const L = this.list; let n = 0; for (const l of L) if ((l.t += dt) < l.life) L[n++] = l; L.length = n; for (const l of L) l.k = (1 - l.t / l.life) / (1 + hyp(l.x - fx, l.z - fz) * 0.08) * l.r; L.sort((a, b) => b.k - a.k);
    for (let i = 0; i < 4; i++) { const l = L[i], p = U.uDyn.value[i], c = U.uDynC.value[i]; if (!l) { p.set(0, -99, 0, 1); c.set(0, 0, 0); continue; } const k = 1 - l.t / l.life; p.set(l.x, l.y, l.z, l.r); c.set(l.c[0] * k, l.c[1] * k, l.c[2] * k); }
  }, clear() { this.list.length = 0; this.update(0, 0, 0); },
};
const GLSL_GLOW = /* glsl */`
uniform sampler2D uWarm; uniform float uWarmK, uSnow; uniform vec4 uDyn[4]; uniform vec3 uDynC[4]; uniform vec3 uCam;
vec3 glowAt(vec3 w, vec3 n){
  vec4 t = texture2D(uWarm, w.xz/WSPAN+.5); vec3 g = t.rgb*t.rgb*1.55*uWarmK*exp(-max(w.y-.6, 0.)*.24)*(.93+.07*sin(uTime*7.+w.x*.6+w.z*.8)*sin(uTime*4.3+w.x*.3));
  for (int i = 0; i < 4; i++) { vec3 d = uDyn[i].xyz-w; float a = max(0., 1.-dot(d, d)/(uDyn[i].w*uDyn[i].w)); g += uDynC[i]*a*a*(.4+.6*max(0., dot(n, normalize(d+vec3(0.,.01,0.))))); }
  return g; }
/** Ice crystals that catch the light as the camera moves. */
float sparkle(vec3 w){ vec2 q = w.xz*24., c = floor(q); float h = fract(sin(dot(c, vec2(12.9898, 78.233)))*43758.5453); vec2 f = fract(q)-.5-(vec2(fract(h*91.7), fract(h*57.3))-.5)*.6; return step(.968, h)*smoothstep(.05, .0, dot(f, f))*pow(.5+.5*sin(h*977.+(uCam.x+uCam.z)*2.3+uTime*.7), 14.); }`.replace('WSPAN', WARM_SPAN.toFixed(1));

const GLSL_ZONE = /* glsl */`
uniform vec4 uZone; uniform float uTime;
vec3 zoneTint(vec3 c, vec3 w){
  float n = sin(w.x*.7+uTime*1.3)*.3 + sin(w.z*.9-uTime)*.3 + sin((w.x+w.z)*1.9+uTime*2.1)*.15;
  float d = length(w.xz-uZone.xy)-uZone.z;
  float k = smoothstep(-.3, 1.8, d+n)*uZone.w;
  float g = dot(c, vec3(.3,.59,.11));
  vec3 gl = mix(vec3(g), c, .35)*vec3(.62,.36,1.05)*.72 + vec3(.045,.0,.085);
  c = mix(c, gl, k);
  float e = exp(-abs(d+n*.6)*1.7)*uZone.w;
  return c + vec3(.8,.22,1.)*e*.6;
}`;
const GLSL_IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }';

/**
 * Turns a MeshLambertMaterial into the game's look: soft wrapped light with warm terminators, a sky rim,
 * per-vertex gloss highlights, the storm tint, wind sway, and dissolving of anything between camera and player.
 * The gloss attribute carries more than shine: negative = keep snow off, 2 and up = a light bulb (the fraction is its twinkle phase).
 * snow: true lets snow settle on upward faces.
 */
function litMaterial({ sway = false, dissolve = false, rim = 0.35, flash = false, snow = false, side = THREE.FrontSide, warm = 1, ...params } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side, ...params });
  m.userData.u = flash ? { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uFade: { value: 1 }, uGlow: { value: new V3() } } : {};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, m.userData.u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float gloss; varying float vGloss; varying vec3 vW;
        uniform float uTime, uWind; ${sway ? 'attribute float sway;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGloss = gloss;
        ${sway ? `{ float ph = transformed.x*.35 + transformed.z*.27;
          transformed.x += sway*uWind*(sin(uTime*1.35+ph)*.6 + sin(uTime*2.9+ph*2.3)*.25);
          transformed.z += sway*uWind*(cos(uTime*1.1+ph*1.2)*.4); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vW = (modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          vW = (modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vGloss; varying vec3 vW; uniform vec3 uSunV;
        ${dissolve ? 'uniform vec3 uFocus; uniform float uFocusOn;' : ''}
        ${flash ? 'uniform vec4 uFlash; uniform float uFade; uniform vec3 uGlow;' : ''}
        ${GLSL_ZONE} ${GLSL_IGN} ${GLSL_GLOW}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 Wn = normalize((vec4(normal, 0.)*viewMatrix).xyz); float bulb = step(1.5, vGloss), Gl = bulb > .5 ? .9 : abs(vGloss);
        ${snow ? `float nz = sin(vW.x*2.3+vW.y*1.7)*sin(vW.z*2.1-vW.y*1.3)+.5*sin(vW.x*5.7+vW.z*4.9); float sn = smoothstep(.52, .8, Wn.y+nz*.09)*step(-.001, vGloss)*(1.-bulb)*(1.-smoothstep(1., 1.2, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
        sn *= smoothstep(1.-uSnow*1.25, 1.1-uSnow, .5+nz*.25); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.87,.97), sn); Gl = mix(Gl, .08, sn);` : ''}`)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment
        .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = smoothstep(-.18, .92, dot( geometryNormal, directLight.direction ));')
        .replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color * mix(vec3(1.,${(1 - 0.3 * warm).toFixed(2)},${(1 - 0.45 * warm).toFixed(2)}), vec3(1.), smoothstep(.0,.55,dotNL));`))
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${dissolve ? `if (uFocusOn > .5) { vec3 vp = -vViewPosition;
          if (vp.z > uFocus.z + 1.1) { float dd = length(vp.xy - uFocus.xy*(vp.z/uFocus.z));
            if (smoothstep(1.3, 3.1, dd) < ign(gl_FragCoord.xy)*.86+.02) discard; } }` : ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 Vn = normalize(vViewPosition);
        float fr = pow(1.-saturate(dot(normal, Vn)), 3.);
        outgoingLight += fr*${rim.toFixed(2)}*(diffuseColor.rgb*.7+.3)*vec3(.72,.88,1.);
        float sp = pow(saturate(dot(normal, normalize(uSunV+Vn))), mix(12.,110.,Gl));
        outgoingLight += Gl*sp*vec3(1.,.96,.86)*.95;
        ${snow ? 'outgoingLight += sn*sparkle(vW)*vec3(1.3,1.5,1.9);' : ''}
        outgoingLight += diffuseColor.rgb*glowAt(vW, Wn);
        if (bulb > .5) outgoingLight = diffuseColor.rgb*(vGloss > 2.99 ? .92+.08*sin(uTime*6.+vW.x*2.) : .4+.95*pow(.5+.5*sin(uTime*2.1+fract(vGloss)*6.2832), 1.6));
        outgoingLight = ${flash ? 'mix(zoneTint(outgoingLight, vW), outgoingLight, .55)' : 'zoneTint(outgoingLight, vW)'};
        ${flash ? 'outgoingLight += uGlow*(.25+fr*1.6); outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a); diffuseColor.a *= uFade;' : ''}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `lit${+sway}${+dissolve}${rim}${+flash}${warm}${+snow}`;
  return m;
}

/** Accumulates primitives into one buffer. mode 'skin' keeps bone indices/weights, 'world' keeps wind sway. */
class GeoBuilder {
  constructor(mode = 'world') { this.mode = mode; this.p = []; this.n = []; this.c = []; this.g = []; this.i = []; this.si = []; this.sw = []; this.s = []; }
  get count() { return this.p.length / 3; }
  /** Add a THREE geometry. o: {mat, color|colorFn, gloss, bone, sway|swayFn, flat, inside: face inwards} */
  add(geo, o = {}) {
    let g = geo;
    if (o.flat && g.index) g = g.toNonIndexed();
    if (o.flat) g.computeVertexNormals();
    const pos = g.attributes.position, nor = g.attributes.normal, base = this.count;
    const m = o.mat || new THREE.Matrix4(), nm = new THREE.Matrix3().getNormalMatrix(m), flip = (m.determinant() < 0) !== !!o.inside;
    const v = new V3(), nn = new V3(), l = new V3();
    for (let k = 0; k < pos.count; k++) {
      l.fromBufferAttribute(pos, k); v.copy(l).applyMatrix4(m); nn.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); if (o.inside) nn.negate();
      this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z);
      const c = o.colorFn ? o.colorFn(l, v, nn) : o.color || [1, 1, 1];
      this.c.push(c[0], c[1], c[2]);
      this.g.push(o.gloss || 0);
      if (this.mode === 'skin') { this.si.push(o.bone || 0, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
      else this.s.push(o.swayFn ? o.swayFn(v) : o.sway || 0);
    }
    const idx = g.index ? g.index.array : null, cnt = idx ? idx.length : pos.count;
    for (let k = 0; k < cnt; k += 3) {
      const a = base + (idx ? idx[k] : k), b = base + (idx ? idx[k + 1] : k + 1), c = base + (idx ? idx[k + 2] : k + 2);
      flip ? this.i.push(a, c, b) : this.i.push(a, b, c);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3));
    g.setAttribute('color', F(this.c, 3)); g.setAttribute('gloss', F(this.g, 1));
    if (this.mode === 'skin') {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.si), 4)); g.setAttribute('skinWeight', F(this.sw, 4));
    } else g.setAttribute('sway', F(this.s, 1));
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** Compose a matrix from position, euler rotation and scale (number or [x,y,z]). */
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(new V3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), Array.isArray(s) ? new V3(...s) : new V3(s, s, s));

/** Reads a baked geometry back so it can be stamped many times into a chunk with tint and transform. */
function stamp(builder, geo, mat, tint = null) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, C = geo.attributes.color.array, G = geo.attributes.gloss.array, S = geo.attributes.sway.array, I = geo.index.array;
  const e = mat.elements, sc = Math.hypot(e[0], e[1], e[2]), base = builder.count, n = P.length / 3;
  for (let k = 0; k < n; k++) {
    const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], a = N[k * 3], b = N[k * 3 + 1], c = N[k * 3 + 2];
    builder.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    const nx = e[0] * a + e[4] * b + e[8] * c, ny = e[1] * a + e[5] * b + e[9] * c, nz = e[2] * a + e[6] * b + e[10] * c, l = Math.hypot(nx, ny, nz) || 1;
    builder.n.push(nx / l, ny / l, nz / l);
    tint ? builder.c.push(C[k * 3] * tint[0], C[k * 3 + 1] * tint[1], C[k * 3 + 2] * tint[2]) : builder.c.push(C[k * 3], C[k * 3 + 1], C[k * 3 + 2]);
    builder.g.push(G[k]); builder.s.push(S[k] * sc);
  }
  for (let k = 0; k < I.length; k++) builder.i.push(base + I[k]);
}
