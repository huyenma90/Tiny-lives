// Puts a soldier's body where his work wants it: hips, back, head, arms and legs of one baked row are moved until the hands are at what they hold.
// officer.js makes clips of this when the model is loaded, serve.js does it anew in every picture for the men at a gun.
// Lengths of the bound model: 1 is 0.98 cm, he faces +z and his left is +x. Everything else is in metres, in the man's own space.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = THREE.Matrix4, S = 0.0098356, HEAD = 5, CHEST = 3, HIPS = 0;
/** The joints of the left arm as the model is bound, and those of the hand that say which way it points; the right arm is its mirror. Bones: collarbone, upper arm (two), forearm (two), hand, and fifteen of the fingers after it. */
export const J = { up: [17.66, 149.6, -9.77], fore: [37.33, 126.47, -12.01], hand: [56.6, 111.68, -0.28], mid: [64.5, 103.4, 4.3], first: [63.1, 103.8, 6.7], last: [64, 103, -0.1] }, ARM = { 1: { up: [7, 8], fore: [9, 10], hand: 11 }, [-1]: { up: [28, 29], fore: [30, 31], hand: 32 } };
/** The same for the left leg: hip, knee, ankle, ball of the foot. Bones: thigh (two), shin (two), foot, toes. */
const L = { hip: [9.01, 95.4, 0.44], knee: [14.25, 53.04, -1.88], ankle: [17.99, 13.51, -8.11], ball: [17.86, 2.82, 8.32] }, LEG = { 1: 54, [-1]: 48 };
/** Where the back bends: between the hips and the chest, each joint with the first bone above it. */
const SPINE = [[[0, 107.5, -0.2], 0, 1], [[0, 126.8, -1.5], 1, 2], [[0, 140.1, -3.6], 2, 3]], NECK = [[0, 156.4, -5.9], 3], SKULL = [[0, 165.5, -4], 4], COLLAR = [3.85, 152.2, -2.8];
/** How a hand lies round things (tools/bake/grips.json): wrist, fingers, palm. `staff`: a bar along y, 1.9 cm thick from its middle; `round`: one of 3.6 cm; `pole`: a bar along z, the hand above it. `from`: the clip whose fingers are closed like that. */
export const GRIP = {
  staff: { from: 'banner', r: 0.019, 1: { p: [0.06512, -0.0136, -0.06825], f: [-0.35847, 0.20954, 0.90972], n: [-0.90972, 0.14033, -0.39079] }, [-1]: { p: [-0.05618, -0.0053, -0.07457], f: [0.25493, 0.20416, 0.94516], n: [0.94, 0.17688, -0.29174] } },
  round: { from: 'loader', r: 0.036, 1: { p: [0.067, -0.03208, -0.07443], f: [-0.11473, 0.49794, 0.85959], n: [-0.95277, 0.18978, -0.23711] }, [-1]: { p: [-0.07446, -0.03777, -0.0704], f: [0.19757, 0.51209, 0.8359], n: [0.9352, 0.15717, -0.31733] } },
  pole: { from: 'bearwalk', r: 0.021, 1: { p: [0.0296, 0.0974, -0.0111], f: [0.0906, -0.9729, 0.2128], n: [-0.988, -0.061, 0.1415] }, [-1]: { p: [-0.0408, 0.0896, -0.0129], f: [0.0378, -0.9586, 0.2822], n: [0.9803, 0.0904, 0.1759] } },
  open: { from: 'stand' }, gun: { from: 'gunner' },
};
export const basis = (d, h) => { const y = d.clone().normalize(), x = h.clone().addScaledVector(y, -h.dot(y)).normalize(); return new M4().makeBasis(x, y, V().crossVectors(x, y)); };
/** The turn that takes direction d0 and side h0 to d1 and h1, about a joint that lies at j0 in the bound model and at j1 now. */
export const carry = (d0, h0, d1, h1, j0, j1) => { const m = basis(d1, h1).multiply(basis(d0, h0).transpose()); m.scale(V(S, S, S)); return m.setPosition(j1.clone().sub(j0.clone().applyMatrix4(m))); };
const side = (o, s) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, V(v[0] * s, v[1], v[2])])), JJ = { 1: side(J, 1), [-1]: side(J, -1) }, LL = { 1: side(L, 1), [-1]: side(L, -1) };
const a = V(), b = V(), q = new THREE.Quaternion(), e = new THREE.Euler(), m1 = new M4(), m2 = new M4(), ONE = new THREE.Quaternion();
/** How far a hand gets from the shoulder to the wrist. */
export const REACH = (JJ[1].up.distanceTo(JJ[1].fore) + JJ[1].fore.distanceTo(JJ[1].hand)) * S;

