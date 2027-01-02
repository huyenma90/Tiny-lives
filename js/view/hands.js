// What the player sees of himself through the man's own eyes: two arms, and the weapon in their hands. Nothing else of him is drawn.
// The body the others see is made for being looked at from outside, and seen from inside it is in the way. So these arms are laid anew in
// every picture, out of his shoulders, with their hands on the weapon as they lie there in the clips, and the weapon is moved before his eyes.
// Lengths in metres, in the space of his eye: +x to his left, +y up, +z where he looks. What is said of a weapon is in the weapon's own space.
import * as THREE from 'three';
import { Crowd } from './crowd.js';
import { V, M4, J, ARM, Figure, grasp, mixed } from './pose.js';
import { mouthOf } from './muzzle.js';
import { DT, place } from '../sim/sim.js';
import { RUNGS } from '../sim/climb.js';
import { angDiff, clamp, lerp } from '../sim/util.js';

const rad = (d) => (d * Math.PI) / 180, ease = (u) => u * u * (3 - 2 * u), part = (u, a, b) => ease(clamp((u - a) / (b - a))), up = (u, a, b, c, d) => part(u, a, b) * (1 - part(u, c, d));
/** Where his eye is when he stands and aims, in the space of the clips; his shoulders are where they are then. */
export const EYE = [0.03, 1.62, 0.13];
/** The bones behind those of the soldier: the weapon, and what moves on it: its magazine, its bolt, and one loose thing in his hand. */
const GUN = 0, MAG = 1, BOLT = 2, LOOSE = 3, EXTRA = 4;

/** Every weapon: the clip its hands are taken from; where it is held, [place, [up, left, over to his right] in degrees], from the hip and while he runs;
 *  `line`: back and front sight; `near`: how far before his eye the back sight is when he aims; `lens`: how much of the world he sees then, in degrees.
 *  `mag`, `bolt`: boxes round the pieces that move; `wood`: the colour of the largest piece, next to that of its picture; `throws`: how far the bolt goes back; `knob`: what he takes hold of on it. `back`, `rise`: what one round does. */
export const HOLD = {
  gewehr: { clip: 'aim', wood: [1.5, 0.72, 0.34], hip: [[-0.11, -0.17, 0.33], [2, 4, 4]], run: [[-0.1, -0.2, 0.25], [9, 36, -16]], line: [[-0.0035, 0.0885, 0.275], [-0.0035, 0.0862, 0.82]], near: 0.38, lens: 44, mag: [[-0.021, -0.05, 0.165], [0.012, 0.046, 0.275]], bolt: [[-0.023, 0.05, 0.17], [0.023, 0.092, 0.252]], throws: 0.055, knob: [0.018, 0.08, 0.181], grip: [-0.004, -0.05, 0.215], lie: [-0.12, 1, 0.1], back: 0.034, rise: 2.1 },
  mp40: { clip: 'aim.mp40', wood: [1.05, 0.6, 0.42], hip: [[-0.105, -0.185, 0.35], [1, 4, 4]], run: [[-0.1, -0.22, 0.3], [10, 34, -14]], line: [[-0.012, 0.1325, 0.15], [-0.012, 0.13, 0.545]], near: 0.36, lens: 46, mag: [[-0.025, -0.145, 0.284], [0, 0.1, 0.326]], bolt: [[-0.01, 0.1, 0.22], [0.037, 0.117, 0.245]], throws: 0.1, knob: [0.03, 0.108, 0.233], grip: [-0.0125, -0.07, 0.306], lie: [0, 1, 0], back: 0.014, rise: 0.7 },
  kar98: { clip: 'aim.kar98', hip: [[-0.12, -0.19, 0.33], [1.5, 4, 2]], run: [[-0.11, -0.23, 0.25], [9, 34, -16]], line: [[0.0015, 0.14, -0.018], [0.0015, 0.14, 0.335]], near: 0.12, lens: 50, bolt: [[-0.046, 0.05, 0.025], [0.022, 0.0975, 0.236]], throws: 0.085, knob: [-0.037, 0.056, 0.074], axis: [0.002, 0.083], back: 0.05, rise: 4 },
  m712: { clip: 'paim', hip: [[-0.085, -0.12, 0.38], [1.5, 2, 3]], run: [[-0.13, -0.17, 0.36], [30, 14, 0]], line: [[0, 0.0545, -0.013], [0, 0.047, 0.2]], near: 0.48, lens: 46, bolt: [[-0.01, 0.043, -0.038], [0.01, 0.055, 0.018]], throws: 0.04, grip: [0, -0.06, 0.04], lie: [0, 1, 0.05], back: 0.03, rise: 4.5 },
  flamer: { clip: 'aim.eye', hip: [[-0.115, -0.18, 0.36], [1, 4, 0]], run: [[-0.1, -0.22, 0.26], [10, 34, -8]], line: [[0, 0.115, 0], [0, 0.1, 0.6]], near: 0.3, lens: 50, back: 0, rise: 0 },
};

