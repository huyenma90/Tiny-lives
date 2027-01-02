// The giant octopus. Little armour and not much blood for its size, but nothing that big is as fast on land: it slithers up the beach to where the
// most men stand together. Its ten arms do not wait until it is there: each looks for a victim of its own, all the way along, and stretches for whatever
// comes within reach. A man an arm has wound itself round is lifted out of his hole and eaten; two arms lift a tank off the ground and squeeze it, and a
// tank in the air can neither drive nor fire; works are beaten down. Every arm can be shot off, and then drops what it holds.
import { angDiff, clamp, lerp, turnTo } from './util.js';
import { coast } from './map.js';
import { nearest } from './speak.js';
import { scare } from './morale.js';
import { sill } from './wall.js';
import { roofed, shelterOf } from './shelter.js';
import { bury } from './roster.js';

/** Where the arms leave the body, and which way: to its left, up, ahead. The model is made to the same numbers (tools/bake/beasts/kraken_rig.py). */
const SIDE = [[1.45, 2.95, 1.05, 0.86, 0.22, 0.4], [1.2, 2.3, 1.5, 0.62, 0.1, 0.76], [0.5, 1.85, 1.7, 0.34, -0.1, 0.92], [1.5, 2.3, 0.55, 0.97, 0.05, 0.1], [1.2, 2.2, -0.45, 0.8, 0, -0.6]];
export const ROOTS = [...SIDE, ...SIDE.map(([x, y, z, a, b, c]) => [-x, y, z, -a, b, c])];
/** Its mouth, ahead of it and above the ground. */
export const MAW = [2.6, 3.1];
/** reach: how far an arm gets, drawn out to half as long again as it is; aim: how long its rings burn before it strikes, and how long the strike takes; near: how far off the spot a man must be to get away;
 *  wind: to wind itself round him; lift, eat: until he hangs in the air, until he is at the mouth and until he is gone; busy, going: how many arms leave the ground at once, when it stands and when it slithers along;
 *  rest: between two strikes of one arm; lose: how many arms it can lose before it dies of it, and what share of its blood goes with each. */
export const ARM = { reach: 20, aim: 1, strike: 0.3, near: 1.7, wind: 0.45, lift: 1.7, eat: 3.6, busy: 8, going: 6, rest: [1.2, 3], lose: 6, blood: 0.07 };
/** hands: how many arms it takes to lift a vehicle; up: how high; rise: how long that takes; crush: what share of its strength a vehicle loses a second. */
export const HOIST = { hands: 2, most: 3, up: 3.6, rise: 1.7, crush: 0.13, fall: 0.12 };
/** A blow that comes down on a work. work: what it does to it; r, beside: how near to it a man without a roof is struck as well, and how hard; lie: how long the arm stays on it;
 *  most: how many arms beat on one work, arms: and on works altogether, so that some are left for the men. */
export const LASH = { work: 190, r: 2.2, beside: 26, lie: 0.5, most: 3, arms: 5 };
/** How near to the crowd it stops, and how much of its speed is left while its arms have hold of something or beat on something on the way. */
const HALT = 14, DRAG = { grip: 0.55, beat: 0.8 };
/** How near together men must stand to be a crowd for it, and how long it keeps to one; apart, share: what a crowd is still worth that another of them is after, and how near to it counts as the same. */
const CROWD = { r: 11, every: 2.5, stay: 1.35, apart: 24, share: 0.4 };

