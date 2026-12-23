// Match simulation: fighters, weapons, projectiles, abilities, loot, storm. No rendering here; it reports through emit().
const HIT_R = 0.62;
const newSlot = (id, rarity = 0) => ({ id, rarity, mag: WEAPONS[id].mag || 0, reload: 0, cd: 0, bloom: 0 });
const LOOT_R = 1.25;

class Fighter {
  constructor(world, id, heroId, o) {
    const h = HEROES[heroId];
    Object.assign(this, {
      world, id, heroId, hero: h, name: o.name, isPlayer: !!o.isPlayer, skin: o.skin || 'base', x: o.x, z: o.z, y: 0, vx: 0, vz: 0, kx: 0, kz: 0,
      yaw: o.yaw || 0, r: HIT_R * (heroId === 'magnus' || heroId === 'torva' ? 1.14 : 1), hp: h.hp, armor: 0, shards: 0, honey: 1, alive: true,
      slots: [null, null], cur: 2, claws: newSlot('claws'), swing: null, swingN: 0, heal: 0, cd: h.cd * 0.45, act: null, decoyOf: null,
      slowT: 0, slowK: 1, stun: 0, reveal: 0, invis: 0, reflect: 0, mark: 0, sinceHurt: 99, bush: null, wade: 0, rank: 0, killer: null, lastAttacker: null, lastAttackT: -99, stormed: false,
      stats: { kills: 0, damage: 0, shots: 0, hits: 0, healed: 0, crates: 0, taken: 0 },
      ctl: { mx: 0, mz: 0, ax: o.x, az: o.z + 5, fire: false, ability: false, reload: false, heal: false, pickup: false, slot: -1 },
      swim: heroId === 'glib' || heroId === 'snagg', born: world.time,
    });
  }
  get maxHp() { return this.hero.hp + this.shards * 150; }
  get power() { return this.hero.power * (1 + this.shards * 0.05); }
  get slot() { return this.cur < 2 && this.slots[this.cur] ? this.slots[this.cur] : this.claws; }
  get weapon() { return WEAPONS[this.slot.id]; }
  get airborne() { return this.act && (this.act.type === 'leap' || this.act.type === 'fly'); }
  get untouchable() { return this.airborne || (this.act && this.act.type === 'dash'); }
}

/** Drops finished entries without allocating a new array. */
function compact(list, gone) { let n = 0; for (let i = 0; i < list.length; i++) { const e = list[i]; if (!gone(e)) list[n++] = e; } list.length = n; return list; }
const isGone = e => e.gone, isDone = e => e.done, isSpent = p => p.t >= p.life;
/** Spatial hash over everything that can be hit; rebuilt once per tick, only touched cells are cleared. */
class BodyHash {
  constructor() { this.C = 4; this.W = 64; this.head = new Int16Array(this.W * this.W).fill(-1); this.next = new Int16Array(96); this.used = []; this.items = []; this.out = []; }
  cell(v) { return clamp((v + 128) >> 2, 0, 63); }
  build(a, b) { for (const c of this.used) this.head[c] = -1; this.used.length = 0; this.items.length = 0; for (const L of [a, b]) for (const t of L) if (t.alive && this.items.length < 96) { const i = this.items.push(t) - 1, c = this.cell(t.z) * this.W + this.cell(t.x); if (this.head[c] < 0) this.used.push(c); this.next[i] = this.head[c]; this.head[c] = i; } }
  /** Bodies whose cell touches the box, padded for body size and movement since the last rebuild. Reuses one result array. */
  query(x0, z0, x1, z1, pad = 1.8) { const o = this.out; o.length = 0; const i0 = this.cell(Math.min(x0, x1) - pad), i1 = this.cell(Math.max(x0, x1) + pad), j0 = this.cell(Math.min(z0, z1) - pad), j1 = this.cell(Math.max(z0, z1) + pad); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = this.head[j * this.W + i]; k >= 0; k = this.next[k]) o.push(this.items[k]); return o; }
}
class World {
  constructor(o) {
    this.map = o.map || new GameMap(o.seed); if (o.map) o.map.index(); this.time = 0; this.live = false; this.over = false; this.winner = null; this.o = o; this.diff = DIFFICULTY[o.difficulty || 'normal'];
    this.listeners = []; this.fighters = []; this.decoys = []; this.shots = []; this.pools = []; this.pickups = []; this.bolts = []; this.noises = []; this.timers = [];
    this.nid = 1; this.crates = [];
    for (const c of this.map.crates) this.addCrate(c.kind, c.x, c.z);
    for (const s of this.map.lootSpots) { const q = Math.random(); this.drop(q < 0.66 ? this.rollWeapon(0) : { kind: q < 0.84 ? 'honey' : 'armor' }, s.x, s.z, 0); }
    this.spawnAll(o);
    this.zone = { x: 0, z: 0, r: MAP_R + 14, phase: 0, mode: 'wait', t: ZONE_PHASES[0].wait, from: null, next: this.nextCircle({ x: 0, z: 0, r: MAP_R + 6 }, ZONE_PHASES[0].r), dps: ZONE_PHASES[0].dps };
    this.boltT = 5; this.supplied = 0; this.hash = new BodyHash(); this.shotPool = []; this.pathBudget = 1;
  }
  on(fn) { this.listeners.push(fn); }
  emit(type, d) { for (const f of this.listeners) f(type, d); }
  after(t, fn) { this.timers.push({ t: this.time + t, fn }); }

