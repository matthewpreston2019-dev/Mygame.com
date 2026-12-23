// Procedural character animation: gait, aiming, secondary motion on tail/ears, ability and emote poses.
const GAITS = {
  scamper: { stride: 2.5, bob: 0.07, roll: 0.06, lean: 0.2, leg: 0.95, arm: 0.8, lift: 0.1 },
  lumber: { stride: 1.75, bob: 0.08, roll: 0.13, lean: 0.12, leg: 0.7, arm: 0.5, lift: 0.1 },
  stomp: { stride: 1.8, bob: 0.1, roll: 0.07, lean: 0.17, leg: 0.8, arm: 0.6, lift: 0.14 },
  hop: { stride: 1.25, bob: 0.36, roll: 0.0, lean: 0.12, leg: 0.8, arm: 0.5, lift: 0.0, hop: true },
  waddle: { stride: 2.6, bob: 0.05, roll: 0.2, lean: 0.07, leg: 0.7, arm: 0.25, lift: 0.08 },
  sneak: { stride: 2.4, bob: 0.045, roll: 0.05, lean: 0.33, leg: 1.0, arm: 0.6, lift: 0.1 },
  swagger: { stride: 2.0, bob: 0.06, roll: 0.09, lean: 0.12, leg: 0.8, arm: 0.6, lift: 0.1, twist: 0.22 },
};
const _v = new V3(), _v2 = new V3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