const free = (s) => !s.dead && !s.seized && !s.inside && !(s.fall > 0) && !s.gone && s.plunge == null;
/** Where the most men stand together: [x, z, how many]. */
export function crowdOf(sim, m) {
  const L = sim.alive.filter(free), n = Math.min(70, L.length), others = sim.monsters.filter((o) => o.def.arms && o !== m && !o.dead && o.plan?.at).map((o) => o.plan.at); let best = null, bs = 0; for (let i = 0; i < n; i++) {
    const a = L[Math.floor((i + sim.R()) * L.length / n)]; if (!a) continue; let k = 0, x = 0, z = 0; sim.sb.each(a.x, a.z, CROWD.r, (s) => { if (free(s) && Math.hypot(s.x - a.x, s.z - a.z) < CROWD.r) { k++; x += s.x; z += s.z; } }); if (!k) continue;
    const v = k * (others.some((p) => Math.hypot(p[0] - a.x, p[1] - a.z) < CROWD.apart) ? CROWD.share : 1) - Math.hypot(a.x - m.x, a.z - m.z) * 0.02; if (v > bs) { bs = v; best = [x / k, z / k, k]; }
  }
  for (const v of sim.vehicles) if (!v.dead && !v.gone && !(v.burn > 0)) { const q = 1.6 - Math.hypot(v.x - m.x, v.z - m.z) * 0.02; if (q > bs || !best) { bs = q; best = [v.x, v.z, 2]; } } // a vehicle is worth going for when there is no crowd
  return best;
}
/** Where the foot of arm i is. */
export function rootOf(m, i, O) { const [x, y, z] = ROOTS[i], s = Math.sin(m.yaw), c = Math.cos(m.yaw); O[0] = m.x + x * c + z * s; O[1] = m.y + y; O[2] = m.z - x * s + z * c; return O; }
/** Which way it points when it does nothing. */
export const outOf = (m, i) => m.yaw + Math.atan2(ROOTS[i][3], ROOTS[i][5]);
const mawOf = (m) => [m.x + Math.sin(m.yaw) * MAW[0], m.y + MAW[1], m.z + Math.cos(m.yaw) * MAW[0]];
const A = [0, 0, 0], B = [0, 0, 0];

/** The arms are creatures of their own: that way everybody can aim at them. They cannot be hit as long as they lie on the ground. */
function grow(sim, m, spawn) { m.arms = ROOTS.map((_, i) => { const a = spawn(sim, 'krakenarm', m.x, m.z, m.hard, m.grit); Object.assign(a, { of: m, i, st: 'rest', t: 0, wait: 0.5 + sim.R() * 1.5, T: null, under: true, out: true, tip: [m.x, m.y, m.z], glow: 0 }); return a; }); }
const held = (m, k) => m.arms.filter((a) => !a.dead && a.tk === k && a.T && (a.st === 'hold' || a.st === 'strike' || a.st === 'aim'));

