// Who comes over the sea on the last morning and where everybody goes: pure numbers, drawn by fleet.js and checked in test/ending.test.mjs.
import { coast } from '../sim/map.js';
import { cellOf } from '../sim/nav.js';
import { lerp, rng } from '../sim/util.js';

export const PI = Math.PI, WEST = -PI / 2, EAST = PI / 2;
/** When: the boats leave the ships, the first of them touch the sand, the last of us stand surrounded and have to choose, the colours over the command post come down, both sides stand face to face, hands go up, it is over, the last ship drops anchor. */
export const SEA = { from: 56, beach: 84, stand: 96, flag: 117.5, meet: 136, yield: 146.5, free: 160, stop: 160 };
/** What flies over the command post: the colours come down, then a bed sheet goes up, as fast as one man can haul. Nothing before that. */
export const colours = (t) => (t < SEA.flag ? null : t < SEA.flag + 6.8 ? { white: false, up: Math.max(0, 1 - (t - SEA.flag) / 6.5) } : { white: true, up: Math.min(1, (t - SEA.flag - 6.8) / 10) });
/** How much farther out the whole fleet still is: at sunrise it is a line of shadows under the sky, and from cut to cut it has come nearer. Before
 *  that, while the last men hold on, it comes up out of the mist at CRUISE metres a second, and whoever looks out to sea then can see it. */
const FAR = 760, CRUISE = 9, away = (t) => (t < SEA.from ? FAR * Math.min(1, (SEA.from - t) / 84) ** 1.25 + Math.max(0, SEA.from - 84 - t) * CRUISE : 0);
/** Length, and how deep the bow-to-stern middle of each model lies in the water (metres the model is let down). */
export const KIND = { battleship: { l: 190, w: 33, dip: 7.5 }, cruiser: { l: 187, w: 20, dip: 7 }, escort: { l: 115, w: 13, dip: 4.3, s: 0.615, of: 'cruiser' }, lst: { l: 100, w: 16, dip: 0 }, liberty: { l: 134, w: 18, dip: 0 }, lcvp: { l: 11, w: 4, dip: 1.02 } };
/** Where a ship is at a moment. The later waves of boats lie off the beach and wait their turn. */
export function shipAt(s, t) { const d = s.v * (Math.min(Math.max(t, SEA.from), SEA.stop) - SEA.beach), x = s.x + Math.sin(s.yaw) * d + away(t); return [s.kind === 'lcvp' ? Math.max(x, s.stop) : x, s.z + Math.cos(s.yaw) * d]; }
/** Do two ships touch, with so many metres of water round them? */
export function touch(a, b, t, room = 0) { const A = KIND[a.kind], B = KIND[b.kind], [x, z] = shipAt(a, t), [u, v] = shipAt(b, t), dx = u - x, dz = v - z; if (Math.hypot(dx, dz) > (A.l + B.l) / 2 + room + 20) return false; const c = Math.abs(Math.cos(a.yaw - b.yaw)), s = Math.abs(Math.sin(a.yaw - b.yaw)), on = (y, P, Q) => { const f = Math.abs(dx * Math.sin(y) + dz * Math.cos(y)), g = Math.abs(dx * Math.cos(y) - dz * Math.sin(y)); return f > (P.l + Q.l * c + Q.w * s) / 2 + room || g > (P.w + Q.w * c + Q.l * s) / 2 + room; }; return !on(a.yaw, A, B) && !on(b.yaw, B, A); }
/** Do their courses ever bring them together? */
function meets(a, b, room) { const side = (s) => Math.abs(Math.cos(s.yaw)) * s.v * 78 + KIND[s.kind].l / 2; if (Math.abs(a.z - b.z) > side(a) + side(b) + room) return false; for (let t = SEA.from; t <= SEA.stop + 3; t += 4) if (touch(a, b, t, room)) return true; return false; }
export const FLOOR = 1.22, SILL = [1.4, 4.84], RAMP = 2.46, SPEED = 5.2, DOWN = 1.1; // inside a boat: height of its floor, the hinge of the ramp, the ramp's length, metres a second, seconds the ramp takes

