// How a hand closes round a thing. The hand is the soldier's own, with its real skin; the thing is a mesh. The palm is laid
// against the surface and every finger bends until it touches, so that no finger ends up inside the metal and none hovers
// beside it. Works on plain arrays, in the browser and in node.
//
// The hand's own space: origin at the wrist, +z along the fingers, +y out of the palm, x across it.

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), RAD = Math.PI / 180;
/** Quaternions as [x, y, z, w]. */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]], qax = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
const qmat = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** The rotation that takes the hand's own axes to fingers f and palm n. */
const qbasis = (f, n) => { const z = unit(f), y = unit(add(n, z, -dot(n, z))), x = cross(y, z), m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], t = m[0] + m[4] + m[8]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; } else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; } else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; } else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; } return q; };

/** Signed distance to a mesh in a box round `c`: below zero is inside. P: points, I: corner indices. */
export function field(P, I, c, r = 0.15, h = 0.003, band = 0.03) {
  const n = Math.ceil(2 * r / h) + 1, lo = c.map((x) => x - r), D = new Float32Array(n * n * n).fill(band), votes = new Uint8Array(n * n * n), T = [];
  for (let i = 0; i < I.length; i += 3) { const t = [P[I[i]], P[I[i + 1]], P[I[i + 2]]]; if (![0, 1, 2].some((k) => Math.max(t[0][k], t[1][k], t[2][k]) < lo[k] - band || Math.min(t[0][k], t[1][k], t[2][k]) > c[k] + r + band)) T.push(t); }
  const near = (p, [a, b, d]) => { // squared distance from a point to a triangle
    const ab = sub(b, a), ac = sub(d, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return dot(ap, ap);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return dot(bp, bp); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const q = sub(ap, add([0, 0, 0], ab, d1 / (d1 - d3))); return dot(q, q); }
    const cp = sub(p, d), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return dot(cp, cp); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const q = sub(ap, add([0, 0, 0], ac, d2 / (d2 - d6))); return dot(q, q); }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6), q = sub(bp, add([0, 0, 0], sub(d, b), w)); return dot(q, q); }
    const k = 1 / (va + vb + vc), q = sub(ap, add(add([0, 0, 0], ab, vb * k), ac, vc * k)); return dot(q, q); };
  for (const t of T) { const a = [0, 1, 2].map((k) => clamp(Math.floor((Math.min(t[0][k], t[1][k], t[2][k]) - band - lo[k]) / h), 0, n - 1)), b = [0, 1, 2].map((k) => clamp(Math.ceil((Math.max(t[0][k], t[1][k], t[2][k]) + band - lo[k]) / h), 0, n - 1)), p = [0, 0, 0];
    for (let z = a[2]; z <= b[2]; z++) { p[2] = lo[2] + z * h; for (let y = a[1]; y <= b[1]; y++) { p[1] = lo[1] + y * h; for (let x = a[0]; x <= b[0]; x++) { p[0] = lo[0] + x * h; const o = x + n * (y + n * z), d = D[o]; const e = near(p, t); if (e < d * d) D[o] = Math.sqrt(e); } } } }
  // inside or outside: along each of the three axes the walls passed are counted, and two of three have the say
  const all = []; for (let i = 0; i < I.length; i += 3) all.push([P[I[i]], P[I[i + 1]], P[I[i + 2]]]); let vol = 0; for (const [a, b, d] of all) vol += dot(a, cross(b, d)); const S = vol < 0 ? -1 : 1, STEP = [1, n, n * n];
  for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, v = (k + 2) % 3, cols = Array.from({ length: n * n }, () => null);
    for (const [a, b, d] of all) { const m = (b[u] - a[u]) * (d[v] - a[v]) - (b[v] - a[v]) * (d[u] - a[u]); if (Math.abs(m) < 1e-14) continue; const e = 1e-5, u0 = clamp(Math.ceil((Math.min(a[u], b[u], d[u]) - lo[u] - e) / h), 0, n), u1 = Math.min(n - 1, Math.floor((Math.max(a[u], b[u], d[u]) - lo[u] - e) / h)), v0 = clamp(Math.ceil((Math.min(a[v], b[v], d[v]) - lo[v] - e) / h), 0, n), v1 = Math.min(n - 1, Math.floor((Math.max(a[v], b[v], d[v]) - lo[v] - e) / h));
      for (let i = u0; i <= u1; i++) for (let j = v0; j <= v1; j++) { const pu = lo[u] + i * h + e, pv = lo[v] + j * h + e * 0.7, s = ((pu - a[u]) * (d[v] - a[v]) - (pv - a[v]) * (d[u] - a[u])) / m, t = ((b[u] - a[u]) * (pv - a[v]) - (b[v] - a[v]) * (pu - a[u])) / m; if (s < 0 || t < 0 || s + t > 1) continue; (cols[i + n * j] ||= []).push([a[k] + s * (b[k] - a[k]) + t * (d[k] - a[k]), m > 0 ? S : -S]); } }
    cols.forEach((L, q) => { if (!L) return; L.sort((x, y) => x[0] - y[0]); const i = q % n, j = (q - i) / n; let w = 0, g = 0; for (let s = 0; s < n; s++) { const x = lo[k] + s * h; while (g < L.length && L[g][0] <= x) w -= L[g++][1]; if (w > 0) votes[i * STEP[u] + j * STEP[v] + s * STEP[k]]++; } }); }
  for (let i = 0; i < D.length; i++) if (votes[i] >= 2) D[i] = -D[i];
  return (x, y, z) => { const a = (x - lo[0]) / h, b = (y - lo[1]) / h, d = (z - lo[2]) / h; if (a < 0 || b < 0 || d < 0 || a >= n - 1 || b >= n - 1 || d >= n - 1) return band; const i = a | 0, j = b | 0, k = d | 0, s = a - i, t = b - j, w = d - k, o = i + n * (j + n * k), nn = n * n;
    return ((D[o] * (1 - s) + D[o + 1] * s) * (1 - t) + (D[o + n] * (1 - s) + D[o + n + 1] * s) * t) * (1 - w) + ((D[o + nn] * (1 - s) + D[o + nn + 1] * s) * (1 - t) + (D[o + nn + n] * (1 - s) + D[o + nn + n + 1] * s) * t) * w; };
}
/** A round bar from a to b. */
export const bar = (a, b, r) => { const d = sub(b, a), l = dot(d, d); return (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], t = clamp(dot(p, d) / l, 0, 1); return len(add(p, d, -t)) - r; }; };

