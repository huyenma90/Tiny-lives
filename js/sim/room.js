// A bunker is hollow: a floor, four walls and a roof, one door at the back and one wide gap in front to fire out of.
// The empty houses near the command post are hollow too: a door at the back, stairs, three floors, windows to fire out of.
// These are its measures in its own frame (x to the right, z to the front, y from the ground it stands on), shared by
// the rules, which stop men and bullets at the walls, and by the picture (view/kit.js), which pours the concrete.
const out = (s, a, b) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + a * c + b * n, s.z - a * n + b * c]; };

export const ROOM = {
  casemate: {
    x: 2.35, back: -2.05, front: 1.45, floor: 0.12, roof: 2.42, // the room inside
    outX: 3.1, outBack: -2.6, outFront: 2.15, // the outer faces
    gap: { x: 1.95, wide: 2.4, sill: 1.1, lip: 0.94, head: 1.98 }, // the gap widens to `wide` on the outside, and its sill falls to `lip`
    door: { x0: 0.72, x1: 1.82, head: 2.1 },
  },
  villa: {
    x: 3.75, back: -3.05, front: 3.05, floor: 0.15, roof: 8.4,
    outX: 4.2, outBack: -3.5, outFront: 3.5,
    levels: [0.15, 2.95, 5.75], // the floors: ground, first, second
    door: { x0: 1.55, x1: 2.55, head: 2.25 },
    win: { w: 0.62, sill: 0.85, head: 2.1 }, // half the width of a window, and its sill and head above the floor
    windows: { front: [-1.9, 1.9], side: [0.9], back: [2.05] }, // where they are along each wall, on every floor (at the back only upstairs)
    stairs: { x0: -2.7, x1: 1.0, z: -2.0 }, // every flight climbs from x0 to x1 along the back wall, behind a rail at z
  },
};
/** Places high up that a man can stand on: their height, how far he can walk on them, and what stands on them or is missing (js/sim/climb.js has the way up). */
export const DECK = {
  tower: { y: 8.6, x: [-1.35, 1.5], z: [-1.25, 1.15], not: [[-0.12, 1.75, -1.7, -0.78], [-1.5, 0.02, -1.7, -0.82], [0.72, 1.75, 0.0, 1.5]] },
  flaktower: { y: 3.4, x: [-2.2, 2.2], z: [-2.4, 2.2], not: [[-0.85, 0.85, -0.75, 0.95]] },
  hq: { y: 4.05, x: [3.2, 8], z: [-6.3, 4.8], not: [[3.7, 6.1, -3.5, -2.5], [5.9, 6.9, 0.5, 1.5]] },
};
/** What a stronger command post has on its right and behind it, in its own frame: solid to everybody. js/view/post.js casts them. */
export const WINGS = [{ x: [8.2, 15.3], z: [-5.9, 0.7], ring: [10.5, -2.6], dish: [13.3, -2.7] }, { x: [-3.0, 4.5], z: [-11.6, -6.4], ring: [-1.2, -9.1], dish: [2.6, -9.2] }], WING_TOP = 2.5;
export const roomOf = (s) => (s && !s.dead && s.built >= 1 ? ROOM[s.k] : null) || null;
/** Which floor of a house is this height on? */
export const levelOf = (s, y) => { const L = ROOM[s.k].levels; if (!L) return 0; let n = 0; for (let i = 1; i < L.length; i++) if (y - s.y > L[i] - 0.6) n = i; return n; };
/** The floor under somebody in a room. In a house it is the one he stands on, or the flight of stairs he is climbing. */
export function floorIn(s, x, z, y) {
  const R = ROOM[s.k], L = R.levels; if (!L) return s.y + R.floor; const [a, b] = into(s, x, z), S = R.stairs, on = b < S.z && a > S.x0 && a < S.x1, t = (a - S.x0) / (S.x1 - S.x0), h = y - s.y + 0.95; let f = on ? L[0] + (L[1] - L[0]) * t : L[0];
  for (let i = 1; i < L.length; i++) { const g = on ? (i + 1 < L.length ? L[i] + (L[i + 1] - L[i]) * t : 1e9) : L[i]; if (g <= h) f = g; } return s.y + f;
}
/** A point of the map in the frame of a work. */
export const into = (s, x, z) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z; return [dx * c - dz * n, dx * n + dz * c]; };
/** The bunker whose room, or doorway, this place is in. */
export function roomAt(sim, x, z) {
  for (const s of sim.structs) { const R = roomOf(s); if (!R || Math.abs(s.x - x) > R.outX + 1.4 || Math.abs(s.z - z) > R.outX + 1.4) continue; const [a, b] = into(s, x, z); if (Math.abs(a) < R.x && b > R.back && b < R.front) return s; if (a > R.door.x0 && a < R.door.x1 && b > R.outBack - 0.1 && b <= R.back) return s; } return null;
}
/** Is there a wall within r of this place? The door opens by itself to whoever comes up to it. */
export function inWall(s, x, z, r, y = s.y) {
  const R = roomOf(s); if (!R) return false; const [a, b] = into(s, x, z), D = R.door;
  const box = (x0, x1, z0, z1) => { const p = a - Math.max(x0, Math.min(x1, a)), q = b - Math.max(z0, Math.min(z1, b)); return p * p + q * q < r * r; };
  if (R.levels) { const S = R.stairs, n = levelOf(s, y); if (n) return !(Math.abs(a) <= R.x - r && b >= R.back + r && b <= R.front - r) || box(S.x0, S.x1, S.z, S.z + 0.06) || (n === R.levels.length - 1 && box(S.x0 - 0.06, S.x0, R.back, S.z)); if (box(S.x0 + 0.2, S.x1, S.z, S.z + 0.06) || box(S.x1, S.x1 + 0.06, R.back, S.z)) return true; }
  return box(-R.outX, -R.x, R.outBack, R.outFront) || box(R.x, R.outX, R.outBack, R.outFront) || box(-R.x, R.x, R.front, R.outFront) || box(-R.x, D.x0, R.outBack, R.back) || box(D.x1, R.x, R.outBack, R.back);
}
/**
 * A straight line that begins inside the room: how far along it (0 to 1) it strikes the inside of a wall, or 2 when it
 * leaves through the gap or the open door. undefined when it does not begin in there.
 */
