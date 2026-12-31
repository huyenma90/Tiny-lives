// The country around the battlefield: the beach running on along the coast, fields and woods inland, and two ranges of hills that
// run side by side down to the sea, one on each flank. Nobody fights there; the ranges are where the camera stops.
import { baseHeight, coast, X0, X1, Z0, Z1 } from '../sim/map.js';
import { rng, fbm, noise, clamp, lerp, smooth, TAU } from '../sim/util.js';

/** Metres per sample, and the area: far wider than the eye reaches at night. */
export const CELL = 5, OX = -1100, OZ = -1000, NX = Math.ceil((X1 - OX) / CELL) + 1, NZ = Math.ceil((-2 * OZ) / CELL) + 1;
/** The camera stays between the foot of the one range and the foot of the other, and this side of the hills inland. */
export const LIMIT = { z: 288, x0: -455, x1: 420 };

/** Height of the ranges alone. They begin 40 m outside the battlefield and end in a headland in the surf. */
function range(x, z) {
  const a = Math.abs(z), side = z < 0 ? 11 : 47, foot = 262 + 26 * (fbm(x * 0.011, side, 3) - 0.5) * 2, up = smooth(foot, foot + 118, a), end = smooth(104, 58, x + 34 * (fbm(z * 0.018, side + 3, 3) - 0.5) * 2); if (up <= 0 || end <= 0) return 0;
  const crest = 66 + 44 * (fbm(x * 0.0055 + side, a * 0.004, 4) - 0.5) * 2, spur = 1 - Math.abs(noise(x * 0.021 + side, a * 0.008) * 2 - 1), crag = (fbm(x * 0.05, z * 0.05, 4) - 0.5) * 9; // spurs come down the slope one beside the other
  return end * Math.max(0, up * crest + Math.sin(Math.PI * clamp(up)) * (spur - 0.5) * 26 + crag * smooth(0.05, 0.4, up));
}
export function outHeight(x, z) {
  const inland = smooth(-430, -760, x); let y = baseHeight(x, z); if (inland > 0) y += inland * (30 + 46 * fbm(x * 0.006, z * 0.006 + 9, 4)); return y + range(x, z) * lerp(1, 0.8, inland);
}
/** Whether a point lies on the battlefield itself. */
export const onField = (x, z, m = 0) => x > X0 + m && z > Z0 + m && z < Z1 - m;