/** The pieces of a weapon that move by themselves: each corner is given the bone it goes with. What lies wholly within a box is one of them. */
export function pieces(meta, at, H) {
  const l = meta.lods[0], [lo, hi] = meta.bbox, n = l.count, P = (i, k) => lo[k] + (l.pos[i * 4 + k] / 65535) * (hi[k] - lo[k]), seen = new Map(), to = [], root = (a) => { while (to[a] !== a) a = to[a] = to[to[a]]; return a; };
  const own = Array.from({ length: n }, (_, i) => { const q = `${l.pos[i * 4] >> 3},${l.pos[i * 4 + 1] >> 3},${l.pos[i * 4 + 2] >> 3}`; if (!seen.has(q)) { seen.set(q, to.length); to.push(to.length); } return seen.get(q); }); for (let i = 0; i < l.idx.length; i += 3) { const a = root(own[l.idx[i]]); to[root(own[l.idx[i + 1]])] = a; to[root(own[l.idx[i + 2]])] = a; }
  const tris = new Map(); for (let i = 0; i < l.idx.length; i += 3) { const r = root(own[l.idx[i]]); tris.set(r, (tris.get(r) || 0) + 1); } const box = new Map(); for (let i = 0; i < n; i++) { const r = root(own[i]); let b = box.get(r); if (!b) box.set(r, (b = [9, 9, 9, -9, -9, -9])); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], P(i, k)); b[k + 3] = Math.max(b[k + 3], P(i, k)); } }
  const within = (b, B) => B && [0, 1, 2].every((k) => b[k] >= B[0][k] && b[k + 3] <= B[1][k]), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const b = box.get(root(own[i])); si[i * 4] = at + (within(b, H.mag) ? MAG : within(b, H.bolt) ? BOLT : GUN); sw[i * 4] = 255; }
  const big = [...box.keys()].reduce((c, r) => { const n = (k) => tris.get(k) || 0; return n(r) > n(c) ? r : c; }), col = H.wood && new Float32Array(n * 3).fill(1); if (col) for (let i = 0; i < n; i++) if (root(own[i]) === big) col.set(H.wood, i * 3);
  return { ...meta, kind: 'skinned', lods: [{ count: n, pos: l.pos, nor: l.nor, uv: l.uv, mat: l.mat, idx: l.idx, si, sw, ...(col && { col }) }] };
}

/** A few small things of one colour each, in the form a model file unpacks to. L: [shape, bone, colour, roughness, metal]. */
function things(name, L) {
  const p = [], n = [], si = [], c = [], m = [], idx = []; for (const [g, bone, col, rough, metal] of L) { const P = g.attributes.position, N = g.attributes.normal, base = p.length / 3; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i) * 127, N.getY(i) * 127, N.getZ(i) * 127, 0); si.push(bone, 0, 0, 0); c.push(...col); m.push(rough * 255, metal * 255, 0, 0); } for (const i of g.index.array) idx.push(base + i); g.dispose(); }
  const k = p.length / 3, lo = [0, 1, 2].map((a) => Math.min(...p.filter((_, i) => i % 3 === a))), hi = [0, 1, 2].map((a) => Math.max(...p.filter((_, i) => i % 3 === a))), pos = new Uint16Array(k * 4); for (let i = 0; i < k; i++) for (let a = 0; a < 3; a++) pos[i * 4 + a] = Math.round(((p[i * 3 + a] - lo[a]) / (hi[a] - lo[a])) * 65535);
  return { name, kind: 'skinned', bbox: [lo, hi], lods: [{ count: k, pos, nor: Int8Array.from(n), uv: new Uint16Array(k * 2), si: Uint8Array.from(si), sw: Uint8Array.from({ length: k * 4 }, (_, i) => (i % 4 ? 0 : 255)), mat: Uint8Array.from(m), col: Float32Array.from(c), idx: Uint16Array.from(idx) }] };
}
const BRASS = [0.42, 0.27, 0.08], STEEL = [0.03, 0.032, 0.036], DULL = [0.1, 0.11, 0.1];
/** What the weapon files do not have: the magazine of the pistol, a cartridge for the rifle with the scope, a grenade. */
const LOOSEN = {
  m712: (at) => [[new THREE.BoxGeometry(0.0165, 0.1, 0.036).applyMatrix4(new M4().makeRotationX(-0.05).setPosition(0, -0.045, 0.041)), at + MAG, STEEL, 0.45, 0.7], [new THREE.CylinderGeometry(0.027, 0.027, 0.075, 18), at + LOOSE, DULL, 0.6, 0.3], [new THREE.CylinderGeometry(0.011, 0.02, 0.022, 14).translate(0, 0.048, 0), at + LOOSE, STEEL, 0.5, 0.6]],
  kar98: (at) => [[new THREE.CylinderGeometry(0.0058, 0.006, 0.056, 12).rotateX(Math.PI / 2), at + LOOSE, BRASS, 0.3, 0.9], [new THREE.CylinderGeometry(0.0012, 0.0041, 0.026, 10).rotateX(Math.PI / 2).translate(0, 0, 0.041), at + LOOSE, [0.3, 0.14, 0.07], 0.35, 0.9]],
};

