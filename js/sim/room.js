// A bunker is hollow: a floor, four walls and a roof, one door at the back and one wide gap in front to fire out of.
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
};
/** Places high up that a man can stand on: their height, how far he can walk on them, and where he comes down. */
export const DECK = {
  tower: { y: 8.6, x: [-1.2, 1.2], z: [-1.2, 0.9], foot: [0, -3.2] },
  flaktower: { y: 3.4, x: [-2.2, 2.2], z: [-2.2, 2.2], foot: [-1.5, -4.2] },
  hq: { y: 4.05, x: [3.2, 8], z: [-6, 5.8], foot: [5.6, 11] },
};
export const roomOf = (s) => (s && !s.dead && s.built >= 1 ? ROOM[s.k] : null) || null;
/** A point of the map in the frame of a work. */
export const into = (s, x, z) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z; return [dx * c - dz * n, dx * n + dz * c]; };
/** The bunker whose room, or doorway, this place is in. */
export function roomAt(sim, x, z) {
  for (const s of sim.structs) { const R = roomOf(s); if (!R || Math.abs(s.x - x) > 4.2 || Math.abs(s.z - z) > 4.2) continue; const [a, b] = into(s, x, z); if (Math.abs(a) < R.x && b > R.back && b < R.front) return s; if (a > R.door.x0 && a < R.door.x1 && b > R.outBack - 0.1 && b <= R.back) return s; } return null;
}
/** Is there concrete within r of this place? The door opens by itself to whoever comes up to it. */
export function inWall(s, x, z, r) {
  const R = roomOf(s); if (!R) return false; const [a, b] = into(s, x, z), D = R.door;
  const box = (x0, x1, z0, z1) => { const p = a - Math.max(x0, Math.min(x1, a)), q = b - Math.max(z0, Math.min(z1, b)); return p * p + q * q < r * r; };
  return box(-R.outX, -R.x, R.outBack, R.outFront) || box(R.x, R.outX, R.outBack, R.outFront) || box(-R.x, R.x, R.front, R.outFront) || box(-R.x, D.x0, R.outBack, R.back) || box(D.x1, R.x, R.outBack, R.back);
}
/**
 * A straight line that begins inside the room: how far along it (0 to 1) it strikes the inside of a wall, or 2 when it
 * leaves through the gap or the open door. undefined when it does not begin in there.
 */
export function outOf(s, x0, y0, z0, x1, y1, z1) {
  const R = roomOf(s); if (!R) return undefined; const [a, b] = into(s, x0, z0); if (Math.abs(a) > R.x || b < R.outBack || b > R.outFront) return undefined;
  const [c, d] = into(s, x1, z1), u = c - a, v = d - b, w = y1 - y0, h = y0 - s.y, G = R.gap, D = R.door; let t = 2;
  if (u) t = Math.min(t, ((u > 0 ? R.x : -R.x) - a) / u); if (v) t = Math.min(t, ((v > 0 ? Math.max(b, R.front) : Math.min(b, R.back)) - b) / v); if (w) t = Math.min(t, Math.max(0, ((w > 0 ? R.roof : R.floor) - h) / w)); if (t >= 1) return 2;
  const p = a + u * t, y = h + w * t; if (v > 0 && Math.abs(b + v * t - Math.max(b, R.front)) < 1e-6) { // the front wall: through the gap, and clear of its flared sides
    if (Math.abs(p) > G.x || y < G.sill || y > G.head) return t; const e = (R.outFront - b) / v, q = a + u * e, k = h + w * e; return e >= 1 || (Math.abs(q) < G.wide && k > G.lip && k < G.head + 0.1) ? 2 : t + (e - t) * 0.5;
  }
  if (v < 0 && s.ajar > 0 && p > D.x0 && p < D.x1 && y < D.head) return 2; return t;
}
/** The way in: up to the door, over the threshold, and along the back wall when his place is on the other side. */
export const wayIn = (s, x, z) => { const D = ROOM[s.k].door, m = (D.x0 + D.x1) / 2, [a] = into(s, x, z); return [...out(s, m, -3.75), ...out(s, m, -1.65), ...(a < -0.5 ? out(s, -1.0, -1.45) : [])]; };
/** Is he within r of the threshold? */
export const atDoor = (s, o, r) => { const R = roomOf(s); if (!R) return false; const [x, z] = out(s, (R.door.x0 + R.door.x1) / 2, (R.outBack + R.back) / 2); return Math.hypot(o.x - x, o.z - z) < r; };
/** The doors swing open for whoever is near them and shut again behind him. */
export function stepDoors(sim, dt) {
  for (const s of sim.structs) { const R = roomOf(s); if (!R) continue; const D = R.door, m = (D.x0 + D.x1) / 2, [x, z] = out(s, m, (R.outBack + R.back) / 2); let near = false; sim.sb.each(x, z, 1.7, (o) => { if (!near && !o.dead && (o.moving || o.hero) && Math.hypot(o.x - x, o.z - z) < 1.5) near = true; }); s.ajar = Math.max(0, Math.min(1, (s.ajar || 0) + (near ? dt * 3.5 : -dt * 2))); }
}