/** Puts a dumped hand into its own space. */
export function prepare(H, side) {
  const q0 = qbasis(H.f, H.n), m = qmat(qinv(q0)), own = (p) => mv(m, sub(p, H.at[0])), J = H.at.map((p) => own(p)), V = H.V.map((v) => ({ p: own(v), w: v.slice(3).map((w, i) => [i, w]).filter((x) => x[1] > 0.02) })), idx = side === 'l' ? 1 : -1;
  const F = [0, 1, 2, 3, 4].map((k) => { const j = [1 + k * 3, 2 + k * 3, 3 + k * 3], tip = V.filter((v) => v.w.some(([b, w]) => b === j[2] && w > 0.6)).map((v) => v.p).reduce((a, b) => (dot(sub(b, J[j[2]]), sub(J[j[2]], J[j[1]])) > dot(sub(a, J[j[2]]), sub(J[j[2]], J[j[1]])) ? b : a)); const d = unit(sub(tip, J[j[0]])), bend = unit(cross(sub(J[j[1]], J[j[0]]), sub(J[j[2]], J[j[1]])));
    const ang = (a, b) => Math.acos(clamp(dot(unit(a), unit(b)), -1, 1)) / RAD; return { j, tip, axis: k ? unit(cross(d, [0, 1, 0])) : bend, rest: [ang(sub(J[j[1]], J[j[0]]), sub(J[j[2]], J[j[1]])), ang(sub(J[j[2]], J[j[1]]), sub(tip, J[j[2]]))] }; }); // rest: how far the finger is bent as it is bound
  // the thumb's pad looks half at the palm and half at the fingers
  const at = (v) => { let b = 0; for (const [i, w] of v.w) if (w > (v.w.find((x) => x[0] === b)?.[1] || 0)) b = i; return b; };
  for (const v of V) v.b = at(v);
  return { side, idx, q0, J, V, F, tri: H.tri, H };
}
/** Rotations of the fifteen finger bones for the given angles. A: 5 x [spread, bend 1, 2, 3], degrees; the thumb's first is how far it swings in front of the palm. */
function posed(h, A) {
  const Q = [[0, 0, 0, 1]], O = [h.J[0]]; h.F.forEach((f, k) => { const a = A[k]; let q = k ? qmul(qax([0, 1, 0], a[0] * RAD), qax(f.axis, a[1] * RAD)) : qmul(qax([0, 0, 1], h.idx * a[0] * RAD), qax(f.axis, a[1] * RAD)), o = h.J[f.j[0]]; Q[f.j[0]] = q; O[f.j[0]] = o;
    for (const i of [1, 2]) { o = add(o, mv(qmat(q), sub(h.J[f.j[i]], h.J[f.j[i - 1]]))); q = qmul(q, qax(f.axis, a[i + 1] * RAD)); Q[f.j[i]] = q; O[f.j[i]] = o; } });
  return { Q, O, M: Q.map(qmat) };
}
const skin = (h, S, v) => { const o = [0, 0, 0]; let t = 0; for (const [b, w] of v.w) { const p = add(S.O[b], mv(S.M[b], sub(v.p, h.J[b]))); o[0] += p[0] * w; o[1] += p[1] * w; o[2] += p[2] * w; t += w; } return [o[0] / t, o[1] / t, o[2] / t]; };
export const mesh = (h, g) => { const S = posed(h, g.A), m = qmat(g.q); return h.V.map((v) => add(mv(m, skin(h, S, v)), g.p)); };

