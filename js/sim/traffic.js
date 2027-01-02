// Vehicles among themselves. A tank weighs twenty-five tons and more: nobody pushes one aside. Two hulls that meet stop dead, so the drivers look
// ahead. Each knows where the others stand and where they are going, plans his way round those that stand, keeps his distance from the one
// before him, and lets the other through where two ways cross. Two that come at one another agree on who gives way: he swings out to one side in time,
// or, when there is no room for that or they stand nose to nose already, he backs off to where the other one can get past, and waits there.
import { angDiff } from './util.js';
import { cellOf } from './nav.js';
import { drive } from './soldiers.js';

/** Air between two hulls on the move, and how far apart the middles of two parked ones are, so that either can turn round on the spot. Metres. */
const AIR = 0.45, APART = 8.6;
/** How far ahead a driver looks, how hard he brakes, and the steps in which he looks. Metres, metres a second squared. */
const LOOK = 28, BRAKE = 2.6, STEP = 2;
/** Seconds: how long he waits for somebody before he looks for a way round, before he pulls over, and before he goes on all the same; and how long he stays pulled over at most once he is there; and for how long one who found no room leaves it to the other. */
const ROUND = 1.5, OVER = 3, ANYWAY = 9, ASIDE = 12, FIRM = 6;
/** How far off the other one's way a vehicle has to stand to be out of it, however it is turned, and how far it goes for such a place. Metres. */
const OFF = 5.2, RINGS = [5, 8, 12, 16, 22, 28, 36];

const runs = (v) => !v.dead && !v.gone && !(v.burn > 0), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Will it stay where it is for now? */
const still = (v) => !runs(v) || v.hold || (!v.path && !v.helm);
/** The way a vehicle is moving, whichever end is in front. */
const heading = (v) => v.yaw + (v.rev || v.helm?.go < 0 ? Math.PI : 0);

/** How deep two hulls are in one another: 0 when they do not touch. `pad` more on every side of the first. */
export function depth(a, b, x = a.x, z = a.z, yaw = a.yaw, pad = 0) {
  const [w, l] = a.u.box, [H, K] = b.u.box, W = w + pad, L = l + pad, ex = x - b.x, ez = z - b.z; if (ex * ex + ez * ez > (Math.hypot(W, L) + Math.hypot(H, K)) ** 2) return 0; const s = Math.sin(yaw), c = Math.cos(yaw), q = Math.sin(b.yaw), p = Math.cos(b.yaw), C = Math.abs(c * p + s * q), S = Math.abs(s * p - c * q);
  return Math.max(0, Math.min(W + H * C + K * S - Math.abs(ex * c - ez * s), L + H * S + K * C - Math.abs(ex * s + ez * c), H + W * C + L * S - Math.abs(ex * p - ez * q), K + W * S + L * C - Math.abs(ex * q + ez * p)));
}
/** The other one a vehicle would stand in at that place, if there is one. */
export const inCarAt = (sim, v, x, z, yaw = v.yaw, pad = 0) => sim.vehicles.find((o) => o !== v && !o.gone && depth(v, o, x, z, yaw, pad) > 0) || null;
/** The place nearest to a point where a vehicle that has just been brought up stands clear of all others. */
export function parking(sim, v, x, z) { for (let r = 0; r < 60; r += 3) for (let i = 0; i < (r ? 10 : 1); i++) { const a = (i / 10) * Math.PI * 2 + Math.PI, q = sim.nav.roomy(x + Math.sin(a) * r, z + Math.cos(a) * r); if (!inCarAt(sim, v, q[0], q[1], v.yaw, 0.6)) return q; } return [x, z]; }

/** An older saved game may hold vehicles that stand in one another. They are put side by side. */
export function unpile(sim) { const L = sim.vehicles; sim.vehicles = []; for (const v of L) { if (inCarAt(sim, v, v.x, v.z)) [v.x, v.z] = parking(sim, v, v.x, v.z); sim.vehicles.push(v); } }

