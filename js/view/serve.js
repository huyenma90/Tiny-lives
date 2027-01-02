// The men who serve a gun: two who sit at its handwheels and turn them, one who loads. They belong to the gun as it is drawn: they ride with it, their hands
// are where its wheels, shells and magazines are, and every picture finds their pose anew (pose.js). The rules know nothing of it: for them a man of the
// crew stands at his post (data.js) and the gun turns and fires. So from his post each goes to his place at the gun, and back when he takes up his rifle.
// Spaces: that of the gun (x to its left, z the way it shoots), its turret, which turns in it, its barrel, which goes up and down in the turret, and that of a man.
import * as THREE from 'three';
import { ARM, Figure, J, V, grasp, mixed, spare } from './pose.js';
import { rowsAt } from './crowd.js';
import { DT, place } from '../sim/sim.js';
import { rise, layAt } from '../sim/lay.js';
import { clamp, lerp, angDiff, TAU } from '../sim/util.js';

const PI = Math.PI, UP = V(0, 1, 0), LIVE = 56, SEAT = 0.3; // how many can be at work at once; how high the seat of his trousers is in the clip of a man who drives
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (t, a, b) => ease((t - a) / (b - a)), wrap = (w) => w - TAU * Math.round(w / TAU), v3 = (p) => V(p[0], p[1], p[2]);
/** Where a gun stands in its works, which model it is, and the place of each man of its crew, in the order in which the posts are taken (data.js).
 *  seat: the middle of what he sits on, in the turret; kneel, stand: where, on the ground. face: which way he looks there. swing: how far it turns upon its carriage, before the carriage is pulled round. */
export const CREWS = {
  flak88: { prop: 'flak88', at: [0, 0, 0], clear: 1.5, men: [{ do: 'wheel', seat: [-1, 0.82, -1.17], face: PI / 2, wheel: 0 }, { do: 'load', stand: [0.66, -2.42], face: -PI / 2 }, { do: 'wheel', seat: [-1, 0.82, -0.17], face: PI / 2, wheel: 1 }], load: { shell: '@shell88', box: '@shellbox', len: 0.9, r: 0.05, y: 1.865, z: -1.87, hold: 1.02, tilt: [0.03, 0.45] }, legs: (x, z) => ((Math.abs(x) < 0.25 && Math.abs(z) < 3.8) || (Math.abs(z + 0.66) < 0.25 && Math.abs(x) < 2.7) ? 0.33 : 0) },
  pak40: { prop: 'pak40', at: [0, 0, 0.3], clear: 0, swing: 0.3, men: [{ do: 'lay', kneel: [-0.58, -0.84], face: 0, share: 0.7 }, { do: 'load', kneel: [0.66, -1.58], face: -PI / 2, share: 0.7 }], load: { shell: '@shell75', box: '@shellrow', len: 0.9, r: 0.045, y: 1.15, z: -1.08, hold: 0.62, tilt: [-0.06, 0.16] } },
  flaktower: { prop: 'flak38', at: [0, 3.76, 0.14], clear: 1.75, men: [{ do: 'crank', seat: [0, 0.87, -1.4], face: 0 }, { do: 'feed', seat: [-1.02, 0.77, -0.6], face: 0, side: -1 }, { do: 'feed', seat: [1.02, 0.77, -0.6], face: 0, side: 1 }] },
};
/** Where the belt drum hangs on an MG 42, in the space of the gun. */
const DRUM = [0.108, 0.03, 0.205];
/** Where the joint of his right shoulder is when the butt lies against it, in the same space. */
const BUTT = [-0.1, 0.16, -0.43];
/** What a man of the crew can be doing while he is at the gun; with anything else he is a rifleman at his post. */
const LAYS = new Set(['crew', 'aim', 'kneel', 'fire', 'kfire', 'reload', 'kreload', 'idle']);
/** From one shot to the next, in seconds: he ducks, lifts the shell to the breech, rams it home, takes the next one and holds it ready. */
const CYCLE = { lift: [0.3, 0.95], lay: [0.95, 1.2], ram: [1.3, 1.75], down: [1.75, 2.3], up: [2.45, 3.1], all: 3.1 };

/** How the gunner of a half-track stands on the floor behind the front seats: for every direction of his gun, left of straight ahead, where his hips are and which way they look, how far his back turns upon them,
 *  and how far he stoops. Far to the right the butt leaves his right shoulder, and he holds the gun across his chest. All of it is in the car's space; the hull is 1.2 m wide at its rim, and its roof begins above the front seats. */
const STANCE = [[-1.7, 0.26, -0.27, -0.36, -0.14, -0.05], [-1.25, 0.28, -0.34, -0.3, -0.05, -0.04], [-0.8, 0.3, -0.42, -0.12, 0, 0], [-0.4, 0.2, -0.53, 0.05, 0.05, 0.02], [0, 0.06, -0.59, 0.12, 0.13, 0.01], [0.4, -0.13, -0.58, 0.35, 0.4, -0.02], [0.8, -0.25, -0.49, 0.5, 0.6, -0.03], [1.2, -0.3, -0.35, 0.6, 0.65, -0.05], [1.7, -0.3, -0.19, 0.85, 0.6, -0.06]];
/** His left foot and his right one: where they are and which way they point. They stay there. */
const STAND = [[0.12, -0.53, 0.3], [-0.12, -0.6, -0.3]];
/** The same between those directions. When the gun looks up its butt goes down, and he with it. */
export function behindShield(w, pitch = 0) { let i = 1; while (i < STANCE.length - 1 && STANCE[i][0] < w) i++; const a = STANCE[i - 1], b = STANCE[i], k = clamp((w - a[0]) / (b[0] - a[0])), [x, z, yaw, twist, low] = [1, 2, 3, 4, 5].map((n) => lerp(a[n], b[n], k)); return { x, z, yaw, twist, low: low + 0.3 * Math.sin(pitch), elbows: part(Math.abs(w), 0.5, 1.2) }; }

