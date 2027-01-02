// What a round strikes on our own side: the works, the guns and the vehicles, in the shape they are drawn in (js/sim/shapes.js).
// The big walls a man can stand behind, houses and bunkers, are told by Sim.wallAt; this is for everything one can look over, under or through.
import { SHAPES } from './shapes.js';
import { place } from './sim.js';
import { rise } from './lay.js';

/** What each work is put together from: a shape and where it stands in the work. Barbed wire is not here: a round flies through it. */
const MADE = {
  bags: [['bags', 0, 0, 0]], hedgehog: [['hedgehog', 0, 0, 0]], teeth: [['teeth', 0, 0, 0]], foxhole: [['@foxhole', 0, 0, 0]], trench: [['@trench', 0, 0, 0]], nest: [['@nest', 0, 0, 0]],
  mortarpit: [['@pit', 0, 0, 0], ['mortar', 0, 0.04, 0.12]], pak40: [['pak40', 0, 0, 0.3], ['@bagline', 0, 0, 2.6]], flak88: [['@gunpit', 0, 0, 0], ['flak88', 0, 0, 0]], flaktower: [['@flaktower', 0, 0, 0], ['flak38', 0, 3.76, 0.14]], nebel: [['@nebelpit', 0, 0, 0], ['@nebel', 0, 0, 0.35]],
  tower: [['tower', 0, 0, 0]], searchlight: [['searchlight', 0, 0, 0.4]], lamp: [['lamp', 0, 0, 0]], dump: [['@dump', 0, 0, 0]], aid: [['@aid', 0, 0, 0]], workshop: [['@workshop', 0, 0, 0]], hangar: [['@hangar', 0, 0, 0]],
};
/** What stands on the map from the start: the sea wall, the obstacles on the beach, stores. */
const STAND = { wall: '@wall', stake: '@stake', ramp: '@ramp', gate: '@gate', barrel: '@barrel', crate: 'crate' };
/** Too thin to stop a jet of burning fuel, which closes again behind them. */
export const THIN = new Set(['hedgehog', 'lamp', 'searchlight', 'tower', 'stake', 'ramp', 'gate']);
/** Of these, what follows every bump of the ground it lies on, as HUGS in js/view/battle.js. */
const HUGS = new Set(['bags', '@bagline', '@gunpit', '@nebelpit', '@dump', 'teeth']);
/** Is this kind of work told by its shape, and not by a plain box? */
export const shaped = (k) => !!MADE[k];

const open = new Map();
function grid(part) {
  if (!part) return null; const [lo, n, txt] = part, s = atob(txt), g = new Uint8Array(n[0] * n[1] * n[2]); let i = 0, on = 0, run = 0, k = 0;
  for (let j = 0; j < s.length; j++) { const c = s.charCodeAt(j); run |= (c & 127) << k; if (c > 127) { k += 7; continue; } if (on) g.fill(1, i, i + run); i += run; on ^= 1; run = k = 0; } return { lo, n, g };
}
function shape(name) { let q = open.get(name); if (!q) { const s = SHAPES[name], B = grid(s.body), T = grid(s.turn), ends = (P, k, side) => (P ? (side ? P.lo[k] + P.n[k] : P.lo[k]) * s.cell : 0); q = { cell: s.cell, of: s.of, piv: s.piv, B, T, top: Math.max(ends(B, 1, 1), ends(T, 1, 1)), r: Math.max(...[B, T].filter(Boolean).map((P) => Math.hypot(Math.max(-ends(P, 0, 0), ends(P, 0, 1)), Math.max(-ends(P, 2, 0), ends(P, 2, 1))))) + (s.piv ? Math.hypot(...s.piv) : 0) }; open.set(name, q); } return q; }
const full = (P, c, x, y, z) => { const i = Math.floor(x / c) - P.lo[0], j = Math.floor(y / c) - P.lo[1], k = Math.floor(z / c) - P.lo[2]; return i >= 0 && j >= 0 && k >= 0 && i < P.n[0] && j < P.n[1] && k < P.n[2] && P.g[(j * P.n[2] + k) * P.n[0] + i] === 1; };
/** Is this point, in the frame of the thing itself, inside it? `turret`: how far what stands on it is turned. */
function within(S, x, y, z, turret) { if (S.B && full(S.B, S.cell, x, y, z)) return true; if (!S.T) return false; const c = Math.cos(turret), s = Math.sin(turret), a = x - S.piv[0], b = z - S.piv[1]; return full(S.T, S.cell, a * c - b * s, y, a * s + b * c); }