const lying = {};
/** The ships alone: the same every time, so those seen in the mist are those that come in later. */
export const planShips = (low = false) => (lying[low] ??= planFleet(null, { low }).ships);
export function planFleet(sim, { low = false, seed = 606 } = {}) {
  const R = rng(seed), J = (k) => R.range(-k, k), ships = [], k = low ? 0.55 : 1, put = (kind, count, x0, x1, gap, yaw, o = {}) => { for (let i = 0, tries = 0; i < Math.round(count * k) && tries < count * 40; tries++) { const x = lerp(x0, x1, R() ** (o.near || 1)), z = J(150 + x * 0.78); const n = { kind, x, z, yaw: yaw() + J(o.sway ?? 0.1), v: o.v ?? 3.2, w: R() * 6.28, shade: R(), balloon: R() < (o.balloon || 0) ? R.range(75, 120) : 0 }; if (ships.some((s) => meets(s, n, gap))) continue; ships.push(n); i++; } };
  put('battleship', 4, 1050, 1500, 60, () => (R() < 0.5 ? 0 : PI), { v: 2 }); put('cruiser', 9, 620, 1400, 45, () => (R() < 0.5 ? 0 : PI), { v: 2.5 }); put('escort', 26, 490, 1500, 24, () => (R() < 0.4 ? WEST : R() < 0.5 ? 0 : PI), { v: 3.6, sway: 0.4 });
  put('lst', 66, 430, 1700, 20, () => WEST, { v: 3, balloon: 0.62, near: 1.3 }); put('liberty', 48, 760, 2100, 24, () => WEST, { v: 2.4, balloon: 0.45, sway: 0.3 }); for (let g = 0, tries = 0; g < Math.round(26 * k) && tries < 3000; tries++) { const x = lerp(230, 1300, R() ** 1.5), z = J(130 + x * 0.7), m = 4 + Math.floor(R() * 4), line = Array.from({ length: m }, (_, i) => ({ kind: 'lcvp', x: x + i * 19 + J(3), z: z + J(5) + i * 3, yaw: WEST + J(0.05), v: 4.4, stop: 150 + i * 17 + J(3), w: R() * 6.28, shade: R(), balloon: 0 })); if (line.some((b) => ships.some((s) => meets(s, b, s.kind === 'lcvp' ? 2 : 12)))) continue; ships.push(...line); g++; }
  return sim ? { ships, ...planLanding(sim, { low }) } : { ships };
}
/** Half the room an obstacle on the beach takes up, towards the sea and along it. */
export const HALF = { stake: [0.5, 0.35], ramp: [2.6, 1], gate: [1.9, 1.7] };
/** The boats of the first waves, and for every man his place in the boat, his way over the ramp and where he goes on the sand. */
export function planLanding(sim, { low = false, seed = 607 } = {}) {
  const R = rng(seed), J = (k) => R.range(-k, k), map = sim.map, nav = sim.nav, boats = [], men = [], taken = new Set(), key = (x, z) => `${Math.round(x / 2.1)},${Math.round(z / 2.1)}`, posts = map.statics.filter((p) => HALF[p.k]), clear = (x, z, r) => !posts.some((p) => Math.abs(p.x - x) < HALF[p.k][0] + r && Math.abs(p.z - z) < HALF[p.k][1] + r), cars = sim.vehicles, free = (x, z) => clear(x, z, 0.35) && !cars.some((v) => Math.abs(v.x - x) < 4.2 && Math.abs(v.z - z) < 4.2) && (map.height(x, z) < 0 || (map.slope(x, z) < 0.62 && !nav.solid[cellOf(x, z)] && !nav.near(x, z)));
  const lane = (x, z) => { for (let u = -9; u < 36; u += 1.5) if (!clear(x + u, z, u < -2 ? 1 : 2.1)) return false; return !boats.some((b) => Math.abs(b.z - z) < 5); }; // no stake in the way of a boat, from the open water to where its ramp comes down
  for (let w = 0; w < 2; w++) for (let i = -11; i <= 11; i++) { if (low && i % 2) continue; const z0 = i * 11.5 + (w ? 5.7 : 0), keel = (z) => { let x = coast(z) + 82; while (map.height(x, z) > -0.62 && x < coast(z) + 130) x += 0.5; return x; }; let z = z0, x = 0, ok = false; for (let t = 0; t < 24 && !ok; t++) { z = z0 + J(1 + t * 0.25); x = keel(z); ok = lane(x, z); } if (!ok) continue;
    const b = { x: x + 5.5, z, tl: SEA.beach + (w ? 9.5 : 0) + R.range(0, 4.5), yaw: WEST + J(0.05), shade: R(), w: R() * 6.28 }; b.y = map.height(x, z) - 0.72; boats.push(b); // his keel sits on the sand
    for (let m = 0; m < 12; m++) { const side = m % 2 ? 0.52 : -0.52, row = Math.floor(m / 2), dx = b.x - 4.84 - RAMP; let gx = dx, gz = z + side; for (let t = 0, done = false; t < 40 && !done; t++) { const tx = coast(z) + (R() < 0.45 ? R.range(44, 66) : R.range(14, 40)), tz = z + side * 5 + J(8 + t * 0.4), N = Math.ceil(Math.hypot(tx - dx, tz - z) / 0.6); let a = dx, c = z + side; done = true; for (let s = 1; s <= N; s++) { const u = lerp(dx, tx, s / N), v = lerp(z + side, tz, s / N); if (!free(u, v)) { done = false; break; } a = u; c = v; } if (a < gx) { gx = a; gz = c; } } for (let t = 0; taken.has(key(gx, gz)) && t < 14; t++) gx += 1.1; taken.add(key(gx, gz));
      men.push({ b, side, at: 3.6 - row * 1.15, off: row * 0.72 + (m % 2) * 0.3 + R.range(0.1, 0.35), v: R.range(3.0, 3.7), gx, gz, end: R() < 0.72 ? 'kneel' : 'idle', shade: R(), sway: R() * 6.28, face: null }); } }
  return { boats, men };
}
/** Where both sides can meet: the widest stretch of open, level sand, between the craters and whatever this commander has built on his beach. The nearer to the wall and the middle, the better. */
function openSand(sim, ok) {
  let best = [0, 9], top = -1; for (let z = -96; z <= 96; z += 4) for (let u = 7; u <= 46; u += 3) { let s = 0; for (let a = -1; a <= 11; a += 2) for (let b = -15; b <= 15; b += 2.5) if (ok(coast(z + b) + u + a, z + b)) s += sim.map.slope(coast(z + b) + u + a, z + b) < 0.16 ? 1 : 0.45; s -= Math.abs(z) * 0.05 + u * 0.12; if (s > top) { top = s; best = [z, u]; } } return best;
}
/** Who of our own men stands in front of the wall at the end, where his weapon lies, and who comes up to them. */
export function planMeeting(sim, busy = []) {
  const R = rng(99), J = (k) => R.range(-k, k), map = sim.map, nav = sim.nav, ok = (x, z) => !nav.solid[cellOf(x, z)] && !nav.near(x, z) && map.slope(x, z) < 0.4 && !sim.vehicles.some((c) => Math.hypot(c.x - x, c.z - z) < 4.5), [mid, u] = openSand(sim, ok), ours = sim.soldiers.filter((m) => !m.dead && !m.ride && !m.inside && !m.fall && !busy.includes(m) && ['rifle', 'smg', 'sniper'].includes(m.k)).sort((a, b) => Math.hypot(a.x - coast(a.z), a.z) - Math.hypot(b.x - coast(b.z), b.z)), roles = new Map(), guns = [], guests = [];
  const spot = (x, z) => { for (let i = 0; i < 14; i++) { const a = x + J(i * 0.35), b = z + J(i * 0.35); if (ok(a, b) && ![...roles.values(), ...guests].some((o) => Math.hypot((o.gx ?? o.x) - a, (o.gz ?? o.z) - b) < 1.15)) return [a, b]; } return null; };
  for (let i = 0; i < 17 && ours.length; i++) { const z = mid + (i - 8) * 1.85 + J(0.35), at = spot(coast(z) + u + J(0.9) + (i % 3) * 0.7, z); if (!at) continue; const m = ours.shift(), [x, zz] = at; roles.set(m, { x, z: zz, yaw: EAST + J(0.3), up: SEA.yield + Math.abs(i - 8) * 0.18 + R.range(0, 1.5), rest: R() < 0.5 ? 'squat' : 'stand', shade: m.shade }); guns.push({ k: m.arm.d.model, x: x + 0.95 + J(0.15), z: zz + J(0.25), a: J(1.5), flip: R() < 0.5 ? 1 : -1 }); }
  const first = ours.shift(), lead = first && (spot(coast(mid) + u + 3, mid) || spot(coast(mid) + u + 2.6, mid + 2)); if (lead) roles.set(first, { x: lead[0], z: lead[1], yaw: EAST, flag: true, up: Infinity, rest: 'banner', shade: first.shade }); // one goes ahead of them with a white sheet on a staff
  for (let i = 0; i < 26; i++) { const back = i % 2, z = mid + (i - 12.5) * 1.3 + J(0.5), at = lead && Math.abs(z - lead[1]) < 1.9 ? null : spot(coast(z) + u + 6.5 + back * 3 + J(1.1), z); if (!at) continue; /* nobody stands between the white flag and the sea */ const [gx, gz] = at; guests.push({ gx, gz, x: gx + 13 + R.range(0, 5), z: gz + J(2.5), t0: SEA.meet + R.range(-2, 2.2), yaw: WEST + J(0.25), end: R() < 0.3 && back ? 'kneel' : 'idle', rest: R() < 0.3 ? 'cheer' : R() < 0.3 ? 'kneel' : 'idle', shade: R(), sway: R() * 6.28 }); }
  return { roles, guns, guests, place: { x: coast(mid) + u, y: map.height(coast(mid) + u, mid), z: mid } };
}
