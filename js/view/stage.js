// The renderer, the camera and the last pass over the picture (bloom, tone, grain).
import * as THREE from 'three';
import { U } from './shade.js';
import { clamp, lerp } from '../sim/util.js';
import { X0 } from '../sim/map.js';
import { LIMIT } from './outland.js';
import { Pace, Stopwatch } from './pace.js';

const FS = 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: `varying vec2 vU;\n${frag}`, uniforms, depthTest: false, depthWrite: false, ...o });

export class Stage {
  /** `weak`, or a question put to the renderer: a graphics chip that shares the memory of the computer. It draws the same things with less smoothing. */
  constructor(canvas, { quality = 1, preserve = false, weak = false } = {}) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(42, 1, 0.3, 5200); this.quality = quality; this.weak = typeof weak === 'function' ? weak(r) : weak; this.pace = new Pace(); this.watch = new Stopwatch(r.getContext());
    this.moon = new THREE.DirectionalLight(0xa9c1e6, 2.6); this.moon.castShadow = true; const s = this.moon.shadow; s.mapSize.setScalar(this.shadowSize()); s.bias = -0.0006; s.normalBias = 0.06; this.scene.add(this.moon, this.moon.target);
    this.fill = new THREE.DirectionalLight(0x86a0c4, 0.6); this.fill.position.set(-0.72, 0.42, 0.55); this.scene.add(this.fill); // skylight from inland: without it everything the moon stands behind is a black cut-out
    this.hemi = new THREE.HemisphereLight(0x4a6078, 0x1c1c18, 1.9); this.scene.add(this.hemi); this.moonDir = new THREE.Vector3(0.62, 0.42, -0.5).normalize();
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), null); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    this.down = pass('uniform sampler2D t; uniform vec2 px; uniform vec4 cut; uniform float first; vec3 T(vec2 o) { vec3 c = texture2D(t, min(vU * cut.xy + o * px, cut.zw)).rgb; if (first < .5) return c; return isnan(c.r + c.g + c.b) ? vec3(0.) : clamp(c, vec3(0.), vec3(24.)); } void main() { vec3 c = T(vec2(0.)) * .25 + (T(vec2(-1.)) + T(vec2(1., -1.)) + T(vec2(-1., 1.)) + T(vec2(1.))) * .125 + (T(vec2(-2., 0.)) + T(vec2(2., 0.)) + T(vec2(0., -2.)) + T(vec2(0., 2.))) * .0625; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.6, l); } gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: new THREE.Vector4(1, 1, 1, 1) }, first: { value: 0 } });
    this.up = pass('uniform sampler2D t; uniform vec2 px; uniform vec4 cut; void main() { vec2 q = vU * cut.xy; vec3 c = texture2D(t, min(q, cut.zw)).rgb * .25; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + .785; c += texture2D(t, min(q + vec2(cos(a), sin(a)) * px * 1.4, cut.zw)).rgb * .1875; } gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: new THREE.Vector4(1, 1, 1, 1) } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = pass(`uniform sampler2D t, b; uniform float uTime, uExp, uHurt, uBlack, uSepia, uZoom, uCrisp; uniform vec2 px; uniform vec4 cut, cutB;
      vec3 aces(vec3 x) { x *= .72; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main() { vec2 q = vU - .5; float v = dot(q, q); vec2 uv = min(vU * cut.xy, cut.zw); vec3 c = texture2D(t, uv).rgb; if (isnan(c.r + c.g + c.b)) { c = texture2D(t, max(uv - px * 2., vec2(0.))).rgb; if (isnan(c.r + c.g + c.b)) c = vec3(.02); } c = clamp(c, vec3(0.), vec3(900.));
        if (uCrisp > 0.) { vec3 n0 = texture2D(t, max(uv - vec2(px.x, 0.), vec2(0.))).rgb, n1 = texture2D(t, min(uv + vec2(px.x, 0.), cut.zw)).rgb, n2 = texture2D(t, max(uv - vec2(0., px.y), vec2(0.))).rgb, n3 = texture2D(t, min(uv + vec2(0., px.y), cut.zw)).rgb, mean = (n0 + n1 + n2 + n3) * .25; if (!isnan(mean.r + mean.g + mean.b)) c = clamp(c + (c - mean) * uCrisp, min(c, min(min(n0, n1), min(n2, n3))), max(c, max(max(n0, n1), max(n2, n3)))); } // drawn with fewer pixels than the window has: brings the edges back
        c += texture2D(b, min(vU * cutB.xy, cutB.zw)).rgb * .11; c *= uExp * (1. - v * .85); c = aces(c); 
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, mix(.62, 1.02, smoothstep(.04, .4, l))); c = mix(c, c * vec3(.94, 1., 1.06) + vec3(0., .003, .008), 1. - l); c = mix(c, vec3(l) * vec3(1.12, .98, .8), uSepia); c = mix(c, vec3(l * .8, 0., 0.) + c * vec3(.7, .15, .12), uHurt * smoothstep(.05, .45, v));
        c = pow(max(c, vec3(0.)), vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91., vec2(12.9898, 78.233))) * 43758.5) - .5) * .022; gl_FragColor = vec4(c * (1. - uBlack), 1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, uTime: U.uTime, uExp: { value: 1.5 }, uHurt: { value: 0 }, uBlack: { value: 0 }, uSepia: { value: 0 }, uZoom: { value: 0 }, uCrisp: { value: 0 }, cut: { value: new THREE.Vector4(1, 1, 1, 1) }, cutB: { value: new THREE.Vector4(1, 1, 1, 1) } });
    this.rts = []; this.w = this.h = 0; this.auto = true; this.sr = new THREE.Vector3(); this.sp = new THREE.Vector3(); this.so = new THREE.Vector3();
  }
  shadowSize() { return this.quality > 0.9 && !this.weak ? 4096 : this.quality > 0.6 ? 2048 : 1024; }
  resize(w, h, dpr = 1) {
    this.vw = w; this.vh = h; const k = clamp(Math.min(dpr, this.weak ? Math.max(1, 1440 / h) : 2), 0.5, 2), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (W === this.w && H === this.h) return; this.w = W; this.h = H; this.dpr = dpr;
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.rt?.dispose(); this.rts.forEach((r) => r.dispose());
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.quality > 0.4 ? (this.weak ? 2 : 4) : 0 }); this.rts = []; for (let i = 0, a = W >> 1, b = H >> 1; i < 5 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) this.rts.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.pace.lo = clamp(720 / H, 0.3, 0.7); this.pace.reset(); this._cut(1);
  }
  /** Uses only this much of each side of the buffers. */
  _cut(k) {
    this.cut = k; let w = Math.max(16, Math.round(this.w * k)), h = Math.max(16, Math.round(this.h * k)); for (const t of [this.rt, ...this.rts]) { w = Math.min(w, t.width); h = Math.min(h, t.height); t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = k < 1; t.part = [w / t.width, h / t.height, (w - 0.5) / t.width, (h - 0.5) / t.height]; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    this.final.uniforms.uCrisp.value = clamp((1 - k) * 1.4, 0, 0.55);
  }
  _pass(m, target) { this.quad.material = m; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  /** Points the moon's shadow at what the camera is looking at. */
  aim(focus, span) {
    const s = clamp(span, 14, 190), sh = this.moon.shadow, c = sh.camera, t = (2 * s) / sh.mapSize.x; if (Math.abs((this.span || 0) - s) > s * 0.08) { this.span = s; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 700; c.updateProjectionMatrix(); sh.normalBias = 0.004 + t * 0.8; sh.bias = -(0.008 + t * 0.5) / 699; } // in metres: any more and shadows come away from the feet
    // it moves in whole dots of its own picture, or the edge of every shadow would crawl with each step one takes
    const d = this.moonDir, R = this.sr.set(d.z, 0, -d.x).normalize(), P = this.sp.crossVectors(d, R), o = this.so.set(focus.x, focus.y, focus.z), a = Math.round(o.dot(R) / t) * t - o.dot(R), b = Math.round(o.dot(P) / t) * t - o.dot(P); o.addScaledVector(R, a).addScaledVector(P, b); this.moon.target.position.copy(o); this.moon.position.copy(o).addScaledVector(d, 320);
  }
  render(dt) {
    const r = this.renderer, w = this.watch; if (this.auto) { const ms = w.read(); if (ms) this.pace.drawn(ms); if (dt > 0) { const k = this.pace.step(dt * 1000); if (k !== this.cut) this._cut(k); } w.begin(); }
    r.info.reset(); r.autoClear = true; this.camera.updateMatrixWorld(); r.setRenderTarget(this.rt); r.render(this.scene, this.camera); let src = this.rt; r.autoClear = false; const read = (m, t) => { m.uniforms.t.value = t.texture; m.uniforms.px.value.set(1 / t.width, 1 / t.height); m.uniforms.cut.value.fromArray(t.part); };
    this.rts.forEach((t, i) => { read(this.down, src); this.down.uniforms.first.value = i ? 0 : 1; this._pass(this.down, t); src = t; });
    for (let i = this.rts.length - 1; i > 0; i--) { read(this.up, this.rts[i]); this._pass(this.up, this.rts[i - 1]); }
    read(this.final, this.rt); this.final.uniforms.b.value = this.rts[0].texture; this.final.uniforms.cutB.value.fromArray(this.rts[0].part); this._pass(this.final, null); r.autoClear = true; w.end();
  }
  /**
   * Hands everything of the scene to the graphics card while the player still looks at a loading bar: every shader the way it will be used,
   * every picture, every shape, whether it is in sight now or not. Otherwise each of them costs a stutter on the day it is first seen.
   */
  async warm(step = () => {}) {
    const r = this.renderer, old = r.getRenderTarget(), rest = () => new Promise((f) => setTimeout(f, 0)), all = new Set(), mats = new Set(), saved = []; if (!this.rt) return;
    this.scene.traverse((o) => { for (const m of [o.material, o.customDepthMaterial].flat()) if (m) mats.add(m); }); for (const m of mats) for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u?.value)].flat()) if (v?.isTexture && !v.isRenderTargetTexture && !v.isVideoTexture && v.image) all.add(v);
    let t = performance.now(), n = 0; for (const v of all) { r.initTexture(v); n++; if (performance.now() - t > 30) { step((n / all.size) * 0.6); await rest(); t = performance.now(); } }
    // shaders are made for where they draw to: into the picture, not onto the page
    r.setRenderTarget(this.rt); try { await r.compileAsync(this.scene, this.camera); } catch { /* made on first use instead */ } r.setRenderTarget(old); step(0.85); await rest();
    const show = (o) => { const g = o.geometry; saved.push([o, o.visible, o.frustumCulled, g?.isInstancedBufferGeometry ? g.instanceCount : null, o.isInstancedMesh ? o.count : null]); o.visible = true; o.frustumCulled = false; if (g?.isInstancedBufferGeometry) g.instanceCount = 1; if (o.isInstancedMesh) o.count = Math.max(1, o.count); }; this.scene.traverse((o) => { if (o !== this.scene && !o.isLight) show(o); });
    const k = this.cut, auto = this.auto; this.auto = false; try { this._cut(0.02); this.render(0); } catch (e) { console.warn(e); } this.auto = auto; this._cut(k); for (const [o, v, f, i, c] of saved.reverse()) { o.visible = v; o.frustumCulled = f; if (i !== null) o.geometry.instanceCount = i; if (c !== null) o.count = c; } step(1); await rest();
  }
}

