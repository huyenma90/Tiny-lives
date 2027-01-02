// The half-track is a lorry first and a gun second. One man drives it and one stands at its machine gun; without the two of them
// it goes nowhere. The rest are passengers: one beside the driver and six on the benches, or, along the right-hand bench, a
// stretcher with the two men who carry it. Nobody has to order any of this: whoever has a long way to go and sees one standing
// there climbs in, and the driver takes them as near as he dares and comes back for the next.
import { angDiff, clamp, lerp, turnTo } from './util.js';
import { HQ } from './map.js';
import { place } from './sim.js';
import { speak } from './speak.js';
import { danger, tents, SPAN } from './medic.js';
import { bolt } from './mend.js';

const bench = (x, z) => ({ k: 'bench', x, y: 0.73, z, yaw: x > 0 ? -Math.PI / 2 : Math.PI / 2, clip: 'bench' });
/** Every place on board, in the car's own space: x to its left, y above the tracks, z forward. The first two are the crew's. */
export const SEATS = [
  { k: 'drive', x: 0.38, y: 0.45, z: 0.08, yaw: 0, clip: 'drive' }, { k: 'gun', x: -0.02, y: 0.86, z: -0.2, yaw: 0, clip: 'gunner' }, { k: 'front', x: -0.38, y: 0.45, z: 0.08, yaw: 0, clip: 'beside' },
  bench(0.44, -1.07), bench(-0.44, -1.3), bench(0.44, -1.54), bench(-0.44, -1.77), bench(0.44, -2.01), bench(-0.44, -2.22),
];
export const DRIVE = 0, GUN = 1, HANDS = 2, LOAD = SEATS.length - 2;
/** Metres a second on a run, the time to climb in and out, how far a man looks for a lift, and from what distance on he wants one. */
export const FAST = 11; const IN = 1.9, OUT = 1.5, GATE = 0.55, HAIL = 26, FAR = 70, WAIT = 9;
/** Where it waits for passengers: in the yard before the command post, its tail to the door. */
const PARK = [[19, -9], [19, 6], [27, -16], [28, 0]];
const TAIL = -3.75, NEST = { medics: [3, 7], bed: [-0.37, 1, -1.36] };

// --- places on the car ------------------------------------------------------------------------------------------------------
export const worldOf = (v, x, z) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [v.x + x * c + z * s, v.z - x * s + z * c]; };
const localOf = (v, x, z) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = x - v.x, dz = z - v.z; return [dx * c - dz * s, dx * s + dz * c]; };
/** The same, but as the car really stands: on a slope it leans, and everything in its space leans with it. */
export function shipped(v, L) { const a = v.tx || 0, b = v.tz || 0, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), x = L[0] * cb - L[1] * sb, h = L[0] * sb + L[1] * cb, z = h * sa + L[2] * ca, w = worldOf(v, x, z); return [w[0], v.y + h * ca - L[2] * sa, w[1]]; }
function aboardOf(v, X, Y, Z) { const a = v.tx || 0, b = v.tz || 0, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), [x, z] = localOf(v, X, Z), y = Y - v.y, h = y * ca + z * sa; return [x * cb + h * sb, h * cb - x * sb, z * ca - y * sa]; }
/** How high, in the car's space, the ground lies at x, z: whoever stands there stands on the ground, however the car leans. */
function floorAt(sim, v, x, z) { let y = 0; for (let i = 0; i < 4; i++) { const w = shipped(v, [x, y, z]); y += (sim.map.height(w[0], w[2]) - w[1]) / Math.max(0.5, Math.cos(v.tx || 0) * Math.cos(v.tz || 0)); } return y; }
/** Behind the doors he stands on the ground, inside he leans with the car. 0..1, for the picture. */
export const footing = (z) => clamp((z + 3.45) / 0.8);
export const tailOf = (v, i = 0) => worldOf(v, ((i % 3) - 1) * 0.8, TAIL - 0.15 - Math.floor(i / 3) * 0.75);
/** Everybody on board or on his way to it. */
export const riders = (v) => [v.driver, v.gunner, ...(v.men || [])].filter(Boolean);
export const crewOf = (v) => (v.k === 'halftrack' ? [v.driver, v.gunner].filter(Boolean) : v.crew || []);
export const manned = (v) => !!(v.driver?.up && !v.driver.out && v.gunner?.up && !v.gunner.out);
const busy = (v) => riders(v).some((m) => m.climb > 0 || m.out) || (v.team && v.team.st !== 'aboard');
export const seated = (v) => (v.men || []).filter((m) => m.up).length + (v.team ? 2 : 0);

