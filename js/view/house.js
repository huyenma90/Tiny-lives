// The empty stone houses near the command post, built to the measures in sim/room.js: rubble walls with dressed stone
// round every opening, a slate roof that has begun to fall in, and inside three floors, stairs and what was left behind.
import { ROOM } from '../sim/room.js';

const R = ROOM.villa, L = R.levels, W = R.win, S = R.stairs, D = R.door, TOP = R.roof, B0 = -0.6; // the walls go down into the ground
const cut = [1.12, 1.06, 0.94], wall = [1, 0.98, 0.94], lime = [0.96, 0.95, 0.92], oak = [0.62, 0.56, 0.5], old = [0.74, 0.7, 0.64], paint = [0.5, 0.72, 0.78];
const CUT = { col: cut, rep: 0.22, uv: [0.13, 0.33] }; // dressed stone: a clean spot of the plaster
const noise = (n) => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };

/**
 * One wall, storey by storey, with holes in it. `put(a, b, c)` turns (along the wall, depth from the inside face outwards) into x and z.
 * Stone outside, plaster inside, dressed stone round the holes.
 */
function side(k, along, from, to, holes) {
  const T = R.outX - R.x, Q = 1 / 0.35, piece = (a0, a1, y0, y1, d0, d1, cell, o) => { if (a1 - a0 < 0.01 || y1 - y0 < 0.01) return; const a = (a0 + a1) / 2, d = (d0 + d1) / 2, [x, z] = along(a, d), turned = along.turned; k.box(turned ? d1 - d0 : a1 - a0, y1 - y0, turned ? a1 - a0 : d1 - d0, cell, { at: [x, (y0 + y1) / 2, z], tint: 0.1, ...o }); };
  const box = (a0, a1, y0, y1, d0, d1, cell, o) => { if (o.uv || cell === 'wood') { piece(a0, a1, y0, y1, d0, d1, cell, o); return; } for (let i = Math.floor(a0 / Q); i * Q < a1; i++) for (let j = Math.floor(y0 / Q); j * Q < y1; j++) piece(Math.max(a0, i * Q), Math.min(a1, (i + 1) * Q), Math.max(y0, j * Q), Math.min(y1, (j + 1) * Q), d0, d1, cell, { ...o, abs: true }); }; // cut where the texture repeats, so that the courses run on
  L.forEach((f, n) => {
    const y0 = n ? f : B0, y1 = L[n + 1] ?? TOP, list = holes(n).map((h) => ({ a: h.a, w: h.w, lo: f + h.lo, hi: h.hi != null && h.door ? h.hi : f + h.hi, door: h.door })).sort((p, q) => p.a - q.a); let a = from;
    const both = (a0, a1, q0, q1) => { box(a0, a1, q0, q1, 0.04, T, 'stone', { col: wall }); box(a0, a1, Math.max(q0, f), q1, 0, 0.04, 'plaster', { col: lime }); };
    for (const h of list) {
      both(a, h.a - h.w, y0, y1); both(h.a - h.w, h.a + h.w, h.hi, y1); if (!h.door) both(h.a - h.w, h.a + h.w, y0, h.lo); else box(h.a - h.w, h.a + h.w, y0, h.lo, 0, T, 'stone', { col: cut }); a = h.a + h.w;
      const o = { ...CUT, tint: 0 }; for (const s of [-1, 1]) for (let i = 0, y = h.lo, q = 0; y < h.hi - 0.001; i++, y += q) { q = Math.min(0.3, h.hi - y); const w = i % 2 ? 0.2 : 0.32; box(s < 0 ? h.a - h.w - w : h.a + h.w - 0.014, s < 0 ? h.a - h.w + 0.014 : h.a + h.w + w, y + 0.006, y + q - 0.006, T - 0.16, T + 0.035, 'plaster', { ...o, col: cut.map((c) => c * (0.9 + noise(h.a + y + s) * 0.2)) }); }
      box(h.a - h.w - 0.26, h.a + h.w + 0.26, h.hi, h.hi + 0.3, T - 0.05, T + 0.045, 'plaster', o); if (!h.door) { box(h.a - h.w - 0.14, h.a + h.w + 0.14, h.lo - 0.14, h.lo, T - 0.1, T + 0.1, 'plaster', o); box(h.a - h.w, h.a + h.w, h.lo - 0.03, h.lo + 0.02, -0.06, T - 0.1, 'wood', { col: old, tint: 0 }); }
      box(h.a - h.w, h.a - h.w + 0.05, h.lo, h.hi, 0.1, 0.2, 'wood', { col: old }); box(h.a + h.w - 0.05, h.a + h.w, h.lo, h.hi, 0.1, 0.2, 'wood', { col: old }); box(h.a - h.w, h.a + h.w, h.hi - 0.05, h.hi, 0.1, 0.2, 'wood', { col: old });
      // shutters, thrown open against the wall; a few have gone, a few hang by one hinge
      if (!h.door) for (const s of [-1, 1]) { const r = noise(h.a * 3 + n * 7 + s * 11 + from + (along.turned ? 3 : 0)); if (r < 0.22) continue; const H = h.hi - h.lo, hang = r > 0.82 ? 0.16 * s : 0, m = h.a + s * (h.w + h.w * 0.5 + 0.05), [x, z] = along(m, T + 0.075); k.box(along.turned ? 0.045 : h.w - 0.02, H - 0.04, along.turned ? h.w - 0.02 : 0.045, 'wood', { at: [x, (h.lo + h.hi) / 2 - Math.abs(hang) * 0.7, z], rot: along.turned ? [hang, 0, 0] : [0, 0, hang], col: paint.map((c) => c * (0.8 + r * 0.35)) }); for (const y of [0.24, H - 0.24]) { const [u, v] = along(m, T + 0.105); k.box(along.turned ? 0.03 : h.w - 0.06, 0.09, along.turned ? h.w - 0.06 : 0.03, 'wood', { at: [u, h.lo + y - Math.abs(hang) * 0.7, v], rot: along.turned ? [hang, 0, 0] : [0, 0, hang], col: paint.map((c) => c * 0.72) }); } }
    }
    both(a, to, y0, y1);
  });
}
const line = (turned, f) => Object.assign(f, { turned });