/** A shell while he works at it: where the middle of its base is and which way it points, in his own space, and how he bends for it. `to`: turns what belongs to the barrel into his space. */
function keys(C, to, stand) {
  const L = C.load, D = to.dir(0, 0, 1), tray = (x, z) => to.at(x, L.y, z), H = L.hold, back = L.z - L.len + 0.04;
  return {
    hold: { b: V(-0.36, H, 0.3), d: V(0.985, 0.17, 0.05).normalize(), reach: V(0, 0, 1), bend: [0.02, 0.05, 0], hips: [0, 0, 0] }, rest: { b: V(0.05, 0.0, 0.4), d: V(-0.03, 1, -0.06).normalize(), reach: V(0, 0, 1), bend: [stand ? 0.5 : 0.12, 0, 0], hips: [0, stand ? -0.06 : 0, 0], at: stand ? [0.93, 0.8] : [0.9, 0.72] },
    lift: { b: tray(0.24, back), d: D, reach: V(0, -0.5, 0.86), bend: [0.16, 0.1, 0], hips: [0.02, stand ? 0.02 : 0.05, 0.06] }, tray: { b: tray(0, back), d: D, reach: V(0, -0.8, 0.6), bend: [0.3, 0.12, 0], hips: [0.02, stand ? 0.02 : 0.06, 0.12] }, home: { b: tray(0, L.z + 0.02), d: D, reach: V(0, -0.8, 0.6), bend: [0.34, 0.75, 0], hips: [0.3, stand ? 0 : 0.05, 0.12] },
    box: stand ? { b: V(-0.55, 0.22, 0.24), d: UP.clone(), reach: V(-0.5, -0.1, 0.8), bend: [0.85, -0.8, 0], hips: [-0.08, -0.26, 0], at: [0.74, 0.42] } : { b: V(-0.45, 0.14, 0.6), d: V(1, 0, 0), reach: V(0, -0.5, 0.86), bend: [1.12, 0, 0], hips: [0, -0.02, 0.06] },
  };
}
/** Where on a shell his hands are, as a share of its length: the left one, the right one. */
const HANDS = [0.64, 0.13];
const between = (a, b, k) => ({ at: [0, 1].map((i) => lerp((a.at || HANDS)[i], (b.at || HANDS)[i], k)), b: a.b.clone().lerp(b.b, k), d: a.d.clone().lerp(b.d, k).normalize(), reach: a.reach.clone().lerp(b.reach, k).normalize(), bend: a.bend.map((x, i) => lerp(x, b.bend[i], k)), hips: a.hips.map((x, i) => lerp(x, b.hips[i], k)) });

/** A gun as it is drawn, and where anything on it is in the world. */
class Gun {
  constructor(C, s, meta) { Object.assign(this, { C, s, meta, T: s.turret || 0, P: s.pitch || 0, base: 0, a: [0, 0], w: [0, 0], mag: 0, tu: 0, pi: 0, crew: [], shot: -99, gap: 4, calm: 99, q: new THREE.Quaternion(), tilt: new THREE.Quaternion(), o: V(), A: v3(meta.pivots[0]), B: v3(meta.pivots[1]) }); }
  step(sim, dt, now) {
    const s = this.s, C = this.C, f = 1 - Math.exp(-dt * 20), dT = angDiff(this.T, s.turret || 0) * f, fit = this.fit, u = (now - this.shot) / fit, low = C.load && this.crew[1] ? part(u, 0.3, 0.9) * (1 - part(u, 1.7, 2.6)) : 0, want = s.pitch || 0, dP = (lerp(want, clamp(want, ...(low ? C.load.tilt : [want, want])), low) - this.P) * f; this.T = wrap(this.T + dT); this.P += dP; // a barrel that looks far up or down is brought level to be loaded
    if (C.swing) { const d = angDiff(this.base, this.T); if (Math.abs(d) > C.swing) this.haul = true; if (this.haul) { const g = clamp(d, -0.9 * dt, 0.9 * dt) + (Math.abs(d) > C.swing ? Math.sign(d) * (Math.abs(d) - C.swing) : 0); this.base = wrap(this.base + g); if (Math.abs(d) < 0.04) this.haul = false; } }
    const w = s.yaw + this.base, [x, z] = place(s, C.at[0], C.at[2]), lay = s.lay ? layAt(s, C.at[0], C.at[2]) : null; this.o.set(x, s.y + rise(s, C.at[0], C.at[2]) + C.at[1], z); this.q.setFromAxisAngle(UP, w); this.tu = this.T - this.base; this.pi = this.P; this.tilt.identity();
    if (lay) { const up = V(-lay[0], 1, -lay[1]).normalize().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(UP, s.yaw)), t = s.yaw + this.T, c = Math.cos(this.P); this.tilt.setFromUnitVectors(UP, up); this.q.premultiply(this.tilt); const v = V(Math.sin(t) * c, Math.sin(this.P), Math.cos(t) * c).applyQuaternion(this.q.clone().invert()); this.tu = Math.atan2(v.x, v.z); this.pi = Math.asin(clamp(v.y, -1, 1)); }
    const g = this.crew[0], on = g?.target && !g.target.dead; this.calm = on ? 0 : this.calm + dt; if (g?.shotT && g.shotT !== this.shot) { this.shot = g.shotT; this.gap = g.fireT > 0.5 ? g.fireT : 4; } const it = on ? 0.5 : 0.16; // while he has a target he keeps correcting
    [dT / dt || 0, dP / dt || 0].forEach((v, i) => { const want = this.crew.length ? clamp(v * (i ? 26 : 15), -4.6, 4.6) + Math.sin(now * (1.9 + i * 0.6) + s.id) * Math.sin(now * 0.7 + i * 2 + s.id) * it : 0; this.w[i] += (want - this.w[i]) * (1 - Math.exp(-dt * 12)); this.a[i] = (((this.a[i] + this.w[i] * dt) % TAU) + TAU) % TAU; });
  }
  /** When the next shot comes soon, all goes faster. */
  get fit() { return Math.min(1, this.gap / (CYCLE.all + 0.15)); }
  get yaw() { return this.s.yaw + this.base + this.tu; }
  /** From the turret or the barrel into the world. */
  at(x, y, z, barrel = false) { const p = V(x, y, z); if (barrel) { const c = Math.cos(-this.pi), s = Math.sin(-this.pi); p.sub(this.B); p.set(p.x, p.y * c - p.z * s, p.y * s + p.z * c).add(this.B); } p.sub(this.A).applyAxisAngle(UP, this.tu).add(this.A); return p.applyQuaternion(this.q).add(this.o); }
  dir(x, y, z, barrel = false) { const p = V(x, y, z); if (barrel) { const c = Math.cos(-this.pi), s = Math.sin(-this.pi); p.set(p.x, p.y * c - p.z * s, p.y * s + p.z * c); } return p.applyAxisAngle(UP, this.tu).applyQuaternion(this.q); }
  /** The numbers its picture needs: the turn of the turret, that of the barrel, how far it is built with what its handwheels and magazines do, and the first handwheel. */
  get more() { return 1 + this.a[1] + 8 * Math.round(this.mag * 31); }
}