/** Once it has moved: it does not go into another hull, and it does not move it. Whoever is in one already only gets out. Returns whether it was stopped. */
export function solid(sim, v, x, z, yaw, dt) {
  let hit = null; const into = (X, Z, W) => sim.vehicles.find((o) => { if (o === v || o.gone) return false; const d = depth(v, o, X, Z, W); return d > 0 && d > depth(v, o, x, z, yaw) + 1e-5; }) || null;
  if (!(hit = into(v.x, v.z, v.yaw))) { v.meet = Math.max(0, (v.meet || 0) - dt); return false; }
  if (!into(v.x, v.z, yaw)) v.yaw = yaw; else { v.x = x; v.z = z; if (into(x, z, v.yaw)) v.yaw = yaw; v.speed = 0; }
  hit = into(x + Math.sin(heading(v)) * 0.3, z + Math.cos(heading(v)) * 0.3, v.yaw) || hit; const talk = !still(hit) && !v.helm && Math.abs(angDiff(heading(v), heading(hit))) > 1.2 && !(v.path && (v.path[v.pi] - v.x) * (hit.x - v.x) + (v.path[v.pi + 1] - v.z) * (hit.z - v.z) < 0); // they face one another and the other one has a driver who can give way; not when it goes the same way, or only has to turn round to drive away from him
  const first = talk && !gives(sim, v, hit); if (first) pullOver(sim, hit, v); v.meet = (v.meet || 0) + dt * 2; if (v.path && v.meet > (first ? 6 : 1.6) && !(v.backT > 0)) { v.meet = 0; if (talk && !first && pullOver(sim, v, hit)) return true; const s = Math.sin(heading(v)), c = Math.cos(heading(v)); if (!into(v.x - s * 0.4, v.z - c * 0.4, v.yaw)) { v.meets = sim.t - (v.meetT || -99) < 7 ? Math.min(3, v.meets + 1) : 0; v.meetT = sim.t; v.backT = 1.1 + v.meets * 0.8; } else v.planT = 0; } return true; // a length back, and another way; further back each time that was not enough to turn
}

// --- looking ahead ----------------------------------------------------------------------------------------------------------------
/** Where it will be: points along its way, [x, z, metres from here, which way it points there]. */
function track(v, far = LOOK) {
  const P = [[v.x, v.z, 0, heading(v)]]; if (v.helm) { for (let s = STEP; s <= 8; s += STEP) P.push([v.x + Math.sin(heading(v)) * s, v.z + Math.cos(heading(v)) * s, s, heading(v)]); return P; } if (!v.path || v.hold) return P;
  let x = v.x, z = v.z, s = 0; for (let i = v.pi; i < v.path.length && s < far; i += 2) { const dx = v.path[i] - x, dz = v.path[i + 1] - z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), n = Math.max(1, Math.round(d / STEP)); for (let k = 1; k <= n && s < far; k++) { s += d / n; P.push([x + (dx * k) / n, z + (dz * k) / n, s, a]); } x = v.path[i]; z = v.path[i + 1]; } return P;
}
/** Would the hull of v, at that point of its way, come too close to o where it stands now? */
const against = (v, p, o, pad = AIR) => depth(v, o, p[0], p[1], p[3], pad) > 0;
/** The first point of its way at which it would be too close to o. If it stands close beside him already, only going closer counts. */
const closes = (v, o, T) => { let d = depth(v, o, v.x, v.z, v.yaw, AIR); if (d) d += 0.02; return T.find((q, i) => i && depth(v, o, q[0], q[1], q[3], AIR) > d); };
/** Who goes first where two ways cross: the player, then whoever is giving ground, who is on his way out of somebody's way, who carries wounded, who has an order. Otherwise the older one. */
const rank = (v) => (v.helm ? 5 : v.back ? 4 : v.aside && v.path ? 3.5 : v.team || v.run ? 3 : v.order ? 2 : 1) - v.id * 1e-6;
const yields = (sim, v, o) => v.yieldTo === o && sim.t - v.yieldT < 0.5;
/** How far apart the middles of two ways have to be for both to pass. */
const abreast = (v, o) => v.u.box[0] + o.u.box[0] + AIR;
/** Two that come at one another: is v the one who gives way? Both drivers get the same answer. Whoever has just found no room for it leaves it to the other. */
const gives = (sim, v, o) => { if (v.aside?.o === o) return true; if (o.aside?.o === v) return false; const no = (a, b) => a.firm?.o === b && sim.t - a.firm.t < FIRM, p = no(v, o), q = no(o, v); return p !== q ? q : rank(v) < rank(o); };
/** It gives way to o: round him if there is time and room, or else back and out of his way. */
function cede(sim, v, o) { if (v.helm || v.aside) { v.firm = { o, t: sim.t }; return false; } if (sim.t < (v.cedeT || 0)) return false; v.cedeT = sim.t + 1; return detour(sim, v, o) || pullOver(sim, v, o); }

