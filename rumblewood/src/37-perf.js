// Frame pacing and performance monitoring.
/**
 * Calls tick(now) at the chosen rate. V-Sync on follows the display through requestAnimationFrame; off runs its own loop,
 * so frames are produced as fast as the limit allows and the freshest one is on screen at the next refresh.
 */
class Pacer {
  constructor(tick) { this.tick = tick; this.limit = 0; this.vsync = true; this.next = 0; this.on = false; this.raf = t => { this.queued = false; this.run(t); }; const c = this.ch = new MessageChannel(); c.port1.onmessage = () => { this.queued = false; this.run(performance.now()); }; document.addEventListener('visibilitychange', () => { if (this.on && !this.queued) this.schedule(); }); }
  set(s) { this.limit = s.fps || 0; this.vsync = s.vsync !== false; this.next = 0; }
  start() { this.on = true; this.schedule(); }
  schedule() { if (this.queued) return; this.queued = true; if (this.vsync || document.hidden) return requestAnimationFrame(this.raf); const w = this.limit ? this.next - performance.now() : 0; w > 5 ? setTimeout(() => { this.queued = false; this.run(performance.now()); }, w - 3) : this.ch.port2.postMessage(0); }
  run(now) {
    this.schedule(); if (this.limit) { const gap = 1000 / this.limit; if (now < this.next - (this.vsync ? 2.2 : 0)) return; this.next = Math.max(this.next + gap, now - gap); } this.tick(now);
  }
}