/** It lets go of whatever it holds. */
export function release(sim, a, { hurt = 0 } = {}) {
  const T = a.T; a.T = null; if (!T) return; if (a.tk === 'v') { T.coils?.delete(a); return; } if (T.seized !== a) return; T.seized = null; if (T.dead || T.down) return; const h = T.y - sim.map.height(T.x, T.z); if (h > 0.3) T.plunge = 0; else T.y = sim.map.height(T.x, T.z); T.thinkT = 0; if (hurt && h > 1) T.bruise = hurt;
}
/** Taken whole: nobody will find him. */
function swallow(sim, m, s) {
  s.seized = null; s.dead = s.gone = true; s.down = false; sim._release(s); sim.stats.lost++; sim.total.lost++; s.foe = m.k; bury(sim, s, 'eaten'); sim.stats.eaten = (sim.stats.eaten || 0) + 1; m.fed = (m.fed || 0) + 1; sim.emit('eaten', { s, m, x: s.x, y: s.y, z: s.z }); nearest(sim, s.x, s.z, 'down', 26);
  sim.sb.each(m.x, m.z, 18, (o) => { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < 18 && !o.hero && !o.seized) scare(sim, o, 0.3 * (1 - d / 20)); });
}
function grab(sim, m, a) {
  const T = a.T; if (a.tk === 'v') { if (T.dead || T.burn > 0) return false; (T.coils ||= new Set()).add(a); a.st = 'hold'; a.t = 0; sim.emit('coil', { x: T.x, y: T.y + 1.5, z: T.z }); return true; }
  if (T.hero) { sim.hitMan(T, 55, { x: m.x, z: m.z, open: 1, by: m }); sim.emit('slap', { x: T.x, y: T.y + 1, z: T.z }); return false; } // the player is struck, not carried off
  if (T.ride && T.up) { T.up = false; if (T.ride.gunner === T) T.ride.gunner = null; } T.ride = null; sim._release(T); Object.assign(T, { seized: a, goal: null, path: null, target: null, stair: null, give: null, dodge: null, nurse: null, room: null, job: null }); if (T.crew && T.k !== 'medic') T.crew = null;
  a.st = 'hold'; a.t = 0; a.from = [T.x, T.y, T.z]; sim.emit('seize', { s: T, x: T.x, y: T.y + 1, z: T.z }); nearest(sim, T.x, T.z, 'seized', 30, T); return true;
}
/** What an arm can only get at by breaking the work round it: whoever is under a roof or up on a watch tower. */
const shell = (s) => { const w = shelterOf(s); return w && (w.def.perch || roofed(w, s)) ? w : null; };
/** Where a blow from x, z lands on a work: on the near side of it, and no higher than an arm comes down from. i: which arm, so that three of them do not lie in one another. */
function brow(w, x, z, i) { const c = Math.cos(w.yaw), s = Math.sin(w.yaw), l = Math.hypot(x - w.x, z - w.z) || 1, o = ((i % 3) - 1) * 1.1, dx = x - w.x - ((z - w.z) / l) * o, dz = z - w.z + ((x - w.x) / l) * o, hw = Math.max(0, w.def.box[0] - 0.4), hd = Math.max(0, w.def.box[1] - 0.4), lx = clamp(dx * c - dz * s, -hw, hw), lz = clamp(dx * s + dz * c, -hd, hd); return [w.x + lx * c + lz * s, w.y + Math.min(w.def.h * 0.92, 4.6), w.z - lx * s + lz * c]; }
/** The foot of the arm at the moment it will strike: the body slithers on while the arm takes aim. */
function ahead(m, i, t, O) { rootOf(m, i, O); const v = m.speed > 1 ? m.speed * Math.max(0, t) : 0; O[0] += Math.sin(m.yaw) * v; O[2] += Math.cos(m.yaw) * v; return O; }
/** What this arm could have: a man, a vehicle or a work, whichever lies best for it. One near the way it points already, and no man another arm is after. */
function prey(sim, m, a) {
  const [x, , z] = ahead(m, a.i, ARM.aim, A), way = outOf(m, a.i), taken = new Set(m.arms.map((o) => o.T).filter(Boolean)), off = (X, Z) => Math.abs(angDiff(way, Math.atan2(X - x, Z - z))) * 3, beats = m.arms.filter((o) => !o.dead && o.T && o.tk === 's'); let best = null, bs = ARM.reach + 3, tk = 'm', spot = null;
  const work = (w, extra) => { if (w.dead || w.gone || beats.length >= LASH.arms || beats.filter((o) => o.T === w).length >= LASH.most) return; const q = brow(w, x, z, a.i), d = Math.hypot(q[0] - x, q[2] - z); if (d > ARM.reach) return; const v = d * 0.6 + off(q[0], q[2]) + extra; if (v < bs) { bs = v; best = w; tk = 's'; spot = q; } };
  for (const v of sim.vehicles) { if (v.dead || v.burn > 0 || v.gone) continue; const d = Math.hypot(v.x - x, v.z - z); if (d > ARM.reach || held(m, 'v').filter((o) => o.T === v).length >= HOIST.most || (v.coils?.size && ![...v.coils].some((o) => o.of === m))) continue; const s = d * 0.5 + off(v.x, v.z) - (v.coils?.size ? 6 : 1); if (s < bs) { bs = s; best = v; tk = 'v'; } }
  sim.sb.each(x, z, ARM.reach, (s) => { if (!free(s) || taken.has(s)) return; const d = Math.hypot(s.x - x, s.z - z); if (d > ARM.reach || (d > 5 && sim.smokes.length && sim.smoked(x, z, s.x, s.z) > 0.45)) return; const w = shell(s); if (w) { work(w, 1); return; } const v = d * 0.6 + off(s.x, s.z); if (v < bs) { bs = v; best = s; tk = 'm'; } });
  for (const w of sim.structs) if (w.def.cat ? w.def.box && w.built > 0.2 : w.k === 'hq') { if (Math.hypot(w.x - x, w.z - z) < ARM.reach + 12) work(w, w.def.pass ? 7 : 4); } // an empty house is nothing to it
  a.tk = tk; a.spot = best && (spot && tk === 's' ? spot : [best.x, best.y, best.z]); return best;
}
/** It comes down on a work, and on whoever crouches beside it with nothing over his head. */
function lash(sim, m, a) {
  const [x, y, z] = a.spot, w = a.T; sim.emit('lash', { x, y, z, k: w.k }); sim.sb.each(x, z, LASH.r, (s) => { if (free(s) && Math.hypot(s.x - x, s.z - z) < LASH.r && Math.abs(s.y - y) < 3.2 && !shell(s)) sim.hitMan(s, LASH.beside, { x: m.x, z: m.z, by: m }); }); sim.hitStruct(w, LASH.work * sim.R.range(0.85, 1.15) * m.hard);
}
const back = (sim, a) => { release(sim, a); a.st = 'rest'; a.t = 0; a.under = true; a.wait = sim.R.range(...ARM.rest); };

