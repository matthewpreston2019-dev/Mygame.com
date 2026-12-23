// The soundtrack: three original pieces and two short endings, written out below as notes and chords and played by a
// small synthesised orchestra. Every instrument is rendered once, off the main thread, by an OfflineAudioContext.
//   Lanternlight    menu      waltz in D major: piano, celesta, strings, distant sleigh bells
//   Sleighstorm     battle    D minor / F major: string ostinato, horns, timpani, snare, sleigh bells; grows with the action
//   First Snowlight victory   D major fanfare with choir and bells
//   Embers Out      defeat    piano and low strings

// ---- instruments ------------------------------------------------------------------------------------------
const Band = {
  I: {}, ready: false, job: null, SR: 44100,
  load() { return this.job || (this.job = this.build().catch(() => { this.job = null; })); },
  async build() {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return;
    for (const [name, [bases, dur, ch, fn]] of Object.entries(this.kit)) {
      const got = []; for (const b of bases) { const c = new O(ch, Math.ceil(dur * this.SR), this.SR); fn(this.tools(c), midi(b), b); const buf = await c.startRendering(); this.level(buf); got.push({ b, buf }); } this.I[name] = got; await new Promise(r => setTimeout(r, 0));
    } this.ready = true;
  },
  level(buf) { let m = 1e-6; const n = buf.length, tail = Math.floor(this.SR * 0.02); for (let k = 0; k < buf.numberOfChannels; k++) for (const v of buf.getChannelData(k)) { const a = v < 0 ? -v : v; if (a > m) m = a; } for (let k = 0; k < buf.numberOfChannels; k++) { const d = buf.getChannelData(k), g = 0.9 / m; for (let i = 0; i < n; i++) d[i] *= g; for (let i = 0; i < tail; i++) d[n - 1 - i] *= i / tail; } },
  tools(c) {
    const T = {
      c, out: c.destination, node: (k, p = {}) => { const n = c['create' + k](); for (const q in p) { if (n[q] && n[q].setValueAtTime) n[q].value = p[q]; else n[q] = p[q]; } return n; },
      /** Attack, optional hold, exponential decay. d = 0 sustains. */
      env: (to, v, a, d = 0, at = 0) => { const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + a); if (d) g.gain.setTargetAtTime(0, at + a, d); g.connect(to); return g; },
      osc: (to, type, f, det = 0, at = 0, end = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(at); if (end) o.stop(end); return o; },
      sin: (f, v, d, a = 0.002, at = 0, to = c.destination) => { if (f > 17000) return null; return T.osc(T.env(to, v, a, d, at), 'sine', f, 0, at, Math.min(c.length / c.sampleRate, at + a + d * 9)); },
      vib: (o, hz, cents, late = 0) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = hz; g.gain.setValueAtTime(0, 0); g.gain.setTargetAtTime(cents, late, 0.25); l.connect(g); g.connect(o.detune); l.start(); },
      hiss: (to, at = 0) => { const b = c.createBuffer(1, c.length, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.connect(to); s.start(at); return s; },
      filt: (to, type, f, Q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; n.connect(to); return n; },
      pan: (to, p) => { if (!c.createStereoPanner || c.destination.channelCount < 2) return to; const n = c.createStereoPanner(); n.pan.value = p; n.connect(to); return n; },
      /** A section of players: detuned saws, each with its own vibrato and seat. */
      choir: (to, f, n, spread, vib = 7) => { for (let i = 0; i < n; i++) { const o = T.osc(T.pan(to, n > 1 ? (i / (n - 1) - 0.5) * 1.5 : 0), 'sawtooth', f, (i / Math.max(1, n - 1) - 0.5) * 2 * spread + Math.random() * 3); if (vib) T.vib(o, 4.9 + Math.random() * 0.9, vib * (0.7 + Math.random() * 0.6), 0.15); } },
    }; return T;
  },
  kit: {
    piano: [[43, 57, 71, 83], 4.6, 1, (T, f) => { const lp = T.filt(T.out, 'lowpass', 2400 + f * 2.2, 0.4), long = (261 / f) ** 0.4; for (const s of [-1, 1]) for (let n = 1; n < 10; n++) T.sin(f * n * Math.sqrt(1 + 0.0005 * n * n) * (1 + s * 0.00045), 0.5 / n ** 1.35 * (n === 7 ? 0.4 : 1), 1.25 * long / (1 + n * 0.5), 0.004, 0, lp); T.hiss(T.env(T.filt(T.out, 'bandpass', 900 + f, 1), 0.08, 0.001, 0.012)); }],
    celesta: [[72, 84], 2.6, 1, (T, f) => { T.sin(f, 1, 0.62); T.sin(f * 2.003, 0.16, 0.3); T.sin(f * 4.01, 0.14, 0.09); T.sin(f * 7.1, 0.05, 0.03); T.hiss(T.env(T.filt(T.out, 'bandpass', 3200, 1.5), 0.05, 0.001, 0.006)); }],
    glock: [[84, 96], 2.6, 1, (T, f) => { T.sin(f, 1, 0.7); T.sin(f * 2.756, 0.24, 0.22); T.sin(f * 5.404, 0.08, 0.06); }],
    chime: [[62], 5.5, 1, (T, f) => { [[0.5, 0.22, 1.5], [1, 0.8, 1.6], [2.0, 0.55, 1.1], [3.01, 0.38, 0.75], [4.17, 0.24, 0.45], [5.43, 0.13, 0.28], [6.8, 0.08, 0.16]].forEach(([k, v, d]) => { T.sin(f * k, v, d, 0.003); T.sin(f * k * 1.0016, v * 0.4, d, 0.003); }); }],
    strings: [[45, 58, 70, 81], 7, 2, (T, f) => { const hp = T.filt(T.out, 'highpass', f * 0.75), lp = T.filt(hp, 'lowpass', Math.min(4300, 700 + f * 3.6), 0.3); T.choir(T.env(lp, 1, 0.2), f, 7, 11, 8); }],
    spicc: [[45, 57, 69], 0.7, 2, (T, f) => { const lp = T.filt(T.out, 'lowpass', 900, 0.5); lp.frequency.setValueAtTime(Math.min(5200, 1500 + f * 5), 0); lp.frequency.setTargetAtTime(500 + f, 0, 0.07); T.choir(T.env(lp, 1, 0.007, 0.085), f, 5, 9, 0); T.hiss(T.env(T.filt(T.out, 'bandpass', 2600, 0.8), 0.12, 0.002, 0.014)); }],
    pizz: [[45, 60, 72], 1, 1, (T, f) => { const lp = T.filt(T.out, 'lowpass', 600, 0.6); lp.frequency.setValueAtTime(3600, 0); lp.frequency.setTargetAtTime(260 + f, 0, 0.035); const e = T.env(lp, 1, 0.002, 0.17); T.osc(e, 'triangle', f); T.osc(T.env(lp, 0.3, 0.002, 0.08), 'sawtooth', f, 4); T.osc(T.env(lp, 0.3, 0.002, 0.08), 'sawtooth', f, -5); }],
    horn: [[52, 64], 5, 1, (T, f) => { const lp = T.filt(T.out, 'lowpass', f * 1.4, 0.7); lp.frequency.linearRampToValueAtTime(f * 5.2, 0.09); lp.frequency.setTargetAtTime(f * 3.3, 0.1, 0.25); const e = T.env(lp, 1, 0.05); for (const d of [-6, 0, 5]) T.vib(T.osc(e, 'sawtooth', f, d), 5.1, 5, 0.5); }],
    trumpet: [[62, 74], 4, 1, (T, f) => { const lp = T.filt(T.out, 'lowpass', f * 2, 0.8); lp.frequency.linearRampToValueAtTime(Math.min(9000, f * 9), 0.045); lp.frequency.setTargetAtTime(Math.min(6500, f * 5.4), 0.05, 0.2); const e = T.env(lp, 1, 0.024); for (const d of [-4, 3]) T.vib(T.osc(e, 'sawtooth', f, d), 5.6, 7, 0.35); }],
    choir: [[57, 69], 7, 2, (T, f) => { const e = T.env(T.out, 1, 0.42), body = T.filt(e, 'lowpass', f * 1.6, 0.5), g = T.node('Gain', { gain: 1 }); g.connect(body); for (const [q, w, v] of [[620, 5, 1.1], [1060, 7, 0.8], [2550, 9, 0.35], [3300, 9, 0.18]]) { const a = T.node('Gain', { gain: v }); a.connect(e); g.connect(T.filt(a, 'bandpass', q, w)); } T.choir(g, f, 8, 14, 13); T.hiss(T.env(T.filt(T.out, 'bandpass', 2400, 0.7), 0.012, 0.5)); }],
    flute: [[72, 84], 4, 1, (T, f) => { const e = T.env(T.out, 1, 0.055); T.vib(T.osc(e, 'sine', f), 5.3, 11, 0.25); T.vib(T.osc(T.env(T.out, 0.18, 0.04), 'sine', f * 2), 5.3, 11, 0.25); T.sin(f * 3, 0.05, 0.6, 0.03); T.hiss(T.env(T.filt(T.out, 'bandpass', f * 2, 2), 0.1, 0.03, 0.09)); }],
    bass: [[33, 43], 1.5, 1, (T, f) => { T.sin(f, 1, 0.34, 0.006); T.sin(f * 2, 0.4, 0.2, 0.004); T.sin(f * 3, 0.18, 0.1, 0.003); T.hiss(T.env(T.filt(T.out, 'lowpass', 700, 0.7), 0.1, 0.002, 0.02)); }],
    timp: [[45], 2, 1, (T, f) => { for (const [k, v, d] of [[1, 1, 0.42], [1.5, 0.5, 0.3], [1.99, 0.32, 0.22], [2.44, 0.2, 0.14]]) { const o = T.sin(f * k, v, d, 0.003); o.frequency.setValueAtTime(f * k * 1.07, 0); o.frequency.setTargetAtTime(f * k, 0, 0.03); } T.hiss(T.env(T.filt(T.out, 'lowpass', 480, 0.7), 0.7, 0.001, 0.022)); }],
    drum: [[60], 1, 1, (T) => { const o = T.sin(52, 1.2, 0.17, 0.002); o.frequency.setValueAtTime(130, 0); o.frequency.setTargetAtTime(52, 0, 0.035); T.hiss(T.env(T.filt(T.out, 'lowpass', 900, 0.7), 0.5, 0.001, 0.028)); }],
    snare: [[60, 62], 0.4, 1, (T) => { T.hiss(T.env(T.filt(T.filt(T.out, 'highpass', 900), 'lowpass', 7600), 0.9, 0.001, 0.055)); T.sin(196, 0.5, 0.035, 0.001); T.sin(291, 0.25, 0.022, 0.001); }],
    sleigh: [[60, 62, 64], 0.5, 1, (T) => { for (let j = 0; j < 6; j++) { const at = j * 0.007 + Math.random() * 0.012, v = j ? 0.5 : 1; for (let k = 0; k < 4; k++) T.sin(3900 + Math.random() * 5200, 0.2 * v, 0.03 + Math.random() * 0.035, 0.001, at); } T.hiss(T.env(T.filt(T.out, 'highpass', 6400), 0.13, 0.002, 0.03)); }],
    clop: [[60, 65], 0.2, 1, (T, f) => { const o = T.sin(f * 3.3, 1, 0.016, 0.001); o.frequency.setTargetAtTime(f * 2.7, 0, 0.01); T.hiss(T.env(T.filt(T.out, 'bandpass', f * 6, 2), 0.35, 0.001, 0.008)); }],
    crash: [[60], 3.4, 2, (T) => { for (const p of [-0.7, 0.7]) { T.hiss(T.env(T.filt(T.pan(T.out, p), 'highpass', 3600), 0.5, 0.004, 0.55)); T.hiss(T.env(T.filt(T.pan(T.out, p), 'bandpass', 5200 + p * 900, 0.8), 0.5, 0.002, 0.13)); } }],
    swell: [[60], 1.9, 2, (T) => { for (const p of [-0.7, 0.7]) { const g = T.c.createGain(); g.connect(T.pan(T.out, p)); g.gain.setValueAtTime(0.001, 0); g.gain.exponentialRampToValueAtTime(0.6, 1.72); g.gain.setTargetAtTime(0, 1.72, 0.03); T.hiss(T.filt(g, 'highpass', 3000)); } }],
    shimmer: [[60], 3.4, 2, (T) => { const S = [0, 2, 4, 7, 9]; for (let i = 0; i < 24; i++) { const n = 110 - i * 1.7, f = midi(86 + S[(24 - i) % 5] + 12 * Math.floor((n - 86) / 12)), at = i * 0.052 + Math.random() * 0.012, to = T.pan(T.out, 0.7 - i / 23 * 1.4); T.sin(f, 0.32, 0.34, 0.002, at, to); T.sin(f * 2.76, 0.07, 0.1, 0.001, at, to); } }],
  },
};