/** From the map into the frame of a thing that is turned by yaw and leans by tx and tz, in that order, as the picture turns it. */
function frame(yaw, tx = 0, tz = 0) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(tx), d = Math.sin(tx), e = Math.cos(tz), f = Math.sin(tz), m = [a * e + b * d * f, c * f, -b * e + a * d * f, -a * f + b * d * e, c * e, b * f + a * d * e, b * c, -d, a * c];
  return (x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
}
const stood = new WeakMap();
/** The same things with their frames worked out, once for each map. */
function standing(map) { let L = stood.get(map); if (!L) { L = map.statics.filter((s) => STAND[s.k]).map((s) => ({ s, name: STAND[s.k], turn: frame(s.yaw || 0, s.tx || 0, s.tz || 0) })); stood.set(map, L); } return L; }
const NEAR = 0.9; // whoever stands in a work of his own does not hit the edge he leans on

/** The first of our own things on a line from (ox, oy, oz) in the direction (dx, dy, dz), of length 1, up to `far` metres: { d, of, by } or null.
 *  `past`: the first metres do not count, for a line that begins at a camera behind the man who fires. `thin`: kinds of things that do not stop it. `own`: nor does the tank he stands in. */
export function strike(sim, ox, oy, oz, dx, dy, dz, far, past = 0, thin = null, own = null) {
  let hit = null, best = far; const mx = ox + dx * past, mz = oz + dz * past;
  const test = (name, x, y, z, turn, turret, by, { s = null, lx = 0, lz = 0, tall = 1, from = past, big = 1 } = {}) => {
    const S = shape(name), ex = x - ox, ey = y + S.top * big / 2 - oy, ez = z - oz, R = Math.hypot(S.r, S.top / 2) * big + 0.4, mid = ex * dx + ey * dy + ez * dz, off = ex * ex + ey * ey + ez * ez - mid * mid; if (off > R * R || mid + R < 0 || mid - R > best) return;
    const half = Math.sqrt(R * R - off), [a, b, c] = turn(ox - x, oy - y, oz - z), [u, v, w] = turn(dx, dy, dz), step = S.cell * 0.5, end = Math.min(best, mid + half), lid = S.top * tall + 0.01; let t = Math.max(from, mid - half, 0);
    for (; t < end; t += step) { const px = a + u * t, pz = c + w * t; let py = b + v * t; if (s?.lay && HUGS.has(name)) { if (Math.abs(px) > S.r || Math.abs(pz) > S.r) continue; py = oy + dy * t - sim.map.height(ox + dx * t, oz + dz * t); } else if (s?.lay) py -= rise(s, lx + px, lz + pz) - rise(s, lx, lz); if (py < 0 || py > lid * big || !within(S, px / big, py / big, pz / big, turret)) continue; best = t; hit = { d: t + S.cell * 0.3, of: S.of, by }; return; }
  };
  for (const v of sim.vehicles) if (!v.gone && v !== own && SHAPES[v.k]) test(v.k, v.x, v.y, v.z, frame(v.yaw, v.tx, v.tz), v.turret || 0, v);
  for (const { s, name, turn } of standing(sim.map)) if (!thin?.has(s.k)) test(name, s.x, s.y, s.z, turn, 0, s, { big: s.s || 1 });
  for (const s of sim.structs) { const L = MADE[s.k]; if (!L || s.dead || !(s.built > 0.1) || thin?.has(s.k)) continue; const from = past + (s.def.posts && Math.hypot(s.x - mx, s.z - mz) < Math.hypot(...s.def.box) ? NEAR : 0); for (const [n, lx, ly, lz] of L) { const [x, z] = place(s, lx, lz); test(n, x, s.y + ly + rise(s, lx, lz), z, frame(s.yaw), s.turret || 0, s, { s, lx, lz, tall: s.built, from }); } }
  return hit;
}
/** What stands in the way of a man on foot: from the knee, over which he steps, to above his head. */
const KNEE = 0.45, HEAD = 1.7;
const column = (P, c, x, z) => { if (!P) return 0; const i = Math.floor(x / c) - P.lo[0], k = Math.floor(z / c) - P.lo[2]; if (i < 0 || k < 0 || i >= P.n[0] || k >= P.n[2]) return 0; for (let j = Math.min(P.n[1], Math.ceil(HEAD / c) - P.lo[1]) - 1; j >= 0; j--) if (P.g[(j * P.n[2] + k) * P.n[0] + i]) { const y = (P.lo[1] + j + 1) * c; return y > KNEE ? y : 0; } return 0; };
/** How high a work stands at a place in its own frame, as far as it is in a man's way; `r` is how far it reaches. The barrel of the anti-tank gun hardly turns and counts as well. */
export function bars(k) { const L = (MADE[k] || []).filter(([n]) => n !== 'mortar' && n !== 'flak38').map(([n, x, , z]) => [shape(n), x, z]), f = (x, z) => { let h = 0; for (const [S, a, b] of L) { h = Math.max(h, column(S.B, S.cell, x - a, z - b)); if (k === 'pak40') h = Math.max(h, S.T ? column(S.T, S.cell, x - a - S.piv[0], z - b - S.piv[1]) : 0); } return h; }; f.r = Math.max(0, ...L.map(([S, a, b]) => S.r + Math.hypot(a, b))); return f; }
/** The same for what stands on the map from the start, seen from above with its turn and its lean: [{ s, r, top(x, z) }]. */
export const stays = (map) => standing(map).map(({ s, name, turn }) => { const S = shape(name), big = s.s || 1, low = map.height(s.x, s.z) - s.y; return { s, r: S.r * big + 0.3, top: (x, z) => { for (let y = HEAD - 0.1; y > KNEE; y -= 0.12) { const [a, b, c] = turn(x, y + low, z); if (within(S, a / big, b / big, c / big, 0)) return y; } return 0; } }; });
/** Does a man of half-width r at this place stand in a vehicle? */
export const inCar = (sim, x, z, r) => sim.vehicles.some((v) => { if (v.gone || !v.u?.box || Math.abs(v.x - x) > 6 || Math.abs(v.z - z) > 6) return false; const c = Math.cos(v.yaw), s = Math.sin(v.yaw), a = x - v.x, b = z - v.z; return Math.abs(a * c - b * s) < v.u.box[0] + r && Math.abs(a * s + b * c) < v.u.box[1] + r; });

