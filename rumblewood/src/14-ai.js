// Bot brains. Each bot perceives (sight lines, grass, gunfire), picks a goal by priority, and drives the same controls a player has.
class Brain {
  constructor(f, world, personality) {
    this.f = f; this.w = world; this.pid = personality; this.p = PERSONALITIES[personality]; this.d = world.diff;
    this.thinkT = Math.random() * 0.3; this.goal = { type: 'roam' }; this.path = null; this.pi = 0; this.repath = 0; this.target = null; this.seenT = 0; this.seen = null;
    this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0; this.err = 0; this.errT = 0; this.burst = 0; this.rest = 0; this.stuck = 0; this.lx = f.x; this.lz = f.z; this.dodge = null; this.dodgeT = 0; this.ambush = 0; this.skill = rand(0.8, 1.25) / this.p.acc; this.ignore = new Map(); this.aimYaw = f.yaw; this.wander = 0;
  }
  update(dt) {
    const f = this.f; this.thinkT -= dt; this.repath -= dt; this.strafeT -= dt; this.errT -= dt; this.dodgeT -= dt; this.rest -= dt; this.ambush -= dt;
    if (this.thinkT <= 0) { this.thinkT = this.d.think * rand(0.8, 1.25); this.sense(); this.decide(); }
    f.ctl.fire = false; f.ctl.mx = f.ctl.mz = 0;
    if (f.stun > 0) return;
    this.act(dt);
    this.unstick(dt);
  }

  // ---- perception ---------------------------------------------------------------------------------------
  sense() {
    const f = this.f, w = this.w, sight = 9 + Math.min(11, w.time * 0.085); let best = null, bs = -1e9; this.threats = 0;   // everyone is warier early on
    for (const t of w.targets()) {
      if (t === f || !t.alive || t.decoyOf === f || t.untouchable) continue;
      const d = dist(f, t); if (d > sight && !(f.lastAttacker === t && f.sinceHurt < 3 && d < 24)) continue;
      // fairness: never engage the player from beyond what their screen shows
      if (t.isPlayer && (Math.abs(t.x - f.x) > 17 || f.z - t.z > 9 || t.z - f.z > 12)) continue;
      if (!w.sees(f, t) || (d > 4 && !w.map.los(f, t))) continue;
      if (d < 13) this.threats++;
      const sc = -d * 1.1 + (t === this.target ? 5 : 0) + (f.lastAttacker === t && w.time - f.lastAttackT < 3 ? 6 : 0) + (1 - t.hp / t.maxHp) * 7 - t.armor / 400;
      if (sc > bs) { bs = sc; best = t; }
    }
    if (best) { if (best !== this.target) { this.seenT = w.time; this.target = best; } this.visible = true; this.seen = { x: best.x, z: best.z, t: w.time, f: best }; }
    else { this.visible = false; if (this.target && (!this.target.alive || w.time - (this.seen ? this.seen.t : 0) > 5)) this.target = null; if (this.seen && w.time - this.seen.t > 7) this.seen = null; }
    // incoming fire: sidestep with probability scaled by personality and difficulty
    if (this.dodgeT <= 0) for (const s of w.shots) {
      if (s.f === f) continue; const lob = s.kind === 'lob', dx = f.x - (lob ? s.x1 : s.x), dz = f.z - (lob ? s.z1 : s.z), d = hyp(dx, dz);
      if (lob ? d > s.w.splash + 0.6 : d > 8) continue; let nx, nz;
      if (lob) { nx = dx / (d || 1); nz = dz / (d || 1); } else { const v = hyp(s.vx, s.vz) || 1, al = (dx * s.vx + dz * s.vz) / v, off = (dx * s.vz - dz * s.vx) / v; if (al < 0 || Math.abs(off) > 1.4) continue; const q = off >= 0 ? 1 : -1; nx = s.vz / v * q; nz = -s.vx / v * q; }
      this.dodgeT = 0.5; if (Math.random() < this.p.dodge * this.d.dodge * (lob ? 1.2 : 0.8)) this.dodge = { x: nx, z: nz, t: w.time + rand(0.22, 0.4) }; break;
    }
  }
  slotScore(s, d) {
    if (!s) return -1; const w = WEAPONS[s.id], m = RARITY[s.rarity].mul; let v = { claws: 2, hammer: 7, scatter: 7.2, rattle: 7, longfang: 6.6, gourd: 6.4, hive: 6.6 }[s.id] * m;
    if (d === undefined) return v + (this.p.likes.includes(s.id) ? 1.4 : 0);
    const R = { claws: 2.4, hammer: 3.2, scatter: 7, rattle: 14, longfang: 22, gourd: 13, hive: 15 }[s.id]; if (d > R) v *= Math.max(0.15, 1 - (d - R) / 9); if (s.id === 'longfang' && d < 5) v *= 0.6; if (s.id === 'gourd' && d < 4) v *= 0.4;
    if (w.mag && s.mag === 0) v *= 0.35; return v;
  }
  strength(t) { const sl = [...t.slots.filter(Boolean), t.claws]; return (t.hp + t.armor) * t.power * Math.max(...sl.map(s => ({ claws: 0.55, hammer: 0.95 }[s.id] || 1) * RARITY[s.rarity].mul)); }
  armed() { return this.f.slots.some(Boolean); }

