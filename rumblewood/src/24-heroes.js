// The cast. Each hero is one sculpted, skinned mesh plus a rest skeleton. Facing +Z, feet at y = 0.
const BONES = ['root', 'hips', 'chest', 'head', 'armL', 'armR', 'legL', 'legR', 'tail1', 'tail2', 'tail3', 'earL', 'earR', 'eyes', 'jaw', 'hat'];
const BONE_PARENT = { hips: 'root', chest: 'hips', head: 'chest', armL: 'chest', armR: 'chest', legL: 'hips', legR: 'hips', tail1: 'hips', tail2: 'tail1', tail3: 'tail2', earL: 'head', earR: 'head', eyes: 'head', jaw: 'head', hat: 'head' };
const BONE_ID = Object.fromEntries(BONES.map((b, i) => [b, i]));

const SKINS = {
  ruko: {
    base: { fur: '#d4501f', dark: '#3d1a14', light: '#ffeed6', ringA: '#e57632', ringB: '#7c2411', cloth: '#1fb5a3', metal: '#ffc857', eye: '#7a3d12' },
    ash: { fur: '#6d7482', dark: '#22242e', light: '#f4f1ea', ringA: '#99a1ae', ringB: '#343843', cloth: '#ff5a3c', metal: '#d9e2ea', eye: '#ff8a1f' },
    mint: { fur: '#3fb98f', dark: '#14463f', light: '#f6ffe9', ringA: '#7fe0b5', ringB: '#1f6f5f', cloth: '#ffd23f', metal: '#ff8ab0', eye: '#145c4c' },
  },
  magnus: {
    base: { fur: '#eef4fb', dark: '#c3d3e6', light: '#ffffff', pad: '#59667d', cloth: '#ff6b35', cloth2: '#ffe3b0', eye: '#27415f' },
    grizzly: { fur: '#8f5a34', dark: '#5f3820', light: '#d9a673', pad: '#3a2216', cloth: '#2ec4b6', cloth2: '#fff1c9', eye: '#5a2d0c' },
    midnight: { fur: '#3a4470', dark: '#232a4c', light: '#8f9bd6', pad: '#161a30', cloth: '#ffd23f', cloth2: '#fff6d6', eye: '#7cc6ff' },
  },
  torva: {
    base: { fur: '#8684ad', dark: '#5c5a86', light: '#b9b5d6', horn: '#fff0d0', plate: '#ffb03a', strap: '#7a3f22', eye: '#4a2d7a' },
    copper: { fur: '#a8664a', dark: '#74402c', light: '#dba184', horn: '#fff4df', plate: '#48c9b0', strap: '#3b2a4a', eye: '#5c2413' },
    jade: { fur: '#4f9f86', dark: '#2f6b5a', light: '#9ad9bf', horn: '#ffe9f0', plate: '#ff6f91', strap: '#3d2b1f', eye: '#164a3b' },
  },
  glib: {
    base: { fur: '#3fc45a', dark: '#1f8a47', light: '#fff3b8', toe: '#ff8c2e', spot: '#1c9c6b', flower: '#ff86b8', leaf: '#2a9d5c', eye: '#d9480f' },
    dart: { fur: '#2f7bea', dark: '#173c94', light: '#d8f0ff', toe: '#101a3d', spot: '#0f1c4d', flower: '#fff27a', leaf: '#23b58d', eye: '#e8b400' },
    ember: { fur: '#3b3a44', dark: '#1f1e26', light: '#ff5a2c', toe: '#ff8a3d', spot: '#ff5a2c', flower: '#ffd23f', leaf: '#5aa14a', eye: '#ffcf3a' },
  },
  isolde: {
    base: { fur: '#cf8c45', dark: '#7a4a24', light: '#fff4e3', beak: '#ffb52e', cloth: '#3552a8', metal: '#ffe17a', eye: '#2a1610', spot: '#5d3517' },
    snowy: { fur: '#f3f3f6', dark: '#a9b3c9', light: '#ffffff', beak: '#5b6478', cloth: '#8a3ffc', metal: '#c9f2ff', eye: '#e8a200', spot: '#6d7690' },
    raven: { fur: '#33304a', dark: '#1c1a2c', light: '#a497d6', beak: '#ffce54', cloth: '#c2255c', metal: '#ffd9a0', eye: '#b8001f', spot: '#5a4f86' },
  },
  thistle: {
    base: { fur: '#f6d6ae', dark: '#5a3826', light: '#fff2dd', quill: '#6b432c', tip: '#ffe8c4', cloth: '#5bbf6a', flower: '#ff6f9f', eye: '#3b1f14' },
    frost: { fur: '#e6eef7', dark: '#4f6a92', light: '#ffffff', quill: '#4d79b5', tip: '#e2f7ff', cloth: '#ff7a59', flower: '#8fe3ff', eye: '#1c3a66' },
    rose: { fur: '#ffd9d2', dark: '#7a2342', light: '#fff1ec', quill: '#a32c56', tip: '#ffc0d3', cloth: '#ffd23f', flower: '#ffffff', eye: '#5c1230' },
  },
  moxie: {
    base: { fur: '#8f95a6', dark: '#2b2c38', light: '#f1f0ec', ringA: '#a6acbc', ringB: '#30313e', cloth: '#8c4be0', metal: '#ffd166', eye: '#1f6e5c' },
    cocoa: { fur: '#a87b57', dark: '#3a2419', light: '#fbead2', ringA: '#c79a72', ringB: '#4a2e1f', cloth: '#e63e62', metal: '#ffe08a', eye: '#4a7a1c' },
    neon: { fur: '#3f3b66', dark: '#191730', light: '#c9c2ff', ringA: '#22e0c8', ringB: '#2a2650', cloth: '#ff3d9a', metal: '#22e0c8', eye: '#22e0c8' },
  },
  snagg: {
    base: { fur: '#5b9a3c', dark: '#336627', light: '#f3e8b4', ridge: '#2c5a26', metal: '#ffc62e', gem: '#ff4d5e', cloth: '#a6322c', eye: '#d9a400' },
    albino: { fur: '#efe6da', dark: '#c4b2a4', light: '#fffaf0', ridge: '#d8a7a0', metal: '#ffc62e', gem: '#5ad1ff', cloth: '#37508f', eye: '#ff3d55' },
    royal: { fur: '#1f8f92', dark: '#12585f', light: '#ffe5c2', ridge: '#0c4a52', metal: '#ffd84d', gem: '#c06bff', cloth: '#5c2a8f', eye: '#ffb703' },
  },
};