/** A point `u` of the way along a line of points, by length. */
function along(P, u) { let len = 0; const D = []; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); D.push(d); len += d; } let at = clamp(u) * len; for (let i = 0; i < D.length; i++) { if (at <= D[i] || i === D.length - 1) { const k = D[i] ? clamp(at / D[i]) : 1; return [0, 1, 2].map((q) => lerp(P[i][q], P[i + 1][q], k)); } at -= D[i]; } return P[P.length - 1]; }
/** The way in: up over the tail, through the doors, along the aisle, and into the seat. */
const wayUp = (from, S, g) => [from, [0, g, -3.45], [0, 0.34, -3.1], [0, 0.73, -2.62], ...(S.k === 'bench' ? [[0, 0.73, S.z]] : S.k === 'gun' ? [[0, 0.86, -0.9]] : [[S.x * 0.5, 0.73, -2.2], [S.x * 1.25, 0.9, -1.1], [S.x * 1.25, 0.8, -0.45]]), [S.x, S.y, S.z]];
/** Puts him there and returns how far he went. loc0 is where he was a step ago, for the picture. */
function set(v, m, L, yaw) { const o = m.loc || [L[0], L[1], L[2], yaw]; m.loc0 = o; m.loc = [L[0], L[1], L[2], yaw]; [m.x, m.y, m.z] = shipped(v, L); m.yaw = v.yaw + yaw; return Math.hypot(L[0] - o[0], L[1] - o[1], L[2] - o[2]); }

// --- one man ------------------------------------------------------------------------------------------------------------------
function join(sim, v, m, seat) { if (seat === DRIVE) v.driver = m; else if (seat === GUN) v.gunner = m; else (v.men ||= []).push(m); m.ride = v; m.seat = seat; m.climb = 0; m.out = m.up = false; m.at = false; m.goal = m.path = null; m.thinkT = 0; m.rideT = sim.t; }
/** Calls a man to drive or to man the gun. He gives up his post for it. */
export function enlist(sim, v, m, seat) { m.order = null; sim._release(m); m.job = null; m.aid = m.call = null; join(sim, v, m, seat); speak(sim, m, seat === GUN ? 'mount' : 'wheel'); }
/** Takes a passenger. His post waits for him. */
function take(sim, v, m, held = false) { const i = freeSeat(v); if (i < 0) return false; join(sim, v, m, i); m.held = held; if (held) { m.order = null; sim._release(m); m.job = null; } speak(sim, m, 'board'); return true; }
function freeSeat(v) { if (v.team || v.run?.team) return -1; const used = new Set((v.men || []).map((m) => m.seat)); for (let i = HANDS; i < SEATS.length; i++) if (!used.has(i)) return i; return -1; }
/** Off the car at once: thrown out, or called to something else before he was in. */
export function leaveTruck(sim, m) {
  const v = m.ride; if (v.driver === m) v.driver = null; if (v.gunner === m) v.gunner = null; v.men = (v.men || []).filter((o) => o !== m); if (m.up || m.climb > 0) { const i = m.seat ?? (v.team?.b === m ? 7 : 3); [m.x, m.z] = i === GUN ? worldOf(v, 0, -5.4) : worldOf(v, i === DRIVE || (i > 2 && i % 2) ? 2.3 : -2.3, i < 3 ? 1.1 : -0.6 - Math.floor((i - 3) / 2) * 1.6); m.y = sim.map.height(m.x, m.z); }
  m.ride = m.loc = m.loc0 = null; m.up = m.out = m.held = false; m.climb = 0; m.seat = null; m.goal = m.path = null; m.thinkT = 0; if (m.want === 'mount') m.want = 'idle';
}
/** He climbs down by himself as soon as it stands still. */
export function alight(sim, m) { if (!m.up && !(m.climb > 0)) leaveTruck(sim, m); else m.out = true; }