class HeroModel {
  constructor(id, skin = 'base') {
    this.id = id; this.art = HERO_ART[id]; this.gait = GAITS[HEROES[id].gait];
    const rig = { ...this.art.rig, hat: OUTFIT[id].hat }, rest = { root: [0, 0, 0] };
    for (const b of BONES) if (b !== 'root') { const r = rig[b] || rig[b.replace(/R$/, 'L')]; rest[b] = /R$/.test(b) && !rig[b] ? [-r[0], r[1], r[2]] : r; }
    this.rest = {}; this.b = {};
    const list = BONES.map(n => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; return b; });
    for (const n of BONES) {
      const p = BONE_PARENT[n], r = rest[n], q = p ? rest[p] : [0, 0, 0];
      this.rest[n] = new V3(r[0] - q[0], r[1] - q[1], r[2] - q[2]);
      this.b[n].position.copy(this.rest[n]);
      if (p) this.b[p].add(this.b[n]);
    }
    this.mat = litMaterial({ flash: true, rim: 0.55 });
    this.mesh = new THREE.SkinnedMesh(heroGeometry(id, skin), this.mat);
    this.group = new THREE.Group(); this.group.add(this.mesh); this.mesh.add(this.b.root);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(list));
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.scale = this.art.size || 1;
    // weapon carried in front of the chest
    this.wmat = litMaterial({ flash: true, rim: 0.4 }); this.wmat.userData.u = this.mat.userData.u;
    this.weapon = new THREE.Mesh(new THREE.BufferGeometry(), this.wmat); this.weapon.castShadow = true; this.weapon.visible = false; this.weapon.frustumCulled = false;
    this.b.chest.add(this.weapon); this.weaponKey = '';
    const sh = this.rest.armL;
    this.gripY = sh.y - 0.12; this.gripZ = 0.34 + Math.abs(sh.x) * 0.45;
    this.armDir = new V3().subVectors(new V3(...this.handRest()), new V3(...rest.armL)); this.armLen = this.armDir.length(); this.armDir.normalize();
    this.t = Math.random() * 10; this.ph = Math.random() * TAU; this.blink = rand(1, 4); this.sq = 0; this.sqv = 0;
    this.tailYaw = 0; this.tailV = 0; this.earV = 0; this.ear = 0; this.lastYaw = 0; this.lx = 0; this.lz = 0; this.mv = 0; this.recoil = 0; this.aimK = 0; this.lookY = 0; this.lookT = 0;
  }
  handRest() { return { ruko: [0.6, 0.7, 0.08], magnus: [0.86, 0.82, 0.1], torva: [0.8, 0.78, 0.1], glib: [0.6, 0.48, 0.16], isolde: [0.6, 0.5, -0.04], thistle: [0.54, 0.58, 0.16], moxie: [0.58, 0.66, 0.08], snagg: [0.7, 0.74, 0.1] }[this.id]; }
  setSkin(skin) { this.mesh.geometry = heroGeometry(this.id, skin); }
  setWeapon(id, rarity = 0) {
    const k = id + rarity; if (k === this.weaponKey) return;
    this.weaponKey = k; this.weaponId = id;
    this.weapon.visible = !!WEAPON_ART[id];
    if (WEAPON_ART[id]) { this.weapon.geometry = weaponGeometry(id, rarity); this.kick(0.12); }
  }
  /** Squash impulse: + stretches, - squashes. */
  kick(v) { this.sqv += v * 14; }
  /** Muzzle position in world space. */
  muzzle(out) { const a = WEAPON_ART[this.weaponId]; return this.weapon.localToWorld(out.set(0, 0.07, a ? a.muzzle : 0.5)); }

  arm(side, tx, ty, tz, k = 1) {
    const b = this.b['arm' + side], r = this.rest['arm' + side], sx = side === 'L' ? 1 : -1;
    _v.set(tx - r.x, ty - r.y, tz - r.z); const d = _v.length(); _v.divideScalar(d);
    _v2.copy(this.armDir); _v2.x *= sx;
    _q1.setFromUnitVectors(_v2, _v); b.quaternion.slerp(_q1, k);
    b.position.copy(r).addScaledVector(_v, Math.max(0, d - this.armLen) * k);
  }

  /**
   * s: { yaw, vx, vz, aim, melee:'claws'|'hammer'|null, swing:0..1|-1, reload:0..1|-1, heal, act, actT:0..1, wade, dance, stun, lookYaw }
   */
  update(dt, s) {
    const b = this.b, R = this.rest, g = this.gait; this.t += dt; const t = this.t;
    for (const n of BONES) { b[n].position.copy(R[n]); b[n].rotation.set(0, 0, 0); b[n].scale.set(1, 1, 1); }

    // velocity in body space
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), sp = hyp(s.vx, s.vz);
    const lx = s.vx * cy - s.vz * sy, lz = s.vx * sy + s.vz * cy, ref = HEROES[this.id].speed;
    this.mv = damp(this.mv, clamp(sp / ref, 0, 1.6), 12, dt);
    if (sp > 0.1) { this.lx = damp(this.lx, lx / sp, 14, dt); this.lz = damp(this.lz, lz / sp, 14, dt); }
    const mv = Math.min(this.mv, 1.25), LX = this.lx, LZ = this.lz;
    const oldPh = this.ph; this.ph += sp * g.stride * dt * (g.hop ? 1.05 : 0.92); const ph = this.ph;
    this.step = Math.floor(ph / Math.PI) !== Math.floor(oldPh / Math.PI) && mv > 0.2;

    // springs: squash, tail, ears
    for (let i = 0, n = Math.ceil(dt * 90), h = dt / n; i < n; i++) { this.sqv += (-this.sq * 190 - this.sqv * 13) * h; this.sq = clamp(this.sq + this.sqv * h, -0.3, 0.3); }
    const yv = dt > 0 ? clamp(angDiff(this.lastYaw, s.yaw) / dt, -14, 14) : 0; this.lastYaw = s.yaw;
    this.tailV += (-yv * 0.09 * 60 - this.tailYaw * 60 - this.tailV * 9) * dt; this.tailYaw = clamp(this.tailYaw + this.tailV * dt, -1.3, 1.3);

    // breathing + gait
    const br = Math.sin(t * 2.2) * 0.02 * (1 - Math.min(mv, 1));
    let bob = 0, sq = this.sq + br;
    if (g.hop) { const h = Math.abs(Math.sin(ph)); bob = h * g.bob * mv; sq += (h - 0.45) * 0.22 * mv; }
    else bob = Math.abs(Math.sin(ph)) * g.bob * mv;
    if (this.step && g.hop) this.earV += 5; else if (this.step) this.earV += 2.2;
    this.earV += (-this.ear * 120 - this.earV * 9) * dt; this.ear += this.earV * dt;

    b.hips.position.y += bob + br * 0.5;
    b.hips.rotation.x = g.lean * LZ * mv; b.hips.rotation.z = -g.lean * 0.8 * LX * mv + Math.sin(ph) * g.roll * mv;
    b.hips.rotation.y = (g.twist || 0) * Math.sin(ph) * mv;
    b.chest.rotation.y = -b.hips.rotation.y * 0.9; b.chest.rotation.z = -Math.sin(ph) * g.roll * 0.6 * mv;
    b.root.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);

    for (const side of [1, -1]) {
      const leg = side > 0 ? b.legL : b.legR, p = g.hop ? ph * 2 : ph + (side > 0 ? 0 : Math.PI), sw = Math.sin(p) * g.leg * mv;
      leg.rotation.x = -sw * LZ - b.hips.rotation.x * 0.8; leg.rotation.z = sw * LX * 0.7 - b.hips.rotation.z;
      leg.position.y += Math.max(0, Math.cos(p)) * g.lift * mv;
    }

    // head: counter-balance, glance around when idle
    this.lookT -= dt; if (this.lookT < 0) { this.lookT = rand(1.2, 3.6); this.lookY = Math.random() < 0.5 ? 0 : rand(-0.55, 0.55); }
    this.look = damp(this.look || 0, (mv < 0.15 && !s.aim ? this.lookY : 0) + (s.lookYaw || 0), 6, dt);
    b.head.rotation.set(-b.hips.rotation.x * 0.7 - 0.09 + Math.sin(t * 2.2 - 0.6) * 0.015, this.look, -b.hips.rotation.z * 0.6 + Math.sin(ph) * 0.03 * mv);
    b.earL.rotation.z = -this.ear * 0.16 + Math.sin(t * 1.7) * 0.02; b.earR.rotation.z = this.ear * 0.16 - Math.sin(t * 1.9) * 0.02;
    b.earL.rotation.x = b.earR.rotation.x = -this.ear * 0.1;
    this.blink -= dt; if (this.blink < 0) this.blink = rand(1.6, 4.8);
    b.eyes.scale.y = this.blink < 0.13 ? 0.12 : s.stun ? 0.35 : 1;
    if (this.id === 'glib' || this.id === 'snagg' || this.id === 'isolde') b.jaw.rotation.x = s.act || s.dance ? 0.32 : Math.max(0, Math.sin(t * 1.3) - 0.93) * 2;

    // tail
    const wag = Math.sin(t * 2.4) * 0.12 + Math.sin(ph) * 0.2 * mv;
    b.tail1.rotation.y = this.tailYaw * 0.5 + wag; b.tail2.rotation.y = this.tailYaw * 0.6 + Math.sin(t * 2.4 - 0.8) * 0.14 + Math.sin(ph - 0.7) * 0.2 * mv; b.tail3.rotation.y = this.tailYaw * 0.7 + Math.sin(t * 2.4 - 1.6) * 0.18 + Math.sin(ph - 1.4) * 0.22 * mv;
    b.tail1.rotation.x = 0.2 * mv + Math.sin(t * 1.6) * 0.04;

    // floppy hats and pom-poms trail behind the head
    const hk = Math.min(dt, 0.05); this.hx = this.hx || 0; this.hz = this.hz || 0; this.hvx = (this.hvx || 0) + (-this.hx * 95 - (this.hvx || 0) * 8 - sp * 5.5 * LZ - this.sqv * 6) * hk; this.hvz = (this.hvz || 0) + (-this.hz * 95 - (this.hvz || 0) * 8 + yv * 7 + sp * 4 * LX) * hk; this.hx = clamp(this.hx + this.hvx * hk, -0.55, 0.55); this.hz = clamp(this.hz + this.hvz * hk, -0.55, 0.55);
    b.hat.rotation.set(this.hx + Math.sin(ph * 2) * 0.09 * mv, 0, this.hz + Math.sin(t * 1.9) * 0.05);

    // arms + weapon
    this.recoil = damp(this.recoil, 0, 13, dt); const rc = this.recoil;
    const W = this.weapon, held = this.weapon.visible, relax = s.aim ? 0 : 1; this.aimK = damp(this.aimK, relax, 10, dt); const rel = this.aimK;
    const armS = Math.sin(ph) * g.arm * mv;
    if (held && this.weaponId !== 'hammer') {
      const wob = Math.sin(t * 2.2) * 0.012 + Math.abs(Math.sin(ph)) * 0.03 * mv;
      W.position.set(-0.1, this.gripY + wob - rel * 0.05, this.gripZ - rc * 0.24);
      W.rotation.set(rel * 0.28 - rc * 0.5, rel * 0.35, rel * 0.1);
      if (s.reload >= 0) { const k = Math.sin(Math.min(1, s.reload) * Math.PI); W.rotation.x = 0.55 * k; W.rotation.z = 0.55 * k + Math.sin(t * 22) * 0.05 * k; W.position.y += 0.05 * k; }
      if (s.heal) { W.position.y -= 0.12; W.rotation.x = 0.9; }
      const g2 = WEAPON_ART[this.weaponId].grip2;
      _v2.set(0, -0.08, 0.0).applyEuler(W.rotation).add(W.position); this.arm('R', _v2.x, _v2.y, _v2.z);
      const tz = s.reload >= 0 ? 0.12 + 0.2 * Math.abs(Math.sin(s.reload * 9)) : g2[2];
      _v2.set(g2[0] + 0.03, g2[1] - 0.05, tz).applyEuler(W.rotation).add(W.position); this.arm('L', _v2.x, _v2.y, _v2.z);
      b.chest.rotation.x -= rc * 0.22; b.chest.rotation.y += 0.12;
      b.head.rotation.x -= rc * 0.12;
    } else if (held) {   // hammer
      const sw = s.swing;
      let ang = 1.15 + Math.sin(ph) * 0.12 * mv, pitch = -0.75, tw = 0.3;
      if (sw >= 0) { const w = 0.3; if (sw < w) { const k = smooth(0, 1, sw / w); ang = lerp(1.15, 2.0, k); pitch = lerp(-0.75, -0.35, k); tw = lerp(0.3, 0.9, k); } else { const k = 1 - (1 - (sw - w) / (1 - w)) ** 3; ang = lerp(2.0, -1.5, k); pitch = lerp(-0.35, 0.05, k); tw = lerp(0.9, -0.8, k); } }
      W.position.set(Math.sin(-ang) * 0.3 * -1 * -1, this.gripY + 0.02, this.gripZ * 0.75); W.position.x = -Math.sin(ang) * 0.28;
      W.rotation.set(0, 0, 0); W.rotation.order = 'YXZ'; W.rotation.y = -ang; W.rotation.x = pitch;
      b.chest.rotation.y -= tw * 0.6; b.hips.rotation.y -= tw * 0.25;
      this.arm('R', W.position.x, W.position.y - 0.03, W.position.z);
      _v2.set(0, 0, 0.26).applyEuler(W.rotation).add(W.position); this.arm('L', _v2.x, _v2.y, _v2.z);
    } else {   // bare claws
      b.armL.rotation.x = armS; b.armR.rotation.x = -armS; b.armL.rotation.z = 0.12 * mv; b.armR.rotation.z = -0.12 * mv;
      if (s.swing >= 0) {
        const k = 1 - (1 - s.swing) ** 3, right = s.swingN % 2 === 0, a = right ? 'R' : 'L', q = right ? 1 : -1;
        const ang = lerp(1.9, -1.1, k) * q, reach = this.armLen * 1.5;
        this.arm(a, -Math.sin(ang) * reach, this.gripY + lerp(0.35, -0.1, k), Math.cos(ang) * reach * 0.9 + 0.1);
        b.chest.rotation.y = lerp(-0.7, 0.75, k) * q; b.hips.rotation.y += lerp(-0.3, 0.3, k) * q; b.head.rotation.y -= b.chest.rotation.y * 0.8;
      } else if (this.id === 'isolde') { b.armL.rotation.z = 0.05 + Math.abs(Math.sin(ph)) * 0.25 * mv; b.armR.rotation.z = -b.armL.rotation.z; }
    }
    if (s.heal) { const k = 0.5 + 0.5 * Math.sin(t * 9); this.arm('L', 0.05, this.gripY + 0.24 + k * 0.05, this.gripZ + 0.02); b.head.rotation.x += 0.12 * k; b.jaw.rotation.x = 0.25 * k; }
    if (s.stun) { b.head.rotation.z += Math.sin(t * 14) * 0.18; b.hips.rotation.z += Math.sin(t * 11) * 0.08; }
    if (s.idle && !s.dance && mv < 0.15) this.fidget(dt, t); else this.fidT = 0;
    if (s.act) this.pose(s.act, s.actT, t);
    if (s.sad) this.mope(t);
    if (s.dance) this.dance(t);
    if (s.wade) b.root.position.y -= s.wade;
    if (s.fall !== undefined) { const k = 1 - (1 - clamp(s.fall, 0, 1)) ** 3; b.root.rotation.x = -k * 1.45; b.root.position.y += Math.sin(Math.min(1, s.fall) * Math.PI) * 0.55 + k * 0.16; b.eyes.scale.y = 0.12; b.armL.rotation.set(0, 0, 0.7 * k); b.armR.rotation.set(0, 0, -0.7 * k); b.legL.rotation.x = -0.5 * k; b.legR.rotation.x = -0.25 * k; }
    this.group.rotation.y = s.yaw;
    this.group.scale.setScalar(this.scale * (s.scale || 1));
  }

  pose(act, k, t) {
    const b = this.b, a = Math.sin(Math.min(k, 1) * Math.PI);
    switch (act) {
      case 'dash': b.hips.rotation.x = 0.4 + k * TAU; b.hips.position.y += 0.12 + a * 0.25; b.root.scale.z *= 1.15; b.armL.rotation.set(-1.2, 0, 0); b.armR.rotation.set(-1.2, 0, 0); break;
      case 'slam': {
        const up = k < 0.55 ? smooth(0, 0.45, k) : 0, dn = k >= 0.55 ? 1 - (k - 0.55) / 0.45 : 0;
        b.hips.position.y += up * 1.1; b.hips.rotation.x = up * -0.35 + dn * 0.65; const y = up ? 1.0 : -0.35;
        this.arm('L', 0.3, this.gripY + y * 0.8, up ? 0.1 : 0.65); this.arm('R', -0.3, this.gripY + y * 0.8, up ? 0.1 : 0.65); this.weapon.position.y += up * 0.6; b.root.scale.y *= 1 - dn * 0.2; break;
      }
      case 'charge': b.hips.rotation.x = 0.62; b.head.rotation.x = 0.35; b.hips.position.y += Math.abs(Math.sin(t * 22)) * 0.1; for (const [l, q] of [[b.legL, 0], [b.legR, Math.PI]]) l.rotation.x = Math.sin(t * 22 + q) * 1.1 - 0.4; b.armL.rotation.set(1.0, 0, 0.2); b.armR.rotation.set(1.0, 0, -0.2); break;
      case 'leap': b.hips.rotation.x = lerp(-0.4, 0.5, k); b.root.scale.y *= 1 + a * 0.22; b.legL.rotation.set(1.0 * a, 0, -0.35 * a); b.legR.rotation.set(1.0 * a, 0, 0.35 * a); b.armL.rotation.set(0, 0, 1.2 * a); b.armR.rotation.set(0, 0, -1.2 * a); break;
      case 'fly': { const f = Math.sin(t * 15); b.hips.rotation.x = 0.45; b.head.rotation.x = -0.4; b.armL.rotation.set(0, 0, 1.25 + f * 0.8); b.armR.rotation.set(0, 0, -1.25 - f * 0.8); b.hips.position.y += -f * 0.09; b.legL.rotation.x = b.legR.rotation.x = 0.9; break; }
      case 'quills': b.hips.rotation.y += k * TAU * 2; b.hips.rotation.x = 0.55 * a; b.head.rotation.x = 0.6 * a; b.root.scale.multiplyScalar(1 + 0.2 * a); break;
      case 'vanish': b.hips.rotation.y += k * TAU; b.root.scale.y *= 1 - 0.3 * a; break;
      case 'roll': b.hips.rotation.order = 'XYZ'; b.hips.rotation.set(1.35, k * TAU * 3, 0); b.hips.position.y += 0.1; this.arm('L', 0.2, this.gripY + 0.5, 0.3); this.arm('R', -0.2, this.gripY + 0.5, 0.3); b.jaw.rotation.x = 0.7; break;
    }
  }
  /** Menu idles: every few seconds a shiver, a catch of a snowflake on the tongue, a wave or a stretch, each eased in and out. */
  fidget(dt, t) {
    const b = this.b, y = this.gripY; this.fidT = (this.fidT || 0) + dt; if (this.fidN === undefined) this.fidN = HERO_IDS.indexOf(this.id); const P = 5.2, L0 = 2.7; if (this.fidT > P) { this.fidT = 0; this.fidN++; } const u = (this.fidT - (P - L0)) / L0; if (u <= 0) return;
    const a = smooth(0, 0.2, u) * (1 - smooth(0.78, 1, u)), k = this.fidN % 4, gun = this.weapon.visible;
    if (k === 0) { const j = Math.sin(t * 46) * 0.028 * a; b.root.position.x += j * 0.5; b.chest.rotation.z += j * 1.6; b.head.rotation.z -= j * 1.2; b.root.scale.y *= 1 - 0.05 * a; b.head.position.y -= 0.045 * a; if (!gun) { this.arm('L', -0.12, y + 0.02 + j, this.gripZ, a); this.arm('R', 0.12, y - 0.06 - j, this.gripZ, a); } }
    if (k === 1) { b.head.rotation.x -= 0.52 * a; b.head.rotation.y *= 1 - a; b.chest.rotation.x -= 0.1 * a; b.jaw.rotation.x = 0.5 * a; b.hips.rotation.z += Math.sin(t * 2.6) * 0.05 * a; b.eyes.scale.y *= 1 - 0.3 * a; }
    if (k === 2) { const w = Math.sin(t * 11) * 0.16; this.arm('L', 0.42 + w * a, y + 0.78, 0.18, a); b.head.rotation.z += 0.14 * a; b.hips.rotation.z -= 0.06 * a; b.hips.position.y += Math.abs(Math.sin(t * 5.5)) * 0.03 * a; }
    if (k === 3) { const h = Math.abs(Math.sin(u * Math.PI * 3)) * a; b.hips.position.y += h * 0.26; b.root.scale.y *= 1 + (h - 0.4) * 0.1 * a; this.hvx -= h * 0.6; b.head.rotation.x -= 0.12 * a; if (!gun) { this.arm('L', 0.55, y + 0.4 + h * 0.3, 0.1, a); this.arm('R', -0.55, y + 0.4 + h * 0.3, 0.1, a); } }
  }
  /** Beaten: sits heavy, head down, the occasional sigh. */
  mope(t) { const b = this.b, sigh = Math.max(0, Math.sin(t * 1.15)) ** 3, y = this.gripY; this.weapon.visible = false; b.hips.rotation.x = 0.16; b.chest.rotation.x += 0.2 - sigh * 0.12; b.chest.scale.y *= 1 + sigh * 0.05; b.head.rotation.x = 0.42 - sigh * 0.1; b.head.rotation.z = Math.sin(t * 0.7) * 0.07; b.head.rotation.y = Math.sin(t * 0.5) * 0.12; b.eyes.scale.y *= 0.55; b.root.scale.y *= 0.95; b.armL.rotation.set(0.18, 0, -0.1); b.armR.rotation.set(0.18, 0, 0.1); b.earL.rotation.z -= 0.35; b.earR.rotation.z += 0.35; b.hat.rotation.x += 0.3; void y; }
  dance(t) {
    const b = this.b, beat = t * 7.2, hop = Math.abs(Math.sin(beat)), st = HERO_IDS.indexOf(this.id) % 8, y = this.gripY;
    this.weapon.visible = false;
    b.hips.position.y += hop * (st === 1 ? 0.12 : 0.24); b.root.scale.y *= 0.94 + hop * 0.1;
    if (st === 0) { this.arm('L', 0.45, y + 0.6 + hop * 0.1, 0.1); this.arm('R', -0.45, y + 0.6 + hop * 0.1, 0.1); b.hips.rotation.z = Math.sin(beat) * 0.16; b.head.rotation.z = -Math.sin(beat) * 0.2; }
    if (st === 1) { const k = Math.sin(beat * 0.5); this.arm('L', 0.4 + k * 0.2, y + 0.1 + k * 0.4, 0.4); this.arm('R', -0.4 + k * 0.2, y + 0.1 - k * 0.4, 0.4); b.hips.rotation.y = k * 0.5; b.head.rotation.z = k * 0.15; }
    if (st === 2) { b.hips.rotation.y = beat * 0.55; this.arm('L', 0.6, y + 0.35, 0); this.arm('R', -0.6, y + 0.35, 0); }
    if (st === 3) { const k = Math.sin(beat); this.arm(k > 0 ? 'L' : 'R', k > 0 ? 0.25 : -0.25, y + 0.75, 0.2); this.arm(k > 0 ? 'R' : 'L', k > 0 ? -0.35 : 0.35, y - 0.05, 0.3); b.hips.rotation.z = k * 0.13; b.legL.rotation.x = -Math.max(0, k) * 0.7; b.legR.rotation.x = -Math.max(0, -k) * 0.7; }
    if (st === 4) { const k = beat * 0.42, g = 0.5 + 0.5 * Math.sin(k * 0.5); b.hips.position.y += 0.05 - hop * 0.2; b.hips.rotation.y = k * (0.6 + g); b.hips.rotation.x = 0.12 + 0.1 * Math.sin(k); this.arm('L', 0.72, y + 0.2 + g * 0.55, 0); this.arm('R', -0.72, y + 0.2 + g * 0.55, 0); b.legR.rotation.x = 0.75 * g; }   // skater's spin
    if (st === 5) { const k = Math.sin(beat), s2 = Math.sin(beat * 0.5); this.arm('L', 0.12 + 0.3 * Math.max(0, -k), y + 0.62, 0.34); this.arm('R', -0.12 - 0.3 * Math.max(0, -k), y + 0.62, 0.34); b.hips.position.y += hop * 0.1; b.hips.rotation.z = s2 * 0.2; b.head.rotation.z = s2 * -0.24; b.legL.rotation.z = Math.max(0, s2) * 0.4; b.legR.rotation.z = Math.min(0, s2) * 0.4; }   // clap and kick
    if (st === 6) { const k = Math.sin(beat * 0.5), q = beat * 1.0; this.arm('L', 0.3 + Math.cos(q) * 0.14, y + 0.3 + Math.sin(q) * 0.2, 0.42); this.arm('R', -0.3 - Math.cos(q + 1.6) * 0.14, y + 0.3 + Math.sin(q + 1.6) * 0.2, 0.42); b.hips.rotation.y = k * 0.75; b.chest.rotation.y = -k * 0.5; b.head.rotation.x = 0.1 + hop * 0.12; b.tail1.rotation.y += k * 0.5; }   // sleigh-reins shuffle
    if (st === 7) { const k = Math.sin(beat * 0.5); this.arm('L', 0.62, y + 0.12 + k * 0.62, 0.14); this.arm('R', -0.62, y + 0.12 - k * 0.62, 0.14); b.hips.rotation.z = -k * 0.24; b.head.rotation.x = -0.2 - hop * 0.12; b.jaw.rotation.x = 0.28 + hop * 0.26; b.legL.rotation.x = -Math.max(0, k) * 0.9; b.legR.rotation.x = -Math.max(0, -k) * 0.9; }   // stomp and roar
  }
}
