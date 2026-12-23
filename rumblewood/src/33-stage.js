// Renderer ownership, quality tiers and the light rig shared by the menu diorama and the arena.
const QUALITY = {
  low: { dpr: 1, shadow: 1024, fx: 0.5, aa: false },
  medium: { dpr: 1.35, shadow: 2048, fx: 0.8, aa: true },
  high: { dpr: 2, shadow: 2048, fx: 1, aa: true },
};
class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.info.autoReset = true;
    this.scaleK = 1; this.setQuality('high'); this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }
  /** Guess a starting tier; the frame-time governor in Game adjusts from there. */
  static guess() { const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4; return touch ? (cores >= 6 ? 'medium' : 'low') : cores >= 6 ? 'high' : 'medium'; }
  setQuality(q) { this.q = QUALITY[q] ? q : 'medium'; this.o = QUALITY[this.q]; setPropDetail(this.q); this.resize(); }
  resize() {
    const w = this.w = Math.max(1, innerWidth), h = this.h = Math.max(1, innerHeight), dpr = Math.min(devicePixelRatio || 1, this.o.dpr) * this.scaleK;
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.aspect = w / h;
  }
  render(scene, cam) { if (!this.lost) this.r.render(scene, cam); }
}
/** Sun with a texel-snapped shadow box that follows the action, plus sky/ground bounce. */
class LightRig {
  constructor(scene, stage, ext = 24) {
    this.sun = new THREE.DirectionalLight(0xfff0d0, 3.3); this.hemi = new THREE.HemisphereLight(0xbfdcff, 0x7a8a4a, 1.5); this.sun.castShadow = true; this.scene = scene; this.setMap(stage.o.shadow);
    this.sun.shadow.normalBias = 0.09; this.sun.shadow.bias = -0.0004; this.ext(ext); scene.add(this.sun, this.sun.target, this.hemi);
    this.rx = new V3(0, 1, 0).cross(SUN_DIR).normalize(); this.ry = new V3().crossVectors(SUN_DIR, this.rx);
  }
  ext(e) { this.e = e; const c = this.sun.shadow.camera; Object.assign(c, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 160 }); c.updateProjectionMatrix(); }
  setMap(n) { const s = this.sun.shadow; if (s.mapSize.x === n) return; s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } }
  follow(x, z) {
    const t = this.sun.shadow.mapSize.x, k = this.e * 2 / t, p = _v.set(x, 0, z), a = Math.round(p.dot(this.rx) / k) * k, b = Math.round(p.dot(this.ry) / k) * k, c = p.dot(SUN_DIR);
    this.sun.target.position.copy(this.rx).multiplyScalar(a).addScaledVector(this.ry, b).addScaledVector(SUN_DIR, c); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_DIR, 80); this.sun.target.updateMatrixWorld();
  }
}
/** Points shared uniforms at the camera about to render. */
function syncCamera(cam, focus) {
  cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); U.uSunV.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse);
  if (focus) { U.uFocus.value.set(focus.x, 0.8, focus.z).applyMatrix4(cam.matrixWorldInverse); U.uFocusOn.value = 1; } else U.uFocusOn.value = 0;
}