const LO = [[-10, -25, -10, -20], [-9, -20, -34, -18], [-6, -20, -34, -18], [-6, -20, -34, -18], [-9, -20, -34, -18]], HI = [[75, 35, 45, 60], [9, 75, 66, 48], [6, 75, 66, 48], [6, 75, 66, 48], [9, 75, 66, 48]];
/** Closes a hand round `sdf`. at: where the middle of the palm touches, f and n: fingers and palm there, trigger: where the index finger's pad goes.
 *  Returns the wrist, the hand's turn and the turns of the finger bones, all in the space of the thing held. */
export function grasp(h, sdf, { at, f, n, trigger = null, turn = 14, slide = 0.012, open = 0, steps = 18000, tries = 3, seed = 7, thumb = [25, 0, 5, 10], look = null }) {
  let s = seed; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, G = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
  const q1 = qbasis(f, n), palm = [0, 0.028, 0.075], back = mv(qmat(q1), palm), home = sub(at, back);
  // a few hundred points of skin are enough: every third one, and all those of the finger pads
  const pts = h.V.filter((v, i) => v.b || i % 2 === 0), group = pts.map((v) => v.b), pal = pts.map((v) => v.b === 0 && v.p[1] > 0.004 && v.p[2] > 0.02), quad = pts.map((v) => (v.p[2] > 0.075 ? 1 : 0) + (v.p[0] > h.J[7][0] * 0.5 ? 2 : 0));
  const score = (x, say) => { const S = posed(h, x.A), m = qmat(x.q), near = new Float64Array(16).fill(1), P4 = [1, 1, 1, 1]; let pen = 0, deep = 0;
    pts.forEach((v, i) => { const p = mv(m, skin(h, S, v)), d = sdf(p[0] + x.p[0], p[1] + x.p[1], p[2] + x.p[2]); if (d < 0) { pen += d * d; if (d < deep) deep = d; } if (group[i]) { if (d < near[group[i]]) near[group[i]] = d; } else if (pal[i] && d < P4[quad[i]]) P4[quad[i]] = d; });
    let c = pen * 9e4 + deep * deep * 6e5; const gap = (d, w) => { const g = Math.max(0, d - 0.0012); c += w * g * g * 1e5; };
    for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) { if (k === 1 && trigger) continue; if (k > 0 && 1 + k * 3 + i > 0) gap(Math.min(near[1 + k * 3 + i], 0.03), [0.5, 0.8, 1][i] * (open ? 0.2 : 1)); else gap(Math.min(near[1 + i], 0.03), [0, 0.5, 1][i]); }
    P4.forEach((d) => gap(Math.min(d, 0.03), 0.7));
    // the index finger on the trigger
    if (trigger) { const t = h.F[1], q = t.j[2], tip = add(S.O[q], mv(S.M[q], add(sub(t.tip, h.J[q]), [0, 0.004, -0.006]))), w = add(mv(m, tip), x.p), e = len(sub(w, trigger)); c += e * e * 9e4; }
    // what a hand can do without hurting
    x.A.forEach((a, k) => { if (!k) { c += ((a[0] - thumb[0]) / 20) ** 2 * 0.5 + ((a[1] - thumb[1]) / 15) ** 2 * 0.5 + ((a[2] - thumb[2]) / 25) ** 2 * 0.4 + ((a[3] - thumb[3]) / 25) ** 2 * 0.4; return; } c += (a[0] / 7) ** 2 * 0.12 + ((a[3] + h.F[k].rest[1] - (a[2] + h.F[k].rest[0]) * 0.62) / 22) ** 2 * 0.3; if (k > 1 && !(k === 2 && trigger)) { const b = x.A[k - 1]; c += (((a[1] - b[1]) / 22) ** 2 + ((a[2] - b[2]) / 26) ** 2) * 0.12; } });
    const dq = qmul(qinv(q1), x.q), ang = 2 * Math.asin(Math.min(1, Math.hypot(dq[0], dq[1], dq[2]))) / RAD; c += (ang / turn) ** 2 * 1.2 + (len(sub(x.p, home)) / slide) ** 2 * 0.6;
    // the thumb must not go through the other fingers
    const T = [S.O[1], S.O[2], S.O[3], add(S.O[3], mv(S.M[3], sub(h.F[0].tip, h.J[3])))]; for (let k = 1; k < 5; k++) { const j = h.F[k].j, L = [S.O[j[0]], S.O[j[1]], S.O[j[2]], add(S.O[j[2]], mv(S.M[j[2]], sub(h.F[k].tip, h.J[j[2]])))]; for (let a = 1; a < 3; a++) for (let b = 0; b < 3; b++) { const d = segs(T[a], T[a + 1], L[b], L[b + 1]) - 0.0165; if (d < 0) c += d * d * 1.2e5; } }
    if (say) Object.assign(say, { cost: c, deep: -deep * 1000, near: [...near].slice(1).map((d) => +(d * 1000).toFixed(1)), palm: P4.map((d) => +(d * 1000).toFixed(1)), turned: ang, slid: len(sub(x.p, home)) * 1000 }); return c; };
  // Several tries. Each starts with an open hand that comes in until the palm lies on the thing; then every finger finds its way round, and
  // then everything gives a little until nothing is inside and nothing hovers.
  const nn = unit(n); let best = null, bc = Infinity;
  for (let go = 0; go < tries; go++) {
    let x0 = { q: q1, p: go ? add(home, [G() * 0.006, G() * 0.006, G() * 0.008]) : home, A: [[clamp(thumb[0], 30, 70), -20, -10, -15], ...[1, 2, 3, 4].map(() => [0, -15, -30, -15])] }, c0, bk = 0.05;
    const hits = (x) => { const S = posed(h, x.A), m = qmat(x.q); let d = 1; for (const v of pts) { if (v.b) continue; const p = mv(m, skin(h, S, v)); d = Math.min(d, sdf(p[0] + x.p[0], p[1] + x.p[1], p[2] + x.p[2])); if (d < -0.001) return true; } return false; };
    while (bk > -0.03 && !hits({ ...x0, p: add(x0.p, nn, -bk + 0.002) })) bk -= 0.002; x0 = { ...x0, p: add(x0.p, nn, -bk) }; c0 = score(x0);
    for (const k of [4, 3, 2, 1, 0]) { let bestA = x0.A[k]; for (let i = 0; i < 500; i++) { const A = x0.A.slice(), t = R(), u = R(); A[k] = k ? [G() * 2, -15 + t * 85, -30 + u * 90, -15 + (u + (R() - 0.5) * 0.5) * 55] : i % 2 ? LO[0].map((v, q) => v + R() * (HI[0][q] - v)) : thumb.map((v) => v + G() * 14); A[k] = A[k].map((v, q) => clamp(v, LO[k][q], HI[k][q])); const c = score({ ...x0, A }); if (c < c0) { c0 = c; bestA = A[k]; } } x0.A = x0.A.slice(); x0.A[k] = bestA; }
    const N = Math.round(steps / tries); for (let i = 0; i < N; i++) { const cool = Math.max(0.05, 1 - i / N) ** 1.3, x = { q: x0.q, p: x0.p, A: x0.A }, what = R();
      if (what < 0.22) { x.p = x0.p.map((v) => v + G() * 0.004 * cool); } else if (what < 0.36) { x.q = qmul(qax(unit([G(), G(), G()]), G() * 6 * RAD * cool), x0.q); const l = Math.hypot(...x.q); x.q = x.q.map((v) => v / l); if (R() < 0.6) x.p = add(add(x0.p, mv(qmat(x0.q), palm)), mv(qmat(x.q), palm), -1); }
      else { const k = Math.floor(R() * 5), a = x0.A[k].slice(); for (let j = 0; j < 4; j++) if (R() < 0.6) a[j] = clamp(a[j] + G() * (j || !k ? 18 : 4) * cool, LO[k][j], HI[k][j]); x.A = x0.A.slice(); x.A[k] = a; }
      const c = score(x); if (c < c0) { c0 = c; x0 = x; } }
    if (c0 < bc) { bc = c0; best = x0; }
  }
  const say = {}; score(best, say); if (look) Object.assign(look, say); return best;
}
function segs(p1, q1, p2, q2) { const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b; let s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } return len(sub(add(p1, d1, s), add(p2, d2, t))); }
/** What the poser needs: wrist, hand bone and finger bones, in the held thing's space. */
export function toBones(h, g) { const S = posed(h, g.A), q0 = h.q0; return { p: g.p, f: mv(qmat(g.q), [0, 0, 1]), n: mv(qmat(g.q), [0, 1, 0]), fingers: h.H.names.slice(1).map((name, i) => ({ name, q: qmul(qmul(qinv(h.H.q[0]), qmul(q0, qmul(S.Q[i + 1], qinv(q0)))), h.H.q[i + 1]) })) }; }
