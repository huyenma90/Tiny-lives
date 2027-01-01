// The renderer, the camera and the last pass over the picture (bloom, tone, grain).
import * as THREE from 'three';
import { U } from './shade.js';
import { clamp, lerp } from '../sim/util.js';
import { X0 } from '../sim/map.js';
import { LIMIT } from './outland.js';

const FS = 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: `varying vec2 vU;\n${frag}`, uniforms, depthTest: false, depthWrite: false, ...o });

export class Stage {
  constructor(canvas, { quality = 1, preserve = false } = {}) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(42, 1, 0.3, 5200); this.quality = quality; this.scale = 1;
    this.moon = new THREE.DirectionalLight(0xa9c1e6, 2.6); this.moon.castShadow = true; const s = this.moon.shadow; s.mapSize.setScalar(this.shadowSize()); s.bias = -0.0006; s.normalBias = 0.06; this.scene.add(this.moon, this.moon.target);
    this.fill = new THREE.DirectionalLight(0x86a0c4, 0.6); this.fill.position.set(-0.72, 0.42, 0.55); this.scene.add(this.fill); // skylight from inland: without it everything the moon stands behind is a black cut-out
    this.hemi = new THREE.HemisphereLight(0x4a6078, 0x1c1c18, 1.9); this.scene.add(this.hemi); this.moonDir = new THREE.Vector3(0.62, 0.42, -0.5).normalize();
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), null); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    this.down = pass('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 T(vec2 o) { vec3 c = texture2D(t, vU + o * px).rgb; if (first < .5) return c; return isnan(c.r + c.g + c.b) ? vec3(0.) : clamp(c, vec3(0.), vec3(24.)); } void main() { vec3 c = T(vec2(0.)) * .25 + (T(vec2(-1.)) + T(vec2(1., -1.)) + T(vec2(-1., 1.)) + T(vec2(1.))) * .125 + (T(vec2(-2., 0.)) + T(vec2(2., 0.)) + T(vec2(0., -2.)) + T(vec2(0., 2.))) * .0625; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.6, l); } gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass('uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, vU).rgb * .25; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + .785; c += texture2D(t, vU + vec2(cos(a), sin(a)) * px * 1.4).rgb * .1875; } gl_FragColor = vec4(c, 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = pass(`uniform sampler2D t, b; uniform float uTime, uExp, uHurt, uBlack, uSepia, uZoom; uniform vec2 px;
      vec3 aces(vec3 x) { x *= .72; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main() { vec2 q = vU - .5; float v = dot(q, q); vec3 c = texture2D(t, vU).rgb; if (isnan(c.r + c.g + c.b)) { c = texture2D(t, vU + px * 2.).rgb; if (isnan(c.r + c.g + c.b)) c = vec3(.02); } c = clamp(c, vec3(0.), vec3(900.)); c += texture2D(b, vU).rgb * .11; c *= uExp * (1. - v * .85); c = aces(c); 
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, mix(.62, 1.02, smoothstep(.04, .4, l))); c = mix(c, c * vec3(.94, 1., 1.06) + vec3(0., .003, .008), 1. - l); c = mix(c, vec3(l) * vec3(1.12, .98, .8), uSepia); c = mix(c, vec3(l * .8, 0., 0.) + c * vec3(.7, .15, .12), uHurt * smoothstep(.05, .45, v));
        c = pow(max(c, vec3(0.)), vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91., vec2(12.9898, 78.233))) * 43758.5) - .5) * .022; gl_FragColor = vec4(c * (1. - uBlack), 1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, uTime: U.uTime, uExp: { value: 1.5 }, uHurt: { value: 0 }, uBlack: { value: 0 }, uSepia: { value: 0 }, uZoom: { value: 0 } });
    this.rts = []; this.w = this.h = 0; this.shake = 0; this.frameMs = 16; this.auto = true;
  }
  shadowSize() { return this.quality > 0.9 ? 4096 : this.quality > 0.6 ? 2048 : 1024; }
  resize(w, h, dpr = 1) {
    this.vw = w; this.vh = h; const k = clamp(dpr, 0.5, 2) * this.scale, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (W === this.w && H === this.h) return; this.w = W; this.h = H; this.dpr = dpr;
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.rt?.dispose(); this.rts.forEach((r) => r.dispose());
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.quality > 0.4 ? 4 : 0 }); this.rts = []; for (let i = 0, a = W >> 1, b = H >> 1; i < 5 && a > 4 && b > 4; i++, a >>= 1, b >>= 1) this.rts.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  _pass(m, target) { this.quad.material = m; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  /** Points the moon's shadow at what the camera is looking at. */
  aim(focus, span) {
    const s = clamp(span, 14, 190), sh = this.moon.shadow, c = sh.camera, t = (2 * s) / sh.mapSize.x; if (Math.abs((this.span || 0) - s) > s * 0.08) { this.span = s; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 700; c.updateProjectionMatrix(); sh.normalBias = 0.004 + t * 0.8; sh.bias = -(0.008 + t * 0.5) / 699; } // in metres: any more and shadows come away from the feet
    const x = Math.round(focus.x / t) * t, z = Math.round(focus.z / t) * t; this.moon.target.position.set(x, focus.y, z); this.moon.position.set(x, focus.y, z).addScaledVector(this.moonDir, 320);
  }
  render(dt) {
    if (this.stale) { this.stale = false; this.resize(this.vw, this.vh, this.dpr); } // resizing wipes the canvas, so it happens before drawing, never after
    const r = this.renderer; r.info.reset(); r.autoClear = true; this.camera.updateMatrixWorld(); r.setRenderTarget(this.rt); r.render(this.scene, this.camera); let src = this.rt; r.autoClear = false;
    this.rts.forEach((t, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i ? 0 : 1; this._pass(this.down, t); src = t; });
    for (let i = this.rts.length - 1; i > 0; i--) { const a = this.rts[i]; this.up.uniforms.t.value = a.texture; this.up.uniforms.px.value.set(1 / a.width, 1 / a.height); this._pass(this.up, this.rts[i - 1]); }
    this.final.uniforms.t.value = this.rt.texture; this.final.uniforms.px.value.set(1 / this.w, 1 / this.h); this.final.uniforms.b.value = this.rts[0].texture; this._pass(this.final, null); r.autoClear = true;
    // Keep it smooth on weak machines by drawing fewer pixels.
    if (this.auto && dt > 0) { this.frameMs = lerp(this.frameMs, dt * 1000, 0.04); this.wait = (this.wait || 0) + dt; if (this.wait > 2.5) { this.calm = this.frameMs < 18 ? (this.calm || 0) + 1 : 0; const k = this.frameMs > 30 ? 0.85 : this.calm > 6 && this.scale < 1 ? 1.1 : 1; if (k !== 1) { this.scale = clamp(this.scale * k, 0.5, 1); this.stale = true; } this.wait = 0; } }
  }
}

/** The commander's camera: turns about a point on the ground, from the whole board down to a man's shoulder. */
export class Rig {
  constructor(camera) { this.camera = camera; this.x = this.tx = -60; this.z = this.tz = 0; this.yaw = this.tyaw = Math.PI / 2; this.dist = this.tdist = 120; this.tilt = null; this.lift = 0; this.lean = this.tlean = 0; this.fovK = 1; this.shake = 0; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.ground = () => 0; this.bounds = [X0 + 38, 150, -190, 190]; this.y = 0; }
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
    const a = this.angle(), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), room = Math.min(cy > 0 ? (this.z + LIMIT.z) / Math.max(1e-3, cy) : (LIMIT.z - this.z) / Math.max(1e-3, -cy), sy > 0 ? (this.x - LIMIT.x0) / Math.max(1e-3, sy) : (LIMIT.x1 - this.x) / Math.max(1e-3, -sy)), f = Math.min(Math.cos(a) * this.dist, Math.max(2, room)), h = Math.sqrt(Math.max(0, this.dist * this.dist - f * f)) * Math.sign(Math.sin(a) || 1), gy = this.ground(this.x, this.z), up = lerp(1.1, 0, clamp(this.dist / 60)); this.y += (gy - this.y) * (dt ? k : 1); this.look.set(this.x, this.y + up + this.lift, this.z); this.pos.set(this.x - Math.sin(this.yaw) * f, this.y + up + this.lift + h, this.z - Math.cos(this.yaw) * f); const low = this.ground(this.pos.x, this.pos.z) + 0.8; if (this.pos.y < low) this.pos.y = low;
    if (this.shake > 0.001) { const s = this.shake * Math.min(1.2, 0.02 * this.dist + 0.1), t = performance.now() * 0.001; this.pos.x += Math.sin(t * 47) * s; this.pos.y += Math.sin(t * 61 + 1) * s; this.pos.z += Math.sin(t * 53 + 2) * s; this.shake *= Math.exp(-dt * 4.5); }
    this.camera.position.copy(this.pos); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.look); const fov = 40; if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}
