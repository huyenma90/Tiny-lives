// What makes an officer of the soldier's model, all of it worked out once when it is loaded: a peaked cap in place of the helmet, silver
// shoulder boards, map case, holster and field glasses, and the pose in which he looks through them.
// Lengths are those of the model as it is bound: 1 is 0.98 cm, he faces +z and his left is +x. No badge of any kind is on the cap.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = THREE.Matrix4, S = 0.0098356, HEAD = 5, CHEST = 3, HIPS = 0;
const NECK = [[0, 151.5, -4], [0, 160.5, -1.5]]; // where the neck begins and where the head sits on it
const EYE = V(0, 171.4, 10.6), HALF = 5.7; // where the eyepieces are; how far to the side the hands find the barrels
const GREY = [0.16, 0.185, 0.14], DARK = [0.022, 0.034, 0.026], BLACK = [0.012, 0.012, 0.013], LEATHER = [0.05, 0.026, 0.014], SILVER = [0.5, 0.51, 0.5], WHITE = [0.5, 0.5, 0.46], GLASS = [0.05, 0.09, 0.14];

/** Collects pieces of one mesh. Every piece hangs on one bone. */
class Piece {
  constructor() { this.p = []; this.n = []; this.u = []; this.si = []; this.sw = []; this.m = []; this.c = []; this.i = []; }
  add(g, bone, col, { rough = 0.9, metal = 0, tint = 0, at = null, turn = null, frame = null } = {}) {
    const m = new M4(); if (turn) m.makeRotationFromEuler(new THREE.Euler(...turn, 'YXZ')); if (at) m.setPosition(...at); if (frame) m.premultiply(frame); g.applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, base = this.p.length / 3, n = g.index ? g.index.count : P.count;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.u.push(U ? U.getX(i) % 1 : 0.5, U ? U.getY(i) % 1 : 0.5); this.si.push(bone, 0, 0, 0); this.sw.push(255, 0, 0, 0); this.m.push(rough * 255, metal * 255, tint * 255, 0); this.c.push(...col); }
    for (let i = 0; i < n; i++) this.i.push(base + (g.index ? g.index.getX(i) : i)); g.dispose(); return this;
  }
  rod(a, b, r, bone, col, o = {}) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(o.r2 ?? r, r, d.length(), o.seg || 14, 1, !!o.open); g.applyMatrix4(new M4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); return this.add(g, bone, col, o); }
  /** Rings of points, one above the other, joined into a skin. */
  skin(rings, bone, col, o = {}) { const n = rings[0].length, P = [], U = [], I = []; rings.forEach((R, j) => R.forEach((q, i) => { P.push(q.x, q.y, q.z); U.push((i / (n - 1)) * 3.99, (j / rings.length) * 0.99); if (i && j) { const c = j * n + i; I.push(c - 1, c - n, c - n - 1, c - 1, c, c - n); } })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, bone, col, o); }
  strap(pts, w, bone, col, out) { const c = new THREE.CatmullRomCurve3(pts), n = 18, L = [[], []]; for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), s = V(0, 0, 0).crossVectors(t, out(p)).normalize().multiplyScalar(w / 2); L[0].push(p.clone().sub(s)); L[1].push(p.clone().add(s)); } return this.skin(L, bone, col, { rough: 0.6 }); }
  /** The same arrays that a model file unpacks to. */
  model(name, soldier) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], n = this.p.length / 3; this.p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); const pos = new Uint16Array(n * 4), nor = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[i * 4 + k] = Math.round(((this.p[i * 3 + k] - lo[k]) / (hi[k] - lo[k])) * 65535); nor[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); }
    return { name, kind: 'skinned', bones: soldier.bones, bbox: [lo, hi], height: 1.8, lods: [{ count: n, pos, nor, uv: Uint16Array.from(this.u, (v) => v * 65535), si: Uint8Array.from(this.si), sw: Uint8Array.from(this.sw), mat: Uint8Array.from(this.m), col: Float32Array.from(this.c), idx: Uint16Array.from(this.i) }] };
  }
}

