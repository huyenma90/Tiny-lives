// One sortie of the dive bomber, worked out before it starts: roll, climb, dive, turn for home, land, park.
// The simulation reads the moments from it and the picture reads the plane from it, so the two cannot disagree.
// As every plane keeps to its plan, a new one is laid around those already under way (clearance), and no two ever meet.
import { clamp, lerp, smooth } from './util.js';

const STEP = 0.1;
/** Where the plane of a hangar stands when nothing is asked of it: its tail under the roof, its nose well clear of the wings of whoever rolls past. */
export const standOf = (map, slot) => ({ x: map.strip.x - 15.5, z: slot.z });

/** `far`: how many metres further out it goes before it turns in to land, to come home later. */
export function sortie(map, slot, tx, tz, far = 0) {
  const A = map.strip, gy = A.y, st = standOf(map, slot), dir = slot.z > 1 ? -1 : 1, end = A.len / 2, ty = Math.max(0, map.height(tx, tz)); // always the longer way down the strip
  // after the strip it turns inland-to-sea on a steady circle until its nose is on the target
  const R = 50, z0 = end + 34, round = (a) => [A.x + R * (1 - Math.cos(a)), dir * (z0 + R * Math.sin(a))]; let turn = 0, off = 9; for (let a = 0.2; a < 3.6; a += 0.02) { const [x, z] = round(a), w = Math.atan2(tx - x, (tz - z) * dir) - a, d = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); if (d < off) { off = d; turn = a; } }
  const W2 = round(turn), arc = [0.33, 0.67].map((f) => { const [x, z] = round(turn * f); return [x, gy + 12 + 34 * f, z, 46 + 8 * f]; }); let hx = tx - W2[0], hz = tz - W2[1]; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl; const nx = -hz * -dir, nz = hx * -dir, side = nz * dir > 0 ? 1 : -1; // turns back on its own side
  const at = (f, s, y) => [tx + hx * f + nx * s * side, ty + y, tz + hz * f + nz * s * side];
  // x, height, z, speed there, mark
  const P = [
    [st.x, gy, st.z, 2.5], [st.x + 5, gy, st.z, 5], [A.x - 4, gy, st.z + dir * 1.5, 6, 'out'], [A.x, gy, st.z + dir * 9, 9, 'roll'], [A.x, gy, lerp(st.z + dir * 9, dir * (end - 6), 0.5), 25], [A.x, gy + 0.05, dir * (end - 6), 35, 'off'], [A.x, gy + 9, dir * (end + 30), 43], ...arc, [W2[0], gy + 50, W2[1], 56],
    ...(hl > 260 ? [[...at(-168, 0, 102), 62]] : []), [...at(-96, 0, 98), 64, 'dive'], [...at(-26, 0, 36), 76, 'drop'], [...at(30, 0, 19), 74], [...at(104, 16, 44), 66], [...at(168, 92, 68), 60, 'away'], [...at(108, 188, 76), 58],
    [A.x + 130, gy + 72, dir * (end + 235 + far), 54], [A.x + 34, gy + 48, dir * (end + 205 + far), 46], ...(far ? [[A.x + 4, gy + 44, dir * (end + 150 + far), 46]] : []), [A.x + 1, gy + 24, dir * (end + 105), 40], [A.x, gy + 5, dir * (end + 18), 34], [A.x, gy, dir * (end - 12), 31, 'touch'], [A.x, gy, lerp(dir * (end - 12), st.z, 0.5), 22.5], [A.x, gy, st.z + dir * 10, 8], [A.x - 3, gy, st.z + dir * 2, 6], [A.x - 9, gy, st.z, 4, 'clear'], [st.x + 1.5, gy, st.z, 2.5], [st.x, gy, st.z, 1.2, 'in'],
  ];
  // a smooth line through them, cut into short pieces
  const Q = [], marks = {}, ti = (i) => P[clamp(i, 0, P.length - 1)]; for (let i = 0; i < P.length - 1; i++) { const a = ti(i - 1), b = ti(i), c = ti(i + 1), d = ti(i + 2), l1 = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), n = Math.max(3, Math.ceil(l1 / 1.5)), l0 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || l1, l2 = Math.hypot(d[0] - c[0], d[1] - c[1], d[2] - c[2]) || l1; if (b[4]) marks[b[4]] = Q.length;
    for (let j = 0; j < n; j++) { const u = j / n, u2 = u * u, u3 = u2 * u, o = [0, 0, 0]; for (let k = 0; k < 3; k++) { const m1 = ((b[k] - a[k]) / l0 * 0.5 + (c[k] - b[k]) / l1 * 0.5) * l1, m2 = ((c[k] - b[k]) / l1 * 0.5 + (d[k] - c[k]) / l2 * 0.5) * l1; o[k] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m2; } o[3] = Math.sqrt(lerp(b[3] ** 2, c[3] ** 2, u)); o[1] = Math.max(o[1], gy > o[1] && i < 5 ? gy : -9); Q.push(o); } }
  const last = P.at(-1); marks.in = Q.length; Q.push([last[0], last[1], last[2], last[3]]);
  const when = [0]; for (let i = 1; i < Q.length; i++) when.push(when[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1], Q[i][2] - Q[i - 1][2]) / Math.max(0.8, (Q[i][3] + Q[i - 1][3]) / 2));
  const T = when.at(-1), n = Math.ceil(T / STEP) + 1, S = new Float32Array(n * 3), mk = {}; for (const [k, i] of Object.entries(marks)) mk[k] = when[i]; for (let i = 0, j = 0; i < n; i++) { const t = Math.min(T, i * STEP); while (j < Q.length - 2 && when[j + 1] < t) j++; const f = clamp((t - when[j]) / Math.max(1e-6, when[j + 1] - when[j])); for (let k = 0; k < 3; k++) S[i * 3 + k] = lerp(Q[j][k], Q[j + 1][k], f); }
  return { S, n, T, gy, marks: mk, turn: 3.2, end: T + 3.2 };
}
/** Where the plane is at time t, how it points, and how far its tail has come up (0 on its tail wheel, 1 flying). */
export function poseAt(p, t, out = {}) {
  const at = (u, k) => { const f = clamp(u / STEP, 0, p.n - 1.001), i = Math.floor(f); return lerp(p.S[i * 3 + k], p.S[(i + 1) * 3 + k], f - i); }, c = clamp(t, 0, p.T), a = Math.max(0, c - 0.25), b = Math.min(p.T, c + 0.25), dx = at(b, 0) - at(a, 0), dy = at(b, 1) - at(a, 1), dz = at(b, 2) - at(a, 2), v = Math.hypot(dx, dy, dz) / Math.max(0.05, b - a);
  out.x = at(c, 0); out.y = at(c, 1); out.z = at(c, 2); out.v = v; out.yaw = Math.atan2(dx, dz); out.pitch = Math.atan2(dy, Math.hypot(dx, dz)); out.up = out.y - p.gy; const air = c > p.marks.off && c < p.marks.touch; out.tail = air ? 1 : c <= p.marks.off ? smooth(15, 27, v) : smooth(12, 26, v);
  const y2 = (u) => { const q = Math.min(p.T, u + 0.35), r = Math.max(0, u - 0.35); return Math.atan2(at(q, 0) - at(u, 0), at(q, 2) - at(u, 2)) - Math.atan2(at(u, 0) - at(r, 0), at(u, 2) - at(r, 2)); }; let w = air ? y2(c) : 0; w = Math.atan2(Math.sin(w), Math.cos(w)) / 0.35; out.bank = clamp((w * v) / 9.8, -1.15, 1.15) * smooth(3, 14, out.up);
  if (t < 0.6) out.yaw = Math.PI / 2; // starts as it stood, nose to the strip
  if (t > p.T - 0.3) { const f = smooth(p.T, p.end, t); out.yaw = -Math.PI / 2 + Math.PI * f; out.v = 0; } return out; // the crew swings it round by the tail
}