/** What it aims at has got out of reach, or will have by the time it strikes. */
function astray(m, a, T) { const [x, , z] = ahead(m, a.i, a.st === 'aim' ? ARM.aim - a.t : 0, B), [X, , Z] = a.tk === 's' ? a.spot : [T.x, 0, T.z]; return Math.hypot(X - x, Z - z) > ARM.reach + 3; }

function stepArm(sim, m, a, dt) {
  a.t += dt; a.animT += dt; a.flash = Math.max(0, a.flash - dt * 6); const T = a.T, [rx, ry, rz] = rootOf(m, a.i, A); a.glow = lerp(a.glow, a.st === 'aim' ? 1 : a.st === 'strike' ? 1 : a.st === 'hold' || a.st === 'lie' ? 0.5 : 0, Math.min(1, dt * 7));
  const at = (x, y, z, k = 0.62) => { a.x = lerp(rx, x, k); a.z = lerp(rz, z, k); a.y = Math.max(sim.map.height(a.x, a.z), lerp(ry, y, k) + (1 - k) * 2 - a.def.h / 2); a.tip[0] = x; a.tip[1] = y; a.tip[2] = z; };
  if (a.st === 'rest') { at(m.x, m.y, m.z); a.wait -= dt; if (a.wait <= 0 && !m.under && m.arms.filter((o) => !o.dead && o.st !== 'rest').length < (m.speed < 5 ? ARM.busy : ARM.going)) { a.wait = 0.4; const q = prey(sim, m, a); if (q) { a.T = q; a.st = 'aim'; a.t = 0; a.under = false; } } return; }
  if (a.st === 'lie') { at(...a.spot); if (a.t >= LASH.lie) back(sim, a); return; }
  const lost = !T || T.dead || T.gone || T.down || (a.tk === 'm' && T.seized && T.seized !== a) || (a.tk === 'v' && T.burn > 0) || (a.st !== 'hold' && astray(m, a, T)); if (lost) { back(sim, a); return; }
  if (a.st === 'aim') { const u = clamp(a.t / ARM.aim), [X, , Z] = a.tk === 's' ? a.spot : [T.x, 0, T.z], d = Math.hypot(X - rx, Z - rz) || 1, k = Math.min(d * 0.55, 6); at(rx + ((X - rx) / d) * k, m.y + 3 + 5 * u, rz + ((Z - rz) / d) * k); if (a.t >= ARM.aim) { a.st = 'strike'; a.t = 0; a.spot = a.tk === 's' ? brow(T, rx, rz, a.i) : [T.x, T.y, T.z]; } return; }
  if (a.st === 'strike') { at(...a.spot); if (a.t >= ARM.strike) { if (a.tk === 's') { a.st = 'lie'; a.t = 0; lash(sim, m, a); return; } const near = Math.hypot(T.x - a.spot[0], T.z - a.spot[2]) < (a.tk === 'v' ? 3 : ARM.near); if (!near || !grab(sim, m, a)) { sim.emit('slap', { x: a.spot[0], y: a.spot[1] + 0.2, z: a.spot[2], miss: !near }); back(sim, a); } } return; }
  if (a.tk === 'v') { at(T.x, T.y + 1.4, T.z); return; }
  // he goes up, hangs there for a moment in full view, and then to the mouth
  const M = mawOf(m), [fx, fy, fz] = a.from, d = Math.hypot(fx - rx, fz - rz) || 1, k = clamp(d, 5, 8.5), hx = rx + ((fx - rx) / d) * k, hz = rz + ((fz - rz) / d) * k, hy = m.y + 5.6, s = (x) => x * x * (3 - 2 * x), u = s(clamp((a.t - ARM.wind) / (ARM.lift - ARM.wind))), v = s(clamp((a.t - ARM.lift - 0.7) / (ARM.eat - ARM.lift - 0.7)));
  T.x = lerp(lerp(fx, hx, u), M[0], v); T.y = lerp(lerp(fy, hy, u), M[1] - 0.9, v) + Math.sin(u * Math.PI) * 0.8; T.z = lerp(lerp(fz, hz, u), M[2], v); at(T.x, T.y + 1, T.z, 0.7); if (v > 0.55) m.feed = 0.5; if (a.t >= ARM.eat) { a.T = null; swallow(sim, m, T); back(sim, a); }
}