export function villa(k) {
  const win = (list) => list.map((a) => ({ a, w: W.w, lo: W.sill, hi: W.head }));
  side(k, line(false, (a, d) => [a, R.front + d]), -R.outX, R.outX, () => win(R.windows.front));
  side(k, line(false, (a, d) => [a, R.back - d]), -R.outX, R.outX, (n) => (n ? win(R.windows.back) : [{ a: (D.x0 + D.x1) / 2, w: (D.x1 - D.x0) / 2, lo: 0, hi: D.head, door: 1 }]));
  side(k, line(true, (a, d) => [R.x + d, a]), R.back, R.front, () => win(R.windows.side)); side(k, line(true, (a, d) => [-R.x - d, a]), R.back, R.front, () => win(R.windows.side));
  // corner stones, a course between the storeys, the cornice under the roof
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let y = 0.02, i = 0; y < TOP - 0.1; y += 0.36, i++) { const w = i % 2 ? 0.34 : 0.62, d = i % 2 ? 0.62 : 0.34, c = 0.9 + noise(i * 3 + x + z * 5) * 0.2; k.box(w, 0.345, d, 'plaster', { at: [x * (R.outX + 0.035 - w / 2), y + 0.18, z * (R.outFront + 0.035 - d / 2)], ...CUT, col: cut.map((q) => q * c), tint: 0 }); }
  for (const [y, h, p] of [[L[1] - 0.1, 0.14, 0.05], [L[2] - 0.1, 0.14, 0.05], [TOP + 0.02, 0.22, 0.14]]) { for (const s of [-1, 1]) { k.box(2 * (R.outX + p), h, 0.12 + p, 'plaster', { at: [0, y, s * (R.outFront + p / 2 - 0.05)], ...CUT, tint: 0 }); k.box(0.12 + p, h, 2 * (R.outFront + p), 'plaster', { at: [s * (R.outX + p / 2 - 0.05), y, 0], ...CUT, tint: 0 }); } }
  k.box(1.5, 0.3, 1.0, 'stone', { at: [(D.x0 + D.x1) / 2, -0.02, R.outBack - 0.45], col: cut }); // the doorstep

  // floors: stone below, planks above, open where the stairs come up
  k.box(2 * R.x + 0.1, 0.5, R.front - R.back + 0.1, 'stone', { at: [0, L[0] - 0.25, 0], col: [0.72, 0.7, 0.66], rep: 0.5 });
  for (const f of [L[1], L[2]]) {
    const plank = { col: old, tint: 0.15 }, slab = (x0, x1, z0, z1) => k.box(x1 - x0, 0.05, z1 - z0, 'wood', { at: [(x0 + x1) / 2, f - 0.025, (z0 + z1) / 2], ...plank }), under = (x0, x1, z0, z1) => k.box(x1 - x0, 0.04, z1 - z0, 'plaster', { at: [(x0 + x1) / 2, f - 0.09, (z0 + z1) / 2], col: lime });
    for (const q of [slab, under]) { q(-R.x, R.x, S.z, R.front); q(-R.x, S.x0, R.back, S.z); q(S.x1, R.x, R.back, S.z); } for (let x = -3.3; x < 3.6; x += 0.94) k.box(0.13, 0.17, R.front - S.z, 'wood', { at: [x, f - 0.19, (R.front + S.z) / 2], col: oak }); k.box(2 * R.x, 0.24, 0.2, 'wood', { at: [0, f - 0.2, S.z + 0.1], col: oak });
    // the rail round the opening
    const rail = (a, b) => { k.beam([a[0], f + 0.98, a[1]], [b[0], f + 0.98, b[1]], 0.07, 'wood', { col: oak }); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); for (let i = 0; i <= n; i++) { if (i && i < n && noise(i * 5 + f * 3) < 0.2) continue; const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, w = i === 0 || i === n ? 0.09 : 0.035; k.beam([x, f, z], [x, f + (w > 0.05 ? 1.08 : 0.96), z], w, 'wood', { col: oak }); } }; rail([S.x0, S.z + 0.03], [S.x1, S.z + 0.03]); if (f === L[2]) rail([S.x0 - 0.03, S.z], [S.x0 - 0.03, R.back + 0.05]);
  }
  // two flights of stairs
  for (let n = 0; n < 2; n++) { const N = 14, y0 = L[n], h = (L[n + 1] - y0) / N, r = (S.x1 - S.x0) / N, zm = (R.back + S.z) / 2, zw = S.z - R.back - 0.04; for (let i = 0; i < N; i++) { k.box(r + 0.03, 0.04, zw, 'wood', { at: [S.x0 + (i + 0.5) * r, y0 + (i + 1) * h - 0.02, zm], col: old, tint: 0 }); k.box(0.02, h, zw, 'wood', { at: [S.x0 + i * r + 0.02, y0 + (i + 0.5) * h, zm], col: oak, tint: 0 }); } k.beam([S.x0, y0 - 0.02, S.z - 0.03], [S.x1, L[n + 1] - 0.06, S.z - 0.03], 0.06, 'wood', { col: oak, w2: 0.3 }); k.beam([S.x0 + 0.1, y0 + 0.95, S.z - 0.03], [S.x1, L[n + 1] + 0.9, S.z - 0.03], 0.06, 'wood', { col: oak }); }
  for (let i = 1; i < 13; i++) { const x = S.x0 + (i + 0.5) * 0.285, h = ((x - S.x0) / (S.x1 - S.x0)) * (L[1] - L[0]) - 0.16; if (h > 0.05) k.box(0.28, h, 0.03, 'wood', { at: [x, L[0] + h / 2, S.z - 0.01], col: old.map((c) => c * (0.8 + noise(i) * 0.25)), tint: 0 }); } k.box(0.04, L[1] - L[0] - 0.2, S.z - R.back, 'wood', { at: [S.x1 + 0.03, (L[1] + L[0]) / 2 - 0.1, (R.back + S.z) / 2], col: old, tint: 0 }); // boarded in below

  // the roof: two slopes of slate on rafters, with a hole where something came through it
  const E = R.outFront + 0.42, up = 3.75, y0 = TOP - 0.3, run = Math.hypot(E, up + 0.3), a = Math.atan2(up + 0.3, E), RX = R.outX + 0.28;
  for (const s of [-1, 1]) {
    const lay = (x0, x1, t0, t1) => { const m = (t0 + t1) / 2, z = s * E * (1 - m), y = y0 + (up + 0.3) * m; k.box(x1 - x0, 0.07, (t1 - t0) * run, 'slate', { at: [(x0 + x1) / 2, y + 0.12, z], rot: [a, s < 0 ? Math.PI : 0, 0], tint: 0.1, uv: [((x0 + x1) / 2) * 0.35 + 2, m * run * -0.35 + 4], rep: 0.35 }); };
    if (s < 0) lay(-RX, RX, 0, 1); else { lay(-RX, 0.9, 0, 1); lay(0.9, RX, 0, 0.24); lay(0.9, 1.7, 0.24, 0.42); lay(2.9, RX, 0.24, 0.6); lay(0.9, 1.35, 0.42, 1); lay(1.35, 2.2, 0.74, 1); lay(2.2, RX, 0.84, 1); lay(3.5, RX, 0.6, 0.84); }
    for (let x = -RX + 0.35; x < RX; x += 0.72) { const gone = s > 0 && x > 2.1 && x < 2.7; k.beam([x, y0, s * E], [x, gone ? y0 + 1.6 : TOP + up, gone ? s * E * 0.6 : 0], 0.1, 'wood', { col: oak }); } if (s > 0) for (let t = 0.28; t < 0.9; t += 0.09) if (noise(t * 50) > 0.3) k.beam([0.9, y0 + (up + 0.3) * t + 0.07, E * (1 - t)], [noise(t * 9) > 0.5 ? RX : 2.3, y0 + (up + 0.3) * t + 0.07, E * (1 - t)], 0.035, 'wood', { col: old });
    k.solid([[s * R.outX, -R.outFront], [s * (R.x - 0.02), -R.outFront], [s * (R.x - 0.02), R.outFront], [s * R.outX, R.outFront]], [[s * R.outX, -0.1], [s * (R.x - 0.02), -0.1], [s * (R.x - 0.02), 0.1], [s * R.outX, 0.1]], TOP, TOP + up - 0.05, 'stone', { col: wall, tint: 0.1 }); // the gable
  }
  k.beam([-RX, TOP + up + 0.16, 0], [1.4, TOP + up + 0.16, 0], 0.26, 'slate', { col: [1.2, 1.15, 1.1] }); k.beam([2.2, TOP + up + 0.14, 0], [RX, TOP + up + 0.13, 0], 0.26, 'slate', { col: [1.2, 1.15, 1.1] }); k.beam([-RX, TOP + up - 0.06, 0], [RX, TOP + up - 0.06, 0], 0.16, 'wood', { col: oak });
  for (let x = -3.3; x < 3.6; x += 0.94) k.box(0.15, 0.2, 2 * R.outFront - 0.4, 'wood', { at: [x, TOP - 0.05, 0], col: oak }); k.box(4.8, 0.04, R.front - R.back, 'plaster', { at: [-1.35, TOP + 0.07, 0], col: lime.map((c) => c * 0.9) }); // the ceiling of the top floor, open under the hole
  for (const s of [-1]) { k.box(0.62, 5.4, 1.15, 'stone', { at: [s * (R.outX - 0.33), TOP + 2.7, 0], col: wall }); k.box(0.78, 0.18, 1.32, 'plaster', { at: [s * (R.outX - 0.33), TOP + 5.4, 0], ...CUT }); for (const z of [-0.28, 0.28]) k.cyl(0.14, 0.11, 0.42, 'plaster', { at: [s * (R.outX - 0.33), TOP + 5.7, z], col: [0.95, 0.55, 0.38], seg: 10 }); }

  // what was left behind
  const g = L[0], f = L[1], t = L[2]; k.box(0.42, 1.12, 0.2, 'plaster', { at: [-R.x + 0.21, g + 0.56, -1.0], ...CUT }); k.box(0.42, 1.12, 0.2, 'plaster', { at: [-R.x + 0.21, g + 0.56, 0.12], ...CUT }); k.box(0.52, 0.16, 1.5, 'plaster', { at: [-R.x + 0.24, g + 1.2, -0.44], ...CUT }); k.box(0.34, 1.6, 1.0, 'plaster', { at: [-R.x + 0.17, g + 2.0, -0.44], col: lime }); k.box(0.05, 1.05, 0.95, 'slate', { at: [-R.x + 0.03, g + 0.53, -0.44], col: 0.16 }); // the hearth
  k.box(1.5, 0.05, 0.8, 'wood', { at: [0.2, g + 0.44, 0.9], rot: [0, 0.3, 1.18], col: old }); for (const [x, z] of [[-0.6, -0.3], [0.6, -0.3]]) k.box(0.62, 0.07, 0.07, 'wood', { at: [0.55 + z * 0.4, g + 0.5 + x * 0.6, 0.85 + z], rot: [0, 0.3, 0.05], col: oak }); // a table on its side
  const chair = (x, y, z, yaw, over) => { const c = Math.cos(yaw), n = Math.sin(yaw), q = (a, b, h) => (over ? [x + a * c + (h - 0.2) * n, y + 0.22 + b * 0.9, z - a * n + (h - 0.2) * c] : [x + a * c + b * n, y + h, z - a * n + b * c]); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.beam(q(a, b, 0), q(a, b, b < 0 ? 0.92 : 0.44), 0.04, 'wood', { col: oak }); k.beam(q(0, -0.21, 0.45), q(0, 0.21, 0.45), 0.42, 'wood', { col: old, w2: 0.035, spin: 0 }); k.beam(q(-0.2, -0.2, 0.86), q(0.2, -0.2, 0.86), 0.05, 'wood', { col: oak }); k.beam(q(-0.2, -0.2, 0.68), q(0.2, -0.2, 0.68), 0.05, 'wood', { col: oak }); }; chair(3.1, g, -1.3, 0.8); chair(-1.0, g, -0.6, 2.2, 1); chair(0.2, f, 1.2, 2.7); chair(2.9, t, -0.6, 1.2, 1);
  for (const [x, z] of [[2.55, -2.85], [3.6, -2.85], [2.55, -0.95], [3.6, -0.95]]) k.beam([x, f, z], [x, f + (z < -2 ? 1.05 : 0.75), z], 0.05, 'wood', { col: [0.3, 0.3, 0.3], round: 1 }); for (const z of [-2.85, -0.95]) for (const y of [0.42, 0.7]) k.beam([2.55, f + y, z], [3.6, f + y, z], 0.04, 'wood', { col: [0.3, 0.3, 0.3], round: 1 }); k.box(1.0, 0.16, 1.85, 'plaster', { at: [3.08, f + 0.48, -1.9], rot: [0.03, 0.04, 0], col: [0.95, 0.9, 0.78] }); // a bed
  k.box(1.1, 0.5, 0.5, 'wood', { at: [0, f + 0.25, 2.72], col: old }); k.box(1.16, 0.06, 0.56, 'wood', { at: [0, f + 0.53, 2.7], col: oak }); k.box(0.8, 0.55, 0.55, 'wood', { at: [0.1, t + 0.28, 2.7], rot: [0, 0.1, 0], col: old }); k.box(0.5, 0.36, 0.5, 'wood', { at: [0.05, t + 0.73, 2.68], rot: [0, -0.2, 0], col: oak });
  for (let i = 0; i < 46; i++) { const n = (q) => noise(i * 7.3 + q), y = i < 14 ? g : i < 22 ? f : t, x = i < 22 ? -3.4 + n(1) * 6.8 : 0.6 + n(1) * 3, z = i < 22 ? -1.7 + n(2) * 4.6 : -0.5 + n(2) * 3.2, w = 0.08 + n(3) * 0.22; k.box(w, 0.03 + n(4) * 0.1, w * 0.8, n(5) > 0.5 ? 'plaster' : 'slate', { at: [x, y + 0.03, z], rot: [n(6) * 0.4, n(7) * 6, n(8) * 0.4], col: 0.7 + n(9) * 0.4, tint: 0 }); } k.beam([1.2, t + 0.05, 2.2], [3.4, t + 1.5, 0.2], 0.1, 'wood', { col: oak }); k.beam([1.6, t + 0.05, 0.4], [3.5, t + 0.12, 2.3], 0.1, 'wood', { col: oak }); // fallen plaster, slates and rafters
}
/** The door, hung on its right-hand side: the origin is the lower hinge. */
export function villadoor(k) {
  const w = D.x1 - D.x0 - 0.04, h = D.head - L[0] - 0.05; for (let i = 0; i < 5; i++) k.box(w / 5 - 0.008, h, 0.045, 'wood', { at: [-w / 5 * (i + 0.5), h / 2, 0], col: paint.map((c) => c * (0.78 + noise(i * 2.2) * 0.25)), tint: 0 });
  for (const y of [0.32, h - 0.32]) k.box(w - 0.06, 0.12, 0.03, 'wood', { at: [-w / 2, y, 0.035], col: paint.map((c) => c * 0.7), tint: 0 }); k.beam([-0.1, 0.36, 0.036], [-w + 0.1, h - 0.36, 0.036], 0.12, 'wood', { col: paint.map((c) => c * 0.7), w2: 0.03 }); k.box(0.04, 0.16, 0.12, 'slate', { at: [-w + 0.09, 1.0, 0], col: 0.5 });
}
/** What is left of the house when it has come down: stumps of wall round a heap of its stones. */
export function rubble(k) {
  const n = (i) => noise(i * 3.7 + 0.31); let i = 0; const X = R.outX - 0.22, Z = R.outFront - 0.22, stump = (x, z, w, d, h) => k.solid([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], [[x - w / 2 + 0.06, z - d / 2 + 0.05], [x + w / 2 - 0.06, z - d / 2 + 0.05], [x + w / 2 - 0.06, z + d / 2 - 0.05], [x - w / 2 + 0.06, z + d / 2 - 0.05]], -0.5, [h, h * (0.7 + n(++i) * 0.5), h * (0.8 + n(++i) * 0.5), h * (0.75 + n(++i) * 0.4)], 'stone', { col: wall, tint: 0.1 });
  for (let x = -X + 0.6; x < X; x += 1.2) for (const z of [-Z, Z]) { const c = Math.abs(x) > 2.8 ? 1.5 : 0.55; stump(x, z, 1.2, 0.45, c * (0.6 + n(++i) * 0.7)); } for (let z = -Z + 0.8; z < Z - 0.3; z += 1.2) for (const x of [-X, X]) stump(x, z, 0.45, 1.2, (Math.abs(z) > 2 ? 1.6 : 0.7) * (0.6 + n(++i) * 0.7)); stump(-X + 0.1, 0, 0.7, 1.3, 3.1);
  k.taper(7.6, 0.9, 6.3, 0.35, 'stone', { at: [0, 0.2, 0], col: [0.62, 0.6, 0.55], rep: 0.6 }); for (let j = 0; j < 210; j++) { const a = n(++i) * 6.283, r = Math.sqrt(n(++i)), x = Math.sin(a) * r * 4.9, z = Math.cos(a) * r * 4.2, h = Math.max(0, 0.75 * (1 - Math.hypot(x / 4, z / 3.4))), w = 0.16 + n(++i) * 0.42, sl = n(++i); k.box(w, sl > 0.78 ? 0.03 : w * (0.4 + n(++i) * 0.4), w * (0.6 + n(++i) * 0.4), sl > 0.78 ? 'slate' : sl > 0.7 ? 'plaster' : 'stone', { at: [x, h + 0.06 + n(++i) * 0.12, z], rot: [(n(++i) - 0.5) * 1.1, n(++i) * 6.3, (n(++i) - 0.5) * 1.1], col: 0.75 + n(++i) * 0.4, rep: 0.8, tint: 0.1 }); }
  for (let j = 0; j < 14; j++) { const x = (n(++i) - 0.5) * 5.5, z = (n(++i) - 0.5) * 4.4, a = n(++i) * 6.3, l = 1 + n(++i) * 1.7, t = n(++i) * 1.3; k.beam([x, 0.4, z], [x + Math.sin(a) * l, 0.5 + t, z + Math.cos(a) * l], 0.12, 'wood', { col: [0.4, 0.36, 0.32] }); }
}