/** A driver looks at the road, five times a second. Returns how fast he may go, in metres a second. */
export function watch(sim, v) {
  if ((sim.tick + v.id) % 4 && v.free != null) return v.free; const T = track(v); v.free = 99; let stop = 99, wait = null, block = null, nose = false; const len = v.u.box[1];
  for (const o of sim.vehicles) {
    if (o === v || o.gone || Math.abs(o.x - v.x) > LOOK + 12 || Math.abs(o.z - v.z) > LOOK + 12) continue;
    if (still(o)) { const p = closes(v, o, T); if (p && p[2] < stop) { stop = p[2]; block = o; wait = null; nose = false; } continue; }
    const P = track(o), turn = Math.abs(angDiff(heading(v), heading(o))), near = turn > 2.3 ? abreast(v, o) + 0.2 : 4.4, meets = (A, B) => A.find((p) => B.some((q) => dist(p, q) < near)), a = meets(T, P); if (!a) continue; const m = [a[2], meets(P, T)[2]]; // how far it is for either of them to where the two ways come together: both have to see the same, or both believe that they go first
    const inside = [m[0] < 1, m[1] < 1], pact = v.aside?.o === o || o.aside?.o === v;
    if (pact || (inside[0] && inside[1] && turn >= 1.2)) { // head on
      if (!pact) { const r = abreast(v, o); if (!T.some((p) => P.some((q) => dist(p, q) < r))) continue; if (gives(sim, v, o) && cede(sim, v, o)) return (v.free = Math.max(2, Math.abs(v.speed) * 0.6)); }
      const p = closes(v, o, T); if (!p) continue; const s2 = v.aside ? p[2] : p[2] / 2 + 1; if (s2 < stop) { stop = s2; wait = o; block = null; nose = true; } continue; // he comes as well: each has half of what lies between them
    }
    if (turn < 1.2) { const on = (o.x - v.x) * (Math.sin(heading(v)) + Math.sin(heading(o))) + (o.z - v.z) * (Math.cos(heading(v)) + Math.cos(heading(o))); if (m[0] > m[1] + 1 || (Math.abs(m[0] - m[1]) <= 1 && (on > 2 || (on > -2 && v.id > o.id)))) { const gap = Math.max(0, Math.hypot(o.x - v.x, o.z - v.z) - len - o.u.box[1] - 1.5), q = Math.max(0, m[1] > 2 ? m[0] - len - 3 : gap); if (Math.abs(o.speed) < 0.5 || q < 5) { const s2 = q + Math.abs(o.speed) * 0.9; if (s2 < stop) { stop = s2 + len + 1; wait = o; block = null; nose = false; } } } continue; } // the same way: in line, with a gap
    const t = Math.abs(m[0] / Math.max(2, Math.abs(v.speed)) - m[1] / Math.max(2, Math.abs(o.speed))); if (t > 4 && m[0] > 6 && m[1] > 6) continue; // one of them is long past by then
    if (yields(sim, o, v)) continue; if (inside[0] !== inside[1] ? inside[0] : rank(v) > rank(o)) { if (!(v.waited > ANYWAY)) continue; } v.yieldTo = o; v.yieldT = sim.t; const s2 = Math.max(0, m[0] - 3.4); if (s2 < stop) { stop = s2; wait = o; block = null; nose = false; }
  }
  if (stop > 90) { v.waited = Math.max(0, (v.waited || 0) - 0.3); return 99; } const room = Math.max(0, stop - (block || nose ? STEP : len + 1)); v.free = Math.sqrt(2 * BRAKE * room); if (room < 1) v.free = room < 0.4 ? 0 : 0.5;
  if (v.helm) return v.free; v.waited = Math.abs(v.speed) < 0.6 ? (v.waited || 0) + 0.2 : Math.max(0, (v.waited || 0) - 0.1); const end = v.path && v.path.length - v.pi <= 2 && Math.hypot(v.path[v.path.length - 2] - v.x, v.path[v.path.length - 1] - v.z) < 9;
  if (block && end && v.waited > 0.5) { v.path = null; v.waited = 0; return v.free; } // somebody has taken the place: here is as good
  if (v.aside && v.path && v.waited > OVER) { const A = v.aside; v.waited = 0; v.firm = { o: A.o, t: sim.t }; drive(sim, v, ...A.to, !!A.rev); v.way = A.way; } // it does not get there: then it is the other one's turn to make room
  if (v.aside || nose) return v.free; if ((block ? stop < 16 : v.waited > ROUND) && sim.t > (v.planT || 0)) { v.planT = sim.t + 2.5; again(sim, v); if (v.path) v.free = 99; if (block && still(block) && track(v).some((q, i) => i && against(v, q, block, 0.1))) { v.free = 0; pullOver(sim, block, v); } return v.free; }
  if (wait && v.waited > OVER && T.length && track(wait, 40).some((q, i) => dist(q, [v.x, v.z]) < 4.6 || (i && against(wait, q, v)))) pullOver(sim, v, wait); return v.free;
}
/** The same place, but by another way: round those that stand about. */
function again(sim, v) { const p = v.path; if (!p) return; const { rev, way } = v; drive(sim, v, p[p.length - 2], p[p.length - 1], rev); v.way = way; if (!v.path) { v.path = p; v.pi = Math.min(v.pi || 0, p.length - 2); } }