const q = new THREE.Quaternion(), e = new THREE.Euler(), a = V(), mx = new M4(), my = new M4(), GONE = new M4().makeScale(0, 0, 0), FLIP = new M4().makeRotationY(Math.PI);
const held = (p, [u, l, r], out = new M4()) => out.makeRotationFromEuler(e.set(rad(-u), rad(l), rad(r), 'YXZ')).setPosition(p[0], p[1], p[2]);
const blend = (A, B, k, out) => { for (let i = 0; i < 16; i++) out.elements[i] = A.elements[i] + (B.elements[i] - A.elements[i]) * k; return out; };
/** A hand that is somewhere in the weapon's space, seen from the eye. */
const through = (G, h) => ({ w: h.w.clone().applyMatrix4(G), f: h.f.clone().transformDirection(G), n: h.n.clone().transformDirection(G), grip: h.grip });

export class Hands {
  /** soldier: his model with its two pictures; arms: the weapons by name, each a model with its picture. */
  constructor(soldier, arms) {
    const S = soldier.meta, n = (this.at = S.bones), w = (n + EXTRA) * 3; this.meta = S; this.F = new Figure(S); this.data = new Float32Array(w * 4); this.bones = new THREE.DataTexture(this.data, w, 1, THREE.RGBAFormat, THREE.FloatType); this.bones.needsUpdate = true; // in full numbers: those of the clips jump by a millimetre, and this close to the eye one sees it
    this.lens = { value: 1 }; this.away = { value: V() }; const o = { bones: this.bones, bend: null, capacity: 1, shadow: false, own: { uLens: this.lens, uAway: this.away } }, P = { roughness: 1, metalness: 1, side: THREE.DoubleSide };
    this.group = new THREE.Group(); this.arms = new Crowd({ ...S, bend: null, lods: [S.lods[0]] }, { ...o, map: soldier.map, normalMap: soldier.normalMap, params: P }); this.group.add(this.arms.group); this.guns = {}; this.more = {}; this.holds = {}; this.tips = {};
    for (const [k, H] of Object.entries(HOLD)) { const g = arms[k]; if (!g) continue; const C = (this.guns[k] = new Crowd(pieces(g.meta, n, H), { ...o, map: g.map, params: { ...P, vertexColors: !!H.wood } })); this.group.add(C.group); this.tips[k] = V(...mouthOf(g.meta)); this.holds[k] = this._hold(k, H); if (LOOSEN[k]) { const M = (this.more[k] = new Crowd(things(`${k}+`, LOOSEN[k](n)), { ...o, map: null, params: { ...P, vertexColors: true } })); this.group.add(M.group); } }
    this.M = Array.from({ length: n + EXTRA }, () => new M4()); this.G = new M4(); this.view = new M4(); this.sway = [0, 0]; this.m = null; this.on = false;
  }
  /** How both hands lie on a weapon: taken from the clip in which he aims it. */
  _hold(k, H) {
    const F = this.F, row = this.meta.clips[H.clip].start; F.load(row); const un = F.M[this.meta.weapon].clone().invert(), out = {};
    for (const s of [1, -1]) { const B = ARM[s].hand, h = un.clone().multiply(F.M[B]), P = (j) => V(J[j][0] * s, J[j][1], J[j][2]).applyMatrix4(h), w = P('hand'), f = P('mid').sub(w), n = V().crossVectors(f, P('first').sub(P('last'))).multiplyScalar(s).normalize(), grip = `own ${k}`, back = F.M[B].clone().invert(); F.fists.set(`${grip}${s}`, Array.from({ length: 15 }, (_, i) => back.clone().multiply(F.M[B + 1 + i]))); out[s] = { w, f: f.normalize(), n, grip }; }
    return out;
  }
  begin() { this.on = false; this.arms.begin(); for (const C of [...Object.values(this.guns), ...Object.values(this.more)]) C.begin(); }
  end() { this.arms.end(); for (const C of [...Object.values(this.guns), ...Object.values(this.more)]) C.end(); if (!this.on) this.m = null; }

