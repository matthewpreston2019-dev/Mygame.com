// Weapon, pickup and projectile models. Weapons point along +Z with the rear grip at the origin.
const L = hexLin;
const cyl = (rt, rb, h, n = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
const alongZ = (x, y, z, s = 1) => M4(x, y, z, Math.PI / 2, 0, 0, s);
const WEAPON_ART = {
  scatter: { grip2: [0, 0.02, 0.36], muzzle: 0.86, build(g, tint) {
    const s = new Sculpt();
    s.cone([0, -0.02, -0.26], [0, 0.03, 0.02], 0.1, 0.065, '#8a5230', { k: 0.06 }).cone([0, -0.18, -0.02], [0, 0.0, 0.03], 0.05, 0.05, '#6d3f24', { k: 0.05 });
    s.box([0, 0.05, 0.16], [0.085, 0.09, 0.17], 0.05, '#4a5468', { k: 0.03, gloss: 0.5 });
    s.cone([0, 0.07, 0.3], [0, 0.07, 0.6], 0.085, 0.09, '#5d6880', { k: 0.03, gloss: 0.6 }).cone([0, 0.0, 0.26], [0, 0.0, 0.46], 0.07, 0.065, '#8a5230', { k: 0.02 });
    s.into(g, { cell: 0.032, ao: 0.6 });
    g.add(cyl(0.21, 0.09, 0.26, 18, true), { mat: alongZ(0, 0.07, 0.72), color: tint, gloss: 0.7 });
    g.add(cyl(0.2, 0.08, 0.26, 18, true), { mat: alongZ(0, 0.07, 0.72), color: L('#201a22'), inside: true });
    g.add(torus(0.21, 0.028, 22), { mat: M4(0, 0.07, 0.85), color: tint, gloss: 0.8 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(new THREE.ConeGeometry(0.03, 0.1, 5), { mat: M4(Math.cos(a) * 0.2, 0.07 + Math.sin(a) * 0.2, 0.9, Math.PI / 2, 0, 0), color: L('#fff3d6'), gloss: 0.5 }); }
  } },
  rattle: { grip2: [0, 0.0, 0.4], muzzle: 0.98, build(g, tint) {
    const s = new Sculpt();
    s.box([0, 0.04, 0.12], [0.075, 0.085, 0.24], 0.04, '#56704a', { k: 0.03, gloss: 0.3 }).cone([0, -0.18, -0.03], [0, 0, 0.02], 0.05, 0.05, '#39492f', { k: 0.04 });
    s.cone([0, 0.03, -0.12], [0, 0.0, -0.34], 0.055, 0.085, '#39492f', { k: 0.03 });
    s.into(g, { cell: 0.032, ao: 0.6 });
    g.add(cyl(0.042, 0.042, 0.52, 12), { mat: alongZ(0, 0.06, 0.6), color: L('#3a4150'), gloss: 0.7 });
    for (let i = 0; i < 5; i++) g.add(torus(0.062 - i * 0.004, 0.026, 14), { mat: M4(0, 0.06, 0.42 + i * 0.1), color: i % 2 ? L('#f0dfae') : tint, gloss: 0.4 });
    g.add(cyl(0.062, 0.05, 0.1, 12), { mat: alongZ(0, 0.06, 0.92), color: L('#2a2f3b'), gloss: 0.7 });
    for (let i = 0; i < 4; i++) g.add(new THREE.SphereGeometry(0.085 - i * 0.008, 12, 8), { mat: M4(0, -0.09 - i * 0.075, 0.2 + i * 0.03, 0, 0, 0, [1, 0.62, 1]), color: i % 2 ? L('#f0dfae') : L('#d9b56a'), gloss: 0.3 });
    g.add(new THREE.BoxGeometry(0.03, 0.07, 0.12), { mat: M4(0, 0.16, 0.08), color: tint, gloss: 0.5 });
  } },
  longfang: { grip2: [0, 0.0, 0.42], muzzle: 1.5, build(g, tint) {
    const s = new Sculpt();
    s.cone([0, 0.0, -0.42], [0, 0.03, 0.05], 0.11, 0.06, '#5b3a5e', { k: 0.05 }).cone([0, -0.17, -0.04], [0, 0, 0.03], 0.045, 0.05, '#432a47', { k: 0.05 }).box([0, 0.03, 0.26], [0.065, 0.07, 0.24], 0.04, '#5b3a5e', { k: 0.05 });
    s.into(g, { cell: 0.032, ao: 0.6 });
    g.add(cyl(0.032, 0.045, 0.92, 12), { mat: alongZ(0, 0.06, 0.9), color: L('#454c5e'), gloss: 0.8 });
    g.add(new THREE.ConeGeometry(0.07, 0.3, 12), { mat: alongZ(0, 0.06, 1.42), color: L('#fff3d6'), gloss: 0.8 });
    g.add(torus(0.06, 0.028, 14), { mat: M4(0, 0.06, 1.26), color: tint, gloss: 0.8 }); g.add(torus(0.055, 0.022, 14), { mat: M4(0, 0.06, 0.66), color: tint, gloss: 0.8 });
    g.add(cyl(0.055, 0.055, 0.32, 14), { mat: alongZ(0, 0.2, 0.18), color: L('#2a2f3b'), gloss: 0.8 });
    g.add(cyl(0.075, 0.055, 0.08, 14), { mat: alongZ(0, 0.2, 0.36), color: tint, gloss: 0.8 });
    g.add(new THREE.CircleGeometry(0.065, 14), { mat: M4(0, 0.2, 0.405), color: [0.3, 1.4, 1.8], gloss: 1 });
  } },
  gourd: { grip2: [0, -0.04, 0.38], muzzle: 0.82, build(g, tint) {
    const s = new Sculpt();
    s.ball([0, 0.08, -0.02], [0.19, 0.19, 0.2], '#ef8a24', { k: 0.1, gloss: 0.4 }).ball([0, 0.07, 0.3], [0.13, 0.13, 0.2], '#f39c2f', { k: 0.12, gloss: 0.4 }).cone([0, 0.07, 0.42], [0, 0.07, 0.72], 0.11, 0.16, '#ef8a24', { k: 0.08, gloss: 0.4 });
    s.cone([0, 0.1, -0.2], [0.03, 0.2, -0.32], 0.04, 0.03, '#4e7d34', { k: 0.03 }).cone([0, -0.18, 0], [0, 0, 0.03], 0.05, 0.05, '#6d3f24', { k: 0.04 });
    s.paint([0, 0, 0], 1, '#c4621a', { soft: 0.03, fn: (x, y, z) => (z < 0.5 && z > -0.2 ? Math.abs(Math.sin(Math.atan2(y - 0.08, x) * 4)) * 0.1 - 0.02 : 1) });
    s.into(g, { cell: 0.034, ao: 0.6 });
    g.add(cyl(0.165, 0.15, 0.07, 18), { mat: alongZ(0, 0.07, 0.74), color: tint, gloss: 0.7 });
    g.add(new THREE.CircleGeometry(0.13, 18), { mat: M4(0, 0.07, 0.777), color: L('#2a1408') });
    g.add(torus(0.125, 0.025, 18), { mat: M4(0, 0.07, 0.42), color: L('#4e7d34') });
    g.add(new THREE.SphereGeometry(1, 8, 6), { mat: M4(0.1, 0.24, -0.16, 0.4, 0.6, 0.5, [0.14, 0.02, 0.09]), color: L('#5fa03c') });
  } },
  hive: { grip2: [0, -0.02, 0.34], muzzle: 0.74, build(g, tint) {
    for (let i = 0; i < 6; i++) { const t = i / 5; g.add(new THREE.TorusGeometry(0.075 + Math.sin(t * Math.PI * 0.86 + 0.25) * 0.105, 0.062, 8, 20), { mat: M4(0, 0.08, -0.04 + i * 0.105), color: i % 2 ? L('#f2b430') : L('#d98f1d'), gloss: 0.25 }); }
    g.add(new THREE.SphereGeometry(0.15, 14, 10), { mat: M4(0, 0.08, 0.2, 0, 0, 0, [1.05, 1.05, 1.9]), color: L('#c77f14') });
    g.add(cyl(0.12, 0.13, 0.1, 6), { mat: alongZ(0, 0.08, 0.6), color: tint, gloss: 0.7 });
    g.add(new THREE.CircleGeometry(0.09, 6), { mat: M4(0, 0.08, 0.655, 0, 0, Math.PI / 6), color: L('#3a1d05') });
    g.add(new THREE.ConeGeometry(0.05, 0.22, 8), { mat: M4(0, -0.12, 0.0, Math.PI, 0, 0), color: L('#6d3f24') });
    g.add(cyl(0.05, 0.05, 0.24, 8), { mat: M4(0, -0.06, 0), color: L('#6d3f24') });
    for (const [x, y, z] of [[0.17, 0.2, 0.3], [-0.16, 0.22, 0.05]]) g.add(new THREE.SphereGeometry(0.036, 8, 6), { mat: M4(x, y, z, 0, 0, 0, [1, 0.8, 1.4]), color: L('#ffd23f'), gloss: 0.4 });
  } },
  hammer: { grip2: [0, 0, 0.34], muzzle: 0.9, build(g, tint) {
    const s = new Sculpt();
    s.cone([0, 0, -0.18], [0, 0, 0.86], 0.045, 0.06, '#e9dcc0', { k: 0.03, gloss: 0.2 }).ball([0, 0.02, -0.24], 0.085, '#e9dcc0', { k: 0.05 });
    s.box([0, 0, 0.94], [0.17, 0.3, 0.17], 0.07, '#7a8296', { k: 0.04, gloss: 0.2 });
    s.ball([0.06, 0.25, 1.05], 0.1, '#6c7488', { k: 0.06 });
    s.into(g, { cell: 0.036, ao: 0.7 });
    for (const y of [-0.15, 0.15]) g.add(new THREE.BoxGeometry(0.37, 0.07, 0.37), { mat: M4(0, y, 0.94), color: tint, gloss: 0.6 });
    for (const y of [-1, 1]) g.add(new THREE.ConeGeometry(0.1, 0.2, 6), { mat: M4(0, y * 0.38, 0.94, y > 0 ? 0 : Math.PI, 0, 0), color: L('#fff3d6'), gloss: 0.5 });
    for (let i = 0; i < 4; i++) g.add(torus(0.058, 0.018, 10, 6), { mat: M4(0, 0, -0.08 + i * 0.06), color: L('#7a3f22') });
  } },
};
const weaponGeoCache = {};
function weaponGeometry(id, rarity = 0) {
  const k = id + rarity;
  if (!weaponGeoCache[k]) { const g = new GeoBuilder('world'); WEAPON_ART[id].build(g, L(RARITY[rarity].color)); HOLIDAY[id](g); weaponGeoCache[k] = g.build(); }
  return weaponGeoCache[k];
}

const ITEM_ART = {
  honey(g) {   // healing honeypot
    const s = new Sculpt();
    s.ball([0, 0.26, 0], [0.27, 0.25, 0.27], '#e2703a', { k: 0.06, gloss: 0.6 }).cone([0, 0.44, 0], [0, 0.52, 0], 0.2, 0.2, '#e2703a', { k: 0.05, gloss: 0.6 });
    s.ball([0, 0.56, 0], [0.2, 0.09, 0.2], '#ffc22e', { k: 0.03, gloss: 1 }).cone([0.14, 0.52, 0.13], [0.17, 0.32, 0.2], 0.055, 0.05, '#ffc22e', { k: 0.04, gloss: 1 }).cone([-0.08, 0.52, 0.18], [-0.1, 0.38, 0.23], 0.05, 0.045, '#ffc22e', { k: 0.04, gloss: 1 });
    s.paint([0, 0.24, 0.27], [0.13, 0.11, 0.08], '#fff0d6', { soft: 0.015 });
    s.into(g, { cell: 0.035 });
    g.add(cyl(0.025, 0.025, 0.4, 8), { mat: M4(-0.08, 0.72, 0, 0, 0, 0.35), color: L('#a86b3c') });
  },
  armor(g) {   // bark shield
    const s = new Sculpt();
    s.ball([0, 0.36, 0], [0.3, 0.36, 0.1], '#4aa8d8', { k: 0.04, gloss: 0.6 }).box([0, 0.5, 0], [0.29, 0.17, 0.09], 0.07, '#4aa8d8', { k: 0.05, gloss: 0.6 });
    s.paint([0, 0.4, 0.14], [0.2, 0.25, 0.14], '#d8f4ff', { soft: 0.012 }).paint([0, 0.4, 0.16], [0.12, 0.17, 0.16], '#2f7fb0', { soft: 0.012 });
    s.into(g, { cell: 0.035 });
  },
  shard(g) {   // power shard
    const o = new THREE.ConeGeometry(0.2, 0.42, 6), c = l => mixCol(L('#ff3d7f'), L('#ffc0e0'), clamp(l.y * 1.6 + 0.4, 0, 1));
    g.add(o, { mat: M4(0, 0.56, 0), colorFn: c, gloss: 1, flat: true }); g.add(o, { mat: M4(0, 0.21, 0, Math.PI, 0, 0, [1, 0.68, 1]), colorFn: c, gloss: 1, flat: true });
    g.add(o, { mat: M4(0.2, 0.32, 0.05, 0, 0, -0.5, 0.45), colorFn: c, gloss: 1, flat: true }); g.add(o, { mat: M4(-0.18, 0.28, 0.08, 0, 0, 0.6, 0.38), colorFn: c, gloss: 1, flat: true });
  },
};
const itemGeoCache = {};
function itemGeometry(kind) {
  if (!itemGeoCache[kind]) { const g = new GeoBuilder('world'); ITEM_ART[kind](g); itemGeoCache[kind] = g.build(); }
  return itemGeoCache[kind];
}
