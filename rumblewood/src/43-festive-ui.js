// Drawn-in-code artwork for the interface: snow-capped logo, frost motif, snow caps and candy stripes.
const cssVar = (k, v) => document.documentElement.style.setProperty(k, v);
const svgURL = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

/** The wordmark. Snow is piled onto whatever the letters' upper edges turn out to be, so it always sits right. */
function logoArt() {
  const W = 1200, H = 700, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, cv = mk(), c = cv.getContext('2d'), rng = makeRng(24), font = s => { c.font = `400 ${s}px "Rammetto One", "Arial Black", sans-serif`; };
  c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; const lines = [['Rumble', 236, 40, 300, ['#ff5a62', '#dc2438', '#a30f26']], ['wood', 236, 392, 520, ['#ffe28a', '#ffc13d', '#e58a12']]];
  const at = (k, fn) => { const [t, s, x, y] = lines[k]; font(s); c.save(); c.translate(x, y); if (c.letterSpacing !== undefined) c.letterSpacing = '-7px'; fn(t); c.restore(); };
  for (const [w, col, dy] of [[46, '#0a1230', 20], [46, '#0a1230', 0], [24, '#fff8ea', 0]]) for (const k of [0, 1]) at(k, t => { c.lineWidth = w; c.strokeStyle = col; c.strokeText(t, 0, dy); });
  for (const k of [0, 1]) at(k, t => { const g = c.createLinearGradient(0, -190, 0, 30); lines[k][4].forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillText(t, 0, 0); c.save(); c.globalCompositeOperation = 'source-atop'; c.restore(); });
  // letter mask -> upper edges -> snow
  const mask = mk(), m = mask.getContext('2d', { willReadFrequently: true }); m.textBaseline = 'alphabetic'; m.lineJoin = 'round'; lines.forEach(([t, s, x, y]) => { m.font = `400 ${s}px "Rammetto One", "Arial Black", sans-serif`; if (m.letterSpacing !== undefined) m.letterSpacing = '-7px'; m.lineWidth = 20; m.strokeText(t, x, y); m.fillText(t, x, y); });
  const D = m.getImageData(0, 0, W, H).data, on = (x, y) => y >= 0 && y < H && x >= 0 && x < W && D[(y * W + x) * 4 + 3] > 128, blobs = [];
  for (let x = 8; x < W - 8; x += 5) { let gap = 99; for (let y = 6; y < H; y++) { if (on(x, y)) { if (gap > 46) { let L = 99, R = 99; for (let q = -26; q <= 26; q++) if (on(x - 11, y + q) && !on(x - 11, y + q - 3)) { L = q; break; } for (let q = -26; q <= 26; q++) if (on(x + 11, y + q) && !on(x + 11, y + q - 3)) { R = q; break; } if (Math.abs(L) < 11 && Math.abs(R) < 11) blobs.push([x, y, 13 + noise2(x * 0.021, y * 0.013 + 7) * 9 + rng() * 2.5]); else if (Math.abs(L) < 16 || Math.abs(R) < 16) blobs.push([x, y + 4, 6]); } gap = 0; } else gap++; } }
  const snow = (dy, col, k) => { c.fillStyle = col; for (const [x, y, r] of blobs) { c.beginPath(); c.ellipse(x, y + 3 + dy, r * k, r * 0.92 * k, 0, 0, TAU); c.fill(); } for (let i = 3; i < blobs.length; i += 11) { const [x, y, r] = blobs[i]; if (r < 9) continue; c.beginPath(); c.ellipse(x, y + 10 + dy, 6.5 * k, (15 + (i * 7) % 17) * k, 0, 0, TAU); c.fill(); } }; snow(6, '#9db9ec', 1); snow(0, '#ffffff', 0.98);
  // Santa hat hooked over the R
  c.save(); c.translate(118, 108); c.rotate(-0.24); c.lineWidth = 13; c.strokeStyle = '#0a1230'; const hat = () => { c.beginPath(); c.moveTo(-84, 6); c.bezierCurveTo(-78, -70, -20, -112, 44, -84); c.bezierCurveTo(92, -64, 112, -18, 118, 14); c.bezierCurveTo(98, -14, 84, -26, 70, -24); c.bezierCurveTo(78, -12, 82, 0, 84, 8); c.closePath(); }; hat(); c.stroke(); let g = c.createLinearGradient(-60, -90, 90, 20); g.addColorStop(0, '#ff4a55'); g.addColorStop(1, '#b01026'); c.fillStyle = g; c.fill();
  const fur = (pts, r) => { for (const [col, o, k] of [['#0a1230', 0, 1.36], ['#a9c1ee', 4, 1], ['#ffffff', 0, 0.97]]) { c.fillStyle = col; for (const [x, y] of pts) { c.beginPath(); c.arc(x, y + o, r * k, 0, TAU); c.fill(); } } }; fur([[120, 26]], 23); fur(Array.from({ length: 9 }, (_, i) => [-88 + i * 22.4, 14 + Math.sin(i * 1.7) * 3]), 19); c.restore();
  // ribbon
  c.save(); c.translate(700, 618); c.rotate(-0.028); c.fillStyle = '#0a1230'; c.beginPath(); c.roundRect(-262, -42, 524, 92, 16); c.fill(); g = c.createLinearGradient(0, -34, 0, 40); g.addColorStop(0, '#22a06a'); g.addColorStop(1, '#0f6642'); c.fillStyle = g; c.beginPath(); c.roundRect(-250, -34, 500, 72, 11); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.setLineDash([11, 8]); c.beginPath(); c.roundRect(-241, -25, 482, 54, 7); c.stroke(); c.fillStyle = '#fff8ea'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 40px "Rammetto One", sans-serif'; if (c.letterSpacing !== undefined) c.letterSpacing = '0px'; c.fillText('Christmas Edition', 0, 3); c.restore();
  return cv.toDataURL();
}
/** Tileable knitwear-and-snowflake pattern behind every panel. */
function motifArt() {
  const N = 420, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'); c.lineCap = 'round';
  const flake = (x, y, r, rot, a) => { c.save(); c.translate(x, y); c.rotate(rot); c.strokeStyle = `rgba(214,228,255,${a})`; c.lineWidth = Math.max(1.6, r * 0.07); for (let i = 0; i < 6; i++) { c.save(); c.rotate(i / 6 * TAU); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); for (const [q, l] of [[0.38, 0.22], [0.62, 0.28], [0.84, 0.15]]) { c.moveTo(0, -r * q); c.lineTo(r * l, -r * (q + l * 0.7)); c.moveTo(0, -r * q); c.lineTo(-r * l, -r * (q + l * 0.7)); } c.stroke(); c.restore(); } c.restore(); };
  for (const [x, y, r, q, a] of [[92, 96, 62, 0.1, 0.075], [300, 170, 82, 0.4, 0.06], [128, 316, 74, 0.75, 0.065], [330, 352, 44, 0.2, 0.08], [212, 40, 26, 0.5, 0.09], [30, 220, 24, 0.3, 0.08], [226, 256, 20, 0.0, 0.09]]) flake(x, y, r, q, a); c.fillStyle = 'rgba(214,228,255,.1)'; for (const [x, y] of [[180, 130], [384, 40], [60, 24], [252, 330], [396, 262], [18, 380], [160, 214]]) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); } return cv.toDataURL();
}
function festiveUI() {
  cssVar('--motif', `url(${motifArt()})`); cssVar('--candy', 'repeating-linear-gradient(-48deg, #fff 0 9px, #e0303f 9px 20px)');
  cssVar('--cap', svgURL('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 16" preserveAspectRatio="none"><path fill="#a9c1ee" d="M0 0h160v8c-6 0-7 5-13 5s-8-4-14-4-9 7-16 7-9-6-15-6-8 3-13 3-9-5-16-5-9 8-17 8-8-6-14-6-7 2-12 2-7-5-13-5-8 4-14 4S6 7 0 8z"/><path fill="#fff" d="M0 0h160v6c-6 0-7 4-13 4s-8-4-14-4-9 7-16 7-9-6-15-6-8 3-13 3-9-5-16-5-9 8-17 8-8-6-14-6-7 2-12 2-7-5-13-5-8 4-14 4S6 5 0 6z"/></svg>'));
}
/** Swaps the text logos for the drawn one once the display font has loaded. */
function hangLogo() { try { cssVar('--logo', `url(${logoArt()})`); for (const e of document.querySelectorAll('.logo')) e.classList.add('art'); } catch { /* the text logo stays */ } }
