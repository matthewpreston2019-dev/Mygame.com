// Draws a running World: fighters, loot, containers, projectiles, and turns simulation events into effects and sound.
const BULLET = {
  scatter: { c: '#ffb04a', len: 1.0, w: 0.2, k: 1.5 }, rattle: { c: '#ffe27a', len: 1.5, w: 0.2, k: 1.5 }, longfang: { c: '#8feaff', len: 5.5, w: 0.42, k: 1.8 }, quill: { c: '#fff0dc', len: 0.9, w: 0.2, k: 1 },
};
for (const k in BULLET) BULLET[k].col = hot(hexLin(BULLET[k].c), BULLET[k].k);
const RARE_LIN = RARITY.map(r => hexLin(r.color));

let hornetGeo, gourdGeo, balloonGeo;
function shotGeometries() {
  if (hornetGeo) return;
  let g = new GeoBuilder(); const ball = new THREE.SphereGeometry(1, 10, 8);
  g.add(ball, { mat: M4(0, 0, 0, 0, 0, 0, [0.13, 0.13, 0.2]), colorFn: l => (Math.sin(l.z * 9) > 0 ? L('#ffc42e') : L('#2a1a12')), gloss: 0.4 }); g.add(new THREE.ConeGeometry(0.05, 0.16, 6), { mat: M4(0, 0, -0.24, -Math.PI / 2), color: L('#fff0d0') }); g.add(ball, { mat: M4(0, 0.03, 0.2, 0, 0, 0, 0.1), color: L('#2a1a12') });
  for (const s of [-1, 1]) { g.add(ball, { mat: M4(s * 0.17, 0.12, 0, 0.2, s * 0.5, s * 0.5, [0.17, 0.015, 0.08]), color: [1.1, 1.3, 1.4] }); g.add(ball, { mat: M4(s * 0.06, 0.07, 0.27, 0, 0, 0, 0.035), color: [2, 0.3, 0.2] }); } hornetGeo = g.build();
  g = new GeoBuilder(); g.add(ball, { mat: M4(0, 0, 0, 0, 0, 0, [0.3, 0.27, 0.3]), colorFn: l => mixCol(L('#ef7a1a'), L('#ffb13d'), Math.abs(Math.sin(Math.atan2(l.z, l.x) * 4))), gloss: 0.5 }); g.add(cyl(0.03, 0.05, 0.16, 6), { mat: M4(0, 0.31, 0, 0, 0, 0.3), color: L('#4e7d34') }); g.add(ball, { mat: M4(0.04, 0.42, 0, 0, 0, 0, 0.06), color: [3, 2, 0.8] }); gourdGeo = g.build();
  g = new GeoBuilder(); [['#ff5a3c', -0.5, 2.5, 0.1], ['#ffb627', 0.45, 2.7, 0.2], ['#5fd6e8', 0, 2.95, -0.35]].forEach(([c, x, y, z]) => { g.add(ball, { mat: M4(x, y, z, 0, 0, 0, [0.52, 0.62, 0.52]), color: L(c), gloss: 0.8 }); g.add(cyl(0.015, 0.015, 1.6, 4), { mat: M4(x * 0.6, 1.5, z * 0.6, -z * 0.35, 0, x * 0.4), color: L('#fff4dc') }); }); balloonGeo = g.build();
}

class FighterView {
  constructor(f, scene) { this.f = f; this.m = new HeroModel(f.heroId, f.skin); this.scene = scene; scene.add(this.m.group); this.ghost = 1; this.fade = 1; this.flash = 0; this.flashC = [1, 1, 1]; this.dead = -1; this.barY = HERO_BAR[f.heroId] || 0; this.barK = 0; this.rip = 0; this.fxT = 0; this.gone = false; this.sees = true; }
  /** cue(type,fv,data): lets the match view play footsteps and trails without this class knowing about audio. */
  update(dt, mv, near) {
    const f = this.f, m = this.m, u = m.mat.userData.u, me = f.isPlayer; let want = 1;
    this.sees = me || !mv.viewer || mv.viewer === f || mv.w.sees(mv.viewer, f) || !f.alive;
    if (me || mv.viewer === f) want = f.invis > 0 ? 0.34 : f.bush ? 0.68 : 1; else if (!this.sees) want = 0; else if (f.invis > 0) want = 0.3;
    if (this.dead >= 0) { this.dead += dt; if (this.dead > 1.5) want = 0; if (this.dead > 1.95 && !this.gone) { this.gone = true; mv.fx.puff(f.x, f.z, C_.snow, 7, 0.8, 2.4); m.group.visible = false; } }
    this.fade = damp(this.fade, want, want ? 14 : 20, dt); this.flash = Math.max(0, this.flash - dt * 7.5); this.ghost = this.ghost > f.hp / f.maxHp ? Math.max(f.hp / f.maxHp, this.ghost - dt * 0.55) : f.hp / f.maxHp; this.barK = damp(this.barK, f.alive && this.sees ? 1 : 0, 12, dt);
    m.group.visible = near && !this.gone && this.fade > 0.03; if (!m.group.visible) { this.fade = want; return; }
    const id = f.slot.id; m.setWeapon(id === 'claws' ? '' : id, f.slot.rarity);
    const a = f.act, s = f.slot, w = WEAPONS[s.id], st = this.s || (this.s = {}), dance = mv.dancing === f;
    st.yaw = f.yaw; st.vx = f.act && f.act.type === 'charge' ? 0 : f.vx; st.vz = f.act && f.act.type === 'charge' ? 0 : f.vz; if (!f.alive) st.vx = st.vz = 0; st.aim = f.alive && (me ? f.ctl.fire || f.reveal > 0 || mv.aiming : f.reveal > 0 || (f.brain && f.brain.visible)); st.swing = f.swing ? f.swing.t / f.swing.dur : -1; st.swingN = f.swingN;
    st.reload = s.reload > 0 ? 1 - s.reload / (s.reloadMax || w.reload) : -1; st.heal = f.heal > 0; st.act = a ? a.type : f.y > 0.05 ? 'fly' : null; st.actT = a ? a.t / a.dur : 0; st.wade = Math.min(0.62, f.wade * 0.72); st.stun = f.stun > 0 && !a; st.dance = dance; st.fall = this.dead >= 0 ? this.dead / 0.55 : undefined;
    m.group.position.set(f.x, f.y, f.z); m.update(dt, st);
    u.uFade.value = this.fade; const tr = this.fade < 0.985; if (m.mat.transparent !== tr) { m.mat.transparent = m.wmat.transparent = tr; m.mat.needsUpdate = m.wmat.needsUpdate = true; } m.mesh.castShadow = m.weapon.castShadow = this.fade > 0.5;
    u.uFlash.value.set(this.flashC[0], this.flashC[1], this.flashC[2], this.flash * 0.85); const g = u.uGlow.value;
    const p = 0.6 + Math.sin(U.uTime.value * 9) * 0.25; if (f.reflect > 0) g.set(0.95, 0.2, 0.5).multiplyScalar(p); else if (f.mark > 0) g.set(0.9, 0.7, 0.15).multiplyScalar(p); else if (f.slowT > 0 && f.slowK < 0.7) g.set(0.1, 0.45, 0.8); else g.multiplyScalar(0.85);
  }
  hit(c, k = 1) { this.flash = Math.max(this.flash, k); this.flashC = c; this.m.kick(-0.1 * k); }
  destroy() { this.scene.remove(this.m.group); this.m.mat.dispose(); this.m.wmat.dispose(); this.m.mesh.skeleton.dispose(); }
}
const HERO_BAR = { magnus: 0.45, torva: 0.42, ruko: 0.2, moxie: 0.2, isolde: 0.1, glib: -0.05, thistle: 0, snagg: 0.2 };