/** The same place, but past somebody who comes towards it: off his way before he is here, and not back on it in front of him. */
function detour(sim, v, o) {
  const p = v.path, gap = Math.hypot(o.x - v.x, o.z - v.z) - v.u.box[1] - o.u.box[1]; if (!p || gap < 7) return false; const N = sim.nav; N.cars = others(sim, v, o); const way = N.path(v.x, v.z, p[p.length - 2], p[p.length - 1], undefined, true); N.cars = null; if (!way) return false;
  const P = track(o, 60), r = abreast(v, o), T = track({ ...v, path: way, pi: 0 }, 60), off = T.findIndex((a) => P.every((q) => dist(a, q) >= r)); if (off < 0 || T[off][2] > gap * 0.5 || T.some((a, i) => i > off && P.some((q) => dist(a, q) < r))) return false; v.path = way; v.pi = 0; return true;
}
/** Can it take that way to get out of the way of o? Not through a gap it does not fit, not closer to him, and not across his bows once it is clear of him. */
function safe(sim, v, o, way) {
  const N = sim.nav, near = abreast(v, o), P = track(o, 60), T = track({ ...v, path: way, pi: 0 }, 60), out = T.findIndex((p) => P.every((q) => dist(p, q) >= near)), least = Math.min(Math.hypot(o.x - v.x, o.z - v.z), near + 1.5) - 0.3;
  return T.every((p, i) => (!i || !(N.fat[cellOf(p[0], p[1])] & 1)) && Math.hypot(p[0] - o.x, p[1] - o.z) >= least && !(out >= 0 && i > out && P.some((q) => dist(p, q) < near)));
}
/** It makes room for somebody who has to come through: out of his way, tail first if that is shorter, and back again afterwards. */
export function pullOver(sim, v, o) {
  if (v.hold || !runs(v) || v.helm || v.aside || o.aside?.o === v || (v.asideT || 0) > sim.t) return false; v.asideT = sim.t + 4; const N = sim.nav, P = track(o, 60), s = Math.sin(v.yaw), c = Math.cos(v.yaw), L = [];
  for (const r of RINGS) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r; if (P.some((q) => dist(q, [x, z]) < OFF)) continue; const q = N.roomy(x, z); if (Math.hypot(q[0] - x, q[1] - z) > 0.1 || inCarAt(sim, v, x, z, a, 0.8) || sim.map.slope(x, z) > 0.8) continue; L.push([x, z, r, (1 - Math.abs(Math.sin(a) * s + Math.cos(a) * c)) * 9]); } // straight ahead or straight back is easier than sideways
  L.sort((a, b) => a[2] + a[3] - b[2] - b[3]); const ex = o.x - v.x, ez = o.z - v.z, from = [v.x, v.z]; let first = null, best = null, bs = 60;
  if (Math.hypot(ex, ez) - v.u.box[1] - o.u.box[1] < 5) { const k = ex * s + ez * c > 0 ? -5 : 5, x = v.x + s * k, z = v.z + c * k, e = cellOf(x, z); if (!(N.fat[e] & 1) && N.walkable(e) && !inCarAt(sim, v, x, z, v.yaw, 0.2)) first = [x, z]; } // nose to nose there is no room to turn: first straight back
  N.cars = others(sim, v, o, 0); for (const [x, z, r, side] of L.slice(0, 10)) { if (r + side >= bs) break; const way = N.path(...(first || from), x, z, 3000, true); if (!way) continue; if (first) way.unshift(...first); let d = side, a = from; for (let i = 0; i < way.length; i += 2) { const b = [way[i], way[i + 1]]; d += dist(a, b); a = b; } if (d < bs && safe(sim, v, o, way)) { bs = d; best = way; } } N.cars = null;
  if (!best) { v.firm = { o, t: sim.t }; return false; } v.aside = { o, t: sim.t, at: from, to: v.path ? v.path.slice(-2) : from, rev: v.rev, way: v.way }; v.way = null; v.path = best; v.pi = 0; v.rev = Math.abs(angDiff(v.yaw, Math.atan2(best[0] - v.x, best[1] - v.z))) > Math.PI / 2; v.waited = 0; v.backT = 0; return true;
}
/** Is the other one through? Then it goes on to where it was going, or back to where it stood. Called with every look round. */
export function goOn(sim, v) {
  const A = v.aside; if (!A) return; const o = A.o, past = !runs(o) || still(o) || !track(o, 60).some((q) => dist(q, A.to) < 5 || dist(q, A.at) < 5 || dist(q, [v.x, v.z]) < 5); if (v.order && v.order !== v.did) { v.aside = null; return; }
  if (v.path) A.here = sim.t; if (sim.t - A.t < 1.5 || (!past && sim.t - (A.here || A.t) < ASIDE)) return; v.aside = null; if (Math.hypot(A.to[0] - v.x, A.to[1] - v.z) > 2) { drive(sim, v, ...A.to, !!A.rev); v.way = A.way; } else v.path = null;
}

