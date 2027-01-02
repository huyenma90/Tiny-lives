// How a work lies on the ground. Sandbags, wire, pits and trenches follow every rise and fall of it; what has a floor and
// walls (bunkers, towers, tents) gets the ground levelled under it instead.
import { clamp } from './util.js';

/** These stand on a levelled floor: metres over which the cut and the fill run out into the slope. */
export const LEVEL = { casemate: 2.6, tower: 2.2, flaktower: 2.6, searchlight: 1.6, aid: 2.2, workshop: 2.4 };
/** Guns on wheels or feet do not bend: the ground under them is dug to a flat bed that leans with the slope, as far as a gun can lean. */
export const TILT = { pak40: 1.8, flak88: 2.2, nebel: 1.8 }; const LEAN = 0.16;
/** These bend to the slope, but men and guns stand in them. Where the ground is too broken to follow, by an old trench or the edge of the bluff, it is filled and cut to an even slope first. Metres of its edge, and how far off the ground may be. */
export const BED = { nest: 1.4, foxhole: 1.2, trench: 1.2, mortarpit: 1.4 }; const ROUGH = 0.08;
const G = [-1, -0.5, 0, 0.5, 1];

/** Fits `y0 + a x + b z + c x² + d xz + e z²` to the ground under a work, in the work's own frame. */
export function layOf(map, x, z, yaw, [hw, hd]) {
  const co = Math.cos(yaw), si = Math.sin(yaw); let m = 0, a = 0, b = 0, c = 0, d = 0, e = 0;
  for (const u of G) for (const v of G) { const lx = u * hw, lz = v * hd, h = map.height(x + lx * co + lz * si, z - lx * si + lz * co); m += h; a += h * u; b += h * v; d += h * u * v; c += h * (u * u - 0.5); e += h * (v * v - 0.5); }
  c /= 4.375; e /= 4.375; return { y: m / 25 - 0.5 * c - 0.5 * e, lay: [a / 12.5 / hw, b / 12.5 / hd, c / (hw * hw), d / 6.25 / (hw * hd), e / (hd * hd)] };
}
/** How a small flat thing of radius `r` lies: [height of the ground under it, and the turn (x, y, z, w) that lays it along the slope]. */
export function flatOn(map, x, z, r) {
  const h = (a, b) => map.height(a, b), e = h(x + r, z), w = h(x - r, z), s = h(x, z + r), n = h(x, z - r), gx = (e - w) / (2 * r), gz = (s - n) / (2 * r), l = Math.hypot(gx, 1, gz), c = 1 + 1 / l, k = Math.hypot(gx / l, gz / l, c); return [(e + w + s + n) / 4, -gz / l / k, 0, gx / l / k, c / k];
}
/** How far the ground is from the surface of a work, where it is farthest. */
const off = (map, s, [hw, hd]) => { const co = Math.cos(s.yaw), si = Math.sin(s.yaw); let d = 0; for (const u of G) for (const v of G) { const x = u * hw, z = v * hd; d = Math.max(d, Math.abs(s.y + rise(s, x, z) - map.height(s.x + x * co + z * si, s.z - x * si + z * co))); } return d; };
/** How a new work will lie: [height of its middle, surface or null when it gets a level floor, is the ground to be shaped to it?]. */
export function fit(map, k, x, z, yaw, box) {
  const f = layOf(map, x, z, yaw, box); if (LEVEL[k]) return [f.y, null, true]; if (TILT[k]) { f.lay = [clamp(f.lay[0], -LEAN, LEAN), clamp(f.lay[1], -LEAN, LEAN), 0, 0, 0]; return [f.y, f.lay, true]; }
  if (!BED[k] || off(map, { x, z, yaw, ...f }, box) < ROUGH) return [f.y, f.lay, false]; const [a, b, c, , e] = f.lay; return [f.y + 0.5 * (c * box[0] ** 2 + e * box[1] ** 2), [a, b, 0, 0, 0], true];
}
/** How much higher than its middle the ground is at a point of the work, and how it slopes there. */
export const rise = (s, x, z) => { const l = s.lay; return l ? l[0] * x + l[1] * z + l[2] * x * x + l[3] * x * z + l[4] * z * z : 0; };
export const slant = (s, x, z) => { const l = s.lay; return l ? [l[0] + 2 * l[2] * x + l[3] * z, l[1] + 2 * l[4] * z + l[3] * x] : [0, 0]; };
/** The same surface seen from a part of the work that sits at (x, z) in it. */
export const layAt = (s, x, z) => { const l = s.lay, [a, b] = slant(s, x, z); return [a, b, l[2], l[3], l[4]]; };

/** Sets a new work on the ground: levels the floor under it, or bends it to the slope. Returns whether the ground moved. */
export function settle(map, s, others) {
  const box = s.def.box; if (!box || s.def.fixed || s.def.slots || s.k === 'lamp') return false; const [y, lay, bed] = fit(map, s.k, s.x, s.z, s.yaw, box), run = LEVEL[s.k]; s.y = y;
  if (!run) { s.lay = lay; if (bed) map.level(s.x, s.z, s.yaw, box[0] + 0.35, box[1] + 0.35, y, TILT[s.k] || BED[s.k], others, lay); return bed; }
  const f = layOf(map, s.x, s.z, s.yaw, box); const worst = Math.max(Math.abs(f.lay[0]) * box[0] + Math.abs(f.lay[1]) * box[1], 0); if (worst < 0.04) { s.y = map.height(s.x, s.z); return false; }
  map.level(s.x, s.z, s.yaw, box[0] + 0.35, box[1] + 0.35, y, run * clamp(worst * 1.4, 0.5, 1.4), others); return true;
}