/** One step of a man who belongs to a half-track. True while he is climbing or on board. */
export function stepRider(sim, m, dt) {
  const v = m.ride, S = SEATS[m.seat]; if (v.dead || v.gone) { const was = m.up || m.climb > 0; leaveTruck(sim, m); if (was) { speak(sim, m, 'bailout'); sim.hitMan(m, 45, { blast: 1 }); } return m.dead; }
  const still = () => { m.near = v.near; m.target = null; m.at = false; m.speed = 0; m.want = 'mount'; m.goal = m.path = null; };
  if (!m.up && !(m.climb > 0)) {
    if (m.want === 'ammo') return false; const [tx, tz] = tailOf(v, m.seat), d = Math.hypot(m.x - tx, m.z - tz), here = d < 1.2 || (m.noWay > 1 && Math.hypot(m.x - v.x, m.z - v.z) < 7); if (!here) return false;
    if (v.gate > 0 || v.speed > 0.6) { still(); m.anim = 'idle'; m.y = sim.map.height(m.x, m.z); m.yaw = turnTo(m.yaw, Math.atan2(v.x - m.x, v.z - m.z), dt * 7); return true; } m.climb = 0.001; v.gate = GATE; m.from = aboardOf(v, m.x, m.y, m.z); m.noWay = 0;
  }
  still(); if (m.up && m.out && v.speed < 0.6 && !(v.gate > 0)) { m.up = false; m.climb = 1; v.gate = GATE; const i = m.seat, x = (i % 2 ? 1 : -1) * (0.5 + (i % 3) * 0.55), z = -4.1 - (i % 4) * 0.45; m.from = [x, floorAt(sim, v, x, z), z]; }
  if (m.climb > 0) {
    m.climb += m.out ? -dt / OUT : dt / IN; const u = clamp(m.climb), P = along(wayUp(m.from, S, floorAt(sim, v, 0, -3.45)), u), turn = clamp((u - 0.8) / 0.2); m.phase += set(v, m, P, m.out ? Math.PI * (1 - turn) + S.yaw * turn : S.yaw * turn); m.anim = u > 0.93 && !m.out ? S.clip : 'walk';
    if (!m.out && m.climb >= 1) { m.up = true; m.climb = 0; if (manned(v) && m.seat < HANDS) speak(sim, m, 'crewup'); } else if (m.out && m.climb <= 0) { const { x, z, yaw } = m; leaveTruck(sim, m); m.x = x; m.z = z; m.y = sim.map.height(x, z); m.yaw = yaw; if (v.burn > 0) bolt(sim, m, v); } return true;
  }
  const L = m.slide > 0 ? [0, 1, 2].map((i) => lerp([S.x, S.y, S.z][i], m.from[i], m.slide)) : [S.x, S.y, S.z]; m.slide = Math.max(0, (m.slide || 0) - dt / 0.7); m.phase += set(v, m, L, S.yaw); m.anim = m.slide > 0 ? 'walk' : S.clip; if (m.seat === GUN && !(m.slide > 0)) { m.yaw = v.yaw + v.turret; m.pitch = v.pitch; } return true;
}

// --- the crew -----------------------------------------------------------------------------------------------------------------
/** Every step: who is still there, whether it may move, and the doors at the back. */
export function stepCrew(sim, v, dt) {
  const ok = (m) => m && !m.dead && m.ride === v && !m.hero, gone = (m) => { if (m && m.ride === v && !m.dead) leaveTruck(sim, m); return null; }; if (!ok(v.driver)) v.driver = gone(v.driver); if (!ok(v.gunner)) v.gunner = gone(v.gunner); v.men = (v.men || []).filter((m) => ok(m) || gone(m)); if (v.team && !sim.crews.includes(v.team)) v.team = null;
  if (v.burn > 0) { let first = true; for (const m of riders(v)) { if (m.up || m.climb > 0) { if (first && !v.cried) { v.cried = true; speak(sim, m, 'bailout'); } first = false; m.out = true; } else { leaveTruck(sim, m); bolt(sim, m, v); } } if (v.team && v.team.st !== 'alight') v.team.st = 'alight'; } else v.cried = false; // it burns: everybody out over the tail
  v.gate = Math.max(0, (v.gate || 0) - dt); v.hold = !manned(v) || busy(v) || v.run?.st === 'load' || v.run?.st === 'drop' || v.run?.st === 'stay';
  const open = riders(v).some((m) => m.climb > 0 || m.out || (!m.up && Math.hypot(m.x - v.x, m.z - v.z) < 7)) || (v.team && v.team.st !== 'aboard') || (v.run?.team && v.run.st === 'load'); v.door = clamp((v.door || 0) + (open ? dt : -dt) * 2.2);
  const short = !manned(v) && !v.empty && sim.phase === 'night'; v.lack = short ? (v.lack || 0) + dt : Math.min(0, v.lack || 0); if (v.lack > 14) { v.lack = -25; const n = [v.driver, v.gunner].filter((m) => m?.up).length; sim.emit('nocrew', { x: v.x, z: v.z, n, of: HANDS, k: v.k }); speak(sim, v.driver?.up ? v.driver : v.gunner, 'handless'); }
}
/** Twice a second: whoever is missing is replaced, by a passenger if there is one, or else by the nearest man (find). */
export function fillCrew(sim, v, find) {
  for (const [k, i] of [['driver', DRIVE], ['gunner', GUN]]) { const m = v[k]; if (m) { if (!m.up && !(m.climb > 0) && sim.t - m.rideT > 45) { m.carT = sim.t + 30; leaveTruck(sim, m); } continue; } if (v.empty) continue; const p = v.men.find((o) => o.up && !o.out); if (p) { v.men = v.men.filter((o) => o !== p); p.from = [...p.loc]; p.slide = 1; p.seat = i; v[k] = p; p.held = false; sim._release(p); p.job = null; p.aid = p.order = null; speak(sim, p, i === GUN ? 'mount' : 'wheel'); continue; } const q = find(i); if (q) enlist(sim, v, q, i); }
}
/** The player sends men on board: first whoever is missing from the crew, then passengers, who stay until he has driven them somewhere. */
export function boardTruck(sim, v, men) { let n = 0; v.empty = false; for (const m of men) { if (m.ride === v) continue; const seat = !v.driver ? DRIVE : !v.gunner ? GUN : -1; if (seat < 0 && freeSeat(v) < 0) break; if (m.ride) leaveTruck(sim, m); if (seat >= 0) enlist(sim, v, m, seat); else take(sim, v, m, true); n++; } return n > 0; }

