// What makes a gas trooper of the soldier's model, worked out once when it is loaded: the mask over his face and the paint on the tank he carries. And the gas itself.
// The mask is laid over the face he has: at every height and in every direction as far out as his skin goes, smoothed so that no nose shows through, and a little more.
// Lengths of the mask are those of the model as it is bound (view/officer.js), those of the tank are metres on the bone of his back (tools/bake/made.js).
import * as THREE from 'three';
import { V, HEAD } from './pose.js';
import { Piece } from './officer.js';
import { SPR } from './fx.js';

const CANVAS = [0.075, 0.082, 0.062], LEATHER = [0.05, 0.03, 0.018], STEEL = [0.34, 0.35, 0.31], GLASS = [0.1, 0.17, 0.19], TIN = [0.15, 0.175, 0.12], BLACK = [0.014, 0.014, 0.015], YELLOW = [0.82, 0.6, 0.06];
/** The middle of his head; from under the chin to under the rim of the helmet; how far round the mask goes at the bottom, over the cheeks and at the top. */
const MID = -1, LOW = 156.4, TOP = 175.4, ROUND = [0.92, 1.36, 1.3];

/** How far out his skin is, seen from the middle of the head: [height][direction]. */
function skull(meta, ys, as) {
  const l = meta.lods[0], [lo, hi] = meta.bbox, P = []; for (let i = 0; i < l.count; i++) { if (l.si[i * 4] !== HEAD || l.sw[i * 4] < 150) continue; const u = l.uv[i * 2] / 65535, v = l.uv[i * 2 + 1] / 65535; if (u < 0.5 && v > 0.5) continue; /* the helmet */ const q = [0, 1, 2].map((k) => lo[k] + (l.pos[i * 4 + k] / 65535) * (hi[k] - lo[k])); if (q[1] > LOW - 3 && q[1] < TOP + 4) P.push([q[1], Math.atan2(q[0], q[2] - MID), Math.hypot(q[0], q[2] - MID)]); }
  let R = ys.map((y) => as.map((a) => { let r = 0, w = 0; for (const [py, pa, pr] of P) { const d = ((py - y) / 1.9) ** 2 + ((pa - a) / 0.3) ** 2; if (d < 1) { r = Math.max(r, pr * (1 - d * 0.06)); w++; } } return w ? r : 0; }));
  for (let n = 0; n < 4; n++) R = R.map((row, j) => row.map((r, i) => r || Math.max(R[j - 1]?.[i] || 0, R[j + 1]?.[i] || 0, row[i - 1] || 0, row[i + 1] || 0)));
  for (let n = 0; n < 2; n++) R = R.map((row, j) => row.map((r, i) => { const L = [R[j - 1]?.[i], R[j + 1]?.[i], row[i - 1], row[i + 1]].filter(Boolean), m = L.reduce((a, b) => a + b, 0) / (L.length || 1); return Math.max(r - 0.25, r * 0.4 + m * 0.6); })); return R;
}
/** The mask M30: rubbered canvas with a leather edge, two round glasses, and the filter screwed on before his mouth. Three straps hold it under the helmet. */
export function mask(meta) {
  const k = new Piece(), ny = 12, na = 24, ys = Array.from({ length: ny + 1 }, (_, j) => LOW + ((TOP - LOW) * j) / ny), as = Array.from({ length: na + 1 }, (_, i) => (i / na) * 2 - 1), turn = (j) => { const t = j / ny; return t < 0.5 ? ROUND[0] + (ROUND[1] - ROUND[0]) * t * 2 : ROUND[1] + (ROUND[2] - ROUND[1]) * (t - 0.5) * 2; }, far = Array.from({ length: 41 }, (_, i) => (i / 40) * 3.2 - 1.6), R = skull(meta, ys, far);
  const at = (j, a, out = 0) => { const u = ((a + 1.6) / 3.2) * 40, i = Math.min(39, Math.max(0, Math.floor(u))), f = u - i, r = R[j][i] * (1 - f) + R[j][i + 1] * f + out; return V(Math.sin(a) * r, ys[j], MID + Math.cos(a) * r); };
  const rows = (o) => ys.map((_, j) => as.map((s) => at(j, s * turn(j), o * (1 - Math.max(0, Math.abs(s) - 0.9) * 6)))), cloth = { rough: 0.72 }; const S = rows(0.85); S.unshift(S[0].map((p) => V(p.x * 0.62, p.y - 0.5, MID + (p.z - MID) * 0.62))); S.push(S.at(-1).map((p) => V(p.x * 0.93, p.y + 0.5, MID + (p.z - MID) * 0.93))); k.skin(S, HEAD, CANVAS, cloth);
  for (const s of [-1, 1]) k.skin([0.86, 0.94, 1.0].map((q, c) => ys.map((_, j) => at(j, s * q * turn(j), c === 1 ? 1.15 : 0.45))).map((r) => (s > 0 ? r : r.reverse())), HEAD, LEATHER, { rough: 0.55 });
  for (const s of [-1, 1]) { // the glasses stand a little to the side and look a little outwards
    const j = ys.findIndex((y) => y >= 170.6), a = s * 0.36, p = at(j, a, 0.3), n = V(Math.sin(a * 0.75), 0.02, Math.cos(a * 0.75)).normalize(), go = (d) => p.clone().addScaledVector(n, d); k.rod(go(-1.4), go(0.95), 2.75, HEAD, STEEL, { seg: 18, r2: 2.6, rough: 0.35, metal: 0.55 }); k.rod(go(0.9), go(1.02), 2.05, HEAD, GLASS, { seg: 18, rough: 0.04, metal: 0.75 });
  }
  const j = ys.findIndex((y) => y >= 161.6), p = at(j, 0, 0), n = V(0, -0.3, 1).normalize(), go = (d) => p.clone().addScaledVector(n, d); k.rod(go(-1), go(1.2), 2.5, HEAD, STEEL, { seg: 14, rough: 0.4, metal: 0.5 }); k.rod(go(0.9), go(1.7), 3.4, HEAD, TIN, { seg: 18, r2: 4.1, rough: 0.5, metal: 0.25 }); k.rod(go(1.7), go(6.6), 4.15, HEAD, TIN, { seg: 18, rough: 0.5, metal: 0.25 }); for (const d of [3, 5]) k.rod(go(d), go(d + 0.35), 4.32, HEAD, TIN.map((v) => v * 0.7), { seg: 18, rough: 0.5, metal: 0.25 }); k.rod(go(6.6), go(7.1), 4.15, HEAD, STEEL, { seg: 18, r2: 3.7, rough: 0.4, metal: 0.5 }); k.rod(go(7.08), go(7.14), 2.2, HEAD, BLACK, { seg: 14 });
  for (const s of [-1, 1]) { k.strap([at(9, s * 1.3, 0.7), V(s * 10.1, 168.6, -3), V(s * 8.2, 167.2, -9.6), V(0, 166.6, -13.4)], 1.5, HEAD, LEATHER, (q) => V(q.x, 0, q.z + 1)); k.strap([at(4, s * 1.25, 0.6), V(s * 8.9, 162.6, -3.4), V(s * 7.4, 163, -9.4), V(0, 163.4, -13.3)], 1.5, HEAD, LEATHER, (q) => V(q.x, 0, q.z + 1)); }
  return k.model('gasmask', meta);
}
/** The flamethrower's tank once more, in the yellowish green of the gas it holds. */
export const painted = (meta) => ({ ...meta, name: 'gaspack', lods: meta.lods.map((l) => { const [lo, hi] = meta.bbox, col = new Float32Array(l.count * 3); for (let i = 0; i < l.count; i++) { const [x, y, z] = [0, 1, 2].map((k) => lo[k] + (l.pos[i * 4 + k] / 65535) * (hi[k] - lo[k])), on = Math.abs(x) < 0.168 && Math.hypot(y - 1.075, z + 0.292) < 0.0925; col.set(on ? [0.72, 0.92, 0.34] : [0.95, 1, 0.9], i * 3); } return { ...l, mat4: undefined, col }; }) });
/** Two yellow rings round it: this one is not for the fire. */
export function rings(meta) { const k = new Piece(), m = (x, w) => k.rod(V(x - w, 1.075, -0.292), V(x + w, 1.075, -0.292), 0.0912, meta.back, YELLOW, { seg: 26, open: true, rough: 0.6 }); m(-0.045, 0.014); m(0.045, 0.014); return k.model('gasrings', meta); }