export function outOf(s, x0, y0, z0, x1, y1, z1) {
  const R = roomOf(s); if (!R) return undefined; const [a, b] = into(s, x0, z0); if (Math.abs(a) > R.x || b < R.outBack || b > R.outFront) return undefined;
  const [c, d] = into(s, x1, z1), u = c - a, v = d - b, w = y1 - y0, h = y0 - s.y, G = R.gap, D = R.door; let t = 2;
  if (R.levels) return outOfHouse(s, R, a, b, h, u, v, w);
  if (u) t = Math.min(t, ((u > 0 ? R.x : -R.x) - a) / u); if (v) t = Math.min(t, ((v > 0 ? Math.max(b, R.front) : Math.min(b, R.back)) - b) / v); if (w) t = Math.min(t, Math.max(0, ((w > 0 ? R.roof : R.floor) - h) / w)); if (t >= 1) return 2;
  const p = a + u * t, y = h + w * t; if (v > 0 && Math.abs(b + v * t - Math.max(b, R.front)) < 1e-6) { // the front wall: through the gap, and clear of its flared sides
    if (Math.abs(p) > G.x || y < G.sill || y > G.head) return t; const e = (R.outFront - b) / v, q = a + u * e, k = h + w * e; return e >= 1 || (Math.abs(q) < G.wide && k > G.lip && k < G.head + 0.1) ? 2 : t + (e - t) * 0.5;
  }
  if (v < 0 && s.ajar > 0 && p > D.x0 && p < D.x1 && y < D.head) return 2; return t;
}
function outOfHouse(s, R, a, b, h, u, v, w) {
  const L = R.levels, n = levelOf(s, s.y + h - 0.7), lo = L[n], up = (L[n + 1] ?? R.roof) - 0.2, W = R.win, D = R.door, tx = u ? ((u > 0 ? R.x : -R.x) - a) / u : 9, tz = v ? ((v > 0 ? R.front : R.back) - b) / v : 9, ty = w ? ((w > 0 ? up : lo) - h) / w : 9, t = Math.max(0, Math.min(tx, tz, ty)); if (t >= 1) return 2; if (ty < tx && ty < tz) return t; // floor or ceiling
  const side = tx < tz, e = side ? ((u > 0 ? R.outX : -R.outX) - a) / u : ((v > 0 ? R.outFront : R.outBack) - b) / v, at = (k) => (side ? b + v * k : a + u * k), hole = (c, half, y0, y1) => Math.abs(at(t) - c) < half && Math.abs(at(e) - c) < half && h + w * t > y0 && h + w * e > y0 - 0.08 && Math.max(h + w * t, h + w * e) < y1;
  if (!side && v < 0 && !n && s.ajar > 0 && hole((D.x0 + D.x1) / 2, (D.x1 - D.x0) / 2, lo, D.head)) return 2; for (const c of side ? R.windows.side : v > 0 ? R.windows.front : n ? R.windows.back : []) if (hole(c, W.w, lo + W.sill, lo + W.head)) return 2; return t;
}
/** In through the door of a house and up the stairs, flight by flight, to the floor with this number. */
function wayUp(s, n) { const R = ROOM[s.k], D = R.door, m = (D.x0 + D.x1) / 2, S = R.stairs, zs = (R.back + S.z) / 2, x0 = (S.x0 - R.x) / 2 - 0.02, P = [...out(s, m, R.outBack - 1.2), ...out(s, m, -2.1)]; for (let i = 0; i < n; i++) P.push(...out(s, i ? S.x1 + 0.4 : 1.2, S.z + 0.65), ...out(s, x0, S.z + 0.6), ...out(s, x0, zs), ...out(s, S.x1 + 0.4, zs)); if (n) P.push(...out(s, S.x1 + 0.4, S.z + 0.65)); return P; }
/** Between the door and a place beside or before the house he goes round the corner, not through it. */
export function corner(s, x, z) { const R = ROOM[s.k], [a, b] = into(s, x, z), u = R.outX + 0.7; return b > R.outBack - 0.7 && Math.abs(a) > R.outX - 0.6 && Math.abs(a) < R.outX + 9 ? out(s, a < 0 ? -u : u, R.outBack - 0.75) : []; }
/** From where he is in a house to one of its floors. Somebody on the stairs first goes to the end of the flight that lies his way. */
export function wayTo(s, x, z, y, to) {
  const R = ROOM[s.k]; if (!R.levels) return []; const S = R.stairs, [a, b] = into(s, x, z), h = y - s.y; if (!(b < S.z && a > S.x0 && a < S.x1)) return wayBetween(s, levelOf(s, y), to);
  let n = 0; for (let i = 1; i < R.levels.length - 1; i++) if (h > R.levels[i] - 0.05) n = i; const zs = (R.back + S.z) / 2, x0 = (S.x0 - R.x) / 2 - 0.02; return to > n ? [...out(s, S.x1 + 0.4, zs), ...out(s, S.x1 + 0.4, S.z + 0.65), ...wayBetween(s, n + 1, to)] : [...out(s, x0, zs), ...out(s, x0, S.z + 0.6), ...wayBetween(s, n, to)];
}
/** From one floor of a house to another. */
function wayBetween(s, from, to) { const P = wayUp(s, Math.max(from, to)), k = 4 + Math.min(from, to) * 8, Q = P.slice(k); if (to > from) return Q; const B = []; for (let i = Q.length - 2; i >= 0; i -= 2) B.push(Q[i], Q[i + 1]); return B; }
/** The way in: up to the door, over the threshold, and along the back wall when his place is on the other side. */
export const wayIn = (s, x, z, y = s.y) => { if (ROOM[s.k].levels) return wayUp(s, levelOf(s, y)); const D = ROOM[s.k].door, m = (D.x0 + D.x1) / 2, [a] = into(s, x, z); return [...out(s, m, -3.75), ...out(s, m, -1.65), ...(a < -0.5 ? out(s, -1.0, -1.45) : [])]; };
/** Is he within r of the threshold? */
export const atDoor = (s, o, r) => { const R = roomOf(s); if (!R) return false; const [x, z] = out(s, (R.door.x0 + R.door.x1) / 2, (R.outBack + R.back) / 2); return Math.hypot(o.x - x, o.z - z) < r; };
/** The doors swing open for whoever is near them and shut again behind him. */
export function stepDoors(sim, dt) {
  for (const s of sim.structs) { const R = roomOf(s); if (!R) continue; const D = R.door, m = (D.x0 + D.x1) / 2, [x, z] = out(s, m, (R.outBack + R.back) / 2); let near = false; sim.sb.each(x, z, 1.7, (o) => { if (!near && !o.dead && (o.moving || o.hero) && Math.hypot(o.x - x, o.z - z) < 1.5) near = true; }); s.ajar = Math.max(0, Math.min(1, (s.ajar || 0) + (near ? dt * 3.5 : -dt * 2))); }
}
