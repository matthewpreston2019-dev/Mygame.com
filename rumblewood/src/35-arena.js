/** Painted backdrop for close camera shots: golden dusk for the menu, clear day for the victory scene. */
const skyTex = {}; function skyTexture(dusk) {
  if (skyTex[dusk]) return skyTex[dusk]; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, dusk ? 230 : 250), stops = dusk ? [[0, '#123f52'], [0.34, '#2f7078'], [0.62, '#8ba68b'], [0.84, '#f0b878'], [1, '#ffcf8f']] : [[0, '#2f8fd0'], [0.45, '#6cc3e8'], [0.8, '#c4ecf0'], [1, '#fff2cf']]; for (const [p, q] of stops) g.addColorStop(p, q); c.fillStyle = g; c.fillRect(0, 0, 1024, 576);
  const rng = makeRng(5); for (let i = 0; i < 9; i++) { const y = 40 + rng() * 120, x = rng() * 1024, w = 160 + rng() * 260; for (let j = 0; j < 14; j++) { const r = 10 + rng() * 22, a = c.createRadialGradient(0, 0, 0, 0, 0, r), k = dusk ? `255,${200 + y * 0.2 | 0},${150 + y * 0.3 | 0}` : '255,255,255'; a.addColorStop(0, `rgba(${k},${dusk ? 0.1 : 0.3})`); a.addColorStop(1, `rgba(${k},0)`); c.save(); c.translate(x + (rng() - 0.5) * w, y + (rng() - 0.5) * 10); c.scale(3.4, dusk ? 0.5 : 0.8); c.fillStyle = a; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); } }
  const t = skyTex[dusk] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// One generated island plus everything needed to light and decorate it. Shared by the menu and the match on it.
class Arena {
  constructor(stage, scene, seed) { this.seed = seed; this.map = new GameMap(seed); this.stage = stage; this.scene = scene; this.wv = new WorldView(this.map, scene, stage.q); this.fx = new FX(scene); this.fx.map = this.map; this.fx.detail = stage.o.fx; this.lights = new LightRig(scene, stage, 23); this.dusk = 0; }
  *build() { yield* this.wv.build(); shotGeometries(); this.spot = this.menuSpot(); }
  /** A camp with a clear view: hero beside the fire, camera in front, tents and trees behind. */
  menuSpot() {
    const m = this.map; let best = null;
    for (const p of m.pois.filter(q => q.kind === 'camp')) for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, dx = Math.sin(a), dz = Math.cos(a), h = { x: p.x + dx * 2.15 + dz * 0.95, z: p.z + dz * 2.15 - dx * 0.95 }, c = { x: h.x + dx * 7.4, z: h.z + dz * 7.4 }; let s = 9 * (dx * SUN_DIR.x + dz * SUN_DIR.z) / hyp(SUN_DIR.x, SUN_DIR.z); // sun on the face
      if (m.height(c.x, c.z) < -0.2 || m.height(h.x, h.z) < -0.05) s -= 12; for (const o of m.obstacles) { const dh = hyp(o.x - h.x, o.z - h.z) - o.r, dc = hyp(o.x - c.x, o.z - c.z) - o.r; if (dh < 0.75) s -= 25; if (dc < 1.3) s -= 9; const along = (o.x - h.x) * dx + (o.z - h.z) * dz, side = Math.abs((o.x - h.x) * dz - (o.z - h.z) * dx); if (along > 0.5 && along < 8 && side < o.r + 1.5) s -= 7; if (along < -3 && along > -22 && side < -along * 0.5 && o.h > 3) s += 0.5; if (o.kind === 'tent' && along < 0.5) s += 2.5; }
      for (const b of m.bushes) if (hyp(b.x - h.x, b.z - h.z) < b.r + 1) s -= 4; else if (hyp(b.x - c.x, b.z - c.z) < b.r + 1.4) s -= 5; if (m.biome(p.x, p.z) === BIOME.SNOW) s -= 3; if (m.shore(h.x - dx * 26, h.z - dz * 26) < 4) s -= 5;
      if (!best || s > best.s) best = { s, x: h.x, z: h.z, yaw: a, fire: p };
    }
    return best || { x: 10, z: 0, yaw: 0, fire: { x: 8, z: 0 } };
  }
  /** 0 = match daylight, 1 = campfire dusk for the menu. */
  mood(k) {
    this.dusk = k; const L = this.lights; L.sun.color.setRGB(lerp(1, 1, k), lerp(0.87, 0.66, k), lerp(0.63, 0.36, k)); L.sun.intensity = lerp(3.3, 2.5, k); L.hemi.color.setRGB(lerp(0.52, 0.2, k), lerp(0.72, 0.42, k), lerp(1, 0.72, k)); L.hemi.groundColor.setRGB(lerp(0.195, 0.14, k), lerp(0.254, 0.13, k), lerp(0.068, 0.11, k)); L.hemi.intensity = lerp(1.5, 1.55, k);
    const f = this.scene.fog || (this.scene.fog = new THREE.Fog('#c98d5e', 20, 46)); f.color.set('#b98a63'); f.near = k ? 13 : 400; f.far = k ? 62 : 900; this.scene.background = k ? skyTexture(true) : new THREE.Color('#1b6d96');
  }
  destroy() { this.wv.destroy(); for (const p of [this.fx.decals, this.fx.marks, this.fx.parts]) { this.scene.remove(p.mesh); p.geo.dispose(); } this.fx.mat.uniforms.map.value.dispose(); this.fx.mat.dispose(); this.scene.remove(this.lights.sun, this.lights.sun.target, this.lights.hemi); this.lights.sun.dispose(); }
}
