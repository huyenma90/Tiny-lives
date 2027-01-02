// What an officer sees through his field glasses, and what hides it from him: a rise in the ground, houses and bunkers, the sea wall, hedges and
// trees, smoke, and our own works and vehicles in their true shape (js/sim/solid.js), so that he can look over sandbags and between the legs of a tower.
import { strike } from './solid.js';
import { under } from './hatch.js';

/** How far he looks for ground to watch, in metres; what is nearer than `NEAR` he sees better with the bare eye. */
const FAR = 180;
export const NEAR = 18;

/** The sea wall, hedges and trees of a map: round things, each with the heights between which it cannot be seen through. */
const plants = new WeakMap();
export function screens(map) {
  let L = plants.get(map); if (L) return L; L = []; const put = (x, z, r, lo, hi) => L.push({ x, z, r, lo, hi });
  for (const h of map.hedges) { const y = map.height(h.x, h.z); put(h.x, h.z, h.r, y - 1, y + h.r * 1.15); }
  for (const w of map.walls) for (const d of [-1.5, -0.5, 0.5, 1.5]) put(w.x + Math.sin(w.yaw) * d, w.z + Math.cos(w.yaw) * d, 0.5, -9, map.height(w.x - 1.2, w.z) + 1.15);
  for (const t of map.statics) if (t.k === 'oak') { put(t.x, t.z, 0.3 * t.s, t.y, t.y + 4 * t.s); put(t.x, t.z, 3.4 * t.s, t.y + 3.4 * t.s, t.y + 9 * t.s); }
  plants.set(map, L); return L;
}
/** How many metres one can see from one point towards another before something is in the way, or Infinity. `slack`: how close to the far end it no longer counts. */
export function shut(sim, x0, y0, z0, x1, y1, z1, slack = 0.5) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, flat = Math.hypot(dx, dz), L = Math.hypot(flat, dy), end = L - slack; if (end < 0.5) return Infinity; let best = Infinity; const { map } = sim;
  for (let d = 1; d < end; d += d < 30 ? 1 : 2) { const t = d / L; if (map.height(x0 + dx * t, z0 + dz * t) > y0 + dy * t) { best = d; break; } }
  for (const s of screens(map)) { const t = ((s.x - x0) * dx + (s.z - z0) * dz) / (flat * flat || 1); if (t <= 0 || t * L > Math.min(end, best) || Math.abs((s.x - x0) * dz - (s.z - z0) * dx) > s.r * flat || t * flat < s.r) continue; const y = y0 + dy * t; if (y > s.lo && y < s.hi) best = t * L; }
  const w = sim.wallAt(x0, y0, z0, x1, y1, z1, true) * L; if (w < Math.min(end, best)) best = w; const own = strike(sim, x0, y0, z0, dx / L, dy / L, dz / L, Math.min(end, best), 0, null, under(sim, x0, z0)); return own ? own.d : best;
}
/** Can this creature be seen from there? One free line to its head, its middle or one of its sides is enough. */
export function spies(sim, x, y, z, q) {
  if (q.dead || q.under || (q.y < -1.1 && !q.air) || (sim.smokes.length && sim.smoked(x, z, q.x, q.z) > 0.6)) return false; const Y = q.y + (q.air || 0), h = q.def.h, d = Math.hypot(q.x - x, q.z - z) || 1, a = ((q.z - z) / d) * q.r * 0.75, b = (-(q.x - x) / d) * q.r * 0.75;
  for (const [u, k] of [[0, 0.92], [0, 0.5], [1, 0.65], [-1, 0.65]]) if (shut(sim, x, y, z, q.x + a * u, Y + h * k, q.z + b * u, q.r) === Infinity) return true; return false;
}
/** Looking that way: how high he must hold the glasses to have the farthest ground in sight that nothing hides, and how far off that is. */
export function vista(sim, x, y, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw); let top = -9, far = 0; for (let d = 4; d <= FAR; d += d < 40 ? 2 : 5) { const a = (Math.max(0, sim.map.height(x + s * d, z + c * d)) + 0.8 - y) / d; if (a >= top) { top = a; far = d; } }
  let d = 0; for (const a of [0, 0.04, -0.04]) d = Math.max(d, shut(sim, x, y, z, x + Math.sin(yaw + a) * far, y + top * far + 0.1, z + Math.cos(yaw + a) * far)); // past a lamp post or the leg of a tower he sees on both sides
  return { yaw, pitch: Math.atan(top), far: Math.min(far, d) };
}
/** Everything he can watch from a place, from the left end of the front to the right: one look in each direction. */
export const outlook = (sim, x, y, z) => [-0.95, -0.63, -0.32, 0, 0.32, 0.63, 0.95].map((a) => vista(sim, x, y, z, Math.PI / 2 + a));