export class Figure {
  constructor(meta) { this.meta = meta; this.W = meta.bones * 12; this.M = Array.from({ length: meta.bones }, () => new M4()); this.f = new Float32Array(this.W); this.fists = new Map(); }
  /** Reads a row of the baked clips, or what lies between two of them. */
  load(row, next = row, k = 0) { const A = this.meta.anim, h = THREE.DataUtils.fromHalfFloat, W = this.W, f = this.f; for (let i = 0; i < W; i++) { const v = h(A[row * W + i]); f[i] = k > 0 ? v + (h(A[next * W + i]) - v) * k : v; } for (let n = 0; n < this.M.length; n++) { const o = n * 12; this.M[n].set(f[o], f[o + 1], f[o + 2], f[o + 3], f[o + 4], f[o + 5], f[o + 6], f[o + 7], f[o + 8], f[o + 9], f[o + 10], f[o + 11], 0, 0, 0, 1); } return this; }
  save(row) { const A = this.meta.anim, h = THREE.DataUtils.toHalfFloat; for (let n = 0; n < this.M.length; n++) { const E = this.M[n].elements, o = row * this.W + n * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) A[o + r * 4 + c] = h(E[c * 4 + r]); } }
  at(bone, p, out = V()) { return out.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).applyMatrix4(this.M[bone]); }
  _about(p, turn, from, to, more = []) { m1.makeRotationFromQuaternion(turn); b.copy(p).applyMatrix4(m1); m1.setPosition(p.x - b.x, p.y - b.y, p.z - b.z); for (let n = from; n <= to; n++) this.M[n].premultiply(m1); for (const n of more) this.M[n].premultiply(m1); }
  move(x, y, z) { for (const m of this.M) { const E = m.elements; E[12] += x; E[13] += y; E[14] += z; } return this; }
  /** Bends the back: forwards, round to his left, over to his right. */
  bend(fore, round = 0, over = 0) { q.setFromEuler(e.set(fore / 3, round / 3, over / 3, 'YXZ')); const t = q.clone(); for (const [p, n, to] of SPINE) this._about(this.at(n, p, a), t, to, 47, [60, 61]); return this; }
  /** Leans towards places his hands cannot get to from where he is: no more than it takes. `L`: wrists, as [side, place]. */
  reach(L, most = 0.6) {
    let left = most; for (let i = 0; i < 8 && left > 0; i++) { let s = 0, need = 0.002, to = null; for (const [n, w] of L) { const d = this.at(n > 0 ? 6 : 27, JJ[n].up, b).distanceTo(w) - REACH * 0.98; if (d > need) { need = d; s = n; to = w; } } if (!s) break;
      const h = this.at(HIPS, SPINE[0][0]), sh = this.at(s > 0 ? 6 : 27, JJ[s].up), arm = sh.clone().sub(h), ax = arm.clone().cross(to.clone().sub(sh)); if (ax.lengthSq() < 1e-8) break; const g = Math.min(left, (need / arm.length()) * 1.1); left -= g; const t = new THREE.Quaternion().setFromAxisAngle(ax.normalize(), g / 3); for (const [p, n, to1] of SPINE) this._about(this.at(n, p, a), t, to1, 47, [60, 61]); } return this;
  }
  /** Leans from the hips, and no further than `most`, until a point of his upper body comes as near to a place as it gets. */
  lean(n, p, to, most = 0.5) {
    let left = most; for (let i = 0; i < 6 && left > 0.002; i++) { const h = this.at(HIPS, SPINE[0][0]), at = this.at(n, p), arm = at.clone().sub(h), ax = arm.clone().cross(to.clone().sub(at)), g = Math.min(left, ax.length() / arm.lengthSq()); if (g < 0.004) break; left -= g; const t = new THREE.Quaternion().setFromAxisAngle(ax.normalize(), g / 3); for (const [q0, m, to1] of SPINE) this._about(this.at(m, q0, a), t, to1, 47, [60, 61]); } return this;
  }
  /** Turns the face towards a place; neck and head share it, and neither goes further than it can. */
  look(p, most = 1.1) { const h = this.at(SKULL[1], SKULL[0]), d = p.clone().sub(h).normalize(), f = V(0, 0, 1).transformDirection(this.M[HEAD]), w = f.angleTo(d); q.setFromUnitVectors(f, d); if (w > most) q.slerp(ONE, 1 - most / w); const half = ONE.clone().slerp(q, 0.5), rest = half.clone(); this._about(this.at(NECK[1], NECK[0], a), half, 4, 5); this._about(this.at(SKULL[1], SKULL[0], a), rest, 5, 5); return this; }
  /** Two bones between a place that is given and one that is wanted, the joint between them on the side of `pole`. Returns both joints. */
  _two(from, to, l1, l2, pole) { const d = to.clone().sub(from), R = Math.min(d.length(), (l1 + l2) * 0.997); d.normalize(); const end = from.clone().addScaledVector(d, R), x = (l1 * l1 - l2 * l2 + R * R) / (2 * R), p = pole.clone(); p.addScaledVector(d, -p.dot(d)).normalize(); return [from.clone().addScaledVector(d, x).addScaledVector(p, Math.sqrt(Math.max(0, l1 * l1 - x * x))), end]; }
  /** Lays one arm so that its wrist is at a place, the fingers point along f and the palm faces n. The shoulder comes along a little when the arm alone is too short. Returns how much is still missing. */
  arm(s, { w, f, n, grip = 'open' }, hang = V(s * 0.62, -1, 0.05)) {
    const B = ARM[s], j = JJ[s], c = s > 0 ? 6 : 27, l1 = j.up.distanceTo(j.fore) * S, l2 = j.fore.distanceTo(j.hand) * S; let sh = this.at(c, j.up); const need = sh.distanceTo(w) - (l1 + l2) * 0.93;
    if (need > 0) { const k = this.at(CHEST, [COLLAR[0] * s, COLLAR[1], COLLAR[2]]), u = sh.clone().sub(k), v = w.clone().sub(k).normalize(), g = Math.min(0.42, need / u.length() * 1.3) / Math.max(0.05, u.angleTo(v)); q.setFromUnitVectors(u.normalize(), v); this._about(k, ONE.clone().slerp(q, Math.min(1, g)), c, c + 20); sh = this.at(c, j.up); }
    const [el, wr] = this._two(sh, w, l1, l2, hang), u0 = j.fore.clone().sub(j.up), v0 = j.hand.clone().sub(j.fore), h0 = V().crossVectors(u0, v0), u1 = el.clone().sub(sh), v1 = wr.clone().sub(el), h1 = V().crossVectors(u1, v1); for (const n of B.up) this.M[n].copy(carry(u0, h0, u1, h1, j.up, sh));
    const f0 = j.mid.clone().sub(j.hand), n0 = V().crossVectors(f0, j.first.clone().sub(j.last)).multiplyScalar(s), hand = carry(f0, n0, f, n, j.hand, wr), old = carry(v0, h0, v1, h1, j.fore, el);
    // the forearm turns along with more than half of what the hand turns
    const sd = n0.clone().addScaledVector(v0, -n0.dot(v0) / v0.lengthSq()).normalize(), D = v1.clone().normalize(), flat = (m) => { const x = sd.clone().transformDirection(m); return x.addScaledVector(D, -x.dot(D)).normalize(); }, x0 = flat(old), x1 = flat(hand), tw = Math.atan2(V().crossVectors(x0, x1).dot(D), x0.dot(x1)) * 0.6; m1.makeRotationAxis(D, tw); b.copy(el).applyMatrix4(m1); m1.setPosition(el.x - b.x, el.y - b.y, el.z - b.z); for (const n of B.fore) this.M[n].multiplyMatrices(m1, old);
    this.M[B.hand].copy(hand); const F = this._fist(grip, s); for (let i = 0; i < 15; i++) this.M[B.hand + 1 + i].multiplyMatrices(hand, F[i]); return wr.distanceTo(w);
  }
  /** The fingers of a clip, as they lie in their hand. */
  _fist(grip, s) { const k = `${grip}${s}`; let F = this.fists.get(k); if (!F) { const row = this.meta.clips[GRIP[grip].from].start, h = THREE.DataUtils.fromHalfFloat, A = this.meta.anim, read = (n) => new M4().set(...Array.from({ length: 12 }, (_, i) => h(A[row * this.W + n * 12 + i])), 0, 0, 0, 1), un = read(ARM[s].hand).invert(); F = Array.from({ length: 15 }, (_, i) => un.clone().multiply(read(ARM[s].hand + 1 + i))); this.fists.set(k, F); } return F; }
  /** How far his hips have to come down for that leg to get there. */
  short(s, ankle) { const j = LL[s], h = this.at(HIPS, j.hip), l = (j.hip.distanceTo(j.knee) + j.knee.distanceTo(j.ankle)) * S * 0.995; return Math.max(0, h.y - ankle.y - Math.sqrt(Math.max(0, l * l - (h.x - ankle.x) ** 2 - (h.z - ankle.z) ** 2))); }
  /** One leg: the ankle at a place, the toes pointing along f, the knee on the side of `pole`. */
  leg(s, ankle, f, pole) {
    const n = LEG[s], j = LL[s], h = this.at(HIPS, j.hip), l1 = j.hip.distanceTo(j.knee) * S, l2 = j.knee.distanceTo(j.ankle) * S, [kn, an] = this._two(h, ankle, l1, l2, pole), X = V(1, 0, 0), u0 = j.knee.clone().sub(j.hip), v0 = j.ankle.clone().sub(j.knee), u1 = kn.clone().sub(h), v1 = an.clone().sub(kn), h1 = V().crossVectors(u1, v1); if (h1.lengthSq() < 1e-5) h1.crossVectors(pole, u1);
    const T = carry(u0, X, u1, h1, j.hip, h), K = carry(v0, X, v1, h1, j.knee, kn); this.M[n].copy(T); this.M[n + 1].copy(T); this.M[n + 2].copy(K); this.M[n + 3].copy(K); const ft = V(0, 0, 1), x = V().crossVectors(V(0, 1, 0), f); if (x.lengthSq() < 1e-4) x.copy(h1); const F = carry(ft, X, f, x, j.ankle, an); this.M[n + 4].copy(F); this.M[n + 5].copy(F); return an.distanceTo(ankle);
  }
}
/** Where wrist, fingers and palm are when a hand holds a bar: a point of its middle, which way the bar runs on the side of the thumb, and roughly which way the hand reaches for it; for a pole, which way the wrist is from it. `thick`: the bar, from its middle. */
export function grasp(s, kind, p, along, reach, thick = null) { const G = GRIP[kind], h = G[s], Y = along.clone().normalize(), R = reach.clone().addScaledVector(Y, -reach.dot(Y)).normalize(), [y1, z1] = kind === 'pole' ? [R, Y] : [Y, R], X = V().crossVectors(y1, z1), put = ([x, y, z]) => V().addScaledVector(X, x).addScaledVector(y1, y).addScaledVector(z1, z), n = put(h.n); return { w: put(h.p).add(p).addScaledVector(n, thick == null ? 0 : G.r - thick), f: put(h.f), n, grip: kind }; }
/** Between two ways to hold a hand. */
export const mixed = (x, y, k) => (k <= 0 ? x : k >= 1 ? y : { w: x.w.clone().lerp(y.w, k), f: x.f.clone().lerp(y.f, k).normalize(), n: x.n.clone().lerp(y.n, k).normalize(), grip: k < 0.5 ? x.grip : y.grip });
/** Adds empty rows behind the clips, which are written anew while the game runs, and a clip of one row for each. */
export function spare(meta, n) { const W = meta.bones * 12, A = meta.anim, start = A.length / W, out = new Uint16Array(A.length + n * W), rest = A.subarray(meta.clips.stand.start * W, (meta.clips.stand.start + 1) * W); out.set(A); for (let i = 0; i < n; i++) { out.set(rest, A.length + i * W); meta.clips[`live${i}`] = { start: start + i, frames: 1, fps: 1, loop: true, speed: 0 }; } meta.anim = out; return start; }