/** The commander's camera: turns about a point on the ground, from the whole board down to a man's shoulder. */
export class Rig {
  constructor(camera) { this.camera = camera; this.x = this.tx = -60; this.z = this.tz = 0; this.yaw = this.tyaw = Math.PI / 2; this.dist = this.tdist = 120; this.tilt = null; this.lift = 0; this.lean = this.tlean = 0; this.fovK = 1; this.rise = 0; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.ground = () => 0; this.bounds = [X0 + 38, 150, -190, 190]; this.y = 0; }
  static MIN = 5; static MAX = 430;
  zoom(k, at) { const old = this.tdist; this.tdist = clamp(this.tdist * k, Rig.MIN, Rig.MAX); if (at && k < 1) { const f = 1 - this.tdist / old; this.tx += (at.x - this.tx) * f; this.tz += (at.z - this.tz) * f; } }
  /** Moves relative to the view: right and forward, in metres. */
  pan(r, f) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.tx += f * s - r * c; this.tz += f * c + r * s; }
  /** How steeply it looks down: by itself from the distance, plus whatever the player has leaned it. */
  _auto(d) { return lerp(0.32, 1.02, clamp(Math.pow(Math.max(0, d - 5) / 180, 0.42))); }
  angle(d = this.dist) { return this.tilt ?? clamp(this._auto(d) + this.lean, 0.07, 1.5); }
  /** Turns about the point it looks at, and leans up or down. */
  orbit(yaw, lean) { this.tyaw += yaw; const a = this._auto(this.tdist); this.tlean = clamp(this.tlean + lean, 0.07 - a, 1.5 - a); }
  update(dt) {
    if (this.free) { const a = this.tilt, f = Math.cos(a) * this.dist; this.look.set(this.x, this.lift, this.z); this.pos.set(this.x - Math.sin(this.yaw) * f, this.lift + Math.sin(a) * this.dist, this.z - Math.cos(this.yaw) * f); this.camera.position.copy(this.pos); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.look); return; } // the film flies along with an aeroplane: no ground, no edge of the map
    const k = 1 - Math.exp(-dt * 9), b = this.bounds; this.tx = clamp(this.tx, b[0], b[1]); this.tz = clamp(this.tz, b[2], b[3]); this.x += (this.tx - this.x) * k; this.z += (this.tz - this.z) * k; this.yaw += (this.tyaw - this.yaw) * k; this.lean += (this.tlean - this.lean) * k; this.dist *= Math.pow(this.tdist / this.dist, k);
    // between the two ranges: where the hills are in the way the camera does not go through them, it climbs and looks down more steeply
    const a = this.angle(), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), room = Math.min(cy > 0 ? (this.z + LIMIT.z) / Math.max(1e-3, cy) : (LIMIT.z - this.z) / Math.max(1e-3, -cy), sy > 0 ? (this.x - LIMIT.x0) / Math.max(1e-3, sy) : (LIMIT.x1 - this.x) / Math.max(1e-3, -sy)), f = Math.min(Math.cos(a) * this.dist, Math.max(2, room)), h = Math.sqrt(Math.max(0, this.dist * this.dist - f * f)) * Math.sign(Math.sin(a) || 1), gy = this.ground(this.x, this.z), up = lerp(1.1, 0, clamp(this.dist / 60)); this.y += (gy - this.y) * (dt ? k : 1); this.look.set(this.x, this.y + up + this.lift, this.z); this.pos.set(this.x - Math.sin(this.yaw) * f, this.y + up + this.lift + h, this.z - Math.cos(this.yaw) * f); 
    // near the ground it rides over craters and banks as if on a long spring, looking a little way ahead and to the sides, and never goes under
    const at = (x, z) => this.ground(this.pos.x + x, this.pos.z + z), low = Math.max(at(0, 0), at(1.2, 0), at(-1.2, 0), at(0, 1.2), at(0, -1.2)) + 0.7, want = Math.max(0, low - this.pos.y); this.rise += (want - this.rise) * (dt ? 1 - Math.exp(-dt * 5) : 1); this.pos.y = Math.max(this.pos.y + this.rise, at(0, 0) + 0.3);
    this.camera.position.copy(this.pos); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.look); const fov = 40; if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}