  /** Lays one arm: its hand is at A, or a part of the way from there to B. */
  _arm(s, A, B = null, k = 0) {
    const F = this.F, t = B && k > 0 ? mixed(A, B, k) : A, miss = F.arm(s, t, V(s * 0.55, -1, -0.1)); if (B && k > 0 && k < 1) { const h = ARM[s].hand, X = F._fist(A.grip, s), Y = F._fist(B.grip, s); for (let i = 0; i < 15; i++) F.M[h + 1 + i].multiplyMatrices(F.M[h], blend(X[i], Y[i], k, mx)); } return miss;
  }

  /** Everything that moves the weapon before his eyes, and then the arms after it. v: the player's view (main.js): where he looks, how far he has raised the sights, how far he has walked. */
  frame(sim, m, dt, k, cam, v) {
    const key = m.arm.d.model, H = HOLD[key]; if (!H || !this.guns[key]) return false; const now = sim.t + k * DT, fresh = this.m !== m || this.key !== key; if (fresh) { this.m = m; this.key = key; this.rise = 0; this.ads = 0; this.run = 0; this.low = 0; this.walk = 0; this.kick = this.jump = this.side = 0; this.shotT = m.shotT ?? -9; this.yaw = v.yaw; this.pitch = v.pitch; this.sway = [0, 0]; }
    const near = (x, to, r) => lerp(x, to, 1 - Math.exp(-dt * r)), T = this.tell(m, now, k), boss = m.k === 'officer', busy = T.load < 1 || T.bolt < 1 || T.melee < 1 || T.toss < 1 || T.fetch > 0; this.rise = Math.min(1, this.rise + dt * 3.2);
    this.ads = boss ? 0 : T.load < 1 || T.fetch > 0 || T.melee < 1 ? near(this.ads, 0, 12) : v.ads ?? 0; this.run = near(this.run, (m.run && m.speed > 2.4 && !busy) || m.anim === 'climb' ? 1 : 0, 9); this.low = near(this.low, T.fetch > 0 ? 0.75 : T.toss < 1 ? 0.8 : boss && v.ads > 0.05 ? 1 : 0, 12); this.walk = near(this.walk, m.moving ? clamp(m.speed / 3.9, 0.4, 1.5) : 0, 8);
    if (m.shotT !== this.shotT) { if (m.shotT > this.shotT && H.back) { this.kick = Math.min(1.5, this.kick + 1); this.jump = Math.min(2, this.jump + 1); this.side = (Math.random() - 0.5) * 2; } this.shotT = m.shotT; } this.kick *= Math.exp(-dt * 17); this.jump *= Math.exp(-dt * 11);
    // it lags a little behind his eyes when he turns
    const turn = dt > 0 ? [angDiff(this.yaw, v.yaw) / dt, (v.pitch - this.pitch) / dt] : [0, 0]; this.yaw = v.yaw; this.pitch = v.pitch; if (dt > 0) for (const i of [0, 1]) this.sway[i] = near(this.sway[i], clamp(turn[i] * -1.5, -5, 5), 11);
    const A = ease(this.ads), R = ease(this.run), calm = 1 - 0.82 * A, step = (v.step || 0) * 3.4, t = this.time = (this.time || 0) + dt, W = this.walk * calm * (1 + R * 1.2), sit = (v.low || 0) / 0.42;
    const sight = this._aimed(H), p = [0, 1, 2].map((i) => lerp(lerp(H.hip[0][i], sight[0][i], A), H.run[0][i], R)), r = [0, 1, 2].map((i) => lerp(lerp(H.hip[1][i], sight[1][i], A), H.run[1][i], R));
    p[0] += Math.sin(step / 2) * 0.011 * W + this.sway[0] * 0.0022 * calm; p[1] += -Math.abs(Math.cos(step / 2)) * 0.011 * W + Math.sin(t * 1.5) * 0.0016 * calm + this.sway[1] * 0.0016 * calm - sit * 0.006 * (1 - A); p[2] -= this.kick * H.back * (1 - 0.35 * A); r[0] += this.jump * H.rise * (1 - 0.72 * A) + Math.sin(t * 1.5 + 0.7) * 0.25 * calm + this.sway[1] * 0.8 * calm + Math.cos(step) * 0.7 * W; r[1] += this.sway[0] * 0.8 * calm + Math.sin(step / 2) * 1.1 * W + this.side * this.jump * H.rise * 0.14; r[2] += this.sway[0] * 0.6 * calm + Math.sin(step / 2) * 1.4 * W + sit * 5 * (1 - A) + this.side * this.jump * 0.8;
    if (cam.aspect < 1) p[0] *= 0.3 + 0.7 * cam.aspect; /* a telephone held upright sees only what is straight ahead */ const L = Math.max(this.low, 1 - ease(this.rise)); p[1] -= L * 0.34; p[2] -= L * 0.06; r[0] -= L * 34; r[2] += L * 8; const lean = [0, -0.05 * (1 - A), 0.13 * (1 - A)]; /* his shoulders come forward with it: nobody sees them */
    const X = { p, r, lean, H, mag: V(), slide: 0, lift: 0, loose: null, l: null, lk: 0, l2: null, lk2: 0, h: null, hk: 0 }; if (this.kick > 0.25) X.slide = Math.min(1, (this.kick - 0.25) * 1.5); if (key === 'kar98' || !H.back) X.slide = 0;
    if (T.load < 1) this._reload(key, T.load, X); else if (T.bolt < 1) this._work(T.bolt, X); if (T.melee < 1) this._strike(key, T.melee, X); if (T.toss < 1) this._toss(T.toss, X); if (T.fetch > 0 || T.fetch < 0) this._fetch(Math.abs(T.fetch), X);
    const G = held(p, r, this.G), F = this.F, C = this.holds[key]; F.load(this.meta.clips[H.clip].start); F.move(-EYE[0] + lean[0], -EYE[1] + lean[1], -EYE[2] + lean[2]);
    let left = C[1] && through(G, C[1]), right = through(G, C[-1]); if (key === 'm712') left = through(G, this._magazine(H)); /* in the clip he holds the pistol in one hand; seen from here the other one belongs under it */
    if (X.l2 && X.lk2 > 0) { const on = X.lk2 >= 1 ? X.l2 : mixed(X.l, X.l2, X.lk2); this.miss = [this._arm(1, left, on, X.lk)]; } else this.miss = [this._arm(1, left, X.l, X.lk)]; this.miss.push(this._arm(-1, right, X.h, X.hk));
    const n = this.at, M = this.M; for (let i = 0; i < n; i++) M[i].copy(F.M[i]); M[n + GUN].copy(G); M[n + MAG].multiplyMatrices(G, mx.makeTranslation(X.mag.x, X.mag.y, X.mag.z)); mx.makeTranslation(0, 0, -H.throws * X.slide || 0); if (X.lift && H.axis) mx.multiply(my.makeTranslation(H.axis[0], H.axis[1], 0)).multiply(my.makeRotationZ(-X.lift)).multiply(my.makeTranslation(-H.axis[0], -H.axis[1], 0)); M[n + BOLT].multiplyMatrices(G, mx); M[n + LOOSE].copy(X.loose || GONE);
    return this._draw(m, this.view.copy(cam.matrixWorld).multiply(FLIP), cam, lerp(58, H.lens, A), key); // he looks along +z here, a camera along its own -z
  }
  /** On a ladder the weapon is on his back, and his hands go from rung to rung, each to every other one. */
  climb(sim, m, k, cam) {
    const C = m.stair, R = RUNGS[C?.s.k]; if (!R) return false; const w = C.yaw, sn = Math.sin(w), cs = Math.cos(w), eye = cam.position, F = this.F, high = (eye.y - C.s.y + 0.1 - R.at[1]) / R.up[0]; this.m = null;
    const on = (i, s) => { const n = clamp(i, 0, R.n + 1), rail = n >= R.n, [x, z] = place(C.s, R.at[0], R.at[2] + R.up[1] * n), dx = x - eye.x, dz = z - eye.z, at = V(dx * cs - dz * sn + s * (rail ? 0.277 : 0.16), C.s.y + R.at[1] + R.up[0] * n - eye.y, dx * sn + dz * cs); return rail ? grasp(s, 'staff', at, V(0, 1, 0.09), V(-s * 0.3, 0, 1)) : grasp(s, 'staff', at, V(-s, 0.05, 0), V(0, 0.5, 0.85), 0.017); }; /* above the last rung he holds on to the rails */
    const T = [1, -1].map((s) => { const f = high / 2 + (s > 0 ? 0 : 0.5), i = Math.floor(f), n = 2 * i - (s > 0 ? 0 : 1), u = part(f - i, 0.66, 1), h = mixed(on(n, s), on(n + 2, s), u), w = h.w.clone(); w.z -= Math.sin(u * Math.PI) * 0.07; return { ...h, w }; }), down = clamp(-0.5 - Math.min(T[0].w.y, T[1].w.y), 0, 0.4); /* he bends down to them at the top */
    F.load(this.meta.clips.stand.start); F.move(-EYE[0], -EYE[1] - 0.03 - down, -EYE[2] + 0.25); this.miss = [1, -1].map((s, i) => this._arm(s, T[i]));
    for (let i = 0; i < this.at; i++) this.M[i].copy(F.M[i]); return this._draw(m, this.view.makeRotationY(w), cam, 58, null);
  }
  /** Into the world with it. E: how the space of his eye is turned there. */
  _draw(m, E, cam, fov, key) {
    const M = this.M, o = cam.position; E.setPosition(0, 0, 0); for (let i = 0; i < M.length; i++) { mx.multiplyMatrices(E, M[i]); const s = mx.elements, d = i * 12; for (let j = 0; j < 3; j++) for (let g = 0; g < 4; g++) this.data[d + j * 4 + g] = s[g * 4 + j]; } this.bones.needsUpdate = true;
    this.lens.value = Math.tan(rad(cam.fov) / 2) / Math.tan(rad(fov) / 2); const a16 = [o.x, o.y, o.z, 0, 0, 0, 0, 0, 0, 1, m.shade, 0, 0, 1, 0, 0]; this.arms.push(0, ...a16); if (key) { this.guns[key].push(0, ...a16); this.more[key]?.push(0, ...a16); } this.on = !!key; this.cam = cam; return true;
  }
  /** Which of the things he does with his hands is going on, and how far it is: 0 to 1, and 1 when it is over. */
  tell(m, now, k) {
    const R = m.reloadT || 0, all = m.arm.d.reload, since = now - (m.shotT ?? -9), load = R > 0 ? clamp(1 - (R - k * DT) / all) : 1;
    return { load: load < 1 ? load : 1, bolt: load >= 1 && m.arm.w === 'kar98' && m.arm.mag > 0 && since > 0.25 && since < 1.4 ? (since - 0.25) / 1.15 : 1, melee: m.meleeT > 0 ? clamp(1 - (m.meleeT - k * DT) / 0.75, 0, 0.999) : 1, toss: m.throwT > 0 ? clamp(1 - (m.throwT - k * DT) / 1.1, 0, 0.999) : 1, fetch: m.fetchT > 0 ? clamp(1 - (m.fetchT - k * DT) / 1.3, 0.001, 1) : 0 };
  }
  /** Where the weapon has to be for both sights to lie on the line of his eye. */
  _aimed(H) { if (H.seen) return H.seen; const [B, F] = H.line, d = F.map((v, i) => v - B[i]), u = Math.atan2(-d[1], d[2]), l = Math.atan2(-d[0], d[2]), r = [(u * 180) / Math.PI, (l * 180) / Math.PI, 0]; held([0, 0, 0], r, mx); a.set(...B).applyMatrix4(mx); return (H.seen = [[-a.x, -a.y, H.near - a.z], r]); }

