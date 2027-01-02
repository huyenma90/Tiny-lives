// The Panzerschreck and the two men who serve it, worked out once when the soldier's model is loaded: the tube with its shield, the frame with spare rockets on the
// loader's back, and how a man holds a tube of a metre and a half on his shoulder. No clip of ours was made for that: it is laid over the ones we have (pose.js).
// Lengths of the tube are metres, in the space of what he holds: the grip for his right hand is the origin, +z the way it points, his left is +x.
import * as THREE from 'three';
import { V, M4, Figure, grasp } from './pose.js';
import { Piece } from './officer.js';

const PAINT = [0.27, 0.235, 0.14], DARK = [0.06, 0.062, 0.058], STEEL = [0.1, 0.105, 0.105], WOOD = [0.23, 0.15, 0.075], OLIVE = [0.15, 0.175, 0.09], GLASS = [0.12, 0.17, 0.18], BAND = [0.5, 0.47, 0.4], CANVAS = [0.13, 0.13, 0.085];
/** The tube: how high it lies above the grip, where it begins and ends, and its radius. */
export const TUBE = { up: 0.105, back: -0.86, front: 0.78, r: 0.052 };
/** One of its rockets, the middle at p, its nose along +z of frame F: a pointed head, a thin body, and a drum round the fins. */
function shot(k, bone, F, z0 = 0) { const o = { frame: F, rough: 0.6, metal: 0.1 }, r = (a, b, r1, r2, c, more = {}) => k.rod(V(0, 0, z0 + a), V(0, 0, z0 + b), r1, bone, c, { ...o, r2, seg: 12, ...more }); r(-0.32, -0.21, 0.043, 0.043, OLIVE); r(-0.21, 0.06, 0.022, 0.022, OLIVE); r(0.06, 0.11, 0.022, 0.043, OLIVE); r(0.11, 0.17, 0.043, 0.043, OLIVE); r(0.17, 0.3, 0.043, 0.014, OLIVE); r(0.3, 0.33, 0.014, 0.01, STEEL); r(0.12, 0.135, 0.0438, 0.0438, BAND); }
/** One rocket alone, for the one that flies. */
export function dart(k) { const c = [0.56, 0.6, 0.42], r = (a, b, r1, r2, col = c) => k.cyl(r1, r2, b - a, 'concrete', { at: [0, 0, (a + b) / 2], rot: [Math.PI / 2, 0, 0], col, seg: 10, flat: false }); r(-0.32, -0.21, 0.043, 0.043); r(-0.21, 0.06, 0.022, 0.022); r(0.06, 0.17, 0.03, 0.043); r(0.17, 0.33, 0.043, 0.01); }
/** What he holds. bone, frame: where it hangs when he has the pistol in his hand. */
export function launcher(bone = 0, frame = null) {
  const k = new Piece(); if (frame) { const add = k.add; k.add = function (g, b, c, o = {}) { return add.call(this, g, bone, c, { ...o, frame }); }; } const { up: Y, back: A, front: B, r } = TUBE, p = { rough: 0.62, metal: 0.25 }, rod = (a, b, w, c, o = {}) => k.rod(V(...a), V(...b), w, 0, c, { ...p, ...o }), box = (w, h, d, at, c, o = {}) => k.add(new THREE.BoxGeometry(w, h, d), 0, c, { ...p, at, ...o });
  rod([0, Y, A], [0, Y, B], r, PAINT, { seg: 18, open: true }); k.add((() => { const g = new THREE.CylinderGeometry(r * 0.9, r * 0.9, B - A, 18, 1, true); g.scale(-1, 1, 1); g.rotateX(Math.PI / 2); return g; })(), 0, DARK, { at: [0, Y, (A + B) / 2], rough: 0.95 }); for (const z of [A, B - 0.012]) rod([0, Y, z], [0, Y, z + 0.012], r * 1.1, PAINT, { seg: 18 }); for (const z of [A - 0.001, B + 0.001]) rod([0, Y, z - 0.0005], [0, Y, z + 0.0005], r * 0.88, [0.008, 0.008, 0.008], { seg: 18, rough: 1, metal: 0 });
  for (const z of [A + 0.16, -0.3, 0.1, B - 0.1]) rod([0, Y, z], [0, Y, z + 0.03], r * 1.07, PAINT, { seg: 18 }); // the bands that hold what hangs on it
  box(0.022, 0.1, 0.038, [0, 0.002, 0], DARK, { turn: [-0.2, 0, 0] }); rod([0, 0.05, 0.02], [0, 0.0, 0.085], 0.005, STEEL, { seg: 6 }); rod([0, 0.0, 0.085], [0, -0.045, 0.02], 0.005, STEEL, { seg: 6 }); box(0.008, 0.035, 0.012, [0, 0.028, 0.04], STEEL); rod([0, Y - r, 0.125], [0, -0.03, 0.14], 0.013, DARK, { seg: 9 }); // grip, trigger and its guard, and the grip for the other hand
  box(0.034, 0.03, 0.17, [0, Y - r - 0.006, -0.3], STEEL); box(0.03, 0.09, 0.014, [0, Y - r - 0.045, -0.37], STEEL, { turn: [0.2, 0, 0] }); // the rest for his shoulder
  const S = 0.2, w = 0.34, h = 0.42; for (const [x, y, a, b] of [[-0.1, 0, w - 0.17, h], [0.155, 0.125, 0.04, h - 0.25], [0.115, -0.1, 0.12, h - 0.2], [0.04, 0.17, 0.12, 0.08], [0.115, 0.17, 0.12, 0.08]]) box(a, b, 0.004, [x + 0.01, Y + 0.02 + y, S], PAINT); box(0.145, 0.1, 0.003, [0.072, Y + 0.085, S], GLASS, { rough: 0.05, metal: 0.6 }); for (const y of [-0.055, 0.055]) box(0.15, 0.012, 0.01, [0.072, Y + 0.085 + y, S - 0.004], STEEL); // the shield, with the pane he looks through left of the tube
  for (const s of [-1, 1]) rod([s * 0.05, Y - 0.03, 0.1], [s * 0.1, Y - 0.12, S], 0.005, STEEL, { seg: 6 }); box(0.008, 0.06, 0.012, [0.066, Y + 0.05, -0.05], STEEL); box(0.008, 0.05, 0.012, [0.066, Y + 0.05, B - 0.12], STEEL); rod([0.0, Y, A - 0.03], [0.0, Y + r * 1.5, A + 0.02], 0.004, STEEL, { seg: 5 }); rod([-0.02, Y + r, -0.26], [-0.02, Y + r, A + 0.05], 0.004, DARK, { seg: 5 });
  return frame ? k : { ...k.model('schreck', { bones: 1 }), kind: 'static' };
}
/** The same tube on his back, muzzle up, its shield behind his shoulders. */
export function slung(meta) { const d = V(-0.3, 1, 0).normalize(), y = V(0, 0, -1), f = new M4().makeBasis(y.clone().cross(d), y, d); f.setPosition(V(0, 1.12, -0.36).sub(V(0, TUBE.up, -0.04).transformDirection(f).multiplyScalar(Math.hypot(TUBE.up, 0.04)))); return launcher(meta.back, f).model('slung', meta); }
/** The loader's wooden frame, in metres on the bone of his back: four rockets, two and two, their noses down. */
export function rack(meta) {
  const k = new Piece(), b = meta.back, box = (w, h, d, at, c = WOOD) => k.add(new THREE.BoxGeometry(w, h, d), b, c, { at, rough: 0.9 }); for (const s of [-1, 1]) { box(0.03, 0.62, 0.03, [s * 0.15, 1.16, -0.17]); box(0.03, 0.62, 0.03, [s * 0.15, 1.16, -0.37]); } for (const y of [0.88, 1.16, 1.44]) { box(0.33, 0.03, 0.02, [0, y, -0.17]); box(0.33, 0.03, 0.02, [0, y, -0.37]); for (const s of [-1, 1]) box(0.02, 0.03, 0.2, [s * 0.155, y, -0.27]); } box(0.3, 0.02, 0.2, [0, 0.865, -0.27]);
  for (const x of [-0.072, 0.072]) for (const z of [-0.22, -0.315]) shot(k, b, new M4().makeRotationX(Math.PI / 2).setPosition(x, 1.2, z)); for (const s of [-1, 1]) k.strap([V(s * 0.1, 1.44, -0.16), V(s * 0.125, 1.5, -0.08), V(s * 0.13, 1.44, 0.06), V(s * 0.14, 1.28, 0.115), V(s * 0.17, 1.12, 0.03), V(s * 0.15, 1.02, -0.15)], 0.035, b, CANVAS, (q) => V(q.x * 0.4, q.y > 1.42 ? 1 : 0.1, q.z + 0.06)); return k.model('rockets', meta);
}

