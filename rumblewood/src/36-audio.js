// All sound is synthesised here: no samples, no downloads. Tonal cues share D minor pentatonic so they sit with the score.
class Syn {
  constructor(sr, dur) { this.sr = sr; this.o = new Float32Array(Math.ceil(sr * dur)); }
  /** Oscillator gliding f0->f1 with an attack/decay envelope. */
  tone({ f0, f1 = f0, glide = 0.08, at = 0, dur = 0.3, a = 0.002, d = 0.1, vol = 1, type = 'sin', vib = 0, vr = 6, fm = 0, fr = 2, fd = 0.1 }) {
    const { sr, o } = this, i0 = Math.floor(at * sr), n = Math.min(o.length - i0, Math.floor(dur * sr)); let p = Math.random() * 0.01, q = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, f = (f1 + (f0 - f1) * Math.exp(-t / glide)) * (1 + vib * Math.sin(TAU * vr * t)); q += f * fr / sr; p += (f + (fm ? fm * f * Math.exp(-t / fd) * Math.sin(TAU * q) : 0)) / sr; const x = p - Math.floor(p);
      const w = type === 'sin' ? Math.sin(TAU * x) : type === 'tri' ? 1 - 4 * Math.abs(x - 0.5) : type === 'saw' ? 2 * x - 1 : x < 0.5 ? 0.8 : -0.8; o[i0 + i] += w * vol * Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / d) * Math.min(1, (n - i) / (sr * 0.006));
    } return this;
  }
  /** Noise through a sweeping state-variable filter. mode: 'lp' | 'bp' | 'hp'. */
  noise({ f0 = 1000, f1 = f0, glide = 0.1, q = 0.9, mode = 'lp', at = 0, dur = 0.3, a = 0.001, d = 0.08, vol = 1, grit = 0 }) {
    const { sr, o } = this, i0 = Math.floor(at * sr), n = Math.min(o.length - i0, Math.floor(dur * sr)); let lo = 0, bp = 0, hold = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, f = Math.min(sr * 0.17, f1 + (f0 - f1) * Math.exp(-t / glide)), k = 2 * Math.sin(Math.PI * f / sr); if (!grit || i % grit === 0) hold = Math.random() * 2 - 1; const hi = hold - lo - bp / q; bp += k * hi; lo += k * bp;
      o[i0 + i] += (mode === 'lp' ? lo : mode === 'bp' ? bp : hi) * vol * Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / d) * Math.min(1, (n - i) / (sr * 0.006));
    } return this;
  }
  drive(k) { const o = this.o; for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k); return this; }
  echo(time, fb, mix) { const o = this.o, d = Math.floor(time * this.sr); for (let i = d; i < o.length; i++) o[i] += o[i - d] * fb * mix; return this; }
  done(peak = 0.9) { let m = 1e-6; for (const v of this.o) m = Math.max(m, Math.abs(v)); const k = peak / m; for (let i = 0; i < this.o.length; i++) this.o[i] *= k; return this.o; }
}
const midi = n => 440 * 2 ** ((n - 69) / 12);
const bell = (s, n, at, vol = 1, d = 0.25) => s.tone({ f0: midi(n), at, dur: d * 5, d, vol }).tone({ f0: midi(n) * 3.93, at, dur: 0.2, d: 0.04, vol: vol * 0.4 }).tone({ f0: midi(n) * 9.2, at, dur: 0.06, d: 0.012, vol: vol * 0.2 });