/** One moment of it. True as long as it stands where it is and feeds: then the common rules for walking are not asked. */
export function kraken(sim, m, dt, spawn) {
  if (!m.arms) grow(sim, m, spawn); const P = m.plan ||= { t: 0, n: 0 }; if (m.feed > 0) m.feed -= dt;
  if (m.y < -1.2 && m.x > coast(m.z) + 2) { m.under = !m.wake; } else if (m.under || !m.wake) { m.under = false; m.wake = true; if (m.x > coast(m.z) - 12) sim.emit('emerge', { x: m.x, z: m.z, r: m.r * 1.6 }); } // nobody sees it before it leaves the water
  for (const a of m.arms) { a.burn = a.gas = 0; a.pain = 0; if (!a.dead) { if (m.burn > 0 && a.st !== 'rest' && !a.scorch) { a.scorch = true; back(sim, a); a.wait = 2.5; } if (!(m.burn > 0)) a.scorch = false; stepArm(sim, m, a, dt); } }
  const gone = m.arms.filter((a) => a.dead).length; if (gone > (m.shorn || 0)) { m.hp -= m.max * ARM.blood * (gone - (m.shorn || 0)); m.shorn = gone; m.pain = 1; if (gone >= ARM.lose || m.hp <= 0) { sim.kill(m, m.last); return true; } }
  P.t -= dt; if (P.t <= 0) { P.t = CROWD.every; const c = crowdOf(sim, m); let now = 0; if (P.at) sim.sb.each(P.at[0], P.at[1], CROWD.r, (s) => { if (free(s) && Math.hypot(s.x - P.at[0], s.z - P.at[1]) < CROWD.r) now++; }); if (c && (now < 2 || c[2] > now * CROWD.stay)) P.at = c; else if (!c) P.at = null; P.n = now; }
  const grip = m.arms.some((a) => !a.dead && a.T && a.tk !== 's' && a.st !== 'rest'), beat = m.arms.some((a) => !a.dead && a.T && a.tk === 's'), busy = grip || beat; m.drag = grip ? DRAG.grip : beat ? DRAG.beat : 1; const d = P.at ? Math.hypot(P.at[0] - m.x, P.at[1] - m.z) : 1e9;
  if (d < 8 || (busy && d < HALT) || held(m, 'v').some((a) => a.st === 'hold')) { m.speed *= 1 - Math.min(1, dt * 5); m.y += (sim.map.height(m.x, m.z) + sill(sim.map, m.x, m.z, 3) - m.y) * Math.min(1, dt * 7); if (m.feed > 0) { if (m.anim !== 'attack') m.animT = 0; m.anim = 'attack'; } else m.anim = 'idle'; if (P.at && d > 2.5) m.yaw = turnTo(m.yaw, Math.atan2(P.at[0] - m.x, P.at[1] - m.z), dt * 0.9); m.atk = 0; return true; }
  return false;
}
/** What it heads for, for the common rules. */
export function seekCrowd(m) { const P = m.plan; if (!P?.at) return false; const T = m.mob ||= { y: 0 }; T.x = P.at[0]; T.z = P.at[1]; m.target = T; m.tk = 'w'; return true; }
/** It is dead: everything falls out of its arms, and they fall with it. */
export function slump(sim, m) { for (const a of m.arms || []) if (!a.dead) { release(sim, a); a.dead = true; a.under = false; a.animT = 0; a.with = m; sim.corpses.push(a); } }
/** An arm has been shot off. */
export function sever(sim, a) { release(sim, a, { hurt: 1 }); const [x, y, z] = rootOf(a.of, a.i, A); sim.emit('sever', { x, y, z, a }); }