const GAP = 1, NEAR = 20, HIGH = 25, FAST = 160; // seconds between two planes at one place, metres between them on the ground and in the air, and how fast they can close in
/** When a plane has the strip to itself: from turning on to it until it is off the ground, and from just before it touches down until it has turned off. */
const taking = (p) => [p.marks.out, p.marks.off + 0.5], landing = (p) => [p.marks.touch - 3, p.marks.clear];
/** Would a plane that starts on plan `a` in `wait` seconds get in the way of one that is `tb` seconds into plan `b` now? Only the part of `a` from `from` to `to` is looked at, and its turn on the strip, `turn`. */
function meets(a, wait, b, tb, from, to, turn) {
  const d = tb + wait; for (const [u, v] of [taking(b), landing(b)]) if (turn[0] + d < v + GAP && turn[1] + d > u - GAP) return true;
  const P = a.S, Q = b.S, low = a.gy + 3; for (let t = from; t < to;) {
    const u = t + d; if (u - GAP > b.T) return false; if (u + GAP < 0) { t = -GAP - d + 0.01; continue; } // one that stands at its hangar is in nobody's way
    const i = clamp(Math.round(t / STEP), 0, a.n - 1) * 3; let room = 1e9; for (let s = -GAP; s <= GAP; s += 0.5) { if (u + s < 0 || u + s > b.T) continue; const j = clamp(Math.round((u + s) / STEP), 0, b.n - 1) * 3; room = Math.min(room, Math.hypot(P[i] - Q[j], P[i + 1] - Q[j + 1], P[i + 2] - Q[j + 2]) - (P[i + 1] < low && Q[j + 1] < low ? NEAR : HIGH)); }
    if (room < 0) return true; t += Math.max(0.2, Math.min(room, 1e3) / FAST); } return false;
}
/** The plan for a plane that is sent out now, while `others` ({ plan, t }) are under way: the same sortie, but it stays at its hangar for `wait` seconds until the strip is free, and comes home
 *  by a longer way if somebody else would be on the strip just then. Once all the others are back nothing is in its way any more, so there always is such a plan and nobody waits for ever. */
export function clearance(map, slot, tx, tz, others) {
  const first = sortie(map, slot, tx, tz), home = []; const free = (p, wait, from, to, turn) => !others.some((o) => meets(p, wait, o.plan, o.t, from, to, turn)); const last = others.reduce((m, o) => Math.max(m, o.plan.T - o.t + GAP), 0);
  for (let wait = 0; wait < last; wait += 0.25) { if (!free(first, wait, 0, first.marks.away, taking(first))) continue; for (let i = 0; i < 40; i++) { const p = home[i] ||= i ? sortie(map, slot, tx, tz, i * 30) : first; if (free(p, wait, p.marks.away, p.T, landing(p))) return Object.assign(p, { wait }); } } return Object.assign(first, { wait: last });
}