/** name: [duration, peak level, recipe] */
const SFX = {
  shoot_scatter: [0.55, 0.95, s => s.noise({ f0: 5200, f1: 300, glide: 0.05, d: 0.11, vol: 1.3 }).tone({ f0: 210, f1: 42, glide: 0.05, d: 0.13, vol: 1.2 }).noise({ f0: 2600, mode: 'bp', q: 1.4, d: 0.02, vol: 1.2 }).noise({ f0: 900, f1: 200, at: 0.05, d: 0.16, dur: 0.45, vol: 0.35 }).drive(2.1)],
  shoot_rattle: [0.2, 0.62, s => s.noise({ f0: 4300, f1: 900, glide: 0.02, d: 0.034, vol: 1.1 }).tone({ f0: 330, f1: 95, glide: 0.018, d: 0.045, vol: 1 }).noise({ f0: 6500, mode: 'hp', at: 0.03, d: 0.02, dur: 0.1, vol: 0.18 }).drive(1.7)],
  shoot_longfang: [1.0, 1, s => s.noise({ f0: 9000, f1: 420, glide: 0.035, d: 0.09, vol: 1.5 }).tone({ f0: 920, f1: 52, glide: 0.045, d: 0.2, vol: 1.1 }).tone({ f0: 1900, f1: 500, glide: 0.09, d: 0.12, vol: 0.18, type: 'saw' }).noise({ f0: 1300, f1: 260, at: 0.06, d: 0.3, dur: 0.9, vol: 0.4 }).drive(2.3)],
  shoot_gourd: [0.42, 0.8, s => s.tone({ f0: 130, f1: 300, glide: 0.05, d: 0.09, vol: 1.2 }).tone({ f0: 420, f1: 90, glide: 0.03, d: 0.05, vol: 0.8 }).noise({ f0: 1400, f1: 300, d: 0.07, vol: 0.6 }).drive(1.5)],
  shoot_hive: [0.5, 0.6, s => s.tone({ f0: 210, f1: 260, type: 'saw', a: 0.02, d: 0.16, vol: 0.5, vib: 0.09, vr: 31 }).tone({ f0: 318, f1: 380, type: 'saw', a: 0.03, d: 0.14, vol: 0.35, vib: 0.1, vr: 27 }).noise({ f0: 900, mode: 'bp', q: 2, d: 0.05, vol: 0.9 })],
  swing_claws: [0.24, 0.45, s => s.noise({ f0: 900, f1: 4200, glide: 0.06, mode: 'bp', q: 1.6, a: 0.03, d: 0.05, vol: 1 })],
  swing_hammer: [0.45, 0.62, s => s.noise({ f0: 260, f1: 1500, glide: 0.13, mode: 'bp', q: 1.5, a: 0.11, d: 0.09, vol: 1 }).tone({ f0: 80, f1: 150, glide: 0.1, a: 0.09, d: 0.1, vol: 0.4 })],
  hit_flesh: [0.16, 0.6, s => s.noise({ f0: 2100, f1: 500, glide: 0.02, d: 0.03, vol: 1 }).tone({ f0: 400, f1: 150, glide: 0.02, d: 0.05, vol: 0.9 }).tone({ f0: 1175, d: 0.02, dur: 0.1, vol: 0.35 })],
  hit_melee: [0.34, 0.85, s => s.noise({ f0: 3200, f1: 260, glide: 0.03, d: 0.06, vol: 1.2 }).tone({ f0: 250, f1: 60, glide: 0.035, d: 0.11, vol: 1.3 }).drive(1.8)],
  hit_armor: [0.3, 0.5, s => s.tone({ f0: 1760, d: 0.05, vol: 0.6 }).tone({ f0: 2637, d: 0.07, vol: 0.4 }).tone({ f0: 3951, d: 0.035, vol: 0.25 }).noise({ f0: 5000, mode: 'hp', d: 0.012, vol: 0.5 })],
  hurt: [0.36, 0.8, s => s.tone({ f0: 180, f1: 58, glide: 0.05, d: 0.12, vol: 1.3 }).noise({ f0: 1100, f1: 260, d: 0.07, vol: 0.8 }).drive(1.9)],
  armor_break: [0.7, 0.75, s => { s.noise({ f0: 7000, mode: 'hp', d: 0.06, vol: 0.7 }); for (let i = 0; i < 7; i++) s.tone({ f0: 1500 + i * 487, at: i * 0.028, dur: 0.3, d: 0.06, vol: 0.32 }); }],
  impact_wood: [0.14, 0.5, s => s.tone({ f0: 620, f1: 330, glide: 0.012, d: 0.022, vol: 1 }).noise({ f0: 1800, mode: 'bp', q: 1.3, d: 0.018, vol: 0.9 })],
  impact_stone: [0.16, 0.45, s => s.tone({ f0: 1450, f1: 900, glide: 0.01, d: 0.02, vol: 0.6 }).noise({ f0: 4200, mode: 'bp', q: 1.6, d: 0.02, vol: 1 })],
  crate_hit: [0.2, 0.6, s => s.tone({ f0: 260, f1: 170, glide: 0.02, d: 0.05, vol: 1.1 }).noise({ f0: 1200, mode: 'bp', q: 1.2, d: 0.03, vol: 0.9 })],
  crate_break: [0.6, 0.85, s => { s.noise({ f0: 2600, f1: 300, glide: 0.07, d: 0.09, vol: 1.2 }).tone({ f0: 190, f1: 80, d: 0.08, vol: 0.9 }); for (let i = 0; i < 6; i++) s.tone({ f0: rand(300, 900), at: 0.03 + i * 0.04 + rand(0.02), dur: 0.1, d: 0.02, vol: 0.45 }).noise({ f0: rand(1200, 3000), mode: 'bp', q: 2, at: 0.03 + i * 0.045, dur: 0.1, d: 0.02, vol: 0.4 }); s.drive(1.4); }],
  chest_open: [1.1, 0.8, s => { s.noise({ f0: 2200, f1: 400, d: 0.06, vol: 0.7 }).tone({ f0: 170, f1: 90, d: 0.07, vol: 0.6 }); [74, 77, 81, 86].forEach((n, i) => bell(s, n, 0.06 + i * 0.065, 0.5, 0.2)); }],
  boom: [1.5, 1, s => s.noise({ f0: 3600, f1: 110, glide: 0.09, d: 0.3, dur: 1.4, vol: 1.7 }).tone({ f0: 150, f1: 28, glide: 0.09, d: 0.36, dur: 1.2, vol: 1.6 }).noise({ f0: 6000, mode: 'hp', d: 0.02, vol: 0.5 }).noise({ f0: 420, f1: 90, at: 0.12, d: 0.4, dur: 1.2, vol: 0.7, grit: 3 }).drive(2.2)],
  slam: [1.2, 1, s => s.tone({ f0: 120, f1: 30, glide: 0.1, d: 0.34, dur: 1.1, vol: 1.7 }).noise({ f0: 1500, f1: 140, glide: 0.08, d: 0.16, vol: 1.1 }).noise({ f0: 7000, f1: 3000, mode: 'hp', at: 0.03, d: 0.22, dur: 0.9, vol: 0.22 }).drive(1.9)],
  thud: [0.45, 0.85, s => s.tone({ f0: 150, f1: 42, glide: 0.05, d: 0.14, vol: 1.5 }).noise({ f0: 900, f1: 200, d: 0.06, vol: 0.8 }).drive(1.7)],
  splat: [0.6, 0.8, s => { s.noise({ f0: 1700, f1: 240, glide: 0.07, d: 0.11, q: 2.4, vol: 1.1 }).tone({ f0: 240, f1: 70, d: 0.09, vol: 0.9 }); for (let i = 0; i < 5; i++) s.tone({ f0: rand(280, 520), f1: rand(700, 1200), glide: 0.05, at: 0.08 + i * 0.06, dur: 0.12, d: 0.03, vol: 0.32 }); }],
  smoke: [0.8, 0.65, s => s.noise({ f0: 500, f1: 2600, glide: 0.2, mode: 'bp', q: 0.8, a: 0.03, d: 0.2, dur: 0.8, vol: 1.2 }).tone({ f0: 700, f1: 180, glide: 0.08, d: 0.1, vol: 0.4 })],
  pop: [0.45, 0.8, s => s.tone({ f0: 300, f1: 900, glide: 0.03, d: 0.05, vol: 1 }).noise({ f0: 3000, f1: 500, d: 0.08, vol: 1 }).drive(1.5)],
  land: [0.3, 0.5, s => s.tone({ f0: 130, f1: 60, d: 0.07, vol: 1 }).noise({ f0: 700, d: 0.05, vol: 0.6 })],
  grab: [0.5, 0.95, s => s.noise({ f0: 3000, f1: 300, glide: 0.02, d: 0.05, vol: 1.3 }).tone({ f0: 300, f1: 70, glide: 0.03, d: 0.12, vol: 1.3 }).tone({ f0: 92, type: 'saw', a: 0.02, d: 0.13, vol: 0.5, vib: 0.12, vr: 24 }).drive(2)],
  death: [0.75, 0.7, s => s.tone({ f0: 620, f1: 130, glide: 0.18, d: 0.2, dur: 0.6, vol: 0.8, type: 'tri', vib: 0.05, vr: 13 }).tone({ f0: 160, f1: 60, at: 0.28, dur: 0.3, d: 0.08, vol: 1 }).noise({ f0: 700, at: 0.28, d: 0.06, vol: 0.5 })],
  kill: [0.9, 0.8, s => { [74, 81, 86].forEach((n, i) => bell(s, n, i * 0.075, 0.7, 0.22)); s.tone({ f0: 147, f1: 73, d: 0.12, vol: 0.9 }); }],
  storm_tick: [0.4, 0.55, s => s.noise({ f0: 2600, mode: 'bp', q: 3, d: 0.1, vol: 0.8, grit: 5 }).tone({ f0: 220, f1: 110, type: 'saw', d: 0.1, vol: 0.35, vib: 0.2, vr: 37 })],
  lightning: [1.8, 1, s => { s.noise({ f0: 9000, f1: 1200, mode: 'hp', d: 0.05, vol: 1.5 }); for (let i = 0; i < 6; i++) s.noise({ f0: rand(1500, 5000), mode: 'bp', q: 1, at: rand(0.18), dur: 0.12, d: 0.02, vol: 1 }); s.noise({ f0: 700, f1: 80, glide: 0.4, at: 0.06, d: 0.5, dur: 1.7, vol: 1.4, grit: 2 }).tone({ f0: 90, f1: 32, d: 0.4, dur: 1.2, vol: 1 }).drive(2); }],
  bolt_warn: [0.8, 0.4, s => s.tone({ f0: 500, f1: 1400, glide: 0.5, a: 0.3, d: 0.25, dur: 0.8, vol: 0.5, type: 'tri', vib: 0.03, vr: 22 }).noise({ f0: 5000, mode: 'hp', a: 0.5, d: 0.1, dur: 0.8, vol: 0.3, grit: 4 })],
  supply: [1.6, 0.7, s => { [62, 69, 74, 77, 81].forEach((n, i) => bell(s, n, i * 0.12, 0.55, 0.32)); s.noise({ f0: 600, f1: 1600, mode: 'bp', q: 1, a: 0.5, d: 0.4, dur: 1.5, vol: 0.4 }); }],
  zone_horn: [2.2, 0.85, s => { for (const [f, v] of [[73.4, 1], [110, 0.7], [146.8, 0.5]]) s.tone({ f0: f * 0.94, f1: f, glide: 0.15, a: 0.12, d: 0.7, dur: 2.1, type: 'saw', vol: v * 0.5, vib: 0.006, vr: 5 }).tone({ f0: f * 1.006, a: 0.14, d: 0.6, dur: 2, type: 'saw', vol: v * 0.35 }); for (let i = 1, o = s.o, y = 0; i < o.length; i++) { y += (o[i] - y) * 0.09; o[i] = y; } }],
  reload: [0.4, 0.42, s => s.noise({ f0: 2400, mode: 'bp', q: 2, d: 0.018, vol: 1 }).tone({ f0: 520, d: 0.02, vol: 0.6 }).noise({ f0: 1700, mode: 'bp', q: 2, at: 0.17, d: 0.02, vol: 0.9 })],
  reloaded: [0.3, 0.5, s => s.noise({ f0: 3200, mode: 'bp', q: 2, d: 0.015, vol: 1 }).tone({ f0: 340, f1: 260, d: 0.03, vol: 0.9 }).tone({ f0: 1175, at: 0.04, d: 0.05, vol: 0.4 })],
  empty: [0.1, 0.4, s => s.noise({ f0: 2600, mode: 'bp', q: 3, d: 0.01, vol: 1 }).tone({ f0: 900, d: 0.01, vol: 0.5 })],
  denied: [0.24, 0.4, s => s.tone({ f0: 175, type: 'sq', d: 0.05, vol: 0.5 }).tone({ f0: 147, type: 'sq', at: 0.09, d: 0.06, vol: 0.5 })],
  swap: [0.18, 0.4, s => s.noise({ f0: 1500, f1: 3500, mode: 'bp', q: 1.6, a: 0.02, d: 0.03, vol: 1 }).tone({ f0: 420, at: 0.05, d: 0.02, vol: 0.5 })],
  pickup_item: [0.4, 0.55, s => { bell(s, 81, 0, 0.7, 0.1); bell(s, 86, 0.06, 0.7, 0.13); }],
  pickup_weapon: [0.5, 0.65, s => { s.noise({ f0: 2800, mode: 'bp', q: 1.6, d: 0.025, vol: 0.9 }).tone({ f0: 210, d: 0.05, vol: 0.8 }); bell(s, 74, 0.05, 0.6, 0.14); bell(s, 81, 0.11, 0.6, 0.18); }],
  pickup_shard: [0.6, 0.55, s => { [86, 89, 93].forEach((n, i) => bell(s, n, i * 0.045, 0.6, 0.16)); }],
  eat: [1.3, 0.45, s => { for (let i = 0; i < 5; i++) s.noise({ f0: 900 + (i % 2) * 300, mode: 'bp', q: 2.2, at: i * 0.26, dur: 0.14, d: 0.035, vol: 1 }).tone({ f0: 240, f1: 360, glide: 0.03, at: i * 0.26, dur: 0.1, d: 0.03, vol: 0.5 }); }],
  healed: [0.9, 0.6, s => { [69, 74, 77, 81].forEach((n, i) => bell(s, n, i * 0.06, 0.55, 0.26)); }],
  step_grass: [0.09, 0.3, s => s.noise({ f0: 1300, f1: 600, d: 0.022, vol: 1 })], step_snow: [0.13, 0.34, s => s.noise({ f0: 2600, mode: 'bp', q: 1.4, a: 0.008, d: 0.034, vol: 1, grit: 3 })],
  step_wood: [0.12, 0.4, s => s.tone({ f0: 230, f1: 140, glide: 0.02, d: 0.03, vol: 1 }).noise({ f0: 900, d: 0.012, vol: 0.5 })], step_water: [0.26, 0.42, s => s.noise({ f0: 900, f1: 2200, mode: 'bp', q: 1.2, a: 0.012, d: 0.06, vol: 1 }).tone({ f0: 330, f1: 640, glide: 0.05, at: 0.03, d: 0.03, vol: 0.4 })],
  ability_ruko: [0.8, 0.85, s => s.noise({ f0: 500, f1: 3600, glide: 0.12, mode: 'bp', q: 0.9, a: 0.02, d: 0.2, dur: 0.8, vol: 1.4 }).noise({ f0: 700, a: 0.02, d: 0.2, dur: 0.7, vol: 0.9, grit: 4 }).tone({ f0: 220, f1: 587, glide: 0.1, d: 0.14, vol: 0.5, type: 'tri' }).drive(1.5)],
  ability_magnus: [0.7, 0.85, s => s.tone({ f0: 74, f1: 118, glide: 0.2, a: 0.05, d: 0.22, dur: 0.65, type: 'saw', vol: 1, vib: 0.07, vr: 21 }).tone({ f0: 111, f1: 170, glide: 0.2, a: 0.05, d: 0.2, dur: 0.6, type: 'saw', vol: 0.5, vib: 0.08, vr: 24 }).noise({ f0: 600, a: 0.05, d: 0.18, vol: 0.7, grit: 5 }).drive(1.7)],
  ability_torva: [1.1, 0.85, s => { s.tone({ f0: 98, f1: 78, a: 0.03, d: 0.3, dur: 0.9, type: 'saw', vol: 0.8, vib: 0.06, vr: 18 }); for (let i = 0; i < 8; i++) s.tone({ f0: 120, f1: 50, at: 0.1 + i * 0.115, dur: 0.14, d: 0.05, vol: 1.1 }); s.drive(1.6); }],
  ability_glib: [0.6, 0.75, s => s.tone({ f0: 170, f1: 760, glide: 0.13, d: 0.16, dur: 0.5, vol: 1, vib: 0.1, vr: 17 }).tone({ f0: 92, type: 'saw', a: 0.01, d: 0.09, vol: 0.5, vib: 0.3, vr: 34 }).noise({ f0: 900, f1: 2600, mode: 'bp', a: 0.02, d: 0.07, vol: 0.5 })],
  ability_isolde: [1.2, 0.7, s => { for (let i = 0; i < 4; i++) s.noise({ f0: 500, f1: 1500, mode: 'bp', q: 1, at: i * 0.22, a: 0.05, d: 0.07, dur: 0.22, vol: 0.9 }); s.tone({ f0: 587, f1: 440, glide: 0.2, a: 0.06, d: 0.25, dur: 0.8, vol: 0.45, vib: 0.02, vr: 7 }); bell(s, 81, 0, 0.35, 0.4); }],
  ability_thistle: [0.6, 0.8, s => { for (let i = 0; i < 9; i++) s.noise({ f0: 3000 + i * 420, mode: 'bp', q: 3, at: i * 0.022, dur: 0.1, d: 0.02, vol: 0.8 }); s.tone({ f0: 1175, f1: 2349, glide: 0.08, at: 0.05, d: 0.12, vol: 0.4, type: 'tri' }).noise({ f0: 6000, mode: 'hp', at: 0.12, d: 0.08, vol: 0.4 }); }],
  ability_moxie: [0.9, 0.7, s => { [86, 84, 81, 77, 74].forEach((n, i) => bell(s, n, i * 0.05, 0.45, 0.12)); s.noise({ f0: 400, f1: 2200, glide: 0.2, mode: 'bp', q: 0.8, a: 0.03, d: 0.18, dur: 0.8, vol: 1 }); }],
  ability_snagg: [0.7, 0.9, s => s.tone({ f0: 62, f1: 88, glide: 0.2, a: 0.02, d: 0.22, type: 'saw', vol: 1.1, vib: 0.16, vr: 27, dur: 0.65 }).noise({ f0: 420, a: 0.02, d: 0.18, vol: 1, grit: 7 }).noise({ f0: 1200, f1: 3000, mode: 'bp', at: 0.02, a: 0.03, d: 0.07, vol: 0.5 }).drive(1.9)],
  ui_tap: [0.12, 0.42, s => s.tone({ f0: 587, f1: 440, glide: 0.012, d: 0.025, vol: 1 }).noise({ f0: 1800, mode: 'bp', d: 0.008, vol: 0.6 })], ui_hover: [0.06, 0.12, s => s.tone({ f0: 880, d: 0.012, vol: 1 })],
  ui_back: [0.16, 0.38, s => s.tone({ f0: 440, f1: 294, glide: 0.03, d: 0.04, vol: 1 }).noise({ f0: 1200, mode: 'bp', d: 0.01, vol: 0.4 })], ui_select: [0.4, 0.5, s => { bell(s, 74, 0, 0.6, 0.1); bell(s, 81, 0.05, 0.6, 0.12); }],
  ui_play: [1.0, 0.8, s => { s.tone({ f0: 147, f1: 73, d: 0.16, vol: 1.2 }).noise({ f0: 1200, f1: 300, d: 0.06, vol: 0.6 }); [62, 69, 74, 81].forEach((n, i) => bell(s, n, i * 0.05, 0.5, 0.26)); }],
  ui_buy: [0.9, 0.7, s => { for (let i = 0; i < 6; i++) s.tone({ f0: 2093 + rand(900), at: i * 0.035, dur: 0.12, d: 0.03, vol: 0.4 }); [74, 77, 81, 86].forEach((n, i) => bell(s, n, 0.12 + i * 0.055, 0.5, 0.22)); }],
  ui_coin: [0.12, 0.3, s => s.tone({ f0: 1760, d: 0.02, vol: 0.7 }).tone({ f0: 2637, at: 0.015, d: 0.03, vol: 0.6 })],
  count: [0.4, 0.7, s => bell(s, 62, 0, 1, 0.12).tone({ f0: 110, f1: 73, d: 0.08, vol: 1 })], go: [1.0, 0.9, s => { [62, 69, 74].forEach(n => bell(s, n, 0, 0.6, 0.35)); s.tone({ f0: 147, f1: 55, d: 0.25, vol: 1.3 }).noise({ f0: 3000, f1: 400, d: 0.12, vol: 0.6 }); }],
  low_hp: [0.5, 0.5, s => s.tone({ f0: 64, f1: 46, d: 0.07, vol: 1 }).tone({ f0: 60, f1: 42, at: 0.17, d: 0.08, vol: 0.8 })],
};

