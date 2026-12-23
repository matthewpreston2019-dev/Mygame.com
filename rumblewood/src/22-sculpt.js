// Sculptor: blends ellipsoids, cones and boxes into one smooth surface (signed distance field -> surface nets),
// with painted regions, crevice shading and bone weights. This is what gives the animals and foliage their vinyl-toy look.
class Sculpt {
  constructor() { this.prims = []; this.paints = []; this.extras = []; }

  _push(p, o) {
    p.k = o.k ?? 0.09; p.sub = !!o.sub; p.bone = o.bone ?? 0; p.gloss = o.gloss || 0; p.sway = o.sway || 0;
    this.prims.push(p);
    if (o.mirror) {
      const q = { ...p, bone: typeof p.bone === 'string' ? p.bone.replace(/L$/, 'R') : p.bone };
      q.c = [-p.c[0], p.c[1], p.c[2]];
      if (p.b) q.b = [-p.b[0], p.b[1], p.b[2]];
      if (p.rot) { const r = p.rot; q.rot = [r[0], -r[1], -r[2], -r[3], r[4], r[5], -r[6], r[7], r[8]]; }
      this.prims.push(q);
    }
    return this;
  }
  static rot(r) {
    if (!r) return null;
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).elements;
    return [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];   // rows of the inverse
  }
  ball(c, r, color, o = {}) { return this._push({ t: 0, c, r: typeof r === 'number' ? [r, r, r] : r, col: hexLin(color), rot: Sculpt.rot(o.rot) }, o); }
  cone(a, b, ra, rb, color, o = {}) { return this._push({ t: 1, c: a, b, ra, rb, col: hexLin(color) }, o); }
  box(c, h, round, color, o = {}) { return this._push({ t: 2, c, r: h, rd: round, col: hexLin(color), rot: Sculpt.rot(o.rot) }, o); }
  /** Recolour an ellipsoid-shaped region of the surface. */
  paint(c, r, color, o = {}) {
    const p = { c, r: typeof r === 'number' ? [r, r, r] : r, col: hexLin(color), soft: o.soft ?? 0.05, rot: Sculpt.rot(o.rot), fn: o.fn };
    this.paints.push(p);
    if (o.mirror) this.paints.push({ ...p, c: [-c[0], c[1], c[2]], rot: p.rot && (r => [r[0], -r[1], -r[2], -r[3], r[4], r[5], -r[6], r[7], r[8]])(p.rot) });
    return this;
  }
  /** Crisp add-on geometry (eyes, teeth, buckles). */
  extra(geo, o) { this.extras.push({ geo, ...o }); return this; }

  static d(p, x, y, z) {
    x -= p.c[0]; y -= p.c[1]; z -= p.c[2];
    if (p.t === 1) {
      const bx = p.b[0] - p.c[0], by = p.b[1] - p.c[1], bz = p.b[2] - p.c[2];
      const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1);
      return Math.hypot(x - bx * t, y - by * t, z - bz * t) - lerp(p.ra, p.rb, t);
    }
    const R = p.rot;
    if (R) { const a = x * R[0] + y * R[1] + z * R[2], b = x * R[3] + y * R[4] + z * R[5]; z = x * R[6] + y * R[7] + z * R[8]; x = a; y = b; }
    const r = p.r;
    if (p.t === 2) {
      const qx = Math.abs(x) - r[0] + p.rd, qy = Math.abs(y) - r[1] + p.rd, qz = Math.abs(z) - r[2] + p.rd;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - p.rd;
    }
    const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]);
    if (k0 < 1e-4) return -Math.min(r[0], r[1], r[2]);
    return k0 * (k0 - 1) / Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  }
  static join(D, d, p) {
    if (p.sub) { const h = Math.max(p.k - Math.abs(D + d), 0) / p.k; return Math.max(D, -d) + h * h * p.k * 0.25; }
    const h = Math.max(p.k - Math.abs(D - d), 0) / p.k;
    return Math.min(D, d) - h * h * p.k * 0.25;
  }
  field(x, y, z) { let D = 10; for (const p of this.prims) D = Sculpt.join(D, Sculpt.d(p, x, y, z), p); return D; }

  /** Polygonise into a GeoBuilder. o: {cell, bones: name->index, tint(x,y,z,c), ao} */
  into(gb, o = {}) {
    const cell = (o.cell || 0.05) * (gb.mode === 'world' && !o.fine ? Sculpt.lod : 1), prims = this.prims, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of prims) {
      const R = p.t === 1 ? Math.max(p.ra, p.rb) : p.rot ? Math.hypot(...p.r) : 0;
      p.lo = [0, 1, 2].map(i => Math.min(p.c[i], p.b ? p.b[i] : p.c[i]) - (R || p.r[i]) - p.k);
      p.hi = [0, 1, 2].map(i => Math.max(p.c[i], p.b ? p.b[i] : p.c[i]) + (R || p.r[i]) + p.k);
      if (!p.sub) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.lo[i]); hi[i] = Math.max(hi[i], p.hi[i]); }
    }
    const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 3), [nx, ny, nz] = N, ox = lo[0] - cell, oy = lo[1] - cell, oz = lo[2] - cell;
    const F = new Float32Array(nx * ny * nz).fill(10), at = (x, y, z) => x + nx * (y + ny * z);
    for (const p of prims) {
      const a = [0, 1, 2].map(i => clamp(Math.floor((p.lo[i] - [ox, oy, oz][i]) / cell) - 1, 0, N[i] - 1));
      const b = [0, 1, 2].map(i => clamp(Math.ceil((p.hi[i] - [ox, oy, oz][i]) / cell) + 1, 0, N[i] - 1));
      for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
        const k = at(x, y, z);
        F[k] = Sculpt.join(F[k], Sculpt.d(p, ox + x * cell, oy + y * cell, oz + z * cell), p);
      }
    }
    // Surface nets: one vertex per sign-changing cell, at the mean of its edge crossings.
    const vid = new Int32Array(nx * ny * nz).fill(-1), base = gb.count, verts = [];
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
    const v8 = new Float32Array(8);
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      let neg = 0;
      for (let i = 0; i < 8; i++) { v8[i] = F[at(x + C[i][0], y + C[i][1], z + C[i][2])]; if (v8[i] < 0) neg++; }
      if (neg === 0 || neg === 8) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of E) {
        if ((v8[a] < 0) === (v8[b] < 0)) continue;
        const t = v8[a] / (v8[a] - v8[b]);
        sx += lerp(C[a][0], C[b][0], t); sy += lerp(C[a][1], C[b][1], t); sz += lerp(C[a][2], C[b][2], t); n++;
      }
      vid[at(x, y, z)] = verts.length / 3;
      verts.push(ox + (x + sx / n) * cell, oy + (y + sy / n) * cell, oz + (z + sz / n) * cell);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; a += base; b += base; c += base; d += base; flip ? gb.i.push(a, c, b, a, d, c) : gb.i.push(a, b, c, a, c, d); };
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const f = F[at(x, y, z)] < 0;
      if (f !== (F[at(x + 1, y, z)] < 0)) quad(vid[at(x, y - 1, z - 1)], vid[at(x, y, z - 1)], vid[at(x, y, z)], vid[at(x, y - 1, z)], !f);
      if (f !== (F[at(x, y + 1, z)] < 0)) quad(vid[at(x - 1, y, z - 1)], vid[at(x - 1, y, z)], vid[at(x, y, z)], vid[at(x, y, z - 1)], !f);
      if (f !== (F[at(x, y, z + 1)] < 0)) quad(vid[at(x - 1, y - 1, z)], vid[at(x, y - 1, z)], vid[at(x, y, z)], vid[at(x - 1, y, z)], !f);
    }
    // Normals, colour, crevice shading, weights.
    const bones = o.bones, aoAmt = o.ao ?? 0.75, h = cell * 0.5, near = [];
    for (let i = 0; i < verts.length; i += 3) {
      const x = verts[i], y = verts[i + 1], z = verts[i + 2];
      near.length = 0;
      for (const p of prims) if (x > p.lo[0] - 0.3 && x < p.hi[0] + 0.3 && y > p.lo[1] - 0.3 && y < p.hi[1] + 0.3 && z > p.lo[2] - 0.3 && z < p.hi[2] + 0.3) near.push(p);
      const f = (a, b, c) => { let D = 10; for (const p of near) D = Sculpt.join(D, Sculpt.d(p, a, b, c), p); return D; };
      let gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h);
      const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      let r = 0, g = 0, b = 0, W = 0, gloss = 0, sway = 0; const bw = {};
      for (const p of near) {
        if (p.sub) continue;
        const d = Sculpt.d(p, x, y, z), w = Math.exp(-Math.max(d, -0.02) * 70);
        r += p.col[0] * w; g += p.col[1] * w; b += p.col[2] * w; gloss += p.gloss * w; sway += p.sway * w; W += w;
        if (bones) { const q = Math.exp(-Math.max(d, 0) * 16); bw[p.bone] = Math.max(bw[p.bone] || 0, q); }
      }
      let c = [r / W, g / W, b / W];
      for (const p of this.paints) {
        const d = p.fn ? p.fn(x, y, z, gx, gy, gz) : Sculpt.d({ t: 0, c: p.c, r: p.r, rot: p.rot }, x, y, z);
        const k = 1 - smooth(-p.soft, p.soft, d);
        if (k > 0) c = mixCol(c, p.col, k);
      }
      if (o.tint) c = o.tint(x, y, z, c, gx, gy, gz) || c;
      const a1 = clamp(f(x + gx * 0.09, y + gy * 0.09, z + gz * 0.09) / 0.09, 0, 1), a2 = clamp(f(x + gx * 0.25, y + gy * 0.25, z + gz * 0.25) / 0.25, 0, 1);
      const ao = lerp(1, 0.35 + 0.65 * a1 * a2, aoAmt), grain = 0.95 + 0.1 * noise3(x * 9 + 40, y * 9, z * 9);
      gb.p.push(x, y, z); gb.n.push(gx, gy, gz); gb.g.push(gloss / W);
      if (c[2] > c[0] * 0.92) gb.c.push(c[0] * ao * ao * grain, c[1] * ao * grain, c[2] * ao ** 0.7 * grain);   // cool surfaces shade towards blue
      else gb.c.push(c[0] * ao * grain, c[1] * ao * ao * grain, c[2] * ao * ao * grain);                      // everything else drifts warm
      if (gb.mode === 'skin') {
        const top = Object.entries(bw).sort((m, n) => n[1] - m[1]).slice(0, 4); let s = 0;
        for (const t of top) { t[1] = t[1] ** 2; s += t[1]; }
        for (let k = 0; k < 4; k++) { gb.si.push(top[k] ? bones[top[k][0]] ?? 0 : 0); gb.sw.push(top[k] ? top[k][1] / s : 0); }
      } else gb.s.push(sway / W);
    }
    for (const e of this.extras) gb.add(e.geo, { ...e, bone: bones ? bones[e.bone] ?? 0 : 0 });
    return gb;
  }
}
Sculpt.lod = 1.45;   // cell multiplier for scenery (characters always sculpt at full detail)