const WHITE = [1, 1, 1], INK = hexLin('#1b1118');
/** Big glossy eye with iris, pupil, catch-light and an expressive lid. */
function addEye(s, x, y, z, r, iris, lid, o = {}) {
  const ic = hexLin(iris), lc = hexLin(lid), big = o.pupil ?? 0.5, ir = o.iris ?? 0.86;
  for (const side of [1, -1]) {
    const yaw = side * (o.yaw ?? 0.22), pitch = -(o.pitch ?? 0.2);
    const m = M4(x * side, y, z, pitch, yaw, 0, [r, r * (o.tall ?? 1.12), r * 0.72]);
    s.extra(new THREE.SphereGeometry(1, 22, 16), {
      bone: 'eyes', mat: m, gloss: 0.9,
      colorFn: l => { const a = Math.acos(clamp(l.z, -1, 1)); return a < big ? INK : a < ir ? mixCol(ic, [ic[0] * 1.7 + 0.08, ic[1] * 1.7 + 0.08, ic[2] * 1.7 + 0.08], clamp(-l.y * 1.2 + 0.4, 0, 1)) : a < ir + 0.13 ? INK : o.sclera ? hexLin(o.sclera) : WHITE; },
    });
    s.extra(new THREE.SphereGeometry(r * 0.24, 8, 6), { bone: 'eyes', mat: M4(x * side + side * Math.sin(yaw) * 0 + r * 0.3, y + r * 0.46, z + r * 0.6), color: [2.2, 2.2, 2.2] });
    s.extra(new THREE.SphereGeometry(r * 0.11, 6, 5), { bone: 'eyes', mat: M4(x * side - r * 0.3, y - r * 0.2, z + r * 0.68), color: [1.8, 1.8, 1.8] });
    if (o.lid !== 0) s.extra(new THREE.SphereGeometry(1.1, 22, 8, 0, TAU, 0, Math.PI * (o.lid ?? 0.3)), {
      bone: 'eyes', mat: M4(x * side, y, z, 0.34, 0, 0).multiply(M4(0, 0, 0, 0, 0, side * (o.tilt ?? 0.25), [r, r * (o.tall ?? 1.12), r * 0.76])), color: lc,
    });
  }
}
const torus = (R, r, a = 20, b = 8) => new THREE.TorusGeometry(R, r, b, a);

function limbs(s, p, r) {
  const { sh, hand, leg } = r, A = r.armR, L = r.legR, fc = p.foot || p.dark, hc = p.hand || p.dark;
  s.cone(sh, hand, A * 1.12, A * 0.92, p.arm || p.fur, { bone: 'armL', mirror: true, k: 0.1 });
  s.ball([hand[0] + 0.02, hand[1] - 0.03, hand[2] + 0.03], r.handR, hc, { bone: 'armL', mirror: true, k: 0.05 });
  s.cone(leg, [leg[0] * 1.08, 0.2, 0.0], L * 1.1, L * 0.9, p.legc || p.fur, { bone: 'legL', mirror: true, k: 0.09 });
  s.ball([leg[0] * 1.12, 0.12, 0.07], [r.footR * 0.92, 0.135, r.footR * 1.25], fc, { bone: 'legL', mirror: true, k: 0.05 });
}