/** Score. 16 steps a bar; chords and phrases are written out, arrangement follows the action. */
const SONG = {
  chords: [[50, 57, 62, 65], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67], [46, 53, 58, 62], [48, 55, 60, 64], [50, 57, 62, 65], [50, 57, 60, 65]],
  arp: [0, -1, 2, -1, 3, -1, 1, 2, -1, 3, -1, 2, 0, -1, 1, -1], arpB: [3, -1, 1, 2, -1, 0, 2, -1, 3, -1, 2, 1, -1, 2, 3, -1],
  lead: [[74, 0, 0, 77, 0, 0, 81, 0, 79, 0, 77, 0, 74, 0, 0, 0], [72, 0, 0, 77, 0, 0, 81, 0, 0, 0, 84, 0, 81, 0, 77, 0], [79, 0, 0, 76, 0, 0, 72, 0, 76, 0, 79, 0, 0, 0, 0, 0], [74, 0, 71, 0, 74, 0, 79, 0, 0, 0, 0, 0, 77, 0, 76, 0], [74, 0, 0, 0, 77, 0, 82, 0, 81, 0, 77, 0, 74, 0, 0, 0], [76, 0, 0, 79, 0, 0, 84, 0, 0, 0, 82, 0, 81, 0, 79, 0], [81, 0, 0, 0, 0, 0, 0, 0, 77, 0, 74, 0, 72, 0, 74, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 69, 0, 72, 0]],
  low: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], slap: [0, 0, 0, 0, 1, 0, 0, 0.4, 0, 0, 0, 0, 1, 0, 0.5, 0.35], war: [1, 0, 0, 0.6, 0, 0, 0.8, 0, 1, 0, 0, 0.6, 0, 0.5, 0.8, 0.5], bass: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
};