/** Presents come in three wrappings; everything else has one look. */
const crateKey = c => (c.kind === 'crate' ? 'crate' + c.id % 3 : c.kind);
class MatchView {
  constructor(arena, world, audio, hooks = {}) { const { stage, scene } = arena; this.arena = arena;
    this.stage = stage; this.scene = scene; this.w = world; this.audio = audio; this.hooks = hooks; this.viewer = world.player; this.wv = arena.wv; this.fx = arena.fx; this.lights = arena.lights; this.views = new Map(); this.decoyViews = new Map(); this.items = new Map(); this.free = {}; this.t = 0; this.aiming = false; this.dancing = null; this.dirs = []; this.numbers = true;
    this.off = false; world.on((t, d) => { if (!this.off) this.event(t, d); });
  }
  *build() {
    let i = 0; const F = this.w.fighters; for (const f of F) { this.views.set(f, new FighterView(f, this.scene)); if (i++ % 3 === 0) yield i / F.length; }
    this.itemMat = litMaterial({ flash: true, rim: 0.7 }); this.itemMat.userData.u.uGlow.value.set(0.05, 0.05, 0.05); this.propMat = litMaterial({ rim: 0.35 });
    this.crateIM = {}; this.crateN = {}; for (const kind of ['crate0', 'crate1', 'crate2', 'chest', 'golden', 'boomshroom']) { const n = this.w.crates.filter(c => crateKey(c) === kind).length + (kind === 'golden' ? 6 : 4), im = this.crateIM[kind] = new THREE.InstancedMesh(kind.startsWith('crate') ? propGeometry('crate', +kind[5]) : propGeometry(kind, 0), this.propMat, Math.max(1, n)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; this.scene.add(im); }
    this.gourds = new THREE.InstancedMesh(gourdGeo, this.propMat, 24); this.hornets = new THREE.InstancedMesh(hornetGeo, this.propMat, 90); this.balloons = new THREE.InstancedMesh(balloonGeo, this.propMat, 4); for (const m of [this.gourds, this.hornets, this.balloons]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; this.scene.add(m); } yield 1;
  }
  view(f) { return this.views.get(f) || this.decoyViews.get(f); }
  play(name, x, z, vol = 1, rate = 1) { this.audio.at(name, x, z, vol, rate); }

  // ---- events -------------------------------------------------------------------------------------------
  event(t, d) {
    const fx = this.fx, P = this.viewer, on = (x, z, pad = 4) => fx.near(x, z, pad);
    switch (t) {
      case 'shot': {
        if (!on(d.x, d.z, 12)) return; const v = this.view(d.f), c = { scatter: C_.fire, rattle: C_.ember, longfang: C_.ice, gourd: C_.fire, hive: C_.honey }[d.id], big = d.id === 'scatter' || d.id === 'longfang';
        if (v) { v.m.recoil = Math.min(1, v.m.recoil + d.w.recoil * 1.6); if (big) v.m.kick(-0.07); } const x = d.x + Math.sin(d.a) * 0.35, z = d.z + Math.cos(d.a) * 0.35;
        fx.p({ x, y: 1, z, life: 0.07, s0: big ? 1.7 : 1.0, s1: big ? 2.1 : 1.2, c: hot(c, 1.9), tile: TILE.flash, add: true }); fx.glow(x, 0.9, z, big ? 4.2 : 2.6, c, 0.1, 0.55); fx.mark(x, z, 4, 4, 0, c, 0.4, TILE.soft);
        fx.sparks(x, 1, z, d.a, hot(c, 1.7), big ? 9 : 3, 0.35, big ? 13 : 9); if (d.id !== 'hive') fx.burst(big ? 5 : 1, x, 1, z, { dir: d.a, arc: 0.4, v: [1, 4], up: [0.2, 1], life: [0.3, 0.6], s: [0.2, 0.35], s1: 0.8, c: hexLin('#d8d2c6'), a: 0.35, tile: TILE.smoke, drag: 5 });
        if (d.id === 'rattle' || d.id === 'scatter') fx.burst(1, d.f.x + Math.sin(d.a) * 0.4, 1, d.f.z + Math.cos(d.a) * 0.4, { dir: d.a + 1.6, arc: 0.4, v: [1.5, 3], up: [2.5, 4], life: [0.6, 0.8], s: [0.12, 0.15], s1: 0.12, c: C_.gold, tile: TILE.chunk, g: 16, spin: 16 });
        if (d.f === P) { fx.shake(d.w.shake); this.hooks.kick && this.hooks.kick(d.a, d.w.shake); } this.play('shoot_' + d.id, d.x, d.z, d.f === P ? 1 : 0.7, rand(0.95, 1.05)); break;
      }
      case 'melee': { const f = d.f; if (!on(f.x, f.z)) return; const big = d.w.range > 2.6, s = d.w.range * 2.05, go = () => fx.p({ x: f.x + Math.sin(f.yaw) * s * 0.14, y: 0.95, z: f.z + Math.cos(f.yaw) * s * 0.14, vx: f.vx * 0.6, vz: f.vz * 0.6, life: big ? 0.24 : 0.17, s0: s * 0.92, s1: s * 1.05, rot: f.yaw + (f.swingN % 2 ? 0.35 : -0.35), spin: f.swingN % 2 ? -5 : 5, c: big ? hot(C_.ember, 1.3) : [1.3, 1.25, 1.15], a: 0.95, tile: TILE.slash, mode: FXM.ground, add: true }); big ? this.w.after(0.09, go) : go(); this.play(big ? 'swing_hammer' : 'swing_claws', f.x, f.z, f === P ? 0.8 : 0.5, rand(0.92, 1.08)); break; }
      case 'meleehit': if (d.any && d.f === P) fx.shake(d.w.shake); if (d.any && d.w.range > 2.6) this.play('thud', d.f.x, d.f.z, 0.8); break;
      case 'hit': {
        const v = this.view(d.t), me = d.t === P, mine = d.src && (d.src === P || d.src.decoyOf === P); if (!on(d.x, d.z)) return; const kind = d.o.kind, from = d.src ? Math.atan2(d.t.x - d.src.x, d.t.z - d.src.z) : 0;
        if (v) v.hit(d.soaked ? [0.55, 0.85, 1] : me ? [1, 0.35, 0.25] : [1, 1, 1], d.o.dot ? 0.4 : 1);
        if (this.numbers && (mine || me) && this.view(d.t) && (me || this.view(d.t).sees)) this.hooks.number && this.hooks.number(d.t, d.dmg, d.o.storm ? 'storm' : me ? 'me' : d.o.ambush || d.o.marked ? 'crit' : d.soaked ? 'armor' : 'hit');
        if (!d.o.dot) { fx.sparks(d.x, 1, d.z, from, d.soaked ? hot(C_.ice, 1.6) : [2, 1.5, 0.9], kind === 'melee' ? 8 : 3, 0.7, 8); fx.p({ x: d.x + rand(-0.2, 0.2), y: 1.1, z: d.z + rand(-0.2, 0.2), life: 0.11, s0: 0.7, s1: kind === 'melee' ? 1.9 : 1.2, c: [1.5, 1.35, 1.1], tile: TILE.star, add: true });
          if (kind === 'melee' || d.dmg > 500) fx.burst(4, d.x, 1, d.z, { dir: from, arc: 0.9, v: [1, 5], up: [1, 4], life: [0.5, 1], s: [0.14, 0.22], s1: 0.1, c: hexLin(d.t.hero.accent), tile: d.t.heroId === 'isolde' ? TILE.feather : TILE.leaf, g: 7, drag: 2, spin: 8 }); }
        if (mine && !me) { this.hooks.confirm && this.hooks.confirm(d); if (!d.o.dot) this.play(d.soaked ? 'hit_armor' : kind === 'melee' ? 'hit_melee' : 'hit_flesh', d.x, d.z, 0.75, rand(0.94, 1.08)); }
        if (me) { if (!d.o.storm) fx.shake(clamp(d.dmg / 1500, 0.1, 0.55)); this.hooks.hurt && this.hooks.hurt(d); if (d.src && d.src !== P) this.dirs.push({ s: d.src, t: 0.9, k: clamp(d.dmg / 700, 0.4, 1) }); this.play(d.o.storm ? 'storm_tick' : 'hurt', d.x, d.z, d.o.dot && !d.o.storm ? 0.35 : 0.8, rand(0.95, 1.05)); } break;
      }
      case 'armorbreak': if (on(d.f.x, d.f.z)) { fx.chunks(d.f.x, 1, d.f.z, [hexLin('#7fd6ff'), hexLin('#d8f4ff')], 9); fx.ring(d.f.x, d.f.z, 0.5, 2.6, hot(C_.ice, 1.3), 0.3); this.play('armor_break', d.f.x, d.f.z, 0.8); } break;
      case 'kill': {
        const v = this.view(d.t); if (v) { v.dead = 0; v.hit([1, 1, 1], 1.1); } const { x, z } = d.t; if (d.by === P && d.t !== P) { this.hooks.slow && this.hooks.slow(0.09); this.play('kill', x, z, 1); }
        if (on(x, z)) { fx.glow(x, 1, z, 4, [1.5, 1.3, 1], 0.2); fx.ring(x, z, 0.6, 3.6, hot(hexLin(d.t.hero.accent), 1.5), 0.45); fx.burst(12, x, 0.9, z, { v: [2, 7], up: [3, 8], life: [0.6, 1.1], s: [0.22, 0.4], s1: 0.05, c: [C_.gold, C_.white, hexLin(d.t.hero.accent)], tile: TILE.star, g: 11, spin: 7, add: true }); fx.puff(x, z, C_.dust, 6, 0.8, 3); this.play('death', x, z, 0.8, { magnus: 0.72, torva: 0.7, snagg: 0.82, glib: 1.35, thistle: 1.25 }[d.t.heroId] || 1); } this.hooks.kill && this.hooks.kill(d); break;
      }
      case 'impact': {
        if (!on(d.x, d.z)) return; const s = d.s, a = Math.atan2(-s.vx, -s.vz), k = d.o && d.o.kind; if (s.id === 'longfang') this.rail(s); if (d.flesh) return;
        const wood = !k || /oak|pine|birch|tree|stump|log|wall|barrel|crate|tent|tower|fence|bigtree|acacia|woodpile|giftpile/.test(k), c = /snow|ice|cane/.test(k) ? C_.snow : k === 'cactus' ? C_.leaf : wood ? hexLin('#c08a55') : hexLin('#b9b4a8');
        fx.sparks(d.x, s.y || 1, d.z, a, wood ? [1.6, 1.1, 0.6] : [2, 1.8, 1.3], 3, 0.8, 7); fx.burst(s.id === 'longfang' ? 8 : 2, d.x, 1, d.z, { dir: a, arc: 0.9, v: [1, 4], up: [1, 4], life: [0.3, 0.6], s: [0.1, 0.2], s1: 0.04, c, tile: TILE.chunk, g: 16, spin: 9 });
        fx.burst(3, d.x, 0.9, d.z, { dir: a, arc: 1.1, v: [0.8, 3], up: [0.6, 2.6], life: [0.35, 0.65], s: [0.16, 0.3], s1: 0.42, c: C_.snow, a: 0.6, tile: TILE.smoke, drag: 2.4, spin: 2 }); if (/oak|pine|birch|tree|acacia/.test(k) && Math.random() < 0.7) { fx.burst(7, d.o.x, 2.8, d.o.z, { v: [0.2, 1.3], up: [-0.8, 0.2], life: [0.7, 1.2], s: [0.12, 0.3], s1: 0.1, c: C_.snow, a: 0.95, tile: TILE.soft, g: 6, r: 1.3, h: 0.8 }); fx.burst(2, d.o.x, 2.6, d.o.z, { v: [0.3, 1.2], up: [-0.6, 0], life: [1.2, 2], s: [0.16, 0.24], s1: 0.14, c: hexLin(k === 'birch' ? '#dba544' : '#3f8a63'), tile: TILE.leaf, spin: 4, r: 0.9 }); }
        if (!s.quill) this.play(wood ? 'impact_wood' : 'impact_stone', d.x, d.z, 0.4, rand(0.85, 1.2)); break;
      }
      case 'fizzle': if (d.s.id === 'longfang') this.rail(d.s); else if (on(d.x, d.z)) fx.p({ x: d.x, y: 0.9, z: d.z, life: 0.2, s0: 0.3, s1: 0.5, c: C_.dust, a: 0.4, tile: TILE.soft }); break;
      case 'boom': {
        const q = d.o.weapon, r = d.r; if (d.o.kind === 'bolt') return; if (q === 'leap') { if (on(d.x, d.z)) { fx.boom(d.x, d.z, r * 0.7, 'slime'); fx.burst(12, d.x, 0.4, d.z, { v: [2, 6], up: [3, 7], life: [0.5, 0.9], s: [0.16, 0.34], s1: 0.1, c: [C_.slime, C_.toxic], tile: TILE.bubble, g: 15 }); this.play('splat', d.x, d.z, 0.9); } fx.shake(0.4, d.x, d.z); return; }
        if (q === 'slam') return; if (on(d.x, d.z, 8)) fx.boom(d.x, d.z, r, q === 'decoy' ? 'smoke' : q === 'boomshroom' ? 'slime' : 'fire'); fx.shake(0.75, d.x, d.z); this.play(q === 'decoy' ? 'pop' : 'boom', d.x, d.z, 1, rand(0.92, 1.06)); break;
      }
      case 'slam': { const f = d.f; if (on(f.x, f.z, 8)) { fx.boom(f.x, f.z, 3.6, 'ice'); fx.ring(f.x, f.z, 1, 11.5, hot(C_.ice, 1.2), 0.5); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; fx.burst(1, f.x + Math.sin(a) * 2, 0.2, f.z + Math.cos(a) * 2, { dir: a, arc: 0.1, v: [9, 13], up: [0.4, 1.4], life: [0.4, 0.6], s: [0.5, 0.8], s1: 1.3, c: C_.snow, a: 0.8, tile: TILE.smoke, drag: 3.4, spin: 2 }); } fx.chunks(f.x, 0.4, f.z, [C_.ice, C_.snow], 16, 1.4); fx.decal(f.x, f.z, 9.5, hexLin('#dff3ff'), 0.45, TILE.splat, 6); } fx.shake(0.9, f.x, f.z); this.play('slam', f.x, f.z, 1); break; }
      case 'crash': fx.shake(0.8, d.f.x, d.f.z); if (on(d.f.x, d.f.z)) { fx.puff(d.f.x + Math.sin(d.f.yaw), d.f.z + Math.cos(d.f.yaw), C_.dust, 9, 1, 5); fx.sparks(d.f.x + Math.sin(d.f.yaw), 1, d.f.z + Math.cos(d.f.yaw), d.f.yaw + Math.PI, [2, 1.6, 1], 12, 1, 10); this.view(d.f)?.m.kick(-0.25); } this.play('thud', d.f.x, d.f.z, 1, 0.8); break;
      case 'land': if (on(d.f.x, d.f.z)) { fx.puff(d.f.x, d.f.z, C_.dust, 7, 0.7, 3); this.view(d.f)?.m.kick(-0.25); if (d.f.heroId === 'isolde') this.play('land', d.f.x, d.f.z, 0.7); } break;
      case 'ability': this.ability(d.f, d.act); break;
      case 'quills': if (on(d.f.x, d.f.z)) { fx.ring(d.f.x, d.f.z, 1, 6, hot(C_.pink, 1.3), 0.35); fx.glow(d.f.x, 1, d.f.z, 3.5, hot(C_.pink, 1.2), 0.2); } fx.shake(0.35, d.f.x, d.f.z); break;
      case 'grab': if (on(d.f.x, d.f.z)) { fx.shake(0.5, d.f.x, d.f.z); this.play('grab', d.f.x, d.f.z, 1); } break;
      case 'leech': if (on(d.f.x, d.f.z)) fx.plusses(d.f.x, d.f.z, 2); break;
      case 'decoy': { const v = new FighterView(d, this.scene); this.decoyViews.set(d, v); if (on(d.x, d.z)) this.smoke(d.x, d.z); break; }
      case 'decoypop': { const v = this.decoyViews.get(d); if (v) { v.destroy(); this.decoyViews.delete(d); } if (on(d.x, d.z)) this.smoke(d.x, d.z); break; }
      case 'crate': { const c = d.c; if (!on(c.x, c.z)) return; if (c.kind === 'boomshroom') return; const gold = c.kind === 'golden', chest = c.kind === 'chest', col = gold ? [C_.gold, hexLin('#fff0b8')] : chest ? [hexLin('#7d3fb0'), C_.gold] : [hexLin(['#d8303c', '#1f9a66', '#3a74cc'][c.id % 3]), hexLin('#ffd45e')]; fx.burst(gold ? 16 : 8, c.x, 0.7, c.z, { v: [1, 4.5], up: [3, 7.5], life: [0.8, 1.5], s: [0.34, 0.5], s1: 0.3, c: col, tile: TILE.ribbon, g: 9, drag: 1.2, spin: 6 }); fx.burst(gold ? 18 : 7, c.x, 0.8, c.z, { v: [0.5, 3], up: [2, 5], life: [0.7, 1.4], s: [0.26, 0.42], s1: 0.1, c: hot(C_.ice, 1.6), tile: TILE.flake, g: 5, drag: 1.4, spin: 3, add: true }); fx.chunks(c.x, 0.5, c.z, col, gold ? 22 : 13, gold ? 1.4 : 1); fx.puff(c.x, c.z, C_.dust, 5, 0.7, 3); if (chest || gold) { fx.glow(c.x, 1, c.z, gold ? 6 : 3.4, C_.gold, 0.3); fx.burst(gold ? 26 : 10, c.x, 0.7, c.z, { v: [1, 4], up: [3, 8], life: [0.6, 1.1], s: [0.18, 0.34], s1: 0.04, c: hot(C_.gold, 1.6), tile: TILE.star, g: 10, spin: 6, add: true }); } fx.shake(gold ? 0.5 : 0.16, c.x, c.z); this.play(chest || gold ? 'chest_open' : 'crate_break', c.x, c.z, 0.9, rand(0.93, 1.07)); break; }
      case 'cratehit': if (on(d.c.x, d.c.z)) { fx.chunks(d.c.x, 0.6, d.c.z, d.c.kind === 'golden' ? C_.gold : d.c.kind === 'chest' ? hexLin('#7d3fb0') : hexLin(['#d8303c', '#1f9a66', '#3a74cc'][d.c.id % 3]), 4, 0.7); this.play('crate_hit', d.c.x, d.c.z, 0.55, rand(0.9, 1.15)); } break;
      case 'pickup': { const { f, it } = d; if (!on(f.x, f.z)) return; const c = it.kind === 'weapon' ? RARE_LIN[it.slot.rarity] : { honey: C_.honey, armor: C_.ice, shard: C_.pink }[it.kind]; fx.ring(f.x, f.z, 0.4, 2.2, hot(c, 1.3), 0.3); fx.burst(6, it.x, 0.5, it.z, { v: [0.4, 1.8], up: [1.5, 4], life: [0.35, 0.6], s: [0.14, 0.24], s1: 0.02, c: hot(c, 1.6), tile: TILE.star, add: true, spin: 6 }); if (f === P) { this.play(it.kind === 'weapon' ? 'pickup_weapon' : it.kind === 'shard' ? 'pickup_shard' : 'pickup_item', f.x, f.z, 0.8); this.hooks.pickup && this.hooks.pickup(it); this.view(f).m.kick(0.12); } break; }
      case 'reload': if (d.f === P) this.play('reload', d.f.x, d.f.z, 0.6); break;
      case 'reloaded': if (d.f === P) this.play('reloaded', d.f.x, d.f.z, 0.6); break;
      case 'empty': this.play('empty', d.f.x, d.f.z, 0.6); break;
      case 'denied': this.play('denied', d.f.x, d.f.z, 0.5); this.hooks.denied && this.hooks.denied(); break;
      case 'swap': if (d.f === P) this.play('swap', d.f.x, d.f.z, 0.5); break;
      case 'heal': if (d.f === P) this.play('eat', d.f.x, d.f.z, 0.7); break;
      case 'healed': if (on(d.f.x, d.f.z) && (d.f === P || this.view(d.f)?.sees)) { fx.plusses(d.f.x, d.f.z, 9); fx.ring(d.f.x, d.f.z, 0.5, 2.8, hot(C_.heal, 1.2), 0.45); if (d.f === P) { this.play('healed', d.f.x, d.f.z, 0.8); if (d.n > 0 && this.numbers) this.hooks.number && this.hooks.number(d.f, d.n, 'heal'); } } break;
      case 'supply': this.play('supply', d.x, d.z, 1); this.hooks.supply && this.hooks.supply(d); break;
      case 'supplyland': if (on(d.x, d.z)) { fx.puff(d.x, d.z, C_.dust, 10, 1.1, 5); fx.ring(d.x, d.z, 0.8, 5, hot(C_.gold, 1.2), 0.45); } fx.shake(0.55, d.x, d.z); this.play('slam', d.x, d.z, 0.7, 1.2); break;
      case 'boltwarn': this.play('bolt_warn', d.x, d.z, 0.5); break;
      case 'bolt': if (on(d.x, d.z, 8)) fx.lightning(d.x, d.z); fx.shake(0.7, d.x, d.z); this.play('lightning', d.x, d.z, 1, rand(0.9, 1.1)); break;
      case 'zone': this.hooks.zone && this.hooks.zone(d); break;
      case 'over': this.hooks.over && this.hooks.over(d); break;
    }
  }
  smoke(x, z) { this.fx.burst(16, x, 0.3, z, { v: [1, 5], up: [0.5, 2.6], life: [0.7, 1.5], s: [0.7, 1.2], s1: 2.4, c: [hexLin('#7d6c96'), hexLin('#a797bd'), hexLin('#5c4d73')], a: 0.75, tile: TILE.smoke, drag: 4, spin: 1.5, r: 0.4 }); this.fx.ring(x, z, 0.5, 4, hot(C_.violet, 1.2), 0.35); this.play('smoke', x, z, 0.8); }
  /** Lingering beam behind a sniper round. */
  rail(s) { if (!this.fx.near(s.x, s.z, 20)) return; const v = hyp(s.vx, s.vz) || 1, dx = s.vx / v * s.dist, dz = s.vz / v * s.dist, c = s.marked ? hot(C_.gold, 1.6) : hot(C_.ice, 1.5); for (const [w, k, l] of [[0.5, 0.35, 0.4], [0.14, 1, 0.26]]) this.fx.parts.put(s.x - dx, 1, s.z - dz, dx, 0, dz, l, w, w * 0.2, 0, 0, c, k, TILE.streak + ADD, FXM.beam, 0, 0); }
  ability(f, a) {
    const fx = this.fx, { x, z } = f; if (!fx.near(x, z, 6)) return; const acc = hexLin(f.hero.accent); fx.ring(x, z, 0.4, 3.4, hot(acc, 1.5), 0.35); fx.glow(x, 1, z, 3.4, acc, 0.2, 0.8); this.view(f)?.m.kick(0.2); this.play('ability_' + f.heroId, x, z, f === this.viewer ? 1 : 0.75);
    if (f.heroId === 'torva') fx.puff(x, z, C_.dust, 10, 1, 4); if (f.heroId === 'glib') { fx.ring(x, z, 0.4, 2.6, hot(C_.slime, 1.3), 0.3); fx.puff(x, z, C_.water, 5, 0.5, 3); } if (f.heroId === 'isolde') fx.burst(12, x, 0.8, z, { v: [1, 4], up: [1, 4], life: [0.8, 1.5], s: [0.26, 0.4], s1: 0.22, c: [hexLin('#fff4dc'), hexLin('#e8b86a')], tile: TILE.feather, g: 3, drag: 2.4, spin: 5 });
  }

