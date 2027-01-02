// Where the mouth of a weapon is in the picture that is being drawn. The graphics card bends, turns and blends a soldier by itself; this is the same
// arithmetic as in crowd.js for a single point of what he carries, so that the flash comes out of the barrel while he walks, leans or raises it.
import { lerp, smooth } from '../sim/util.js';

const half = (h) => { const e = (h >> 10) & 31, f = h & 1023, v = e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024); return h & 0x8000 ? -v : v; };
/** Point p of one bone in one row of the clips. */
function posed(meta, row, bone, p) { const A = meta.anim, o = (row * meta.bones + bone) * 12, r = [0, 0, 0]; for (let j = 0; j < 3; j++) { const q = o + j * 4; r[j] = half(A[q]) * p[0] + half(A[q + 1]) * p[1] + half(A[q + 2]) * p[2] + half(A[q + 3]); } return r; }

const BELT = 0.053;
/** The height at which a soldier bends in one row of the clips. */
export const beltOf = (meta, row) => { const [b, ...p] = meta.bend.waist; return posed(meta, row, b, p)[1] + BELT; };

/** The middle of the foremost ring of a weapon, in its own space. */
export function mouthOf(meta) {
  const { pos, count } = meta.lods[0], [lo, hi] = meta.bbox, at = (i, k) => lo[k] + (pos[i * 4 + k] / 65535) * (hi[k] - lo[k]), a = [1e9, 1e9], b = [-1e9, -1e9];
  for (let i = 0; i < count; i++) if (at(i, 2) > hi[2] - 0.004) for (const k of [0, 1]) { a[k] = Math.min(a[k], at(i, k)); b[k] = Math.max(b[k], at(i, k)); } return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hi[2]];
}

/** Where point p of a soldier's weapon is in the world. I: the sixteen numbers he was drawn with (Crowd.push), meta: the soldier's own. */
export function carried(meta, I, p) {
  const [x, y, z, yaw, row, next, between, prev, mix, size, , , pitch, pivot, tx, tz] = I, [wb, ...wp] = meta.bend.waist;
  const blend = (bone, q) => { const a = posed(meta, row, bone, q), b = between ? posed(meta, next, bone, q) : a, c = mix > 0 ? posed(meta, prev, bone, q) : a; return a.map((v, k) => lerp(lerp(v, b[k], between), c[k], mix)); };
  const v = blend(meta.weapon, p), bends = pivot < 50 || (pivot > 110 && pivot < 149), belt = bends ? blend(wb, wp)[1] + BELT : 0, a = bends ? pitch : 0, c = Math.cos(a), s = Math.sin(a), h = v[1] - belt;
  let q = [v[0], h * c - v[2] * s + belt, h * s + v[2] * c].map((k) => k * size); const cy = Math.cos(yaw), sy = Math.sin(yaw); q = [q[0] * cy + q[2] * sy, q[1], q[2] * cy - q[0] * sy];
  if (pivot > 110 && pivot < 149) { // he leans over with what he stands on
    const l = Math.hypot(tx, 1, tz), n = [-tx / l, 1 / l, -tz / l], k = [n[2], 0, -n[0]], d = (k[0] * q[0] + k[2] * q[2]) / (1 + n[1]); q = [q[0] * n[1] + k[1] * q[2] - k[2] * q[1] + k[0] * d, q[1] * n[1] + k[2] * q[0] - k[0] * q[2] + k[1] * d, q[2] * n[1] + k[0] * q[1] - k[1] * q[0] + k[2] * d];
  } else { const leg = (meta.height || 1.8) * 0.5; q[1] += (q[0] * tx + q[2] * tz) * (pivot > 50 ? 1 : 1 - smooth(leg * 0.1, leg, v[1])); }
  return [q[0] + x, q[1] + y, q[2] + z];
}