/** The peaked cap: a dark band, a crown that spreads and stands up in front, white piping, a black peak, a silver cord. */
function cap(k) {
  const F = new M4().makeRotationX(-0.07).setPosition(0, 175.2, -1.9), N = 32, ring = (r, y, up = 0) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI * 2, f = 0.5 + 0.5 * Math.cos(a), z = Math.cos(a) * 11.6 * r; return V(Math.sin(a) * 9.1 * r, y + up * f ** 1.6, z); }), o = { frame: F }, cloth = { ...o, rough: 0.95, tint: 0.3 };
  k.skin([ring(0.97, -0.6), ring(1, -0.4), ring(1.01, 3.6)], HEAD, DARK, cloth); k.skin([ring(1.015, 3.5), ring(1.05, 3.8), ring(1.015, 4.1)], HEAD, WHITE, { ...o, rough: 0.8 });
  k.skin([ring(1.01, 4), ring(1.13, 5.4, 1), ring(1.27, 6.9, 2.5), ring(1.31, 7.6, 3)], HEAD, GREY, cloth); k.skin([ring(1.31, 7.5, 3), ring(1.34, 7.85, 3), ring(1.3, 8.15, 3)], HEAD, WHITE, { ...o, rough: 0.8 }); k.skin([ring(1.3, 8.1, 3), ring(1.05, 8.5, 2.7), ring(0.6, 8.3, 2.1), ring(0.01, 8.1, 1.4)], HEAD, GREY, cloth);
  const peak = (y, r1) => [0, 0.35, 0.7, 1].map((t) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20 - 0.5) * 2.5, w = Math.cos((i / 20 - 0.5) * Math.PI) ** 0.6, d = t * r1 * w; return V(Math.sin(a) * (9.2 + d * 0.5), y + 0.35 - d * 0.62 + 0.35 * Math.abs(Math.sin(a)), Math.cos(a) * (11.7 + d)); }));
  k.skin(peak(0.1, 5.2), HEAD, BLACK, { ...o, rough: 0.2 }); k.skin(peak(-0.12, 5.1).reverse(), HEAD, BLACK, { ...o, rough: 0.5 });
  const cord = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - 0.5) * 2.5; return V(Math.sin(a) * 9.5, 1.15 - 0.3 * Math.cos(a), Math.cos(a) * 12.1); })); for (const d of [-0.26, 0.26]) k.add(new THREE.TubeGeometry(cord, 28, 0.3, 5), HEAD, SILVER, { frame: F.clone().multiply(new M4().makeTranslation(0, d, 0)), rough: 0.35, metal: 0.6 });
  for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.62, 8, 6), HEAD, SILVER, { at: [s * 9.25, 1.05, 3.6], frame: F, rough: 0.35, metal: 0.6 });
}
/** Field glasses six by thirty, eyepieces at the origin, looking along +z. */
function glasses(k, F, bone) {
  const o = { frame: F, rough: 0.45, metal: 0.15 }; for (const s of [-1, 1]) {
    k.rod(V(s * 3.25, 0, 0), V(s * 3.25, 0, 1.2), 1.75, bone, BLACK, { ...o, r2: 1.5 }); k.rod(V(s * 3.25, 0, 1.2), V(s * 3.25, 0, 3.4), 1.3, bone, BLACK, o); k.add(new THREE.BoxGeometry(5.4, 4.3, 3.4), bone, BLACK, { ...o, at: [s * 4.7, 0, 5] }); k.rod(V(s * 5.7, 0, 6.6), V(s * 5.7, 0, 10.2), 1.9, bone, BLACK, { ...o, r2: 2.2 }); k.rod(V(s * 5.7, 0, 10.2), V(s * 5.7, 0, 11.6), 2.35, bone, BLACK, o); k.rod(V(s * 5.7, 0, 11.6), V(s * 5.7, 0, 11.65), 1.9, bone, GLASS, { ...o, rough: 0.05, metal: 0.7 }); }
  k.rod(V(0, 0, 2.6), V(0, 0, 8.2), 0.75, bone, BLACK, o); k.add(new THREE.BoxGeometry(5, 0.7, 1.2), bone, BLACK, { ...o, at: [0, 0.6, 3.8] }); k.add(new THREE.BoxGeometry(7, 0.7, 1.2), bone, BLACK, { ...o, at: [0, 0.6, 7.4] });
}
/** The body's own shoulder straps once more, a little above themselves and in silver. */
function boards(k, meta) {
  const l = meta.lods[1], [a, b] = meta.bbox, map = new Map(); for (let i = 0; i < l.idx.length; i += 3) { const t = [l.idx[i], l.idx[i + 1], l.idx[i + 2]]; if (!t.every((v) => l.uv[v * 2] > 0.915 * 65535 && l.uv[v * 2] < 0.945 * 65535 && l.uv[v * 2 + 1] > 32768)) continue;
    for (const v of t) { if (!map.has(v)) { map.set(v, k.p.length / 3); const n = [0, 1, 2].map((c) => l.nor[v * 4 + c] / 127); for (let c = 0; c < 3; c++) k.p.push(a[c] + ((b[c] - a[c]) * l.pos[v * 4 + c]) / 65535 + n[c] * 0.5 + (c === 1 ? 0.3 : 0)); k.n.push(...n); k.u.push(0.5, 0.5); for (let c = 0; c < 4; c++) { k.si.push(l.si[v * 4 + c]); k.sw.push(l.sw[v * 4 + c]); } k.m.push(110, 130, 0, 0); k.c.push(...SILVER); } k.i.push(map.get(v)); } }
}
/** His things twice: with the glasses at his eyes, and with them hanging on his chest. */
export function outfit(meta) {
  const both = [true, false].map((up) => {
    const k = new Piece(); cap(k); boards(k, meta);
    k.add(new THREE.BoxGeometry(4.2, 21, 17), HIPS, LEATHER, { at: [26.6, 86, 3], turn: [0, 0, 0.1], rough: 0.5 }); k.add(new THREE.BoxGeometry(4.8, 11, 17.6), HIPS, LEATHER.map((v) => v * 1.25), { at: [26.9, 91.6, 3], turn: [0, 0, 0.1], rough: 0.42 }); k.add(new THREE.BoxGeometry(0.6, 3.4, 2), HIPS, SILVER, { at: [29.6, 86.4, 3], turn: [0, 0, 0.1], rough: 0.4, metal: 0.6 }); for (const z of [-3, 9]) k.add(new THREE.BoxGeometry(0.8, 9, 1.8), HIPS, LEATHER, { at: [24.6, 101.5, z], turn: [0, 0, 0.3], rough: 0.5 });
    k.add(new THREE.BoxGeometry(5, 21, 10), HIPS, BLACK, { at: [-25.6, 93, 3], turn: [0.12, 0, -0.06], rough: 0.35 }); k.add(new THREE.CylinderGeometry(5.6, 5.6, 5.6, 12, 1, false, 0, Math.PI), HIPS, BLACK, { at: [-25.7, 101, 4], turn: [0, 0, Math.PI / 2], rough: 0.35 });
    if (up) { glasses(k, new M4().makeTranslation(EYE.x, EYE.y, EYE.z), HEAD); for (const s of [1, -1]) k.strap([V(s * 7.6, 171, 15), V(s * 9.4, 162, 14.6), V(s * 9.8, 155, 11), V(s * 8.6, 155.6, 3.6), V(s * 7.4, 159, -4)], 1.3, HEAD, LEATHER, (p) => V(s * 0.9, 0.2, 0.5)); }
    else { glasses(k, new M4().makeRotationX(1.42).setPosition(0, 134.5, 16.2), CHEST); for (const s of [1, -1]) k.strap([V(s * 7.4, 131, 16.6), V(s * 8.4, 137, 14.2), V(s * 9, 143, 12.6), V(s * 9.2, 150, 8.6), V(s * 8.6, 156, 3.4), V(s * 7.4, 159.4, -4)], 1.3, CHEST, LEATHER, () => V(0, 0.35, 1)); }
    return k.model('officer', meta);
  }); return { up: both[0], down: both[1] };
}
/** A fine weave, so that the cloth is not one flat colour. */
export function weave() { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = i % n, y = (i / n) | 0, v = 205 + ((x + y) % 4 < 2 ? 22 : 0) + ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 24; d.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

// --- the pose -------------------------------------------------------------------------------------------------------
/** The joints of the left arm as the model is bound, and those of the hand that say which way it points; the right arm is its mirror. Bones: collarbone, upper arm (two), forearm (two), hand, and fifteen of the fingers after it. */
const J = { up: [17.66, 149.6, -9.77], fore: [37.33, 126.47, -12.01], hand: [56.6, 111.68, -0.28], mid: [64.5, 103.4, 4.3], first: [63.1, 103.8, 6.7], last: [64, 103, -0.1] }, ARM = { 1: { up: [7, 8], fore: [9, 10], hand: 11 }, [-1]: { up: [28, 29], fore: [30, 31], hand: 32 } };
/** How a hand lies round a pole along z with a radius of 2.1 cm (tools/bake/grips.json): wrist, fingers, palm. */
const POLE = { 1: { p: [0.0296, 0.0974, -0.0111], f: [0.0906, -0.9729, 0.2128], n: [-0.988, -0.061, 0.1415] }, [-1]: { p: [-0.0408, 0.0896, -0.0129], f: [0.0378, -0.9586, 0.2822], n: [0.9803, 0.0904, 0.1759] } };
const basis = (d, h) => { const y = d.clone().normalize(), x = h.clone().addScaledVector(y, -h.dot(y)).normalize(); return new M4().makeBasis(x, y, V(0, 0, 0).crossVectors(x, y)); };
/** The turn that takes direction d0 and side h0 to d1 and h1, about a joint that lies at j0 in the bound model and at j1 now. */
const carry = (d0, h0, d1, h1, j0, j1) => { const m = basis(d1, h1).multiply(basis(d0, h0).transpose()); m.scale(V(S, S, S)); return m.setPosition(j1.clone().sub(j0.clone().applyMatrix4(m))); };
/** Adds four clips to the soldier. `glass`: he stands as in `stand`, both hands at the glasses before his eyes, the fingers those of a man who carries a stretcher.
 *  `signal`: his right arm goes up, comes down once and points ahead. `pwalk`: the legs of `stroll` under the arms of `paim`. `face`: as in `stand`, but he looks straight at whoever is before him. */
export function poses(meta) {
  if (meta.clips.glass) return; const W = meta.bones * 12, C = meta.clips.stand, n = C.frames, A = meta.anim, start = A.length / W, SN = 26, T = meta.clips.stroll, out = new Uint16Array(A.length + (n * 2 + SN + T.frames) * W), H = THREE.DataUtils; out.set(A);
  const read = (row, b) => { const o = row * W + b * 12, v = Array.from({ length: 12 }, (_, i) => H.fromHalfFloat(A[o + i])); return new M4().set(...v, 0, 0, 0, 1); }, write = (row, b, m) => { const e = m.elements, o = row * W + b * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[o + r * 4 + c] = H.toHalfFloat(e[c * 4 + r]); };
  /** Lays one arm so that its wrist is at a place, the fingers point along f and the palm faces pn. src: the row the shoulder is taken from, grip: the one the fingers are. */
  const lay = (row, src, s, wrist, f, pn, hang, grip) => {
    const B = ARM[s], j = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, V(v[0] * s, v[1], v[2])]));
    // shoulder, elbow, wrist: the elbow hangs down and a little out
    const a = j.up.clone().applyMatrix4(read(src, s > 0 ? 6 : 27)), l1 = j.up.distanceTo(j.fore) * S, l2 = j.fore.distanceTo(j.hand) * S, d = wrist.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * 0.995); d.normalize(); wrist = a.clone().addScaledVector(d, L); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), pole = hang.clone(); pole.addScaledVector(d, -pole.dot(d)).normalize(); const e = a.clone().addScaledVector(d, x).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
    const u0 = j.fore.clone().sub(j.up), v0 = j.hand.clone().sub(j.fore), h0 = V(0, 0, 0).crossVectors(u0, v0), u1 = e.clone().sub(a), v1 = wrist.clone().sub(e), h1 = V(0, 0, 0).crossVectors(u1, v1); for (const b of B.up) write(row, b, carry(u0, h0, u1, h1, j.up, a));
    const f0 = j.mid.clone().sub(j.hand), n0 = V(0, 0, 0).crossVectors(f0, j.first.clone().sub(j.last)).multiplyScalar(s), hand = carry(f0, n0, f, pn, j.hand, wrist), old = carry(v0, h0, v1, h1, j.fore, e);
    // the forearm turns along with half of what the hand turns
    const side = n0.clone().addScaledVector(v0, -n0.dot(v0) / v0.lengthSq()).normalize(), D = v1.clone().normalize(), flat = (m) => { const w = side.clone().transformDirection(m); return w.addScaledVector(D, -w.dot(D)).normalize(); }, p = flat(old), q = flat(hand), tw = Math.atan2(V(0, 0, 0).crossVectors(p, q).dot(D), p.dot(q)) * 0.6, spin = new M4().makeTranslation(e.x, e.y, e.z).multiply(new M4().makeRotationAxis(D, tw)).multiply(new M4().makeTranslation(-e.x, -e.y, -e.z)); for (const b of B.fore) write(row, b, spin.clone().multiply(old));
    write(row, B.hand, hand); const un = hand.clone().multiply(read(grip, B.hand).invert()); for (let b = B.hand + 1; b < B.hand + 16; b++) write(row, b, un.clone().multiply(read(grip, b)));
  }, copy = (row, from) => out.set(A.subarray(from * W, (from + 1) * W), row * W), at = (row, b) => { const o = row * W + b * 12; return new M4().set(...Array.from({ length: 12 }, (_, i) => H.fromHalfFloat(out[o + i])), 0, 0, 0, 1); };
  /** He stands with his head a little bowed and looks about him. With the glasses up he holds it so that they point straight ahead and level: where he looks is then only a matter of how he turns and bends. */
  const level = (row, src) => {
    const f = V(0, 0, 1).transformDirection(read(src, HEAD)), q = new THREE.Quaternion().setFromUnitVectors(f, V(f.x * 0.12, 0, 1).normalize()), half = new THREE.Quaternion().slerp(q, 0.5), about = (p) => new M4().makeTranslation(p.x, p.y, p.z).multiply(new M4().makeRotationFromQuaternion(half)).multiply(new M4().makeTranslation(-p.x, -p.y, -p.z));
    const low = about(V(...NECK[0]).applyMatrix4(read(src, CHEST))), up = about(V(...NECK[1]).applyMatrix4(read(src, HEAD - 1)).applyMatrix4(low)); write(row, HEAD - 1, low.clone().multiply(read(src, HEAD - 1))); write(row, HEAD, up.multiply(low).multiply(read(src, HEAD)));
  };
  for (let i = 0; i < n; i++) {
    const row = start + i, src = C.start + i; copy(row, src); level(row, src); const G = at(row, HEAD).multiply(new M4().makeTranslation(EYE.x, EYE.y, EYE.z)), R = new M4().extractRotation(G);
    for (const s of [1, -1]) { const P = POLE[s], roll = new M4().makeRotationZ(s * 0.35), flip = (v) => V(v[0], -v[1], -v[2]).applyMatrix4(roll); lay(row, src, s, flip(P.p).multiplyScalar(1 / S).add(V(s * HALF, 0, 8)).applyMatrix4(G), flip(P.f).applyMatrix4(R), flip(P.n).applyMatrix4(R), V(s * 0.62, -1, 0.05), meta.clips.bearwalk.start); }
  }
  // wrist, fingers, palm, elbow at moments of the signal, in metres; he raises a flat hand, brings it down once, and points ahead
  const rest = V(-J.hand[0], J.hand[1], J.hand[2]).applyMatrix4(read(C.start, 32)), KEY = [[0, rest, V(0, -1, 0.15), V(1, 0, 0), V(-0.5, 0, -1)], [0.24, V(-0.33, 1.98, 0.1), V(-0.05, 1, 0.05), V(0.1, 0, 1), V(-1, -0.2, 0.1)], [0.46, V(-0.36, 1.72, 0.16), V(-0.05, 1, 0.12), V(0.1, 0, 1), V(-1, -0.5, 0)], [0.62, V(-0.32, 1.99, 0.1), V(0, 1, 0.1), V(0.1, 0, 1), V(-1, -0.2, 0.1)], [0.82, V(-0.14, 1.52, 0.6), V(0.05, 0.06, 1), V(0.5, -1, 0), V(-0.6, -1, 0)], [1, V(-0.14, 1.5, 0.6), V(0.05, 0.02, 1), V(0.5, -1, 0), V(-0.6, -1, 0)]];
  for (let i = 0; i < SN; i++) { const row = start + n + i, src = C.start + (i % n), t = i / (SN - 1), k = Math.max(1, KEY.findIndex((q) => q[0] >= t)), a = KEY[k - 1], b = KEY[k], w = (t - a[0]) / (b[0] - a[0]), e = w * w * (3 - 2 * w), mix = (c) => a[c].clone().lerp(b[c], e); copy(row, src); lay(row, src, -1, mix(1), mix(2).normalize(), mix(3).normalize(), mix(4), C.start); }
  const P = meta.clips.paim.start, [wb, ...wp] = meta.bend.waist, belt = (row) => V(...wp).applyMatrix4(read(row, wb)), at0 = belt(P);
  for (let i = 0; i < T.frames; i++) { const row = start + n + SN + i, src = T.start + i, d = belt(src).sub(at0), go = new M4().makeTranslation(d.x, d.y, d.z); copy(row, src); for (let b = 0; b < meta.bones; b++) if (meta.bend.of[b] > 0) write(row, b, go.clone().multiply(read(P, b))); }
  const last = start + n + SN + T.frames; for (let i = 0; i < n; i++) { copy(last + i, C.start + i); level(last + i, C.start + i); }
  meta.anim = out; meta.clips.face = { ...C, start: last }; meta.clips.glass = { start, frames: n, fps: C.fps, loop: true, speed: 0 }; meta.clips.signal = { start: start + n, frames: SN, fps: SN / 1.3, loop: false, speed: 0 }; meta.clips.pwalk = { ...T, start: start + n + SN };
}
