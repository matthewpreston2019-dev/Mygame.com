/** Painted backdrops for close camera shots: starry blue hour with northern lights for the menu, a clear winter dusk for the victory scene. */
const skyTex = {}; function skyTexture(dusk) {
  if (skyTex[dusk]) return skyTex[dusk]; const W = 2048, H = 1152, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, H * 0.5), stops = dusk ? [[0, '#071331'], [0.3, '#10275a'], [0.62, '#2c4f92'], [0.86, '#7f86bd'], [1, '#d9a3a8']] : [[0, '#1b3f86'], [0.4, '#4f7fc4'], [0.75, '#c9a6c8'], [1, '#ffd2a8']]; for (const [p, q] of stops) g.addColorStop(p, q); c.fillStyle = g; c.fillRect(0, 0, W, H); const rng = makeRng(25), Y = H * 0.5;
  for (let i = 0; i < (dusk ? 520 : 90); i++) { const y = rng() ** 1.5 * Y * 0.86, r = 0.5 + rng() ** 5 * 2.2; c.fillStyle = `rgba(${rng() < 0.3 ? '255,226,190' : '214,230,255'},${(0.35 + rng() * 0.65) * (1 - y / Y)})`; c.beginPath(); c.arc(rng() * W, y, r, 0, TAU); c.fill(); }
  c.globalCompositeOperation = 'lighter'; for (let b = 0; b < 3; b++) { const y0 = Y * (0.2 + b * 0.13), ph = rng() * 9, hue = [[70, 255, 190], [90, 200, 255], [170, 110, 255]][b]; for (let x = 0; x < W; x += 4) { const y = y0 + Math.sin(x * 0.0032 + ph) * 60 + Math.sin(x * 0.0091 + ph * 2) * 22, a = (0.035 + 0.05 * Math.max(0, Math.sin(x * 0.0043 + ph * 3))) * (0.7 + 0.3 * Math.sin(x * 0.07 + Math.sin(x * 0.013) * 5)) * (dusk ? 1.5 : 0.35), h = 130 + Math.sin(x * 0.006 + ph) * 50, q = c.createLinearGradient(0, y - h, 0, y + 26); q.addColorStop(0, `rgba(${hue},0)`); q.addColorStop(0.75, `rgba(${hue},${a})`); q.addColorStop(1, `rgba(${hue},0)`); c.fillStyle = q; c.fillRect(x, y - h, 4, h + 26); } }
  if (dusk) { const mx = W * 0.79, my = Y * 0.27, m = c.createRadialGradient(mx, my, 20, mx, my, 260); m.addColorStop(0, 'rgba(210,225,255,.5)'); m.addColorStop(0.25, 'rgba(150,180,255,.16)'); m.addColorStop(1, 'rgba(120,150,255,0)'); c.fillStyle = m; c.fillRect(mx - 260, my - 260, 520, 520); } c.globalCompositeOperation = 'source-over'; if (dusk) { const mx = W * 0.79, my = Y * 0.27; c.fillStyle = '#f4f3ea'; c.beginPath(); c.arc(mx, my, 34, 0, TAU); c.fill(); c.fillStyle = 'rgba(190,200,225,.5)'; for (const [x, y, r] of [[-10, -8, 7], [11, 4, 9], [-4, 14, 5], [14, -14, 4]]) { c.beginPath(); c.arc(mx + x, my + y, r, 0, TAU); c.fill(); } }
  for (let l = 0; l < 3; l++) { const col = dusk ? ['#5a6fae', '#3f5492', '#2b3d72'][l] : ['#a9a9d6', '#8794c8', '#6d80b8'][l], cap = dusk ? ['#93a6dc', '#7f94cf', '#6b82c0'][l] : ['#f1dfe8', '#dfd9ee', '#cdd2ec'][l], base = Y * (0.86 + l * 0.06), amp = 90 - l * 22, f = x => base - amp * (0.5 * Math.abs(((x * 0.0021 + l * 0.37) % 1) * 2 - 1) + 0.35 * Math.abs(((x * 0.0057 + l * 0.61) % 1) * 2 - 1) + 0.15 * Math.abs(((x * 0.017 + l) % 1) * 2 - 1)); c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) c.lineTo(x, f(x)); c.lineTo(W, H); c.fill(); c.fillStyle = cap; for (let x = 0; x < W; x += 4) { const y = f(x), h = Math.max(0, (base - amp * 0.42 - y) * 0.75 + Math.sin(x * 0.09) * 6); if (h > 0) c.fillRect(x, y, 4, h); } }
  const t = skyTex[dusk] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Light keyframes: sun colour + strength, sky, bounce from the snow, sky strength, lamp strength, light on unlit surfaces, reflected sky, exposure.
 * A match drifts from golden afternoon (0) through sunset (1) to a moonlit night full of lamps (2).
 */
