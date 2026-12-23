// Sculpted scenery. Each entry fills a GeoBuilder at the origin; the world view stamps them into chunks.
const lift = (c, ny, amt = 0.35) => { const k = 1 + amt * ny; return [c[0] * k, c[1] * k, c[2] * (1 + amt * ny * 0.6)]; };
const topPaint = (color, from = 0.35, soft = 0.12) => ({ color, o: { soft, fn: (x, y, z, nx, ny) => from - ny + noise3(x * 2.4, y * 2.4, z * 2.4) * 0.25 - 0.12 } });
const PLANK = ['#a8713f', '#9a6437', '#b57c48', '#8f5b31'];
function blade(g, x, z, h, w, lean, ang, c0, c1, seg = 1) {   // grass blade as a thin two-sided strip
  const cx = Math.cos(ang), sz = Math.sin(ang), px = -sz * w, pz = cx * w, b = g.count, n = seg + 1;
  for (let i = 0; i < n; i++) { const t = i / n, o = lean * t * t, y = h * t, k = 1 - t * 0.75, c = mixCol(c0, c1, t); for (const s of [-1, 1]) { g.p.push(x + cx * o + px * s * k, y, z + sz * o + pz * s * k); g.n.push(0, 1, 0); g.c.push(...c); g.g.push(0); g.s.push(t * t * 0.12 * h); } }
  g.p.push(x + cx * lean, h, z + sz * lean); g.n.push(0, 1, 0); g.c.push(...c1); g.g.push(0); g.s.push(0.12 * h);
  for (let i = 0; i < n - 1; i++) { const a = b + i * 2; g.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const e = b + (n - 1) * 2; g.i.push(e, e + 1, e + 2);
}
const canopy = (s, c, r, col, sway = 0.05) => s.ball(c, r, col, { k: 0.16, sway });
/** Scatters leaves (or needles) over the sculpted canopy added since vertex b0, so crowns read as foliage instead of clay. */
function foliage(g, b0, i0, n, { from = 1.7, len = 0.3, wid = 0.13, needle = false, seed = 3, sway = 0.07 } = {}) {
  const rng = makeRng(seed), tris = []; let area = 0; const I = g.i, P = g.p, N = g.n, A = new V3(), B = new V3(), C = new V3(); for (let k = i0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3; if (I[k] < b0 || P[a + 1] < from || N[a + 1] < (needle ? -0.55 : -0.35)) continue; A.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); B.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]); area += C.crossVectors(A, B).length(); tris.push([area, a]); } if (!tris.length) return; n = Math.round(n * (Sculpt.lod > 1.6 ? 0.45 : Sculpt.lod > 1.35 ? 0.75 : 1));
  for (let q = 0; q < n; q++) {
    const w = rng() * area; let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; tris[m][0] < w ? (lo = m + 1) : (hi = m); } const a = tris[lo][1], nx = N[a], ny = N[a + 1], nz = N[a + 2]; const ang = rng() * TAU; let tx = Math.cos(ang), tz = Math.sin(ang), ty = 0; if (needle) { const h = hyp(P[a], P[a + 2]) || 1; tx = P[a] / h + (rng() - 0.5) * 0.7; tz = P[a + 2] / h + (rng() - 0.5) * 0.7; ty = -0.75; }
    A.set(tx, ty, tz).addScaledVector(C.set(nx, ny, nz), needle ? 0.25 : 0.35 - (tx * nx + tz * nz) * 0.8).normalize(); B.crossVectors(C.set(nx, ny, nz), A).normalize(); const L = len * (0.7 + rng() * 0.6), W = wid * (0.8 + rng() * 0.5), k = 0.78 + rng() * 0.5, col = [g.c[a] * k, g.c[a + 1] * k, g.c[a + 2] * k], tip = lift(col, 1, 0.22), b = g.count, x = P[a] + (rng() - 0.5) * 0.1 + nx * 0.015, y = P[a + 1] + (rng() - 0.5) * 0.06 + ny * 0.015, z = P[a + 2] + (rng() - 0.5) * 0.1 + nz * 0.015;
    const add = (u, v, up, c) => { g.p.push(x + A.x * u + B.x * v + nx * up, y + A.y * u + B.y * v + ny * up, z + A.z * u + B.z * v + nz * up); g.n.push(nx, ny, nz); g.c.push(...c); g.g.push(0.04); g.s.push(sway); }; if (needle) { add(0, -W, 0, col); add(0, W, 0, col); add(L, 0, 0.05, tip); I.push(b, b + 1, b + 2); } else { add(-L * 0.35, 0, 0, col); add(L * 0.1, -W, 0.05, col); add(L * 0.1, W, 0.05, col); add(L * 0.65, 0, 0.02, tip); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
}
const leafy = (g, o, n, draw) => { const b = g.count, i = g.i.length; draw(); foliage(g, b, i, n, o); };
const PROPS = {
  oak: v => g => {
    const s = new Sculpt(), leaf = ['#4f9382', '#5fa08f', '#3f8478'][v], bark = '#7a5236';
    s.cone([0, -0.1, 0], [0.1, 1.9, 0.05], 0.42, 0.25, bark, { k: 0.2 }).cone([0, 0.0, 0], [0.55, -0.12, 0.3], 0.2, 0.08, bark, { k: 0.25 }).cone([0, 0, 0], [-0.5, -0.12, 0.35], 0.2, 0.08, bark, { k: 0.25 }).cone([0.05, 1.3, 0], [-0.75, 2.2, 0.1], 0.16, 0.12, bark, { k: 0.15 });
    canopy(s, [0.1, 3.1, 0], [1.5, 1.15, 1.45], leaf); canopy(s, [-1.0, 2.6, 0.3], [0.95, 0.8, 0.95], leaf); canopy(s, [1.0, 2.7, 0.35], [1.0, 0.82, 0.95], leaf); canopy(s, [0.25, 2.55, -0.95], [0.95, 0.8, 0.85], leaf); canopy(s, [0.05, 2.45, 1.05], [0.95, 0.7, 0.8], leaf); canopy(s, [0.3, 3.95, 0], [0.9, 0.65, 0.9], leaf);
    leafy(g, { seed: 11 + v, len: 0.34, wid: 0.15 }, 620, () => s.into(g, { cell: 0.17, ao: 0.85, tint: (x, y, z, c, nx, ny) => y > 1.7 ? lift(c, ny * 0.8 + (noise3(x * 3, y * 3, z * 3) - 0.5) * 1.1 + (y - 2.9) * 0.22, 0.42) : null }));
  },
  birch: v => g => {
    const s = new Sculpt(), leaf = ['#dba544', '#e6bd6c', '#c98d3f'][v];
    s.cone([0, -0.1, 0], [0.12, 2.6, 0], 0.22, 0.13, '#f1ece0', { k: 0.1 });
    s.paint([0, 0, 0], 1, '#4a4038', { soft: 0.03, fn: (x, y, z) => y < 2.6 ? 0.12 - Math.max(0, noise3(x * 5, y * 7, z * 5) - 0.6) * 0.6 : 1 });
    canopy(s, [0.1, 3.1, 0], [0.95, 0.95, 0.9], leaf, 0.07); canopy(s, [-0.35, 2.5, 0.25], [0.7, 0.6, 0.65], leaf, 0.07); canopy(s, [0.55, 2.65, -0.1], [0.65, 0.6, 0.65], leaf, 0.07); canopy(s, [0.1, 4.0, 0], [0.62, 0.7, 0.6], leaf, 0.09);
    leafy(g, { seed: 21 + v, from: 1.95, len: 0.24, wid: 0.11, sway: 0.09 }, 480, () => s.into(g, { cell: 0.15, ao: 0.85, tint: (x, y, z, c, nx, ny) => y > 1.9 ? lift(c, ny * 0.7 + (noise3(x * 3.4, y * 3.4, z * 3.4) - 0.5) * 1.2, 0.36) : null }));
  },
  pine: (v, snow) => g => {
    const s = new Sculpt(), leaf = snow ? ['#3f8f83', '#4a9a8b', '#37837f'][v] : ['#266f50', '#2f7a52', '#1f6353'][v], bark = '#6b4630', H = [1.0, 1.95, 2.9, 3.8], R = [1.45, 1.18, 0.88, 0.55];
    for (let i = 3; i >= 0; i--) {   // top tier first: each hollow must only carve its own skirt
      s.cone([0, H[i] + 0.12, 0], [0, H[i] + 1.35, 0], R[i], 0.12, leaf, { k: 0.05, sway: 0.02 + i * 0.022 }); s.ball([0, H[i] - R[i] * 0.72, 0], [R[i] * 1.25, R[i] * 0.85, R[i] * 1.25], leaf, { sub: true, k: 0.12 }); }
    s.cone([0, -0.1, 0], [0, 1.4, 0], 0.3, 0.22, bark, { k: 0.1 });
    if (snow) { const p = topPaint('#f4f9ff', 0.42); s.paint([0, 0, 0], 1, p.color, p.o); }
    leafy(g, { seed: 31 + v, from: 0.85, len: 0.26, wid: 0.055, needle: true, sway: 0.04 }, 760, () => s.into(g, { cell: 0.125, ao: 0.9, tint: (x, y, z, c, nx, ny) => { if (y < 0.75) return null; const a = Math.atan2(z, x), f = Math.sin(a * 9 + Math.floor(y) * 1.7) * 0.4; return lift(c, ny * 0.75 + f * 0.5 + (y - 2.6) * 0.12, 0.4); } }));
  },
  snowpine: v => PROPS.pine(v, true),
  deadtree: () => g => {
    const s = new Sculpt(), b = '#8d7b6c';
    s.cone([0, -0.1, 0], [0.12, 1.8, 0], 0.32, 0.18, b, { k: 0.15 }).cone([0.12, 1.8, 0], [-0.25, 3.3, 0.2], 0.17, 0.05, b, { k: 0.1 }).cone([0.05, 1.4, 0], [1.05, 2.5, -0.2], 0.13, 0.05, b, { k: 0.12 }).cone([0.7, 2.1, -0.1], [0.8, 3.0, 0.3], 0.08, 0.035, b, { k: 0.08 }).cone([0.05, 1.8, 0], [-0.9, 2.45, -0.35], 0.11, 0.04, b, { k: 0.1 }).cone([0, 0.0, 0], [0.5, -0.1, 0.35], 0.16, 0.06, b, { k: 0.2 }).cone([0, 0, 0], [-0.45, -0.1, 0.3], 0.16, 0.06, b, { k: 0.2 });
    s.into(g, { cell: 0.11, ao: 0.6 });
  },
  acacia: v => g => {
    const s = new Sculpt(), leaf = ['#c8793f', '#d98f4c', '#b96a3a'][v], b = '#8a5c3a';
    s.cone([0, -0.1, 0], [0.35, 1.5, 0], 0.3, 0.2, b, { k: 0.15 }).cone([0.35, 1.5, 0], [-0.55, 2.8, 0.15], 0.17, 0.1, b, { k: 0.12 }).cone([0.35, 1.5, 0], [1.15, 3.05, -0.1], 0.17, 0.1, b, { k: 0.12 });
    canopy(s, [-0.7, 3.0, 0.1], [1.35, 0.36, 1.2], leaf, 0.05); canopy(s, [1.15, 3.4, -0.1], [1.45, 0.38, 1.25], leaf, 0.05); canopy(s, [0.2, 3.65, -0.4], [1.0, 0.32, 0.9], leaf, 0.05);
    leafy(g, { seed: 41 + v, from: 2.6, len: 0.28, wid: 0.12 }, 460, () => s.into(g, { cell: 0.15, ao: 0.8, tint: (x, y, z, c, nx, ny) => y > 2.5 ? lift(c, ny * 0.8 + (noise3(x * 4, y * 4, z * 4) - 0.5) * 1.2, 0.36) : null }));
  },
  cactus: v => g => {
    const s = new Sculpt(), c = '#4f9a5b';
    s.cone([0, 0, 0], [0, 2.2, 0], 0.4, 0.34, c, { k: 0.1 }).cone([0.3, 0.95, 0], [0.88, 1.05, 0], 0.2, 0.2, c, { k: 0.12 }).cone([0.88, 1.05, 0], [0.92, 1.75, 0], 0.21, 0.19, c, { k: 0.12 });
    if (v) s.cone([-0.3, 1.3, 0], [-0.8, 1.4, 0], 0.17, 0.17, c, { k: 0.12 }).cone([-0.8, 1.4, 0], [-0.82, 2.0, 0], 0.18, 0.15, c, { k: 0.12 });
    s.paint([0, 0, 0], 1, '#9fd07a', { soft: 0.03, fn: (x, y, z) => { const cx = x > 0.62 ? 0.9 : x < -0.55 ? -0.81 : 0; return Math.abs(((Math.atan2(z, x - cx) / TAU * 9 + 9) % 1) - 0.5) * 0.4 - 0.05; } });
    s.into(g, { cell: 0.085, ao: 0.7, tint: (x, y, z, k, nx, ny) => lift(k, ny * 0.5 + (y - 1.2) * 0.14, 0.4) });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(new THREE.SphereGeometry(1, 7, 5), { mat: M4(Math.cos(a) * 0.13, 2.55, Math.sin(a) * 0.13, 0, -a, 0.6, [0.15, 0.05, 0.08]), color: L('#ff6fae') }); } g.add(new THREE.SphereGeometry(0.08, 7, 5), { mat: M4(0, 2.58, 0), color: L('#ffe066') });
  },
  redrock: v => g => {
    const s = new Sculpt(), c = '#d0713f';
    s.box([0, 0.5, 0], [1.25, 0.75, 1.1], 0.32, c, { k: 0.18, rot: [0, 0.3 + v, 0.04] }).box([0.15, 1.35, -0.1], [0.95, 0.55, 0.85], 0.28, c, { k: 0.12, rot: [0, 0.9 + v, -0.06] }).box([-0.05, 2.0, -0.05], [0.6, 0.4, 0.55], 0.22, c, { k: 0.1, rot: [0, 0.2 + v * 2, 0.05] });
    s.paint([0, 0, 0], 1, '#eda267', { soft: 0.05, fn: (x, y, z) => Math.sin(y * 7.5 + noise3(x * 1.3, y, z * 1.3) * 2.2) * 0.2 + 0.03 });
    s.into(g, { cell: 0.13, ao: 0.9, tint: (x, y, z, k, nx, ny) => lift(k, ny * 0.6 + (noise3(x * 5, y * 5, z * 5) - 0.5) * 0.5, 0.3) });
  },
  boulder: (v, top = '#eef5ff', c = '#8f97a3') => g => {
    const s = new Sculpt(); s.box([0, 0.42, 0], [0.95, 0.68, 0.85], 0.34, c, { k: 0.2, rot: [0.1, v * 1.3, 0.12] }).box([0.42, 0.62, 0.15], [0.55, 0.65, 0.6], 0.26, c, { k: 0.12, rot: [-0.15, 0.6 + v, 0.2] }).box([-0.6, 0.2, 0.4], [0.42, 0.36, 0.4], 0.18, c, { k: 0.1, rot: [0, 0.4, 0] });
    if (top) { const p = topPaint(top, 0.78); s.paint([0, 0, 0], 1, p.color, p.o); }
    s.into(g, { cell: 0.105, ao: 0.9, tint: (x, y, z, k, nx, ny) => lift(k, ny * 0.6 + (noise3(x * 4, y * 4, z * 4) - 0.5) * 0.7, 0.3) });
  },
  iceboulder: v => PROPS.boulder(v, '#f6faff', '#8fb3cf'),
  mushroom: v => g => {
    const s = new Sculpt(), cap = ['#e8543f', '#7b5be0', '#1fb0a8'][v], spot = ['#fff0d8', '#d9c6ff', '#c9fff2'][v];
    s.cone([0, -0.1, 0], [0.12, 1.4, 0], 0.42, 0.26, '#f3e3cb', { k: 0.15 }).cone([0.12, 1.4, 0], [0.12, 2.4, 0], 0.26, 0.24, '#f3e3cb', { k: 0.1 }).ball([0.12, 1.6, 0], [0.42, 0.09, 0.42], '#e2cba8', { k: 0.08 });
    s.ball([0.12, 2.45, 0], [1.55, 1.0, 1.55], cap, { k: 0.06, gloss: 0.35, sway: 0.03 }).ball([0.12, 1.85, 0], [1.75, 0.75, 1.75], '#ffd9b0', { sub: true, k: 0.1 });
    for (const [a, b, r] of [[0.3, 0.55, 0.26], [1.6, 0.8, 0.3], [2.9, 0.6, 0.22], [4.0, 0.85, 0.28], [5.2, 0.7, 0.2], [0, 0.05, 0.3], [0.95, 1.2, 0.2], [3.5, 1.15, 0.18], [2.3, 1.2, 0.2], [5.7, 1.2, 0.2], [4.6, 1.25, 0.17]]) s.paint([0.12 + Math.cos(a) * Math.sin(b) * 1.55, 2.45 + Math.cos(b) * 1.0, Math.sin(a) * Math.sin(b) * 1.55], r, spot, { soft: 0.035 });
    s.into(g, { cell: 0.12, ao: 0.8, tint: (x, y, z, k, nx, ny) => (ny < -0.2 && y > 1.7 ? [1.0, 0.72, 0.5] : lift(k, ny * 0.4, 0.3)) });
  },
  boomshroom: () => g => {
    const s = new Sculpt(); s.cone([0, 0, 0], [0, 0.4, 0], 0.22, 0.16, '#f7e6c8', { k: 0.08 }).ball([0, 0.55, 0], [0.55, 0.42, 0.55], '#ff5a26', { k: 0.05, gloss: 0.6 }).ball([0, 0.28, 0], [0.62, 0.2, 0.62], '#ffd0a0', { sub: true, k: 0.05 });
    for (let i = 0; i < 7; i++) { const a = i * 2.4, b = i ? 0.45 + (i % 3) * 0.3 : 0; s.paint([Math.cos(a) * Math.sin(b) * 0.55, 0.55 + Math.cos(b) * 0.42, Math.sin(a) * Math.sin(b) * 0.55], 0.11, '#fff36b', { soft: 0.02 }); }
    s.into(g, { cell: 0.055, ao: 0.7 });
    for (const [x, z, r] of [[0.45, 0.25, 0.42], [-0.42, 0.3, 0.35]]) { g.add(cyl(0.07 * r * 2, 0.09 * r * 2, 0.25, 8), { mat: M4(x, 0.1, z), color: L('#f7e6c8') }); g.add(new THREE.SphereGeometry(0.5, 12, 6, 0, TAU, 0, 1.6), { mat: M4(x, 0.2, z, 0, 0, 0, r), color: L('#ff7a3a'), gloss: 0.5 }); }
  },
  stump: () => g => { const s = new Sculpt(); s.cone([0, -0.05, 0], [0, 0.42, 0], 0.55, 0.45, '#7a5236', { k: 0.1 }).box([0, 0.75, 0], [0.8, 0.22, 0.8], 0.02, '#fff', { sub: true, k: 0.03 }); for (const a of [0.5, 2.4, 4.4]) s.cone([0, 0.05, 0], [Math.cos(a) * 0.85, -0.08, Math.sin(a) * 0.85], 0.22, 0.08, '#7a5236', { k: 0.2 }); s.paint([0, 0, 0], 1, '#e3bd84', { soft: 0.02, fn: (x, y) => 0.5 - y }); s.into(g, { cell: 0.075, tint: (x, y, z, c) => y > 0.5 && Math.sin(hyp(x, z) * 42) > 0.45 ? [c[0] * 0.78, c[1] * 0.72, c[2] * 0.66] : null }); },
  log: () => g => { const s = new Sculpt(); s.cone([-1.1, 0.3, 0], [1.1, 0.3, 0], 0.34, 0.3, '#7d5437', { k: 0.05 }).cone([0.3, 0.4, 0.1], [0.55, 0.85, 0.35], 0.1, 0.07, '#7d5437', { k: 0.1 }); const p = topPaint('#eef5ff', 0.8); s.paint([0, 0, 0], 1, p.color, p.o); s.into(g, { cell: 0.085 }); for (const [x, r] of [[-1.4, 0.27], [1.36, 0.23]]) g.add(new THREE.CircleGeometry(r, 14), { mat: M4(x, 0.3, 0, 0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0), color: L('#e3bd84') }); },
  palm: v => g => {
    const s = new Sculpt(); let px = 0, py = -0.1; for (let i = 0; i < 6; i++) { const nx = px + 0.09 + i * 0.045, ny = py + 0.68; s.cone([px, py, 0], [nx, ny, 0], 0.25 - i * 0.018, 0.17 - i * 0.012, i % 2 ? '#a87d52' : '#94693f', { k: 0.03 }); px = nx; py = ny; } s.ball([px, py, 0], 0.24, '#94693f', { k: 0.05 }); s.into(g, { cell: 0.075, ao: 0.5 });
    for (const [a, r] of [[0.4, 0.16], [2.4, 0.17], [4.4, 0.15]]) g.add(new THREE.SphereGeometry(r, 9, 7), { mat: M4(px + Math.cos(a) * 0.24, py - 0.12, Math.sin(a) * 0.24), color: L('#6b4024'), gloss: 0.2 });
    const c0 = L('#3d8f45'), c1 = L(v ? '#b7d24a' : '#8ccb4d');
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, len = 2.1 + (i % 3) * 0.25, up = 0.35 + (i % 2) * 0.35, b = g.count, N = 7;
      for (let k = 0; k <= N; k++) { const t = k / N, d = len * t, y = py + 0.12 + Math.sin(t * 2.5) * up - t * t * 1.25, w = 0.36 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) + 0.02, cx = Math.cos(a), sz = Math.sin(a); for (const q of [-1, 0, 1]) { g.p.push(px + cx * d - sz * w * q, y - Math.abs(q) * w * 0.55, sz * d + cx * w * q); const nn = new V3(-sz * q * 0.5, 1, cx * q * 0.5).normalize(); g.n.push(nn.x, nn.y, nn.z); g.c.push(...mixCol(c0, c1, t * 0.7 + (q === 0 ? 0.3 : 0))); g.g.push(0.15); g.s.push(t * 0.22); } }
      for (let k = 0; k < N; k++) for (const q of [0, 1]) { const m = b + k * 3 + q; g.i.push(m, m + 1, m + 3, m + 1, m + 4, m + 3); } }
  },
  pillar: broken => g => { const s = new Sculpt(), c = '#c9bfa8', H = broken ? 1.3 : 3.1; s.box([0, 0.14, 0], [0.74, 0.2, 0.74], 0.07, c, { k: 0.03 }).cone([0, 0.2, 0], [0, H, 0], 0.5, 0.44, c, { k: 0.06 }); if (broken) s.box([0.2, H + 0.5, 0], [0.8, 0.42, 0.8], 0.02, c, { sub: true, k: 0.05, rot: [0.25, 0.4, 0.35] }); else s.box([0, H + 0.28, 0], [0.68, 0.2, 0.68], 0.07, c, { k: 0.05 }); const p = topPaint('#eef5ff', 0.86); s.paint([0, 0, 0], 1, p.color, p.o); s.into(g, { cell: 0.09, ao: 0.8, tint: (x, y, z, k, nx, ny) => { const f = y > 0.4 && y < H ? Math.cos(Math.atan2(z, x) * 10) * 0.35 : 0; return lift(k, f + ny * 0.3 + (noise3(x * 4, y * 4, z * 4) - 0.5) * 0.6, 0.28); } }); },
  statue: () => g => {   // stacked bear and owl totem
    const s = new Sculpt(), c = '#b9b4a6', d = '#8c8779';
    s.box([0, 0.2, 0], [1.3, 0.28, 1.3], 0.1, d, { k: 0.05 }).ball([0, 1.1, 0], [1.0, 0.85, 0.95], c, { k: 0.2 }).ball([0.68, 1.75, 0.1], [0.28, 0.28, 0.2], c, { mirror: true, k: 0.12 }).ball([0, 0.92, 0.85], [0.42, 0.32, 0.34], c, { k: 0.15 }).ball([0, 1.06, 1.18], [0.17, 0.12, 0.1], d, { k: 0.05 });
    s.ball([0, 2.4, 0], [0.78, 0.7, 0.74], c, { k: 0.12 }).cone([0.5, 2.8, 0], [0.75, 3.4, 0], 0.2, 0.06, c, { mirror: true, k: 0.12 }).ball([0.3, 2.45, 0.5], [0.3, 0.32, 0.22], d, { mirror: true, k: 0.05 }).cone([0, 2.42, 0.66], [0, 2.12, 0.86], 0.12, 0.04, d, { k: 0.04 }).ball([0.85, 2.1, -0.1], [0.16, 0.5, 0.42], c, { mirror: true, k: 0.12 });
    s.ball([0.36, 1.32, 0.78], 0.13, '#fff', { sub: true, mirror: true, k: 0.05 }).ball([0.3, 2.47, 0.72], 0.12, '#fff', { sub: true, mirror: true, k: 0.05 });
    const p = topPaint('#eef5ff', 0.72); s.paint([0, 0, 0], 1, p.color, p.o); s.into(g, { cell: 0.1, fine: true, ao: 1, tint: (x, y, z, k, nx, ny) => lift(k, ny * 0.3 + (noise3(x * 3.5, y * 3.5, z * 3.5) - 0.5) * 0.7, 0.3) });
    for (const [x, y, z] of [[0.36, 1.32, 0.74], [0.3, 2.47, 0.66]]) for (const q of [-1, 1]) g.add(new THREE.SphereGeometry(0.075, 8, 6), { mat: M4(x * q, y, z), color: [0.4, 2.4, 2.2] });
  },
  tent: v => g => {
    const c = L(['#e8643c', '#2f9fb0', '#e0b13a'][v]), w = L('#fff0d6'), P = (x, y, z) => [x, y, z], f = (a, b, d, col) => { const n = new V3(...b).sub(new V3(...a)).cross(new V3(...d).sub(new V3(...a))).normalize(), k = g.count; for (const q of [a, b, d]) { g.p.push(...q); g.n.push(n.x, n.y, n.z); g.c.push(...col); g.g.push(0); g.s.push(0); } g.i.push(k, k + 1, k + 2); };
    for (let i = 0; i < 6; i++) { const z0 = -1.6 + i * 0.533, z1 = z0 + 0.533, col = i % 2 ? w : c; for (const s of [-1, 1]) { const a = P(s * 1.45, 0, z0), b = P(s * 1.45, 0, z1), t0 = P(0, 1.85, z0), t1 = P(0, 1.85, z1); s > 0 ? (f(a, t0, b, col), f(b, t0, t1, col)) : (f(a, b, t0, col), f(b, t1, t0, col)); } }
    f(P(1.45, 0, -1.6), P(-1.45, 0, -1.6), P(0, 1.85, -1.6), c); f(P(-1.45, 0, 1.6), P(-0.45, 0, 1.6), P(0, 1.85, 1.6), c); f(P(0.45, 0, 1.6), P(1.45, 0, 1.6), P(0, 1.85, 1.6), c); f(P(-0.6, 0, 1.55), P(0.6, 0, 1.55), P(0, 1.8, 1.55), L('#3a2418'));
    g.add(cyl(0.05, 0.05, 3.5, 8), { mat: alongZ(0, 1.87, 0), color: L('#8a5a34') }); for (const z of [-1.7, 1.7]) g.add(new THREE.SphereGeometry(0.09, 8, 6), { mat: M4(0, 1.87, z), color: L('#ffd23f'), gloss: 0.6 });
  },
  campfire: () => g => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.add(new THREE.DodecahedronGeometry(0.17, 0), { mat: M4(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62, a, a * 2, 0), color: L(i % 2 ? '#8f97a3' : '#79808d'), flat: true }); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(cyl(0.07, 0.09, 0.85, 7), { mat: M4(Math.cos(a) * 0.2, 0.27, Math.sin(a) * 0.2, Math.sin(a) * 0.75, 0, -Math.cos(a) * -0.75), color: L('#5a3822') }); } g.add(new THREE.CircleGeometry(0.55, 14), { mat: M4(0, 0.03, 0, -Math.PI / 2), color: L('#2a1a14') }); },
  barrel: () => g => { const s = new Sculpt(); s.cone([0, 0.12, 0], [0, 0.95, 0], 0.4, 0.4, '#a3683a', { k: 0.05 }).ball([0, 0.54, 0], [0.49, 0.62, 0.49], '#a3683a', { k: 0.1 }).box([0, 1.4, 0], [0.7, 0.3, 0.7], 0.02, '#fff', { sub: true, k: 0.02 }); s.into(g, { cell: 0.07, ao: 0.5, tint: (x, y, z, c) => Math.cos(Math.atan2(z, x) * 12) > 0.86 ? [c[0] * 0.6, c[1] * 0.55, c[2] * 0.5] : null }); for (const y of [0.25, 0.86]) g.add(torus(0.455, 0.035, 22, 6), { mat: M4(0, y, 0, Math.PI / 2), color: L('#4a5468'), gloss: 0.7 }); },
  woodpile: () => g => { for (const [y, n] of [[0.2, 3], [0.52, 2], [0.82, 1]]) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.4; g.add(cyl(0.19, 0.19, 2.4, 10), { mat: alongZ(x, y, 0), color: L(PLANK[(i + n) % 4]) }); for (const z of [-1.21, 1.21]) g.add(new THREE.CircleGeometry(0.17, 10), { mat: M4(x, y, z, 0, z > 0 ? 0 : Math.PI, 0), color: L('#ecc992') }); } },
  tower: () => g => {
    const w = i => L(PLANK[i % 4]);
    for (const [x, z] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) g.add(cyl(0.14, 0.18, 4.0, 8), { mat: M4(x, 1.9, z), color: L('#7a4f2e') });
    for (const y of [0.7, 1.9]) for (let i = 0; i < 4; i++) g.add(new THREE.BoxGeometry(2.7, 0.13, 0.1), { mat: M4(0, y, 0, 0, i * Math.PI / 2, 0).multiply(M4(0, 0, 1.2, 0, 0, i % 2 ? 0.42 : -0.42)), color: w(i) });
    for (let i = 0; i < 8; i++) g.add(new THREE.BoxGeometry(0.36, 0.14, 3.1), { mat: M4(-1.36 + i * 0.39, 3.15, 0), color: w(i) });
    for (let i = 0; i < 4; i++) { const m = M4(0, 0, 0, 0, i * Math.PI / 2, 0); g.add(new THREE.BoxGeometry(3.0, 0.12, 0.09), { mat: m.clone().multiply(M4(0, 3.85, 1.42)), color: w(i + 1) }); for (let k = 0; k < 4; k++) g.add(new THREE.BoxGeometry(0.1, 0.65, 0.08), { mat: m.clone().multiply(M4(-1.2 + k * 0.8, 3.52, 1.42)), color: w(k) }); }
    for (const [x, z] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) g.add(cyl(0.07, 0.07, 1.8, 6), { mat: M4(x, 4.1, z), color: L('#7a4f2e') });
    g.add(new THREE.ConeGeometry(2.45, 1.25, 4), { mat: M4(0, 5.6, 0, 0, Math.PI / 4, 0), color: L('#d9503a'), flat: true }); g.add(new THREE.ConeGeometry(2.0, 0.9, 4), { mat: M4(0, 6.02, 0, 0, Math.PI / 4, 0), color: L('#ee6a4b'), flat: true });
    g.add(cyl(0.03, 0.03, 0.9, 6), { mat: M4(0, 6.9, 0), color: L('#fff0d6') }); g.add(new THREE.BoxGeometry(0.6, 0.32, 0.03), { mat: M4(0.32, 7.15, 0), color: L('#ffb627'), swayFn: v => (v.x > 0.3 ? 0.12 : 0) });
    for (let i = 0; i < 9; i++) g.add(new THREE.BoxGeometry(0.62, 0.07, 0.09), { mat: M4(0, 0.35 + i * 0.33, 1.5), color: w(i) }); for (const x of [-0.33, 0.33]) g.add(new THREE.BoxGeometry(0.08, 3.2, 0.09), { mat: M4(x, 1.6, 1.5), color: L('#7a4f2e') });
  },
  // small ground cover
  flower: v => g => { const c = ['#ff6f91', '#ffd23f', '#ffffff', '#9b7bff'][v], pet = new THREE.SphereGeometry(1, 5, 3); for (const [x, z, h] of [[0, 0, 0.36], [0.24, 0.12, 0.26], [-0.16, 0.2, 0.3]]) { g.add(cyl(0.015, 0.02, h, 4), { mat: M4(x, h / 2, z), color: L('#4f9a3a'), swayFn: q => q.y * 0.1 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.add(pet, { mat: M4(x + Math.cos(a) * 0.075, h, z + Math.sin(a) * 0.075, 0, -a, 0.3, [0.065, 0.02, 0.045]), color: L(c), sway: 0.035 }); } g.add(pet, { mat: M4(x, h + 0.015, z, 0, 0, 0, 0.038), color: L(v === 1 ? '#c96a1c' : '#ffc93c'), sway: 0.035 }); } },
  fern: () => g => { for (let i = 0; i < 7; i++) blade(g, 0, 0, 0.42 + (i % 3) * 0.08, 0.09, 0.5, i / 7 * TAU, L('#4f8a80'), L('#e4f3f7'), 2); },
  stepstone: () => g => { const s = new Sculpt(); s.ball([0, 0, 0], [0.55, 0.2, 0.46], '#a9a698', { k: 0.05 }).box([0, 0, 0], [0.42, 0.13, 0.36], 0.1, '#a9a698', { k: 0.1 }); const p = topPaint('#eef5ff', 0.93); s.paint([0, 0, 0], 1, p.color, p.o); s.into(g, { cell: 0.08, ao: 0.4 }); },
  clover: () => g => { for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.12 + i * 0.05; for (let k = 0; k < 3; k++) g.add(new THREE.SphereGeometry(0.06, 5, 2), { mat: M4(Math.cos(a) * r + Math.cos(k * 2.1) * 0.05, 0.1, Math.sin(a) * r + Math.sin(k * 2.1) * 0.05, 0, 0, 0, [1, 0.25, 1]), color: L('#6cc04e') }); } },
  pebble: v => g => { for (const [x, z, r] of [[0, 0, 0.17], [0.26, 0.1, 0.11], [-0.14, 0.2, 0.08]]) g.add(new THREE.DodecahedronGeometry(r, 0), { mat: M4(x, r * 0.35, z, v, v * 2 + x, 0, [1, 0.65, 1]), color: L(v % 2 ? '#a4abb6' : '#8f96a2'), flat: true }); },
  smallshroom: v => g => { for (const [x, z, s] of [[0, 0, 1], [0.24, 0.1, 0.7], [-0.12, 0.22, 0.55]]) { g.add(cyl(0.04 * s, 0.06 * s, 0.26 * s, 7), { mat: M4(x, 0.13 * s, z), color: L('#f7e6c8') }); g.add(new THREE.SphereGeometry(0.17 * s, 10, 5, 0, TAU, 0, 1.6), { mat: M4(x, 0.22 * s, z, 0, 0, 0, [1, 0.8, 1]), color: L(['#e8543f', '#c06bff', '#f59f2c', '#2ec4b6'][v]), gloss: 0.4 }); } },
  glowbud: v => g => { for (let i = 0; i < 3; i++) { const a = i * 2.2, h = 0.4 + i * 0.12, x = Math.cos(a) * 0.14, z = Math.sin(a) * 0.14; g.add(cyl(0.015, 0.022, h, 5), { mat: M4(x, h / 2, z), color: L('#3f8f7a'), swayFn: q => q.y * 0.1 }); g.add(new THREE.SphereGeometry(0.075, 8, 6), { mat: M4(x, h, z, 0, 0, 0, [1, 1.3, 1]), color: v % 2 ? [0.5, 2.2, 2.0] : [1.9, 0.8, 2.4], gloss: 3.3, sway: 0.05 }); } },
  snowtuft: () => g => { g.add(new THREE.SphereGeometry(0.34, 10, 5, 0, TAU, 0, 1.6), { mat: M4(0, -0.03, 0, 0, 0, 0, [1, 0.5, 0.8]), color: L('#ffffff') }); g.add(new THREE.SphereGeometry(0.22, 9, 5, 0, TAU, 0, 1.6), { mat: M4(0.3, -0.02, 0.1, 0, 0, 0, [1, 0.5, 1]), color: L('#eef5ff') }); },
  icicle: () => g => { for (const [x, z, h, r] of [[0, 0, 0.6, 0.12], [0.18, 0.08, 0.38, 0.09], [-0.13, 0.13, 0.3, 0.08]]) g.add(new THREE.ConeGeometry(r, h, 5), { mat: M4(x, h / 2, z, 0.1, x, -x * 0.8), color: L('#a8e0ff'), gloss: 0.9, flat: true }); },
  drygrass: () => g => { for (let i = 0; i < 8; i++) blade(g, 0, 0, 0.5 + (i % 3) * 0.12, 0.035, 0.22, i / 8 * TAU, L('#b98b3a'), L('#f1d27a')); },
  bone: () => g => { g.add(cyl(0.05, 0.05, 0.5, 7), { mat: M4(0, 0.06, 0, 0, 0, Math.PI / 2), color: L('#fff4dc') }); for (const x of [-0.26, 0.26]) for (const z of [-0.05, 0.05]) g.add(new THREE.SphereGeometry(0.075, 7, 5), { mat: M4(x, 0.06, z), color: L('#fff4dc') }); },
  reed: () => g => { for (let i = 0; i < 5; i++) { const a = i * 2.4, x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2, h = 1.2 + (i % 3) * 0.25; blade(g, x, z, h, 0.035, 0.15, a, L('#8a7d58'), L('#f2ecd6'), 2); if (i % 2 === 0) g.add(new THREE.CapsuleGeometry(0.055, 0.2, 3, 7), { mat: M4(x + 0.03, h * 0.92, z), color: L('#7a4a28'), sway: 0.09 }); } },
  lily: v => g => { g.add(cyl(0.42, 0.42, 0.03, 16), { mat: M4(0, 0, 0), color: L('#4fae52') }); g.add(cyl(0.25, 0.25, 0.03, 14), { mat: M4(0.52, 0, 0.2), color: L('#63bf5b') }); if (v < 2) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(new THREE.SphereGeometry(1, 6, 4), { mat: M4(Math.cos(a) * 0.1, 0.11, Math.sin(a) * 0.1, 0, -a, 0.8, [0.13, 0.04, 0.06]), color: L(v ? '#ffffff' : '#ff9ec8') }); } },
  shell: () => g => { g.add(new THREE.SphereGeometry(0.14, 8, 5, 0, TAU, 0, 1.6), { mat: M4(0, 0, 0, 0.2, 0, 0, [1, 0.6, 1.2]), color: L('#ffd1c4'), gloss: 0.4 }); g.add(new THREE.SphereGeometry(0.08, 6, 4), { mat: M4(0.25, 0.02, 0.1, 0, 0, 0, [1, 0.5, 1]), color: L('#fff0d8') }); },
  // interactive containers (crate and chest live in 29-xmas.js as wrapped presents)
  golden: () => g => { PROPS.chest(true)(g); },
};
const propCache = {};
function propGeometry(kind, v = 0) { const k = kind + v; if (!propCache[k]) { const g = new GeoBuilder('world'), p = PROPS[kind](v); p(g); propCache[k] = g.build(); } return propCache[k]; }
/** Coarser scenery on weaker machines. Clears the cache so the next arena picks it up. */
function setPropDetail(quality) { const l = { low: 1.75, medium: 1.45, high: 1.25, ultra: 1.05 }[quality] || 1.45; if (l !== Sculpt.lod) { Sculpt.lod = l; for (const k in propCache) delete propCache[k]; } }
