// Renders every synthesised sound offline and checks it is finite, audible and ends quietly. node test/audio.mjs
import { readFileSync, readdirSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src'), src = readFileSync(join(root, '00-core.js'), 'utf8') + readFileSync(join(root, '36-audio.js'), 'utf8');
const { SFX, Syn } = new Function('localStorage', src + ';return {SFX,Syn};')({});
let bad = 0, total = 0, len = 0; const t0 = performance.now();
for (const sr of [44100, 48000]) for (const [name, [dur, peak, fn]] of Object.entries(SFX)) {
  const s = new Syn(sr, dur); fn(s); const d = s.done(peak); total++; len += dur; let rms = 0, nan = 0, cross = 0; for (let i = 0; i < d.length; i++) { if (!Number.isFinite(d[i])) nan++; rms += d[i] ** 2; if (i && (d[i] < 0) !== (d[i - 1] < 0)) cross++; } rms = Math.sqrt(rms / d.length); const tail = Math.max(...d.slice(-40).map(Math.abs));
  const ok = !nan && rms > 0.008 && tail < 0.12; if (!ok) bad++; if (!ok || (process.argv[2] && sr === 48000)) console.log(ok ? 'ok ' : 'BAD', name.padEnd(18), 'rms', rms.toFixed(3), 'tail', tail.toFixed(3), 'zc/s', Math.round(cross / dur / 2), nan ? 'NaN' : '');
}
// every sound the game asks for by name must exist
const used = new Set(); for (const f of readdirSync(root).filter(f => /\.js$/.test(f) && !/^36/.test(f))) for (const [, n] of readFileSync(join(root, f), 'utf8').matchAll(/'((?:step|shoot|swing|hit|impact|crate|chest|pickup|ability|ui|armor|storm|zone|bolt|low)_[a-z_]+)'/g)) used.add(n);
const missing = [...used].filter(n => !SFX[n] && !/_$/.test(n)); if (missing.length) { bad += missing.length; console.log('BAD  used but not defined:', missing.join(', ')); }
console.log(`${total} renders, ${bad} bad, ${len.toFixed(1)}s of audio in ${Math.round(performance.now() - t0)}ms`); process.exit(bad ? 1 : 0);