// --- planning -----------------------------------------------------------------------------------------------------------------------
/** The others as the map sees them, for one search: what stands is as good as a wall, and the way somebody else is going to take is worth a small detour. The way of `to`, to whom it gives way, is worth a long one (`k`). */
export function others(sim, v, to = null, k = 8) {
  const N = sim.nav, f = (N.carBuf ||= new Float32Array(N.fat.length)); f.fill(0); for (const c of sim.wounded) if (!c.bed && !c.litter?.on) N._stamp({ x: c.x, z: c.z, yaw: 0, hw: 0, hd: 0 }, v.u.box[0] + 1, (q) => { f[q] = 6; }); /* and nobody drives over a man who lies there if he can help it */ for (const o of sim.vehicles) { if (o === v || o.gone) continue; const b = { x: o.x, z: o.z, yaw: o.yaw, hw: o.u.box[0], hd: o.u.box[1] }; if (still(o) || o === to) { N._stamp(b, v.u.box[0] + AIR + 1.3, (c) => { f[c] = Math.max(f[c], 6); }); N._stamp(b, v.u.box[0] + AIR, (c) => { f[c] = 90; }); } if (!still(o)) { const near = o === to ? abreast(v, o) + 0.9 : 2, w = o === to ? k : 2; for (const q of track(o, 60)) N._stamp({ x: q[0], z: q[1], yaw: 0, hw: 0, hd: 0 }, near, (c) => { f[c] = Math.max(f[c], w); }); } } return f;
}
/** Where the others stand or are going to stand. */
export const berths = (sim, v) => sim.vehicles.filter((o) => o !== v && !o.gone).map((o) => (o.aside ? o.aside.to : o.path && !o.hunts ? o.path.slice(-2) : [o.x, o.z]));
export const roomBetween = (L, q) => L.every((p) => dist(p, q) >= APART);
