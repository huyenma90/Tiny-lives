// Where the camera of a film may stand. A shot is written for a beach with nothing on it, but by the time it is shown there may be a bunker, a tank or a
// hedge there, and a camera inside a wall shows the inside of a wall. So every shot is tried out first, and moved a little if something is in its way.
// Pure numbers, checked in test/lens.test.mjs.
import { strike } from '../sim/solid.js';
import { screens } from '../sim/sight.js';
import { LIMIT } from './outland.js';
import { clamp, lerp } from '../sim/util.js';

/** Where the eye is for a place [x, z, distance, yaw, tilt, lift], and what it looks at. `base`: height of the ground there. The same sums as in Rig.update (stage.js). */
export function eye([x, z, dist, yaw, tilt, lift = 0], base, free = false) {
  const up = free ? 0 : base + lerp(1.1, 0, clamp(dist / 60)), sy = Math.sin(yaw), cy = Math.cos(yaw), room = Math.min(cy > 0 ? (z + LIMIT.z) / Math.max(1e-3, cy) : (LIMIT.z - z) / Math.max(1e-3, -cy), sy > 0 ? (x - LIMIT.x0) / Math.max(1e-3, sy) : (LIMIT.x1 - x) / Math.max(1e-3, -sy)), f = free ? Math.cos(tilt) * dist : Math.min(Math.cos(tilt) * dist, Math.max(2, room)), h = free ? Math.sin(tilt) * dist : Math.sqrt(Math.max(0, dist * dist - f * f)) * (Math.sign(Math.sin(tilt)) || 1);
  return { p: [x - sy * f, up + lift + h, z - cy * f], l: [x, up + lift, z] };
}
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7], [0, -1, 0]], ROOM = 1.3;
/** How badly this view is spoilt, 0 if not at all: something round the eye itself, something large right in front of it, or something between it and what it looks at. */
export function spoilt(sim, { p: [x, y, z], l }, { near = 1 } = {}) {
  const map = sim.map, g = map.height(x, z); let bad = y < g + 0.3 ? 100 : 0;
  for (const b of sim.tall) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) + Math.abs(dz) > b.r * 1.5 + 4 || y > b.top + 0.8) continue; const u = Math.abs(dx * b.c - dz * b.s), w = Math.abs(dx * b.s + dz * b.c); if (u < b.hw + ROOM && w < b.hd + ROOM) bad += 100; }
  for (const s of screens(map)) if (Math.hypot(s.x - x, s.z - z) < s.r + 0.9 && y > s.lo - 0.4 && y < s.hi + 0.5) { bad += 80; break; }
  for (const [a, b, c] of DIRS) if (strike(sim, x, y, z, a, b, c, b ? 0.5 : ROOM)) { bad += 60; break; }
  const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, L = Math.hypot(dx, dy, dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L, F = Math.hypot(ux, uz) || 1;
  // what stands so close before the lens that it covers a good part of the picture
  const reach = Math.min(5 * near, L * 0.4); for (const a of [-0.42, -0.21, 0, 0.21, 0.42]) for (const e of [-0.12, 0.12]) { const c = Math.cos(a), s = Math.sin(a), vx = ux * c + uz * s, vz = uz * c - ux * s, vy = uy + e * F, n = Math.hypot(vx, vy, vz); if (strike(sim, x, y, z, vx / n, vy / n, vz / n, reach) || sim.wallAt(x, y, z, x + (vx / n) * reach, y + (vy / n) * reach, z + (vz / n) * reach) < 1) bad += 7; }
  // and what hides the very thing the shot is about: the ground, a house, a tree, the sea wall
  for (let d = 1.5; d < L * 0.8; d += Math.max(1, L / 40)) if (map.height(x + ux * d, z + uz * d) > y + uy * d + 0.1) { bad += 25; break; }
  const rest = { ...sim, wallAt: sim.wallAt, tall: sim.tall.filter((b) => { const dx = l[0] - b.x, dz = l[2] - b.z; return Math.abs(dx * b.c - dz * b.s) > b.hw + 4 || Math.abs(dx * b.s + dz * b.c) > b.hd + 4; }) }; /* a house that the shot is about does not hide itself */ const w = rest.wallAt(x, y, z, l[0], l[1], l[2]); if (w < 0.72) bad += 25; else if (strike(sim, x, y, z, ux, uy, uz, L * 0.6)) bad += 18;
  for (const s of screens(map)) { const t = (s.x - x) * ux + (s.z - z) * uz; if (t < 0 || t > L * 0.7 || Math.abs((s.x - x) * uz - (s.z - z) * ux) > s.r * F) continue; const h = y + (uy / F) * (t / F); if (h > s.lo && h < s.hi) { bad += 15; break; } }
  return bad;
}
const YAW = [0, 0.16, -0.16, 0.32, -0.32, 0.5, -0.5, 0.75, -0.75, 1.05, -1.05], DIST = [1, 0.82, 1.18, 0.65, 1.4], LIFT = [0, 0.7, 1.6, 3, 5];
/** What to add to the yaw and the lift of a shot, and by what to multiply its distance, so that the camera is clear all the way. The nearest to what was meant wins; if nothing is quite clear, the clearest.
 *  `a`, `b`: both ends, `way(k)`: the place the camera rides on at a share k of the shot, or nothing. */
export function steer(sim, a, b, way = null, steps = [0, 0.25, 0.5, 0.75, 1]) {
  const nearby = { ...sim, map: sim.map, wallAt: sim.wallAt }, cost = ([y, d, l]) => Math.abs(y) * 9 + Math.abs(Math.log(d)) * 9 + l * 1.3;
  const at = ([y, d, l], k) => { const L = (n) => lerp(a[n] || 0, b[n] || 0, k), o = way?.(k), x = L(0) + (o ? o.x : 0), z = L(1) + (o ? o.z : 0); return eye([x, z, L(2) * d, L(3) + y, L(4), L(5) + l + (o ? o.y : 0)], o ? 0 : sim.map.height(x, z), !!o); };
  // only what stands anywhere near is looked at
  const from = at([0, 1, 0], 0.5), R = Math.hypot(a[2], 30) * 1.5 + 12, close = (s) => Math.hypot(s.x - from.l[0], s.z - from.l[2]) < R + (s.r || 0); nearby.structs = sim.structs.filter(close); nearby.vehicles = sim.vehicles.filter(close); nearby.tall = sim.tall.filter(close);
  const judge = (c) => { let n = 0; for (const k of steps) n += spoilt(nearby, at(c, k)); return n; }, plain = [0, 1, 0], first = judge(plain); if (!first) return { yaw: 0, dist: 1, lift: 0, bad: 0 };
  let best = plain, bs = first; for (const c of YAW.flatMap((y) => DIST.flatMap((d) => LIFT.map((l) => [y, d, l]))).sort((p, q) => cost(p) - cost(q))) { if (cost(c) >= bs) break; let n = cost(c); for (const k of steps) if ((n += spoilt(nearby, at(c, k))) >= bs) break; if (n < bs) { bs = n; best = c; } }
  return { yaw: best[0], dist: best[1], lift: best[2], bad: judge(best) };
}
