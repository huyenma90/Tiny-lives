// Lays one cell of a picture over a shape of any size. The picture runs on by being mirrored at the edge of its cell, and a
// mirrored picture turns back along a line. A face must have points on that line, or both its ends show the same spot of the
// picture and everything between them is smeared into stripes. So each face is moved to where no line crosses it, and one
// that is larger than the picture is cut along the lines.

/** Which way a face looks: 0 up or down, 1 along x, 2 along z. Nearly equal counts as equal, so that both halves of a square agree. */
const side = (x, y, z) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), e = 1e-4 * (a + b + c); return b > a + e && b > c + e ? 0 : a > c + e ? 1 : 2; };
/** Keeps the part of a shape where `k`-th number of each point lies on one side of a line. */
const cut = (L, k, line, above) => {
  const out = [], d = (p) => (above ? p[k] - line : line - p[k]);
  for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], da = d(a), db = d(b); if (da >= 0) out.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const t = da / (da - db), p = a.map((v, n) => v + (b[n] - v) * t); p[k] = line; out.push(p); } }
  return out;
};
const E = 1e-5;

/**
 * `pos`, `nor`: three numbers a point, `idx`: three points a face, `rep`: pictures per metre, `off`: where in the picture to begin.
 * Gives back { p, n, t, i }: points, normals, places in the picture from 0 to 1, and faces.
 */
export function fold(pos, nor, idx, rep, off = [0, 0]) {
  const F = [], box = new Map(), p = [], n = [], t = [], I = [], known = new Map();
  for (let f = 0; f < idx.length; f += 3) {
    const v = [idx[f], idx[f + 1], idx[f + 2]], [a, b, c] = v.map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), e = b.map((q, k) => q - a[k]), g = c.map((q, k) => q - a[k]), x = e[1] * g[2] - e[2] * g[1], y = e[2] * g[0] - e[0] * g[2], z = e[0] * g[1] - e[1] * g[0]; if (Math.hypot(x, y, z) < 1e-12) continue;
    const s = side(x, y, z), key = s * 2 + ([y, x, z][s] > 0 ? 1 : 0), B = box.get(key) || [Infinity, -Infinity, Infinity, -Infinity], st = [a, b, c].map((q) => [(s === 1 ? q[2] : q[0]) * rep + off[0], (s === 0 ? q[2] : q[1]) * rep + off[1]]);
    for (const [u, w] of st) { B[0] = Math.min(B[0], u); B[1] = Math.max(B[1], u); B[2] = Math.min(B[2], w); B[3] = Math.max(B[3], w); } box.set(key, B); F.push([key, v, st]);
  }
  // a side of the shape that is smaller than the picture is moved off the line, by as little as will do
  const move = new Map(); for (const [key, B] of box) move.set(key, [0, 2].map((k) => { const lo = B[k], hi = B[k + 1], line = Math.floor(lo + E) + 1; return hi <= line + E || hi - lo > 1 + E ? 0 : hi - line < line - lo ? line - hi : line - lo; }));
  const put = (q) => { p.push(q[2], q[3], q[4]); const l = Math.hypot(q[5], q[6], q[7]) || 1; n.push(q[5] / l, q[6] / l, q[7] / l); return p.length / 3 - 1; }, back = (x, c) => Math.max(0, Math.min(1, c & 1 ? c + 1 - x : x - c));
  for (const [key, v, st] of F) {
    const m = move.get(key), L = v.map((i, k) => [st[k][0] + m[0], st[k][1] + m[1], pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]), lo = [0, 1].map((k) => Math.floor(Math.min(L[0][k], L[1][k], L[2][k]) + E)), hi = [0, 1].map((k) => Math.max(lo[k] + 1, Math.ceil(Math.max(L[0][k], L[1][k], L[2][k]) - E)));
    if (hi[0] - lo[0] === 1 && hi[1] - lo[1] === 1) { for (let k = 0; k < 3; k++) { const id = v[k] * 6 + key; let at = known.get(id); if (at === undefined) { known.set(id, (at = put(L[k]))); t.push(back(L[k][0], lo[0]), back(L[k][1], lo[1])); } I.push(at); } continue; }
    for (let c = lo[0]; c < hi[0]; c++) { const S = cut(cut(L, 0, c, true), 0, c + 1, false); if (S.length < 3) continue; for (let r = lo[1]; r < hi[1]; r++) { const C = cut(cut(S, 1, r, true), 1, r + 1, false); if (C.length < 3) continue; const at = C.map((q) => { const o = put(q); t.push(back(q[0], c), back(q[1], r)); return o; }); for (let k = 2; k < at.length; k++) I.push(at[0], at[k - 1], at[k]); } }
  }
  return { p, n, t, i: I };
}
