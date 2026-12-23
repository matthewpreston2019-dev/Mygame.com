// Falling snow: one instanced draw call that wraps around the camera's focus, with several flake sizes, gusts and lamplight.
class Snowfall {
  constructor(scene) {
    this.scene = scene; const N = this.max = 3400, g = this.geo = new THREE.InstancedBufferGeometry(), rng = makeRng(2412), s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = rng();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
    this.u = { uC: { value: new V3() }, uBox: { value: new V3(46, 13, 46) }, uMove: { value: new V3() }, uSize: { value: 1 }, uNear: { value: new THREE.Vector2(2, 5) } }; this.gust = 0; this.t = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, ...this.u }, vertexShader: /* glsl */`
      attribute vec4 seed; uniform vec3 uC, uBox, uMove; uniform float uSize; uniform vec2 uNear; uniform float uTime, uWarmK; uniform sampler2D uWarm; uniform vec3 uDay; varying vec2 vU; varying vec4 vC; varying float vSoft;
      void main(){ float z = seed.w*seed.w*seed.w, f = mix(.75, 1.35, fract(seed.w*7.13)); vec3 p = seed.xyz*uBox + uMove*vec3(f, mix(.8,1.7,z)*f, f);
        p.x += sin(uTime*.8*f+seed.z*41.)*.4; p.z += cos(uTime*.65*f+seed.x*37.)*.35; vec3 lo = uC-uBox*vec3(.5,0.,.5); p = mod(p-lo, uBox)+lo;
        vec4 mv = viewMatrix*vec4(p, 1.); float s = mix(.026, .1, z)*uSize, d = -mv.z; mv.xy += position.xy*s; gl_Position = projectionMatrix*mv; vU = position.xy;
        vec3 w = texture2D(uWarm, p.xz/${WARM_SPAN.toFixed(1)}+.5).rgb; vec3 e = abs(p-uC)/(uBox*.5); float a = smoothstep(uNear.x, uNear.y, d)*smoothstep(0., .7, p.y-uC.y)*smoothstep(uBox.y, uBox.y-2., p.y-uC.y)*smoothstep(1., .82, max(e.x, e.z));
        vC = vec4(uDay*vec3(.85,.92,1.05)+w*w*1.8*uWarmK*exp(-max(p.y-1.,0.)*.28), a*mix(.95,.62,z)); vSoft = mix(.25, .8, z); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vSoft; void main(){ float r = length(vU); if (r > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a*smoothstep(1., 1.-vSoft, r));\n#include <colorspace_fragment>\n}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
  }
  /** amount 0-1.5 scales with weather and the particle setting; low = flat camera (menu, close-ups). */
  update(dt, x, z, amount, low = false) {
    this.t += dt; const k = 0.55 + 0.45 * Math.sin(this.t * 0.23) * Math.sin(this.t * 0.11 + 1) + 0.25 * Math.max(0, Math.sin(this.t * 0.07)); this.gust = damp(this.gust, k, 1, dt); const m = this.u.uMove.value; m.x += dt * (0.7 + this.gust * 1.9); m.y -= dt * 1.55; m.z += dt * (0.25 + this.gust * 0.7); U.uWind.value = 0.75 + this.gust * 0.8;
    this.u.uC.value.set(x, low ? -0.2 : 0, z); this.u.uBox.value.set(low ? 26 : 46, low ? 9 : 13, low ? 26 : 46); this.u.uNear.value.set(low ? 0.8 : 3, low ? 2.6 : 8); this.u.uSize.value = low ? 0.62 : 1.5; this.geo.instanceCount = Math.min(this.max, Math.round(2500 * amount));
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}