export class Serve {
  constructor(battle) { this.b = battle; this.guns = new Map(); this.free = Array.from({ length: LIVE }, (_, i) => LIVE - 1 - i); this.miss = {}; }
  /** Called once with the soldier's model, before his bones go to the graphics card. */
  static room(meta) { spare(meta, LIVE); }
  reset() { this.guns.clear(); }
  /** `k`: how far the picture is between two steps of the rules. */
  begin(sim, dt, k = 0) {
    const b = this.b; this.sim = sim; this.k = k; this.now = sim.t + k * DT; if (!b.men) return; if (!this.F) { this.F = new Figure(b.men.meta); this.bones = b.men.bones; this.bones.onUpdate = () => { this.sent = true; }; } const old = this.guns; this.guns = new Map();
    for (const s of sim.structs) { const C = CREWS[s.k], p = C && b.props[C.prop]; if (!p || s.dead) continue; const g = old.get(s) || new Gun(C, s, p.meta); g.crew = []; this.guns.set(s, g); } if (!this.guns.size) return;
    for (const m of sim.soldiers) { const g = m.at && m.post?.crew >= 0 && this.guns.get(m.post.s); if (g) g.crew[m.post.crew] = m; } for (const g of this.guns.values()) g.step(sim, dt, this.now);
  }
  of(s) { return this.guns.get(s); }
  /** Is he at the gun just now, or has he taken up his rifle? */
  _busy(m, dt) { const g = m.at && !m.hero && !m.inside && m.post?.crew >= 0 ? this.guns.get(m.post.s) : null, on = !!g && g.s.built >= 1 && g.crew[m.post.crew] === m && (m.post.crew ? m.anim === 'crew' : LAYS.has(m.anim) && !(m.meleeT > 0) && !(m.throwT > 0)); if (!g) return null; const v = m._serve; if (!on && v && (v.off = (v.off || 0) + dt) < 0.35) return g; if (on && v) v.off = 0; return on ? g : null; }
  /** Draws a man at his place at the gun, and returns true; or says where he is on his way there or back, and how he goes. */
  man(m, x, y, z, yaw, dt, cp) {
    const g = this._busy(m, dt); let v = m._serve; if (!g && !v) return null; if (!v) v = m._serve = { x, y, z, yaw, u: 0, n: 0 };
    if (!g) { this._release(v); v.u = 0; v.rim = v.feet = null; const dx = x - v.x, dy = y - v.y, dz = z - v.z, d = Math.hypot(dx, dz), k = Math.min(1, (dt * (m.at ? 2.6 : 5)) / Math.max(d, 1e-4)); if (d < 0.06 && Math.abs(dy) < 0.05) { m._serve = null; return null; } v.x += dx * k; v.z += dz * k; v.y += dy * (1 - Math.exp(-dt * 9)); v.n += dt; return { x: v.x, y: v.y, z: v.z, yaw: d > 0.25 && m.at ? (v.yaw += angDiff(v.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 10))) : (v.yaw = yaw), walk: d > 0.25 && m.at, t: v.n }; }
    const st = g.C.men[m.post.crew]; if (!st) return null; const P = this._place(g, st); if (v.u <= 0) { // on his way: round the gun, never through it
      const ax = g.at(g.A.x, 0, g.A.z), dx = P.o.x - v.x, dz = P.o.z - v.z, d = Math.hypot(dx, dz); let tx = P.o.x, tz = P.o.z; if (g.C.clear && d > 0.5) { const r0 = Math.hypot(v.x - ax.x, v.z - ax.z), a0 = Math.atan2(v.x - ax.x, v.z - ax.z), a1 = Math.atan2(P.o.x - ax.x, P.o.z - ax.z), da = angDiff(a0, a1); if (Math.abs(da) > 0.35) { const r = Math.max(g.C.clear, Math.min(r0, g.C.clear + 0.4)), a = a0 + clamp(da, -0.3, 0.3); tx = ax.x + Math.sin(a) * r; tz = ax.z + Math.cos(a) * r; } }
      const ex = tx - v.x, ez = tz - v.z, l = Math.hypot(ex, ez), go = Math.min(l, dt * 2.8); if (l > 1e-4) { v.x += (ex / l) * go; v.z += (ez / l) * go; } v.y += (y - v.y) * (1 - Math.exp(-dt * 9)); v.n += dt; if (d < 0.42) { v.u = 1e-3; v.from = [v.x, v.y, v.z]; } else { v.yaw += angDiff(v.yaw, Math.atan2(ex, ez)) * (1 - Math.exp(-dt * 12)); return { x: v.x, y: v.y, z: v.z, yaw: v.yaw, walk: true, t: v.n }; }
    }
    v.slot ??= this.free.pop(); if (v.slot == null) return null; v.u = Math.min(1, v.u + dt / 0.45); const k = ease(v.u), o = P.o; if (k < 1) o.set(lerp(v.from[0], o.x, k), lerp(v.from[1], o.y, k), lerp(v.from[2], o.z, k)); v.x = o.x; v.y = o.y; v.z = o.z; v.yaw = P.yaw; const d = Math.hypot(o.x - cp.x, o.y - cp.y, o.z - cp.z), every = d < 55 ? 1 : d < 110 ? 3 : 8; v.age = (v.age ?? 99) + dt; v.skip = (v.skip || 0) + 1;
    if (!v.posed || v.skip >= every) { this._pose(g, st, m, v, P, Math.min(0.2, v.age)); v.skip = v.age = 0; v.posed = true; } else if (st.do === 'load' && v.item) this._carry(g, v, P);
    const b = this.b; if (!st.seat && d < 110) { const M = this.sim.map, e = 0.5; b.contacts.add(o.x, M.height(o.x, o.z), o.z, P.yaw, 0.5, 0.58, 0.6, clamp(M.height(o.x + e, o.z) - M.height(o.x - e, o.z), -0.8, 0.8), clamp(M.height(o.x, o.z + e) - M.height(o.x, o.z - e), -0.8, 0.8)); }
    b._man(m, o.x, o.y, o.z, P.yaw, `live${v.slot}`, 0, dt, cp, { arm: m.arm.d.model || null, lean: P.lean }); return true;
  }
  _release(v) { if (v.slot != null) { this.free.push(v.slot); v.slot = null; v.posed = false; v.item = null; } }
  /** Of men who have fallen or are gone. */
  end(sim) { if ((this.n = (this.n || 0) + 1) % 30) return; const held = new Set(); for (const m of sim.soldiers) { if (m._gun && m._gun.seen < this.n - 3) { this._release(m._gun); m._gun = null; } for (const v of [m._serve, m._gun]) if (v?.slot != null) held.add(v.slot); } const idle = new Set(this.free); for (let i = 0; i < LIVE; i++) if (!held.has(i) && !idle.has(i)) this.free.push(i); }
  /** Where his feet, or the clip's, stand in the world, and how he leans with the gun. */
  _place(g, st) {
    const M = this.sim.map, yaw = g.s.yaw + g.base + g.tu * (st.share ?? 1) + st.face; if (st.seat) { const o = g.at(...st.seat), up = UP.clone().applyQuaternion(g.tilt); o.addScaledVector(up, -SEAT); return { o, yaw, q: g.tilt.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)), lean: [-up.x / up.y, -up.z / up.y] }; }
    const [x, z] = st.kneel || st.stand, t = g.tu; g.tu *= st.share ?? 1; const o = g.at(x, 0, z); g.tu = t; o.y = Math.max(0, M.height(o.x, o.z)); return { o, yaw, q: new THREE.Quaternion().setFromAxisAngle(UP, yaw), lean: [0, 0] };
  }
  _pose(g, st, m, v, P, dt) {
    v.P = P; this.still = v.u >= 1; const F = this.F, M = this.b.men.meta, t = this.now + m.shade * 9, un = P.q.clone().invert(), o = P.o, man = { at: (x, y, z, barrel) => g.at(x, y, z, barrel).sub(o).applyQuaternion(un), dir: (x, y, z, barrel) => g.dir(x, y, z, barrel).applyQuaternion(un), world: (p) => p.clone().sub(o).applyQuaternion(un) };
    const clip = M.clips[st.seat ? 'drive' : st.stand ? 'stand' : 'squat']; rowsAt(clip, st.seat ? t * 0.5 : t * 0.8, R); F.load(R[0], R[1], R[2]); this[`_${st.do}`](F, g, st, m, v, man, dt, t); this._sling(F); const row = M.clips[`live${v.slot}`].start; F.save(row); if (this.sent) this.bones.addUpdateRange(row * F.W, F.W); this.bones.needsUpdate = true;
  }
  /** His rifle hangs on his back. */
  _sling(F) { if (!this.slung) { const T = new Figure(F.meta).load(F.meta.clips.crew.start), un = T.M[3].clone().invert(); this.slung = [60, 61].map((n) => [n, un.clone().multiply(T.M[n])]); } for (const [n, r] of this.slung) F.M[n].multiplyMatrices(F.M[3], r); }
  /** Both hands at once: what they hold and where their elbows hang. */
  _both(F, what, l, r, out = 0.75, back = -0.1) { F.reach([[1, l.w], [-1, r.w]]); this._hold(F, 1, l, what, V(out, -1, back)); this._hold(F, -1, r, what, V(-out, -1, back)); }
  _hold(F, s, h, what, hang) { const d = F.arm(s, h, hang); if (this.still && d > (this.miss[what] || 0)) this.miss[what] = d; }

  /** He sits before a handwheel and turns it with both hands. They go with the rim; the one that has come too far lets go and takes hold again further back. */
  _wheel(F, g, st, m, v, man, dt, t) {
    const K = g.meta.crank[st.wheel], a = g.a[K.by], H = (v.rim ||= { 1: { g: 0.55 - a, u: 1 }, [-1]: { g: PI - 0.1 - a, u: 1 } }), glance = clamp(Math.sin(t * 0.43) * 6 - 4.2), busy = g.w[K.by], G = {}; F.bend(0.36 + Math.sin(t * 1.3) * 0.01, clamp(busy, -3, 3) * 0.012, 0);
    F.look(man.at(-0.46, 1.25, st.seat[2] * 0.7 - 0.2).lerp(man.at(0, 1.9, 14, true), 0), 1).look(man.at(1, 2.2, 9), glance * 1.1);
    for (const s of [1, -1]) { const h = H[s], mid = s > 0 ? 0.3 : PI - 0.3; let w = wrap(h.g + a - mid), off = 0; if (h.u >= 1 && Math.abs(w) > 0.72 && H[-s].u >= 1) { h.u = 0; h.from = w; h.to = -Math.sign(w) * 0.55; } if (h.u < 1) { h.u = Math.min(1, h.u + dt / 0.2); w = lerp(h.from, h.to, ease(h.u)); off = Math.sin(h.u * PI) * 0.055; if (h.u >= 1) h.g = h.to + mid - a; }
      const p = w + mid, sn = Math.sin(p), cs = Math.cos(p), [x, y, z] = K.at, at = man.at(x - off, y + sn * (K.r + off * 0.3), z - cs * (K.r + off * 0.3)), along = man.dir(0, cs * s, sn * s), sh = F.at(s > 0 ? 6 : 27, [17.66 * s, 149.6, -9.77]), reach = at.clone().sub(sh).normalize().lerp(V(0, 0, 1), 0.5); G[s] = grasp(s, 'staff', at, along, reach, 0.013); } this._both(F, 'wheel', G[1], G[-1]);
    for (const s of [1, -1]) F.leg(s, man.at(-0.79, 0.475, st.seat[2] - s * 0.2), man.dir(0.97, 0.18, -s * 0.16), V(s * 0.42, 0.7, 0.6));
  }
  /** He sits between two handwheels, turns each of them by its knob and looks over the barrels. */
  _crank(F, g, st, m, v, man, dt, t) {
    F.bend(0.1 + Math.sin(t * 1.3) * 0.01, 0, 0).look(man.at(0, 2.2, 20, true), 0.9); const G = {}, shake = this.now - g.shot < 0.12 ? Math.sin(t * 90) * 0.004 : 0; for (const s of [1, -1]) { const K = g.meta.crank[s > 0 ? 1 : 0], w = K.knob + g.a[K.by], [x, y, z] = K.at, at = man.at(x + s * 0.035, y + Math.sin(w) * K.r * 0.93 + shake, z - Math.cos(w) * K.r * 0.93), sh = F.at(s > 0 ? 6 : 27, [17.66 * s, 149.6, -9.77]); G[s] = grasp(s, 'staff', at, man.dir(-s, 0, 0), at.clone().sub(sh).normalize().lerp(V(0, -0.3, 1), 0.4), 0.012); F.leg(s, man.at(s * 0.33, 0.44, -0.86), V(s * 0.18, 0, 1), V(s * 0.3, 0.7, 0.7)); } this._both(F, 'crank', G[1], G[-1], 0.8);
  }
  /** He kneels beside the breech with an eye at the sight, a hand on either handwheel. */
  _lay(F, g, st, m, v, man, dt, t) {
    F.bend(0.34 + Math.sin(t * 1.3) * 0.008, 0.1, -0.1); F.look(man.at(-0.39, 1.15, 6), 0.9); const [A, B] = g.meta.crank, wa = A.knob + g.a[0], wb = B.knob + g.a[1], pa = man.at(A.at[0] - 0.02, A.at[1] + Math.sin(wa) * 0.112, A.at[2] - Math.cos(wa) * 0.112), pb = man.at(B.at[0] - Math.cos(wb) * 0.112, B.at[1] + Math.sin(wb) * 0.112, B.at[2] - 0.02);
    this._both(F, 'lay', grasp(1, 'pole', pb, man.dir(0, 0, -1), man.dir(0.9, 0.3, -0.2), 0.012), grasp(-1, 'staff', pa, man.dir(1, 0, 0), V(0, -0.15, 1), 0.012));
  }
  /** Two magazines lie before him, one above the other. While the guns fire he keeps a hand on each; then he draws them out, puts them down, and pushes two full ones in. */
  _feed(F, g, st, m, v, man, dt, t) {
    const gun = g.crew[0], all = g.s.arm?.d.reload || 3.6, u = gun?.reloadT > 0 ? clamp(1 - (gun.reloadT - this.k * DT) / all) : 1, s = st.side, out = u < 1 ? part(u, 0.08, 0.26) * (1 - part(u, 0.74, 0.9)) : 0, low = part(u, 0.28, 0.44) * (1 - part(u, 0.54, 0.72)), gone = out > 0.96; g.mag = gone ? 1 : out * 0.96; const jolt = this.now - g.shot < 0.12 ? Math.sin(t * 80 + s) * 0.004 : 0;
    F.bend(0.16 + low * 0.35 + Math.sin(t * 1.2) * 0.01, -s * 0.12 * low, 0).look(low > 0.3 ? man.at(s * 0.9, 0.7, 0) : u < 1 ? man.at(s * 0.9, 1.3, 0) : man.at(0, 2.2, 20, true), 0.95); v.item = null; const G = {}, hands = s > 0 ? [[-1, 1.49, 0.98], [1, 1.1, 1.06]] : [[1, 1.49, 0.98], [-1, 1.1, 1.06]];
    for (const [h, y, x] of hands) { const up = y > 1.3, d = [out * 0.288 * s, -low * (up ? 0.42 : 0.3), -low * (up ? 0.16 : 0.1)], at = man.at(s * x + d[0], y + d[1] + jolt, (up ? -0.2 : -0.21) + d[2], true), sh = F.at(h > 0 ? 6 : 27, [17.66 * h, 149.6, -9.77]); G[h] = grasp(h, 'round', at, man.dir(-h, 0, 0, true), at.clone().sub(sh).normalize().lerp(V(0, -0.35, 1), 0.5), 0.03); if (gone && !(u > 0.44 && u < 0.54)) { const p = g.at(s * 0.88 + d[0], y - 0.005 + d[1], -0.035 + d[2], true), q = g.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, g.tu)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -g.pi)); this.b.props['@mag20']?.push(0, p.x, p.y, p.z, 1, q.x, q.y, q.z, q.w); } }
    this._both(F, 'feed', G[1], G[-1], 0.8); for (const h of [1, -1]) F.leg(h, man.at(s * 1.02 + h * 0.13, 0.44, -0.12), V(h * 0.12, 0, 1), V(h * 0.25, 0.7, 0.7));
  }
  /** From shot to shot: see CYCLE. When there is nothing to shoot at, the shell stands before him and he leans on it. */
  _load(F, g, st, m, v, man, dt, t) {
    const C = g.C, L = C.load, stand = !!st.stand, K = keys(C, { at: (x, y, z) => man.at(x, y, z, true), dir: (x, y, z) => man.dir(x, y, z, true) }, stand), u = (this.now - g.shot) / g.fit, at = (k) => part(u, ...CYCLE[k]); v.rest = clamp((v.rest ?? 1) + (g.calm > 5 && u > CYCLE.all ? dt : -dt) / 0.8); let k = between(K.hold, K.rest, ease(v.rest)), ram = 0, free = 0, shown = true;
    if (u < CYCLE.all) { const duck = part(u, 0, 0.08) * (1 - part(u, 0.3, 0.7)); if (u < CYCLE.ram[0]) { k = u < CYCLE.lay[0] ? between(K.hold, K.lift, at('lift')) : between(K.lift, K.tray, at('lay')); ram = part(u, CYCLE.lay[1] - 0.05, CYCLE.ram[0]); } else if (u < CYCLE.ram[1]) { k = between(K.tray, K.home, at('ram')); ram = 1; } else if (u < CYCLE.up[0]) { k = between(K.home, K.box, at('down')); ram = 1 - part(u, CYCLE.down[0], 2); shown = false; } else { k = between(K.box, K.hold, at('up')); k.b.y += Math.sin(at('up') * PI) * (stand ? 0.3 : 0.05); } k.bend = [k.bend[0] + duck * 0.3, k.bend[1] - duck * 0.45, k.bend[2]]; free = part(u, 1.2, 1.5) * (1 - part(u, 1.9, 2.4)); }
    const heel = F.at(52, [-17.99, 13.51, -8.11]), sole = V(0, 0, 1).transformDirection(F.M[52]);
    F.move(k.hips[0], k.hips[1] - (stand ? 0.03 : 0), k.hips[2]); F.bend(k.bend[0] + Math.sin(t * 1.2) * 0.012, k.bend[1], k.bend[2]); const mid = k.b.clone().addScaledVector(k.d, L.len * 0.5), calm = v.rest > 0.5 || (u > CYCLE.all && g.calm < 1); F.look(calm ? man.at(0, 1.8, 20) : u < 0.5 ? V(0.5, 0.4, 2) : mid, 0.9);
    const on = (w) => k.b.clone().addScaledVector(k.d, L.len * w), rest = ease(v.rest) * (u < CYCLE.all ? 0 : 1); let l = grasp(1, 'round', on(k.at[0]), k.d, k.reach, L.r * (1 - rest * 0.45)), r = grasp(-1, 'round', on(k.at[1]), k.d, k.reach, L.r);
    if (!shown) { const q = between(K.box, K.box, 0), p = (w) => q.b.clone().addScaledVector(q.d, L.len * w), c = part(u, 1.8, 2.3); l = mixed(l, grasp(1, 'round', p(q.at[0]), q.d, q.reach, L.r), c); }
    if (free > 0) l = mixed(l, { w: V(0.24, k.hips[1] + (stand ? 1.28 : 0.84), 0.34), f: V(-0.2, 0.55, 0.8).normalize(), n: V(-0.7, -0.5, 0.2).normalize(), grip: 'open' }, free); if (ram > 0) { const b = shown ? between(K.tray, K.home, Math.min(0.62, at('ram'))).b : between(K.tray, K.home, 0.62).b.lerp(k.b, 1 - ram), f = V(0.1, 0.72, 0.5).normalize(); r = mixed(r, { w: b.addScaledVector(k.d, -0.035).addScaledVector(f, -0.085), f, n: k.d.clone(), grip: 'open' }, ram); }
    this._both(F, `load ${C.prop}`, l, r); v.item = shown ? { b: k.b, d: k.d } : null; v.boxed = K.box;
    if (stand) this._feet(F, g, v, man, dt); else { F.leg(-1, heel, sole, V(-0.3, -1, 0.5)); F.leg(1, V(0.13, 0.132, 0.14), V(0.2, -0.02, 1), V(0.15, 0.7, 1)); } /* on one knee his feet stay where they are, and off the box */ this._carry(g, v, null);
  }
  /** The shell in his hands and the box he takes them from. */
  _carry(g, v, P) {
    const L = g.C.load, p = this.b.props, w = (v.P = P || v.P); if (!w) return; const put = (k, b, d) => { const a = b.clone().applyQuaternion(w.q).add(w.o), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d).premultiply(w.q); p[k]?.push(0, a.x, a.y, a.z, 1, q.x, q.y, q.z, q.w); };
    if (v.item) put(L.shell, v.item.b, v.item.d); const b = v.boxed.b.clone(), a = b.applyQuaternion(w.q).add(w.o); p[L.box]?.push(0, a.x, Math.max(0, this.sim.map.height(a.x, a.z)), a.z, 1, w.q.x, w.q.y, w.q.z, w.q.w);
  }
  /** Feet that stay where they are until he has to take a step; he steps over the legs of the gun. */
  _feet(F, g, v, man, dt) {
    const w = v.P, M = this.sim.map, S = (v.feet ||= {}), ground = (p) => { const l = p.clone().sub(g.o).applyQuaternion(g.q.clone().invert()); return Math.max(Math.max(0, M.height(p.x, p.z)), g.o.y + (g.C.legs?.(l.x, l.z) || 0)); };
    for (const s of [1, -1]) { const want = V(s * 0.17, 0, s > 0 ? 0.07 : -0.05).applyQuaternion(w.q).add(w.o); want.y = ground(want); const f = (S[s] ||= { p: want.clone(), u: 1, from: want.clone() }), o = S[-s]; if (f.u >= 1 && (!o || o.u >= 1) && Math.hypot(want.x - f.p.x, want.z - f.p.z) > 0.15) { f.u = 0; f.from.copy(f.p); } if (f.u < 1) { f.u = Math.min(1, f.u + dt / 0.24); f.p.copy(f.from).lerp(want, ease(f.u)); f.p.y += Math.sin(f.u * PI) * 0.14; }
      const a = man.world(f.p); F.leg(s, a.add(V(0, 0.13, -0.05)), V(s * 0.22, -0.02, 1), V(s * 0.15, 0, 1)); }
  }

  /** A man behind an MG 42, wherever it stands: his hands stay on it when it looks up or down. When the belt is spent he cocks the gun, takes the empty drum off and drops it, takes a full one from his hip, hangs it in and
   *  closes the cover. `all`: how long that takes; `P`, `Q`: where the gun is and how it lies; `d`: how far from the eye; `own`: he is seen through his own eyes; `stand`: how he stands in a half-track (behindShield). Returns the name of the clip he is to be drawn with. */
  gunner(m, all, x, y, z, yaw, lean, P, Q, d, own = false, stand = null) {
    if (d > (stand ? 300 : 60)) return stand ? 'aim' : 'gunner'; const v = (m._gun ||= {}), rt = Math.max(0, m.reloadT || 0), M = this.b.men.meta, F = this.F; v.seen = this.n || 0; const u = rt > 0 ? clamp(1 - (rt - this.k * DT) / all) : 1; v.slot ??= this.free.pop(); if (v.slot == null) return stand ? 'aim' : 'gunner';
    const up = lean ? V(-lean[0], 1, -lean[1]).normalize() : UP, qm = new THREE.Quaternion().setFromUnitVectors(UP, up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)), un = qm.clone().invert(), o = V(x, y, z), qg = un.clone().multiply(Q), pg = P.clone().sub(o).applyQuaternion(un), at = (a, b, c) => V(a, b, c).applyQuaternion(qg).add(pg), dir = (a, b, c) => V(a, b, c).applyQuaternion(qg).normalize(), t = this.now * (0.85 + m.shade * 0.3) + m.shade * 7;
    const H = (this.mg ||= this._mgHold(F, M)), turn = (h) => ({ w: at(...h.w), f: dir(...h.f), n: dir(...h.n), grip: 'gun' }), pitch = Math.asin(clamp(dir(0, 0, 1).y, -1, 1)), k = (a, b) => part(u, a, b); rowsAt(stand ? M.clips.aim : M.clips.gunner, t, R); F.load(R[0], R[1], R[2]); const face = stand ? dir(0, 0, 1) : V(0, 0, 1).transformDirection(F.M[5]).applyQuaternion(qg), work = k(0.03, 0.12) * (1 - k(0.86, 0.97)); if (stand) this._upright(F, stand, at(...BUTT), t); else { const mid = () => F.at(6, [17.66, 149.6, -9.77]).add(F.at(27, [-17.66, 149.6, -9.77])).multiplyScalar(0.5), sh = mid(); F.bend(-pitch, 0, 0); sh.y -= 1.1; sh.z -= 0.12; sh.applyQuaternion(qg).add(pg).sub(mid()); F.move(sh.x, own ? sh.y : 0, sh.z); } F.bend(-work * 0.1, work * 0.1, work * 0.06); // his shoulders go where the butt goes; what he sees of himself to the centimetre
    const D = [at(...DRUM), at(DRUM[0] + 0.07, DRUM[1] - 0.01, DRUM[2]), V(0.46, 0.86, 0.12), F.at(0, [27.5, 95, -1])], hips = new THREE.Quaternion().setFromRotationMatrix(F.M[0]).multiply(new THREE.Quaternion().setFromAxisAngle(UP, PI / 2)); let l = turn(H[1]), r = turn(H[-1]), c = D[0], q = qg, where = 'gun';
    if (u < 1) {
      if (u < 0.3) { c = u < 0.19 ? D[0].clone().lerp(D[1], k(0.15, 0.19)) : D[1].clone().lerp(D[2], k(0.18, 0.3)); where = u < 0.28 ? 'hand' : 'hip'; } else if (u < 0.44) { c = D[2].clone().lerp(D[3], k(0.3, 0.42)); where = 'hip'; } else if (u < 0.67) { const a = k(0.44, 0.52), b = k(0.5, 0.61), e = k(0.61, 0.66); c = D[3].clone().lerp(D[2], a).lerp(D[1], b).lerp(D[0], e); q = hips.clone().slerp(qg, k(0.45, 0.6)); where = 'hand'; } if (u >= 0.3 && u < 0.44) q = qg.clone().slerp(hips, k(0.3, 0.42));
      const n = V(-1, 0.1, 0.1).normalize(), f = V(-0.15, 0.25, 1).normalize(), cup = { w: c.clone().addScaledVector(n, -0.098).addScaledVector(f, -0.085), f, n, grip: 'open' }, lid = { w: at(0.03, 0.155 - 0.03 * k(0.76, 0.79), 0.03), f: dir(-0.25, -0.05, 1), n: dir(-0.1, -1, 0), grip: 'open' }; l = u < 0.67 ? mixed(l, cup, k(0.03, 0.13)) : mixed(mixed(cup, lid, k(0.67, 0.76)), l, k(0.83, 0.95));
      const back = k(0.07, 0.11) * (1 - k(0.12, 0.15)) * 0.12, knob = grasp(-1, 'staff', at(-0.05, 0.075, 0.015 - back), dir(-0.2, 1, 0), dir(0.35, 0.2, 1), 0.01); r = mixed(r, knob, k(0, 0.06) * (1 - k(0.16, 0.24)));
      if (u >= 0.28 && !v.old && u < 0.4) v.old = { p: c.clone().applyQuaternion(qm).add(o), q: qm.clone().multiply(q), t: this.now }; } const head = F.at(5, [0, 165.5, -4]); F.look(head.clone().add(face.multiplyScalar(4)).lerp(head.clone().add(c.clone().sub(head).multiplyScalar(6)), work * (1 - k(0.72, 0.84))), 1.2);
    this.still = true; F.reach([[1, l.w], [-1, r.w]]); const high = stand ? stand.elbows : 0; this._hold(F, 1, l, 'mg left', V(0.8, lerp(-0.7, -0.15, high), 0)); this._hold(F, -1, r, 'mg right', V(-0.7, lerp(-1, 0, high), -0.1)); /* when he leans out over the roof his elbows are above it */ const row = M.clips[`live${v.slot}`].start; F.save(row); if (this.sent) this.bones.addUpdateRange(row * F.W, F.W); this.bones.needsUpdate = true;
    const p = this.b.props['@drum'], put = (a, b) => { const w = a.clone().applyQuaternion(qm).add(o), e = qm.clone().multiply(b); p?.push(0, w.x, w.y, w.z, 1, e.x, e.y, e.z, e.w); }; v.hand = where; if (m.ride) return `live${v.slot}`; /* the one on the half-track is fed from a box behind its shield, and never runs dry */ if (where !== 'hip') put(c, q); if (where !== 'hand' || u < 0.4) put(D[3], hips);
    if (v.old) { const s = this.now - v.old.t, g = v.old.p, low = Math.max(0, this.sim.map.height(g.x, g.z)) + 0.05, fall = Math.min(1, Math.sqrt(Math.max(0.01, g.y - low) / 4.9)), w = Math.min(s, fall), e = v.old.q.clone().slerp(FLAT, ease(w / fall)); if (s > 20) v.old = null; else p?.push(0, g.x, g.y - 4.9 * w * w, g.z, 1, e.x, e.y, e.z, e.w); } return `live${v.slot}`;
  }
  /** The gunner of a half-track stands on the floor behind the front seats and stays there, wherever the gun points: his feet do not move, his hips turn a little, and the rest is his back. */
  _upright(F, S, butt, t) {
    const s0 = Math.sin(S.yaw), c0 = Math.cos(S.yaw), legs = [1, -1].map((s, i) => { const [fx, fz, fw] = STAND[i], dx = fx - S.x, dz = fz - S.z, w = fw - S.yaw; return [s, V(dx * c0 - dz * s0, 0.13, dx * s0 + dz * c0), V(Math.sin(w), -0.02, Math.cos(w)), V(Math.sin(w) + s * 0.1, 0, Math.cos(w))]; });
    F.move(0, -S.low, 0); F.move(0, -Math.max(...legs.map(([s, at]) => F.short(s, at))), 0); F.bend(0.04 + Math.sin(t * 1.3) * 0.008, S.twist, 0).lean(27, [-17.66, 149.6, -9.77], butt); for (const l of legs) F.leg(...l);
  }
  /** Where the clip of the gunner holds the gun, in the gun's own space. */
  _mgHold(F, M) { F.load(M.clips.gunner.start); const H = {}; for (const s of [1, -1]) { const b = ARM[s].hand, P = (k) => F.at(b, [J[k][0] * s, J[k][1], J[k][2]]), w = P('hand'), f = P('mid').sub(w), n = V().crossVectors(f, P('first').sub(P('last'))).multiplyScalar(s).normalize(); H[s] = { w: w.sub(V(0, 1.1, 0.12)).toArray(), f: f.normalize().toArray(), n: n.toArray() }; } return H; }
}
const R = [0, 0, 0, 0], FLAT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2);