/** A man in the coils: he does nothing of his own. */
export function carried(sim, s) { const a = s.seized; if (!a) return false; if (a.dead || a.T !== s || a.of.dead) { s.seized = null; if (!s.dead) s.plunge = 0; return false; } s.vault = null; s.anim = 'hang'; s.speed = 0; s.moving = false; return true; }
/** A vehicle in the coils. True as long as its crew can do nothing with it. */
export function hoisted(sim, v, dt) {
  const C = v.coils; if (C) for (const a of C) if (a.dead || a.T !== v || a.of.dead) C.delete(a); const n = C?.size || 0, up = n >= HOIST.hands && !(v.burn > 0) && !v.dead; if (!n && !(v.lifted > 0)) return false;
  if (up) { if (!(v.lifted > 0)) { v.lifted = 0.01; v.sink = 0; v.lx = v.x; v.lz = v.z; sim.emit('hoist', { x: v.x, y: v.y, z: v.z }); nearest(sim, v.x, v.z, 'hoist', 40); } v.sink = 0; v.lifted = Math.min(HOIST.up, v.lifted + (HOIST.up / HOIST.rise) * dt); if (v.lifted > 1) { sim.hitVehicle(v, v.max * HOIST.crush * dt * (n / HOIST.hands) ** 0.5); if (sim.tick % 14 === 0) sim.emit('squeeze', { x: v.x, y: v.y + 1.3, z: v.z }); } }
  else if (v.lifted > 0) { v.sink = (v.sink || 0) + 9.8 * dt; v.lifted -= v.sink * dt; if (v.lifted <= 0) { const hard = v.sink > 4; v.lifted = 0; v.sink = 0; if (hard) { sim.emit('slam', { x: v.x, y: v.y, z: v.z, r: 2.4 }); if (!v.dead) sim.hitVehicle(v, v.max * HOIST.fall); } } }
  const g = sim.map.height(v.x, v.z); v.path = null; v.speed = 0; v.hold = true; v.target = null; v.fireT = Math.max(v.fireT, 0.6); if (v.lifted > 0) { v.y = g + v.lifted + 0.15; const k = v.lifted / HOIST.up, t = sim.t * 1.7 + v.id; v.tx = Math.sin(t) * 0.16 * k; v.tz = Math.sin(t * 0.77 + 1) * 0.2 * k; } return n > 0 || v.lifted > 0;
}
