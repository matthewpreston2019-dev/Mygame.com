// Ties everything together: boot, state machine, camera, match flow, rewards and the frame loop.
const CAM = { y: 21, z: 15.5, fov: 33 };
/** The simulation always advances in equal ticks; drawing blends between the last two, so physics never depends on the frame rate. */
const STEP = 1 / 120;
const MENU_GUN = { ruko: 'scatter', magnus: 'hammer', torva: 'hammer', glib: 'gourd', isolde: 'longfang', thistle: 'hive', moxie: 'rattle', snagg: 'scatter' };
const ABILITY_POSE = { ruko: 'dash', magnus: 'slam', torva: 'charge', glib: 'leap', isolde: 'fly', thistle: 'quills', moxie: 'vanish', snagg: 'roll' };
const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 80); });
const wait = ms => new Promise(r => setTimeout(r, ms));

class Game {
  constructor() {
    const $ = id => document.getElementById(id); this.save = Save.load(); this.state = 'loading'; this.paused = false; this.busy = true; this.loadEl = $('loading'); this.gl = $('gl');
    this.stage = new Stage(this.gl); this.ov = new Overlay($('ov')); this.audio = new AudioEngine(this.save.settings); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(CAM.fov, 1, 1, 260);
    this.thumbs = new Thumbs(this.stage); this.input = new Input(this); this.hud = new Hud(this); this.menus = new Menus(this); this.focus = { x: 0, z: 0 }; this.kickX = this.kickZ = 0; this.close = 0; this.orbit = 0; this.slowT = this.deathSlow = 0; this.acc = 0; this.shift = { x: 0, y: 0 }; this.ft = 1 / 60; this.govT = 0; this.drops = 0; this.last = 0; this.par = { x: 0, y: 0 };
    addEventListener('resize', () => this.resize()); addEventListener('blur', () => { if (!this.input.touch) this.pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.audio.suspend(); } else this.audio.unlock(); });
    this.gl.addEventListener('pointerdown', e => { if (this.state === 'menu') this.drag = { id: e.pointerId, x: e.clientX, yaw: this.heroYaw }; }); addEventListener('pointermove', e => { if (this.drag && e.pointerId === this.drag.id) this.heroYaw = this.drag.yaw + (e.clientX - this.drag.x) * 0.012; }); addEventListener('pointerup', () => { this.drag = null; });
    this.pacer = new Pacer(now => this.frame(now)); this.perf = new Perf(this);
  }
  get playing() { return (this.state === 'play' || this.state === 'count') && !this.paused; }

  // ---- loading ------------------------------------------------------------------------------------------
  bar(k) { document.getElementById('loadbar').style.transform = `translateX(${((k - 1) * 100).toFixed(1)}%)`; }
  tip() { document.getElementById('tip').textContent = pick(TIPS); }
  /** Runs a build generator in slices so the loading screen keeps animating. */
  async run(gen, a, b) { let t = performance.now(); for (const k of gen) if (performance.now() - t > 14) { this.bar(lerp(a, b, k)); await nextFrame(); t = performance.now(); } this.bar(b); }
  async boot() {
    festiveUI(); this.tip(); this.bar(0.02); await Save.sync(); try { await Promise.all([document.fonts.load('20px "Rammetto One"'), document.fonts.load('800 16px Figtree')]); } catch { /* system fonts will do */ } hangLogo(); await nextFrame();
    const s = this.save; if (!HEROES[s.hero] || !s.unlocked.includes(s.hero)) s.hero = 'ruko'; const order = HERO_IDS.map(id => [id, 'base']), mine = [s.hero, this.menus.skinOf(s.hero)]; for (const id of HERO_IDS) for (const k of HEROES[id].skins) if (k.id !== 'base') order.push([id, k.id]); order.sort((a, b) => (b[0] === mine[0] && b[1] === mine[1]) - (a[0] === mine[0] && a[1] === mine[1])); HeroLab.start(order);
    this.applyQuality(); this.applySettings(); await this.newArena(0.05, 0.72);
    const bases = () => HERO_IDS.filter(id => HeroLab.ready(id)).length; while (bases() < HERO_IDS.length || !HeroLab.ready(...mine)) { if (HeroLab.failed) HeroLab.sculptOne(true) || heroGeometry(...mine); this.bar(0.72 + 0.2 * bases() / HERO_IDS.length); await nextFrame(); }
    for (const id of HERO_IDS) { this.thumbs.hero(id); await nextFrame(); } this.thumbs.hero(...mine); for (const id of [...GUN_IDS, 'claws']) this.thumbs.weapon(id, 0); for (const k of ['honey', 'armor', 'shard']) this.thumbs.pickup(k); this.bar(0.97);
    HeroLab.listeners.push(() => { if (this.want && HeroLab.ready(...this.want)) { const w = this.want; this.want = null; this.showHero(w[0], w[1]); } }); this.state = 'menu'; this.arena.mood(1); this.menus.show('menu'); this.audio.music('menu'); this.resize(); this.last = performance.now(); this.pacer.start(); await nextFrame(); await nextFrame(); this.bar(1); await wait(160); this.uncover(); this.busy = false; setTimeout(() => Band.load(), 400);
  }
  async newArena(a, b) { if (this.arena) this.arena.destroy(); this.arena = null; await nextFrame(); const seed = this.seed || 1 + Math.floor(Math.random() * 1e6); this.arena = new Arena(this.stage, this.scene, seed); this.arenaUsed = false; this.applySettings(); await this.run(this.arena.build(), a, b); }
  async cover(quick = true) { this.tip(); this.bar(0); this.loadEl.classList.toggle('quick', quick); this.loadEl.classList.remove('done'); await wait(quick ? 420 : 560); }
  uncover() { this.loadEl.classList.add('done'); }
  applyQuality() { this.drops = 0; const again = this.stage.configure(this.save.settings); if (this.arena) { this.arena.fx.detail = this.stage.fx; this.arena.lights.apply(this.stage); } this.pacer.set(this.save.settings); this.resize(); this.perf.quiet = 30; return again; }
  applySettings() { const s = this.save.settings; if (this.arena) this.arena.fx.shakeK = s.shake; if (this.view) this.view.numbers = s.numbers; this.perf.apply(s); }
  /** Regrows the island after a change of graphics quality in the menu. */
  async rebuild() { if (this.busy) return; this.busy = true; await this.cover(); this.building = true; await this.newArena(0.02, 0.96); this.arena.mood(1); this.building = false; this.last = performance.now(); await nextFrame(); await nextFrame(); this.bar(1); this.uncover(); this.busy = false; }
  toggleMute() { const s = this.save.settings; s.muted = !s.muted; this.audio.applyVolumes(); Save.write(); this.menus.muteIcon(); if (this.playing) this.hud.banner(s.muted ? 'Sound off' : 'Sound on', '', 0.8); }
  resize() { this.stage.resize(); this.cam.aspect = this.stage.aspect; this.ov.resize(this.stage.w, this.stage.h, devicePixelRatio || 1); const a = this.stage.aspect; this.zoom = clamp(1.32 / Math.min(1.32, a), 1, 1.42); this.viewR = clamp(9.2 * Math.max(a, 1.05) * this.zoom + 4, 16, 27); this.input.paint(); }
  /** Automatic quality only: trims the render scale when the graphics card cannot keep 60 FPS, and carefully restores it. */
  governor(dt) {
    if (this.save.settings.quality !== 'auto' || document.hidden) return; this.ft = lerp(this.ft, dt, 0.06); this.govT += dt; if (this.govT < 1.4) return; const S = this.stage, goal = Math.min(60, this.pacer.limit || 60);
    if (this.ft > 1 / (goal * 0.8)) { this.govT = 0; if (S.autoK > 0.56) { S.autoK = Math.max(0.55, S.autoK - 0.15); this.drops++; S.resize(); } else if (this.arena && this.arena.fx.detail > 0.45) this.arena.fx.detail = 0.4; } else if (this.ft < 1 / (goal * 0.96) && S.autoK < 1 && this.drops < 3 && this.govT > 9) { this.govT = 0; S.autoK = Math.min(1, S.autoK + 0.15); S.resize(); }
  }

  // ---- menu stage ---------------------------------------------------------------------------------------
  showHero(id, skin, flourish = false) {
    if (!HeroLab.ready(id, skin) && HeroLab.worker) { this.want = [id, skin]; return; } this.want = null; const key = id + '/' + skin; if (this.heroKey !== key) { if (this.hero) { this.scene.remove(this.hero.group); this.hero.mat.dispose(); this.hero.wmat.dispose(); this.hero.mesh.skeleton.dispose(); } this.hero = new HeroModel(id, skin); this.hero.setWeapon(MENU_GUN[id], 2); this.scene.add(this.hero.group); this.heroKey = key; this.heroYaw = this.heroYaw ?? 0; if (flourish) { this.hero.kick(0.22); this.heroPop = 1; this.heroYaw = -0.5; } }
  }
  flourish() { this.actT = 0.0001; this.audio.ui('ability_' + this.hero.id, 0.55); }
  menuFrame(dt) {
    this.audio.wind(0.16);
    const A = this.arena, s = A.spot, m = this.hero, fx = A.fx, W = this.stage.w, H = this.stage.h, wide = this.stage.aspect, sel = this.menus.screen === 'heroes', port = wide < 0.9; U.uTime.value += dt; U.uZone.value.w = damp(U.uZone.value.w, 0, 5, dt); const t = U.uTime.value; if (!m) return;
    if (!this.drag) this.heroYaw = damp(this.heroYaw, 0.22 + Math.sin(t * 0.35) * 0.12, 1.6, dt); const pose = { yaw: s.yaw + this.heroYaw, vx: 0, vz: 0, aim: false, swing: -1, swingN: 0, reload: -1, idle: !sel }; if (this.moodT > 0) { this.moodT -= dt; pose[this.glad ? 'dance' : 'sad'] = true; } let act = 0; if (this.actT) { act = this.actT += dt / 0.95; if (act >= 1) this.actT = 0; else { pose.act = ABILITY_POSE[m.id]; pose.actT = act; } }
    m.update(dt, pose); const g = A.map.height(s.x, s.z); m.group.position.set(s.x, Math.max(0, g * 0) + (pose.act === 'leap' ? Math.sin(act * Math.PI) * 1.1 : 0), s.z);
    const tx = this.input.touch ? 0 : (this.input.mx / W - 0.5), ty = this.input.touch ? 0 : (this.input.my / H - 0.5); this.par.x = damp(this.par.x, tx, 3, dt); this.par.y = damp(this.par.y, ty, 3, dt); const big = { magnus: 1.16, torva: 1.14, snagg: 1.08 }[m.id] || 1, D = (port ? (sel ? 10.4 : 11.4) : sel ? 6.9 : 7.7) * lerp(1, big, 0.6); this.menuD = damp(this.menuD || D, D, 5, dt); const a = s.yaw + Math.sin(t * 0.16) * 0.03 + this.par.x * 0.12;
    this.cam.position.set(s.x + Math.sin(a) * this.menuD, 2.05 - this.par.y * 0.5, s.z + Math.cos(a) * this.menuD); this.cam.lookAt(s.x, 1.12, s.z);
    const wantX = port ? 0 : sel ? (document.getElementById('heroInfo').offsetWidth - document.getElementById('heroGrid').offsetWidth) / 2 : W * -0.03, wantY = port ? H * (sel ? 0.235 : 0.03) : H * 0.02; this.shift.x = damp(this.shift.x, wantX, 6, dt); this.shift.y = damp(this.shift.y, wantY, 6, dt); this.cam.setViewOffset(W, H, this.shift.x, this.shift.y, W, H);
    fx.view.x = s.x; fx.view.z = s.z; fx.view.r = 22; fx.begin(); fx.mark(s.x, s.z, 2.1, 2.1, 0, C_.ink, 0.42, TILE.soft, false, 0.05); fx.mark(s.x, s.z, 2.9, 2.9, 0, hexLin(HEROES[m.id].accent), 0.4, TILE.ring); if (this.heroPop > 0) { this.heroPop = 0; fx.ring(s.x, s.z, 0.5, 3.6, hot(hexLin(HEROES[m.id].accent), 1.4), 0.4); fx.burst(10, s.x, 0.6, s.z, { v: [1, 3], up: [2, 5], life: [0.5, 0.9], s: [0.16, 0.28], s1: 0.03, c: hot(hexLin(HEROES[m.id].accent), 1.5), tile: TILE.star, g: 8, spin: 6, add: true }); }
    DynLights.update(dt, s.x, s.z); A.snow.update(dt, s.x, s.z, 1.15 * this.stage.fx, true); fx.ambient(dt, A.map, A.wv, 0.8); if (Math.random() < dt * 9) fx.p({ x: s.x + rand(-5, 5), y: rand(0.2, 2.6), z: s.z + rand(-5, 5), vx: rand(-0.3, 0.3), vy: rand(-0.1, 0.35), vz: rand(-0.3, 0.3), life: rand(2.5, 4.5), s0: rand(0.07, 0.14), s1: 0.03, c: hot(C_.gold, 1.7), tile: TILE.soft, add: true });
    A.wv.update(dt, s); A.lights.follow(s.x, s.z); fx.update(dt); fx.flush(); U.uPush.value.set(s.x, s.z, 1); this.audio.ear.x = s.x; this.audio.ear.z = s.z; syncCamera(this.cam); this.stage.render(this.scene, this.cam); this.ov.begin(this.cam);
  }

  // ---- match flow ---------------------------------------------------------------------------------------
  async play() {
    if (this.busy) return; this.busy = true; this.audio.unlock(); await this.cover(); this.building = true; this.endMatch(); this.menus.show(null); if (this.arenaUsed) await this.newArena(0.02, 0.8); this.arenaUsed = true; this.menus.dirtyWorld = false; this.dropHero(); this.arena.mood(0); this.cam.clearViewOffset(); this.audio.music('battle'); this.audio.intensity(0);
    const s = this.save, w = this.world = new World({ map: this.arena.map, hero: s.hero, skin: this.menus.skinOf(s.hero), name: s.name, difficulty: s.settings.difficulty, skinFor: id => HeroLab.anySkin(id) }), P = w.player; this.view = new MatchView(this.arena, w, this.audio, this.hooks()); this.view.numbers = s.settings.numbers; await this.run(this.view.build(), 0.8, 0.98);
    this.result = null; this.paused = false; this.focus = { x: P.x, z: P.z }; this.close = 1; this.orbit = 0; this.slowT = this.deathSlow = 0; this.countT = 3.6; this.countN = 4; this.calm = 0; this.kills = 0; this.lastKill = -9; this.acc = 0; this.day = 0; this.input.release(); this.input.q = {}; this.hud.start(w, this.view); this.gl.classList.add('aiming'); this.state = 'count'; this.last = performance.now(); this.building = false; this.matchFrame(1e-4); this.building = true; await this.stage.warm(this.scene, this.cam.cam || this.cam); this.building = false; this.last = performance.now(); await nextFrame(); await nextFrame(); this.bar(1); this.uncover(); this.busy = false;
    if (!s.seenHelp) { s.seenHelp = true; Save.write(); this.hud.banner('Open presents, find a weapon', this.input.touch ? 'Drag left to move, right to aim. Tap your portrait for your ability.' : 'WASD to move, mouse to aim and fire, Space for your ability', 5); }
  }
  dropHero() { if (this.hero) { this.scene.remove(this.hero.group); this.hero.mat.dispose(); this.hero.wmat.dispose(); this.hero.mesh.skeleton.dispose(); this.hero = null; this.heroKey = ''; } }
  endMatch() { if (this.view) this.view.destroy(); this.view = this.world = null; this.hud.stop(); this.gl.classList.remove('aiming'); this.menus.close(); this.paused = false; this.audio.muffle(false); this.ov.nums = []; }
  async toMenu() { if (this.busy) return; this.busy = true; const r = this.result; await this.cover(); this.endMatch(); this.arena.mood(1); this.moodT = r ? 5 : 0; this.glad = r && r.win; this.state = 'menu'; this.menus.show('menu'); this.audio.music('menu'); this.last = performance.now(); await nextFrame(); await nextFrame(); this.uncover(); this.busy = false; }
  pause() { if (!this.playing || this.busy || this.menus.modal) return; this.paused = true; this.input.release(); this.gl.classList.remove('aiming'); this.audio.muffle(true); this.menus.pause(); }
  resume() { if (!this.paused) return; this.paused = false; this.gl.classList.add('aiming'); this.audio.muffle(false); this.input.q = {}; this.last = performance.now(); }
  escape() { if (this.busy) return; if (this.menus.modal) this.menus.dismiss(); else if (this.playing) this.pause(); else if (this.state === 'spec') this.showResults(); else if (this.menus.screen === 'heroes') this.menus.show('menu'); }
  hooks() {
    const H = this.hud, W = () => this.world; return {
      kick: (a, k) => { this.kickX -= Math.sin(a) * k * 0.55; this.kickZ -= Math.cos(a) * k * 0.55; }, number: (t, n, kind) => this.ov.number(t, n, kind), confirm: d => { if (!d.o.dot) H.hitT = 1; this.heat(5); }, hurt: d => { H.hurtK = Math.min(0.9, (H.hurtK || 0) + d.dmg / 1400); this.heat(5); if (this.input.touch && navigator.vibrate && !d.o.dot) navigator.vibrate(18); },
      slow: t => { this.slowT = Math.max(this.slowT, t); }, denied: () => { const b = H.e.btnAbility; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }, supply: () => H.banner('Golden present incoming', 'Follow the gold marker', 2.6),
      zone: d => { if (d.mode === 'shrink') { this.audio.ui('zone_horn', 0.7); H.banner(d.phase >= 4 ? 'The last ring is closing' : 'The blizzard is moving', 'Get inside the white ring', 2.6); } }, pickup: () => {},
      kill: d => {
        const w = W(), P = w.player; H.feed(d); if (d.t === P) return this.lose(); if (d.by === P && P.alive) { H.killT = 1; const quick = w.time - this.lastKill < 6; this.kills = quick ? this.kills + 1 : 1; this.lastKill = w.time; H.banner(['', `${d.t.name} is out`, 'Double takedown!', 'Triple takedown!', 'Rampage!'][Math.min(4, this.kills)], '', 1.5); }
        if (P.alive && !w.over && [10, 5, 3, 2].includes(w.alive)) { H.banner({ 10: 'Ten animals left', 5: 'Five animals left', 3: 'Final three', 2: 'One rival left' }[w.alive], '', 1.8); }
      },
      over: d => { if (d.winner === W().player) this.win(); else if (this.state === 'spec') { H.banner(`${d.winner.name} wins`, '', 3); this.view.dancing = d.winner; this.follow(d.winner); this.specEnd = 3.4; } },
    };
  }
  heat(t) { this.calm = Math.max(this.calm, t); }
  settle(win) {
    const w = this.world, P = w.player, s = this.save, S = P.stats, rank = win ? 1 : P.rank, kills = S.kills, damage = S.damage, before = levelFromXp(s.xp).level;
    const r = { win, player: P, rank, kills, damage, time: w.time, crates: S.crates, accuracy: S.shots ? Math.min(100, S.hits / S.shots * 100) : 0, coins: Math.round(15 + kills * 20 + (20 - rank) * 3 + Math.min(60, damage / 250) + (win ? 100 : 0)), gems: win ? 5 : 0, xp: Math.round(20 + kills * 20 + damage / 150 + (20 - rank) * 4 + (win ? 80 : 0)), trophies: rank === 1 ? 30 : rank <= 3 ? 18 : rank <= 5 ? 12 : rank <= 10 ? 5 : rank <= 15 ? -3 : -6 };
    r.trophies = Math.max(-s.trophies, r.trophies); s.xp += r.xp; r.levels = levelFromXp(s.xp).level - before; if (r.levels) { r.coins += 100 * r.levels; r.gems += 2 * r.levels; } s.coins += r.coins; s.gems += r.gems; s.trophies += r.trophies;
    const t = s.stats; t.matches++; t.wins += win ? 1 : 0; t.kills += kills; t.damage += Math.round(damage); t.playTime += Math.round(w.time); t.bestRank = t.bestRank ? Math.min(t.bestRank, rank) : rank; t.bestKills = Math.max(t.bestKills, kills); t.heroes[P.heroId] = (t.heroes[P.heroId] || 0) + 1; Save.write(); this.result = r;
  }
  lose() { this.settle(false); this.state = 'dead'; this.stateT = 2.3; this.deathSlow = 1; this.input.release(); this.gl.classList.remove('aiming'); this.audio.stinger(false); this.menus.close(); this.killer = this.world.player.killer; }
  win() { this.settle(true); this.state = 'won'; this.stateT = 3.4; this.slowT = 0; this.deathSlow = 1.1; this.input.release(); this.gl.classList.remove('aiming'); this.audio.stinger(true); this.view.dancing = this.world.player; this.confT = 0; this.hud.queue = []; this.hud.bannerT = 0; this.hud.banner('Last beast standing!', '', 3); this.hud.root.classList.add('cine'); this.scene.background = skyTexture(false); this.orbit = this.clearAngle(this.world.player); }
  /** Direction with the clearest line of sight for a close-up. */
  clearAngle(f) { let best = 0, bs = -1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; let s = Math.cos(a) * 1.6; for (const o of this.world.map.obstacles) { const dx = o.x - f.x, dz = o.z - f.z, al = dx * Math.sin(a) + dz * Math.cos(a), sd = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (al > -0.5 && al < 8.5 && sd < o.r + 1.2) s -= 5; } for (const b of this.world.map.bushes) { const dx = b.x - f.x, dz = b.z - f.z, al = dx * Math.sin(a) + dz * Math.cos(a), sd = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (al > 0.4 && al < 8 && sd < b.r + 0.6) s -= 3; } if (s > bs) { bs = s; best = a; } } return best > Math.PI ? best - TAU : best; }
  showResults() { this.result.canWatch = !this.result.win && !this.world.over; this.hud.root.hidden = true; this.hud.stop(); this.state = 'results'; this.menus.results(this.result); }
  follow(f) { this.view.viewer = f; document.getElementById('specName').textContent = f ? `${f.name}, ${HEROES[f.heroId].name}` : ''; }
  spectate() { const w = this.world; if (!w || w.over) return this.menus.toast('That match has finished.'); this.menus.show(null); this.state = 'spec'; this.specEnd = 0; this.hud.root.hidden = false; this.hud.root.classList.add('spectating'); this.hud.e.spec.hidden = false; const k = this.killer; this.follow(k && k.alive ? k : w.fighters.find(f => f.alive)); }
  specNext() { const F = this.world.fighters.filter(f => f.alive); if (F.length) this.follow(F[(F.indexOf(this.view.viewer) + 1) % F.length]); }
  subject() { const P = this.world.player, v = this.view.viewer; if (this.state === 'spec') { if (!v.alive && !this.world.over) { const k = v.killer; this.follow(k && k.alive ? k : this.world.fighters.find(f => f.alive) || v); } return this.view.viewer; } if (this.state === 'results' && !P.alive && this.killer && this.killer.alive) return this.killer; return P; }

  matchFrame(dt) {
    const w = this.world, v = this.view, P = w.player, fx = v.fx, I = this.input, playing = this.state === 'play'; let sdt = this.paused ? 0 : dt; U.uTime.value += sdt;
    if (this.state === 'count' && !this.paused) { this.countT -= dt; const n = Math.ceil(this.countT / 0.9); if (n < this.countN && n >= 0) { this.countN = n; if (n > 0) { this.hud.count(n); this.audio.ui('count', 0.8); } else { this.hud.count('Go!', true); this.audio.ui('go', 0.9); w.live = true; I.q = {}; this.state = 'play'; } } }
    if (this.slowT > 0) { this.slowT -= dt; sdt *= 0.08; } else if (this.deathSlow > 0) { this.deathSlow -= dt; sdt *= 0.3; }
    if (P.alive && (playing || this.state === 'count') && !this.paused) { I.apply(P, this.cam, dt); if (this.state === 'count') Object.assign(P.ctl, { mx: 0, mz: 0, fire: false, ability: false, heal: false, reload: false, pickup: false, slot: -1 }); } else if (P.alive) { Object.assign(P.ctl, { mx: 0, mz: 0, fire: false, ability: false }); if (this.state !== 'play' && this.state !== 'count') { P.ctl.ax = P.x + Math.sin(this.orbit) * 5; P.ctl.az = P.z + Math.cos(this.orbit) * 5; } }
    const PF = this.perf; PF.mark('other'); if (sdt > 0) { this.acc = Math.min(this.acc + sdt, STEP * 14); while (this.acc >= STEP) { this.acc -= STEP; w.remember(); w.step(STEP); } } PF.mark('sim'); w.blend(this.acc / STEP); v.aiming = !I.touch || !!I.guide;
    // state timers
    if (this.state === 'dead' || this.state === 'won') { this.stateT -= dt; if (this.state === 'won') { this.confT -= dt; if (this.confT <= 0) { this.confT = 0.7; fx.confetti(P.x + rand(-2, 2), P.z + rand(-2, 2)); } } if (this.stateT <= 0) this.showResults(); } if (this.state === 'results' && this.result.win) { this.confT -= dt; if (this.confT <= 0) { this.confT = 1.6; fx.confetti(P.x + rand(-2.5, 2.5), P.z + rand(-2.5, 2.5)); } } if (this.state === 'spec' && this.specEnd > 0 && (this.specEnd -= dt) <= 0) this.showResults();
    const S = this.subject(); this.moveCamera(dt, S, P); this.weather(sdt, w);
    fx.view.r = this.viewR; fx.begin(); v.update(sdt, this.focus); if (P.alive && (playing || this.state === 'count')) v.drawAim(P, I.touch && I.guide); fx.update(sdt || 1e-5); fx.flush(); this.audio.ear.x = this.focus.x; this.audio.ear.z = this.focus.z; this.placeCamera(fx);
    this.calm -= sdt; const late = w.zone.phase >= 3 || w.alive <= 4; if (this.audio.mode === 'battle') this.audio.intensity(late ? 2 : this.calm > 0 ? 1 : 0); { const z = w.zone, F = this.focus, out = hyp(F.x - z.x, F.z - z.z) - z.r; this.audio.wind(0.2 + 0.8 * smooth(-9, 5, out)); }
    PF.mark('fx'); DynLights.update(sdt, S.x, S.z); syncCamera(this.cam, S); this.stage.render(this.scene, this.cam); PF.mark('draw'); this.ov.begin(this.cam); if (this.state !== 'results' && this.state !== 'won') { v.drawBars(this.ov); this.ov.drawNumbers(sdt); }
    if (this.state !== 'results') { this.hud.update(sdt || 1e-5, S); if (this.state !== 'won') this.hud.drawOverlay(this.ov, S, I); } w.unblend(); PF.mark('hud');
  }
  /** Drifts the light from afternoon to a lamp-lit night over a match, thickens the snow and lets it settle. */
  weather(dt, w) {
    const A = this.arena; this.day = damp(this.day, clamp(w.time / 75, 0, 2), 0.7, dt); A.daytime(this.day); U.uSnow.value = lerp(0.72, 1, this.day / 2); A.snow.update(dt, this.focus.x, this.focus.z, lerp(0.62, 1.2, this.day / 2) * this.stage.fx, this.close > 0.55);
  }
  moveCamera(dt, S, P) {
    const I = this.input, f = this.focus, won = this.state === 'won' || (this.state === 'results' && this.result.win); let lx = 0, lz = 0;
    if (S === P && P.alive && this.state === 'play' && !this.paused) { if (!I.touch) { const far = WEAPONS[P.slot.id].laser ? 6.5 : 3.6; lx = (I.mx / this.stage.w - 0.5) * 2 * far; lz = (I.my / this.stage.h - 0.5) * 2 * far * 0.8; } else if (I.guide) { const d = hyp(P.ctl.ax - P.x, P.ctl.az - P.z) || 1, k = WEAPONS[P.slot.id].laser ? 5.5 : 2.6; lx = (P.ctl.ax - P.x) / d * k; lz = (P.ctl.az - P.z) / d * k; } else { lx = P.vx * 0.2; lz = P.vz * 0.2; } }
    this.lookX = damp(this.lookX || 0, lx, 5, dt); this.lookZ = damp(this.lookZ || 0, lz, 5, dt); const jump = hyp(S.x - f.x, S.z - f.z) > 30; const tx = S.x + this.lookX, tz = S.z + this.lookZ; f.x = jump ? tx : damp(f.x, tx, 11, dt); f.z = jump ? tz : damp(f.z, tz, 11, dt);
    const want = won ? 1 : this.state === 'count' ? smooth(0.2, 1, this.countT / 3.6) * 0.8 : this.state === 'dead' ? 0.42 : 0; this.close = damp(this.close, want, this.state === 'count' ? 5 : 2.6, dt); this.kickX = damp(this.kickX, 0, 11, dt); this.kickZ = damp(this.kickZ, 0, 11, dt);
    const res = this.state === 'results' && this.stage.aspect > 1, sx = res ? -this.stage.w * 0.2 : 0, sy = this.state === 'results' && !res ? this.stage.h * 0.24 : 0; this.shift.x = damp(this.shift.x, sx, 4, dt); this.shift.y = damp(this.shift.y, sy, 4, dt); if (Math.abs(this.shift.x) + Math.abs(this.shift.y) > 0.5) this.cam.setViewOffset(this.stage.w, this.stage.h, this.shift.x, this.shift.y, this.stage.w, this.stage.h); else if (this.cam.view && this.cam.view.enabled) this.cam.clearViewOffset(); else this.cam.updateProjectionMatrix();
  }
  placeCamera(fx) {
    const c = this.cam, f = this.focus, k = this.close * this.close * (3 - 2 * this.close), a = this.orbit * k, D = lerp(CAM.z * this.zoom, 8.2 * (this.stage.aspect < 1 ? 1.35 : 1), k), y = lerp(CAM.y * this.zoom, 3.1, k), x = f.x + this.kickX, z = f.z + this.kickZ;
    c.position.set(x + Math.sin(a) * D + fx.sx * 0.9, y + fx.sy * 0.7, z + Math.cos(a) * D + fx.sy * 0.6); c.lookAt(x + fx.sx * 0.6, lerp(0.4, 1.25, k), z + fx.sy * 0.4); c.rotateZ(fx.sr * 0.05);
  }
  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.1), raw = now - this.last; this.last = now; if (this.stage.lost || dt <= 0 || !this.arena || this.building) return; const P = this.perf; P.begin(raw); if (!this.busy) this.governor(dt); if (this.view) this.matchFrame(dt); else if (this.state === 'menu') this.menuFrame(dt); P.end(this.state);
  }
}

if (typeof document === 'undefined') HeroLab.workerMain();
else {
  const start = () => { try { window.__RW = new Game(); } catch (e) { document.getElementById('tip').textContent = 'Rumblewood needs WebGL 2. Please try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration switched on.'; console.error(e); return; } window.__RW.boot(); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
}
