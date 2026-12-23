// Shared maths, random numbers, noise and the save file.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach: moves a towards b, k = speed. */
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
const fmt = n => Math.round(n).toLocaleString('en-US');
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const makeRng = seed => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = arr => arr[(Math.random() * arr.length) | 0];
const shuffle = (arr, rng = Math.random) => {
  for (let i = arr.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
};

const hash3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise3 = (x, y, z) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const n = (a, b, c) => hash3(xi + a, yi + b, zi + c);
  return lerp(
    lerp(lerp(n(0, 0, 0), n(1, 0, 0), u), lerp(n(0, 1, 0), n(1, 1, 0), u), v),
    lerp(lerp(n(0, 0, 1), n(1, 0, 1), u), lerp(n(0, 1, 1), n(1, 1, 1), u), v), w);
};
const noise2 = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash3(xi, yi, 7), hash3(xi + 1, yi, 7), u), lerp(hash3(xi, yi + 1, 7), hash3(xi + 1, yi + 1, 7), u), v);
};
const fbm2 = (x, y, oct = 3) => {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += noise2(x, y) * a; n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; }
  return s / n;
};

/**
 * Persistent profile, kept in two places: localStorage (instant) and IndexedDB (backup). Chromium sometimes hands a page
 * opened from disk an empty or outdated localStorage after a reload, so every save carries a revision and the newest wins.
 * Falls back to memory when both are blocked (private windows, sandboxed frames).
 */
const Save = {
  KEY: 'rumblewood.v1',
  data: null,
  db: null,
  defaults: () => ({
    rev: 0,
    name: 'Ranger', coins: 400, gems: 10, xp: 0, trophies: 0, hero: 'ruko', skins: {}, owned: {}, unlocked: ['ruko', 'magnus', 'torva', 'glib', 'isolde', 'thistle'],
    stats: { matches: 0, wins: 0, kills: 0, damage: 0, bestRank: 0, bestKills: 0, playTime: 0, heroes: {} },
    daily: { day: 0, last: '' },
    settings: { master: 0.8, music: 0.55, sfx: 0.85, muted: false, quality: 'auto', res: 0, scale: 100, fps: 120, vsync: true, shadows: true, particles: 'high', aa: true, full: false, showFps: false, perf: false, shake: 1, numbers: true, difficulty: 'normal', aimAssist: true },
    seenHelp: false,
  }),
  load() {
    Save.data = Save.defaults();
    try { Save.adopt(localStorage.getItem(Save.KEY)); } catch { /* storage unavailable: start fresh */ }
    Save.open().catch(() => {});
    return Save.data;
  },
  /** Copies a stored profile into the live one if it is newer; unknown or mistyped fields are ignored. */
  adopt(json) {
    let raw; try { raw = JSON.parse(json); } catch { return; }
    const d = Save.data; if (!raw || typeof raw !== 'object' || (raw.rev || 0) < d.rev) return;
    for (const k in d) {
      if (raw[k] === undefined || raw[k] === null || typeof raw[k] !== typeof d[k] || Array.isArray(raw[k]) !== Array.isArray(d[k])) continue;
      if (typeof d[k] === 'object' && !Array.isArray(d[k])) Object.assign(d[k], raw[k]); else d[k] = raw[k];
    }
  },
  open() {
    return Save.db ||= new Promise((ok, no) => { const q = indexedDB.open('rumblewood', 1); q.onupgradeneeded = () => q.result.createObjectStore('saves'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  },
  /** Boot step: picks up the backup when it is ahead of localStorage. Never blocks the game for more than a second. */
  async sync() {
    const read = Save.open().then(db => new Promise(ok => { const q = db.transaction('saves').objectStore('saves').get(Save.KEY); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }));
    const json = await Promise.race([read.catch(() => null), wait(1000)]); if (json) Save.adopt(json);
  },
  write() {
    const rev = ++Save.data.rev, json = JSON.stringify(Save.data);
    try { localStorage.setItem(Save.KEY, json); } catch { /* the backup may still work */ }
    // An older session must never replace newer progress, so compare revisions inside the transaction.
    Save.open().then(db => { const s = db.transaction('saves', 'readwrite').objectStore('saves'), q = s.get(Save.KEY); q.onsuccess = () => { if (!q.result || (JSON.parse(q.result).rev || 0) < rev) s.put(json, Save.KEY); }; }).catch(() => { /* play on without persistence */ });
  },
};
const levelFromXp = xp => { let l = 1, need = 120; while (xp >= need) { xp -= need; l++; need = 120 + (l - 1) * 60; } return { level: l, into: xp, need }; };
