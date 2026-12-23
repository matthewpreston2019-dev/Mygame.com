// Keyboard, mouse and touch all end up as the same control record the bots use.
class Input {
  constructor(game) {
    this.g = game; this.keys = new Set(); this.mx = innerWidth / 2; this.my = innerHeight / 2; this.down = false; this.q = {}; this.touch = matchMedia('(pointer: coarse)').matches; this.move = null; this.fire = null; this.abil = null; this.shot = null; this.hold = 0; this.aimDir = null; this.wheel = 0;
    const on = (t, e, fn, o) => t.addEventListener(e, fn, o), $ = id => document.getElementById(id); this.el = { stick: $('stick'), fire: $('fire'), zone: $('stickzone'), abil: $('btnAbility') };
    on(window, 'keydown', e => this.key(e, true)); on(window, 'keyup', e => this.key(e, false)); on(window, 'blur', () => this.release());
    on(window, 'pointerdown', e => { this.setTouch(e.pointerType === 'touch'); this.g.audio.unlock(); }, true); on(window, 'pointermove', e => { if (e.pointerType !== 'touch') { this.mx = e.clientX; this.my = e.clientY; if (this.touch && (e.movementX || e.movementY)) this.setTouch(false); } });
    const gl = $('gl'); on(gl, 'pointerdown', e => { if (e.pointerType === 'touch' || !this.g.playing) return; if (e.button === 0) this.down = true; if (e.button === 2) this.q.ability = true; }); on(window, 'pointerup', e => { if (e.pointerType !== 'touch' && e.button === 0) this.down = false; });
    on(window, 'contextmenu', e => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }); on(gl, 'wheel', e => { if (!this.g.playing) return; e.preventDefault(); this.wheel += e.deltaY; if (Math.abs(this.wheel) > 40) { this.q.cycle = Math.sign(this.wheel); this.wheel = 0; } }, { passive: false });
    this.sticks(on); document.body.classList.toggle('touch', this.touch);
  }
  setTouch(v) { if (this.touch === v) return; this.touch = v; document.body.classList.toggle('touch', v); this.release(); }
  release() { this.keys.clear(); this.down = false; this.move = this.fire = this.abil = null; this.aimDir = null; this.paint(); }
  key(e, on) {
    if (e.target instanceof HTMLInputElement && e.target.type === 'text') return; const c = e.code, g = this.g; if (on) g.audio.unlock();
    if (c === 'Escape' && on && !e.repeat) { g.escape(); return; } if (c === 'F3' && on) { e.preventDefault(); if (!e.repeat) { const S = g.save.settings; S.perf = !S.perf; g.applySettings(); Save.write(); } return; } if (c === 'KeyN' && on && !e.repeat) { g.toggleMute(); return; } if (!g.playing) { this.keys.delete(c); return; }
    if (/^(Arrow|Space|Tab)/.test(c)) e.preventDefault(); if (!on) { this.keys.delete(c); return; } if (e.repeat) return; this.keys.add(c); if (this.touch) this.setTouch(false), this.keys.add(c);
    const map = { Space: 'ability', KeyR: 'reload', KeyQ: 'heal', KeyF: 'heal', KeyE: 'pickup' }; if (map[c]) this.q[map[c]] = true; if (/^Digit[123]$/.test(c)) this.q.slot = +c[5] - 1; if (c === 'KeyM' || c === 'Tab') g.hud.bigMap();
  }
  sticks(on) {
    const { zone, fire, abil, stick } = this.el, R = 58, start = (e, o = {}) => ({ id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, m: 0, t: performance.now(), ...o }), track = (s, e) => { let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const l = hyp(dx, dy); if (s.follow && l > R) { s.x0 += dx * (1 - R / l); s.y0 += dy * (1 - R / l); dx = e.clientX - s.x0; dy = e.clientY - s.y0; } const k = Math.min(1, R / (l || 1)); s.dx = dx * k / R; s.dy = dy * k / R; s.m = hyp(s.dx, s.dy); if (s.m > 0.28) s.dragged = true; };
    on(zone, 'pointerdown', e => { if (e.pointerType !== 'touch' && !this.touch) return; e.preventDefault(); if (e.clientX < innerWidth * 0.46) { if (!this.move) this.move = start(e, { follow: true }); } else if (!this.fire) this.fire = start(e); zone.setPointerCapture(e.pointerId); this.paint(); });
    on(fire, 'pointerdown', e => { e.preventDefault(); if (this.fire) return; const b = fire.getBoundingClientRect(); this.fire = start(e, { x0: b.left + b.width / 2, y0: b.top + b.height / 2 }); track(this.fire, e); this.fire.dragged = false; fire.setPointerCapture(e.pointerId); this.paint(); });
    on(abil, 'pointerdown', e => { e.preventDefault(); this.abil = start(e); abil.setPointerCapture(e.pointerId); });
    const move = e => { for (const s of [this.move, this.fire, this.abil]) if (s && s.id === e.pointerId) track(s, e); this.paint(); };
    const up = e => {
      if (this.move && this.move.id === e.pointerId) this.move = null;
      if (this.fire && this.fire.id === e.pointerId) { const s = this.fire; this.fire = null; if (e.type === 'pointerup') { if (s.dragged && s.m > 0.28) this.shot = { dx: s.dx, dy: s.dy, m: s.m, t: 0.16, aimed: true }; else if (!s.dragged) this.shot = { t: 0.16 }; } }
      if (this.abil && this.abil.id === e.pointerId) { const s = this.abil; this.abil = null; if (e.type === 'pointerup') { this.q.ability = true; this.hold = 0.14; this.aimDir = s.dragged && s.m > 0.28 ? { dx: s.dx, dy: s.dy, m: s.m } : 'auto'; } }
      this.paint();
    };
    for (const el of [zone, fire, abil]) { on(el, 'pointermove', move); on(el, 'pointerup', up); on(el, 'pointercancel', up); } this.knob = [stick.firstElementChild, fire.firstElementChild];
  }
  paint() {
    const { stick, fire } = this.el, m = this.move, f = this.fire; stick.classList.toggle('on', !!m); stick.style.left = m ? m.x0 + 'px' : ''; stick.style.top = m ? m.y0 + 'px' : ''; if (!this.knob) return;
    this.knob[0].style.transform = m ? `translate(${m.dx * 42}px,${m.dy * 42}px)` : ''; this.knob[1].style.transform = f ? `translate(${f.dx * 38}px,${f.dy * 38}px)` : '';
  }
  /** Mouse position on the plane bullets travel in. */
  ground(cam, y = 0.95) { const v = _v.set(this.mx / innerWidth * 2 - 1, 1 - this.my / innerHeight * 2, 0.5).unproject(cam).sub(cam.position), k = (y - cam.position.y) / (v.y < -0.01 ? v.y : -0.01); return { x: cam.position.x + v.x * k, z: cam.position.z + v.z * k }; }
  autoTarget(f, range) {
    let best = null, bs = 1e9; const w = f.world; for (const t of w.targets()) { if (t === f || !t.alive || t.decoyOf === f || t.untouchable || !w.sees(f, t)) continue; const d = dist(f, t); if (d > range) continue; const s = d + (w.map.los(f, t) ? 0 : 9); if (s < bs) { bs = s; best = t; } }
    if (!best && range > 0) for (const c of w.crates) { const d = dist(f, c); if (!c.gone && c.fall <= 0 && c.kind !== 'boomshroom' && d < 5.5 && d < bs) { bs = d; best = c; } } return best;
  }
  lead(f, t, w) { const k = w.speed ? dist(f, t) / w.speed : w.kind === 'lob' ? w.flight * 0.8 : 0; return { x: t.x + (t.vx || 0) * k * 0.85, z: t.z + (t.vz || 0) * k * 0.85 }; }
  /** Called every frame while the player is alive. */
  apply(f, cam, dt) {
    const c = f.ctl, K = this.keys, q = this.q, has = (...a) => a.some(k => K.has(k)), w = WEAPONS[f.slot.id]; let mx = 0, mz = 0; c.fire = false; this.guide = false;
    if (this.move) { const s = this.move, k = s.m < 0.16 ? 0 : Math.min(1, s.m * 1.25); mx = s.dx / (s.m || 1) * k; mz = s.dy / (s.m || 1) * k; } else { mx = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0); mz = (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0); } c.mx = mx; c.mz = mz;
    if (!this.touch) { const p = this.ground(cam); c.ax = p.x; c.az = p.z; if (hyp(p.x - f.x, p.z - f.z) < 0.4) { c.ax = f.x + Math.sin(f.yaw); c.az = f.z + Math.cos(f.yaw); } c.fire = this.down; }
    else {
      const range = w.range * 1.08 + 0.6, precise = w.laser || w.kind === 'lob', aim = (dx, dy, m) => { const l = hyp(dx, dy) || 1, R = w.kind === 'lob' ? w.range * smooth(0.2, 1, m) + 1.5 : 9; let a = Math.atan2(dx / l, dy / l), r = R; if (this.g.save.settings.aimAssist && w.kind !== 'lob') { let bd = 0.2, bt = null; for (const t of f.world.targets()) { if (t === f || !t.alive || t.decoyOf === f || !f.world.sees(f, t) || dist(f, t) > range) continue; const p = this.lead(f, t, w), o = Math.abs(angDiff(a, Math.atan2(p.x - f.x, p.z - f.z))); if (o < bd) { bd = o; bt = p; } } if (bt) { a = lerp(a, a + angDiff(a, Math.atan2(bt.x - f.x, bt.z - f.z)), 0.8); r = dist(f, bt); } } c.ax = f.x + Math.sin(a) * r; c.az = f.z + Math.cos(a) * r; };
      const auto = R => { const t = this.autoTarget(f, R); if (t) { const p = this.lead(f, t, w); c.ax = p.x; c.az = p.z; return true; } return false; };
      if (this.hold > 0 && this.aimDir) { this.hold -= dt; const s = this.aimDir; if (s === 'auto') { if (!auto(11)) { const a = mx || mz ? Math.atan2(mx, mz) : f.yaw; c.ax = f.x + Math.sin(a) * 7; c.az = f.z + Math.cos(a) * 7; } } else { const l = s.m || 1; c.ax = f.x + s.dx / l * (2.5 + s.m * 7); c.az = f.z + s.dy / l * (2.5 + s.m * 7); } if (this.hold <= 0) this.aimDir = null; }
      else if (this.abil && this.abil.m > 0.28) { const s = this.abil; c.ax = f.x + s.dx / s.m * (2.5 + s.m * 7); c.az = f.z + s.dy / s.m * (2.5 + s.m * 7); this.guide = true; }
      else if (this.fire && this.fire.m > 0.28) { aim(this.fire.dx, this.fire.dy, this.fire.m); c.fire = !precise; this.guide = true; }
      else if (this.fire && !this.fire.dragged && performance.now() - this.fire.t > 190) c.fire = auto(range) || !w.mag;
      else if (this.shot && !q.heal) { const s = this.shot; if (s.aimed) { aim(s.dx, s.dy, s.m); c.fire = precise; } else { auto(range) || (c.ax = f.x + Math.sin(f.yaw) * 6, c.az = f.z + Math.cos(f.yaw) * 6); c.fire = true; } if ((s.t -= dt) <= 0) this.shot = null; }
      else if (mx || mz) { const a = Math.atan2(mx, mz); c.ax = f.x + Math.sin(a) * 6; c.az = f.z + Math.cos(a) * 6; }
    }
    if (q.ability) c.ability = true; if (q.reload) c.reload = true; if (q.heal) { c.heal = true; this.shot = null; } if (q.pickup) c.pickup = true; if (q.slot !== undefined) c.slot = q.slot;
    if (q.cycle) { const have = [0, 1, 2].filter(i => i === 2 || f.slots[i]), i = have.indexOf(f.cur); c.slot = have[(Math.max(0, i) + q.cycle + have.length) % have.length]; } this.q = {};
  }
}