class AudioEngine {
  constructor(settings) { this.s = settings; this.ctx = null; this.buf = {}; this.last = {}; this.voices = 0; this.ear = { x: 0, z: 0 }; this.mode = 'off'; this.level = 0; this.step = 0; this.next = 0; this.muffled = false; }
  /** Browsers only allow sound after a gesture, so this runs from the first tap or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; let c; try { c = this.ctx = new A({ latencyHint: 'interactive' }); } catch { return; }
    this.master = c.createGain(); const comp = c.createDynamicsCompressor(); Object.assign(comp.threshold, { value: -14 }); comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.16; this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus.connect(this.lp); this.lp.connect(this.master);
    const n = Math.floor(c.sampleRate * 1.6), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * 0.45; d[i] = y * (1 - i / n) ** 3.2; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revIn = c.createGain(); this.revIn.gain.value = 0.32; this.revIn.connect(this.rev); this.rev.connect(this.master);
    this.applyVolumes(); this.inst(); const q = Object.keys(SFX); const warm = () => { const t = performance.now(); while (q.length && performance.now() - t < 7) this.get(q.shift()); if (q.length) setTimeout(warm, 24); }; warm();
    this.timer = setInterval(() => this.schedule(), 60); if (this.pending) { const p = this.pending; this.pending = null; this.music(p); }
  }
  applyVolumes() { if (!this.ctx) return; const s = this.s, t = this.ctx.currentTime; this.master.gain.setTargetAtTime(s.muted ? 0 : s.master ** 1.4, t, 0.03); this.sfx.gain.setTargetAtTime(s.sfx ** 1.4, t, 0.03); this.mus.gain.setTargetAtTime(s.music ** 1.4 * 0.62, t, 0.05); }
  get(name) { let b = this.buf[name]; if (b || !SFX[name]) return b; const [dur, peak, fn] = SFX[name], s = new Syn(this.ctx.sampleRate, dur); fn(s); const d = s.done(peak); b = this.buf[name] = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate); b.copyToChannel(d, 0); return b; }
  ui(name, vol = 1, rate = 1) { this.emit(name, vol, 0, rate, 0); }
  /** Positional one-shot: quieter with distance, panned by screen side. */
  at(name, x, z, vol = 1, rate = 1) { const dx = x - this.ear.x, d = hyp(dx, z - this.ear.z); if (d > 40) return; const g = vol / (1 + (Math.max(0, d - 3) / 8) ** 2); if (g > 0.015) this.emit(name, g, clamp(dx / 17, -0.75, 0.75), rate, 0.12 + d * 0.014); }
  emit(name, g, pan, rate, wet) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.s.muted) return; const now = c.currentTime; if (now - (this.last[name] || 0) < 0.028 || this.voices > 40) return; this.last[name] = now; const b = this.get(name); if (!b) return;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const v = c.createGain(); v.gain.value = g; let o = v; if (c.createStereoPanner && pan) { o = c.createStereoPanner(); o.pan.value = pan; v.connect(o); } s.connect(v); o.connect(this.sfx); if (wet > 0) { const w = c.createGain(); w.gain.value = wet * this.s.sfx; o.connect(w); w.connect(this.revIn); } this.voices++; s.onended = () => { this.voices--; o.disconnect(); v.disconnect(); }; s.start();
  }
  // ---- music --------------------------------------------------------------------------------------------
  inst() {
    const mk = (n, dur, peak, fn) => { const s = new Syn(this.ctx.sampleRate, dur); fn(s); const d = s.done(peak), b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate); b.copyToChannel(d, 0); this.I[n] = b; }; this.I = {};
    mk('marimba', 1.1, 0.8, s => s.tone({ f0: 261.63, d: 0.3, dur: 1.1, vol: 1 }).tone({ f0: 1046.5, d: 0.07, dur: 0.4, vol: 0.35 }).tone({ f0: 2580, d: 0.02, dur: 0.1, vol: 0.18 }).noise({ f0: 1500, mode: 'bp', d: 0.006, vol: 0.2 }));
    mk('kalimba', 1.5, 0.7, s => s.tone({ f0: 523.25, d: 0.42, dur: 1.5, vol: 1 }).tone({ f0: 1569, d: 0.13, dur: 0.6, vol: 0.18 }).tone({ f0: 3290, d: 0.04, dur: 0.2, vol: 0.13 }));
    mk('bass', 0.9, 0.9, s => s.tone({ f0: 65.41, d: 0.28, dur: 0.9, vol: 1 }).tone({ f0: 130.8, d: 0.12, dur: 0.5, vol: 0.4, type: 'tri' }).drive(1.4)); mk('flute', 1.4, 0.5, s => s.tone({ f0: 523.25, a: 0.05, d: 0.55, dur: 1.4, vol: 1, vib: 0.006, vr: 5.4 }).tone({ f0: 1046.5, a: 0.04, d: 0.3, dur: 1, vol: 0.2 }).noise({ f0: 2100, mode: 'bp', q: 3, a: 0.03, d: 0.12, vol: 0.18 }));
    mk('low', 0.5, 0.95, s => s.tone({ f0: 150, f1: 62, glide: 0.03, d: 0.13, vol: 1 }).noise({ f0: 700, d: 0.012, vol: 0.4 })); mk('slap', 0.25, 0.6, s => s.tone({ f0: 330, f1: 240, glide: 0.02, d: 0.04, vol: 0.8 }).noise({ f0: 1900, mode: 'bp', q: 1.1, d: 0.035, vol: 1 })); mk('shaker', 0.12, 0.35, s => s.noise({ f0: 6000, mode: 'hp', a: 0.012, d: 0.022, vol: 1 }));
    mk('war', 0.9, 1, s => s.tone({ f0: 118, f1: 48, glide: 0.05, d: 0.24, dur: 0.9, vol: 1.3 }).noise({ f0: 420, d: 0.05, vol: 0.7 }).drive(1.6)); mk('brass', 1.6, 0.6, s => { for (const k of [1, 1.004, 2.001, 3]) s.tone({ f0: 130.81 * k, a: 0.04, d: 0.7, dur: 1.6, type: 'saw', vol: 0.4 / k, vib: 0.004 }); for (let i = 1, o = s.o, y = 0; i < o.length; i++) { y += (o[i] - y) * 0.16; o[i] = y; } }); mk('pad', 4.2, 0.45, s => { for (const k of [1, 1.498, 2.003]) s.tone({ f0: 130.81 * k, a: 1.2, d: 1.6, dur: 4.2, vol: 0.5 / k, type: 'tri', vib: 0.003, vr: 4 }); }); mk('tick', 0.08, 0.4, s => s.tone({ f0: 1900, f1: 1500, d: 0.01, vol: 1 }));
  }
  note(inst, t, vol, n = 0, base = 60, pan = 0, wet = 0.2) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.I[inst]; s.playbackRate.value = n ? 2 ** ((n - base) / 12) : 1; g.gain.value = vol; let o = g; if (pan && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = pan; g.connect(o); } s.connect(g); o.connect(this.mus); if (wet) { const w = c.createGain(); w.gain.value = wet * this.s.music * (this.muffled ? 0.3 : 1); o.connect(w); w.connect(this.revIn); } s.start(t); s.onended = () => { o.disconnect(); g.disconnect(); }; }
  /** mode: 'menu' | 'battle' | 'off'. */
  music(mode) { if (!this.ctx) { this.pending = mode; return; } if (mode === this.mode) return; this.mode = mode; this.step = 0; this.next = this.ctx.currentTime + 0.12; this.level = 0; }
  /** 0 calm, 1 fight, 2 final circles. */
  intensity(v) { this.level = v; }
  muffle(on) { if (this.muffled === on) return; this.muffled = on; if (this.ctx) this.lp.frequency.setTargetAtTime(on ? 620 : 18000, this.ctx.currentTime, 0.12); }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running' || this.mode === 'off') return; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.22) { const bpm = this.mode === 'menu' ? 104 : this.level >= 2 ? 138 : 124, sp = 60 / bpm / 4, i = this.step % 16, sw = i % 2 ? sp * 0.12 : 0; if (this.s.music > 0 && !this.s.muted) this.play16(this.next + sw, i, Math.floor(this.step / 16)); this.step++; this.next += sp; }
  }
  play16(t, i, bar) {
    const S = SONG, menu = this.mode === 'menu', L2 = this.level >= 2, fight = this.level >= 1, ch = S.chords[bar % 8], sec = Math.floor(bar / 8) % 4, h = 0.86 + Math.random() * 0.14;
    const a = (bar % 2 ? S.arpB : S.arp)[i]; if (a >= 0) this.note('marimba', t, (menu ? 0.34 : 0.26) * h * (i % 4 === 0 ? 1.15 : 0.9), ch[a] + 12, 60, (a - 1.5) * 0.22, 0.25); if (fight && i % 2 === 1 && a < 0) this.note('marimba', t, 0.13 * h, ch[(i >> 1) % 4] + 24, 60, 0.35, 0.2);
    const lead = S.lead[bar % 8][i]; if (lead && (menu ? sec !== 1 : (sec === 1 || sec === 3 || fight))) this.note(menu && sec === 2 ? 'flute' : 'kalimba', t, menu ? 0.3 : 0.24, lead, 72, -0.2, 0.45);
    if (S.bass[i] && (bar > 3 || !menu)) this.note('bass', t, fight ? 0.55 : 0.42, ch[0] - (ch[0] > 52 ? 12 : 0) + (i === 13 ? 7 : 0), 36 + 0, 0, 0); if (i === 0 && bar % 1 === 0 && !fight) this.note('pad', t, 0.16, ch[0], 48, 0, 0.3);
    if (menu ? bar > 1 : true) { if (S.low[i]) this.note('low', t, 0.42 * h, 0, 60, 0, 0.12); if (S.slap[i] && (bar > 3 || !menu)) this.note('slap', t, 0.26 * S.slap[i] * h, 0, 60, 0.18, 0.2); if (i % 2 === 0) this.note('shaker', t, (i % 4 === 2 ? 0.2 : 0.11) * h, 0, 60, -0.3, 0); }
    if (fight && S.war[i]) this.note('war', t, 0.5 * S.war[i] * h, 0, 60, 0, 0.2); if (L2) { if (i % 4 === 0) this.note('tick', t, 0.2, 0, 60, 0.3, 0.1); if (i === 0) this.note('brass', t, 0.2, ch[0], 48, 0, 0.3); if (i === 14 && bar % 2) this.note('brass', t, 0.14, ch[2], 48, 0, 0.3); }
  }
  /** Win or lose fanfare over a faded score. */
  stinger(win) {
    const c = this.ctx; if (!c) return; this.mode = 'off'; this.muffle(false); const t = c.currentTime + 0.25, N = (inst, at, n, base, v, p = 0) => this.note(inst, t + at, v, n, base, p, 0.5);
    if (win) { [[0, 62], [0.17, 66], [0.34, 69], [0.51, 74]].forEach(([a, n]) => { N('marimba', a, n + 12, 60, 0.5); N('brass', a, n - 12, 48, 0.32); }); for (const n of [50, 57, 62, 66]) N('brass', 0.85, n, 48, 0.36); for (const n of [74, 78, 81, 86]) N('kalimba', 0.85 + (n - 74) * 0.012, n, 72, 0.4, (n - 80) * 0.06); [0, 0.17, 0.34, 0.51, 0.85, 1.02, 1.1, 1.19].forEach(a => N('war', a, 0, 60, 0.7)); [81, 86, 90, 93].forEach((n, i) => N('kalimba', 1.36 + i * 0.09, n, 72, 0.3)); for (const n of [55, 59, 62, 67]) N('brass', 1.7, n, 48, 0.3); for (const n of [50, 57, 62, 66, 74]) N('brass', 2.38, n, 48, 0.34); [2.38, 2.55, 2.63].forEach(a => N('war', a, 0, 60, 0.8)); [86, 90, 93, 98].forEach((n, i) => N('kalimba', 2.4 + i * 0.07, n, 72, 0.34)); }
    else { [[0, 65], [0.32, 62], [0.64, 58], [1.0, 57]].forEach(([a, n]) => { N('marimba', a, n, 60, 0.5); N('flute', a, n + 12, 72, 0.3); }); for (const n of [38, 45, 50]) N('brass', 1.36, n, 48, 0.3); N('war', 0, 0, 60, 0.5); N('war', 1.36, 0, 60, 0.7); }
    clearTimeout(this.after); this.after = setTimeout(() => { if (this.mode === 'off') this.music('menu'); }, win ? 5200 : 4200);
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
}