  // ---- decision -----------------------------------------------------------------------------------------
  decide() {
    const f = this.f, w = this.w, Z = w.zone, hpK = f.hp / f.maxHp, p = this.p, g = this.goal, set = (type, o = {}) => { if (g.type !== type || (o.x !== undefined && g.x !== undefined && hyp(o.x - g.x, o.z - g.z) > 2)) { this.path = null; this.repath = 0; } this.goal = { type, since: g.type === type ? g.since : w.time, ...o }; };
    const N = Z.next, dn = hyp(f.x - N.x, f.z - N.z) - N.r, dc = hyp(f.x - Z.x, f.z - Z.z) - Z.r;
    const eta = Math.max(0, dn) / (f.hero.speed * 0.8), left = Z.mode === 'wait' ? Z.t + ZONE_PHASES[Z.phase].shrink * 0.45 : Z.t * 0.6;
    this.zoneUrgent = dc > -1.5 || (dn > 0 && eta > left - 5);
    const T = this.visible ? this.target : null, dT = T ? dist(f, T) : 99, underFire = f.sinceHurt < 1.4;
    if (dc > 0.5 || (this.zoneUrgent && (!T || dT > 7 || Z.phase > 2))) { if (g.type !== 'zone' || !g.x || (w.time > 35 && hyp(g.x - N.x, g.z - N.z) > N.r)) { const a = Math.atan2(f.z - N.z, f.x - N.x) + rand(-0.5, 0.5), d = N.r * rand(0.25, 0.75), q = w.map.snap(N.x + Math.cos(a) * d, N.z + Math.sin(a) * d, f.swim); set('zone', q); } return; }
    if (T) {
      const odds = this.strength(f) / Math.max(1, this.strength(T)), scared = hpK < p.flee && hpK < T.hp / T.maxHp && this.w.alive > 2;
      if ((scared || (this.threats > 1 && hpK < 0.5 && p.aggro < 0.7)) && !(dT < 3 && f.slot.id === 'hammer')) { if (g.type !== 'flee' || !g.x || dist(f, g) < 2) set('flee', this.escapePoint(T)); return; }
      if (!this.armed() && dT > 5 && p.aggro < 0.95 && !T.decoyOf) { const l = this.bestLoot(14); if (l) { set('loot', l); return; } }
      if (odds > 1.2 - p.aggro * 0.45 - Math.min(0.4, w.time * 0.0025) || dT < 5.5 || underFire || w.alive <= 3) { set('fight'); return; }
      if (g.type !== 'flee' || !g.x || dist(f, g) < 2) set('flee', this.escapePoint(T)); return;
    }
    if (hpK < 0.68 && f.honey > 0) { set('heal'); return; }
    if (hpK < 0.4 && f.sinceHurt < 5 && this.seen) { if (g.type !== 'flee' || !g.x) set('flee', this.escapePoint(this.seen)); return; }
    const need = (this.armed() ? 0 : 1.6) + p.greed * (f.slots[0] && f.slots[1] ? 0.55 : 1) + (w.time < 50 ? 0.6 : 0), loot = this.bestLoot(this.armed() ? 11 + 13 * p.greed : 40);
    if (loot && loot.score * need > 0.32) { set('loot', loot); return; }
    if (this.seen && p.aggro > 0.4 && hpK > 0.45 && (w.time > 35 || p.aggro > 0.85)) { set('hunt', { x: this.seen.x, z: this.seen.z }); if (dist(f, this.seen) < 2.2) this.seen = null; return; }
    if (g.type === 'ambush' && this.ambush > 0) return;
    if (p.bush > 0.2 && this.ambush < -9 && Math.random() < p.bush * 0.4 && this.armed()) { const b = this.nearBush(18, N); if (b) { this.ambush = rand(5, 10) * (0.6 + p.bush); set('ambush', b); return; } }
    if (this.armed() && w.time > 40 && Math.random() < p.aggro * 0.5) { let n = null; for (const q of w.noises) if (q.src !== f && w.time - q.t < 4 && hyp(q.x - f.x, q.z - f.z) < 30 * q.loud && hyp(q.x - N.x, q.z - N.z) < N.r + 8) n = q; if (n) { set('hunt', { x: n.x + rand(-2, 2), z: n.z + rand(-2, 2) }); return; } }
    if (g.type === 'hunt' && g.x !== undefined && dist(f, g) > 2.5 && w.time - g.since < 9) return;
    if (g.type !== 'roam' || g.x === undefined || dist(f, g) < 2.5 || w.time - g.since > 14 || (w.time > 35 && hyp(g.x - N.x, g.z - N.z) > N.r)) { this.path = null; this.goal = { type: 'roam', since: w.time, ...(w.time < 35 ? w.map.randomPoint(f.x * 0.93, f.z * 0.93, 16, f.swim) : w.map.randomPoint(N.x, N.z, Math.max(2, N.r * (0.55 + 0.4 * (1 - p.aggro))), f.swim)) }; }
  }
  bestLoot(range) {
    const f = this.f, w = this.w, Z = w.zone.next; let best = null, bs = 0;
    const consider = (o, v, crate) => {
      const d = dist(f, o); if (d > range || (this.ignore.get(o.id) || 0) > w.time) return; if (hyp(o.x - Z.x, o.z - Z.z) > Z.r + (w.zone.mode === 'wait' && w.zone.t > 9 ? 14 : 0)) return;
      const s = v / (3 + d); if (s > bs) { bs = s; best = { x: o.x, z: o.z, it: crate ? null : o, crate: crate ? o : null, score: s }; }
    };
    const worst = Math.min(...f.slots.map(s => this.slotScore(s)));
    for (const it of w.pickups) {
      let v = 0; if (it.kind === 'weapon') { const same = f.slots.find(s => s && s.id === it.slot.id), sc = this.slotScore(it.slot); v = same ? (it.slot.rarity > same.rarity ? 3 : 0) : f.slots.includes(null) ? 9 + sc : sc > worst + 1 ? (sc - worst) * 1.6 : 0; }
      else if (it.kind === 'honey') v = f.honey < 3 ? 5 - f.honey : 0; else if (it.kind === 'armor') v = f.armor < 900 ? 5 : 0; else v = 5.5;
      if (v > 0) consider(it, v, false);
    }
    for (const c of w.crates) if (!c.gone && c.kind !== 'boomshroom' && c.fall <= 1) consider(c, c.kind === 'golden' ? 26 : c.kind === 'chest' ? 9 : 5.5, true);
    return best;
  }
  nearBush(r, Z) { const f = this.f; let best = null, bd = r; for (const b of this.w.map.bushes) { const d = dist(f, b); if (d < bd && hyp(b.x - Z.x, b.z - Z.z) < Z.r - 1 && this.w.map.walkable(b.x, b.z)) { bd = d; best = { x: b.x, z: b.z }; } } return best; }
  escapePoint(t) {
    const f = this.f, w = this.w, Z = w.zone.next; let best = null, bs = -1e9;
    for (let i = 0; i < 14; i++) {
      const a = Math.atan2(f.x - t.x, f.z - t.z) + rand(-1.5, 1.5), d = rand(8, 16), x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; if (!w.map.walkable(x, z, f.swim)) continue;
      const s = hyp(x - t.x, z - t.z) * 0.6 + (w.map.raycast(t.x, t.z, x, z) ? 6 : 0) + (w.map.bushAt(x, z) ? 4 : 0) - Math.max(0, hyp(x - Z.x, z - Z.z) - Z.r) * 0.9; if (s > bs) { bs = s; best = { x, z }; }
    }
    return best || w.map.randomPoint(Z.x, Z.z, Math.max(2, Z.r), f.swim);
  }