const SKY = [
  { sun: [1, 0.83, 0.6], si: 2.9, hemi: [0.5, 0.66, 1], gnd: [0.42, 0.47, 0.6], hi: 1.42, warm: 0.42, day: [0.96, 0.95, 0.98], refl: [0.75, 0.85, 1], exp: 0.93, shade: [0.95, 0.99, 1.08], light: [1.03, 1, 0.96] },
  { sun: [1, 0.6, 0.42], si: 2.5, hemi: [0.46, 0.53, 1], gnd: [0.44, 0.38, 0.58], hi: 1.45, warm: 1.05, day: [0.86, 0.72, 0.84], refl: [1, 0.66, 0.66], exp: 1, shade: [0.92, 0.95, 1.13], light: [1.05, 0.99, 0.95] },
  { sun: [0.66, 0.77, 1], si: 1.7, hemi: [0.33, 0.43, 0.84], gnd: [0.28, 0.29, 0.48], hi: 1.55, warm: 1.9, day: [0.44, 0.53, 0.8], refl: [0.35, 0.5, 0.9], exp: 1.12, shade: [0.9, 0.97, 1.14], light: [1.04, 1, 0.97] },
  { sun: [0.72, 0.76, 1], si: 1.9, hemi: [0.3, 0.42, 0.95], gnd: [0.34, 0.27, 0.4], hi: 1.7, warm: 1.35, day: [0.5, 0.56, 0.86], refl: [0.4, 0.5, 0.95], exp: 1.08, shade: [0.93, 0.97, 1.12], light: [1.05, 1, 0.95] },
];

