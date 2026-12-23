// Sculpting all 24 hero looks takes seconds, so it happens on a worker running this same script.
// Where workers are blocked, heroes are sculpted on demand on the main thread instead.
const HeroLab = {
  worker: null, waiting: new Set(), listeners: [],
  start(order) {
    this.order = order; for (const [id, skin] of order) this.waiting.add(id + '/' + skin);
    try {
      const code = ['rw-three', 'rw-game'].map(i => document.getElementById(i).textContent).join('\n;\n'), url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      this.worker = new Worker(url); this.worker.onmessage = ({ data }) => this.receive(data); this.worker.onerror = e => { e.preventDefault && e.preventDefault(); this.fail(); }; this.worker.postMessage(order); this.timer = setTimeout(() => { if (!this.got) this.fail(); }, 6000);
    } catch { this.fail(); }
  },
  fail() { if (this.worker) this.worker.terminate(); this.worker = null; this.failed = true; },
  receive({ key, arrays, index }) {
    this.got = true; if (!heroGeoCache[key]) { const g = new THREE.BufferGeometry(); for (const [n, a, size] of arrays) g.setAttribute(n, new THREE.BufferAttribute(a, size)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere(); heroGeoCache[key] = g; }
    this.waiting.delete(key); for (const f of this.listeners) f(key); if (!this.waiting.size && this.worker) { this.worker.terminate(); this.worker = null; }
  },
  ready(id, skin = 'base') { return !!heroGeoCache[id + '/' + skin]; },
  /** Called while loading when the worker is unavailable: sculpts one hero per call. */
  sculptOne(baseOnly) { for (const [id, skin] of this.order) if (!this.ready(id, skin) && (!baseOnly || skin === 'base')) { heroGeometry(id, skin); this.waiting.delete(id + '/' + skin); for (const f of this.listeners) f(id + '/' + skin); return true; } return false; },
  /** A finished look for a bot, so matches never wait on sculpting. */
  anySkin(id) { return pick(HEROES[id].skins.filter(s => this.ready(id, s.id)).map(s => s.id).concat(this.ready(id, 'base') ? [] : ['base'])) || 'base'; },
  workerMain() {
    self.onmessage = ({ data }) => { for (const [id, skin] of data) { const g = heroGeometry(id, skin), arrays = Object.entries(g.attributes).map(([n, a]) => [n, a.array, a.itemSize]); self.postMessage({ key: id + '/' + skin, arrays, index: g.index.array }, [...arrays.map(a => a[1].buffer), g.index.array.buffer]); } };
  },
};

/** Renders models to small transparent canvases for portraits and item icons. */
class Thumbs {
  constructor(stage) { this.stage = stage; this.scene = new THREE.Scene(); const s = new THREE.DirectionalLight(0xfff0d8, 3.3); s.position.copy(SUN_DIR).setZ(1.1); this.scene.add(s, new THREE.HemisphereLight(0xcfe6ff, 0x8a7a5a, 1.7)); this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50); this.cache = {}; this.lut = new Uint8Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; this.lut[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); } }
  render(w, h, obj) {
    const S = 2, rt = new THREE.WebGLRenderTarget(w * S, h * S, { type: THREE.UnsignedByteType }), r = this.stage.r, z = U.uZone.value.w, wk = U.uWarmK.value, sh = r.shadowMap.enabled; U.uZone.value.w = 0; U.uWarmK.value = 0; DynLights.clear(); r.shadowMap.enabled = false; this.scene.add(obj); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); syncCamera(this.cam); const cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc);
    r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.cam); const px = new Uint8Array(w * h * S * S * 4); r.readRenderTargetPixels(rt, 0, 0, w * S, h * S, px); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.enabled = sh; this.scene.remove(obj); rt.dispose(); U.uZone.value.w = z; U.uWarmK.value = wk;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), im = c.createImageData(w, h), L = this.lut;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (((h - 1 - y) * S + j) * w * S + x * S + i) * 4, a = px[k + 3]; R += px[k] * a; G += px[k + 1] * a; B += px[k + 2] * a; A += a; } const o = (y * w + x) * 4; if (A) { im.data[o] = L[Math.round(R / A)]; im.data[o + 1] = L[Math.round(G / A)]; im.data[o + 2] = L[Math.round(B / A)]; } im.data[o + 3] = A / (S * S); }
    c.putImageData(im, 0, 0); return cv.toDataURL();
  }
  hero(id, skin = 'base') { const k = id + skin; if (this.cache[k]) return this.cache[k]; const m = new HeroModel(id, skin); m.setWeapon(''); m.blink = 9; for (let i = 0; i < 4; i++) m.update(1 / 60, { yaw: 0.42, vx: 0, vz: 0, aim: false, swing: -1, swingN: 0, reload: -1 }); m.group.updateMatrixWorld(true); const h = m.b.head.getWorldPosition(new V3()).y + 0.36 * m.scale, R = { magnus: 1.25, torva: 1.25, snagg: 1.12, glib: 1.05, thistle: 0.98, isolde: 1.0, ruko: 1.08, moxie: 1.05 }[id]; this.cam.position.set(0, h + 0.55, 4.3 * R); this.cam.lookAt(0, h, 0); const u = this.render(192, 192, m.group); m.mat.dispose(); m.wmat.dispose(); return (this.cache[k] = u); }
  item(geo, key, yaw = -0.95, pitch = 0.2, w = 160, h = 108) { if (this.cache[key]) return this.cache[key]; const mat = this.mat || (this.mat = litMaterial({ rim: 0.8 })), m = new THREE.Mesh(geo, mat), g = new THREE.Group(), s = geo.boundingSphere; m.position.copy(s.center).negate(); g.add(m); g.rotation.set(pitch, yaw, 0, 'XYZ'); this.cam.position.set(0, 0, s.radius * (w / h > 1.2 ? 4.0 : 5.1)); this.cam.lookAt(0, 0, 0); return (this.cache[key] = this.render(w, h, g)); }
  weapon(id, rarity = 0) { return this.item(id === 'claws' ? clawIconGeometry() : weaponGeometry(id, rarity), 'w' + id + rarity, id === 'claws' ? 0.2 : -1.25, id === 'hammer' ? 0.5 : 0.24); }
  pickup(kind) { return this.item(itemGeometry(kind), 'i' + kind, 0.3, 0.15, 96, 96); }
}
let clawGeo; const clawIconGeometry = () => { if (!clawGeo) { const g = new GeoBuilder(); for (let i = 0; i < 3; i++) g.add(new THREE.ConeGeometry(0.11, 0.95, 10), { mat: M4((i - 1) * 0.32, (1 - Math.abs(i - 1)) * 0.12, 0, 0.3, 0, (i - 1) * -0.16), color: L('#fff0d0'), gloss: 0.8 }); g.add(new THREE.SphereGeometry(0.5, 16, 10), { mat: M4(0, -0.6, -0.1, 0, 0, 0, [1.15, 0.6, 0.7]), color: L('#8a5a34') }); clawGeo = g.build(); } return clawGeo; };
