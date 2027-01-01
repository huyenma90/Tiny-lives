// The inside of every house: walls, floors, furniture and lamps, as sim/homes.js lays them out.
// How the lamps and the sky light each room was worked out beforehand (tools/bake/rooms.py): for every point whether the lamp of its
// room reaches it, and how much comes back from walls and ceiling. The lamp itself is then reckoned here, so that grain and gloss show.
// Models and surfaces: "WW2 Village Interiors HD" by Core Systems Asset Factory, repacked for this game.
import * as THREE from 'three';
import { U, HEAD } from './shade.js';
import { PLAN, HALL, roomsOf, lampsOf, within } from '../sim/homes.js';
import { into } from '../sim/room.js';
import { clamp, smooth } from '../sim/util.js';
import { shell, outside, paneMat, order, nearer } from './cottage.js';

const ROOT = new URL('../../assets/rooms/', import.meta.url).href, KINDS = { i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, u4: Uint32Array };
/** Order of the plans in the light map array, and where the rooms of each begin in the list of all rooms. */
export const NAMES = Object.keys(PLAN); const START = {}; let COUNT = 0; for (const n of NAMES) { START[n] = COUNT; COUNT += roomsOf(PLAN[n]).length; }
/** Colour and strength of each kind of lamp, one metre away. */
const BURN = { oil_lamp: [1, 0.61, 0.28, 3], lantern: [1, 0.59, 0.26, 2.7], candle: [1, 0.56, 0.24, 2], pendant_bulb: [1, 0.72, 0.42, 4.2] };
const get = async (f) => { const r = await fetch(ROOT + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
async function unpack(f) { const b = await (await get(f)).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); h.b = h.buf.map(([o, c, k]) => new KINDS[k](b, 4 + n + o, c)); return h; }
const PLAIN = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, bitmap = async (f) => createImageBitmap(await (await get(f)).blob(), PLAIN);

/*
 * The surfaces: stone, plaster, boards, cloth. Each is two pictures, its colour and its relief with the roughness in blue.
 * `fine` 1: 512 px for telephones; 2: 1024 px; 4: 2048 px, the size they were made in. The finest are fetched while the title is on the screen
 * and handed to the graphics card behind the bar of the evening briefing. During a night nothing is loaded: every such picture would cost a stutter.
 */
const WIDE = ['wall_plaster_b', 'wall_limewash_a', 'wall_plaster_a', 'wall_stone_a', 'wall_plaster_c', 'floor_planks', 'wood_beam', 'floor_flags', 'stone_smooth', 'wood_scrubbed', 'ceiling_plaster', 'wood_paint_green', 'wood_crate', 'brick_bare', 'wood_paint_blue', 'fabric_wool', 'iron_black', 'paper_map', 'fabric_linen', 'fabric_canvas', 'iron', 'paint_olive', 'fabric_hessian', 'ceramic_cream', 'paper_plain', 'fabric_hessian_old', 'wall_limewash_shelled', 'wall_plaster_shelled', 'wall_stone_shelled']; // what covers most of what one sees comes first
const place = (n) => (WIDE.indexOf(n) + 1 || 99), wait = (ms) => new Promise((f) => setTimeout(f, ms));
export class Skins {
  constructor(fine = 2) { this.fine = fine; this.most = 10; /* how many may be held in their full size */ this.all = new Map(); this.files = new Map(); }
  /** The surface with this name; it can be painted with before its pictures are there. */
  get(name) { let s = this.all.get(name); if (!s) { const px = (r, g, b, c) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (c) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }; s = { name, map: { value: px(120, 110, 100, 1) }, nr: { value: px(128, 128, 200) }, mats: [], size: 0 }; this.all.set(name, s); } return s; }
  _files(name, size) { const k = `${name}-${size}`, e = size === 4 ? 'avif' : 'webp'; if (!this.files.has(k)) this.files.set(k, Promise.all(['', 'n'].map(async (q) => (await get(`tex/${k}${q}.${e}`)).blob())).catch((e) => { this.files.delete(k); throw e; })); return this.files.get(k); }
  async _fetch(name, size) { const two = await Promise.all((await this._files(name, size)).map((b) => createImageBitmap(b, PLAIN))); this.files.delete(`${name}-${size}`); return two.map((b, i) => { const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.fine > 1 ? 8 : 2; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { b.close(); t.onUpdate = null; }; return t; }); }
  _use(s, two, size) { const old = [s.map.value, s.nr.value]; s.size = size; [s.map.value, s.nr.value] = two; for (const m of s.mats) { m.map = two[0]; m.normalMap = two[1]; } for (const t of old) t.dispose(); }
  async load(name) { const s = this.get(name), n = Math.min(2, this.fine); if (s.size < n) this._use(s, await this._fetch(name, n), n); }
  /** The surfaces that deserve their full size on this machine. */
  _best() { return this.fine < 4 ? [] : [...this.all.values()].filter((s) => s.size).sort((a, b) => place(a.name) - place(b.name)).slice(0, this.most); }
  /** Downloads the finest files ahead of time, two at once, and keeps them as they are. */
  async ahead() { const L = this._best().filter((s) => s.size < 4); await Promise.all([0, 1].map(async (i) => { for (let n = i; n < L.length; n += 2) await this._files(L[n].name, 4).catch(() => {}); })); }
  /** Puts the finest in place, and lets go of those there is no room for any more. What has not arrived after `limit` seconds has to wait for the next evening. */
  async refine(renderer, step = () => {}, limit = 25) {
    const best = new Set(this._best()), L = [...best].filter((s) => s.size < 4), end = performance.now() + limit * 1000; for (const s of this.all.values()) if (s.size === 4 && !best.has(s)) this._use(s, await this._fetch(s.name, 2), 2); let n = 0;
    const lane = async (i) => { for (let k = i; k < L.length; k += 3) { const s = L[k]; try { const file = this._files(s.name, 4), there = await Promise.race([file.then(() => 1), wait(Math.max(0, end - performance.now()))]); if (there && s.size < 4) { const two = await this._fetch(s.name, 4); for (const t of two) { renderer.initTexture(t); await wait(0); } this._use(s, two, 4); } } catch { /* it stays as it is */ } step(++n / L.length); } }; await Promise.all([0, 1, 2].map(lane));
  }
}