/** level, seat (-1 left, 1 right), hall */
const MIXER = {
  piano: [0.5, -0.12, 0.3], celesta: [0.46, 0.24, 0.42], glock: [0.24, 0.32, 0.45], chime: [0.34, 0.1, 0.5], strings: [0.85, 0, 0.4], spicc: [0.3, -0.2, 0.22], pizz: [0.5, 0.14, 0.28], horn: [0.52, -0.26, 0.42], trumpet: [0.42, 0.22, 0.4], choir: [0.55, 0, 0.55], flute: [0.38, -0.18, 0.42],
  bass: [0.36, 0.05, 0.06], timp: [0.4, 0.12, 0.3], drum: [0.34, 0, 0.16], snare: [0.5, -0.08, 0.24], sleigh: [0.62, 0.3, 0.24], clop: [0.34, -0.34, 0.24], crash: [0.32, 0, 0.35], swell: [0.3, 0, 0.3], shimmer: [0.22, 0, 0.5],
};

// ---- notation ---------------------------------------------------------------------------------------------
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pcOf = s => (PITCH[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus: [0, 5, 7], '7sus': [0, 5, 7, 10], m6: [0, 3, 7, 9], add9: [0, 2, 4, 7] };
const chordOf = s => { const [, r, q, b] = /^([A-G][#b]?)([^/]*)(?:\/(.+))?$/.exec(s), p = pcOf(r); return { name: s, r: p, b: b ? pcOf(b) : p, t: QUAL[q].map(i => (p + i) % 12) }; };
/** "F#5.3 r.1 D5.2 | ..." -> bars of { at, n, d }, lengths in steps. */
const barsOf = s => s.split('|').map(b => { let at = 0; const out = []; for (const w of b.trim().split(/\s+/)) { const [n, d] = w.split('.'); if (n !== 'r') out.push({ at, n: 12 * (+n.slice(-1) + 1) + PITCH[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0), d: +d }); at += +d; } return out; });
const above = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12, voicing = (ch, lo, n = 4) => ch.t.map(p => above(p, lo)).sort((a, b) => a - b).slice(0, n);
const part = (ch, mel, x = {}) => ({ ch: ch.trim().split(/\s+/).map(chordOf), mel: barsOf(mel), ...x });

const TUNES = {
  menu: {
    gain: 1.5, steps: 6, loop: 1, form: ['in', 'A', 'A2', 'B', 'A2', 'C'], tail: 0,
    len: S => 60 / 93 / 2 * (S.bar === S.P.ch.length - 1 && S.i > 2 ? 1.07 : 1),
    parts: {
      in: part('D Gmaj7 D A7sus', 'r.6 | r.6 | r.2 A5.2 D6.2 | E6.6'),
      A: part('D A/C# Bm7 G D/F# Em7 Gm6 A7sus', 'F#5.3 E5.1 D5.2 | E5.4 C#5.2 | D5.3 C#5.1 B4.2 | B4.4 D5.2 | A5.3 G5.1 F#5.2 | G5.4 E5.2 | E5.2 G5.2 Bb5.2 | A5.6'),
      A2: part('D F#m G Gm D/A Bm Em7 D', 'F#5.3 E5.1 D5.2 | C#5.4 F#5.2 | B5.3 A5.1 G5.2 | Bb5.4 G5.2 | A5.3 F#5.1 D5.2 | F#5.2 E5.2 D5.2 | E5.3 G5.1 E5.2 | D5.6'),
      B: part('G A F#m Bm Em A Bb C Dsus/A A7', 'D5.4 B4.2 | C#5.3 D5.1 E5.2 | A5.4 F#5.2 | F#5.6 | G5.3 F#5.1 E5.2 | E5.2 F#5.2 G5.2 | F5.4 D5.2 | E5.3 G5.3 | D5.6 | C#5.4 E5.2'),
      C: part('Dmaj7 Gmaj7 Dmaj7 Gmaj7 Bm F#m G A7', 'r.2 C#6.2 A5.2 | B5.4 F#5.2 | r.2 C#6.2 A5.2 | F#5.6 | r.2 D6.2 B5.2 | C#6.4 A5.2 | B5.3 A5.1 G5.2 | E5.3 A5.3'),
    },
    play(S, D, t, i, ch, mel, last) {
      const odd = S.pass % 2, k = S.key, bar = S.bar, L = S.barLen, sing = k === 'B' || (odd && k === 'A') ? 'strings' : k === 'C' || k === 'in' ? 'celesta' : 'piano', b = above(ch.b, 38), up = voicing(ch, 57);
      // piano: rolling left hand, thinner in the interlude
      const roll = [b, up[1], up[2], above(ch.r, 69), up[2], up[1]]; if (k === 'C' || k === 'in' ? i % 2 === 0 : true) D.note('piano', t, roll[i] - (i ? 0 : 0), (i ? 0.2 : 0.34) * (k === 'B' ? 0.8 : 1));
      if (mel) { const d = mel.d * S.sec; if (sing === 'piano') { D.note('piano', t, mel.n, 0.62); D.note('celesta', t + 0.008, mel.n + 12, 0.2); } else if (sing === 'strings') { D.note('strings', t, mel.n, 0.5, d * 0.98, 0.16); D.note(odd ? 'flute' : 'celesta', t, mel.n + (odd ? 0 : 12), odd ? 0.4 : 0.26, d * 0.9, 0.1); } else D.note('celesta', t, mel.n, 0.62); if (odd && k === 'A2') D.note('strings', t, mel.n, 0.3, d * 0.98, 0.18); }
      if (i === 0) {
        if (k !== 'in' || bar > 1) for (const n of voicing(ch, k === 'B' ? 55 : 54)) D.note('strings', t, n, k === 'C' ? 0.1 : 0.13, L * 0.98, 0.35); if (k !== 'C' && k !== 'in') { D.note('strings', t, b, 0.19, L * 0.95, 0.25); D.note('pizz', t, b, 0.3); }
        if (k === 'B' || (odd && k === 'A2')) for (const n of up.slice(0, 3)) D.note('choir', t, n + 3 > 60 ? n : n, 0.2, L, 0.4); if (bar === 0 && k !== 'in') D.note('chime', t, above(ch.r, 62), 0.32);
      }
      if (k === 'B' && i === 3 && bar < 8) D.note('horn', t, above(ch.t[1], 57), 0.2, L * 0.45, 0.15);
      if (k === 'C') { const a = voicing(ch, 74); if (i !== 0) D.note('glock', t, a[(i + bar) % a.length] + (i % 3 === 2 ? 12 : 0), 0.24); } else if (i === 4 && bar % 2 === 1 && k !== 'in') D.note('glock', t, above(ch.t[2], 86), 0.3);
      if (k === 'A2' || (odd && k !== 'C')) { if (i % 2 === 0) D.note('sleigh', t, 0, i ? 0.28 : 0.5); } if (last && i === 1) D.note('shimmer', t, 0, 0.7);
    },
  },
  battle: {
    gain: 1.15, steps: 16, loop: 0, form: ['A', 'A', 'B', 'A', 'C', 'B', 'D'], tail: 0, len: S => 60 / (131 + 9 * smooth(1, 2, S.x)) / 4,
    parts: {
      A: part('Dm Dm Bb C Dm F Gm A7', 'D5.6 E5.2 F5.4 A5.4 | G5.6 F5.2 E5.4 D5.4 | F5.6 D5.2 Bb4.4 D5.4 | E5.8 G5.8 | A5.6 A5.2 D6.4 A5.4 | C6.6 A5.2 F5.4 A5.4 | Bb5.6 A5.2 G5.4 F5.4 | E5.8 C#5.8'),
      B: part('F C Dm Bb F C/E Bb C', 'C5.4 F5.4 A5.6 G5.2 | G5.8 E5.4 C5.4 | D5.4 F5.4 A5.6 D6.2 | D6.8 Bb5.8 | C6.6 Bb5.2 A5.4 F5.4 | G5.6 A5.2 G5.4 E5.4 | F5.4 G5.4 A5.4 Bb5.4 | G5.8 C6.8'),
      C: part('Gm Dm Eb Bb Gm F A7sus A7', 'Bb5.4 A5.2 G5.2 D5.8 | A5.4 G5.2 F5.2 D5.8 | G5.4 F5.2 Eb5.2 Bb4.8 | D5.4 Eb5.4 F5.8 | G5.4 A5.4 Bb5.4 D6.4 | C6.8 A5.8 | A5.4 D6.4 E6.8 | C#6.8 A5.4 E5.4'),
      D: part('Dm Dm Bb Bb Gm Gm A7sus A7', 'D6.2 r.2 A5.2 r.2 F5.2 A5.2 r.4 | D6.2 r.2 A5.2 r.2 E5.2 F5.2 r.4 | D6.2 r.2 Bb5.2 r.2 F5.2 Bb5.2 r.4 | F6.2 r.2 D6.2 r.2 Bb5.2 C6.2 r.4 | D6.2 r.2 Bb5.2 r.2 G5.2 Bb5.2 r.4 | G6.2 r.2 D6.2 r.2 Bb5.2 A5.2 r.4 | A5.2 r.2 D6.2 r.2 E6.4 D6.4 | C#6.4 E6.4 A6.8'),
    },
    play(S, D, t, i, ch, mel, last) {
      const x = S.x, k = S.key, hot = smooth(0.35, 0.95, x), fin = smooth(1.25, 1.9, x), L = S.barLen, bar = S.bar, b = above(ch.b, 38), v = voicing(ch, 57), odd = (S.pass * 7 + S.f) % 2, calm = 1 - hot;
      const P = [0, -1, 0, 1, 2, -1, 1, -1, 0, -1, 0, 1, 2, 1, 0, 1][i]; if (P >= 0 && k !== 'D') D.note('spicc', t, v[P % v.length], (0.34 + 0.16 * hot) * (i % 4 ? 0.8 : 1.1)); if (k === 'D' && i % 2 === 0) D.note('pizz', t, v[(i / 2) % v.length], 0.36);
      if ([0, 6, 8, 14].includes(i)) D.note('bass', t, b + (i === 14 && ch.b < 8 ? 7 : 0), 0.6 + 0.15 * hot); if (hot > 0.1 && i % 2 === 0 && k !== 'D') D.note('spicc', t, b, 0.5 * hot);
      if (i === 0) { for (const n of voicing(ch, 55, 3)) D.note('strings', t, n, 0.13 + 0.07 * hot, L * 0.97, 0.12); if (fin > 0.05) for (const n of voicing(ch, 62, 3)) D.note('choir', t, n, 0.3 * fin, L, 0.25); if (bar === 0 || fin > 0.4) D.note('chime', t, above(ch.r, 60), bar === 0 ? 0.42 : 0.24); }
      // bells and drums
      D.note('sleigh', t, 0, i % 4 === 0 ? 0.42 : i % 2 === 0 ? 0.24 : 0.12 * hot); if (i === 0 || (i === 8 && bar % 2)) D.note('timp', t, above(i ? ch.t[2] : ch.b, 40), 0.42 + 0.25 * hot); if (last && i >= 8) D.note('timp', t, above(9, 40), 0.12 + (i - 8) * 0.045 * (0.6 + 0.5 * hot));
      if ((k === 'C' || k === 'D') && i % 4 !== 1) D.note('clop', t, i % 8 < 4 ? 65 : 60, (i % 4 === 0 ? 0.55 : 0.3) * (1 - 0.6 * hot)); if (hot > 0.05) { const d = [1, 0, 0, 0.45, 0, 0, 0.75, 0, 1, 0, 0, 0.45, 0, 0.4, 0.75, 0.5][i], s = [0, 0, 0.2, 0, 1, 0, 0.24, 0.16, 0, 0, 0.28, 0.16, 1, 0, 0.28, 0.4][i]; if (d) D.note('drum', t, 0, d * 0.75 * hot); if (s) D.note('snare', t, 0, s * (last && i > 7 ? 1.2 : 0.8) * hot); }
      if (bar === 0 && i === 0 && hot > 0.3) D.note('crash', t, 0, 0.7 * hot); if (last && i === 0) D.note('swell', t + L - 1.75, 0, 0.5 + 0.4 * hot);
      if (!mel) return; const d = mel.d * S.sec * 0.94, n = mel.n;
      if (k === 'D') { D.note('celesta', t, n, 0.6); D.note('glock', t, n + 12, 0.25 + 0.2 * hot); return; }
      // Quiet stretches carry the tune on pizzicato and bells in alternate sections only; fights hand it to the brass.
      if (calm > 0.05 && odd === 0) { D.note('pizz', t, n, 0.6 * calm); D.note(k === 'C' ? 'flute' : 'celesta', t, n, 0.36 * calm, d, 0.08); }
      if (hot > 0.05) { D.note('horn', t, n - 12, 0.72 * hot, d, 0.1); if (k === 'B') D.note('strings', t, n, 0.42 * hot, d, 0.1); else D.note('trumpet', t, n, 0.5 * hot, d, 0.07); if (n > 73) D.note('glock', t, n + 12, 0.24 * hot); if (fin > 0.2) D.note('strings', t, n + 12 > 88 ? n : n + 12, 0.3 * fin, d, 0.1); }
    },
  },
  win: {
    gain: 1.1, steps: 8, form: ['A'], tail: 2.6, len: () => 60 / 126 / 2, parts: { A: part('D Bb C D D', 'A4.1 A4.1 D5.2 D5.1 E5.1 F#5.2 | F5.3 D5.1 Bb5.4 | G5.3 E5.1 C6.4 | D6.8 | D6.8') },
    play(S, D, t, i, ch, mel) {
      const L = S.barLen, bar = S.bar, end = bar > 2; if (mel) { const d = mel.d * S.sec * 0.95; D.note('trumpet', t, mel.n, 0.85, d, 0.1); D.note('horn', t, mel.n - 12, 0.9, d, 0.12); D.note('strings', t, mel.n, 0.5, d, 0.12); D.note('glock', t, mel.n + 12, 0.5); }
      if (i === 0 && bar < 4) { for (const n of voicing(ch, 55)) D.note('strings', t, n, 0.3, L * (bar === 3 ? 2.1 : 1), bar === 3 ? 0.6 : 0.1); if (bar > 0) for (const n of voicing(ch, 62, 3)) D.note('choir', t, n, 0.6, L * (bar === 3 ? 2 : 1), bar === 3 ? 0.7 : 0.2); D.note('chime', t, above(ch.r, 60), end ? 0.9 : 0.5); if (bar % 3 === 0) D.note('crash', t, 0, 0.9); }
      D.note('sleigh', t, 0, i % 2 ? 0.34 : 0.6); if (!end && [0, 2, 3, 4, 6].includes(i)) { D.note('timp', t, above(ch.b, 40), i ? 0.5 : 0.85); D.note('snare', t, 0, i % 4 ? 0.4 : 0.8); D.note('bass', t, above(ch.b, 38), 0.7); } if (bar === 2 && i > 3) { D.note('timp', t, 45, 0.4 + i * 0.05); D.note('timp', t + S.sec / 2, 45, 0.4 + i * 0.05); }
      if (bar === 2 && i === 0) D.note('swell', t + L - 1.75, 0, 0.9); if (end) { const run = [74, 78, 81, 86, 90, 93, 98, 93, 90, 86, 93, 90, 86, 81, 86, 90], q = (bar - 3) * 8 + i; D.note('celesta', t, run[q], 0.6 - q * 0.02); D.note('celesta', t + S.sec / 2, run[q] + (q % 2 ? -5 : 5), 0.4 - q * 0.014); }
      if (end && (bar === 3 ? i === 0 : i === 0 || i === 3 || i === 4)) { D.note('timp', t, 38, 0.95); D.note('drum', t, 0, 0.8); D.note('bass', t, 38, 0.9); if (bar === 4) for (const n of [50, 57, 62, 66]) D.note('horn', t, n, 0.45, i === 4 ? S.sec * 4 : S.sec * 0.8, i === 4 ? 0.5 : 0.08); } if (bar === 4 && i === 4) { D.note('crash', t, 0, 0.8); D.note('shimmer', t, 0, 1); }
    },
  },
  lose: {
    gain: 1.6, steps: 8, form: ['A'], tail: 2.4, len: S => 60 / 88 / 2 * (S.bar === 1 && S.i > 5 ? 1.15 : 1), parts: { A: part('Dm Bbmaj7 Dm', 'A5.3 G5.1 F5.2 E5.2 | D5.4 F5.2 C5.2 | D5.8') },
    play(S, D, t, i, ch, mel) {
      const L = S.barLen, v = voicing(ch, 53); if (mel) { D.note('piano', t, mel.n, 0.6); D.note('celesta', t, mel.n + 12, 0.13); } if (i === 0) { D.note('strings', t, above(ch.b, 38), 0.4, L * (S.bar === 2 ? 1.3 : 0.98), 0.4); for (const n of v) D.note('strings', t, n, 0.2, L * (S.bar === 2 ? 1.2 : 0.98), 0.5); for (const n of v.slice(0, 2)) D.note('choir', t, n, 0.16, L, 0.5); D.note('piano', t, above(ch.b, 38), 0.5); if (S.bar === 2) { D.note('chime', t, 62, 0.24); D.note('drum', t, 0, 0.3); } } else if (i % 2 === 0 && S.bar < 2) D.note('piano', t, v[(i / 2) % v.length], 0.2); if (S.bar === 2 && i === 4) D.note('celesta', t, 93, 0.2);
    },
  },
};

// ---- playback ---------------------------------------------------------------------------------------------
/** One playing piece: a fader and a channel strip per instrument, so two pieces can cross-fade. */
class Deck {
  constructor(c, dry, hall, fade = 0.6, level = 1) { this.c = c; this.out = c.createGain(); this.out.gain.setValueAtTime(0.0001, c.currentTime); this.out.gain.linearRampToValueAtTime(level, c.currentTime + fade); this.out.connect(dry); this.wet = c.createGain(); this.wet.connect(hall); this.wet.gain.setValueAtTime(0.0001, c.currentTime); this.wet.gain.linearRampToValueAtTime(level, c.currentTime + fade); this.strips = {}; this.on = true; this.count = 0; }
  strip(name) { const c = this.c, [v, p, w] = MIXER[name], g = c.createGain(); g.gain.value = v; let o = g; if (c.createStereoPanner && p) { o = c.createStereoPanner(); o.pan.value = p; g.connect(o); } o.connect(this.out); const s = c.createGain(); s.gain.value = w; o.connect(s); s.connect(this.wet); return this.strips[name] = g; }
  /** n = 0 plays an unpitched sound; dur holds a sustained one, then lets it go over `rel` seconds. */
  note(name, t, n, v, dur = 0, rel = 0.1) {
    if (!this.on || v < 0.012) return; const set = Band.I[name]; if (!set) return; const c = this.c; t = Math.max(c.currentTime, t + (Math.random() - 0.5) * 0.007); v *= 0.93 + Math.random() * 0.14; let s = set[0]; if (n) { for (const q of set) if (Math.abs(q.b - n) < Math.abs(s.b - n)) s = q; } else s = set[Math.floor(Math.random() * set.length)];
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = s.buf; if (n) src.playbackRate.value = 2 ** ((n - s.b) / 12); g.gain.setValueAtTime(v, t); src.connect(g); g.connect(this.strips[name] || this.strip(name)); src.start(t); this.count++; if (dur) { g.gain.setTargetAtTime(0, t + dur, rel); src.stop(t + dur + rel * 7); } src.onended = () => g.disconnect();
  }
  fade(sec) { const t = this.c.currentTime; for (const g of [this.out.gain, this.wet.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); } this.on = false; setTimeout(() => { this.out.disconnect(); this.wet.disconnect(); }, sec * 1000 + 300); }
}
/** Walks a tune step by step. Knows nothing about real time: the caller says when each step sounds. */
class Score {
  constructor(name, deck) { this.name = name; this.T = TUNES[name]; this.D = deck; this.f = 0; this.bar = 0; this.i = 0; this.pass = 0; this.x = 0; this.done = false; this.key = this.T.form[0]; this.P = this.T.parts[this.key]; }
  step(t, level = 0) {
    const T = this.T, P = this.P, i = this.i; this.x += clamp(level - this.x, -0.02, 0.05); this.sec = T.len(this); this.barLen = this.sec * T.steps; const mel = P.mel[this.bar].find(m => m.at === i); T.play(this, this.D, t, i, P.ch[this.bar], mel, this.bar === P.ch.length - 1);
    if (++this.i >= T.steps) { this.i = 0; if (++this.bar >= P.ch.length) { this.bar = 0; if (++this.f >= T.form.length) { if (T.loop === undefined) this.done = true; else { this.f = T.loop; this.pass++; } } this.key = T.form[this.f % T.form.length]; this.P = T.parts[this.key]; } } return this.sec;
  }
}