/** Heights and ground cover on a coarse grid, in the same form as those of the battlefield. */
export function survey() {
  const H = new Float32Array(NX * NZ), L = new Uint8Array(NX * NZ * 4); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = outHeight(OX + i * CELL, OZ + j * CELL);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, x = OX + i * CELL, z = OZ + j * CELL, u = x - coast(z), n = fbm(x * 0.11, z * 0.11, 4), h = range(x, z), sl = Math.hypot(H[j * NX + Math.min(NX - 1, i + 1)] - H[j * NX + Math.max(0, i - 1)], H[Math.min(NZ - 1, j + 1) * NX + i] - H[Math.max(0, j - 1) * NX + i]) / (2 * CELL), g = Math.max(smooth(-9, -17, u + (n - 0.5) * 16), smooth(4, 12, h)); L[k * 4] = (H[k] < 0.4 ? 0 : g) * 255; L[k * 4 + 1] = clamp(smooth(1.5, -1.5, u + (n - 0.5) * 3) * smooth(-10, -6.5, u) * (1 - g)) * 255; L[k * 4 + 2] = clamp(smooth(0.62, 0.95, sl) * (u < -4 || h > 4 ? 1 : 0) + smooth(0.6, 0.72, n) * g * 0.5) * 255; }
  return { H, L, height: outHeight };
}
/** The mesh: fine where cliffs drop to the beach and at the edge of the battlefield, coarse far away. */
export function mesh() {
  const line = (list) => [...new Set(list)].sort((a, b) => a - b), xs = [], zs = []; for (let x = X0 + 1.5, s = 7; x > OX; x -= s, s *= 1.09) xs.push(x); xs.push(OX); for (let x = X0 + 1.5; x < -44; x += 10) xs.push(x); for (let x = -44; x < 122; x += 3.5) xs.push(x); for (let x = 122; x < X1; x += 10) xs.push(x); xs.push(X1);
  for (const [e, d] of [[Z0 + 1.5, -1], [Z1 - 1.5, 1]]) { for (let z = e, s = 4; Math.abs(z) < -OZ; z += s * d, s = Math.abs(z) < 420 ? 6 : s * 1.12) zs.push(z); zs.push(d * -OZ); } for (let z = Z0 + 1.5; z < Z1 - 1.5; z += 9.5) zs.push(z);
  const X = line(xs), Z = line(zs), P = [], I = [], n = X.length; for (const z of Z) for (const x of X) P.push(x, outHeight(x, z) - (onField(x, z, -3) ? 0.12 : 0), z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { if (onField((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2, 1.4)) continue; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } return { P, I };
}
/** What stands out there: hedges between the fields, woods on the slopes, farms, and the obstacles on the beach going on and on. */
export function growth(few = false) {
  const R = rng(77), woods = [], statics = [], put = (k, x, z, yaw, s = 1, o = {}) => statics.push({ k, x, z, y: outHeight(x, z) + (o.dy || 0), yaw, s, ...o }), clear = (x, z, m) => !onField(x, z, -m) && x - coast(z) < -22;
  const bush = (x, z, r) => { if (clear(x, z, 5)) woods.push({ x, z, y: outHeight(x, z) - 0.3, r }); }, C = Math.cos(0.32), S = Math.sin(0.32);
  // hedgerows on the same grid as the fields painted on the ground (see FIELDS in ground.js)
  for (let i = -16; i < 16; i++) for (let j = -16; j < 16; j++) for (const along of [0, 1]) { if (R() < 0.35) continue; const n = along ? 9 : 7; for (let q = 0; q < n; q++) { if (R() < 0.3) continue; const a = (i + (along ? q / n : 0)) * 92, b = (j + (along ? 0 : q / n)) * 66, x = a * C - b * S - 420, z = a * S + b * C; if (x < -900 || Math.abs(z) > 640 || range(x, z) > 26) continue; if (few && R() < 0.5) continue; bush(x + R.range(-2, 2), z + R.range(-2, 2), R.range(2.2, 4.4)); } }
  // woods on the ranges and inland
  for (let i = 0; i < 95; i++) { const inland = i < 22, x = inland ? R.range(-880, -400) : R.range(-620, 20), s = R() < 0.5 ? -1 : 1, z = inland ? R.range(-330, 330) : s * R.range(282, 420), n = few ? 5 : 11, w = R.range(14, 34); for (let k = 0; k < n; k++) { const a = R.range(0, TAU), r = Math.sqrt(R()) * w; bush(x + Math.cos(a) * r * 1.5, z + Math.sin(a) * r * 0.8, R.range(3.4, 6.6)); } }
  for (const [x, z, yaw, k] of [[-390, -120, 0.6, 'house'], [-402, -96, 2.1, 'barn'], [-420, 60, 1.2, 'house'], [-398, 84, -0.4, 'barn'], [-300, 246, 2.5, 'house'], [-318, 232, 0.9, 'barn'], [-170, -244, 0.3, 'house'], [-92, 240, 1.9, 'house'], [-110, 252, 0.2, 'barn'], [-250, -238, 1.2, 'barn'], [-480, -30, 1.7, 'house'], [-560, 150, 0.2, 'house']]) put(k, x, z, yaw, 0.92, { dy: -0.35 });
  for (const [k, u, step, skip] of [['stake', 88, 9, 0.25], ['ramp', 72, 21, 0.3], ['gate', 98, 34, 0.2], ['hedgehog', 52, 13, 0.3], ['hedgehog', 40, 17, 0.35]]) for (const s of [-1, 1]) for (let a = k === 'hedgehog' ? 158 : 158; a < 330; a += step * R.range(0.8, 1.25)) { const z = s * a, x = coast(z) + u + R.range(-3, 3); if (R() < skip || a < 206 || range(x, z) > 1) continue; put(k, x, z, k === 'hedgehog' ? R.range(0, TAU) : Math.PI / 2 + R.range(-0.12, 0.12), R.range(0.92, 1.1), { dy: -0.12, tx: R.range(-0.06, 0.06), tz: R.range(-0.06, 0.06) }); }
  return { woods, statics };
}