const VERT = /* glsl */`
attribute vec2 lm; attribute vec4 lit; attribute vec4 rm; // light map place | baked light | room, house, 1: lit by the light map, which of five pieces that touch
uniform float uOrder; uniform vec4 uLamp[${COUNT}]; uniform vec3 uTint[${COUNT}];
varying vec2 vUv; centroid varying vec2 vLm; varying vec3 vN, vW; centroid varying vec3 vLit; flat varying vec4 vLamp; flat varying vec3 vTint; flat varying vec2 vRm;
void main() { int r = int(rm.x + .5); vUv = uv * 7.99976; vLm = lm; vLit = lit.rgb; vRm = rm.yz; vLamp = uLamp[r]; vTint = uTint[r]; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; ${nearer('uOrder + rm.w * .15')} }`;
const LIGHT = /* glsl */`
precision highp sampler2DArray;
uniform sampler2D uMap, uNr; uniform sampler2DArray uLM; uniform vec3 uSky, uWarm, uTintC; uniform vec4 uPop, uPopC, uTorch, uTorchD;
varying vec2 vUv; centroid varying vec2 vLm; varying vec3 vN; centroid varying vec3 vLit; flat varying vec4 vLamp; flat varying vec3 vTint; flat varying vec2 vRm;
vec3 baked() { vec3 l = vRm.y > .5 ? texture(uLM, vec3(vLm, vRm.x)).rgb : clamp(vLit, 0., 1.); float g = l.g * l.g; return vec3(l.r, g * 1.8 / (1. + 2.8 * g), l.b * l.b * .5); } // the eye makes more of what is dim
/** Gloss of a light from L: GGX with the usual short cuts. */
float shine(vec3 N, vec3 L, vec3 V, float r) { vec3 H = normalize(L + V); float a = r * r, n = max(dot(N, H), 0.), d = n * n * (a * a - 1.) + 1., k = a * .5, nv = max(dot(N, V), .05), nl = max(dot(N, L), 0.), f = .04 + .96 * pow(1. - max(dot(H, V), 0.), 5.); return min(2.5, f * a * a / (d * d) * nl / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k))); }`;
const FRAG = /* glsl */`${LIGHT}
void main() {
  vec3 base = texture2D(uMap, vUv).rgb * uTintC, nr = texture2D(uNr, vUv).rgb, g = normalize(vN) * (gl_FrontFacing ? 1. : -1.), l = baked(), V = normalize(cameraPosition - vW); float r = clamp(nr.b, .12, 1.);
  vec3 q0 = dFdx(vW), q1 = dFdy(vW), a = cross(q1, g), b = cross(g, q0); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float m = max(dot(T, T), dot(B, B)), k = m > 0. ? inversesqrt(m) : 0.; vec2 t = nr.xy * 2. - 1.;
  vec3 N = normalize(T * t.x * k - B * t.y * k + g * sqrt(max(.05, 1. - dot(t, t))));
  vec3 L = vLamp.xyz - vW; float d2 = dot(L, L) + .32; L *= inversesqrt(d2); vec3 e = vTint * (vLamp.w * l.r / d2), c = base * e * max(dot(N, L), 0.) + e * shine(N, L, V, r);
  vec3 amb = uWarm * (l.g + .006) + uSky * l.b; float f = pow(1. - max(dot(N, V), 0.), 5.) * (1. - r); c += amb * (base * (.82 + .18 * N.y) * (.7 + .3 * dot(N, g)) + (.04 + f) * (1. - r));
  if (abs(uPop.w - vRm.x) < .5) { vec3 p = uPop.xyz - vW; float q = dot(p, p) + .3; c += base * uPopC.rgb * (max(dot(N, p) * inversesqrt(q), 0.) * .8 + .2) / q; }
  if (abs(uTorch.w - vRm.x) < .5) { vec3 p = uTorch.xyz - vW; float q = dot(p, p) + .6, s = inversesqrt(q); p *= s; float w = smoothstep(.8, .985, -dot(p, uTorchD.xyz)) * uTorchD.w / (q * .3 + 1.4); c += w * vec3(1., .9, .7) * (base * max(dot(N, p), 0.) + shine(N, p, V, r)); }
  gl_FragColor = vec4(fogged(c, vW), 1.);
}`;
// panes, lamp glasses, bottles, the mirror: seen through, except where they catch a light; the glass round a flame glows
const GLASS = /* glsl */`${LIGHT}
uniform vec4 uGlass; uniform float uGloss;
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vW), l = baked(), L = vLamp.xyz - vW; float d2 = dot(L, L) + .004, near = exp(-d2 * 60.); L *= inversesqrt(d2);
  float f = pow(1. - max(dot(N, V), 0.), 4.); vec3 amb = uWarm * l.g + uSky * (l.b + .25), e = vTint * vLamp.w * l.r / d2, c = uGlass.rgb * (amb + e * .12) * uGlass.a + (amb * .5 + uSky * .6) * f + e * shine(N, L, V, uGloss) * .6 + vTint * near * min(vLamp.w, 3.) * 1.4 * uGlass.rgb;
  float o = clamp(uGlass.a + f * .5 + near * .35, 0., 1.); gl_FragColor = vec4(fogged(c, vW) , o);
}`;
/** What stops the moon from shining in at one end of a house and out of a window: a sheet down the middle and one in each gable, as high as the roof. */
function blind(H, ridge) {
  const X = H.outX - 0.1, Z = H.outZ - 0.1, e = H.high + 0.1, r = ridge - 0.1, P = [], tri = (...v) => v.forEach((q) => P.push(...q)); tri([-X, 0, 0], [X, 0, 0], [X, r, 0], [-X, 0, 0], [X, r, 0], [-X, r, 0]);
  for (const x of [-X, X]) tri([x, 0, -Z], [x, 0, Z], [x, e, Z], [x, 0, -Z], [x, e, Z], [x, e, -Z], [x, e, -Z], [x, e, Z], [x, r, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g;
}
const DARK = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const PANES = { glass: [0.5, 0.56, 0.54, 0.13, 0.12], glass_lamp: [1, 0.9, 0.75, 0.16, 0.08], glass_bulb: [1, 0.92, 0.8, 0.25, 0.08], glass_bottle: [0.1, 0.22, 0.1, 0.6, 0.1], mirror_silver: [0.62, 0.66, 0.68, 1, 0.1] };

/** Flames: a card that always faces the eye, and the haze of light round it. */
const FIRE = { vert: 'attribute vec4 aF; attribute vec4 aG; varying vec2 vP; varying vec4 vG; varying vec3 vW; uniform float uTime; void main() { vP = position.xy; vG = aG; vec3 c = aF.xyz; vec4 v = viewMatrix * vec4(c, 1.); vW = c; v.xy += position.xy * aF.w * aG.x; v.z += .03; gl_Position = projectionMatrix * v; }',
  frag: `varying vec2 vP; varying vec4 vG; void main() { float r = length(vP), t = uTime * 9. + vG.w * 40.; vec2 p = vP * vG.x / .055; p.x += sin(t + p.y * 2.) * .1 * clamp(p.y + .6, 0., 1.); float y = p.y * .5 + .42, w = .62 * sqrt(clamp(y, 0., 1.)) * (1. - y) * 1.9, core = vG.z > .5 ? smoothstep(.55, .2, length(p * .9)) : smoothstep(w, w * .35, abs(p.x)) * step(0., y) * step(y, 1.); vec3 c = mix(vec3(1., .42, .1), vec3(1., .78, .42), core) * (core * 9. + .16 * pow(max(0., 1. - r), 2.6)) * vG.y; gl_FragColor = vec4(c * exp(-uFogD * distance(vW, cameraPosition)), 0.); }` };

export class Homes {
  /** `fine`: see Skins. Telephones also get furniture with fewer corners. */
  constructor({ fine = 2 } = {}) {
    this.fine = fine; this.skins = new Skins(fine); this.group = new THREE.Group(); this.list = []; this.time = 0; this.tail = fine < 2 ? '-s' : '';
    this.u = { uLamp: { value: Array.from({ length: COUNT }, () => new THREE.Vector4(0, -99, 0, 0)) }, uTint: { value: Array.from({ length: COUNT }, () => new THREE.Vector3(1, 0.6, 0.3)) }, uLM: { value: null }, uSky: { value: new THREE.Color() }, uWarm: { value: new THREE.Color(1, 0.62, 0.33).multiplyScalar(4.8) }, uPop: { value: new THREE.Vector4(0, 0, 0, -9) }, uPopC: { value: new THREE.Vector4() }, uTorch: { value: new THREE.Vector4(0, 0, 0, -9) }, uTorchD: { value: new THREE.Vector4() } }; this.mats = new Map(); this.out = new Map(); this.pane = paneMat(HEAD, U);
    const n = 64, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.fA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.fB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aF', this.fA); g.setAttribute('aG', this.fB); g.instanceCount = 0;
    this.fire = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uFogD: U.uFogD }, vertexShader: FIRE.vert, fragmentShader: `uniform float uTime, uFogD; varying vec3 vW; ${FIRE.frag}`, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); this.fire.frustumCulled = false; this.fire.renderOrder = 6; this.group.add(this.fire);
  }
  mat(name) {
    let m = this.mats.get(name); if (m) return m; const p = PANES[name], uniforms = { ...U, ...this.u, uOrder: { value: 4 + order(name) } }; // the rooms before the outer walls
    if (p) m = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uGlass: { value: new THREE.Vector4(...p.slice(0, 4)) }, uGloss: { value: p[4] } }, vertexShader: VERT, fragmentShader: HEAD + GLASS, side: THREE.DoubleSide, transparent: p[3] < 1, depthWrite: p[3] === 1 });
    else { const s = this.skins.get(name); m = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uMap: s.map, uNr: s.nr, uTintC: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: VERT, fragmentShader: HEAD + FRAG, side: THREE.DoubleSide }); } m.name = name; this.mats.set(name, m); return m;
  }
  /** The same surfaces out of doors. */
  ext(name) { let m = this.out.get(name); if (!m) this.out.set(name, (m = outside(this.skins, name))); return m; }
  /** Fetches the furniture, the rooms and their light. `which`: the plans that are needed. */
  async load(which = NAMES, step = () => {}) {
    const S = this.fine < 2 ? 512 : 1024; let n = 0; const all = which.length * 2 + 1, tick = (v) => { step(++n / all); return v; };
    const [kit, rooms, lights] = await Promise.all([unpack(`kit${this.tail}.bin`).then(tick), Promise.all(which.map((w) => unpack(`${w}${this.tail}.bin`).then(tick))), Promise.all(which.map((w) => bitmap(`${w}-light.webp`).then(tick)))]);
    this.kit = kit; const px = new Uint8Array(S * S * 4 * NAMES.length), c = new OffscreenCanvas(S, S * 3), g = c.getContext('2d', { willReadFrequently: true });
    // the three parts of the light lie one below the other in one grey picture
    lights.forEach((b, i) => { g.drawImage(b, 0, 0, S, S * 3); b.close(); const d = g.getImageData(0, 0, S, S * 3).data, o = NAMES.indexOf(which[i]) * S * S * 4; for (let k = 0, N = S * S; k < N; k++) { px[o + k * 4] = d[k * 4]; px[o + k * 4 + 1] = d[(k + N) * 4]; px[o + k * 4 + 2] = d[(k + 2 * N) * 4]; px[o + k * 4 + 3] = 255; } });
    const t = new THREE.DataArrayTexture(px, S, S, NAMES.length); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.u.uLM.value = t; this.rooms = Object.fromEntries(which.map((w, i) => [w, rooms[i]])); this.kit = kit;
    const need = new Set(); for (const h of rooms) { for (const [m] of h.own.g) need.add(m); for (const [p] of h.put) for (const [m] of kit.pieces[p].g) need.add(m); } for (const p of Object.keys(kit.pieces)) if (p.endsWith('_leaf')) for (const [m] of kit.pieces[p].g) need.add(m); for (const w of which) if (PLAN[w].k !== 'hq' && PLAN[w].k !== 'villa') { this.shells ||= {}; const q = (this.shells[w] = shell(w)); for (const m of q.mats) need.add(m); } return [...need].filter((m) => !PANES[m]);
  }
  /** One geometry for a whole house: its own walls and beams, and every piece set down in its place. */
  _build(name) {
    const h = this.rooms[name], K = this.kit, [kp, kn, ku, ki] = K.b, o = h.own, [op, on, ou, ol, oc, or, oi, pc] = h.b, N = o.v + h.put.reduce((s, [p]) => s + K.pieces[p].v[1], 0), P = new Float32Array(N * 3), Q = new Int8Array(N * 4), T = new Int16Array(N * 2), L = new Uint16Array(N * 2), C = new Uint8Array(N * 4), R = new Uint8Array(N * 4), at = NAMES.indexOf(name), r0 = START[name], by = new Map(), add = (m, a) => { if (!by.has(m)) by.set(m, []); by.get(m).push(a); };
    for (let i = 0; i < o.v; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = op[i * 3 + k] / 2048; Q[i * 4 + k] = on[i * 3 + k]; C[i * 4 + k] = oc[i * 3 + k]; } T[i * 2] = ou[i * 2]; T[i * 2 + 1] = ou[i * 2 + 1]; L[i * 2] = ol[i * 2]; L[i * 2 + 1] = ol[i * 2 + 1]; R[i * 4] = r0 + or[i]; R[i * 4 + 1] = at; R[i * 4 + 2] = i < o.sheets ? 1 : 0; } for (const [m, a, n] of o.g) add(m, oi.slice(a, a + n));
    let b = o.v, q = 0, nth = 0; const spots = []; for (const [p, x, y, z, deg, room] of h.put) { nth++; const D = K.pieces[p], [v0, n] = D.v, s = D.s, a = (deg * Math.PI) / 180, c = Math.cos(a), d = Math.sin(a); spots.push([p, x, y, z, deg, room]);
      for (let i = 0; i < n; i++) { const e = (v0 + i) * 3, X = kp[e] * s, Z = kp[e + 2] * s, j = b + i; P[j * 3] = x + X * c + Z * d; P[j * 3 + 1] = y + kp[e + 1] * s; P[j * 3 + 2] = z - X * d + Z * c; Q[j * 4] = Math.round(kn[e] * c + kn[e + 2] * d); Q[j * 4 + 1] = kn[e + 1]; Q[j * 4 + 2] = Math.round(-kn[e] * d + kn[e + 2] * c); T[j * 2] = ku[(v0 + i) * 2]; T[j * 2 + 1] = ku[(v0 + i) * 2 + 1]; for (let k = 0; k < 3; k++) C[j * 4 + k] = pc[(q + i) * 3 + k]; R[j * 4] = r0 + room; R[j * 4 + 1] = at; R[j * 4 + 3] = nth % 5; }
      for (const [m, a0, c0] of D.g) { const I = new Uint32Array(c0); for (let i = 0; i < c0; i++) I[i] = ki[a0 + i] + b; add(m, I); } b += n; q += n; }
    const g = new THREE.BufferGeometry(), total = [...by.values()].flat().reduce((s, a) => s + a.length, 0), I = new Uint32Array(total), mats = []; let k = 0; for (const [m, parts] of [...by].sort((a, b) => !!PANES[a[0]] - !!PANES[b[0]])) { const s = k; for (const a of parts) { I.set(a, k); k += a.length; } g.addGroup(s, k - s, mats.length); mats.push(m); }
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2, true)); g.setAttribute('lm', new THREE.BufferAttribute(L, 2, true)); g.setAttribute('lit', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('rm', new THREE.BufferAttribute(R, 4)); g.computeBoundingSphere(); for (const a of Object.values(g.attributes)) a.onUpload(function () { this.array = null; }); return { g, mats };
  }
  /** One piece by itself, for the leaves of the front doors: geometry with a group for each material. */
  piece(name) { const K = this.kit, [kp, kn, ku, ki] = K.b, D = K.pieces[name], [v0, n] = D.v, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Int8Array(n * 4), T = new Float32Array(n * 2), I = []; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = kp[(v0 + i) * 3 + k] * D.s; N[i * 4 + k] = kn[(v0 + i) * 3 + k]; } T[i * 2] = ku[(v0 + i) * 2] / 4096; T[i * 2 + 1] = ku[(v0 + i) * 2 + 1] / 4096; } const mats = []; for (const [m, a, c] of D.g) { g.addGroup(I.length, c, mats.length); mats.push(m); for (let i = 0; i < c; i++) I.push(ki[a + i]); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); return { g, mats }; }
  /** Puts a furnished house where `s` stands. */
  place(s) {
    const { g, mats } = this._build(s.plan), m = new THREE.Mesh(g, mats.map((n) => this.mat(n))); m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw; m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 1; this.group.add(m);
    const p = PLAN[s.plan], { all, main } = lampsOf(p), r0 = START[s.plan], c = Math.cos(s.yaw), n = Math.sin(s.yaw), lamps = all.filter((l) => l.lit).map((l, i) => ({ ...l, i, X: s.x + l.x * c + l.z * n, Y: s.y + l.y, Z: s.z - l.x * n + l.z * c, seed: Math.abs(Math.sin(l.x * 12.9 + l.z * 78.2 + s.x)) % 1, burn: BURN[l.n] }));
    const rooms = main.map((k, i) => { const l = k < 0 ? null : lamps.find((q) => q.x === all[k].x && q.z === all[k].z && q.f === all[k].f); if (l) { this.u.uLamp.value[r0 + i].set(l.X, l.Y, l.Z, l.burn[3]); this.u.uTint.value[r0 + i].set(...l.burn); } return l; }); const h = { s, m, mats, lamps, rooms, r0, at: NAMES.indexOf(s.plan), near: false }; this.list.push(h);
    const o = this.shells?.[s.plan]; if (o) { const set = (geo, mat) => { const q = new THREE.Mesh(geo, mat); q.position.set(s.x, s.y, s.z); q.rotation.y = s.yaw; q.updateMatrixWorld(); q.matrixAutoUpdate = false; this.group.add(q); return q; }; h.shell = set(o.g, o.mats.map((q) => this.ext(q))); h.shell.castShadow = h.shell.receiveShadow = true; h.panes = set(o.panes, this.pane); const d = this.piece(o.leaf.piece), C = new Float32Array(d.g.attributes.position.count * 3).fill(1); d.g.setAttribute('color', new THREE.BufferAttribute(C, 3)); h.leaf = new THREE.Mesh(d.g, d.mats.map((q) => this.ext(q))); h.leaf.position.set(o.leaf.x, o.leaf.y, o.leaf.z); h.leaf.castShadow = h.leaf.receiveShadow = true; h.shell.add(h.leaf); h.outs = o.mats; // the rooms throw no shadow themselves: a sheet down the middle, up to the ridge, keeps the moon from shining right through the house
      const w = new THREE.Mesh(blind(HALL[s.k], o.ridge), DARK); w.castShadow = true; h.shell.add(w); w.updateMatrixWorld(); }
    return h;
  }
  clear() { for (const h of this.list) { h.m.geometry.dispose(); this.group.remove(h.m); if (h.shell) this.group.remove(h.shell, h.panes); } this.list.length = 0; }
  /** `day` 0 to 1, `sky`: its light, `hero`: the man the player is, with where he looks. */
  update(dt, cam, { sky, hero = null, flash = [], lights = null, far = 75 } = {}) {
    this.time += dt; const t = this.time, cp = cam.position; this.u.uSky.value.copy(sky); let n = 0; this.u.uPop.value.w = this.u.uTorch.value.w = -9; const A = this.fA.array, B = this.fB.array;
    for (const h of this.list) {
      const s = h.s, d = Math.hypot(s.x - cp.x, s.y + 2 - cp.y, s.z - cp.z), hq = s.k === 'hq'; h.in = !s.dead && within({ ...s, k: s.k }, cp.x, cp.z) && cp.y < s.y + (s.def?.roofY ?? 9); let see = !s.dead && d < far; if (see && hq && !h.in) { const [a, b] = into(s, cp.x, cp.z); see = b > HALL.hq.door.at && Math.hypot(a - HALL.hq.door.x, b - HALL.hq.door.at) < 60 && s.ajar > 0; } h.near = h.m.visible = see; if (h.shell) { h.shell.visible = !s.dead; h.panes.visible = !s.dead && !see; h.leaf.rotation.y = -1.85 * smooth(0, 1, s.ajar || 0); h.leaf.updateMatrixWorld(); } if (!see && !(d < 130 && !s.dead)) continue;
      const dark = clamp(s.dark || 0); h.lamps.forEach((l) => { l.k = (1 - dark) * (1 + (l.n === 'pendant_bulb' ? 0.02 * Math.sin(t * 50 + l.seed * 9) * (Math.sin(t * 1.7 + l.seed * 20) > 0.9 ? 6 : 1) : 0.055 * Math.sin(t * 7.3 + l.seed * 50) * Math.sin(t * 3.1 + l.seed * 20) + 0.035 * Math.sin(t * 17 + l.seed * 90))); if (lights && (!hq || h.in)) lights.pool(l.X, l.Z, 3.3, l.burn[0] * l.k * 0.55, l.burn[1] * l.k * 0.55, l.burn[2] * l.k * 0.55, 0.12); if (!see || n > 63) return; const fl = l.n === 'pendant_bulb'; A.set([l.X, l.Y + (fl ? 0 : 0.012), l.Z, 1], n * 4); B.set([0.55, l.k * (l.n === 'candle' ? 0.7 : 0.85), fl ? 1 : 0, l.seed], n * 4); n++; });
      if (!see) continue; h.rooms.forEach((l, i) => { this.u.uLamp.value[h.r0 + i].w = l ? l.burn[3] * l.k : 0; });
      if (hero && !hero.dead && within(s, hero.x, hero.z)) { const a = hero.yaw, p = hero.pitch || 0; this.u.uTorch.value.set(hero.x, hero.y + 1.45, hero.z, h.at); this.u.uTorchD.value.set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p), 2.2); }
      let best = null; for (const f of flash) { const e = Math.hypot(f.x - s.x, f.z - s.z); if (e < 9 && f.k * (f.t / f.T) > (best ? best.k * (best.t / best.T) : 0.05) && within(s, f.x, f.z)) best = f; } if (best) { const k = best.k * (best.t / best.T) * 2.6; this.u.uPop.value.set(best.x, (hero ? hero.y : s.y) + 1.5, best.z, h.at); this.u.uPopC.value.set(best.c[0] * k, best.c[1] * k, best.c[2] * k, 0); }
    }
    this.fire.geometry.instanceCount = n; this.fire.visible = n > 0; if (n) { this.fA.needsUpdate = this.fB.needsUpdate = true; }
  }
}