  /** A new magazine: the old one out, down to the pouch with it, the new one in, and the bolt. The rifle with the scope takes its rounds one by one, the flamethrower a turn at the valve. */
  _reload(key, u, X) {
    const { H, p, r } = X, tip = up(u, 0, 0.13, 0.88, 1); if (key === 'kar98') return this._rounds(u, X); if (key === 'flamer') { p[1] -= tip * 0.07; r[0] += tip * 16; r[2] += tip * 24; X.l = { w: V(0.1, -0.52, 0.05), f: V(-0.5, -0.3, 0.8).normalize(), n: V(-0.6, 0.2, -0.5).normalize(), grip: 'open' }; X.lk = up(u, 0.06, 0.25, 0.74, 0.94); return; }
    const small = key === 'm712', knock = up(u, 0.645, 0.665, 0.67, 0.74); p[0] += tip * (small ? 0.05 : 0.045); p[1] += tip * (small ? 0.05 : 0.035) + knock * 0.016; p[2] -= tip * (small ? 0.07 : 0.03); r[0] += tip * (small ? 20 : 17) + knock * 2.5; r[1] += tip * (small ? 10 : 6); r[2] += tip * (small ? 16 : 20);
    const out = part(u, 0.17, 0.26), off = part(u, 0.23, 0.37), back = part(u, 0.42, 0.57), into = part(u, 0.57, 0.655), G = held(p, r, my), un = G.clone().invert(), axis = V(...H.lie).normalize(), pouch = V(0.2, -0.62, 0.16).applyMatrix4(un).sub(V(...H.grip)), drawn = axis.clone().multiplyScalar(-0.15);
    X.mag.copy(drawn).multiplyScalar(out).lerp(pouch, off * (1 - back)); if (u > 0.5) X.mag.copy(pouch).lerp(drawn, back).lerp(V(), into); X.l = through(G, this._magazine(H, X.mag)); X.lk = part(u, 0.04, 0.16) * (1 - part(u, H.knob ? 0.9 : 0.72, H.knob ? 1 : 0.9));
    if (H.knob) { const pull = up(u, 0.775, 0.82, 0.835, 0.855); X.slide = pull; X.l2 = through(G, this._knob(1, V(...H.knob).add(V(0, 0, -H.throws * pull)))); X.lk2 = part(u, 0.67, 0.765); p[0] -= pull * 0.006; r[1] -= pull * 2; } else X.slide = up(u, 0, 0.02, 0.7, 0.72);
  }
  /** A hand on the handle of a bolt, from the side, the thumb up: so his forearm stays low, and out of his sight. */
  _knob(s, at) { return this._fist(s, V(at.x + s * 0.012, at.y - 0.012, at.z), V(-s * 0.25, 1, -0.3), V(-s * 0.35, 0.1, 1), 0.008); }
  /** His left hand round the magazine. */
  _magazine(H, off = a.set(0, 0, 0)) { return this._fist(1, V(...H.grip).add(off), V(...H.lie).normalize(), V(-0.55, 0.05, 0.85), H === HOLD.gewehr ? 0.02 : 0.016); }
  /** A closed hand. The left one has its fingers as they lie round the magazine of the MP 40: round a staff his thumb sticks out. */
  _fist(s, ...to) { const h = grasp(s, 'staff', ...to); if (s > 0 && this.holds.mp40) h.grip = 'own mp40'; return h; }
  /** The bolt of the rifle with the scope, in the right hand: up, back, forward, down. u: of the whole of it. */
  _handle(X, u, from, to) {
    const { H } = X, k = (x, y) => part(u, lerp(from, to, x), lerp(from, to, y)); X.lift = (k(0, 0.28) - k(0.74, 1)) * 1.25; X.slide = k(0.25, 0.5) - k(0.54, 0.78);
  }
  _bolted(X, G) { const { H } = X, [ax, ay] = H.axis, dx = H.knob[0] - ax, dy = H.knob[1] - ay, c = Math.cos(-X.lift), s = Math.sin(-X.lift), at = V(ax + dx * c - dy * s, ay + dx * s + dy * c, H.knob[2] - H.throws * X.slide); return through(G, this._knob(-1, at)); }
  _work(u, X) {
    const { p, r } = X, tip = up(u, 0, 0.2, 0.82, 1); p[0] += tip * 0.02; p[1] -= tip * 0.012; r[0] += tip * 3; r[2] -= tip * 9; this._handle(X, u, 0.16, 0.84); r[0] += X.slide * 2.5; p[2] -= X.slide * 0.012; X.h = this._bolted(X, held(p, r, my)); X.hk = up(u, 0, 0.17, 0.83, 1);
  }
  _rounds(u, X) {
    const { p, r } = X, tip = up(u, 0, 0.1, 0.9, 1); p[0] += tip * 0.045; p[1] += tip * 0.01; r[0] += tip * 9; r[2] -= tip * 24; const N = 3, a0 = 0.2, a1 = 0.78; X.lift = (part(u, 0.08, 0.13) - part(u, 0.91, 0.95)) * 1.25; X.slide = part(u, 0.12, 0.17) - part(u, 0.85, 0.91); const G = held(p, r, my), grip = this._bolted(X, G); X.h = grip; X.hk = up(u, 0.01, 0.08, 0.94, 1);
    if (u > a0 && u < a1 + 0.06) { const w = clamp((u - a0) / (a1 - a0), 0, 0.999) * N, i = Math.floor(w), f = w - i, un = G.clone().invert(), low = V(-0.2, -0.6, 0.12).applyMatrix4(un), high = V(-0.032, 0.118, 0.13), seat = V(0.001, 0.088, 0.16), at = low.clone().lerp(high, part(f, 0.15, 0.6)).lerp(seat, part(f, 0.6, 0.82)); if (i || f > 0.15) at.lerp(low, part(f, 0.86, 1)); const hand = through(G, { w: at.clone().add(V(-0.085, 0.035, -0.07)), f: V(0.8, -0.3, 0.5).normalize(), n: V(0.25, -0.85, -0.4).normalize(), grip: 'staff' }), last = part(u, a1 - 0.005, a1 + 0.06), first = part(u, a0, a0 + 0.05); X.h = last > 0 ? mixed(hand, grip, last) : mixed(grip, hand, first); if (f > 0.1 && f < 0.8 && u < a1) X.loose = G.clone().multiply(mx.makeTranslation(at.x, at.y, at.z)); }
  }
  /** A thrust with the muzzle. His shoulders go with it, or his arms would be too short. */
  _strike(key, u, X) { const { p, r, lean } = X, small = key === 'm712', wind = up(u, 0, 0.16, 0.18, 0.32), hit = up(u, 0.2, 0.36, 0.46, 0.95); p[0] += hit * 0.07 - wind * 0.02; p[1] += hit * 0.05 - wind * 0.02 + (small ? wind * 0.12 : 0); p[2] += hit * (small ? 0.14 : 0.24) - wind * 0.09; r[0] += small ? wind * 40 - hit * 24 : hit * 2 - wind * 4; r[1] += hit * 5; r[2] += hit * 14; lean[2] += hit * 0.2 - wind * 0.05; lean[1] += hit * 0.03; }
  /** The officer's grenade: out of the bag with it, back past his ear, and away. It leaves his hand half way through. */
  _toss(u, X) {
    const K = [[0, -0.2, -0.6, 0.2], [0.16, -0.2, -0.4, 0.28], [0.36, -0.3, 0.02, 0.1], [0.5, -0.11, 0.06, 0.45], [0.64, 0, -0.16, 0.47], [1, -0.1, -0.62, 0.3]]; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const f = ease(clamp((u - K[i][0]) / (K[i + 1][0] - K[i][0]))), at = V(...[1, 2, 3].map((j) => lerp(K[i][j], K[i + 1][j], f))), swing = part(u, 0.34, 0.52), dir = V(0.15, lerp(0.95, 0.1, swing), lerp(0.2, 1, swing)).normalize(), palm = V(0.35, lerp(-0.1, -1, swing), lerp(1, 0.1, swing)).normalize(); palm.addScaledVector(dir, -palm.dot(dir)).normalize();
    X.h = { w: at, f: dir, n: palm, grip: 'round' }; X.hk = up(u, 0, 0.1, 0.84, 1); if (u < 0.5) { const c = at.clone().addScaledVector(dir, 0.082).addScaledVector(palm, 0.045); X.loose = new M4().makeRotationFromQuaternion(q.setFromUnitVectors(V(0, 1, 0), V().crossVectors(dir, palm).multiplyScalar(-1).normalize())).setPosition(c.x, c.y, c.z); }
  }
  /** Fresh rounds from a crate: the left hand goes down for them. */
  _fetch(u, X) { X.l = { w: V(0.24, -0.62, 0.25), f: V(-0.1, -0.5, 0.85).normalize(), n: V(-0.8, -0.4, 0).normalize(), grip: 'open' }; X.lk = up(u, 0.05, 0.3, 0.72, 0.97); }

  /** The mouth of the barrel where it is seen, and which way it points: [place, direction]. He sees himself through another lens than the world when he aims, and the flash has to be at the barrel all the same. */
  mouth() {
    const at = this.tips[this.key], L = this.lens.value, cam = this.cam, out = (z) => { const p = V(at.x, at.y, at.z + z).applyMatrix4(this.G); return p.set(-p.x * L, p.y * L, -p.z).applyMatrix4(cam.matrixWorld); }, p = out(0), d = out(0.4).sub(p).normalize(); return [p, d];
  }
}