/** Measures every frame, spots drops and names the most likely cause. */
class Perf {
  constructor(game) {
    this.g = game; const N = this.N = 240; this.ft = new Float32Array(N); this.cpuT = new Float32Array(N); this.gpuT = new Float32Array(N); this.i = 0; this.n = 0; this.t = { sim: 0, fx: 0, draw: 0, hud: 0, other: 0 }; this.avg = { sim: 0, fx: 0, draw: 0, hud: 0, other: 0 }; this.drops = []; this.count = {}; this.total = 0; this.base = 16.7; this.shown = 0; this.heap = 0; this.quiet = 0; this.sort = new Float32Array(N);
    const $ = id => document.getElementById(id); this.elFps = $('fps'); this.elPanel = $('perf'); this.frames = 0; this.acc = 0; this.fps = 0; this.low = 0;
    if (this.elPanel) { this.cv = this.elPanel.querySelector('canvas'); this.elRows = this.elPanel.querySelector('.rows'); this.elLog = this.elPanel.querySelector('.log'); }
  }
  apply(s) { this.showFps = !!s.showFps; this.showPanel = !!s.perf; if (this.elFps) this.elFps.hidden = !this.showFps || this.showPanel; if (this.elPanel) this.elPanel.hidden = !this.showPanel; this.quiet = 30; }
  begin(raw) { this.raw = raw; this.t0 = this.tm = performance.now(); const t = this.t; t.sim = t.fx = t.draw = t.hud = t.other = 0; }
  mark(k) { const n = performance.now(); this.t[k] += n - this.tm; this.tm = n; }
  end(state) {
    const now = performance.now(), cpu = now - this.t0, raw = this.raw, S = this.g.stage, i = this.i; this.mark('other'); this.ft[i] = raw; this.cpuT[i] = cpu; this.gpuT[i] = S.timer.ms; this.i = (i + 1) % this.N; this.n = Math.min(this.N, this.n + 1); for (const k in this.t) this.avg[k] = lerp(this.avg[k], this.t[k], 0.05);
    this.frames++; this.acc += raw; if (raw < this.base * 1.5) this.base = lerp(this.base, raw, 0.04); else if (raw < 90) this.base = lerp(this.base, raw, 0.01);
    const mem = performance.memory, heap = mem ? mem.usedJSHeapSize : 0, pr = S.info.programs, tx = S.info.textures + S.info.geometries; if (this.quiet > 0) this.quiet--; else if (raw > Math.max(20, this.base * 1.7) && raw < 1500 && !document.hidden && (state === 'play' || state === 'menu')) this.drop(raw, cpu, heap, pr, tx); this.heap = heap; this.pr = pr; this.tx = tx;
    if (this.acc >= 500) { this.fps = this.frames / this.acc * 1000; const n = this.n, a = this.sort; a.set(this.ft); if (n < this.N) a.fill(0, n); a.sort(); const k = Math.max(1, Math.round(n * 0.01)); let s = 0; for (let j = 0; j < k; j++) s += a[this.N - 1 - j]; this.low = 1000 * k / s; this.frames = this.acc = 0; this.paint(); }
  }
  cause(raw, cpu, heap, pr, tx) {
    const t = this.t, gpu = this.g.stage.timer.ms; if (this.heap - heap > 1.5e6) return ['Memory clean-up', 'The browser freed unused memory.']; if (pr > this.pr) return ['Shader compile', 'An effect was drawn for the first time.']; if (tx > this.tx + 2) return ['Asset upload', 'New models or textures were sent to the graphics card.'];
    if (cpu > raw * 0.55) { const k = Object.keys(t).reduce((a, b) => (t[b] > t[a] ? b : a)); return { sim: ['Game logic', 'Bots and physics took too long. Lower the FPS limit.'], fx: ['Effects', 'Too many particles at once. Lower Particle quality.'], draw: ['Draw calls', 'The processor was busy feeding the graphics card. Lower Graphics quality.'], hud: ['Interface', 'Drawing the interface took too long.'], other: ['Game logic', 'The main thread was busy.'] }[k]; }
    if (gpu > this.base * 0.85 || gpu > 15) return ['Graphics card', 'Lower Render scale, Shadows or Anti-aliasing.']; return ['Outside the game', 'The browser or another program interrupted the frame.'];
  }
  drop(raw, cpu, heap, pr, tx) { const [why, tip] = this.cause(raw, cpu, heap, pr, tx); this.total++; this.count[why] = (this.count[why] || 0) + 1; this.drops.unshift({ ms: raw, why, tip, at: performance.now() }); if (this.drops.length > 5) this.drops.pop(); }
  paint() {
    if (this.showFps && !this.showPanel) this.elFps.textContent = Math.round(this.fps) + ' FPS'; if (!this.showPanel) return; const S = this.g.stage, a = this.avg, f = v => v.toFixed(1), mem = performance.memory, cpu = this.cpuMean(), P = this.g.pacer;
    const rows = [['FPS', `${Math.round(this.fps)} <i>1% low ${Math.round(this.low)}</i>`], ['Frame', `${f(1000 / Math.max(1, this.fps))} ms`], ['Processor', `${f(cpu)} ms <i>logic ${f(a.sim)} · effects ${f(a.fx)} · draw ${f(a.draw)} · interface ${f(a.hud)}</i>`], ['Graphics', S.timer.ext ? `${f(S.timer.ms)} ms` : 'not reported by this browser'], ['Rendering', `${S.rw} × ${S.rh} <i>${S.q}${S.autoK < 1 ? ', auto ' + Math.round(S.autoK * 100) + ' %' : ''}</i>`], ['Scene', `${S.info.calls} draws · ${(S.info.tris / 1e3).toFixed(0)}k triangles`], ['Memory', mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : 'not reported'], ['Pacing', `${P.vsync ? 'V-Sync' : 'no V-Sync'} · ${P.limit ? P.limit + ' FPS limit' : 'unlimited'}`], ['Chip', S.gpuName]];
    this.elRows.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join(''); const now = performance.now(); this.elLog.innerHTML = this.drops.length ? `<b>${this.total} drop${this.total > 1 ? 's' : ''}, mostly: ${Object.entries(this.count).sort((x, y) => y[1] - x[1])[0][0]}</b>` + this.drops.slice(0, 3).map(d => `<p><b>${Math.round(d.ms)} ms</b> ${d.why}, ${Math.round((now - d.at) / 1000)} s ago. ${d.tip}</p>`).join('') : '<b>No frame drops recorded</b>';
    const c = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, Y = v => H - Math.min(1, v / 40) * H; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.14)'; for (const v of [8.33, 16.67, 33.3]) c.fillRect(0, Y(v), W, 1); const w = W / this.N; for (let j = 0; j < this.n; j++) { const q = (this.i - this.n + j + this.N) % this.N, v = this.ft[q]; c.fillStyle = v > 25 ? '#ff6b5e' : v > 17.5 ? '#ffd166' : '#7fe0b0'; const y = Y(v); c.fillRect(j * w, y, Math.max(1, w), H - y); c.fillStyle = 'rgba(20,40,70,.55)'; const y2 = Y(this.cpuT[q]); c.fillRect(j * w, y2, Math.max(1, w), H - y2); }
  }
  cpuMean() { let s = 0; for (let j = 0; j < this.n; j++) s += this.cpuT[j]; return s / Math.max(1, this.n); }
  report() { return { fps: this.fps, low: this.low, cpu: this.cpuMean(), gpu: this.g.stage.timer.ms, parts: { ...this.avg }, drops: this.total, causes: { ...this.count } }; }
}
