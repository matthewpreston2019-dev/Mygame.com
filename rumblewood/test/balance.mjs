// Plays bot-only matches headlessly: checks that every match resolves, and reports hero/weapon balance.
// node test/balance.mjs [matches] [seedBase]
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadSim } from './sim-harness.mjs';
const G = loadSim(['World', 'HERO_IDS', 'HEROES', 'WEAPONS', 'PERSONALITY_IDS', 'fmtTime', 'MAP_R']);
const N = isMainThread ? +process.argv[2] || 40 : workerData.n, base = isMainThread ? +process.argv[3] || 1 : workerData.base, diff = isMainThread ? process.argv[4] || 'normal' : workerData.diff;
const H = Object.fromEntries(G.HERO_IDS.map(h => [h, { n: 0, win: 0, rank: 0, kills: 0, dmg: 0 }])), P = Object.fromEntries(G.PERSONALITY_IDS.map(h => [h, { n: 0, win: 0, rank: 0 }])), W = {}, C = {};
let done = N, tot = 0, stuck = 0, err = 0, cpu = 0, half = 0; const samples = [];
if (isMainThread) {
  const k = Math.min(4, cpus().length), add = (a, b) => { for (const q in b) if (typeof b[q] === 'object') add(a[q] || (a[q] = {}), b[q]); else a[q] = (a[q] || 0) + b[q]; };
  await Promise.all(Array.from({ length: k }, (_, i) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { n: Math.ceil(N / k), base: base + i, diff } }); w.on('message', m => { add(H, m.H); add(P, m.P); add(W, m.W); add(C, m.C); tot += m.tot; half += m.half; stuck += m.stuck; err += m.err; cpu += m.cpu; ok(); }); w.on('error', no); })));
  done = Math.ceil(N / k) * k;
} else for (let i = 0; i < N; i++) {
  const w = new G.World({ seed: base * 1000 + i * 37, allBots: true, difficulty: diff }); w.live = true; let h = 0;
  w.on((t, d) => { if (t === 'kill') { const k = d.t.deathCause; C[k] = (C[k] || 0) + 1; if (w.alive === 10) h = w.time; } if (t === 'hit' && d.src) { const k = d.o.weapon || d.o.kind; W[k] = (W[k] || 0) + d.dmg; } });
  const t0 = performance.now(), dt = 1 / 120; while (!w.over && w.time < 420) { w.step(dt); for (const f of w.fighters) if (f.alive && !(Number.isFinite(f.x) && Number.isFinite(f.hp))) { err++; f.hp = 0; f.alive = false; } }
  cpu += (performance.now() - t0) / (w.time / dt); tot += w.time; half += h; if (!w.over) stuck++;
  for (const f of w.fighters) { const a = H[f.heroId]; a.n++; a.rank += f.rank || 1; a.kills += f.stats.kills; a.dmg += f.stats.damage; if (w.winner === f) a.win++; const p = P[f.brain.pid]; p.n++; p.rank += f.rank || 1; if (w.winner === f) p.win++; if (!w.map.walkable(f.x, f.z, true) && f.alive && !f.airborne) samples.push([f.heroId, f.x | 0, f.z | 0]); }
}
if (!isMainThread) { parentPort.postMessage({ H, P, W, C, tot, half, stuck, err, cpu }); process.exit(0); }
console.log(`${done} matches (${diff})  avg ${G.fmtTime(tot / done)}  half dead by ${G.fmtTime(half / done)}  unresolved ${stuck}  NaN ${err}  ${(cpu / done).toFixed(2)} ms/step`);
console.log('hero       n  win%  rank  kills  dmg'); for (const [k, a] of Object.entries(H)) console.log(k.padEnd(9), String(a.n).padStart(3), (a.win / a.n * 100).toFixed(1).padStart(5), (a.rank / a.n).toFixed(1).padStart(5), (a.kills / a.n).toFixed(2).padStart(6), Math.round(a.dmg / a.n));
console.log(Object.entries(P).map(([k, a]) => `${k} ${(a.win / a.n * 100).toFixed(0)}%/${(a.rank / a.n).toFixed(1)}`).join('  '));
const sw = Object.values(W).reduce((a, b) => a + b, 0); console.log('damage share:', Object.entries(W).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / sw * 100).toFixed(0)}%`).join('  ')); console.log('deaths by:', JSON.stringify(C));
if (stuck || err) process.exit(1);
