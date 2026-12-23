// The arena: an island with five biomes, a river, rangers' cabins and central ruins.
// Pure data (no rendering) so matches can also be simulated headlessly.
const MAP_R = 84;
const BIOME = { MEADOW: 0, PINE: 1, SNOW: 2, DUNE: 3, GLOW: 4 };
const BIOME_NAMES = ['Frostbelly Meadow', 'Candlepine Woods', 'Whitecap Ridge', 'Gingerbread Flats', 'Aurora Hollow'];
const BIOME_CENTERS = [[8, 34, 0], [-50, -14, 1], [16, -54, 2], [-34, 48, 3], [54, 10, 4], [-8, -14, 0], [34, 46, 0]];

/** Agents and shots collide with these. kind drives the art; t 'c' = circle, 'b' = rotated box. */
class Obstacle {
  constructor(kind, x, z, o) { Object.assign(this, { kind, x, z, t: 'c', r: 0.6, hw: 0, hd: 0, rot: 0, shot: true, solid: true, scale: 1, spin: 0, v: 0 }, o); if (this.t === 'b') { this.c = Math.cos(this.rot); this.s = Math.sin(this.rot); this.r = hyp(this.hw, this.hd); } }
}

class GameMap {
  constructor(seed) {
    this.seed = seed; this.rng = makeRng(seed); const R = this.rng; this.off = [R() * 500, R() * 500];
    this.obstacles = []; this.bushes = []; this.crates = []; this.pois = []; this.paths = []; this.bridges = []; this.decor = []; this.floors = []; this.lootSpots = [];
    this.river = this.makeRiver();
    this.layout();
    this.index();
    this.buildNav();
  }
  // ---- terrain ------------------------------------------------------------------------------------------
  makeRiver() {
    const R = this.rng, a = 0.5 + (R() - 0.5) * 0.4, pts = [], bend = 14 + R() * 8, ph = R() * TAU;
    for (let i = 0; i <= 26; i++) {
      const t = i / 26 * 2 - 1, d = t * (MAP_R + 14), side = Math.max(Math.sin(t * 3.3 + ph) * bend + 16, Math.sqrt(Math.max(0, 27 ** 2 - d * d)));   // always skirts the ruins
      pts.push({ x: Math.cos(a) * d - Math.sin(a) * side, z: Math.sin(a) * d + Math.cos(a) * side });
    }
    return pts;
  }
  riverDist(x, z) {
    let best = 1e9;
    for (let i = 0; i < this.river.length - 1; i++) {
      const a = this.river[i], b = this.river[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, hyp(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  }
  shore(x, z) {   // distance inland from the coast (negative = sea)
    const a = Math.atan2(z, x);
    return MAP_R + (noise2(Math.cos(a) * 2.2 + this.off[0], Math.sin(a) * 2.2 + this.off[1]) - 0.5) * 17 - hyp(x, z);
  }
  /** Ground height. Everything walkable is y ~ 0; water is below -0.3. */
  height(x, z) {
    const s = this.shore(x, z);
    let h = s < 5 ? lerp(-3.4, 0, smooth(-9, 5, s)) : 0;
    const w = 3.6 + noise2(x * 0.06 + 9, z * 0.06) * 2.6, rd = this.riverDist(x, z);
    if (rd < w + 2.4) h = Math.min(h, lerp(-1.75, 0, smooth(w - 2.4, w + 2.2, rd)));
    for (const p of this.lakes || []) { const d = hyp(x - p.x, z - p.z) + (noise2(x * 0.16, z * 0.16) - 0.5) * 3; if (d < p.r + 2) h = Math.min(h, lerp(-1.7, 0, smooth(p.r - 2.6, p.r + 1.8, d))); }
    for (const f of this.fords || []) { const d = hyp(x - f.x, z - f.z); if (d < 7) h = Math.max(h, lerp(-0.74, -3, smooth(3.2, 7, d))); }
    return h;
  }
  depth(x, z) { return Math.max(0, -0.34 - this.height(x, z)); }        // water surface sits at -0.34
  biomeWeights(x, z) {
    const wx = x + (noise2(x * 0.045 + this.off[0], z * 0.045) - 0.5) * 26, wz = z + (noise2(x * 0.045, z * 0.045 + this.off[1]) - 0.5) * 26;
    const w = [0, 0, 0, 0, 0]; let sum = 0;
    for (const [bx, bz, b] of BIOME_CENTERS) { const v = Math.exp(-((wx - bx) ** 2 + (wz - bz) ** 2) / 210); w[b] += v; sum += v; }
    if (sum < 1e-12) { w[0] = 1; sum = 1; }
    for (let i = 0; i < 5; i++) w[i] /= sum;
    return w;
  }
  biome(x, z) { const w = this.biomeWeights(x, z); return w.indexOf(Math.max(...w)); }
  pathDist(x, z) {
    let best = 1e9;
    for (const p of this.paths) for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1]; if (Math.min(a.x, b.x) - best > x || Math.max(a.x, b.x) + best < x) continue;
      const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, hyp(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  }

  // ---- placement ----------------------------------------------------------------------------------------
  add(kind, x, z, o) { const ob = new Obstacle(kind, x, z, o); this.obstacles.push(ob); return ob; }
  clearFor(x, z, r) {
    for (const o of this.obstacles) if (hyp(o.x - x, o.z - z) < o.r + r) return false;
    for (const f of this.floors) if (Math.abs(x - f.x) < f.hw + r && Math.abs(z - f.z) < f.hd + r) return false;
    for (const p of this.pois) if (hyp(p.x - x, p.z - z) < p.clear + r) return false;
    for (const b of this.bridges) if (hyp(b.x - x, b.z - z) < b.len / 2 + r + 1) return false;
    return true;
  }
  layout() {
    const R = this.rng, rr = (a, b) => a + R() * (b - a);
    this.lakes = [{ x: 46 + rr(-6, 6), z: -34 + rr(-6, 6), r: 11 + R() * 3 }, { x: -58 + rr(-4, 4), z: 22 + rr(-5, 5), r: 7 + R() * 2 }];
    // fords and bridges along the river
    this.fords = [];
    const n = this.river.length;
    for (const [k, f] of [[0.2, 'ford'], [0.35, 'bridge'], [0.5, 'bridge'], [0.63, 'ford'], [0.8, 'bridge']]) {
      const i = clamp(Math.round(k * n), 1, n - 2), p = this.river[i], q = this.river[i + 1], a = Math.atan2(q.z - p.z, q.x - p.x);
      if (hyp(p.x, p.z) > MAP_R - 14) continue;
      if (f === 'ford') { this.fords.push({ x: p.x, z: p.z }); for (let j = -4; j <= 4; j++) for (const s of j % 2 ? [-0.75, 0.75] : [0]) this.decor.push({ kind: 'stepstone', x: p.x - Math.sin(a) * j * 1.35 + Math.cos(a) * (s + rr(-0.15, 0.15)), z: p.z + Math.cos(a) * j * 1.35 + Math.sin(a) * (s + rr(-0.15, 0.15)), spin: R() * TAU, scale: rr(0.8, 1.15), v: 0 }); }
      else this.bridges.push({ x: p.x, z: p.z, rot: a, len: 15, w: 2.1 });      // deck runs across the flow
    }
    // central ruins
    this.pois.push({ x: 0, z: 0, clear: 12, kind: 'ruins', name: 'The Rumblestones' });
    this.ruins(0, 0);
    // cabins and camps, spread out
    const kinds = ['cabin', 'cabin', 'camp', 'cabin', 'camp', 'cabin', 'tower', 'camp', 'tower'];
    for (const kind of kinds) {
      for (let tries = 0; tries < 300; tries++) {
        const a = R() * TAU, d = Math.sqrt(rr(0.09, 0.62)) * MAP_R, x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (this.pois.some(p => hyp(p.x - x, p.z - z) < 27) || this.riverDist(x, z) < 13 || this.lakes.some(l => hyp(l.x - x, l.z - z) < l.r + 9)) continue;
        this.pois.push({ x, z, clear: kind === 'cabin' ? 6.5 : 5, kind });
        this[kind](x, z); break;
      }
    }
    // dirt trails: each place to the centre, plus neighbours, bending gently
    const link = (a, b) => {
      const pts = [], dx = b.x - a.x, dz = b.z - a.z, L = hyp(dx, dz), nx = -dz / L, nz = dx / L, k = rr(-0.16, 0.16) * L, p = rr(-0.08, 0.08) * L;
      for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push({ x: a.x + dx * t + nx * (Math.sin(t * Math.PI) * k + Math.sin(t * TAU) * p), z: a.z + dz * t + nz * (Math.sin(t * Math.PI) * k + Math.sin(t * TAU) * p) }); }
      this.paths.push(pts);
    };
    const c = this.pois[0];
    for (const b of this.bridges) { link(c, b); let best = null; for (const p of this.pois.slice(1)) { const o = hyp(p.x - b.x, p.z - b.z); if (!best || o < best[0]) best = [o, p]; } if (best) link(b, best[1]); }
    for (const p of this.pois.slice(1)) { const near = this.pois.filter(q => q !== p).sort((q, w) => dist(p, q) - dist(p, w))[0]; if (this.riverDist((p.x + near.x) / 2, (p.z + near.z) / 2) > 6) link(p, near); }

    this.scatter(); this.festive();
  }
  /**
   * Dresses the finished layout for Christmas. Uses its own random stream, so the layout of a seed stays what it was;
   * swapped kinds keep their exact collision shape, and lamp posts are the only new (thin, bullet-transparent) obstacles.
   */
  festive() {
    const R = makeRng(this.seed * 7 + 1224);
    for (const o of this.obstacles) {
      const q = R();
      if (o.kind === 'statue') o.kind = 'bigtree'; else if (o.kind === 'palm') o.kind = 'cane'; else if (o.kind === 'barrel') o.kind = 'giftpile';
      else if (o.kind === 'boulder' && q < 0.42) { o.kind = 'snowman'; o.spin = Math.PI + (R() - 0.5) * 1.6; } else if ((o.kind === 'pine' || o.kind === 'snowpine') && q < 0.24 || o.kind === 'oak' && q < 0.1) o.kind = 'xmastree';
    }
    const swap = { flower: 'poinsettia', clover: 'snowtuft', shell: 'snowclump', lily: 'floe', bone: 'gingerman' }; for (const d of this.decor) if (swap[d.kind]) d.kind = swap[d.kind];
    const lamp = (x, z) => { if (this.shore(x, z) < 5 || this.height(x, z) < -0.1 || this.riverDist(x, z) < 7 || !this.obstacles.every(o => hyp(o.x - x, o.z - z) > o.r + 1.7 + (o.kind === 'lamp' ? 5 : 0)) || this.crates.some(c => hyp(c.x - x, c.z - z) < 1.6) || this.bushes.some(b => hyp(b.x - x, b.z - z) < b.r + 0.4) || this.lootSpots.some(c => hyp(c.x - x, c.z - z) < 1)) return; for (const f of this.floors) if (!f.round && Math.abs(x - f.x) < f.hw + 1.2 && Math.abs(z - f.z) < f.hd + 1.2) return; this.add('lamp', x, z, { r: 0.17, h: 2.7, shot: false, spin: R() * TAU, v: Math.floor(R() * 3) }); };
    let side = 1; for (const p of this.paths) { let run = 4; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = hyp(b.x - a.x, b.z - a.z) || 1; for (let d = 0; d < L; d += 1) if ((run -= 1) <= 0) { const t = d / L, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L; lamp(a.x + (b.x - a.x) * t + nx * side * 2.3, a.z + (b.z - a.z) * t + nz * side * 2.3); side = -side; run = 10; } } }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.45; lamp(Math.cos(a) * 9.6, Math.sin(a) * 9.6); }
    for (const p of this.pois) if (p.kind !== 'ruins') for (let i = 0; i < 7; i++) { const a = R() * TAU, d = p.clear * (0.8 + R() * 0.2); this.decor.push({ kind: 'minicane', x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, spin: R() * TAU, scale: 0.8 + R() * 0.4, v: Math.floor(R() * 2) }); }
  }
  wall(x, z, hw, hd, rot, h, kind = 'wall') { return this.add(kind, x, z, { t: 'b', hw, hd, rot, h }); }
  ruins(x, z) {
    const R = this.rng;
    this.floors.push({ x, z, hw: 7, hd: 7, kind: 'plaza', round: 8.4 });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.2, broken = i % 3 === 1;
      this.add('pillar', x + Math.cos(a) * 7.6, z + Math.sin(a) * 7.6, { r: 0.72, h: broken ? 1.3 : 3.4, v: broken ? 1 : 0, spin: R() * TAU });
    }
    for (const a of [0.6, 2.2, 3.8, 5.4]) this.wall(x + Math.cos(a) * 11, z + Math.sin(a) * 11, 2.0, 0.4, a + Math.PI / 2, 1.25, 'ruinwall');
    this.add('statue', x, z, { r: 1.35, h: 3.6 });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.8; this.crates.push({ x: x + Math.cos(a) * 4, z: z + Math.sin(a) * 4, kind: i % 2 ? 'chest' : 'crate' }); }
  }
  cabin(x, z) {
    const R = this.rng, hw = 4.2, hd = 3.4, th = 0.22, door = Math.floor(R() * 4);
    this.floors.push({ x, z, hw, hd, kind: 'cabin', roof: true, v: Math.floor(R() * 3), door });
    const W = (cx, cz, w, d, vertical, open) => {
      const len = vertical ? d : w;
      if (!open) return this.wall(x + cx, z + cz, w, d, 0, 2.3);
      const gap = 1.25, seg = (len - gap) / 2, o = gap + seg;     // doorway in the middle
      for (const s of [-1, 1]) vertical ? this.wall(x + cx, z + cz + s * o, w, seg, 0, 2.3) : this.wall(x + cx + s * o, z + cz, seg, d, 0, 2.3);
    };
    W(0, -hd, hw + th, th, false, door === 0); W(0, hd, hw + th, th, false, door === 1 || door === 0); W(-hw, 0, th, hd - th, true, door === 2); W(hw, 0, th, hd - th, true, door === 3 || door === 2);
    this.crates.push({ x: x - 2.6, z: z - 1.7, kind: 'chest' }, { x: x + 2.7, z: z + 1.5, kind: 'crate' });
    this.lootSpots.push({ x, z });
    this.add('barrel', x + hw + 1.2, z - 2.2, { r: 0.5, h: 1.1 }); this.add('woodpile', x - hw - 1.3, z + 0.6, { t: 'b', hw: 0.6, hd: 1.3, h: 1 });
  }
  camp(x, z) {
    const R = this.rng, a = R() * TAU;
    this.add('tent', x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4, { r: 1.65, h: 2, spin: -a - Math.PI / 2, v: Math.floor(R() * 3) });
    this.add('tent', x + Math.cos(a + 2.3) * 3.8, z + Math.sin(a + 2.3) * 3.8, { r: 1.65, h: 2, spin: -a - 2.3 - Math.PI / 2, v: Math.floor(R() * 3) });
    this.add('campfire', x, z, { r: 0.62, h: 0.4, shot: false });
    this.add('log', x + Math.cos(a + 1.1) * 1.9, z + Math.sin(a + 1.1) * 1.9, { t: 'b', hw: 0.85, hd: 0.28, rot: a + 1.1 + Math.PI / 2, h: 0.5, shot: false });
    this.crates.push({ x: x + Math.cos(a + 4.2) * 3.2, z: z + Math.sin(a + 4.2) * 3.2, kind: 'chest' }, { x: x + Math.cos(a + 5) * 3.8, z: z + Math.sin(a + 5) * 3.8, kind: 'crate' });
    this.lootSpots.push({ x: x + Math.cos(a + 3.3) * 2.4, z: z + Math.sin(a + 3.3) * 2.4 });
  }
  tower(x, z) {
    this.add('tower', x, z, { t: 'b', hw: 1.5, hd: 1.5, h: 5 });
    this.wall(x - 3.6, z + 1.2, 0.35, 1.5, 0, 1.0, 'fence'); this.wall(x + 1.5, z + 3.8, 1.6, 0.35, 0, 1.0, 'fence');
    this.crates.push({ x: x + 2.9, z: z - 0.6, kind: 'crate' }, { x: x - 0.6, z: z - 2.9, kind: 'chest' });
    this.lootSpots.push({ x: x + 0.4, z: z + 2.6 });
  }
  scatter() {
    const R = this.rng, rr = (a, b) => a + R() * (b - a);
    const spot = (r, pad, tries = 40, minShore = 6) => {
      for (let i = 0; i < tries; i++) {
        const a = R() * TAU, d = Math.sqrt(R()) * (MAP_R - 3), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (this.shore(x, z) < minShore || this.height(x, z) < -0.12 || this.pathDist(x, z) < r + pad || !this.clearFor(x, z, r + 0.9)) continue;
        return { x, z, b: this.biome(x, z) };
      }
      return null;
    };
    // hiding grass first, so trees frame it
    for (let i = 0; i < 74; i++) {
      const p = spot(2, 1.2); if (!p) continue;
      const blobs = 1 + Math.floor(R() * 3);
      for (let k = 0, x = p.x, z = p.z; k < blobs; k++) {
        const r = rr(1.5, 2.3);
        if (this.height(x, z) > -0.1 && this.clearFor(x, z, 0.4)) this.bushes.push({ x, z, r, b: p.b });
        const a = R() * TAU; x += Math.cos(a) * r * 1.1; z += Math.sin(a) * r * 1.1;
      }
    }
    // big props per biome: [kind, radius, height, blocks shots, weight]
    const T = {
      0: [['oak', 0.62, 4.5, 1, 5], ['birch', 0.42, 4.6, 1, 3], ['boulder', 1.15, 1.5, 1, 1.6], ['stump', 0.6, 0.6, 0, 0.8], ['log', 0, 0.6, 0, 0.6]],
      1: [['pine', 0.55, 6, 1, 9], ['boulder', 1.2, 1.6, 1, 1.4], ['stump', 0.6, 0.6, 0, 1], ['log', 0, 0.6, 0, 1]],
      2: [['snowpine', 0.55, 6, 1, 6], ['iceboulder', 1.2, 1.7, 1, 2.2], ['deadtree', 0.42, 4, 1, 1]],
      3: [['acacia', 0.5, 4.4, 1, 3], ['cactus', 0.5, 2.6, 1, 3.4], ['redrock', 1.35, 2.2, 1, 3], ['deadtree', 0.42, 4, 1, 1]],
      4: [['mushroom', 0.6, 3.6, 1, 6], ['oak', 0.62, 4.5, 1, 1.6], ['boulder', 1.15, 1.5, 1, 1.3], ['boomshroom', 0.5, 0.9, 1, 1.4]],
    };
    for (let i = 0; i < 560; i++) {
      const p = spot(0.7, 1.3, 20); if (!p) continue;
      const list = T[p.b]; let w = R() * list.reduce((s, t) => s + t[4], 0), t = list[0];
      for (const q of list) { w -= q[4]; if (w <= 0) { t = q; break; } }
      const [kind, r, h, shot] = t, sc = rr(0.82, 1.28);
      if (!this.clearFor(p.x, p.z, r * sc + 1.15)) continue;
      if (kind === 'log') { const rot = R() * Math.PI; this.add('log', p.x, p.z, { t: 'b', hw: 1.15, hd: 0.34, rot, h: 0.6, shot: false }); }
      else if (kind === 'boomshroom') this.crates.push({ x: p.x, z: p.z, kind: 'boomshroom' });
      else this.add(kind, p.x, p.z, { r: r * sc, h: h * sc, shot: !!shot, scale: sc, spin: R() * TAU, v: Math.floor(R() * 3) });
    }
    for (let i = 0; i < 46; i++) {   // palms ring the beach
      const a = R() * TAU, d = MAP_R - 2 + rr(-9, 4), x = Math.cos(a) * d, z = Math.sin(a) * d, s = this.shore(x, z), sc = rr(0.85, 1.2);
      if (s > 2.6 && s < 6.5 && this.riverDist(x, z) > 9 && this.clearFor(x, z, 2.4)) this.add('palm', x, z, { r: 0.38 * sc, h: 4.6, scale: sc, spin: R() * TAU, v: Math.floor(R() * 2) });
    }
    for (let i = 0; i < 66; i++) { const p = spot(0.8, 0, 30); if (p) this.crates.push({ x: p.x, z: p.z, kind: R() < 0.16 ? 'chest' : 'crate' }); }
    for (let i = 0; i < 46; i++) { const p = spot(0.6, 0, 30); if (p) this.lootSpots.push(p); }
    // purely visual ground cover
    for (let i = 0; i < 2600; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * (MAP_R + 2), x = Math.cos(a) * d, z = Math.sin(a) * d, h = this.height(x, z), s = this.shore(x, z);
      if (s < 1 || this.floors.some(f => Math.abs(x - f.x) < f.hw + 0.4 && Math.abs(z - f.z) < f.hd + 0.4)) continue;
      const b = this.biome(x, z), q = R();
      let k = null; if (this.onBridge(x, z, 0.5) || (this.pois.some(p => hyp(p.x - x, p.z - z) < p.clear * 0.92 + 1.4) && q > 0.12)) continue;
      if (h < -0.25) k = h > -0.85 ? (q < 0.4 ? 'reed' : q < 0.55 ? 'lily' : null) : q < 0.18 ? 'lily' : null;
      else if (s < 5) k = q < 0.12 ? 'shell' : q < 0.25 ? 'pebble' : null;
      else if (this.pathDist(x, z) < 1.2) k = q < 0.3 ? 'pebble' : null;
      else k = [['flower', 'flower', 'pebble', 'clover'], ['fern', 'smallshroom', 'pebble', 'fern'], ['snowtuft', 'pebble', 'icicle', 'snowtuft'], ['drygrass', 'pebble', 'drygrass', 'bone'], ['smallshroom', 'glowbud', 'fern', 'glowbud']][b][Math.floor(q * 4)];
      if (k) this.decor.push({ kind: k, x, z, spin: R() * TAU, scale: rr(0.7, 1.3), v: Math.floor(R() * 4) });
    }
  }

  // ---- queries ------------------------------------------------------------------------------------------
  index() {
    this.cell = 4; this.gw = Math.ceil((MAP_R + 16) * 2 / this.cell); this.grid = Array.from({ length: this.gw * this.gw }, () => []);
    for (const o of this.obstacles) this._put(this.grid, o, o.r);
    this.bgrid = Array.from({ length: this.gw * this.gw }, () => []); for (const b of this.bushes) this._put(this.bgrid, b, b.r);
  }
  _put(grid, o, r) {
    const c = v => clamp(Math.floor((v + MAP_R + 16) / this.cell), 0, this.gw - 1);
    for (let j = c(o.z - r); j <= c(o.z + r); j++) for (let i = c(o.x - r); i <= c(o.x + r); i++) grid[j * this.gw + i].push(o);
  }
  _at(grid, x, z) { const i = Math.floor((x + MAP_R + 16) / this.cell), j = Math.floor((z + MAP_R + 16) / this.cell); return i < 0 || j < 0 || i >= this.gw || j >= this.gw ? null : grid[j * this.gw + i]; }
  near(x, z, r, out) {
    out.length = 0; const c = v => clamp(Math.floor((v + MAP_R + 16) / this.cell), 0, this.gw - 1);
    for (let j = c(z - r); j <= c(z + r); j++) for (let i = c(x - r); i <= c(x + r); i++) for (const o of this.grid[j * this.gw + i]) if (!out.includes(o)) out.push(o);
    return out;
  }
  bushAt(x, z) { const l = this._at(this.bgrid, x, z); if (l) for (const b of l) if ((b.x - x) ** 2 + (b.z - z) ** 2 < b.r * b.r) return b; return null; }
  onBridge(x, z, pad = 0) { for (const b of this.bridges) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); if (Math.abs(dx * c + dz * s) < b.w + pad && Math.abs(-dx * s + dz * c) < b.len / 2 + pad) return b; } return null; }
  /** Water depth felt by a walker (0 on land and bridges). */
  waterAt(x, z) {
    const i = Math.round((x + this.navR) * 2), j = Math.round((z + this.navR) * 2), n = this.navR * 4 + 1;
    return i < 0 || j < 0 || i >= n || j >= n ? 3 : this.wet[j * n + i];
  }
  /** Pushes a circle out of everything solid. Returns true if it touched something. */
  collide(e, r, swim = false) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const o of this.near(e.x, e.z, r + 0.2, this._n || (this._n = []))) {
        if (!o.solid) continue;
        if (o.t === 'c') {
          const dx = e.x - o.x, dz = e.z - o.z, d = hyp(dx, dz), m = o.r + r;
          if (d < m) { const k = d > 1e-4 ? m / d : 0; e.x = o.x + (k ? dx * k : m); e.z = o.z + dz * k; hit = true; }
        } else {
          const dx = e.x - o.x, dz = e.z - o.z, lx = dx * o.c + dz * o.s, lz = -dx * o.s + dz * o.c;
          const qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd); let ex = lx - qx, ez = lz - qz, d = hyp(ex, ez);
          if (d >= r) continue;
          let nx, nz;
          if (d > 1e-4) { nx = qx + ex / d * r; nz = qz + ez / d * r; }
          else if (o.hw - Math.abs(lx) < o.hd - Math.abs(lz)) { nx = (lx < 0 ? -1 : 1) * (o.hw + r); nz = lz; } else { nx = lx; nz = (lz < 0 ? -1 : 1) * (o.hd + r); }
          e.x = o.x + nx * o.c - nz * o.s; e.z = o.z + nx * o.s + nz * o.c; hit = true;
        }
      }
    }
    // deep water: slide back along the gradient
    const lim = swim ? 2.6 : 0.62;
    if (this.waterAt(e.x, e.z) > lim) {
      const gx = this.waterAt(e.x + 0.6, e.z) - this.waterAt(e.x - 0.6, e.z), gz = this.waterAt(e.x, e.z + 0.6) - this.waterAt(e.x, e.z - 0.6), g = hyp(gx, gz);
      if (g > 1e-3) { const k = Math.min(0.35, (this.waterAt(e.x, e.z) - lim) * 0.6 + 0.03); e.x -= gx / g * k; e.z -= gz / g * k; } else { const d = hyp(e.x, e.z) || 1; e.x -= e.x / d * 0.2; e.z -= e.z / d * 0.2; }
      hit = true;
    }
    return hit;
  }
  /** First shot-blocking obstacle along a segment. Returns {t, o} or null. */
  raycast(x0, z0, x1, z1, pad = 0) {
    const dx = x1 - x0, dz = z1 - z0, L = hyp(dx, dz); let best = null;
    const list = this._rl || (this._rl = []); this.near((x0 + x1) / 2, (z0 + z1) / 2, L / 2 + 0.5, list);
    for (const o of list) {
      if (!o.shot || o.gone) continue;
      let t;
      if (o.t === 'c') {
        const fx = x0 - o.x, fz = z0 - o.z, a = dx * dx + dz * dz, b = fx * dx + fz * dz, c = fx * fx + fz * fz - (o.r + pad) ** 2, D = b * b - a * c;
        if (D < 0 || a < 1e-9) continue; t = (-b - Math.sqrt(D)) / a; if (c < 0) t = 0;
      } else {
        const fx = x0 - o.x, fz = z0 - o.z, ox = fx * o.c + fz * o.s, oz = -fx * o.s + fz * o.c, ux = dx * o.c + dz * o.s, uz = -dx * o.s + dz * o.c;
        let t0 = 0, t1 = 1;
        for (const [p, u, h] of [[ox, ux, o.hw + pad], [oz, uz, o.hd + pad]]) { if (Math.abs(u) < 1e-9) { if (Math.abs(p) > h) { t0 = 2; break; } continue; } let a = (-h - p) / u, b = (h - p) / u; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
        if (t0 > t1) continue; t = t0;
      }
      if (t >= 0 && t <= 1 && (!best || t < best.t)) best = { t, o };
    }
    return best;
  }
  los(a, b) { return !this.raycast(a.x, a.z, b.x, b.z); }

  // ---- navigation ---------------------------------------------------------------------------------------
  buildNav() {
    const N = this.navR = MAP_R + 12, n = this.navN = N * 2 + 1, m = N * 4 + 1; this.wet = new Float32Array(m * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = i / 2 - N, z = j / 2 - N; this.wet[j * m + i] = this.onBridge(x, z) ? 0 : this.depth(x, z); }
    this.nav = new Uint8Array(n * n); this.navSwim = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i - N, z = j - N, k = j * n + i, d = this.waterAt(x, z); let c = 1;
      for (const o of this.near(x, z, 0.62, this._n || (this._n = []))) {
        if (o.t === 'c') { if (hyp(o.x - x, o.z - z) < o.r + 0.55) { c = 0; break; } }
        else { const dx = x - o.x, dz = z - o.z, lx = Math.abs(dx * o.c + dz * o.s) - o.hw, lz = Math.abs(-dx * o.s + dz * o.c) - o.hd; if (hyp(Math.max(lx, 0), Math.max(lz, 0)) < 0.52) { c = 0; break; } }
      }
      this.navSwim[k] = c && d < 2.3 ? 1 : 0;
      this.nav[k] = c && d < 0.55 ? (d > 0.02 ? 2 : 1) : 0;
    }
    // keep only the region reachable from the ruins' rim, so nothing is ever placed or sent somewhere sealed off
    const seen = new Uint8Array(n * n), q = [this.navIdx(10, 0)]; seen[q[0]] = 1;
    for (let h = 0; h < q.length; h++) { const k = q[h]; for (const d of [1, -1, n, -n]) { const u = k + d; if (u >= 0 && u < n * n && !seen[u] && this.nav[u]) { seen[u] = 1; q.push(u); } } }
    for (let k = 0; k < n * n; k++) if (!seen[k]) this.nav[k] = 0;
    this.reach = q.length;
    this._g = new Float32Array(n * n); this._from = new Int32Array(n * n); this._mark = new Int32Array(n * n); this._gen = 0; this._heapK = new Int32Array(n * n * 2); this._heapF = new Float32Array(n * n * 2);
  }
  navIdx(x, z) { const n = this.navN; return clamp(Math.round(z + this.navR), 0, n - 1) * n + clamp(Math.round(x + this.navR), 0, n - 1); }
  walkable(x, z, swim) { return (swim ? this.navSwim : this.nav)[this.navIdx(x, z)] > 0; }
  /** Nearest walkable point within a few metres. */
  snap(x, z, swim) {
    if (this.walkable(x, z, swim)) return { x, z };
    for (let r = 1; r < 14; r++) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (this.walkable(px, pz, swim)) return { x: px, z: pz }; }
    return { x: 10, z: 0 };
  }
  /** A* over 1 m cells, smoothed. cost(x,z) adds avoidance. */
  path(from, to, swim = false, cost = null, maxNodes = 5000) {
    const n = this.navN, N = this.navR, nav = swim ? this.navSwim : this.nav, s = this.snap(from.x, from.z, swim), e = this.snap(to.x, to.z, swim);
    const S = this.navIdx(s.x, s.z), E = this.navIdx(e.x, e.z), ex = E % n, ey = (E / n) | 0, G = this._g, F = this._from, M = this._mark, HK = this._heapK, HF = this._heapF;
    const gen = ++this._gen; let hn = 0, best = S, bestH = 1e9, nodes = 0;
    const push = (k, f) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (HF[p] <= f) break; HF[i] = HF[p]; HK[i] = HK[p]; i = p; } HF[i] = f; HK[i] = k; };
    const pop = () => { const r = HK[0], f = HF[--hn], k = HK[hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && HF[c + 1] < HF[c]) c++; if (HF[c] >= f) break; HF[i] = HF[c]; HK[i] = HK[c]; i = c; } HF[i] = f; HK[i] = k; return r; };
    G[S] = 0; F[S] = -1; M[S] = gen * 2; push(S, 0);
    while (hn && nodes++ < maxNodes) {
      const k = pop(); if (M[k] === gen * 2 + 1) continue; M[k] = gen * 2 + 1;
      if (k === E) { best = k; break; }
      const x = k % n, y = (k / n) | 0, h = Math.max(Math.abs(x - ex), Math.abs(y - ey)); if (h < bestH) { bestH = h; best = k; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const u = ny * n + nx; if (!nav[u] || M[u] === gen * 2 + 1 || (dx && dy && (!nav[y * n + nx] || !nav[ny * n + x]))) continue;
        const g = G[k] + (dx && dy ? 1.414 : 1) * (nav[u] === 2 ? 1.5 : 1) + (cost ? cost(nx - N, ny - N) : 0);
        if (M[u] >= gen * 2 && G[u] <= g) continue;
        G[u] = g; F[u] = k; M[u] = gen * 2; const ax = Math.abs(nx - ex), ay = Math.abs(ny - ey); push(u, g + Math.max(ax, ay) + 0.414 * Math.min(ax, ay));
      }
    }
    const pts = []; for (let k = best; k !== -1; k = F[k]) pts.push({ x: k % n - N, z: ((k / n) | 0) - N });
    pts.reverse();
    if (cost) return pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);   // keep detours intact
    const out = []; let i = 0;
    while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 14); while (j > i + 1 && !this.clearLine(pts[i], pts[j], nav)) j--; out.push(pts[j]); i = j; }
    return out;
  }
  clearLine(a, b, nav = this.nav) {
    const dx = b.x - a.x, dz = b.z - a.z, L = hyp(dx, dz), k = Math.ceil(L * 2);
    for (let i = 1; i < k; i++) { const v = nav[this.navIdx(a.x + dx * i / k, a.z + dz * i / k)]; if (!v || v === 2) return false; }
    return true;
  }
  randomPoint(cx, cz, r, swim) { for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (this.walkable(x, z, swim)) return { x, z }; } return this.snap(cx, cz, swim); }
}