/** The fixed parts of a gun's work, without the gun: what its barrel has to look over. */
const edge = (k) => MADE[k].filter(([n]) => !SHAPES[n].turn && n !== 'mortar');
/** Does the straight line from a to b go through the bags or the concrete of this work itself? */
export function through(sim, s, a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, far = Math.min(l, 9), turn = frame(s.yaw); for (const [n, lx, ly, lz] of edge(s.k)) { const S = shape(n), [x, z] = place(s, lx, lz), y = s.y + ly + rise(s, lx, lz), p = turn(a[0] - x, a[1] - y, a[2] - z), d = turn(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let t = 0; t < far; t += S.cell * 0.5) { const k = t / l, px = p[0] + d[0] * k, pz = p[2] + d[2] * k, py = HUGS.has(n) ? a[1] + (b[1] - a[1]) * k - sim.map.height(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k) : p[1] + d[1] * k - (rise(s, lx + px, lz + pz) - rise(s, lx, lz)); if (S.B && full(S.B, S.cell, px, py, pz)) return true; } } return false;
}
/** How high the rim of a work stands all round: for each of `n` directions, counted from straight ahead to the left, the steepest line up from a pivot
 *  at height `up`, `on` metres in front of the middle, that touches it. What lies nearer than `from` metres is under the gun and does not count. */
export function rim(k, up, on, n, from) {
  const L = new Float32Array(n).fill(-9); for (const [name, lx, ly, lz] of edge(k)) { const S = shape(name), P = S.B, c = S.cell; if (!P) continue; for (let q = 0; q < P.n[2]; q++) for (let i = 0; i < P.n[0]; i++) { let j = P.n[1] - 1; while (j >= 0 && !P.g[(j * P.n[2] + q) * P.n[0] + i]) j--; if (j < 0) continue; const x = (P.lo[0] + i + 0.5) * c + lx, z = (P.lo[2] + q + 0.5) * c + lz - on, r = Math.hypot(x, z); if (r < from) continue; const w = Math.atan2(x, z), half = Math.atan2(c * 0.75, r), t = ((P.lo[1] + j + 1) * c + ly - up) / r; for (let e = Math.floor(((w - half) / (2 * Math.PI)) * n); e <= Math.floor(((w + half) / (2 * Math.PI)) * n); e++) { const g = ((e % n) + n) % n; if (t > L[g]) L[g] = t; } } } return L;
}