// --- how he holds it ---------------------------------------------------------------------------------------------------------------
/** Poses that are laid over ours: the tube on his right shoulder, his right hand at the trigger, the left one at the grip before the shield. `of`: the clips they are made from. */
const AIMS = { aim: 'aim', fire: 'fire', kneel: 'kneel', kfire: 'kfire', awalk: 'awalk' };
/** Everything else he does with it as a man does with a machine gun. While it is loaded from behind he keeps it where it is. */
const LIKE = { idle: 'mg42', walk: 'mg42', run: 'mg42', duck: 'mg42', melee: 'mg42', throw: 'mg42', bench: 'mg42', beside: 'mg42' };
/** Where the tube lies: right of his head, on the shoulder; metres from where a rifle would be. */
const SHIFT = V(-0.045, 0.01, 0.06), LEFT = V(0, 0.0, 0.133);
/** Where the loader holds the next rocket: how high when the gunner stands and when he kneels, and how far before him. */
export const FEED = { y: [1.4, 1.06], on: 0.42 };
export function stance(meta) {
  if (meta.clips['aim.schreck']) return; const W = meta.bones * 12, from = meta.anim.length / W, L = Object.entries(AIMS).filter(([, c]) => meta.clips[c]), ST = meta.clips.stand, n = L.reduce((s, [, c]) => s + meta.clips[c].frames, ST.frames * 2), out = new Uint16Array(meta.anim.length + n * W); out.set(meta.anim); meta.anim = out; const F = new Figure(meta); let at = from;
  for (const [name, c] of L) {
    const C = meta.clips[c]; for (let i = 0; i < C.frames; i++) {
      F.load(C.start + i); const w = F.M[meta.weapon], d = V(0, 0, 1).transformDirection(w); w.premultiply(new M4().makeTranslation(SHIFT.x, SHIFT.y, SHIFT.z)); const p = (q) => q.clone().applyMatrix4(w), up = V(0, 1, 0).transformDirection(w);
      F.arm(1, grasp(1, 'staff', p(LEFT), up, d)); F.arm(-1, grasp(-1, 'staff', p(V(0, 0, 0)), up, d)); F.save(at + i);
    }
    meta.clips[`${name}.schreck`] = { ...C, start: at }; at += C.frames;
  }
  for (const [name, y, low] of [['feed', FEED.y[0], 0.06], ['kfeed', FEED.y[1], 0.5]]) { // the loader at the back end of the tube, a rocket across both hands
    for (let i = 0; i < ST.frames; i++) { F.load(ST.start + i).bend(low).look(V(0, y, 0.8), 0.7); const g = [1, -1].map((s) => [s, grasp(s, 'round', V(s * 0.14, y, FEED.on), V(s, 0, 0), V(0, 0.35, 1), 0.03)]); F.reach(g.map(([s, h]) => [s, h.w])); for (const [s, h] of g) F.arm(s, h); F.save(at + i); } meta.clips[name] = { ...ST, start: at }; at += ST.frames;
  }
  for (const [name, o] of Object.entries(LIKE)) { const C = meta.clips[`${name}.${o}`] || meta.clips[name]; if (C) meta.clips[`${name}.schreck`] = { ...C }; } for (const [name, c] of Object.entries({ aim: 'paim', fire: 'pfire', kneel: 'paim', kfire: 'pfire', awalk: 'pwalk' })) if (meta.clips[c]) meta.clips[`${name}.m712`] ||= meta.clips[c]; /* with the pistol he stands */ meta.clips['reload.schreck'] = { ...meta.clips['aim.schreck'] }; meta.clips['kreload.schreck'] = { ...meta.clips['kneel.schreck'] };
}