  // ---- per frame ----------------------------------------------------------------------------------------
  trails(v, dt) {
    const f = v.f, a = f.act, fx = this.fx; if (!v.sees || !f.alive) return; v.fxT += dt; const sp = hyp(f.vx, f.vz);
    if (v.m.step && !f.airborne) { const wet = f.wade > 0.08, b = this.w.map.biome(f.x, f.z); if (wet) fx.burst(3, f.x, -0.1, f.z, { v: [0.6, 2.2], up: [1.5, 3], life: [0.3, 0.5], s: [0.12, 0.22], s1: 0.06, c: C_.water, a: 0.8, tile: TILE.bubble, g: 12 }); else if (sp > 4 && this.stage.q !== 'low') fx.burst(1, f.x - f.vx * 0.05, 0.1, f.z - f.vz * 0.05, { v: [0.2, 0.8], up: [0.3, 0.8], life: [0.3, 0.55], s: [0.22, 0.34], s1: 0.7, c: b === BIOME.DUNE ? hexLin('#f0d9bd') : C_.snow, a: 0.5, tile: TILE.smoke, drag: 3 }); if (!wet) { v.foot = -(v.foot || 1); fx.burst(2, f.x, 0.06, f.z, { v: [0.4, 1.5], up: [0.8, 2.2], life: [0.25, 0.45], s: [0.07, 0.13], s1: 0.03, c: C_.snow, a: 0.95, tile: TILE.soft, g: 9 }); } const bridge = this.w.map.onBridge(f.x, f.z) || this.w.map.floors.some(q => q.roof && Math.abs(f.x - q.x) < q.hw && Math.abs(f.z - q.z) < q.hd); if (!wet && !bridge) fx.print(f.x, f.z, f.yaw, v.foot * 0.2 * v.m.scale, 0.46 * v.m.scale); this.play(wet ? 'step_water' : bridge ? 'step_wood' : hyp(f.x, f.z) < 8.4 ? 'step_stone' : 'step_snow', f.x, f.z, f === this.viewer ? 0.34 : 0.22, rand(0.85, 1.15) * (f.r > 0.65 ? 0.75 : 1)); }
    v.rip -= dt; if (f.wade > 0.08 && v.rip <= 0) { v.rip = sp > 1 ? 0.2 : 0.8; fx.p({ x: f.x, y: WATER_Y + 0.05, z: f.z, life: 0.9, s0: 0.9, s1: 2.8, c: C_.water, a: 0.5, tile: TILE.ring, mode: FXM.ground, rot: 0 }); }
    if (f.heal > 0 && Math.random() < dt * 14) fx.burst(1, f.x, 0.7, f.z, { v: [0.1, 0.6], up: [0.8, 1.8], life: [0.5, 0.8], s: [0.14, 0.24], s1: 0.06, c: C_.honey, tile: TILE.bubble, r: 0.5 });
    if (!a) { if (f.heroId === 'isolde' && f.y > 0.1) f.y; return; } const each = (rate, fn) => { if (Math.random() < dt * rate) fn(); };
    if (a.type === 'dash') { for (let i = 0; i < 2; i++) fx.burst(1, f.x, 0.7, f.z, { v: [0, 1], up: [0.3, 1.6], life: [0.25, 0.5], s: [0.6, 0.95], s1: 0.12, c: [hot(C_.fire, 1.5), hot(C_.ember, 1.5)], tile: TILE.smoke, add: true, r: 0.35, spin: 4 }); }
    else if (a.type === 'charge') { each(70, () => fx.puff(f.x, f.z, C_.dust, 1, 0.9, 1.6)); each(40, () => fx.p({ x: f.x + rand(-0.8, 0.8), y: rand(0.4, 1.6), z: f.z + rand(-0.8, 0.8), vx: -Math.sin(f.yaw) * 5, vz: -Math.cos(f.yaw) * 5, life: 0.22, s0: 0.3, s1: 0.05, c: hot(C_.violet, 1.4), tile: TILE.spark, mode: FXM.stretch, add: true })); this.fx.shake(0.12, f.x, f.z); }
    else if (a.type === 'leap') each(30, () => fx.burst(1, f.x, f.y + 0.5, f.z, { v: [0.2, 1], up: [-1, 0.5], life: [0.4, 0.7], s: [0.14, 0.26], s1: 0.06, c: C_.slime, tile: TILE.bubble, g: 9 }));
    else if (a.type === 'fly') each(9, () => fx.burst(1, f.x, f.y + 0.8, f.z, { v: [0.3, 1.2], up: [-0.7, 0.3], life: [1, 1.8], s: [0.24, 0.36], s1: 0.2, c: hexLin('#fff4dc'), tile: TILE.feather, g: 1, drag: 1.5, spin: 4 }));
    else if (a.type === 'roll') { each(36, () => fx.burst(1, f.x, 0.4, f.z, { v: [2, 5], up: [1.5, 4], life: [0.3, 0.55], s: [0.2, 0.36], s1: 0.08, c: [C_.water, C_.leaf], tile: TILE.bubble, g: 13 })); each(9, () => fx.ring(f.x, f.z, 0.8, 2.8, hot(C_.leaf, 1.2), 0.28)); }
    else if (a.type === 'slam' && a.t < a.hitAt) fx.mark(f.x, f.z, 10.4, 10.4, 0, C_.ice, 0.25 + a.t, TILE.ring);
  }
  drawShots(dt) {
    const w = this.w, fx = this.fx, m = _m; let gi = 0, hi = 0;
    for (const s of w.shots) {
      if (s.kind === 'lob') {
        const k = clamp(s.t / s.flight, 0, 1), foe = s.f !== this.viewer && s.f.decoyOf !== this.viewer; if (fx.near(s.x1, s.z1)) { const c = foe ? C_.red : C_.ember, R = s.w.splash * 2; fx.mark(s.x1, s.z1, R, R, 0, c, foe ? 0.8 : 0.45, TILE.ring); fx.mark(s.x1, s.z1, R * k, R * k, 0, c, foe ? 0.42 : 0.24, TILE.soft); }
        if (gi < 24 && fx.near(s.x, s.z)) { m.compose(_v.set(s.x, s.y, s.z), _q1.setFromEuler(_e.set(s.t * 9, s.t * 5, 0)), _v2.setScalar(1)); this.gourds.setMatrixAt(gi++, m); if (Math.random() < dt * 50) fx.p({ x: s.x, y: s.y + 0.2, z: s.z, vy: 0.5, life: 0.42, s0: 0.42, s1: 0.1, c: hot(C_.fire, 1.5), tile: TILE.smoke, add: true }); fx.mark(s.x, s.z, 0.8, 0.8, 0, C_.ink, 0.35, TILE.soft, false, 0.06); }
        continue;
      }
      if (!fx.near(s.x, s.z)) continue;
      if (s.kind === 'homing') { if (hi < 90) { m.compose(_v.set(s.x, 1 + Math.sin(s.t * 14 + s.wob) * 0.14, s.z), _q1.setFromEuler(_e.set(0, Math.atan2(s.vx, s.vz), Math.sin(s.t * 30) * 0.3)), _v2.setScalar(1.15)); this.hornets.setMatrixAt(hi++, m); fx.sprite(s.x, 1, s.z, 0.9, 0, C_.honey, 0.3, TILE.soft); if (Math.random() < dt * 18) fx.p({ x: s.x, y: 1, z: s.z, life: 0.3, s0: 0.2, s1: 0.04, c: hot(C_.honey, 1.4), tile: TILE.soft, add: true }); } continue; }
      const b = BULLET[s.id] || BULLET.rattle, v = hyp(s.vx, s.vz) || 1, len = Math.min(b.len, s.dist + 0.25), dx = s.vx / v * len, dz = s.vz / v * len, foe = s.f !== this.viewer, c = s.marked ? hot(C_.gold, 1.8) : foe && s.id !== 'longfang' && s.id !== 'quill' ? hot(C_.red, 1.5) : b.col;
      fx.beam(s.x - dx, s.y, s.z - dz, dx, 0, dz, b.w * (s.rarity === 3 ? 1.35 : 1), c, 1, s.quill ? TILE.spark : TILE.streak, !s.quill); if (!s.quill) { fx.beam(s.x - dx * 0.5, s.y, s.z - dz * 0.5, dx * 0.5, 0, dz * 0.5, b.w * 0.45, [1.6, 1.5, 1.35], 1, TILE.streak); fx.sprite(s.x, s.y, s.z, b.w * 2.6, 0, c, 0.4, TILE.soft); }
    }
    this.gourds.count = gi; this.hornets.count = hi; this.gourds.instanceMatrix.needsUpdate = this.hornets.instanceMatrix.needsUpdate = true;
  }
  drawLoot(dt) {
    const fx = this.fx, w = this.w, t = U.uTime.value, live = new Set();
    for (const it of w.pickups) {
      live.add(it.id); let m = this.items.get(it.id); const near = fx.near(it.x, it.z, 2); if (!near) { if (m) m.visible = false; continue; }
      if (!m) { m = new THREE.Mesh(it.kind === 'weapon' ? weaponGeometry(it.slot.id, it.slot.rarity) : itemGeometry(it.kind), this.itemMat); m.castShadow = true; this.items.set(it.id, m); this.scene.add(m); } m.visible = true;
      const k = clamp(it.t / 0.45, 0, 1), y = Math.sin(k * Math.PI) * 1.3 + 0.28 + Math.sin(t * 2.4 + it.id) * 0.08, x = lerp(it.fx, it.x, k), z = lerp(it.fz, it.z, k), wp = it.kind === 'weapon', s = lerp(0.4, 1, k); m.position.set(x, wp ? y + 0.3 : y - 0.05, z); m.rotation.set(wp ? -0.35 : 0, t * 1.3 + it.id, 0); m.scale.setScalar(s * (wp ? 1.25 : 1.05)); if (wp) m.translateZ(-0.35);
      const c = wp ? RARE_LIN[it.slot.rarity] : { honey: C_.honey, armor: C_.ice, shard: C_.pink }[it.kind], r = wp ? it.slot.rarity : 0, pulse = 0.75 + Math.sin(t * 3 + it.id) * 0.25;
      fx.mark(x, z, wp ? 2.1 : 1.5, wp ? 2.1 : 1.5, 0, c, (wp ? 0.55 : 0.35) * pulse, TILE.soft); if (wp) { fx.mark(x, z, 1.7, 1.7, 0, c, 0.65, TILE.ring); if (r >= 2) fx.beam(x, 0, z, 0, r === 3 ? 4.2 : 2.8, 0, r === 3 ? 1.1 : 0.8, c, 0.4 * pulse, TILE.spark); if (r === 3 && Math.random() < dt * 5) fx.p({ x: x + rand(-0.6, 0.6), y: 0.2, z: z + rand(-0.6, 0.6), vy: rand(0.8, 1.6), life: 1, s0: 0.2, s1: 0.04, c: hot(C_.gold, 1.6), tile: TILE.star, add: true, spin: 3 }); }
      if (this.viewer && this.viewer.offer === it) fx.mark(x, z, 2.5 + Math.sin(t * 7) * 0.15, 2.5 + Math.sin(t * 7) * 0.15, 0, [1.4, 1.35, 1.2], 0.8, TILE.ring);
    }
    for (const [id, m] of this.items) if (!live.has(id)) { this.scene.remove(m); this.items.delete(id); }
    // crates and chests
    const n = this.crateN; for (const k in this.crateIM) n[k] = 0; let bn = 0;
    for (const c of w.crates) {
      if (c.gone || !fx.near(c.x, c.z, 4)) continue; const ck = crateKey(c), im = this.crateIM[ck]; if (n[ck] >= im.instanceMatrix.count) continue; const sh = c.shake, y = c.fall > 0 ? c.fall * 5.2 : 0, sp = (c.id * 2.399) % TAU, br = c.kind === 'boomshroom' ? 1 + Math.sin(t * 3 + c.id) * 0.05 : 1;
      _m.compose(_v.set(c.x + Math.sin(t * 70) * sh * 0.07, y, c.z), _q1.setFromEuler(_e.set(Math.sin(t * 55) * sh * 0.1, c.kind === 'boomshroom' ? sp : Math.sin(sp) * 0.4, Math.cos(t * 60) * sh * 0.12)), _v2.set(br * (1 + sh * 0.1), (2 - br) * (1 - sh * 0.12), br * (1 + sh * 0.1))); im.setMatrixAt(n[ck]++, _m);
      if (c.fall > 0) { if (bn < 4) { _m.compose(_v.set(c.x, y, c.z), _q1.setFromEuler(_e.set(0, t * 0.4, Math.sin(t * 2) * 0.05)), _v2.setScalar(1)); this.balloons.setMatrixAt(bn++, _m); } fx.mark(c.x, c.z, 3.4, 3.4, 0, C_.gold, 0.85, TILE.ring); fx.beam(c.x, 0, c.z, 0, 9, 0, 1.6, C_.gold, 0.3, TILE.spark); }
      else if (c.kind === 'golden') { fx.mark(c.x, c.z, 4.4, 4.4, 0, C_.gold, 0.45 + Math.sin(t * 3) * 0.15, TILE.soft); fx.beam(c.x, 0, c.z, 0, 5, 0, 1.4, C_.gold, 0.35, TILE.spark); } else if (c.kind === 'chest') fx.mark(c.x, c.z, 2.6, 2.6, 0, C_.gold, 0.2, TILE.soft); else if (c.kind === 'boomshroom') fx.mark(c.x, c.z, 2.4, 2.4, 0, C_.toxic, 0.24 + Math.sin(t * 3 + c.id) * 0.1, TILE.soft);
    }
    for (const k in n) { this.crateIM[k].count = n[k]; this.crateIM[k].instanceMatrix.needsUpdate = true; } this.balloons.count = bn; this.balloons.instanceMatrix.needsUpdate = true;
  }
  drawPools(dt) {
    for (const p of this.w.pools) {
      if (!this.fx.near(p.x, p.z)) continue; const k = Math.min(1, p.t * 6) * clamp((p.life - p.t) * 1.6, 0, 1), R = p.r * 2.2 * lerp(0.6, 1, k);
      if (p.kind === 'fire') { this.fx.mark(p.x, p.z, R, R, p.id, C_.ink, 0.5 * k, TILE.scorch, false, 0.05); this.fx.mark(p.x, p.z, R * 1.2, R * 1.2, 0, C_.fire, (0.4 + Math.random() * 0.15) * k, TILE.soft); if (Math.random() < dt * 24 * this.fx.detail) this.fx.burst(1, p.x, 0.15, p.z, { v: [0, 0.3], up: [1.2, 2.6], life: [0.28, 0.55], s: [0.4, 0.7], s1: 0.08, c: [hot(C_.fire, 1.6), hot(C_.ember, 1.6)], tile: TILE.smoke, add: true, r: p.r * 0.8, spin: 3 }); }
      else { this.fx.mark(p.x, p.z, R, R, p.id, hexLin('#4fbf2a'), 0.75 * k, TILE.splat, false, 0.06); this.fx.mark(p.x, p.z, R, R, 0, C_.toxic, 0.22 * k, TILE.soft); if (Math.random() < dt * 9) this.fx.burst(1, p.x, 0.1, p.z, { v: [0, 0.2], up: [0.3, 0.9], life: [0.5, 0.9], s: [0.12, 0.3], s1: 0.32, c: C_.toxic, a: 0.8, tile: TILE.bubble, r: p.r * 0.8 }); }
    }
    for (const b of this.w.bolts) if (this.fx.near(b.x, b.z)) { const k = 1 - b.t / b.dur; this.fx.mark(b.x, b.z, b.r * 2, b.r * 2, 0, hot(C_.storm, 1.3), 0.9, TILE.ring); this.fx.mark(b.x, b.z, b.r * 2 * k, b.r * 2 * k, 0, C_.storm, 0.55, TILE.soft); }
  }
  /** Player's ground ring, aim guide and landing previews. */
  drawAim(f, touchAim) {
    if (!f || !f.alive || this.w.over) return; const fx = this.fx, a = Math.atan2(f.ctl.ax - f.x, f.ctl.az - f.z), D = hyp(f.ctl.ax - f.x, f.ctl.az - f.z), w = WEAPONS[f.slot.id], c = [1.1, 1.05, 0.9], ready = f.slot.reload <= 0 && f.slot.cd <= 0;
    fx.mark(f.x, f.z, 1.9, 1.9, 0, hexLin(f.hero.accent), f.invis > 0 ? 0.3 : 0.85, TILE.ring); if (f.airborne) { fx.mark(f.x, f.z, 1.2, 1.2, 0, C_.ink, 0.5, TILE.soft, false); if (f.act.type === 'leap') fx.mark(f.act.x1, f.act.z1, 5.4, 5.4, 0, C_.slime, 0.7, TILE.ring); }
    const line = (len, wd, al) => { const s = 1.1; if (len > s) fx.mark(f.x + Math.sin(a) * (s + len) / 2, f.z + Math.cos(a) * (s + len) / 2, wd, len - s, a + Math.PI, c, al, TILE.streak); };
    if (w.kind === 'lob') { const d = clamp(D, 2.2, w.range), x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; fx.mark(x, z, w.splash * 2, w.splash * 2, 0, C_.ember, touchAim ? 0.6 : 0.34, TILE.ring); fx.mark(x, z, 0.7, 0.7, 0, C_.ember, 0.7, TILE.soft); if (touchAim) line(d, 0.5, 0.3); }
    else if (w.laser) { const h = this.w.map.raycast(f.x, f.z, f.x + Math.sin(a) * w.range, f.z + Math.cos(a) * w.range), len = h ? h.t * w.range : w.range; line(len, 0.22, ready ? 0.7 : 0.25); if (h) fx.mark(f.x + Math.sin(a) * len, f.z + Math.cos(a) * len, 0.5, 0.5, 0, C_.red, 0.8, TILE.soft); }
    else if (touchAim && w.kind !== 'melee') { if (w.pellets > 4) for (const s of [-1, 0, 1]) { const b = a + s * w.spread * 0.75; fx.mark(f.x + Math.sin(b) * (w.range + 1) / 2, f.z + Math.cos(b) * (w.range + 1) / 2, 0.4, w.range - 1, b + Math.PI, c, 0.4, TILE.streak); } else line(w.range, 0.5, 0.42); }
    else if (touchAim) fx.mark(f.x + Math.sin(a) * w.range * 0.5, f.z + Math.cos(a) * w.range * 0.5, w.range, w.range, 0, c, 0.4, TILE.ring);
  }
  update(dt, focus) {
    const w = this.w, fx = this.fx, Z = w.zone; this.t += dt; U.uZone.value.set(Z.x, Z.z, Math.max(0.01, Z.r), damp(U.uZone.value.w, 1, 2, dt)); fx.view.x = focus.x; fx.view.z = focus.z; const v0 = this.viewer;
    if (v0) U.uPush.value.set(v0.x, v0.z, v0.airborne ? 0 : 1);
    for (const v of this.views.values()) { v.update(dt, this, fx.near(v.f.x, v.f.z, 3)); if (v.m.group.visible) this.trails(v, dt); } for (const v of this.decoyViews.values()) { v.update(dt, this, fx.near(v.f.x, v.f.z, 3)); if (v.m.group.visible) this.trails(v, dt); }
    this.drawShots(dt); this.drawLoot(dt); this.drawPools(dt); fx.ambient(dt, w.map, this.wv); this.wv.update(dt, v0 && v0.alive ? v0 : focus); this.dirs = this.dirs.filter(d => (d.t -= dt) > 0); this.lights.follow(focus.x, focus.z);
    if (Z.next && Z.mode !== 'done') { const R = Z.next.r; for (let i = 0, n = Math.round(clamp(R * 1.1, 16, 72)); i < n; i++) { const a = (i + (this.t * 0.25 % 1)) / n * TAU, x = Z.next.x + Math.sin(a) * R, z = Z.next.z + Math.cos(a) * R; if (R > 1 && fx.near(x, z)) fx.mark(x, z, 0.32, TAU * R / n * 0.55, a + Math.PI / 2, [1.1, 1.1, 1.1], 0.55, TILE.spark); } }
    if (Math.random() < dt * 14) { const a = Math.random() * TAU, x = Z.x + Math.sin(a) * Z.r, z = Z.z + Math.cos(a) * Z.r; if (fx.near(x, z)) fx.burst(2, x, 0.2, z, { v: [0.2, 1], up: [1, 4], life: [0.6, 1.2], s: [0.3, 0.6], s1: 0.1, c: hot(C_.storm, 1.3), tile: TILE.soft, add: true }); }
  }
  /** Fighter bars and names on the overlay. */
  drawBars(ov) {
    const P = this.viewer; for (const m of [this.views, this.decoyViews]) for (const v of m.values()) { const f = v.f; if (!v.m.group.visible || v.barK < 0.05) continue; const me = f === P; ov.bar(f, v, me ? '#5fe08a' : f.decoyOf === P ? '#c9a6ff' : '#ff5a4a', me ? null : f.name, v.barK * (me ? 1 : Math.max(0.4, v.fade)), me); }
  }
  destroy() {
    this.off = true; for (const v of this.views.values()) v.destroy(); for (const v of this.decoyViews.values()) v.destroy(); for (const m of this.items.values()) this.scene.remove(m); for (const m of [this.gourds, this.hornets, this.balloons, ...Object.values(this.crateIM || {})]) if (m) { this.scene.remove(m); m.dispose(); } this.itemMat && this.itemMat.dispose(); this.propMat && this.propMat.dispose(); this.fx.clear();
  }
}
const _m = new THREE.Matrix4();