// --- the gas ---------------------------------------------------------------------------------------------------------
const R = Math.random, hue = (day, k = 1) => { const b = (0.34 + 0.75 * day) * k * (0.85 + R() * 0.3); return [0.76 * b, 0.84 * b, 0.26 * b]; };
/** Out of the nozzle it hisses as a thin white-green line, and a few metres on it is a cloud that rolls along the ground. */
export function blow(fx, v, dt, day) {
  const dx = Math.sin(v.yaw), dz = Math.cos(v.yaw), T = 0.62, sp = v.len / T, sag = v.sag || 0, dy = (v.ty - v.y + sag) / T, grav = (2 * sag) / (T * T), on = Math.min(dt, v.left);
  for (let i = R() + on * 120; i > 1; i--) { const w = (R() - 0.5) * 2.6, q = 0.8 + R() * 0.3, u = R() * dt; fx.add(v.x + (dx * sp * q - dz * w) * u, v.y + dy * u, v.z + (dz * sp * q + dx * w) * u, dx * sp * q - dz * w, dy + (R() - 0.4) * 0.8, dz * sp * q + dx * w, { s: 0.08 + u * 0.8, g: v.stop ? 1.3 : 1.75, grav, life: v.stop ? Math.max(0.04, T / q - u) : T * (1 + R() * 0.7), c: hue(day, 1.15), a: 0.34, k: SPR.smoke, drag: 0.5 }); }
  if (on > 0) { const life = Math.max(0.03, dt * 1.3); for (let i = 0; i < 16; i++) { const l = 0.1 + (i + R()) * 0.2; fx.add(v.x + dx * l, v.y + (dy * l) / sp, v.z + dz * l, 0, 0, 0, { s: 0.04 + l * 0.07, life, c: hue(day, 1.7), a: 0.5, k: SPR.smoke }); } }
  if (v.stop) for (let i = R() + on * 70; i > 1; i--) { const a = R() * 6.28, s = 0.8 + R() * 2.4; fx.add(v.x + dx * (v.len - 0.12), v.ty, v.z + dz * (v.len - 0.12), Math.cos(a) * s * -dz - dx * R(), Math.sin(a) * s, Math.cos(a) * s * dx - dz * R(), { s: 0.2, g: 1.4, life: 0.6 + R() * 0.5, c: hue(day), a: 0.34, k: SPR.smoke, drag: 2 }); }
}
/** It is heavier than air: thick over the ground, thin above a man's head, and never still. `near`: 1 close by, less from afar, where fewer and larger puffs do. `close`: up to 1 where somebody stands next to it and wants to see through. */
export function hang(fx, c, height, dt, day, wind, near = 1, close = 0) {
  const thin = Math.min(1, c.t / 5), n = dt * 17 * near * (c.r / 4.4) ** 2 + R(); for (let i = n; i >= 1; i--) { const a = R() * 6.28, d = Math.sqrt(R()) * c.r * 0.86, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, up = R() ** 1.7 * 1.9 * (1 - 0.5 * d / c.r); fx.add(x, Math.max(0, height(x, z)) + 0.25 + up, z, -wind * 0.3 + Math.cos(a) * 0.16, 0.05, -Math.sin(a) * 0.16, { s: (1.15 + R() * 0.7) / Math.sqrt(near), g: 0.3, life: 2.8 + R() * 1.9, c: hue(day, (0.62 + up * 0.3) * (0.7 + R() * 0.65)), a: (0.27 - 0.1 * close) * thin, k: SPR.smoke, spin: R() * 6 }); }
}
/** What has breathed it goes on coughing it up. */
export const cough = (fx, x, y, z, h, day) => fx.add(x + (R() - 0.5) * 0.3, y + h * 0.8, z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.5, 0.25, (R() - 0.5) * 0.5, { s: 0.14, g: 0.45, life: 1 + R() * 0.6, c: hue(day, 0.8), a: 0.26, k: SPR.smoke });
