// How far down an anti-aircraft gun can be laid: over the rim of its own work and no farther. What gets in under that is left to the men with rifles.
// Anti-tank guns and nests are not held to it: from a few metres behind the edge of the bluff they could no longer fire down at the beach. A nest has a low front instead.
import { angDiff } from './util.js';
import { rim } from './solid.js';
import { rise } from './lay.js';
import { place } from './sim.js';

/** Where the barrel turns: height above the floor of the work, metres in front of its middle, how much of the work
 *  lies under the gun itself, and how far out the bags stand. */
const PIVOT = { flaktower: [4.86, 0.1, 1.3, 2.7], flak88: [1.9, 0, 1.3, 3.6] };
const N = 72, FREE = 0.018, seen = new Map();
const rimOf = (k) => { let L = seen.get(k); if (!L) { const [up, on, from] = PIVOT[k]; seen.set(k, (L = rim(k, up, on, N, from))); } return L; };
const base = (s) => { const P = PIVOT[s.k], [x, z] = place(s, 0, P[1]); return [x, s.y + rise(s, 0, P[1]) + P[0], z]; };

/** The lowest it can point in this direction of the map, as a slope, or null for a gun that fires through a gap or over everything. */
export function lowest(s, yaw) {
  if (!PIVOT[s.k]) return null; const L = rimOf(s.k), [, on, , out] = PIVOT[s.k], w = angDiff(s.yaw, yaw), i = Math.floor((w / (2 * Math.PI)) * N), t = L[((i % N) + N) % N]; return t < -8 ? -1 : t + FREE + (rise(s, Math.sin(w) * out, on + Math.cos(w) * out) - rise(s, 0, on)) / out; // the rim leans with the slope it stands on
}
/** How high the lowest line of fire passes over the point (x, z). */
export function floorAt(s, x, z) { const [a, b, c] = base(s), l = lowest(s, Math.atan2(x - a, z - c)); return l == null ? -1e9 : b + l * Math.hypot(x - a, z - c); }
/** Can the gun be laid on this creature? Its head and shoulders are enough. */
export const bears = (s, q) => !PIVOT[s.k] || q.y + (q.air || 0) + q.def.h * 0.8 > floorAt(s, q.x, q.z);
/** The angle of the barrel for a point of aim, never below the rim under it. */
export function layOn(s, x, y, z) { const [a, b, c] = base(s); return Math.max(Math.atan2(y - b, Math.hypot(x - a, z - c)), Math.atan(lowest(s, s.yaw + s.turret))); }
/** A round that would fall short of the rim goes farther out instead, to where the line over the rim meets the ground. */
export function beyond(sim, s, x, z) { const [a, , c] = base(s); for (let i = 0; i < 24; i++) { const y = Math.max(0, sim.map.height(x, z)); if (y > floorAt(s, x, z)) return [x, y, z]; x = a + (x - a) * 1.12; z = c + (z - c) * 1.12; } return [x, Math.max(0, sim.map.height(x, z), floorAt(s, x, z)), z]; }
export const rimmed = (s) => !!PIVOT[s.k];