// --- who wants a lift -----------------------------------------------------------------------------------------------------------
const crowd = (sim, x, z, r) => { let n = 0; sim.mb.each(x, z, r, (q) => { if (!q.dead && Math.hypot(q.x - x, q.z - z) < r) n += q.def.hp > 500 ? 5 : 1; }); return n; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const can = (sim, m) => m.goal && !m.ride && !m.hero && !(m.fall > 0) && m.k !== 'medic' && m.k !== 'officer' && m.want !== 'ammo' && !(m.back > 0) && !m.nurse && !m.dodge && !(m.daze > 0) && !m.room && !((m.carT || 0) > sim.t) && m.near > 20;
/** Seconds he saves by riding to that stop and walking the rest. */
function saves(sim, v, m, stop) { const w = m.u.speed * (1 + 0.12 * sim.lvl('boots')), g = [m.goal.x, m.goal.z], me = [m.x, m.z], c = [v.x, v.z]; return (1.2 * dist(me, g)) / w - (dist(me, c) / w + 5 + (1.3 * dist(c, stop)) / FAST + 2.5 + (1.2 * dist(stop, g)) / w); }
/** Where to let them off for a place: a little way behind it, further back if creatures are already there. Null if it is lost. */
function berth(sim, x, z, back = 12) { const dx = HQ.x - x, dz = HQ.z - z, l = Math.hypot(dx, dz) || 1; if (l < 40) back = 0; for (let k = 0; k < 5; k++) { const r = Math.min(back + k * 12, l - 16), q = sim.nav.roomy(x + (dx / l) * Math.max(0, r), z + (dz / l) * Math.max(0, r)); if (crowd(sim, q[0], q[1], 20) < 3) return q; } return null; }
/** Beside a man who lies there or waits for them, and just past him, so that the doors at the back are next to him when it stands. Always on his side of the sea wall. */
function beside(sim, v, s) { const dx = s.x - v.x, dz = s.z - v.z, l = Math.hypot(dx, dz) || 1, X = dx / l, Z = dz / l, T = nearestTent(sim, s.x, s.z); let best = null, bs = 1e9; for (const a of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { /* where the sea wall is right behind him: along it */ const A = X * Math.cos(a) + Z * Math.sin(a), B = Z * Math.cos(a) - X * Math.sin(a); for (const k of [3, -3]) { const q = sim.nav.roomy(s.x + A * 7 + B * k, s.z + B * 7 - A * k), e = Math.hypot(q[0] - s.x, q[1] - s.z), w = e + Math.abs(a) * 2 + (T ? 0.4 * Math.hypot(q[0] - T.x, q[1] - T.z) : 0); /* both sides are as near to him: the one on the way home */ if (e > 5 && e < 13 && w < bs && sim.nav.beside(...q, s.x, s.z) && sim.nav.reach(v.x, v.z, ...q) && crowd(sim, q[0], q[1], 20) < 3) { bs = w; best = q; } } if (best && !(a > 0)) break; } return best || berth(sim, s.x, s.z, 6); }
/** The stop that helps most of the men round about, and who they are. */
function fares(sim, v, fixed = null) {
  const L = []; sim.sb.each(v.x, v.z, HAIL, (m) => { if (can(sim, m) && Math.hypot(m.x - v.x, m.z - v.z) < HAIL && Math.hypot(m.goal.x - v.x, m.goal.z - v.z) > FAR) L.push(m); }); if (!L.length) return null; if (fixed) return { to: fixed, men: L.filter((m) => saves(sim, v, m, fixed) > 2.5) };
  let best = null, bs = 0; const step = Math.max(1, Math.floor(L.length / 8)); for (let i = 0; i < L.length; i += step) { const to = berth(sim, L[i].goal.x, L[i].goal.z); if (!to) continue; const men = L.filter((m) => saves(sim, v, m, to) > 2.5), s = men.reduce((a, m) => a + saves(sim, v, m, to), 0); if (s > bs) { bs = s; best = { to, men }; } } return best;
}
/** In the morning, with hardly anything left to shoot at, the wounded come first: a car goes wherever the medics are, however far. */
const mercy = (sim, v) => sim.phase === 'dawn' && (v.duty || sim.monsters.length < 12) && tents(sim).length > 0;
/** Where a team is heading: to the man who lies there, to the one whose wound they bind, or to the aid station. */
const aimOf = (sim, t, st = t.st) => (st === 'go' ? (t.c?.down ? t.c : null) : st === 'see' ? (t.h && !t.h.dead && !t.h.down ? t.h : null) : nearestTent(sim, t.a.x, t.a.z));
/** Two bearers with a long way before them, who would be quicker by car, and whether to pick them up or to wait for them beside the
 *  man they are running to. By night only those who are close by, or who are carrying somebody already. */
function litter(sim, v) {
  const day = mercy(sim, v); let best = null, bs = day ? 1 : 6; /* by day it has nothing better to do */ for (const t of sim.crews) {
    if (t.lift || t.a.dead || t.b.dead || (t.st !== 'carry' && t.st !== 'go' && !(day && (t.st === 'see' || (t.st === 'home' && !t.look))))) continue; const s = aimOf(sim, t), out = t.st === 'go' || t.st === 'see'; if (!s) continue;
    const u = t.a.u.speed, w = u * (t.on ? 0.66 : 0.95), D = Math.hypot(s.x - t.a.x, s.z - t.a.z), d = Math.hypot(v.x - t.a.x, v.z - t.a.z), c = Math.hypot(s.x - v.x, s.z - v.z), walk = (1.2 * D) / w, come = (1.3 * d) / FAST;
    if (!day) { if (D < 45 || (out && d > 30)) continue; const gain = walk - (come + 9 + (1.3 * c) / FAST + (out ? 4 : 3)); if (gain > bs && danger(sim, t.a.x, t.a.z) < 1.2) { bs = gain; best = { t }; } continue; }
    const T = t.st === 'go' && nearestTent(sim, s.x, s.z), B = T ? Math.hypot(T.x - s.x, T.z - s.z) : 0, back = T ? Math.max(0, (1.2 * B) / (u * 0.66) - 12 - (1.3 * B) / FAST) : 0; // what it saves them on the way home, if it is there when they have lifted him
    const ride = walk - (come + (t.on ? 9 : 6) + (1.3 * Math.max(0, D - w * come)) / FAST + 2.5), meet = back - Math.max(0, (1.3 * c) / FAST - walk - 2.4), gain = Math.max(ride > 3 ? ride + back : 0, meet); if (gain <= bs || danger(sim, t.a.x, t.a.z) > 1.2) continue;
    if (gain > meet) { bs = gain; best = { t, far: d > 30 }; } else { const to = danger(sim, s.x, s.z) < 1.2 && beside(sim, v, s); if (to) { bs = gain; best = { t, to, far: true }; } }
  } return best;
}
const nearestTent = (sim, x, z) => { let b = null, bd = 1e9; for (const s of tents(sim)) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; };

// --- the runs -------------------------------------------------------------------------------------------------------------------
const spent = (sim, v) => { const t = v.run?.team; if (t && t.lift === v && t.st !== 'board' && t.st !== 'aboard' && t.st !== 'alight') t.lift = null; for (const m of [...(v.men || [])]) if (!m.held && !m.up && !(m.climb > 0)) leaveTruck(sim, m); v.run = null; };
/** Called twice a second, before the vehicles move. go(v, x, z) sends one off. */
export function stepTrucks(sim, go) {
  const L = sim.vehicles.filter((v) => v.k === 'halftrack' && !v.dead && !v.gone && !(v.burn > 0)); if (!L.length) return; let duty = L.find((v) => v.duty && !v.order) || L.find((v) => !v.order); for (const v of L) v.duty = v === duty;
  for (const v of L) {
    if (!v.men || v.aside) continue; /* it lets another one through: that is no arrival */ if (v.men.some((m) => m.held) || (v.order && !lent(sim, v))) { if (v.run) spent(sim, v); ordered(sim, v); continue; } const r = v.run; if (r) { r.t += 0.5; run(sim, v, r, go); } if (!v.run || v.run.st === 'home') look(sim, v, go); if (r && !v.run) v.stray = true; if (v.stray && !v.run && !v.duty && !v.aid && !tending(sim, v)) { v.stray = false; v.back = v.order; if (v.home) go(v, ...v.home); }
  }
}
/** When the last creature is dead a car that stands where the player sent it may help with the wounded, and goes back there afterwards. */
const lent = (sim, v) => sim.phase === 'dawn' && sim.clearT > 0 && v.did === v.order && (v.run ? v.run.o === v.order : !v.path || v.back === v.order);
/** There is more of this to come: it stays where it is instead of driving home after every trip. */
const tending = (sim, v) => mercy(sim, v) && sim.crews.some((t) => t.st !== 'wait' && !t.lift) && crowd(sim, v.x, v.z, 14) < 4;
/** Where the player sent it everybody gets off, and those he put on board stay there. */
function ordered(sim, v) { const o = v.order; if (!o || v.did !== o || v.path || v.speed > 0.6) return; let i = 0; for (const m of v.men) if (m.up && !m.out) { if (m.held) { const a = i++ * 2.4, r = 2.4 + i * 0.4; m.order = { x: v.x + Math.sin(a) * r * 1.4, z: v.z + Math.cos(a) * r * 1.4, cx: v.x, cz: v.z }; } m.out = true; } if (v.team?.st === 'aboard') v.team.st = 'alight'; }
function look(sim, v, go) {
  if (!manned(v) || busy(v)) return; if (!v.men.length) { const b = litter(sim, v); if (b) { v.run = { st: b.to ? 'meet' : 'fetch', team: b.t, t: 0, at: null, to: b.to, o: v.order, day: sim.phase === 'dawn' }; b.t.lift = v; v.aid = null; if (b.to) go(v, ...b.to); if (b.far) speak(sim, v.driver, 'aidrun'); return; } }
  if (v.order || tending(sim, v)) return;
  const p = v.duty ? parkOf(sim, v) : null, off = p ? Math.hypot(p[0] - v.x, p[1] - v.z) : 0, f = v.near > 16 && fares(sim, v); if (f && f.men.length > (off > 9 && Math.hypot(v.x - HQ.x, v.z - HQ.z) < 40 ? 2 : 0)) { /* first to the yard, where they come out */ v.run = { st: 'load', to: f.to, t: 0 }; v.path = null; v.aid = null; for (const m of f.men.sort((a, b) => saves(sim, v, b, f.to) - saves(sim, v, a, f.to)).slice(0, LOAD)) take(sim, v, m); return; }
  if (v.run || !v.duty) return; if (off > 7) { v.run = { st: 'home', t: 0, to: p }; v.aid = null; go(v, ...p); if (sim.phase !== 'prep') speak(sim, v.driver, 'fetchmore'); }
}
function parkOf(sim, v) { for (const [x, z] of PARK) { const q = sim.nav.roomy(HQ.x + x, HQ.z + z); if (!sim.vehicles.some((o) => o !== v && !o.dead && Math.hypot(o.x - q[0], o.z - q[1]) < 6.5)) return q; } return [v.x, v.z]; }
function run(sim, v, r, go) {
  const near = r.to ? Math.hypot(r.to[0] - v.x, r.to[1] - v.z) : 99, t = r.team; if (t && (!sim.crews.includes(t) || t.lift !== v)) { v.run = null; return; }
  if (r.st === 'home') { if (near < 4 || (!v.path && v.speed < 0.5 && !v.hold)) v.run = null; return; }
  if (r.st === 'meet') { // on its way to the place where they will lift him
    if (t.st === 'carry') { r.st = 'fetch'; r.to = null; return; } if (!t.c || t.st === 'home' || r.t > 60 || crowd(sim, v.x, v.z, 12) > 5) return spent(sim, v); if (near < 5 || (!v.path && v.speed < 0.6 && !v.hold)) { r.st = 'stay'; r.t = 0; v.path = null; } return;
  }
  if (r.st === 'fetch') {
    if (t.st !== 'carry' && t.st !== 'go' && t.st !== 'guard' && t.st !== 'smoke' && !(r.day && (t.st === 'see' || t.st === 'home' || t.st === 'load'))) return spent(sim, v); const d = Math.hypot(t.a.x - v.x, t.a.z - v.z); if (r.t > 45 || crowd(sim, v.x, v.z, 12) > 5) return spent(sim, v);
    const g = r.day && !t.on && t.st !== 'load' && aimOf(sim, t); if (g) { // they are on the run: it passes them and stops in front, with its doors towards them
      const gx = g.x - t.a.x, gz = g.z - t.a.z, D = Math.hypot(gx, gz) || 1, on = Math.min(D - 6, (t.a.u.speed * 1.2 * d) / FAST + 11), q = [t.a.x + (gx / D) * on + (gz / D) * 2.6, t.a.z + (gz / D) * on - (gx / D) * 2.6], same = (Math.sin(v.yaw) * gx + Math.cos(v.yaw) * gz) / D > 0.2, back = -localOf(v, t.a.x, t.a.z)[1];
      if (same && D > 14 ? back < 3 && !(d < 26 && !v.path && r.t > 2) : d > 13 && !(d < 26 && !v.path && r.t > 2)) { if (!r.at || Math.hypot(r.at[0] - q[0], r.at[1] - q[1]) > 9 || !v.path) { r.at = q; go(v, ...sim.nav.roomy(...q)); } return; }
    }
    if (g || d < 13 || (d < 26 && !v.path && r.t > 2)) { r.st = 'load'; r.t = 0; v.path = null; speak(sim, t.a, 'litter'); return; } if (!r.at || Math.hypot(r.at[0] - t.a.x, r.at[1] - t.a.z) > 9 || !v.path) { r.at = [t.a.x, t.a.z]; go(v, t.a.x, t.a.z); } return;
  }
  if (r.st === 'load') {
    if (t) { if (t.st === 'aboard') { const s = aimOf(sim, t, t.was), to = s && (t.was === 'go' || t.was === 'see' ? (r.day ? beside(sim, v, s) : berth(sim, s.x, s.z, 10)) : sim.nav.roomy(...place(s, 0, 13))); if (!to) { t.st = 'alight'; r.st = 'drop'; return; } r.to = to; r.st = 'go'; r.t = 0; go(v, ...to); speak(sim, v.driver, 'depart'); } else if (t.st !== 'board' && (r.t > 16 || (r.day && (t.st === 'wait' || t.st === 'tend' || t.st === 'take')))) spent(sim, v); return; }
    const more = r.t < WAIT - 2 && fares(sim, v, r.to); if (more) for (const m of more.men) if (!take(sim, v, m)) break; const up = v.men.filter((m) => m.up).length, due = v.men.filter((m) => !m.up).length, full = freeSeat(v) < 0, late = r.t > WAIT; if (!v.men.length) { v.run = null; return; }
    if (late) for (const m of [...v.men]) if (!m.up && !(m.climb > 0)) leaveTruck(sim, m); if (up && (due === 0 || late) && !busy(v) && (full || late || r.t > (sim.queue.length || up < 3 ? 7 : 2.5))) { r.st = 'go'; r.t = 0; go(v, ...r.to); speak(sim, v.driver, 'depart'); } else if (late && !up && !busy(v)) spent(sim, v); return;
  }
  if (r.st === 'go') { const met = v.near < 12 && crowd(sim, v.x + Math.sin(v.yaw) * 9, v.z + Math.cos(v.yaw) * 9, 9) > 5; if (near < 4.5 || met || (!v.path && v.speed < 1 && !v.hold) || r.t > 60) { r.st = 'drop'; r.t = 0; v.path = null; } return; }
  if (r.st === 'drop') { if (v.speed > 0.6) return; if (t) { if (t.st === 'aboard') { t.st = 'alight'; return; } if (t.st !== 'alight') { const out = t.was === 'go'; if (out && t.c && ['go', 'load', 'smoke', 'guard'].includes(t.st)) { r.st = 'stay'; r.t = 0; } else spent(sim, v); } return; } let any = false; for (const m of v.men) if (!m.held) { if (!any && !m.out) speak(sim, v.gunner, 'alight'); any = true; m.out = true; } if (!any) v.run = null; return; }
  if (r.st === 'stay') { // it brought the bearers out: the gunner covers them, and it takes them back
    if (t.st === 'carry') { r.st = 'load'; r.t = 0; speak(sim, t.a, 'litter'); } else if (!t.c || t.st === 'home' || t.st === 'wait' || r.t > (r.day ? 70 : 40) || crowd(sim, v.x, v.z, 9) > 5) spent(sim, v); }
}

// --- the stretcher ----------------------------------------------------------------------------------------------------------------
export const ABOARD = new Set(['board', 'aboard', 'alight']);
/** The nearer of the two stands here when they lift it in, how far through they are when it lies on the bench, how long it all takes. */
const LINE = -4.5, LAID = 0.74, LIFT = 4.6, LOWER = 3.6;
/** Where the bearers of a team have to go now if a car is waiting for them, or null. */
export const liftFor = (t) => { const v = t.lift, r = v?.run; return v && !v.dead && r?.team === t && r.st === 'load' && v.speed < 0.6 && (t.st === 'carry' || t.st === 'go' || (r.day && (t.st === 'see' || t.st === 'home'))) ? worldOf(v, 0, LINE - SPAN) : null; };
/** The team's own step while it gets on, rides, and gets off. Whoever is nearer to the doors goes in first. */
export function stepLift(sim, t, dt) {
  const v = t.lift, { a, b } = t;
  if (!ABOARD.has(t.st)) {
    if (v && (v.dead || v.run?.team !== t)) t.lift = null; const p = liftFor(t); if (!p || Math.hypot(a.x - p[0], a.z - p[1]) > 1.4 || t.apart > SPAN + 1.2) return false; const A = localOf(v, a.x, a.z), B = localOf(v, b.x, b.z); if (Math.max(A[1], B[1]) > -3.3 && v.run.t < 13) return false;
    t.lead = A[1] >= B[1] ? a : b; t.was = t.st; t.st = 'board'; t.ride = 0; v.team = t; for (const [m, L] of [[a, A], [b, B]]) { m.goal = m.path = null; m.ride = v; m.from = [...aboardOf(v, m.x, m.y, m.z), angDiff(v.yaw, m.yaw)]; m.loc = m.loc0 = m.from; } bed(sim, t, v); t.loc0 = t.loc; return true;
  }
  const off = (hurt) => { const lead = t.lead === a ? a : b, last = lead === a ? b : a; for (const [m, z] of [[lead, LINE], [last, LINE - SPAN]]) { [m.x, , m.z] = shipped(v, [0, floorAt(sim, v, 0, z), z]); m.y = sim.map.height(m.x, m.z); m.ride = m.loc = m.loc0 = null; m.up = false; m.climb = 0; } if (lead === a) { t.a = b; t.b = a; t.flip = !t.flip; } /* whoever came out first walks in front */ t.loc = t.lead = null; [t.x, t.z] = worldOf(v, 0, LINE - SPAN / 2); t.yaw = v.yaw + Math.PI; if (v.team === t) v.team = null; t.st = t.was; t.t = 0.3; if (hurt) t.lift = null; };
  if (!v || v.dead || v.gone) { off(true); speak(sim, a, 'bailout'); for (const m of [a, b]) sim.hitMan(m, 40, { blast: 1 }); return true; }
  const k = t.on ? 1 : 1.7; /* an empty stretcher is quickly in and out */ t.ride = clamp(t.ride + (t.st === 'board' ? (dt * k) / LIFT : t.st === 'alight' && v.speed < 0.6 ? (-dt * k) / LOWER : 0)); if (t.st === 'board' && t.ride >= 1) { t.st = 'aboard'; a.up = b.up = true; } if (t.st === 'alight') { a.up = b.up = false; if (t.ride <= SET) { off(false); return true; } } return true;
}
const SET = 0.2, soft = (x) => { const q = clamp(x); return q * q * (3 - 2 * q); };
/** How high a foot stands `z` metres along the middle of the car: on the ground, on the step, on the floor. */
const deck = (sim, v, z) => (z > -2.62 ? 0.73 : z > -3.1 ? lerp(0.34, 0.73, (z + 3.1) / 0.48) : z > -3.45 ? lerp(floorAt(sim, v, 0, -3.45), 0.34, (z + 3.45) / 0.35) : floorAt(sim, v, 0, z));
/** How far along the middle of the car the centre of the stretcher is. */
const reachOf = (t) => lerp(LINE - SPAN / 2, NEST.bed[2], clamp((t.ride - SET) / (LAID - SET)));
/** The stretcher itself, in the car's space: place, turn, and how much its front end is raised. */
function bed(sim, t, v) {
  const { a, b } = t, u = t.ride; t.loc0 = t.loc; if (u < SET && t.st === 'board') { const A = a.loc, B = b.loc; t.loc = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.8, (A[2] + B[2]) / 2, Math.atan2(A[0] - B[0], A[2] - B[2]), Math.atan2(A[1] - B[1], SPAN)]; }
  else { const Z = reachOf(t), f = deck(sim, v, Z + SPAN / 2), r = deck(sim, v, Z - SPAN / 2), k = soft((Z + 2.7) / (NEST.bed[2] + 2.7)), dir = t.lead === a ? 1 : -1; t.loc = [NEST.bed[0] * k, lerp((f + r) / 2 + 0.8, NEST.bed[1], k), Z, dir > 0 ? 0 : Math.PI, dir * Math.atan2(f - r, SPAN) * (1 - k)]; }
  const [x, y, z] = shipped(v, t.loc); t.x = x; t.z = z; t.yaw = v.yaw + t.loc[3]; if (t.on && t.c) { t.c.x = x; t.c.z = z; t.c.yaw = t.yaw; t.c.y = y; }
}
/** One bearer while the car has them. The first backs up the aisle and sits down as the stretcher slides past him, the second follows it in. */
export function stepBearer(sim, m, t, dt) {
  const v = t.lift; if (!v || v.team !== t) return; const lead = m === t.lead, out = t.st === 'alight', S = SEATS[NEST.medics[lead ? 0 : 1]], u = t.ride, line = out ? 1 : soft(u / SET), Z = reachOf(t), z0 = lead ? Math.min(Z + SPAN / 2, S.z) : Z - SPAN / 2, sit = lead ? soft((Z + SPAN / 2 - S.z) / 0.8) : soft((u - LAID) / (1 - LAID));
  let L = [S.x * sit, deck(sim, v, z0), lerp(z0, S.z, sit)], w = (out ? Math.PI * (1 - sit) : 0) + S.yaw * sit; if (line < 1) { const F = m.from; const lx = lerp(F[0], 0, line), lz = lerp(F[2], z0, line); L = [lx, floorAt(sim, v, lx, lz), lz]; w = F[3] * (1 - clamp(line * 1.6)); }
  m.climb = u > 0 && u < 1 ? u : 0; m.near = 99; m.target = null; m.speed = 0; m.goal = m.path = null; m.phase += set(v, m, L, w); m.anim = sit > 0.72 ? 'sit' : lead ? (sit > 0.1 ? 'walk' : 'bearwalk') : u > LAID ? 'walk' : 'bearwalk'; if (m === t.b) bed(sim, t, v); void dt;
}