  spawnAll(o) {
    const n = o.size || MATCH_SIZE, pts = [], names = shuffle([...BOT_NAMES]), a0 = Math.random() * TAU;
    for (let i = 0; i < n; i++) {   // even ring positions with jitter, never in water or on top of each other
      let best = null;
      for (let k = 0; k < 40; k++) {
        const a = a0 + i / n * TAU + rand(-0.12, 0.12), d = MAP_R * rand(0.42, 0.88), p = { x: Math.cos(a) * d, z: Math.sin(a) * d };
        if (!this.map.walkable(p.x, p.z) || this.map.waterAt(p.x, p.z) > 0 || this.crates.some(c => dist(c, p) < 1.6)) continue;
        const near = Math.min(99, ...pts.map(q => dist(p, q))); if (!best || near > best.near) best = { ...p, near };
        if (near > 17) break;
      }
      pts.push(best || this.map.randomPoint(0, 0, 60));
    }
    const heroes = shuffle([...HERO_IDS, ...HERO_IDS, ...HERO_IDS]), pers = shuffle([...PERSONALITY_IDS, ...PERSONALITY_IDS, ...PERSONALITY_IDS, ...PERSONALITY_IDS]);
    for (let i = 0; i < n; i++) {
      const me = i === 0 && !o.allBots, heroId = me ? o.hero : heroes[i % heroes.length], p = pts[i];
      const f = new Fighter(this, i, heroId, { name: me ? o.name : names[i], isPlayer: me, skin: me ? o.skin : o.skinFor ? o.skinFor(heroId) : pick(HEROES[heroId].skins).id, x: p.x, z: p.z, yaw: Math.atan2(-p.x, -p.z) });
      if (!me) f.brain = new Brain(f, this, pers[i % pers.length]);
      this.fighters.push(f);
    }
    this.player = o.allBots ? null : this.fighters[0]; this.alive = n;
  }