// One generated island plus everything needed to light and decorate it. Shared by the menu and the match on it.
class Arena {
  constructor(stage, scene, seed) { this.seed = seed; this.map = new GameMap(seed); this.stage = stage; this.scene = scene; this.wv = new WorldView(this.map, scene, stage.q); this.fx = new FX(scene); this.fx.map = this.map; this.fx.detail = stage.fx; this.snow = new Snowfall(scene); this.lights = new LightRig(scene, stage, 23); this.dusk = 0; }
  *build() { yield* this.wv.build(); shotGeometries(); this.spot = this.menuSpot(); }
  /** Open ground with the great tree in the distance: hero in front, camera facing the tree, festive set dressing around them. */
  menuSpot() {
    const m = this.map; let best = null;
    for (let i = 0; i < 72; i++) for (const R of [11.5, 13, 14, 15, 16, 17, 18.2, 19.5, 21]) {
      const a = i / 48 * TAU, off = -0.26, dx = Math.sin(a), dz = Math.cos(a), h = { x: dx * R, z: dz * R }, y = a + off, fx = Math.sin(y), fz = Math.cos(y), c = { x: h.x + fx * 7.7, z: h.z + fz * 7.7 }; let s = 6 * (fx * SUN_DIR.x + fz * SUN_DIR.z) / hyp(SUN_DIR.x, SUN_DIR.z) - Math.abs(R - 16) * 0.3;
      if (m.shore(h.x, h.z) < 9 || m.height(h.x, h.z) < -0.05 || m.height(h.x - fx * 5, h.z - fz * 5) < -0.1) s -= 25; if (m.height(c.x, c.z) < -0.2) s -= 8;
      for (const o of m.obstacles) { const rx = o.x - h.x, rz = o.z - h.z, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx) - (o.h > 2 ? 1.9 : 0); if (along > -0.7 && along < 8.8 && side - o.r < Math.max(0.8, (7.9 - along) * 0.45)) s -= 60; /* would stand in the picture */ if (along > -3.4 && along < 8.6 && side < o.r + (along > 0 ? lerp(2.6, 1.2, along / 8.6) : 3.6)) s -= 11; else if (along <= -3.4 && along > -R && side < o.r + 1.6 && o.h > 2.4) s -= 2; }
      for (const b of m.bushes) { const rx = b.x - h.x, rz = b.z - h.z, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx); if (along > -2.5 && along < 9 && side < b.r + 1.8) s -= 6; } for (const q of m.crates) if (hyp(q.x - h.x, q.z - h.z) < 2.4) s -= 5;
      if (!best || s > best.s) best = { s, x: h.x, z: h.z, yaw: y };
    }
    const q = best; q.fire = { x: q.x - Math.sin(q.yaw) * 1.9 - Math.cos(q.yaw) * 2.3, z: q.z - Math.cos(q.yaw) * 1.9 + Math.sin(q.yaw) * 2.3 }; this.dressing(q); return q;
  }
  /** Extra props that only exist while the menu is open. Local axes: +x right on screen, +z towards the camera. */
  dressing(q) {
    const g = new GeoBuilder('world'), B = M4(q.x, 0, q.z, 0, q.yaw, 0), put = (kind, v, x, z, r = 0, s = 1) => stamp(g, propGeometry(kind, v), B.clone().multiply(M4(x, 0, z, 0, r, 0, s)));
    put('bigtree', 0, 2.75, -4.4, 0.3, 0.54); put('xmastree', 0, -5.6, -5.2, 1.2, 1.25); put('pine', 2, 7.6, -7.5, 0, 1.5); put('pine', 1, -8.6, -8.2, 0, 1.6); put('snowpine', 0, 10.8, -11, 0, 1.7); put('snowpine', 1, -3.4, -11.5, 0, 1.4); put('snowman', 0, 4.55, -0.9, -0.6, 0.78); put('xmastree', 2, 6.6, -5.2, 0.2, 1.1); put('lamp', 1, -1.95, -1.6, 0, 1); put('lamp', 0, 6.2, -1.6, 0, 1.05); put('campfire', 0, -2.3, -1.9 + 0.0, 0, 0.001); put('cane', 0, -4.1, -2.4, 0.25, 0.72); put('cane', 1, 3.7, 0.7, 2.8, 0.42);
    const G = (x, z, s, i, y = 0, r = 0) => gift(g, B.clone().multiply(M4(x, y, z, 0, r, 0)), s, s * (0.7 + (i % 3) * 0.16), s * 0.94, PAPER[i % 5], RIBBON[i % 5], { dots: i % 2 === 0 }); G(1.55, -0.55, 0.62, 0, 0, 0.3); G(1.62, -0.62, 0.4, 1, 0.44, -0.4); G(2.2, 0.15, 0.42, 2, 0, 0.8); G(-1.5, -0.7, 0.55, 3, 0, -0.35); G(-2.1, -0.15, 0.4, 4, 0, 0.5); G(-1.62, -0.75, 0.34, 1, 0.48, 0.2); G(1.15, 0.45, 0.3, 4, 0, -0.5); G(4.1, -2.1, 0.7, 0, 0, 0.6); G(-4.9, -3.3, 0.8, 2, 0, 0.2);
    const V = (x, y, z) => { const e = new V3(x, y, z).applyMatrix4(B); return [e.x, e.y, e.z]; }; lightString(g, V(-5.6, 5.1, -5.2), V(-1.95, 3.0, -1.6), 0.7, 16); lightString(g, V(2.75, 3.6, -3.9), V(-1.95, 3.0, -1.6), 0.8, 20); lightString(g, V(6.2, 3.1, -1.6), V(2.75, 3.6, -3.9), 0.6, 14); lightString(g, V(-5.6, 5.1, -5.2), V(4.4, 4.9, -3.6), 0.9, 30, -1);
    this.set = this.wv.mesh(g.build(), this.wv.decorMat); this.menuLights = [[-1.95, 2.3, -1.4, 6.5, [2.1, 1.15, 0.45]], [6.2, 2.3, -1.4, 5.5, [1.6, 0.9, 0.35]], [4.4, 1.6, -2.4, 4.6, [1.1, 0.6, 0.35]], [1.9, 1.7, 3.4, 5.4, [0.95, 0.6, 0.38]]].map(([x, y, z, r, c]) => { const e = V(x, y, z); return { x: e[0], y: e[1], z: e[2], r, c }; });
  }
  menuGlow() { for (const l of this.menuLights) DynLights.add(l.x, l.y, l.z, l.r, l.c, 1e9); }
  /** 1 = starlit menu diorama with a painted sky, 0 = the match. */
  mood(k) {
    this.dusk = k; if (this.set) this.set.visible = !!k; DynLights.clear(); const q = this.spot; q && k ? U.uClear.value.set(q.x + Math.sin(q.yaw) * 3, q.z + Math.cos(q.yaw) * 3, 6) : U.uClear.value.set(0, 0, -9); if (k) this.menuGlow(); const f = this.scene.fog || (this.scene.fog = new THREE.Fog('#8f9ac8', 20, 46)); f.color.set('#7f8cc4'); f.near = k ? 12 : 400; f.far = k ? 74 : 900; this.scene.background = k ? skyTexture(true) : new THREE.Color('#16406b'); this.sky(k ? SKY[3] : SKY[0]); U.uSnow.value = k ? 0.95 : 0.72;
  }
  /** Time of day during a match, 0-2, blended between keyframes. */
  daytime(t) { const i = Math.min(1, Math.floor(t)), a = SKY[i], b = SKY[i + 1], k = smooth(0, 1, t - i), q = this.mixSky || (this.mixSky = {}); for (const n in a) q[n] = Array.isArray(a[n]) ? mixCol(a[n], b[n], k) : lerp(a[n], b[n], k); this.sky(q); }
  sky(q) {
    const L = this.lights, o = this.stage.post.out.uniforms; L.sun.color.setRGB(...q.sun); L.sun.intensity = q.si; L.hemi.color.setRGB(...q.hemi); L.hemi.groundColor.setRGB(...q.gnd); L.hemi.intensity = q.hi; U.uWarmK.value = q.warm; U.uDay.value.set(...q.day); U.uSkyC.value.set(...q.refl); o.uExp.value = q.exp; o.uShade.value.set(...q.shade); o.uLight.value.set(...q.light);
  }
  destroy() { this.wv.destroy(); this.snow.dispose(); for (const p of [this.fx.prints, this.fx.decals, this.fx.marks, this.fx.parts]) { this.scene.remove(p.mesh); p.geo.dispose(); } this.fx.mat.uniforms.map.value.dispose(); this.fx.mat.dispose(); this.scene.remove(this.lights.sun, this.lights.sun.target, this.lights.hemi); this.lights.sun.dispose(); }
}