  // ---- movement -----------------------------------------------------------------------------------------
  go(x, z, stop = 0.5) {
    const f = this.f, m = this.w.map, d = hyp(x - f.x, z - f.z); if (d < stop) return true;
    // one path search per tick for all bots together: the rest wait a few milliseconds instead of causing a spike
    if ((!this.path || this.repath <= 0 || hyp(this.px - x, this.pz - z) > 2.5) && this.w.pathBudget-- > 0) {
      this.px = x; this.pz = z; this.repath = rand(1.6, 2.6); const Z = this.w.zone, out = this.goal.type !== 'zone';
      this.path = m.path(f, { x, z }, f.swim, out && Z.r < MAP_R ? (a, b) => (hyp(a - Z.x, b - Z.z) > Z.r ? 3 : 0) : null, d > 40 ? 7000 : 3500); this.pi = 0;
    }
    let p = this.path && this.path[this.pi]; while (p && hyp(p.x - f.x, p.z - f.z) < 0.85 && this.pi < this.path.length - 1) p = this.path[++this.pi];
    if (!p) p = { x, z }; const L = hyp(p.x - f.x, p.z - f.z) || 1; this.steer((p.x - f.x) / L, (p.z - f.z) / L); return false;
  }
  steer(dx, dz, k = 1) {
    const f = this.f, w = this.w;
    if (this.dodge) { if (w.time < this.dodge.t) { dx = dx * 0.25 + this.dodge.x; dz = dz * 0.25 + this.dodge.z; } else this.dodge = null; }
    for (const p of w.pools) { if (p.f === f) continue; const x = f.x - p.x, z = f.z - p.z, d = hyp(x, z); if (d < p.r + 1.5) { const q = (p.r + 1.5 - d) * 1.3 / (d || 1); dx += x * q; dz += z * q; } }
    for (const b of w.bolts) { const x = f.x - b.x, z = f.z - b.z, d = hyp(x, z); if (d < b.r + 0.8) { dx += x / (d || 1) * 2.2; dz += z / (d || 1) * 2.2; } }
    const L = hyp(dx, dz) || 1; f.ctl.mx = dx / L * k; f.ctl.mz = dz / L * k;
  }
  face(x, z) { this.f.ctl.ax = x; this.f.ctl.az = z; }
  unstick(dt) {
    const f = this.f, m = hyp(f.ctl.mx, f.ctl.mz); if (m > 0.3 && hyp(f.x - this.lx, f.z - this.lz) < f.hero.speed * dt * 0.22 && !f.act) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); this.lx = f.x; this.lz = f.z;
    if (this.stuck > 0.3) { const c = this.w.crates.find(q => !q.gone && dist(q, f) < q.r + f.r + 0.6 && q.kind !== 'boomshroom'); if (c) { this.face(c.x, c.z); f.ctl.fire = true; return; } }
    if (this.stuck > 0.55) { this.path = null; this.repath = 0; const a = rand(TAU); f.ctl.mx = Math.sin(a); f.ctl.mz = Math.cos(a); if (this.stuck > 1.1) { this.stuck = 0; if (this.goal.it || this.goal.crate) this.ignore.set((this.goal.it || this.goal.crate).id, this.w.time + 12); this.goal = { type: 'roam', since: 0 }; } }
  }

  // ---- behaviour ----------------------------------------------------------------------------------------
  act(dt) {
    const f = this.f, w = this.w, g = this.goal, T = this.visible ? this.target : null;
    if (g.type !== 'fight' && g.x !== undefined && !T) { const p = this.path && this.path[this.pi]; if (p) this.face(p.x + f.ctl.mx, p.z + f.ctl.mz); else this.face(g.x, g.z); }
    switch (g.type) {
      case 'zone': this.go(g.x, g.z, 1.2); if (T) this.shoot(T, dt); if (f.honey > 0 && !T && f.hp < f.maxHp * 0.5 && !f.stormed && f.heal <= 0) f.ctl.heal = true; this.mobility(g, w.zone.dps > 0.05 && f.stormed); break;
      case 'fight': if (T) this.fight(T, dt); else if (this.seen) this.go(this.seen.x, this.seen.z, 1.5); break;
      case 'flee': {
        const far = !T || dist(f, T) > 9; this.go(g.x, g.z, 1); if (T && dist(f, T) < 9 && f.slot.reload <= 0) this.shoot(T, dt);
        if (f.honey > 0 && f.heal <= 0 && far && f.hp < f.maxHp * 0.7 && f.sinceHurt > 0.8) f.ctl.heal = true; if (T && dist(f, T) < 7) this.escapeAbility(T); break;
      }
      case 'heal': { if (f.heal <= 0) f.ctl.heal = true; const b = this.nearBush(6, w.zone); if (b) this.go(b.x, b.z, 0.5); this.reloadIdle(); break; }
      case 'loot': {
        const o = g.it || g.crate; if (!o || o.gone) { this.goal = { type: 'roam', since: 0 }; this.thinkT = 0; break; }
        if (g.crate) { const d = dist(f, o), sl = f.slot, gun = WEAPONS[sl.id].kind === 'gun' && sl.id !== 'longfang'; if (d > (gun ? 5.5 : 1.55) || (gun && !w.map.los({ x: f.x, z: f.z }, { x: o.x + (f.x - o.x) / d * 0.8, z: o.z + (f.z - o.z) / d * 0.8 }))) this.go(o.x, o.z, gun ? 5 : 1.45); if (d < (gun ? 6.5 : 1.95)) { this.face(o.x, o.z); if (!gun && f.cur !== 2 && WEAPONS[sl.id].kind !== 'melee') f.ctl.slot = 2; f.ctl.fire = true; } }
        else { this.go(o.x, o.z, 0.2); if (dist(f, o) < 1.2) { if (!w.wants(f, o) && o.kind === 'weapon') { const i = this.slotScore(f.slots[0]) <= this.slotScore(f.slots[1]) ? 0 : 1; if (f.cur !== i) f.ctl.slot = i; else f.ctl.pickup = true; } else if (!w.wants(f, o)) this.ignore.set(o.id, w.time + 10); if (w.time - g.since > 6) this.ignore.set(o.id, w.time + 10); } }
        if (T && dist(f, T) < 11) this.shoot(T, dt); else this.reloadIdle(); break;
      }
      case 'ambush': if (this.go(g.x, g.z, 0.4)) { f.ctl.mx = f.ctl.mz = 0; this.wander += dt; this.face(f.x + Math.sin(this.wander * 0.7) * 5, f.z + Math.cos(this.wander * 0.7) * 5); } this.reloadIdle(); break;
      default: if (g.x !== undefined) { if (this.go(g.x, g.z, 1.5)) this.goal.since = -99; } this.reloadIdle(); this.bestSlot(8);
    }
  }
  reloadIdle() { const f = this.f, s = f.slot, w = WEAPONS[s.id]; if (w.mag && s.mag < w.mag * 0.75 && s.reload <= 0 && f.heal <= 0) f.ctl.reload = true; else if (!w.mag || s.mag >= w.mag) { const o = f.slots.findIndex(q => q && WEAPONS[q.id].mag && q.mag < WEAPONS[q.id].mag * 0.5); if (o >= 0 && o !== f.cur && Math.random() < 0.02) f.ctl.slot = o; } }
  bestSlot(d) { const f = this.f; let b = f.cur, bs = this.slotScore(f.slot, d) * 1.18; for (const i of [0, 1, 2]) { if (i === f.cur) continue; const s = i === 2 ? f.claws : f.slots[i]; if (!s) continue; const v = this.slotScore(s, d); if (v > bs) { bs = v; b = i; } } if (b !== f.cur && !f.swing && f.slot.reload <= 0.4) f.ctl.slot = b; }
  fight(T, dt) {
    const f = this.f, w = this.w, d = dist(f, T); this.bestSlot(d); const s = f.slot, W = WEAPONS[s.id];
    let want = { claws: 1.3, hammer: 1.9, scatter: 4.6, rattle: 9, longfang: 13, gourd: 8.5, hive: 9.5 }[s.id] * (W.kind === 'melee' ? 1 : this.p.range); if (s.reload > 0) want += 3.5; if (T.reflect > 0) want += 3;
    const los = w.map.los(f, T);
    if (!los && d > 2) { this.go(T.x, T.z, 1); this.face(T.x, T.z); }
    else {
      if (this.strafeT <= 0) { this.strafeT = rand(0.45, 1.5); if (Math.random() < 0.6) this.strafe *= -1; }
      const nx = (T.x - f.x) / (d || 1), nz = (T.z - f.z) / (d || 1), rad = clamp((d - want) * 0.55, -1, 1), tan = W.kind === 'melee' ? (d > 4 ? 0.45 : 0.1) : 0.85 * (1 - Math.abs(rad) * 0.55);
      let mx = nx * rad - nz * tan * this.strafe, mz = nz * rad + nx * tan * this.strafe; const L = hyp(mx, mz) || 1;
      if (!w.map.walkable(f.x + mx / L * 1.3, f.z + mz / L * 1.3, f.swim)) { this.strafe *= -1; mx = nx * rad - nz * tan * this.strafe; mz = nz * rad + nx * tan * this.strafe; if (!w.map.walkable(f.x + mx * 1.3, f.z + mz * 1.3, f.swim)) { this.go(T.x, T.z, 1); mx = f.ctl.mx; mz = f.ctl.mz; } }
      this.steer(mx, mz);
    }
    this.shoot(T, dt); this.fightAbility(T, d, los);
    if (f.hp < f.maxHp * 0.35 && f.honey > 0 && !los && f.heal <= 0) f.ctl.heal = true;
  }
  shoot(T, dt) {
    const f = this.f, w = this.w, s = f.slot, W = WEAPONS[s.id], d = dist(f, T); if (this.errT <= 0) { this.errT = rand(0.25, 0.5); this.err = (Math.random() + Math.random() - 1) * 2 * this.d.err * this.skill * (1 + Math.min(1, hyp(T.vx, T.vz) / 9)); }
    const lead = W.kind === 'lob' ? W.flight * lerp(0.62, 1.12, clamp(d / W.range, 0, 1)) : W.speed ? d / W.speed : 0, k = 0.55 + 0.4 * (1 - this.d.err * 4), tx = T.x + T.vx * lead * k, tz = T.z + T.vz * lead * k;
    const a = Math.atan2(tx - f.x, tz - f.z) + this.err, D = hyp(tx - f.x, tz - f.z) * (W.kind === 'lob' ? 1 + this.err * 0.6 : 1); this.aimYaw = dampAng(this.aimYaw, a, 13, dt); f.ctl.ax = f.x + Math.sin(this.aimYaw) * D; f.ctl.az = f.z + Math.cos(this.aimYaw) * D;
    if (w.time - this.seenT < this.d.react * rand(0.7, 1.2) || (f.act && f.act.type !== 'quills')) return;
    const reach = W.kind === 'melee' ? W.range + T.r * 0.6 : W.range * (s.id === 'scatter' ? 0.85 : 0.96); if (d > reach || Math.abs(angDiff(this.aimYaw, a)) > 0.25) return; if (W.kind !== 'lob' && W.kind !== 'melee' && !w.map.los(f, T)) return; if (W.kind === 'lob' && d < W.splash * 0.8 && f.hp < f.maxHp * 0.6) return;
    if (W.auto) { if (this.rest > 0) return; this.burst += dt; if (this.burst > 0.7 + this.p.aggro * 0.5) { this.burst = 0; this.rest = rand(0.2, 0.5); } }
    f.ctl.fire = true;
  }
  fightAbility(T, d, los) {
    const f = this.f, w = this.w; if (f.cd > 0 || f.act || w.time - this.seenT < 0.5 || Math.random() > 0.12) return; let go = false; const hpK = f.hp / f.maxHp;
    switch (f.heroId) {
      case 'ruko': go = (f.slot.mag === 0 && d < 12) || hpK < 0.4; break;
      case 'magnus': go = d < 4.3; break;
      case 'torva': go = d > 3 && d < 9.5 && los && hpK > 0.35 && this.threats < 3; break;
      case 'glib': go = d > 3 && d < 9 && T.hp < T.maxHp * 0.75; break;
      case 'isolde': go = d < 5 || hpK < 0.45; break;
      case 'thistle': go = d < 5.5; break;
      case 'moxie': go = hpK < 0.6 || (d > 5 && d < 11); break;
      case 'snagg': go = d < 5.6 && los; break;
    }
    if (go) { f.ctl.ax = T.x + T.vx * 0.3; f.ctl.az = T.z + T.vz * 0.3; f.ctl.ability = true; }
  }
  escapeAbility(T) { const f = this.f; if (f.cd > 0 || f.act || Math.random() > 0.1) return; if (f.heroId === 'glib' || f.heroId === 'snagg' && dist(f, T) > 5.5) { f.ctl.ax = this.goal.x; f.ctl.az = this.goal.z; } if (f.heroId === 'torva') { f.ctl.ax = T.x; f.ctl.az = T.z; } f.ctl.ability = f.heroId !== 'snagg' || dist(f, T) < 5; }
  mobility(g, need) { const f = this.f; if (need && f.cd <= 0 && !f.act && ['ruko', 'glib', 'isolde', 'torva'].includes(f.heroId) && Math.random() < 0.05) { f.ctl.ax = g.x; f.ctl.az = g.z; f.ctl.ability = true; } }
}