const HERO_ART = {
  ruko: {
    rig: { hips: [0, 0.5, 0], chest: [0, 0.78, 0], head: [0, 1.12, 0], armL: [0.3, 0.98, 0.02], legL: [0.18, 0.46, 0], tail1: [0, 0.52, -0.24], tail2: [0, 0.6, -0.58], tail3: [0, 0.9, -0.88], earL: [0.36, 1.8, 0], eyes: [0, 1.5, 0.4], jaw: [0, 1.36, 0.3] },
    sculpt(s, p) {
      s.ball([0, 0.56, 0], [0.33, 0.3, 0.3], p.fur, { bone: 'hips', k: 0.15 }).ball([0, 0.86, 0], [0.33, 0.33, 0.29], p.fur, { bone: 'chest', k: 0.15 });
      s.ball([0, 1.5, 0.0], [0.54, 0.44, 0.44], p.fur, { bone: 'head', k: 0.08 });
      s.ball([0.3, 1.38, 0.12], [0.25, 0.22, 0.24], p.fur, { bone: 'head', mirror: true, k: 0.14 });
      s.ball([0, 1.35, 0.38], [0.2, 0.14, 0.16], p.light, { bone: 'head', k: 0.08 });
      s.cone([0.35, 1.76, -0.02], [0.52, 2.06, -0.04], 0.2, 0.08, p.fur, { bone: 'earL', mirror: true, k: 0.07 });
      s.ball([0.5, 1.86, 0.1], [0.09, 0.16, 0.06], p.light, { bone: 'earL', mirror: true, k: 0.04, rot: [0, 0, -0.4] });
      limbs(s, { ...p, arm: p.dark, legc: p.dark }, { sh: [0.3, 0.98, 0.02], hand: [0.6, 0.7, 0.08], leg: [0.18, 0.46, 0], armR: 0.115, legR: 0.14, handR: 0.15, footR: 0.18 });
      s.cone([0, 0.5, -0.24], [0, 0.56, -0.58], 0.14, 0.23, p.ringA, { bone: 'tail1', k: 0.08 }).cone([0, 0.56, -0.58], [0, 0.88, -0.92], 0.23, 0.26, p.ringA, { bone: 'tail2', k: 0.1 }).cone([0, 0.88, -0.92], [0, 1.24, -1.0], 0.26, 0.12, p.ringA, { bone: 'tail3', k: 0.1 });
      s.paint([0, 0, 0], 1, p.ringB, { soft: 0.12, fn: (x, y, z) => (z < -0.4 ? Math.sin((-z + y * 0.9) * 15.5) : 1) });
      s.paint([0, 0.74, 0.3], [0.22, 0.32, 0.2], p.dark, { soft: 0.06 });
      s.paint([0.22, 1.69, 0.36], [0.13, 0.075, 0.2], p.light, { mirror: true, rot: [0, 0, 0.35], soft: 0.03 });
      s.paint([0.44, 1.36, 0.22], [0.19, 0.14, 0.24], p.light, { mirror: true, rot: [0, 0, 0.5], soft: 0.04 });
      s.paint([0.23, 1.3, 0.42], [0.055, 0.17, 0.2], p.ringB, { mirror: true, rot: [0, 0, -0.25], soft: 0.03 });
      addEye(s, 0.215, 1.5, 0.365, 0.145, p.eye, p.fur, { tilt: 0.3, lid: 0.27 });
      s.extra(new THREE.SphereGeometry(1, 12, 10), { bone: 'head', mat: M4(0, 1.41, 0.52, 0, 0, 0, [0.065, 0.05, 0.05]), color: INK, gloss: 1 });
      s.extra(torus(0.29, 0.1), { bone: 'chest', mat: M4(0, 1.09, 0.02, Math.PI / 2 - 0.12, 0, 0, [1, 0.95, 1]), colorFn: l => (Math.sin(Math.atan2(l.y, l.x) * 9) > 0.25 ? hexLin('#fbf6ee') : hexLin(p.cloth)) });
      s.extra(new THREE.BoxGeometry(0.17, 0.42, 0.06, 1, 6), { bone: 'chest', mat: M4(0.2, 0.93, -0.33, -0.45, 0.2, 0.25), colorFn: l => (Math.sin(l.y * 30) > 0.2 ? hexLin('#fbf6ee') : hexLin(p.cloth)) });
      // goggles
      s.extra(torus(0.435, 0.04, 30), { bone: 'head', mat: M4(0, 1.72, 0.01, Math.PI / 2 + 0.34, 0, 0, [1.0, 0.86, 1]), color: hexLin(p.dark) });
      for (const x of [-0.15, 0.15]) {
        s.extra(torus(0.115, 0.035, 18), { bone: 'head', mat: M4(x, 1.87, 0.34, -0.75, 0, 0), color: hexLin(p.metal), gloss: 0.8 });
        s.extra(new THREE.SphereGeometry(0.11, 14, 8), { bone: 'head', mat: M4(x, 1.86, 0.33, -0.75, 0, 0, [1, 1, 0.35]), color: hexLin('#2c6b8f'), gloss: 1 });
      }
    },
  },
  magnus: {
    rig: { hips: [0, 0.55, 0], chest: [0, 0.95, 0], head: [0, 1.42, 0.05], armL: [0.52, 1.24, 0.02], legL: [0.28, 0.5, 0], tail1: [0, 0.6, -0.48], tail2: [0, 0.62, -0.56], tail3: [0, 0.64, -0.62], earL: [0.34, 2.12, -0.02], eyes: [0, 1.82, 0.42], jaw: [0, 1.6, 0.4] },
    size: 1.05,
    sculpt(s, p) {
      s.ball([0, 0.66, 0.02], [0.54, 0.44, 0.5], p.fur, { bone: 'hips', k: 0.2 }).ball([0, 1.12, 0], [0.6, 0.46, 0.48], p.fur, { bone: 'chest', k: 0.2 });
      s.ball([0, 1.78, 0.04], [0.5, 0.42, 0.44], p.fur, { bone: 'head', k: 0.1 });
      s.ball([0.27, 1.64, 0.14], [0.26, 0.22, 0.26], p.fur, { bone: 'head', mirror: true, k: 0.14 });
      s.ball([0, 1.64, 0.46], [0.22, 0.17, 0.21], p.light, { bone: 'head', k: 0.1 });
      s.ball([0.36, 2.1, -0.02], [0.15, 0.15, 0.09], p.fur, { bone: 'earL', mirror: true, k: 0.05 });
      s.paint([0.36, 2.09, 0.1], [0.085, 0.085, 0.1], p.pad, { mirror: true, soft: 0.02 });
      limbs(s, { ...p, hand: p.fur, foot: p.fur }, { sh: [0.52, 1.24, 0.02], hand: [0.86, 0.82, 0.1], leg: [0.28, 0.5, 0], armR: 0.2, legR: 0.22, handR: 0.235, footR: 0.26 });
      for (const i of [-1, 0, 1]) s.ball([0.86 + i * 0.12, 0.7, 0.24 - Math.abs(i) * 0.03], 0.065, p.pad, { bone: 'armL', mirror: true, k: 0.02 });
      for (const i of [-1, 0, 1]) s.ball([0.31 + i * 0.12, 0.08, 0.37 - Math.abs(i) * 0.03], 0.06, p.pad, { bone: 'legL', mirror: true, k: 0.02 });
      s.ball([0, 0.62, -0.52], 0.14, p.fur, { bone: 'tail1', k: 0.08 });
      s.paint([0, 0.85, 0.5], [0.36, 0.4, 0.2], p.light, { soft: 0.08 });
      addEye(s, 0.205, 1.86, 0.4, 0.108, p.eye, p.dark, { tilt: 0.42, lid: 0.3 });
      s.extra(new THREE.SphereGeometry(1, 14, 10), { bone: 'head', mat: M4(0, 1.73, 0.63, 0, 0, 0, [0.105, 0.075, 0.07]), color: INK, gloss: 1 });
      s.extra(torus(0.44, 0.14, 26, 10), { bone: 'chest', mat: M4(0, 1.43, 0.04, Math.PI / 2 - 0.14, 0, 0, [1, 0.94, 1]), colorFn: l => (Math.sin(Math.atan2(l.y, l.x) * 9) > 0.35 ? hexLin(p.cloth2) : hexLin(p.cloth)) });
      s.extra(new THREE.BoxGeometry(0.26, 0.62, 0.09, 1, 6), { bone: 'chest', mat: M4(-0.27, 1.1, 0.44, -0.12, -0.3, -0.12), colorFn: l => (Math.sin(l.y * 22) > 0.3 ? hexLin(p.cloth2) : hexLin(p.cloth)) });
    },
  },
  torva: {
    rig: { hips: [0, 0.55, 0], chest: [0, 0.92, 0], head: [0, 1.34, 0.08], armL: [0.48, 1.18, 0.02], legL: [0.26, 0.5, 0], tail1: [0, 0.62, -0.44], tail2: [0, 0.56, -0.62], tail3: [0, 0.44, -0.74], earL: [0.32, 1.95, -0.1], eyes: [0, 1.7, 0.36], jaw: [0, 1.4, 0.4] },
    sculpt(s, p) {
      s.ball([0, 0.64, 0], [0.5, 0.42, 0.46], p.fur, { bone: 'hips', k: 0.18 }).ball([0, 1.06, -0.02], [0.55, 0.44, 0.46], p.fur, { bone: 'chest', k: 0.18 });
      s.ball([0, 1.64, 0.04], [0.45, 0.4, 0.44], p.fur, { bone: 'head', k: 0.1 });
      s.ball([0, 1.48, 0.46], [0.31, 0.25, 0.28], p.light, { bone: 'head', k: 0.16 });
      s.cone([0, 1.58, 0.64], [0, 1.78, 0.88], 0.135, 0.09, p.horn, { bone: 'head', k: 0.03, gloss: 0.5 }).cone([0, 1.78, 0.88], [0, 2.1, 0.97], 0.09, 0.015, p.horn, { bone: 'head', k: 0.05, gloss: 0.5 });
      s.cone([0, 1.86, 0.42], [0, 2.1, 0.5], 0.1, 0.02, p.horn, { bone: 'head', k: 0.03, gloss: 0.5 });
      s.cone([0.31, 1.93, -0.1], [0.46, 2.22, -0.12], 0.11, 0.05, p.fur, { bone: 'earL', mirror: true, k: 0.05 });
      s.paint([0.41, 2.1, -0.02], [0.05, 0.12, 0.07], p.light, { mirror: true, rot: [0, 0, -0.4], soft: 0.03 });
      limbs(s, { ...p, hand: p.fur, foot: p.dark }, { sh: [0.48, 1.18, 0.02], hand: [0.8, 0.78, 0.1], leg: [0.26, 0.5, 0], armR: 0.18, legR: 0.21, handR: 0.22, footR: 0.24 });
      s.cone([0, 0.62, -0.42], [0, 0.44, -0.74], 0.07, 0.045, p.fur, { bone: 'tail1', k: 0.06 }).ball([0, 0.4, -0.78], 0.08, p.dark, { bone: 'tail3', k: 0.04 });
      s.ball([0.5, 1.27, 0], [0.27, 0.22, 0.27], p.plate, { bone: 'armL', mirror: true, k: 0.02, gloss: 0.6 });
      s.paint([0, 0.86, 0.5], [0.34, 0.38, 0.2], p.light, { soft: 0.07 });
      s.paint([0, 0, 0], 1, p.dark, { soft: 0.04, fn: (x, y, z) => (z < 0.1 && y > 0.6 && y < 1.36 && Math.abs(x) < 0.5 ? 0.085 - Math.abs(((y * 3.2) % 1) - 0.5) * 0.2 : 1) });
      addEye(s, 0.27, 1.74, 0.33, 0.112, p.eye, p.dark, { tilt: 0.5, lid: 0.32, yaw: 0.35 });
      s.extra(new THREE.SphereGeometry(0.035, 8, 6), { bone: 'head', mat: M4(0.13, 1.5, 0.72, 0, 0, 0, [1, 0.7, 0.6]), color: INK });
      s.extra(new THREE.SphereGeometry(0.035, 8, 6), { bone: 'head', mat: M4(-0.13, 1.5, 0.72, 0, 0, 0, [1, 0.7, 0.6]), color: INK });
      s.extra(torus(0.5, 0.055, 28), { bone: 'hips', mat: M4(0, 0.8, 0, Math.PI / 2, 0, 0, [1.04, 0.95, 1.4]), color: hexLin(p.strap) });
      s.extra(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 18), { bone: 'hips', mat: M4(0, 0.8, 0.49, Math.PI / 2, 0, 0), color: hexLin(p.plate), gloss: 0.9 });
      for (const x of [-1, 1]) for (const a of [-0.6, 0, 0.6]) s.extra(new THREE.SphereGeometry(0.035, 8, 6), { bone: x > 0 ? 'armL' : 'armR', mat: M4(x * (0.5 + 0.2 * Math.cos(a) * 0.95), 1.37, Math.sin(a) * 0.26), color: hexLin('#fff0c4'), gloss: 1 });
    },
  },
  glib: {
    rig: { hips: [0, 0.42, 0], chest: [0, 0.62, 0], head: [0, 0.92, 0], armL: [0.3, 0.8, 0.04], legL: [0.24, 0.42, -0.04], tail1: [0, 0.4, -0.25], tail2: [0, 0.4, -0.3], tail3: [0, 0.4, -0.35], earL: [0.3, 1.5, 0.05], eyes: [0, 1.56, 0.14], jaw: [0, 1.08, 0.1] },
    sculpt(s, p) {
      s.ball([0, 0.48, 0], [0.34, 0.27, 0.3], p.fur, { bone: 'hips', k: 0.15 }).ball([0, 0.7, 0.01], [0.32, 0.28, 0.28], p.fur, { bone: 'chest', k: 0.15 });
      s.ball([0, 1.2, 0.05], [0.6, 0.34, 0.47], p.fur, { bone: 'head', k: 0.1 });
      s.ball([0.33, 1.52, 0.1], 0.225, p.fur, { bone: 'head', mirror: true, k: 0.1 });
      s.cone([0.3, 0.8, 0.04], [0.58, 0.52, 0.12], 0.1, 0.075, p.fur, { bone: 'armL', mirror: true });
      for (const [a, b] of [[-0.09, 0.08], [0.02, 0.12], [0.12, 0.06]]) s.ball([0.6 + a, 0.43, 0.14 + b], 0.075, p.toe, { bone: 'armL', mirror: true, k: 0.04 });
      s.cone([0.24, 0.42, -0.06], [0.44, 0.36, 0.1], 0.17, 0.12, p.fur, { bone: 'legL', mirror: true }).cone([0.44, 0.36, 0.1], [0.34, 0.12, -0.02], 0.12, 0.08, p.fur, { bone: 'legL', mirror: true });
      s.ball([0.36, 0.07, 0.1], [0.13, 0.07, 0.2], p.fur, { bone: 'legL', mirror: true, k: 0.05 });
      for (const a of [-0.13, 0, 0.13]) s.ball([0.38 + a, 0.07, 0.29 - Math.abs(a) * 0.4], 0.075, p.toe, { bone: 'legL', mirror: true, k: 0.03 });
      s.paint([0, 0.6, 0.32], [0.25, 0.36, 0.16], p.light, { soft: 0.05 });
      s.paint([0, 1.0, 0.36], [0.52, 0.17, 0.32], p.light, { soft: 0.03 });
      // the grin
      s.paint([0, 0, 0], 1, '#7a1f33', { soft: 0.02, fn: (x, y, z) => (z > 0.05 ? Math.abs(y - (1.115 + x * x * 0.34)) - 0.03 : 1) });
      for (const [x, y, z, r] of [[0.3, 1.36, -0.25, 0.1], [-0.1, 1.46, -0.22, 0.12], [-0.42, 1.28, -0.12, 0.09], [0.12, 1.16, -0.42, 0.11], [-0.24, 1.2, -0.38, 0.09], [0.12, 0.72, -0.28, 0.09], [-0.12, 0.5, -0.3, 0.1]]) s.paint([x, y, z], r, p.spot, { soft: 0.025 });
      addEye(s, 0.345, 1.565, 0.21, 0.165, p.eye, p.fur, { tilt: 0.12, lid: 0.27, pupil: 0.55, iris: 1.05, yaw: 0.3, pitch: 0.25 });
      const petal = new THREE.SphereGeometry(1, 10, 8);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.extra(petal, { bone: 'head', mat: M4(Math.cos(a) * 0.12, 1.6, -0.12 + Math.sin(a) * 0.12, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7, [0.075, 0.15, 0.075]), colorFn: l => mixCol(hexLin(p.flower), WHITE, clamp(l.y * 0.6, 0, 0.8)) }); }
      s.extra(petal, { bone: 'head', mat: M4(0, 1.62, -0.12, 0, 0, 0, 0.075), color: hexLin('#ffd23f') });
      s.extra(new THREE.CylinderGeometry(0.28, 0.26, 0.03, 20, 1, false, 0.25, TAU - 0.5), { bone: 'head', mat: M4(0, 1.5, -0.12, -0.05, 2.6, 0), color: hexLin(p.leaf) });
      s.extra(torus(0.27, 0.07), { bone: 'chest', mat: M4(0, 0.87, 0.02, Math.PI / 2 - 0.1, 0, 0), color: hexLin(p.leaf) });
    },
  },
  isolde: {
    rig: { hips: [0, 0.42, 0], chest: [0, 0.74, 0], head: [0, 1.14, 0], armL: [0.38, 1.06, 0], legL: [0.17, 0.36, 0], tail1: [0, 0.5, -0.32], tail2: [0, 0.42, -0.46], tail3: [0, 0.36, -0.58], earL: [0.3, 1.84, 0.05], eyes: [0, 1.5, 0.36], jaw: [0, 1.36, 0.36] },
    sculpt(s, p) {
      s.ball([0, 0.62, 0], [0.4, 0.38, 0.36], p.fur, { bone: 'hips', k: 0.2 }).ball([0, 0.92, 0], [0.41, 0.36, 0.35], p.fur, { bone: 'chest', k: 0.2 });
      s.ball([0, 1.48, 0.0], [0.53, 0.43, 0.42], p.fur, { bone: 'head', k: 0.1 });
      s.cone([0.3, 1.8, 0.06], [0.48, 2.08, 0.02], 0.11, 0.03, p.dark, { bone: 'earL', mirror: true, k: 0.09 });
      s.ball([0.19, 1.47, 0.24], [0.25, 0.29, 0.2], p.light, { bone: 'head', mirror: true, k: 0.05 });
      s.cone([0, 1.5, 0.42], [0, 1.33, 0.52], 0.075, 0.022, p.beak, { bone: 'jaw', k: 0.02, gloss: 0.7 });
      // wings
      s.ball([0.5, 0.86, -0.02], [0.115, 0.4, 0.25], p.fur, { bone: 'armL', mirror: true, k: 0.06, rot: [0, 0, 0.3] });
      s.ball([0.61, 0.6, -0.06], [0.08, 0.27, 0.19], p.dark, { bone: 'armL', mirror: true, k: 0.05, rot: [0, 0, 0.3] });
      s.cone([0.17, 0.36, 0.0], [0.18, 0.14, 0.02], 0.13, 0.075, p.light, { bone: 'legL', mirror: true });
      for (const a of [-0.1, 0, 0.1]) s.cone([0.18, 0.07, 0.05], [0.18 + a * 1.2, 0.05, 0.26 - Math.abs(a) * 0.5], 0.06, 0.045, p.beak, { bone: 'legL', mirror: true, k: 0.02, gloss: 0.4 });
      s.ball([0, 0.44, -0.44], [0.2, 0.06, 0.26], p.dark, { bone: 'tail1', k: 0.08, rot: [-0.5, 0, 0] });
      s.paint([0, 0.7, 0.34], [0.29, 0.44, 0.2], p.light, { soft: 0.05 });
      s.paint([0, 0, 0], 1, p.spot, { soft: 0.02, fn: (x, y, z) => { if (y > 1.95 || y < 0.5) return 1; const u = (Math.atan2(x, z) * 3.2 + 40) % 1 - 0.5, v = (y * 5.2 + (Math.floor(Math.atan2(x, z) * 3.2 + 40) % 2) * 0.5) % 1 - 0.5; return Math.abs(x) + Math.max(0, -z) > 0.26 && z < 0.3 ? Math.hypot(u, v * 0.8) * 0.19 - 0.025 : z > 0.25 && y < 1.05 && y > 0.5 ? Math.hypot(u, v) * 0.16 - 0.018 : 1; } });
      s.paint([0, 1.58, 0.44], [0.035, 0.24, 0.12], p.fur, { soft: 0.02 });
      addEye(s, 0.205, 1.5, 0.375, 0.15, p.eye, p.fur, { tilt: 0.32, lid: 0.25, pupil: 0.62, iris: 1.0, sclera: '#3a2418' });
      s.extra(torus(0.36, 0.09, 24), { bone: 'chest', mat: M4(0, 1.12, 0, Math.PI / 2 - 0.1, 0, 0, [1.02, 0.94, 1]), color: hexLin(p.cloth) });
      s.extra(new THREE.SphereGeometry(1, 20, 10, Math.PI, Math.PI, 0.5, 1.6), { bone: 'chest', mat: M4(0, 0.86, -0.03, 0, 0, 0, [0.47, 0.52, 0.46]), color: hexLin(p.cloth) });
      s.extra(new THREE.TorusGeometry(0.085, 0.03, 8, 16, 4.2), { bone: 'chest', mat: M4(0, 1.0, 0.4, -0.2, 0, 0.9), color: hexLin(p.metal), gloss: 1 });
    },
  },
  thistle: {
    rig: { hips: [0, 0.42, 0], chest: [0, 0.66, 0.02], head: [0, 0.96, 0.02], armL: [0.29, 0.84, 0.08], legL: [0.17, 0.38, 0.02], tail1: [0, 0.4, -0.3], tail2: [0, 0.4, -0.36], tail3: [0, 0.4, -0.42], earL: [0.36, 1.6, 0.06], eyes: [0, 1.33, 0.4], jaw: [0, 1.18, 0.4] },
    sculpt(s, p) {
      s.ball([0, 0.48, 0.02], [0.35, 0.3, 0.32], p.fur, { bone: 'hips', k: 0.15 }).ball([0, 0.76, 0.03], [0.33, 0.3, 0.29], p.fur, { bone: 'chest', k: 0.15 });
      s.ball([0, 1.3, 0.06], [0.48, 0.41, 0.4], p.fur, { bone: 'head', k: 0.08 });
      s.ball([0.26, 1.18, 0.2], [0.21, 0.18, 0.2], p.light, { bone: 'head', mirror: true, k: 0.12 });
      s.cone([0, 1.2, 0.36], [0, 1.25, 0.56], 0.13, 0.05, p.light, { bone: 'head', k: 0.08 });
      s.ball([0.38, 1.6, 0.1], [0.125, 0.125, 0.06], p.fur, { bone: 'earL', mirror: true, k: 0.04 });
      s.paint([0.39, 1.6, 0.17], [0.07, 0.07, 0.07], '#ff9d9d', { mirror: true, soft: 0.02 });
      s.paint([0.36, 1.16, 0.34], [0.085, 0.06, 0.12], '#ff9a8c', { mirror: true, soft: 0.04 });
      s.ball([0, 1.38, -0.12], [0.52, 0.45, 0.4], p.dark, { bone: 'head', k: 0.05 }).ball([0, 0.72, -0.16], [0.42, 0.42, 0.33], p.dark, { bone: 'chest', k: 0.06 });
      limbs(s, { ...p, hand: p.fur, foot: p.dark }, { sh: [0.29, 0.84, 0.08], hand: [0.54, 0.58, 0.16], leg: [0.17, 0.38, 0.02], armR: 0.1, legR: 0.12, handR: 0.13, footR: 0.165 });
      s.paint([0, 0.6, 0.36], [0.23, 0.32, 0.16], p.light, { soft: 0.06 });
      const q = hexLin(p.quill), t = hexLin(p.tip), cone = new THREE.ConeGeometry(0.075, 0.46, 6, 3), up = new V3(0, 1, 0), dir = new V3();
      const spike = (bone, o, n, r, cx) => { for (let i = 0; i < n; i++) {
        const v = (i + 0.5) / n, ph = i * 2.39996, y = 1 - 2 * v; dir.set(Math.cos(ph) * Math.sqrt(1 - y * y), y, Math.sin(ph) * Math.sqrt(1 - y * y));
        if (dir.z > cx || dir.y < -0.75) continue;
        const L = 0.85 + 0.35 * hash3(i, n, 1), P = new V3(o[0] + dir.x * r[0], o[1] + dir.y * r[1], o[2] + dir.z * r[2]);
        const d2 = dir.clone().add(new V3(0, 0.12, -0.55)).normalize();
        s.extra(cone, { bone, mat: new THREE.Matrix4().compose(P.addScaledVector(d2, 0.12 * L), new THREE.Quaternion().setFromUnitVectors(up, d2), new V3(1, L, 1)), colorFn: l => mixCol(q, t, smooth(-0.02, 0.2, l.y)), gloss: 0.15 });
      } };
      spike('head', [0, 1.38, -0.12], 110, [0.5, 0.43, 0.38], 0.22); spike('chest', [0, 0.72, -0.16], 80, [0.4, 0.4, 0.31], -0.05);
      addEye(s, 0.2, 1.355, 0.385, 0.13, p.eye, p.fur, { tilt: 0.12, lid: 0.2, pupil: 0.62, iris: 1.0 });
      s.extra(new THREE.SphereGeometry(1, 12, 10), { bone: 'head', mat: M4(0, 1.28, 0.6, 0, 0, 0, 0.062), color: INK, gloss: 1 });
      s.extra(torus(0.26, 0.075), { bone: 'chest', mat: M4(0, 0.96, 0.05, Math.PI / 2 - 0.15, 0, 0), color: hexLin(p.cloth) });
      const pet = new THREE.SphereGeometry(1, 8, 6);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; s.extra(pet, { bone: 'head', mat: M4(-0.3 + Math.cos(a) * 0.1, 1.72 + Math.sin(a) * 0.09, 0.2, -0.5, -0.3, a, [0.08, 0.055, 0.035]), color: hexLin(p.flower) }); }
      s.extra(pet, { bone: 'head', mat: M4(-0.305, 1.73, 0.235, 0, 0, 0, 0.05), color: hexLin('#ffd23f') });
    },
  },
  moxie: {
    rig: { hips: [0, 0.5, 0], chest: [0, 0.76, 0], head: [0, 1.1, 0], armL: [0.28, 0.96, 0.02], legL: [0.16, 0.46, 0], tail1: [0, 0.5, -0.22], tail2: [0, 0.56, -0.56], tail3: [0, 0.8, -0.9], earL: [0.32, 1.78, 0], eyes: [0, 1.5, 0.4], jaw: [0, 1.34, 0.3] },
    sculpt(s, p) {
      s.ball([0, 0.54, 0], [0.3, 0.28, 0.27], p.fur, { bone: 'hips', k: 0.15 }).ball([0, 0.84, 0], [0.3, 0.32, 0.26], p.fur, { bone: 'chest', k: 0.15 });
      s.ball([0, 1.48, 0.0], [0.5, 0.42, 0.42], p.fur, { bone: 'head', k: 0.08 });
      s.cone([0.32, 1.4, 0.1], [0.56, 1.3, 0.04], 0.2, 0.06, p.light, { bone: 'head', mirror: true, k: 0.12 });
      s.cone([0, 1.36, 0.3], [0, 1.36, 0.52], 0.16, 0.075, p.light, { bone: 'head', k: 0.08 });
      s.cone([0.31, 1.76, -0.01], [0.43, 2.06, -0.02], 0.16, 0.06, p.fur, { bone: 'earL', mirror: true, k: 0.06 });
      s.paint([0.4, 1.94, 0.11], [0.075, 0.14, 0.09], p.light, { mirror: true, rot: [0, 0, -0.35], soft: 0.02 });
      limbs(s, { ...p, hand: p.dark, foot: p.dark }, { sh: [0.28, 0.96, 0.02], hand: [0.58, 0.66, 0.08], leg: [0.16, 0.46, 0], armR: 0.1, legR: 0.125, handR: 0.135, footR: 0.17 });
      s.cone([0, 0.48, -0.22], [0, 0.54, -0.56], 0.13, 0.2, p.ringA, { bone: 'tail1', k: 0.08 }).cone([0, 0.54, -0.56], [0, 0.8, -0.92], 0.2, 0.22, p.ringA, { bone: 'tail2', k: 0.1 }).cone([0, 0.8, -0.92], [0, 1.14, -1.06], 0.22, 0.1, p.ringA, { bone: 'tail3', k: 0.1 });
      s.paint([0, 0, 0], 1, p.ringB, { soft: 0.1, fn: (x, y, z) => (z < -0.36 ? Math.sin((-z + y * 0.9) * 17) : 1) });
      s.paint([0, 0.72, 0.28], [0.2, 0.32, 0.16], p.light, { soft: 0.05 });
      s.paint([0.21, 1.66, 0.34], [0.2, 0.075, 0.2], p.light, { mirror: true, rot: [0, 0, -0.12], soft: 0.03 });
      s.paint([0.25, 1.48, 0.34], [0.25, 0.125, 0.24], p.dark, { mirror: true, rot: [0, 0, -0.35], soft: 0.03 });
      s.paint([0, 1.62, 0.42], [0.045, 0.2, 0.14], p.dark, { soft: 0.025 });
      addEye(s, 0.205, 1.52, 0.36, 0.132, p.eye, p.dark, { tilt: 0.4, lid: 0.3 });
      s.extra(new THREE.SphereGeometry(1, 12, 10), { bone: 'head', mat: M4(0, 1.4, 0.58, 0, 0, 0, [0.06, 0.05, 0.05]), color: INK, gloss: 1 });
      s.extra(torus(0.27, 0.095), { bone: 'chest', mat: M4(0, 1.07, 0.02, Math.PI / 2 - 0.12, 0, 0), color: hexLin(p.cloth) });
      s.extra(new THREE.ConeGeometry(0.25, 0.36, 4), { bone: 'chest', mat: M4(0, 0.93, 0.25, Math.PI - 0.12, 0, 0, [1, 1, 0.3]), color: hexLin(p.cloth) });
      s.extra(torus(0.35, 0.035, 26), { bone: 'chest', mat: M4(0, 0.8, 0, 0.1, 0, 0.75, [0.95, 1.05, 1]), color: hexLin('#6b4226') });
      s.extra(new THREE.BoxGeometry(0.14, 0.26, 0.3), { bone: 'hips', mat: M4(0.34, 0.56, 0.02, 0, 0, 0.1), color: hexLin('#8a5a34') });
      s.extra(new THREE.SphereGeometry(0.045, 8, 6), { bone: 'hips', mat: M4(0.42, 0.6, 0.02), color: hexLin(p.metal), gloss: 1 });
      s.extra(torus(0.05, 0.016, 12, 6), { bone: 'earR', mat: M4(-0.47, 1.88, 0.02, 0, 0.6, 0), color: hexLin(p.metal), gloss: 1 });
    },
  },
  snagg: {
    rig: { hips: [0, 0.54, 0], chest: [0, 0.86, 0], head: [0, 1.26, 0.02], armL: [0.39, 1.1, 0.02], legL: [0.22, 0.48, 0], tail1: [0, 0.52, -0.3], tail2: [0, 0.36, -0.74], tail3: [0, 0.26, -1.16], earL: [0.3, 1.8, 0], eyes: [0, 1.79, 0.2], jaw: [0, 1.38, 0.12] },
    sculpt(s, p) {
      s.ball([0, 0.6, 0], [0.41, 0.36, 0.37], p.fur, { bone: 'hips', k: 0.16 }).ball([0, 0.98, 0], [0.43, 0.38, 0.35], p.fur, { bone: 'chest', k: 0.16 });
      s.ball([0, 1.54, 0.0], [0.4, 0.31, 0.36], p.fur, { bone: 'head', k: 0.1 });
      s.box([0, 1.54, 0.5], [0.25, 0.105, 0.36], 0.09, p.fur, { bone: 'head', k: 0.14 });
      s.ball([0.12, 1.65, 0.8], [0.085, 0.07, 0.085], p.fur, { bone: 'head', mirror: true, k: 0.06 });
      s.box([0, 1.37, 0.44], [0.225, 0.065, 0.36], 0.06, p.light, { bone: 'jaw', k: 0.04 });
      s.ball([0.21, 1.76, 0.12], 0.165, p.fur, { bone: 'head', mirror: true, k: 0.08 });
      limbs(s, { ...p, hand: p.fur, foot: p.dark }, { sh: [0.39, 1.1, 0.02], hand: [0.7, 0.74, 0.1], leg: [0.22, 0.48, 0], armR: 0.145, legR: 0.18, handR: 0.18, footR: 0.22 });
      s.cone([0, 0.52, -0.26], [0, 0.36, -0.74], 0.27, 0.2, p.fur, { bone: 'tail1', k: 0.12 }).cone([0, 0.36, -0.74], [0, 0.25, -1.18], 0.2, 0.13, p.fur, { bone: 'tail2', k: 0.1 }).cone([0, 0.25, -1.18], [0, 0.26, -1.62], 0.13, 0.04, p.fur, { bone: 'tail3', k: 0.1 });
      s.paint([0, 0.76, 0.36], [0.28, 0.46, 0.2], p.light, { soft: 0.04 });
      s.paint([0, 0, 0], 1, mixHex(p.light, p.dark, 0.35), { soft: 0.012, fn: (x, y, z) => (z > 0.2 && y < 1.2 && y > 0.36 && Math.abs(x) < 0.26 ? Math.abs(((y * 6.2) % 1) - 0.5) * 0.16 - 0.012 : 1) });
      for (const [x, y, z, r] of [[0.3, 0.98, -0.18, 0.09], [-0.28, 0.8, -0.24, 0.1], [0.16, 0.62, -0.32, 0.09], [-0.2, 1.62, -0.28, 0.09], [0.24, 1.5, -0.28, 0.08], [0.1, 0.42, -0.74, 0.09], [-0.12, 0.34, -1.0, 0.08]]) s.paint([x, y, z], r, p.dark, { soft: 0.03 });
      const sp = new THREE.ConeGeometry(0.095, 0.2, 5);
      for (const [b, y, z, k] of [['head', 1.86, -0.16, 0.9], ['head', 1.68, -0.36, 1], ['chest', 1.24, -0.32, 1.1], ['chest', 1.0, -0.38, 1.2], ['hips', 0.76, -0.4, 1.2], ['tail1', 0.72, -0.56, 1.1], ['tail2', 0.58, -0.84, 1], ['tail2', 0.45, -1.08, 0.85], ['tail3', 0.38, -1.32, 0.65], ['tail3', 0.33, -1.52, 0.5]])
        s.extra(sp, { bone: b, mat: M4(0, y, z, y > 0.75 ? -0.9 : -0.3, 0, 0, [0.7 * k, k, k]), color: hexLin(p.ridge) });
      const tooth = new THREE.ConeGeometry(0.032, 0.1, 5);
      for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) s.extra(tooth, { bone: i % 2 ? 'jaw' : 'head', mat: M4(sx * (0.225 - i * 0.006), i % 2 ? 1.46 : 1.42, 0.3 + i * 0.12, i % 2 ? 0 : Math.PI, 0, 0), color: hexLin('#fffbe9'), gloss: 0.6 });
      for (const x of [-0.09, 0.09]) s.extra(tooth, { bone: 'head', mat: M4(x, 1.42, 0.84, Math.PI, 0, 0, 1.15), color: hexLin('#fffbe9'), gloss: 0.6 });
      addEye(s, 0.22, 1.8, 0.2, 0.14, p.eye, p.dark, { tilt: 0.5, lid: 0.32, pupil: 0.36, iris: 1.0, yaw: 0.25 });
      s.extra(new THREE.CylinderGeometry(0.17, 0.15, 0.1, 18, 1, true), { bone: 'head', mat: M4(0.03, 1.93, -0.06, -0.15, 0, -0.2), color: hexLin(p.metal), gloss: 0.9 });
      s.extra(new THREE.CylinderGeometry(0.165, 0.145, 0.1, 18, 1, true), { bone: 'head', mat: M4(0.03, 1.93, -0.06, -0.15, 0, -0.2), color: hexLin(p.metal), gloss: 0.5, inside: true });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.2; s.extra(new THREE.ConeGeometry(0.055, 0.14, 4), { bone: 'head', mat: M4(0.03, 1.93, -0.06, -0.15, 0, -0.2).multiply(M4(Math.cos(a) * 0.16, 0.1, Math.sin(a) * 0.16)), color: hexLin(p.metal), gloss: 0.9 }); }
      s.extra(new THREE.SphereGeometry(0.045, 8, 6), { bone: 'head', mat: M4(0.03, 1.93, -0.06, -0.15, 0, -0.2).multiply(M4(0.02, 0.0, 0.165)), color: hexLin(p.gem), gloss: 1 });
      s.extra(torus(0.33, 0.06, 24), { bone: 'chest', mat: M4(0, 1.25, 0.03, Math.PI / 2 - 0.15, 0, 0), color: hexLin(p.cloth) });
      for (const x of [-0.13, 0, 0.13]) s.extra(new THREE.ConeGeometry(0.045, 0.15, 6), { bone: 'chest', mat: M4(x, 1.12, 0.36 - Math.abs(x) * 0.25, Math.PI - 0.1, 0, 0), color: hexLin('#fff4d8'), gloss: 0.5 });
    },
  },
};
function mixHex(a, b, t) { const c = new THREE.Color(a).lerp(new THREE.Color(b), t); return '#' + c.getHexString(); }

const heroGeoCache = {};
/** Sculpt (once) and return the shared geometry for a hero in a skin. */
function heroGeometry(id, skin = 'base') {
  const key = id + '/' + skin;
  if (!heroGeoCache[key]) {
    const s = new Sculpt(), gb = new GeoBuilder('skin');
    HERO_ART[id].sculpt(s, SKINS[id][skin] || SKINS[id].base); dress(s, id);
    s.into(gb, { cell: 0.043, bones: BONE_ID, tint: (x, y, z, c) => mixCol(c, [c[0] * 0.72, c[1] * 0.7, c[2] * 0.82], smooth(0.9, 0.0, y) * 0.5) });
    OUTFIT[id].wear(gb); heroGeoCache[key] = gb.build();
  }
  return heroGeoCache[key];
}