  // ---- loot ---------------------------------------------------------------------------------------------
  rollRarity(luck) { const q = Math.random() - luck * 0.22; return q < 0.03 ? 3 : q < 0.15 ? 2 : q < 0.46 ? 1 : 0; }
  rollWeapon(luck) { let w = Math.random() * GUN_IDS.reduce((s, i) => s + WEAPONS[i].loot, 0), id = GUN_IDS[0]; for (const i of GUN_IDS) { w -= WEAPONS[i].loot; if (w <= 0) { id = i; break; } } return { kind: 'weapon', slot: newSlot(id, this.rollRarity(luck)) }; }
  addCrate(kind, x, z, o = {}) {
    const hp = { crate: 480, chest: 900, golden: 1900, boomshroom: 60 }[kind];
    const c = { id: this.nid++, kind, x, z, hp, max: hp, r: kind === 'golden' ? 0.85 : 0.58, t: 'c', shot: true, solid: true, gone: false, fall: 0, shake: 0, isCrate: true, ...o };
    this.crates.push(c); this.map._put(this.map.grid, c, c.r); return c;
  }
  drop(item, x, z, spread = 1.3) {
    let p = { x, z };
    if (spread) for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, d = spread * rand(0.6, 1.25), q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }; if (this.map.walkable(q.x, q.z) && this.map.waterAt(q.x, q.z) < 0.3 && !this.pickups.some(k => dist(k, q) < 0.8)) { p = q; break; } }
    const it = { id: this.nid++, ...item, x: p.x, z: p.z, fx: x, fz: z, t: 0, born: this.time };
    this.pickups.push(it); this.emit('drop', it); return it;
  }
  breakCrate(c, by) {
    if (c.gone) return; c.gone = true; c.solid = false; c.shot = false; this.emit('crate', { c, by });
    if (c.kind === 'boomshroom') { this.explode(c.x, c.z, 3.4, 880, by, { kb: 13, kind: 'boom', weapon: 'boomshroom' }); return; }
    if (by) by.stats.crates++;
    const L = [], golden = c.kind === 'golden', chest = c.kind === 'chest';
    if (golden) { const w = this.rollWeapon(0); w.slot.rarity = 3; L.push(w, { kind: 'armor' }, { kind: 'honey' }, { kind: 'shard' }, { kind: 'shard' }, { kind: 'shard' }); }
    else if (chest) { const w = this.rollWeapon(0.6); w.slot.rarity = Math.max(1, w.slot.rarity); L.push(w, { kind: 'shard' }, { kind: Math.random() < 0.5 ? 'armor' : 'honey' }); }
    else { const q = Math.random(); L.push(q < 0.45 ? this.rollWeapon(0) : q < 0.75 ? { kind: 'honey' } : { kind: 'armor' }); if (Math.random() < 0.65) L.push({ kind: 'shard' }); }
    if (by && by.heroId === 'moxie') L.push({ kind: pick(['shard', 'honey', 'armor']) });
    for (const i of L) this.drop(i, c.x, c.z);
  }
  /** Can this fighter use a pickup right now without asking? */
  wants(f, it) {
    if (it.kind === 'honey') return f.honey < 3 || f.hp < f.maxHp * 0.6; if (it.kind === 'armor') return f.armor < MAX_ARMOR; if (it.kind === 'shard') return true;
    const same = f.slots.find(s => s && s.id === it.slot.id); if (same) return it.slot.rarity > same.rarity;
    return !f.slots[0] || !f.slots[1];
  }
  take(f, it, force) {
    if (it.gone) return false;
    if (it.kind === 'honey') { if (f.honey < 3) f.honey++; else this.healBy(f, f.maxHp * 0.2); }
    else if (it.kind === 'armor') f.armor = Math.min(MAX_ARMOR, f.armor + 800);
    else if (it.kind === 'shard') { f.shards++; f.hp = Math.min(f.maxHp, f.hp + 150); }
    else {
      const i = f.slots.findIndex(s => s && s.id === it.slot.id);
      if (i >= 0) { if (it.slot.rarity <= f.slots[i].rarity && !force) return false; if (it.slot.rarity > f.slots[i].rarity) f.slots[i] = it.slot; else return false; if (f.cur === 2) f.cur = i; }
      else { let k = f.slots.findIndex(s => !s); if (k < 0) { if (!force) return false; k = f.cur < 2 ? f.cur : 0; this.drop({ kind: 'weapon', slot: f.slots[k] }, f.x, f.z, 1.2); } f.slots[k] = it.slot; if (force || f.cur === 2 || !f.slots[f.cur]) f.cur = k; }
      f.swing = null;
    }
    it.gone = true; this.emit('pickup', { f, it }); return true;
  }

  // ---- damage -------------------------------------------------------------------------------------------
  healBy(f, n) { const b = f.hp; f.hp = Math.min(f.maxHp, f.hp + n); f.stats.healed += f.hp - b; return f.hp - b; }
  hurt(t, dmg, src, o = {}) {
    if (!t.alive || this.over || (t.untouchable && !o.storm) || (src && !this.live)) return 0;
    const S = src && src.decoyOf ? src.decoyOf : src;
    if (src && src !== t) {
      dmg *= src.power;
      if (S && !S.isPlayer) dmg *= t.isPlayer ? this.diff.dmg : 0.58;      // bots trade blows for longer, so matches build
      if (o.ambush) dmg *= 1.25; if (o.marked) dmg *= 1.4;
    }
    if (t.decoyOf) { t.hp -= dmg; this.emit('hit', { t, dmg, src, x: t.x, z: t.z, o }); if (t.hp <= 0) this.popDecoy(t); return dmg; }
    if (t.heroId === 'magnus' && t.hp < t.maxHp * 0.5) dmg *= 0.85;
    if (t.act && t.act.type === 'charge') dmg *= 0.7;
    dmg = Math.max(1, Math.round(dmg));
    let rest = dmg, soaked = 0; if (t.armor > 0 && !o.storm) { soaked = Math.min(t.armor, rest); t.armor -= soaked; rest -= soaked; if (t.armor <= 0) this.emit('armorbreak', { f: t }); }
    t.hp -= rest; t.sinceHurt = 0; t.stats.taken += dmg; if (!o.dot && t.heal > 0) { t.heal = 0; this.emit('healstop', { f: t }); }
    if (S && S !== t) { S.stats.damage += Math.min(dmg, soaked + Math.max(0, rest + Math.min(0, t.hp))); t.lastAttacker = S; t.lastAttackT = this.time; }
    if (o.kx !== undefined && t.heroId !== 'torva' && !(t.act && t.act.type === 'grab')) { t.kx += o.kx; t.kz += o.kz; }
    this.emit('hit', { t, dmg, src, x: t.x, z: t.z, o, soaked: soaked > 0 });
    if (src && src !== t && !o.reflected && src.alive) {
      if (t.reflect > 0) this.hurt(src, dmg * 0.35 / src.power, t, { reflected: true, kind: 'thorn' });
      else if (t.heroId === 'thistle' && o.kind === 'melee') this.hurt(src, 130, t, { reflected: true, kind: 'thorn' });
    }
    if (t.hp <= 0) this.kill(t, S || (this.time - t.lastAttackT < 6 ? t.lastAttacker : null), o);
    return dmg;
  }
  kill(t, by, o = {}) {
    if (!t.alive) return; t.alive = false; t.hp = 0; t.rank = this.alive; this.alive--; t.killer = by; t.act = null; t.invis = 0; t.y = 0;
    t.diedAt = this.time; t.deathCause = o.storm ? 'storm' : o.weapon || o.kind || 'melee';
    if (by && by !== t) { by.stats.kills++; by.cd = Math.max(0, by.cd - 3); this.healBy(by, by.maxHp * 0.08); }
    for (const s of t.slots) if (s) { s.reload = 0; s.mag = WEAPONS[s.id].mag || 0; this.drop({ kind: 'weapon', slot: s }, t.x, t.z, 1.6); }
    for (let i = 0; i < Math.min(5, 1 + Math.ceil(t.shards / 2)); i++) this.drop({ kind: 'shard' }, t.x, t.z, 1.5);
    if (t.honey > 0) this.drop({ kind: 'honey' }, t.x, t.z, 1.5);
    this.emit('kill', { t, by, o });
    if (this.alive <= 1 && !this.over) { this.over = true; this.winner = this.fighters.find(f => f.alive) || t; this.winner.rank = 1; if (!this.winner.alive) { this.winner.alive = true; this.winner.hp = 1; } this.emit('over', { winner: this.winner }); }
  }
  explode(x, z, r, dmg, src, o = {}) {
    this.emit('boom', { x, z, r, o, src });
    for (const t of this.targets()) {
      const d = hyp(t.x - x, t.z - z) - t.r; if (d > r || !t.alive || (o.safe && t === src)) continue;
      const k = lerp(1, 0.45, clamp(d / r, 0, 1)), L = hyp(t.x - x, t.z - z) || 1, self = t === src || (src && t.decoyOf === src);
      if (self && o.noSelf) continue;
      if (this.map.raycast(x, z, t.x, t.z) && d > 1.2) continue;
      this.hurt(t, dmg * k * (self ? 0.35 : 1), src, { kind: 'boom', ...o, kx: (t.x - x) / L * (o.kb || 0) * k, kz: (t.z - z) / L * (o.kb || 0) * k });
      if (o.slow && t.alive) this.slow(t, o.slow[0], o.slow[1]); if (o.stun && t.alive && !self) t.stun = Math.max(t.stun, o.stun);
    }
    for (const c of this.crates) if (!c.gone && c.fall <= 0 && hyp(c.x - x, c.z - z) < r + c.r) this.hitCrate(c, dmg, src);
  }
  hitCrate(c, dmg, by) { if (c.gone || c.fall > 0) return; c.hp -= dmg; c.shake = 1; this.emit('cratehit', { c }); if (c.hp <= 0) { if (c.kind === 'boomshroom') { c.gone = true; c.gone = false; this.after(0.05, () => this.breakCrate(c, by)); c.hp = 1e9; } else this.breakCrate(c, by); } }
  slow(t, k, time) { if (t.heroId === 'torva') return; t.slowK = Math.min(t.slowT > 0 ? t.slowK : 1, k); t.slowT = Math.max(t.slowT, time); }
  targets() { return this.decoys.length ? this.fighters.concat(this.decoys) : this.fighters; }
  noise(x, z, src, loud = 1) { this.noises.push({ x, z, src, t: this.time, loud }); if (this.noises.length > 40) this.noises.shift(); }

  /** Can viewer v make out t? Grass and smoke hide; firing gives you away. */
  sees(v, t) {
    if (!t.alive) return false; const d = dist(v, t);
    if (t.invis > 0) return d < 2.1;
    if (t.bush && t.reveal <= 0) return d < (v.heroId === 'isolde' ? 8 : 3.3) || t.bush === v.bush;
    return true;
  }

  // ---- pooled projectiles and render blending -------------------------------------------------------------
  takeShot() { return this.shotPool.pop() || {}; }
  /** Fields shared by every projectile; written in full so a recycled object never carries old state. */
  resetShot(s, f, id, w, rarity, dmg, x, z, y) { s.f = f; s.id = id; s.w = w; s.rarity = rarity; s.dmg = dmg; s.x = s.px = s.ox = s.rx = x; s.z = s.pz = s.oz = s.rz = z; s.y = s.oy = s.ry = y; s.t = 0; s.dist = 0; s.gone = false; s.ambush = false; s.marked = false; s.quill = false; s.pierce = 0; s.target = null; s.wob = 0; s.x0 = s.z0 = s.x1 = s.z1 = 0; s.flight = 1; s.vx = s.vz = 0; s.range = 0; s.kind = 'gun'; if (s.hit) s.hit.length = 0; else s.hit = []; s.id2 = this.nid++; return s; }
  sweepShots() { const L = this.shots; let n = 0; for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.gone) { if (this.shotPool.length < 160) { s.f = s.target = null; this.shotPool.push(s); } } else L[n++] = s; } L.length = n; }
  /** Notes where everything stood before a tick, so drawing can blend between ticks at any frame rate. */
  remember() { this.unblend(); for (const L of [this.fighters, this.decoys]) for (const f of L) { f.ox = f.x; f.oz = f.z; f.oy = f.y; f.oyaw = f.yaw; } for (const s of this.shots) { s.ox = s.x; s.oz = s.z; s.oy = s.y; } }
  blend(k) {
    this.unblend(); this.blended = true; for (const L of [this.fighters, this.decoys]) for (const f of L) { f.rx = f.x; f.rz = f.z; f.ry = f.y; f.ryaw = f.yaw; if (f.ox === undefined || Math.abs(f.x - f.ox) + Math.abs(f.z - f.oz) > 2) continue; f.x = lerp(f.ox, f.x, k); f.z = lerp(f.oz, f.z, k); f.y = lerp(f.oy, f.y, k); f.yaw = f.oyaw + angDiff(f.oyaw, f.yaw) * k; }
    for (const s of this.shots) { s.rx = s.x; s.rz = s.z; s.ry = s.y; s.x = lerp(s.ox, s.x, k); s.z = lerp(s.oz, s.z, k); s.y = lerp(s.oy, s.y, k); }
  }
  unblend() { if (!this.blended) return; this.blended = false; for (const L of [this.fighters, this.decoys]) for (const f of L) if (f.rx !== undefined) { f.x = f.rx; f.z = f.rz; f.y = f.ry; f.yaw = f.ryaw; } for (const s of this.shots) { s.x = s.rx; s.z = s.rz; s.y = s.ry; } }

  // ---- weapons ------------------------------------------------------------------------------------------
  tryFire(f) {
    const s = f.slot, w = WEAPONS[s.id];
    if (s.cd > 0 || f.stun > 0 || f.swing || (f.act && f.act.type !== 'quills')) return;
    if (f.heal > 0) { f.heal = 0; this.emit('healstop', { f }); }
    const ambush = (f.bush && f.reveal <= 0) || f.invis > 0;
    if (w.kind === 'melee') { s.cd = w.cd; f.swing = { t: 0, dur: w.swing, hitAt: w.windup || w.swing * 0.3, done: false, w, ambush }; f.swingN++; f.reveal = 0.8; f.invis = 0; f.kx += Math.sin(f.yaw) * w.lunge; f.kz += Math.cos(f.yaw) * w.lunge; this.emit('melee', { f, w }); return; }
    if (s.reload > 0) return;
    if (s.mag <= 0) { this.startReload(f, s); if (f.isPlayer) this.emit('empty', { f }); return; }
    s.mag--; s.cd = w.cd; f.reveal = 1.1; f.invis = 0; f.stats.shots++;
    const mul = RARITY[s.rarity].mul, a = Math.atan2(f.ctl.ax - f.x, f.ctl.az - f.z), marked = f.mark > 0; if (marked) f.mark = 0;
    let mz = 0.95; const wall = this.map.raycast(f.x, f.z, f.x + Math.sin(a) * mz, f.z + Math.cos(a) * mz); if (wall) mz *= Math.max(0, wall.t - 0.15);
    const x = f.x + Math.sin(a) * mz, z = f.z + Math.cos(a) * mz, dmg = w.dmg * mul;
    for (let i = 0; i < (w.pellets || 1); i++) {
      const fan = w.pellets > 1 && w.kind !== 'homing' ? (i / (w.pellets - 1) - 0.5) * 2 * w.spread * 0.75 + rand(-1, 1) * w.spread * 0.3 : w.kind === 'homing' ? (i - (w.pellets - 1) / 2) * w.spread : rand(-1, 1) * (w.spread + s.bloom);
      const b = a + fan, sp = (w.speed || 0) * (w.pellets > 4 ? rand(0.92, 1.08) : 1), sh = this.resetShot(this.takeShot(), f, s.id, w, s.rarity, dmg, x, z, 0.95); sh.ambush = ambush; sh.marked = marked; sh.vx = Math.sin(b) * sp; sh.vz = Math.cos(b) * sp; sh.range = w.range * (w.pellets > 4 ? rand(0.86, 1.05) : 1); sh.pierce = w.pierce || 0; sh.kind = w.kind;
      if (w.kind === 'lob') { const d = clamp(hyp(f.ctl.ax - x, f.ctl.az - z), 2.2, w.range), e = rand(-1, 1) * w.spread * d; sh.x0 = x; sh.z0 = z; sh.x1 = x + Math.sin(b) * d + e; sh.z1 = z + Math.cos(b) * d + e; sh.flight = w.flight * lerp(0.62, 1.12, d / w.range); }
      if (w.kind === 'homing') { sh.range = w.range * 1.5; sh.target = this.pickHoming(f, a, w.range); sh.wob = Math.random() * TAU; }
      this.shots.push(sh); this.emit('spawnshot', sh);
    }
    if (w.bloom) s.bloom = Math.min(w.bloom, s.bloom + 0.014);
    f.kx -= Math.sin(a) * w.recoil * 1.5; f.kz -= Math.cos(a) * w.recoil * 1.5;
    this.noise(f.x, f.z, f, w.kind === 'homing' ? 0.6 : 1); this.emit('shot', { f, w, id: s.id, a, x, z, rarity: s.rarity, marked });
    if (s.mag <= 0) this.after(0.18, () => { if (f.alive && s.mag <= 0) this.startReload(f, s); });
  }
  pickHoming(f, a, range) { let best = null, bs = 1e9; for (const t of this.targets()) { if (t === f || t.decoyOf === f || !this.sees(f, t) || t.untouchable) continue; const d = dist(f, t); if (d > range) continue; const off = Math.abs(angDiff(a, Math.atan2(t.x - f.x, t.z - f.z))); if (off > 0.75) continue; const sc = d * 0.35 + off * 12; if (sc < bs) { bs = sc; best = t; } } return best; }
  startReload(f, s) { const w = WEAPONS[s.id]; if (!w.mag || s.reload > 0 || s.mag >= w.mag) return; s.reloadMax = s.reload = w.reload * (f.heroId === 'ruko' ? 0.82 : 1); this.emit('reload', { f, w }); }
  meleeHit(f, w, ambush) {
    const mul = RARITY[f.slot.rarity].mul; let any = false;
    for (const t of this.targets()) {
      if (t === f || !t.alive || t.decoyOf === f || t.untouchable) continue; const d = dist(f, t); if (d > w.range + t.r * 0.8) continue;
      const a = Math.atan2(t.x - f.x, t.z - f.z); if (Math.abs(angDiff(f.yaw, a)) > w.arc / 2 && d > 0.9) continue; if (d > 1.3 && this.map.raycast(f.x, f.z, t.x, t.z)) continue;
      this.hurt(t, w.dmg * mul, f, { kind: 'melee', weapon: f.slot.id, ambush, kx: Math.sin(a) * w.kb, kz: Math.cos(a) * w.kb }); any = true; f.stats.hits++;
    }
    for (const c of this.crates) { if (c.gone || dist(f, c) > w.range + c.r) continue; const a = Math.atan2(c.x - f.x, c.z - f.z); if (Math.abs(angDiff(f.yaw, a)) < w.arc / 2 + 0.2) { this.hitCrate(c, w.dmg * mul, f); any = true; } }
    this.emit('meleehit', { f, w, any });
  }
  stepShots(dt) {
    for (const s of this.shots) {
      s.t += dt;
      if (s.kind === 'lob') {
        const k = s.t / s.flight; s.px = s.x; s.pz = s.z; s.x = lerp(s.x0, s.x1, k); s.z = lerp(s.z0, s.z1, k); s.y = 0.95 * (1 - k) + Math.sin(Math.min(1, k) * Math.PI) * (1.6 + hyp(s.x1 - s.x0, s.z1 - s.z0) * 0.17);
        if (k >= 1) { s.gone = true; this.explode(s.x1, s.z1, s.w.splash, s.dmg, s.f, { kb: s.w.kb, kind: 'boom', weapon: s.id, ambush: s.ambush, marked: s.marked }); this.noise(s.x1, s.z1, s.f, 1.2); } continue;
      }
      if (s.kind === 'homing') {
        const sp = s.w.speed * smooth(-0.1, 0.35, s.t); let a = Math.atan2(s.vx, s.vz);
        if (s.target && (!s.target.alive || s.target.untouchable || s.target.invis > 0)) s.target = null;
        if (s.target) { const d = angDiff(a, Math.atan2(s.target.x - s.x, s.target.z - s.z)); a += clamp(d, -s.w.turn * dt, s.w.turn * dt); } a += Math.sin(s.t * 11 + s.wob) * 1.3 * dt;
        s.vx = Math.sin(a) * sp; s.vz = Math.cos(a) * sp;
      }
      let L = hyp(s.vx, s.vz) * dt; if (s.dist + L > s.range) L = s.range - s.dist; const v = hyp(s.vx, s.vz) || 1, nx = s.x + s.vx / v * L, nz = s.z + s.vz / v * L;
      s.px = s.x; s.pz = s.z; const wall = this.map.raycast(s.x, s.z, nx, nz, 0.05); let tEnd = wall ? wall.t : 1, victim = null;
      const dx = nx - s.x, dz = nz - s.z, A = dx * dx + dz * dz || 1e-9;
      for (const t of this.hash.query(s.x, s.z, nx, nz)) {
        if (t === s.f || !t.alive || t.decoyOf === s.f || t.untouchable || (s.hit.length && s.hit.includes(t))) continue;
        const k = clamp(((t.x - s.x) * dx + (t.z - s.z) * dz) / A, 0, 1); if (k < tEnd && hyp(s.x + dx * k - t.x, s.z + dz * k - t.z) < t.r + 0.1) { tEnd = k; victim = t; }
      }
      s.x += dx * tEnd; s.z += dz * tEnd; s.dist += L * tEnd;
      if (victim) {
        const far = clamp(s.dist / s.range, 0, 1), f = s.w.falloff ? lerp(1, s.w.falloff, smooth(0.35, 1, far)) : 1;
        this.hurt(victim, s.dmg * f, s.f, { kind: 'shot', weapon: s.id, ambush: s.ambush, marked: s.marked, kx: s.vx / v * s.w.kb, kz: s.vz / v * s.w.kb }); if (!s.quill) s.f.stats.hits++;
        if (s.pierce > 0) { s.pierce--; s.hit.push(victim); s.dmg *= 0.7; } else { s.gone = true; this.emit('impact', { x: s.x, z: s.z, s, flesh: true }); }
      } else if (wall) { s.gone = true; if (wall.o.isCrate) this.hitCrate(wall.o, s.dmg, s.f); this.emit('impact', { x: s.x, z: s.z, s, o: wall.o }); }
      else if (s.dist >= s.range - 0.01) { s.gone = true; this.emit('fizzle', { x: s.x, z: s.z, s }); }
    }
    this.sweepShots();
  }

  // ---- abilities ----------------------------------------------------------------------------------------
  useAbility(f) {
    if (f.cd > 0 || f.act || f.stun > 0 || !f.alive) return false;
    f.cd = f.hero.cd; f.heal = 0; f.swing = null; const c = f.ctl, m = hyp(c.mx, c.mz), aim = Math.atan2(c.ax - f.x, c.az - f.z), dir = m > 0.2 ? Math.atan2(c.mx, c.mz) : aim;
    switch (f.heroId) {
      case 'ruko': f.act = { type: 'dash', t: 0, dur: 0.34, a: dir, trail: 0, hit: [] }; for (const s of f.slots) if (s) { s.mag = WEAPONS[s.id].mag || 0; s.reload = 0; } break;
      case 'magnus': f.act = { type: 'slam', t: 0, dur: 0.8, hitAt: 0.42 }; break;
      case 'torva': f.act = { type: 'charge', t: 0, dur: 1.15, a: aim, hit: [] }; break;
      case 'glib': { const d = clamp(hyp(c.ax - f.x, c.az - f.z), 2.5, 9.5); let p = null; for (let k = d; k > 1; k -= 0.5) { const q = { x: f.x + Math.sin(aim) * k, z: f.z + Math.cos(aim) * k }; if (this.map.walkable(q.x, q.z, true)) { p = q; break; } } p = p || { x: f.x, z: f.z }; f.act = { type: 'leap', t: 0, dur: 0.62, x0: f.x, z0: f.z, x1: p.x, z1: p.z }; break; }
      case 'isolde': f.act = { type: 'fly', t: 0, dur: 2.6 }; break;
      case 'thistle': f.act = { type: 'quills', t: 0, dur: 0.55, hitAt: 0.16 }; break;
      case 'moxie': {
        f.act = { type: 'vanish', t: 0, dur: 0.22 }; f.invis = 3.6; f.reveal = 0; const a = m > 0.2 ? dir : f.yaw;
        const d = new Fighter(this, 1000 + this.nid++, 'moxie', { name: f.name, x: f.x, z: f.z, yaw: a, skin: f.skin }); Object.assign(d, { decoyOf: f, hp: 900, decoyT: 4, da: a, slots: f.slots.map(s => s && { ...s }), cur: f.cur, shards: 0 }); d.ctl.mx = Math.sin(a); d.ctl.mz = Math.cos(a); this.decoys.push(d); this.emit('decoy', d); break;
      }
      case 'snagg': f.act = { type: 'lunge', t: 0, dur: 0.3, a: aim }; break;
    }
    this.emit('ability', { f, act: f.act }); this.noise(f.x, f.z, f, 0.7); return true;
  }
  popDecoy(d) { if (!d.alive) return; d.alive = false; this.emit('decoypop', d); this.explode(d.x, d.z, 2.7, 340, d.decoyOf, { kb: 6, kind: 'boom', weapon: 'decoy', noSelf: true, quiet: true }); this.decoys = this.decoys.filter(x => x !== d); }
  stepAct(f, dt) {
    const a = f.act, prev = a.t; a.t += dt; const end = a.t >= a.dur, m = this.map;
    const sweep = (r, fn) => { for (const t of this.targets()) if (t !== f && t.alive && t.decoyOf !== f && !t.untouchable && !(a.hit && a.hit.includes(t)) && dist(f, t) < r + t.r) { if (a.hit) a.hit.push(t); fn(t); } };
    switch (a.type) {
      case 'dash': {
        f.yaw = a.a; const sp = 8 / a.dur; f.x += Math.sin(a.a) * sp * dt; f.z += Math.cos(a.a) * sp * dt; a.trail -= sp * dt;
        if (a.trail <= 0) { a.trail = 1.15; if (m.waterAt(f.x, f.z) < 0.3) this.pool('fire', f, f.x, f.z, 0.95, 3, 270); }
        sweep(0.7, t => this.hurt(t, 220, f, { kind: 'ability', weapon: 'dash', kx: Math.sin(a.a) * 6, kz: Math.cos(a.a) * 6 })); break;
      }
      case 'slam': if (prev < a.hitAt && a.t >= a.hitAt) { f.armor = Math.min(MAX_ARMOR, f.armor + 700); this.emit('slam', { f }); this.explode(f.x, f.z, 5.2, 640, f, { kb: 15, kind: 'ability', weapon: 'slam', slow: [0.5, 2.4], safe: true }); } break;
      case 'charge': {
        a.a += clamp(angDiff(a.a, Math.atan2(f.ctl.ax - f.x, f.ctl.az - f.z)), -1.7 * dt, 1.7 * dt); f.yaw = a.a; const sp = lerp(8, 15.5, smooth(0, 0.25, a.t)), ox = f.x, oz = f.z; f.x += Math.sin(a.a) * sp * dt; f.z += Math.cos(a.a) * sp * dt;
        for (const c of this.crates) if (!c.gone && c.fall <= 0 && dist(c, f) < c.r + f.r + 0.35) this.hitCrate(c, 5000, f);
        m.collide(f, f.r); sweep(0.85, t => { this.hurt(t, 660, f, { kind: 'ability', weapon: 'charge', kx: Math.sin(a.a) * 19, kz: Math.cos(a.a) * 19 }); if (t.alive) t.stun = Math.max(t.stun, 0.55); });
        if (a.t > 0.15 && hyp(f.x - ox, f.z - oz) < sp * dt * 0.4) { this.emit('crash', { f }); f.act = null; f.stun = 0.35; return; } break;
      }
      case 'leap': { const k = Math.min(1, a.t / a.dur); f.x = lerp(a.x0, a.x1, k); f.z = lerp(a.z0, a.z1, k); f.y = Math.sin(k * Math.PI) * 3.3; if (end) { f.y = 0; f.act = null; this.emit('land', { f, big: true }); this.explode(f.x, f.z, 2.7, 440, f, { kb: 8, kind: 'ability', weapon: 'leap', safe: true, quiet: true }); if (m.waterAt(f.x, f.z) < 0.3) this.pool('slime', f, f.x, f.z, 2.6, 4, 240); return; } break; }
      case 'fly': f.y = damp(f.y, 2.3, 6, dt); if (end) { if (!m.walkable(f.x, f.z, f.swim) && a.t < a.dur + 1.6) { const p = m.snap(f.x, f.z, f.swim), d = dist(p, f) || 1; f.x += (p.x - f.x) / d * 9 * dt; f.z += (p.z - f.z) / d * 9 * dt; return; } if (!m.walkable(f.x, f.z, f.swim)) Object.assign(f, m.snap(f.x, f.z)); f.y = 0; f.act = null; f.mark = 6; this.emit('land', { f }); return; } break;
      case 'quills': if (prev < a.hitAt && a.t >= a.hitAt) {
        f.reflect = 3; const N = 20, w = QUILL; for (let i = 0; i < N; i++) { const b = f.yaw + i / N * TAU, sh = this.resetShot(this.takeShot(), f, 'quill', w, 0, w.dmg, f.x + Math.sin(b) * 0.7, f.z + Math.cos(b) * 0.7, 0.9); sh.vx = Math.sin(b) * w.speed; sh.vz = Math.cos(b) * w.speed; sh.range = w.range; sh.quill = true; this.shots.push(sh); this.emit('spawnshot', sh); } this.emit('quills', { f }); } break;
      case 'lunge': {
        f.yaw = a.a; const sp = 6.6 / a.dur; f.x += Math.sin(a.a) * sp * dt; f.z += Math.cos(a.a) * sp * dt; m.collide(f, f.r, true); let g = null; sweep(0.75, t => { g = g || t; });
        if (g) { f.act = { type: 'roll', t: 0, dur: 0.78, g, tick: 0 }; this.emit('grab', { f, t: g }); return; } break;
      }
      case 'roll': { const g = a.g; if (g.alive && !g.untouchable) { g.stun = Math.max(g.stun, 0.12); g.x = damp(g.x, f.x + Math.sin(f.yaw) * 1.15, 18, dt); g.z = damp(g.z, f.z + Math.cos(f.yaw) * 1.15, 18, dt); g.vx = g.vz = 0; a.tick -= dt; if (a.tick <= 0) { a.tick = 0.15; const d = this.hurt(g, 165, f, { kind: 'ability', weapon: 'roll', dot: false }); if (f.alive) { this.healBy(f, d * 0.5); this.emit('leech', { f }); } } } break; }
    }
    if (end && f.act === a) f.act = null;
  }
  pool(kind, f, x, z, r, life, dps) { const p = { id: this.nid++, kind, f, x, z, r, t: 0, life, dps, tick: 0 }; this.pools.push(p); this.emit('pool', p); }

  // ---- main step ----------------------------------------------------------------------------------------
  stepFighter(f, dt) {
    const c = f.ctl, h = f.hero, m = this.map, s = f.slot;
    f.cd = Math.max(0, f.cd - dt); f.slowT = Math.max(0, f.slowT - dt); f.stun = Math.max(0, f.stun - dt); f.reveal = Math.max(0, f.reveal - dt); f.invis = Math.max(0, f.invis - dt); f.reflect = Math.max(0, f.reflect - dt); f.mark = Math.max(0, f.mark - dt); f.sinceHurt += dt;
    for (const q of f.slots) if (q) { q.cd = Math.max(0, q.cd - dt); q.bloom = Math.max(0, q.bloom - dt * 0.22); if (q.reload > 0 && q === s) { q.reload -= dt; if (q.reload <= 0) { q.reload = 0; q.mag = WEAPONS[q.id].mag; this.emit('reloaded', { f }); } } }
    f.claws.cd = Math.max(0, f.claws.cd - dt);
    if (c.slot >= 0 && !f.swing) { const k = c.slot; if (k !== f.cur && (k === 2 || f.slots[k])) { if (f.slots[f.cur]) f.slots[f.cur].reload = 0; f.cur = k; f.heal = 0; const n = f.slot; n.cd = Math.max(n.cd, 0.22); this.emit('swap', { f }); if (n.mag === 0 && WEAPONS[n.id].mag) this.startReload(f, n); } } c.slot = -1;
    if (c.reload) { c.reload = false; if (WEAPONS[s.id].mag && s.mag < WEAPONS[s.id].mag) { f.heal = 0; this.startReload(f, s); } }
    if (c.ability) { c.ability = false; if (!this.useAbility(f) && f.isPlayer && f.cd > 0) this.emit('denied', { f }); }
    if (c.heal && !f.act) { c.heal = false; /* pressed mid-ability: the press waits for it to finish */ if (f.honey > 0 && f.heal <= 0 && f.hp < f.maxHp - 1) { f.heal = 1.5; this.emit('heal', { f }); } }
    if (f.heal > 0 && (f.heal -= dt) <= 0) { f.heal = 0; f.honey--; const n = this.healBy(f, f.maxHp * 0.4); this.emit('healed', { f, n }); }

    let sp = h.speed; const w = WEAPONS[s.id], wet = m.waterAt(f.x, f.z);
    if (w.slow) sp *= w.slow; if (f.slowT > 0) sp *= f.slowK; if (f.heal > 0) sp *= 0.5; if (f.invis > 0) sp *= 1.22; if (f.swing) sp *= 0.8;
    if (wet > 0.05 && !f.airborne) { sp *= f.swim ? 1.05 : 0.66; if (f.heroId === 'snagg' && f.hp < f.maxHp) this.healBy(f, f.maxHp * 0.03 * dt); }
    if (f.act) { if (f.act.type === 'fly') sp *= 1.5; else if (f.act.type === 'quills' || f.act.type === 'vanish') sp *= 0.9; else sp = 0; } if (f.stun > 0) sp = 0;
    const ml = hyp(c.mx, c.mz), mx = ml > 1 ? c.mx / ml : c.mx, mz = ml > 1 ? c.mz / ml : c.mz;
    f.vx = damp(f.vx, mx * sp, 15, dt); f.vz = damp(f.vz, mz * sp, 15, dt);
    const kd = Math.exp(-7.5 * dt); f.x += (f.vx + f.kx) * dt; f.z += (f.vz + f.kz) * dt; f.kx *= kd; f.kz *= kd;
    if (f.act) this.stepAct(f, dt);
    if (!f.act || (f.act.type !== 'charge' && f.act.type !== 'dash' && f.act.type !== 'lunge' && f.act.type !== 'roll')) { const want = f.decoyOf ? f.da : Math.atan2(c.ax - f.x, c.az - f.z); f.yaw = dampAng(f.yaw, want, 26, dt); }
    if (!f.airborne) m.collide(f, f.r * 0.86, f.swim || (f.act && f.act.type === 'dash'));
    else { const d = hyp(f.x, f.z); if (d > MAP_R + 4) { f.x *= (MAP_R + 4) / d; f.z *= (MAP_R + 4) / d; } }
    f.wade = damp(f.wade, f.airborne ? 0 : Math.min(wet, 1.0), 10, dt); f.bush = f.airborne ? null : m.bushAt(f.x, f.z);
    if (f.swing) { const q = f.swing; q.t += dt; if (!q.done && q.t >= q.hitAt) { q.done = true; this.meleeHit(f, q.w, q.ambush); } if (q.t >= q.dur) f.swing = null; }
    if (f.decoyOf) return;
    if (c.fire && this.live) this.tryFire(f);
    if (f.sinceHurt > 7 && f.hp < f.maxHp && !f.stormed) this.healBy(f, f.maxHp * 0.022 * dt);
    // storm
    const Z = this.zone; f.stormed = hyp(f.x - Z.x, f.z - Z.z) > Z.r;
    if (f.stormed && this.live) { f.stormT = (f.stormT || 0) - dt; if (f.stormT <= 0) { f.stormT = 0.5; this.hurt(f, f.maxHp * Z.dps * 0.5, null, { storm: true, dot: true }); } }
    // pickups
    let offer = null, od = 9;
    for (const it of this.pickups) { if (it.gone || it.t < 0.45) continue; const d = hyp(it.x - f.x, it.z - f.z); if (d > LOOT_R + 0.35 || f.airborne) continue; if (this.wants(f, it) && d < LOOT_R) { this.take(f, it); continue; } if (it.kind === 'weapon' && d < od) { od = d; offer = it; } }
    f.offer = offer; if (c.pickup) { c.pickup = false; if (offer) this.take(f, offer, true); }
  }
  nextCircle(cur, r) {
    for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * Math.max(0, cur.r - r) * 0.92, x = cur.x + Math.cos(a) * d, z = cur.z + Math.sin(a) * d; if (hyp(x, z) < MAP_R * 0.72 && this.map.walkable(x, z) && this.map.waterAt(x, z) < 0.1) return { x, z, r }; }
    return { x: cur.x, z: cur.z, r };
  }
  stepZone(dt) {
    const Z = this.zone; Z.t -= dt; const P = ZONE_PHASES[Z.phase];
    if (Z.mode === 'wait' && Z.t <= 0) { Z.mode = 'shrink'; Z.t = Z.dur = P.shrink; Z.from = { x: Z.x, z: Z.z, r: Z.r }; Z.dps = P.dps; this.emit('zone', { mode: 'shrink', phase: Z.phase }); }
    else if (Z.mode === 'shrink') {
      const k = clamp(1 - Z.t / Z.dur, 0, 1); Z.x = lerp(Z.from.x, Z.next.x, k); Z.z = lerp(Z.from.z, Z.next.z, k); Z.r = lerp(Z.from.r, Z.next.r, k);
      if (Z.t <= 0) {
        if (Z.phase + 1 < ZONE_PHASES.length) { Z.phase++; Z.mode = 'wait'; Z.t = ZONE_PHASES[Z.phase].wait; Z.next = this.nextCircle(Z, ZONE_PHASES[Z.phase].r); this.emit('zone', { mode: 'wait', phase: Z.phase }); } else { Z.mode = 'done'; Z.t = 0; }
        if (Z.phase <= 3 && this.supplied < 3) { this.supplied++; const p = this.map.randomPoint(Z.next.x, Z.next.z, Z.next.r * 0.8), c = this.addCrate('golden', p.x, p.z, { fall: 5 }); this.emit('supply', c); }
      }
    }
    if (P.bolts && Z.mode !== 'done') { this.boltT -= dt * P.bolts; if (this.boltT <= 0) { this.boltT = rand(0.7, 1.3); const t = pick(this.fighters.filter(f => f.alive)), near = t && Math.random() < 0.6, p = near ? { x: t.x + rand(-5, 5), z: t.z + rand(-5, 5) } : { x: Z.x + rand(-1, 1) * Z.r, z: Z.z + rand(-1, 1) * Z.r }; const b = { x: p.x, z: p.z, r: 2.5, t: 1.25, dur: 1.25 }; this.bolts.push(b); this.emit('boltwarn', b); } }
    for (const b of this.bolts) if ((b.t -= dt) <= 0 && !b.gone) { b.gone = true; this.emit('bolt', b); this.explode(b.x, b.z, b.r, 720, null, { kb: 8, kind: 'bolt', weapon: 'bolt', stun: 0.3, quiet: true }); }
    compact(this.bolts, isGone);
  }
  step(dt) {
    this.time += dt; this.pathBudget = 1;
    for (const t of this.timers) if (this.time >= t.t && !t.done) { t.done = true; t.fn(); } compact(this.timers, isDone);
    for (const it of this.pickups) it.t += dt; compact(this.pickups, isGone);
    for (const c of this.crates) { if (c.shake > 0) c.shake = Math.max(0, c.shake - dt * 4); if (c.fall > 0) { c.fall -= dt; if (c.fall <= 0) { this.emit('supplyland', c); for (const f of this.fighters) if (f.alive && dist(f, c) < 1.4) f.kx += 6; } } }
    if (this.live && !this.over) { this.stepZone(dt); for (const f of this.fighters) if (f.alive && f.brain) f.brain.update(dt); }
    for (const f of this.fighters) if (f.alive) this.stepFighter(f, dt);
    for (const d of [...this.decoys]) { d.decoyT -= dt; d.ctl.ax = d.x + Math.sin(d.da) * 5; d.ctl.az = d.z + Math.cos(d.da) * 5; this.stepFighter(d, dt); if (d.decoyT <= 0) this.popDecoy(d); }
    // keep bodies apart
    const F = this.fighters; this.hash.build(F, this.decoys); for (const a of F) if (a.alive && !a.airborne) for (const b of this.hash.query(a.x, a.z, a.x, a.z)) { if (b.id <= a.id || b.decoyOf || !b.alive || b.airborne) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz), m = (a.r + b.r) * 0.82; if (d < m && d > 1e-4) { const k = (m - d) / d * 0.5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
    if (this.live) this.stepShots(dt);
    for (const p of this.pools) { p.t += dt; p.tick -= dt; if (p.tick <= 0) { p.tick = 0.25; for (const t of F) if (t.alive && t !== p.f && !t.airborne && dist(t, p) < p.r + t.r * 0.5) { this.hurt(t, p.dps * 0.25, p.f, { kind: 'pool', weapon: p.kind, dot: true }); if (p.kind === 'slime' && t.alive) this.slow(t, 0.72, 0.4); } } } compact(this.pools, isSpent);
  }
}
const QUILL = { name: 'Quills', dmg: 250, range: 8.5, speed: 27, kb: 2, kind: 'gun', falloff: 0.7 };
