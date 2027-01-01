// The command post: a coastal command bunker of the kind that still stands at Longues-sur-Mer and IJmuiden (M262, M178).
// Cast concrete with rounded edges, a long observation slit in the bow, a map room above it, and over that an open floor for the
// rangefinder under a thick slab carried by steel posts. Front is +z, ground is y = 0.
// The walls carry two pictures: a photograph of board-marked concrete that repeats, and one sheet of stains, paint and shadow made
// for this building alone (tools/bake/post.mjs), laid out by the second set of coordinates worked out here.
import * as THREE from 'three';
import { WINGS, WING_TOP } from '../sim/room.js';
import { board, relief, Pile } from './heap.js';

export const TILE = 4.8, SHEET = 2048; // metres of wall on one photograph; the size of the sheet of stains
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** An outline of [x, z, corner radius], walked once round: points with the way out and the length so far. */
function trace(out, breaks = []) {
  const n = out.length, area = out.reduce((s, p, i) => { const q = out[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), L = area > 0 ? out : [...out].reverse(), P = [];
  const fil = L.map((v, i) => { const a = L[(i + n - 1) % n], b = L[(i + 1) % n], u = [a[0] - v[0], a[1] - v[1]], w = [b[0] - v[0], b[1] - v[1]], lu = Math.hypot(...u), lw = Math.hypot(...w); u[0] /= lu; u[1] /= lu; w[0] /= lw; w[1] /= lw; const t = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1)), r = Math.max(0.02, v[2] || 0.02), d = r / Math.tan(t / 2), m = [u[0] + w[0], u[1] + w[1]], lm = Math.hypot(...m), h = r / Math.sin(t / 2); return { a: [v[0] + u[0] * d, v[1] + u[1] * d], b: [v[0] + w[0] * d, v[1] + w[1] * d], c: [v[0] + (m[0] / lm) * h, v[1] + (m[1] / lm) * h], r }; });
  let s = 0; const put = (x, z, nx, nz) => { const l = P.at(-1); if (l) s += Math.hypot(x - l.x, z - l.z); P.push({ x, z, nx, nz, s }); };
  for (let i = 0; i < n; i++) {
    const f = fil[i], g = fil[(i + 1) % n], a0 = Math.atan2(f.a[1] - f.c[1], f.a[0] - f.c[0]); let a1 = Math.atan2(f.b[1] - f.c[1], f.b[0] - f.c[0]); while (a1 < a0) a1 += PI * 2; const k = Math.max(1, Math.ceil((a1 - a0) / 0.2));
    for (let j = i ? 0 : k; j <= k; j++) { const a = a0 + ((a1 - a0) * j) / k; put(f.c[0] + Math.cos(a) * f.r, f.c[1] + Math.sin(a) * f.r, Math.cos(a), Math.sin(a)); } // the way round starts after the first corner
    const dx = g.a[0] - f.b[0], dz = g.a[1] - f.b[1], l = Math.hypot(dx, dz), q = Math.max(1, Math.ceil(l / 1.6)), nx = dz / l, nz = -dx / l; if (l > 1e-3) for (let j = 1; j < q; j++) put(f.b[0] + (dx * j) / q, f.b[1] + (dz * j) / q, nx, nz);
    if (i === n - 1) { const e = fil[0], b0 = Math.atan2(e.a[1] - e.c[1], e.a[0] - e.c[0]); let b1 = Math.atan2(e.b[1] - e.c[1], e.b[0] - e.c[0]); while (b1 < b0) b1 += PI * 2; const m = Math.max(1, Math.ceil((b1 - b0) / 0.2)); for (let j = 0; j <= m; j++) { const a = b0 + ((b1 - b0) * j) / m; put(e.c[0] + Math.cos(a) * e.r, e.c[1] + Math.sin(a) * e.r, Math.cos(a), Math.sin(a)); } }
  }
  const at = (t) => { let i = 1; while (i < P.length - 1 && P[i].s < t) i++; const a = P[i - 1], b = P[i], k = clamp((t - a.s) / (b.s - a.s || 1)), nx = a.nx + (b.nx - a.nx) * k, nz = a.nz + (b.nz - a.nz) * k, m = Math.hypot(nx, nz) || 1; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, nx: nx / m, nz: nz / m, s: t }; };
  const near = (x, z) => { let best = 0, bd = 1e9; for (let i = 1; i < P.length; i++) for (let k = 0; k <= 8; k++) { const t = P[i - 1].s + ((P[i].s - P[i - 1].s) * k) / 8, q = at(t), d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = t; } } return best; };
  const cut = breaks.length ? [...P, ...breaks.flatMap((b) => b(near)).map(at)].sort((a, b) => a.s - b.s).filter((p, i, A) => !i || p.s - A[i - 1].s > 1e-3) : P;
  return { P: cut, L: s, at, near };
}

/** Concrete in its two kinds, `wall` with the marks of the boards and `top` rough and trodden, and the charts of the sheet of stains. */
class Cast {
  constructor() { this.wall = { p: [], n: [], u: [], c: [], i: [], w: [] }; this.top = { p: [], n: [], u: [], c: [], i: [], w: [] }; this.charts = []; }
  chart(w, h) { const c = { w, h, x: 0, y: 0 }; this.charts.push(c); return c; }
  /** A vertex: place, way out, photograph coordinates in metres, chart and place on it, brightness. */
  v(g, p, n, u, v, ch, a, b, k = 1) { g.p.push(...p); g.n.push(...n); g.u.push(u / TILE, v / TILE); g.c.push(k, k, k); g.w.push([ch, a, b]); return g.p.length / 3 - 1; }
  /** A triangle, turned the way its corners look. Nothing for one without an area. */
  face(g, a, b, c) { const p = g.p, n = g.n, A = a * 3, B = b * 3, C = c * 3, e = [0, 1, 2].map((m) => p[B + m] - p[A + m]), f = [0, 1, 2].map((m) => p[C + m] - p[A + m]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (Math.hypot(...x) < 1e-7) return; const s = x[0] * (n[A] + n[B] + n[C]) + x[1] * (n[A + 1] + n[B + 1] + n[C + 1]) + x[2] * (n[A + 2] + n[B + 2] + n[C + 2]); g.i.push(a, ...(s < 0 ? [c, b] : [b, c])); }
  /** A patch of quads through a grid of points f(i, j) -> [p, n], u and v are lengths. */
  grid(g, nu, nv, f, U, V, { skip = null, k = 1, u0 = 0, v0 = 0 } = {}) {
    const ch = this.chart(U[nu - 1] - U[0], V[nv - 1] - V[0]), id = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const [p, n] = f(i, j); id.push(this.v(g, p, n, U[i] + u0, V[j] + v0, ch, U[i] - U[0], V[j] - V[0], k)); }
    for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) { if (skip?.(i, j)) continue; const a = id[j * nu + i], b = a + 1, c = a + nu, d = c + 1; this.face(g, a, b, c); this.face(g, b, d, c); }
  }
  /**
   * A cast body: an outline drawn up from y0 to y1, its top edge rolled over by `roll`, its lower edge by `under`.
   * holes: { at: [x, z], w, y0, y1, rings: [[depth, narrower in height, narrower in width]...], back } through its walls.
   */
  mass({ out, y0, y1, roll = 0.3, under = 0, holes = [], cap = true, floor = false, k = 1, lift = 0 }) {
    const T = trace(out, holes.map((h) => (near) => { const c = near(...h.at); h.s0 = c - h.w / 2; h.s1 = c + h.w / 2; return [h.s0, h.s1]; })), prof = [], add = (d, y, nr, ny) => { const l = prof.at(-1); prof.push({ d, y, nr, ny, l: l ? l.l + Math.hypot(d - l.d, y - l.y) : 0 }); };
    if (under) for (let i = 0; i <= 4; i++) { const a = (i / 4) * (PI / 2); add(under * (1 - Math.sin(a)), y0 + under * (1 - Math.cos(a)), Math.sin(a), -Math.cos(a)); } else add(0, y0, 1, 0);
    const lo = y0 + under, hi = y1 - roll, ys = new Set(); for (let i = 1, q = Math.max(1, Math.ceil((hi - lo) / 1.6)); i <= q; i++) ys.add(+(lo + ((hi - lo) * i) / q).toFixed(4)); for (const h of holes) for (const y of [h.y0, h.y1]) if (y > lo && y < hi) { for (const o of [...ys]) if (Math.abs(o - y) < 0.12 && o !== +hi.toFixed(4)) ys.delete(o); ys.add(+y.toFixed(4)); }
    for (const y of [...ys].sort((a, b) => a - b)) add(0, y, 1, 0); if (roll > 0.01) for (let i = 1; i <= 5; i++) { const a = (i / 5) * (PI / 2); add(roll * (1 - Math.cos(a)), hi + roll * Math.sin(a), Math.cos(a), Math.sin(a)); }
    const P = T.P, inHole = (i, j) => holes.some((h) => P[i].s > h.s0 - 1e-3 && P[i + 1].s < h.s1 + 1e-3 && prof[j].y > h.y0 - 1e-3 && prof[j + 1].y < h.y1 + 1e-3), V = prof.map((q) => q.l), parts = Math.ceil(T.L / 22);
    for (let c = 0; c < parts; c++) { const i0 = Math.round((c * (P.length - 1)) / parts), i1 = Math.round(((c + 1) * (P.length - 1)) / parts); this.grid(this.wall, i1 - i0 + 1, prof.length, (i, j) => { const q = P[i0 + i], r = prof[j]; return [[q.x - q.nx * r.d, r.y, q.z - q.nz * r.d], [q.nx * r.nr, r.ny, q.nz * r.nr]]; }, P.slice(i0, i1 + 1).map((q) => q.s), V, { skip: (i, j) => inHole(i0 + i, j), k, v0: lift + y0 }); }
    for (const h of holes) this._hole(T, h, y0, k); const e = prof.at(-1), f = prof[0];
    if (cap) this._cap(P.map((q) => [q.x - q.nx * e.d, q.z - q.nz * e.d]), y1, 1, k); if (floor) this._cap(P.map((q) => [q.x - q.nx * f.d, q.z - q.nz * f.d]), y0, -1, k); return this;
  }
  _hole(T, h, base, k) {
    const R = [[0, 0, 0], ...h.rings], open = h.y0 <= base + 0.01, seg = Math.max(1, Math.ceil(h.w / 0.6)), ring = (r) => { const [d, dy, ds] = [r[0], r[1] || 0, r[2] || 0], y0 = h.y0 + (open ? 0 : dy), y1 = h.y1 - dy, q = [...Array(seg + 1)].map((_, i) => { const o = T.at(h.s0 + ds + ((h.w - 2 * ds) * i) / seg); return { x: o.x - o.nx * d, z: o.z - o.nz * d, nx: o.nx, nz: o.nz }; }); return { y0, y1, q }; };
    for (let r = 1; r < R.length; r++) {
      const a = ring(R[r - 1]), b = ring(R[r]), dep = Math.max(0.02, Math.hypot(R[r][0] - R[r - 1][0], (R[r][1] || 0) - (R[r - 1][1] || 0))), U = a.q.map((_, i) => (i / seg) * h.w), step = Math.abs(R[r][0] - R[r - 1][0]) < 1e-3, out = (o) => [o.nx, 0, o.nz];
      this.grid(this.wall, seg + 1, 2, (i, j) => { const o = (j ? b : a).q[i]; return [[o.x, j ? b.y1 : a.y1, o.z], step ? out(o) : [0, -1, 0]]; }, U, [0, dep], { k });
      if (!open) this.grid(this.wall, seg + 1, 2, (i, j) => { const o = (j ? b : a).q[i]; return [[o.x, j ? b.y0 : a.y0, o.z], step ? out(o) : [0, 1, 0]]; }, U, [0, dep], { k });
      for (const e of [0, seg]) { const o = a.q[e], t = e ? [o.nz, 0, -o.nx] : [-o.nz, 0, o.nx], w = dep + Math.abs((R[r][2] || 0) - (R[r - 1][2] || 0)); this.grid(this.wall, 2, 2, (i, j) => { const c = i ? b : a; return [[c.q[e].x, j ? c.y1 : c.y0, c.q[e].z], step ? out(o) : t]; }, [0, w], [0, a.y1 - a.y0], { k }); }
    }
    const z = ring(R.at(-1)); if (h.back !== false) this.grid(this.wall, seg + 1, 2, (i, j) => { const o = z.q[i]; return [[o.x, j ? z.y1 : z.y0, o.z], [o.nx, 0, o.nz]]; }, z.q.map((_, i) => (i / seg) * h.w), [0, z.y1 - z.y0], { k: h.back ?? 0.05 });
  }
  /** A flat face from an outline. A second outline inside it stays open. */
  _cap(L, y, up, k, hole = null) {
    const o = L.map((p) => new THREE.Vector2(p[0], p[1])).filter((p, i, A) => p.distanceTo(A[(i + A.length - 1) % A.length]) > 1e-3), H = hole ? [hole.map((p) => new THREE.Vector2(p[0], p[1]))] : [], all = [...o, ...H.flat()], F = THREE.ShapeUtils.triangulateShape(o, H), xs = all.map((p) => p.x), zs = all.map((p) => p.y), x0 = Math.min(...xs), z0 = Math.min(...zs), ch = this.chart(Math.max(...xs) - x0, Math.max(...zs) - z0), g = this.top, b = g.p.length / 3;
    for (const p of all) this.v(g, [p.x, y, p.y], [0, up, 0], p.x, p.y, ch, p.x - x0, p.y - z0, k); for (const t of F) { const [A, B, C] = t.map((i) => all[i]), s = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y); g.i.push(...(s * up > 0 ? [t[0], t[2], t[1]] : [t[0], t[1], t[2]]).map((i) => i + b)); }
  }
  /** The round mouth of a one-man position sunk into a roof. */
  ring(cx, cz, r, wide, y0, y1) {
    const n = 20, c = (R, i) => { const a = (i / n) * PI * 2; return [cx + Math.cos(a) * R, cz + Math.sin(a) * R, Math.cos(a), Math.sin(a)]; }, U = (R) => [...Array(n + 1)].map((_, i) => (i / n) * PI * 2 * R);
    this.grid(this.wall, n + 1, 2, (i, j) => { const q = c(r + wide, i); return [[q[0], j ? y1 : y0, q[1]], [q[2], 0, q[3]]]; }, U(r + wide), [0, y1 - y0], {}); this.grid(this.wall, n + 1, 2, (i, j) => { const q = c(r, i); return [[q[0], j ? y1 : y0 - 0.9, q[1]], [-q[2], 0, -q[3]]]; }, U(r), [0, y1 - y0 + 0.9], { k: 0.5 });
    this._cap([...Array(n)].map((_, i) => c(r + wide, i).slice(0, 2)), y1, 1, 1, [...Array(n)].map((_, i) => c(r, i).slice(0, 2))); this._cap([...Array(n)].map((_, i) => c(r, i).slice(0, 2)), y0 + 0.02, 1, 0.12); return this;
  }
  /** A torn face: any surface at(i, j), its normals taken from its shape and turned towards `out`. The boards run level on `wall`. */
  torn(g, nu, nv, at, out, k = 1, lie = null) {
    const P = [...Array(nv)].map((_, j) => [...Array(nu)].map((_, i) => at(i, j))), D = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (d) => Math.hypot(...d); let w = 0, h = 0; for (let j = 0; j < nv; j++) { let s = 0; for (let i = 1; i < nu; i++) s += len(D(P[j][i], P[j][i - 1])); w = Math.max(w, s); } for (let i = 0; i < nu; i++) { let s = 0; for (let j = 1; j < nv; j++) s += len(D(P[j][i], P[j - 1][i])); h = Math.max(h, s); }
    const ch = this.chart(w, h), b = g.p.length / 3; let run = 0; for (let j = 0; j < nv; j++) { run = 0; for (let i = 0; i < nu; i++) {
      const p = P[j][i], a = D(P[j][Math.min(nu - 1, i + 1)], P[j][Math.max(0, i - 1)]), c = D(P[Math.min(nv - 1, j + 1)][i], P[Math.max(0, j - 1)][i]), n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], o = out(p, i, j), l0 = len(n), l = l0 || 1, s = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? -1 : 1, m = l0 < 1e-7 ? o : n.map((x) => (x * s) / l), L = lie?.(i, j); if (i) run += Math.hypot(p[0] - P[j][i - 1][0], p[2] - P[j][i - 1][2]);
      const flat = Math.abs(m[1]) > 0.75; this.v(g, p, m, L ? L[0] : g === this.wall ? run : flat ? p[0] : p[0] + p[2], L ? L[1] : g === this.wall ? p[1] : flat ? p[2] : p[1], ch, (i / (nu - 1)) * w, (j / (nv - 1)) * h, k);
    } } for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const q = b + j * nu + i; this.face(g, q, q + 1, q + nu + 1); this.face(g, q, q + nu + 1, q + nu); } return this;
  }
  /** A wall broken off at a height that differs along it: outside, inside, and the raw stone between. */
  stump(out, y0, high, thick, part = [0, 1]) {
    const T = trace(out), n = Math.ceil((T.L * (part[1] - part[0])) / 0.34), cols = [...Array(n + 1)].map((_, i) => { const q = T.at(T.L * (part[0] + ((part[1] - part[0]) * i) / n)), h = high(q.x, q.z, q.s); return { ...q, h }; }), pieces = Math.ceil(n / 60);
    for (let c = 0; c < pieces; c++) { const C = cols.slice(Math.round((c * n) / pieces), Math.round(((c + 1) * n) / pieces) + 1), m = C.length, y = (q, j, k) => y0 + (q.h - y0) * (j / k), inn = (q) => [q.x - q.nx * thick, q.z - q.nz * thick];
      this.torn(this.wall, m, 6, (i, j) => [C[i].x, y(C[i], j, 5), C[i].z], (p, i) => [C[i].nx, 0, C[i].nz]); this.torn(this.wall, m, 6, (i, j) => { const [x, z] = inn(C[i]); return [x, y(C[i], j, 5) - 0.12 * (j === 5) * lump(x * 3, 1, z * 3), z]; }, (p, i) => [-C[i].nx, 0, -C[i].nz]);
      this.torn(this.top, m, 5, (i, j) => { const q = C[i], [x, z] = inn(q), t = j / 4, X = q.x + (x - q.x) * t, Z = q.z + (z - q.z) * t; return [X, q.h + (j && j < 4 ? 0.22 * lump(X * 2.6, q.h, Z * 2.6) + 0.12 * lump(X * 7, 3, Z * 7) : j ? -0.12 * lump(x * 3, 1, z * 3) : 0), Z]; }, () => [0, 1, 0]); }
    for (const q of part[0] || part[1] < 1 ? [cols[0], cols.at(-1)] : []) { const e = q === cols[0] ? -1 : 1, [x, z] = [q.x - q.nx * thick, q.z - q.nz * thick], t = [q.nz * -e, 0, q.nx * e]; this.torn(this.top, 5, 7, (i, j) => { const u = i / 4, v = j / 6, X = q.x + (x - q.x) * u, Z = q.z + (z - q.z) * u, Y = y0 + (q.h - y0) * v, d = i && i < 4 ? 0.18 * lump(X * 3, Y * 3, Z * 3) : 0; return [X + t[0] * d, Y, Z + t[2] * d]; }, () => t); }
    return this;
  }
  /** A piece of a thick slab with a ragged rim, thrown down at `at` and turned by `rot`. R(a): how far its rim is in the direction a. */
  slab(R, thick, at, rot, whole = () => false) {
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(1, 1, 1)), v = new THREE.Vector3(), X = (x, y, z) => v.set(x, y, z).applyMatrix4(M).toArray(), N = 44, dir = (x, y, z) => v.set(x, y, z).transformDirection(M).toArray(), rim = [...Array(N + 1)].map((_, i) => { const a = ((i % N) / N) * PI * 2, r = R(a), k = whole(a) ? 1 : 1 + 0.07 * lump(Math.cos(a) * 3.3, at[0], Math.sin(a) * 3.3) + 0.05 * lump(Math.cos(a) * 9, at[1], Math.sin(a) * 9); return [Math.cos(a) * r * k, Math.sin(a) * r * k, a]; });
    for (const s of [1, -1]) this.torn(s > 0 ? this.top : this.wall, N + 1, 4, (i, j) => { const t = Math.max(0.02, j / 3); return X(rim[i][0] * t, (s * thick) / 2, rim[i][1] * t); }, () => dir(0, s, 0), 1, (i, j) => [rim[i][0] * (j / 3), rim[i][1] * (j / 3)]);
    this.torn(this.top, N + 1, 5, (i, j) => { const [x, z, a] = rim[i], t = j / 4, d = whole(a) || !j || j === 4 ? 0 : 0.16 * lump(x * 2.4, t * 3, z * 2.4), l = Math.hypot(x, z) || 1; return X(x + (x / l) * d, thick * (t - 0.5), z + (z / l) * d); }, (p, i) => dir(rim[i][0], 0, rim[i][1]), 1, (i, j) => [rim[i][2] * 4, (j / 4) * thick]); return this;
  }
  /** A lump of broken concrete. */
  chunk(x, y, z, sx, sy, sz, turn, seed) {
    const c = Math.cos(turn), s = Math.sin(turn), P = new THREE.IcosahedronGeometry(1, sx > 0.3 ? 2 : 1).attributes.position, r = Math.max(sx, sy, sz), ch = this.chart(r * 4, r * 2), g = this.top, put = (i) => { const d = [P.getX(i), P.getY(i), P.getZ(i)], q = Math.max(Math.abs(d[0]), Math.abs(d[1]) * 1.02, Math.abs(d[2]), (Math.abs(d[0] + d[1] * 0.6 + d[2] * 0.4) * 0.86)), k = (0.82 + 0.3 * lump(d[0] * 1.6 + seed, d[1] * 1.6, d[2] * 1.6)) / q, X = d[0] * k * sx, Y = d[1] * k * sy, Z = d[2] * k * sz; return { d, p: [x + X * c + Z * s, y + Y + X * 0.2 * Math.sin(seed), z - X * s + Z * c] }; };
    for (let i = 0; i < P.count; i += 3) { const T = [put(i), put(i + 1), put(i + 2)], [a, b, e] = T.map((t) => t.p), u = [0, 1, 2].map((m) => b[m] - a[m]), v = [0, 1, 2].map((m) => e[m] - a[m]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, m = n.map((t) => t / l), A = T.map((t) => Math.atan2(t.d[2], t.d[0]) / (PI * 2) + 0.5), ax = Math.abs(m[0]), ay = Math.abs(m[1]), az = Math.abs(m[2]), base = g.p.length / 3; if (Math.max(...A) - Math.min(...A) > 0.5) for (let t = 0; t < 3; t++) if (A[t] < 0.5) A[t] = 1; T.forEach((t, h) => this.v(g, t.p, m, ay > ax && ay > az ? t.p[0] : ax > az ? t.p[2] : t.p[0], ay > ax && ay > az ? t.p[2] : t.p[1], ch, A[h] * r * 4, (Math.acos(clamp(t.d[1], -1, 1)) / PI) * r * 2, 1)); this.face(g, base, base + 1, base + 2); }
    return this;
  }
  /** Lays the charts out on the sheet, as large as they will go. */
  pack() {
    const S = SHEET, pad = 4, L = [...this.charts].sort((a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h)), fit = (d) => { let x = 0, y = 0, row = 0; for (const c of L) { const t = c.h > c.w, w = Math.ceil((t ? c.h : c.w) * d) + pad * 2, h = Math.ceil((t ? c.w : c.h) * d) + pad * 2; if (w > S) return false; if (x + w > S) { x = 0; y += row; row = 0; } if (y + h > S) return false; c.x = x + pad; c.y = y + pad; c.turn = t; x += w; row = Math.max(row, h); } return true; };
    let lo = 5, hi = 200; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (fit(m)) lo = m; else hi = m; } fit(lo); this.density = lo; return this;
  }
  geometry(kind) {
    const g = this[kind], n = g.p.length / 3, G = new THREE.BufferGeometry(), w = new Float32Array(n * 2), m = new Uint8Array(n * 4), d = this.density; g.w.forEach(([c, a, b], i) => { w[i * 2] = (c.x + (c.turn ? b : a) * d) / SHEET; w[i * 2 + 1] = (c.y + (c.turn ? a : b) * d) / SHEET; }); for (let i = 0; i < n; i++) m.set([kind === 'wall' ? 232 : 248, 0, 0, 0], i * 4);
    G.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); G.setAttribute('aOwn', new THREE.BufferAttribute(w, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); G.setAttribute('aMat', new THREE.BufferAttribute(m, 4, true)); G.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(g.i, 1) : new THREE.Uint16BufferAttribute(g.i, 1)); G.computeBoundingBox(); return G;
  }
}

/** Smooth noise in space, about -1..1. */
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
function lump(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t)); let s = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) s += hash(i + a, j + b, k + c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); return s; }
const box = (x0, x1, z0, z1, r, r2 = r) => [[x0, z0, r2], [x1, z0, r2], [x1, z1, r], [x0, z1, r]]; // r: the corners in front, r2: behind
/** The bow with the observation slit: the same outline for the breastwork below and, wider, the hood above. */
export const BOW = (o) => [[-7.6 - o, 4.4, 0.6], [-7.45 - o, 5.9 + o * 0.6, 1.3], [-5.5 - o * 0.4, 7.1 + o, 1.9], [0.3 + o * 0.4, 7.1 + o, 1.9], [2.25 + o, 5.9 + o * 0.6, 1.3], [2.4 + o, 4.4, 0.6]];
export const SLIT = [2.02, 2.56]; // lower and upper edge of the observation slit
const EMB = [[0.28], [0.28, 0.1, 0.12], [0.62, 0.1, 0.12], [0.62, 0.19, 0.24], [1.0, 0.19, 0.24]]; // a stepped embrasure, so that nothing glances off its sides into the room
export const DOOR = { x: 5.6, w: 1.5, h: 2.2, z: 8.9, deep: 0.8 };

function post() {
  const c = new Cast();
  c.mass({ out: box(-8.9, 8.9, -6.85, 5.4, 1.3, 0.8), y0: -0.6, y1: 4.05, roll: 0.2, holes: [{ at: [DOOR.x, 5.4], w: DOOR.w + 0.26, y0: -0.6, y1: 2.98, rings: [[0.02]], back: false }, /* the passage from the porch */ { at: [8.9, -0.6], w: 1.5, y0: 1.3, y1: 1.85, rings: EMB }, { at: [-8.9, -0.6], w: 1.5, y0: 1.3, y1: 1.85, rings: EMB }, { at: [-3.4, -6.85], w: 0.8, y0: 2.35, y1: 2.85, rings: [[0.4], [0.4, 0.06, 0.06], [0.6, 0.06, 0.06]] }, { at: [2.2, -6.85], w: 0.8, y0: 2.35, y1: 2.85, rings: [[0.4], [0.4, 0.06, 0.06], [0.6, 0.06, 0.06]] }] });
  c.mass({ out: BOW(0), y0: -0.6, y1: SLIT[0], roll: 0.1 }); c.mass({ out: BOW(-1.15), y0: SLIT[0] - 0.02, y1: SLIT[1] + 0.02, roll: 0, cap: false, k: 0.05 }); c.mass({ out: BOW(0.3), y0: SLIT[1], y1: 4.4, under: 0.14, roll: 0.38, floor: true });
  c.mass({ out: box(-7.5, 2.5, -5.3, 3.7, 1.7, 0.6), y0: 3.9, y1: 6.35, roll: 0.2, holes: [{ at: [-2.5, 3.7], w: 6.2, y0: 5.12, y1: 5.72, rings: EMB }, { at: [2.5, 0.4], w: 1.7, y0: 5.12, y1: 5.72, rings: EMB }, { at: [-7.5, 0.4], w: 1.7, y0: 5.12, y1: 5.72, rings: EMB }, { at: [0.9, -5.3], w: 0.95, y0: 4.05, y1: 5.92, rings: [[0.3]] }] });
  c.mass({ out: box(-5.6, 0.6, -4.9, -2.9, 0.25), y0: 6.3, y1: 7.2, roll: 0, cap: false }); c.mass({ out: box(-8.05, 3.05, -5.85, 4.3, 0.7), y0: 7.1, y1: 7.82, under: 0.08, roll: 0.18, floor: true });
  c.mass({ out: box(3.75, 7.45, 4.6, DOOR.z, 0.3), y0: -0.6, y1: 2.9, roll: 0, cap: false, holes: [{ at: [DOOR.x, DOOR.z], w: DOOR.w, y0: -0.6, y1: DOOR.h, rings: [[DOOR.deep]], back: false }, { at: [DOOR.x, 4.6], w: DOOR.w + 0.26, y0: -0.6, y1: 2.88, rings: [[0.02]], back: false }] }); c.mass({ out: box(3.5, 7.7, 4.4, 9.2, 0.45), y0: 2.72, y1: 3.24, under: 0.06, roll: 0.16, floor: true });
  return c.pack();
}
/** The two lower works that are built on to it later, each with a round one-man position in its roof. */
function wings() {
  const c = new Cast(); for (const { x, z, ring } of WINGS) { const side = x[0] > 5; c.mass({ out: box(...x, ...z, side ? 1.3 : 0.5, side ? 1.3 : 1.2), y0: -0.6, y1: WING_TOP, roll: 0.22, holes: (side ? [[12.6, z[1], 1.6], [x[1], -2.6, 1.4]] : [[0.9, z[0], 1.6], [x[0], -9.1, 1.4], [x[1], -9.1, 1.4]]).map(([a, b, w]) => ({ at: [a, b], w, y0: 1.15, y1: 1.7, rings: EMB })) }); c.ring(...ring, 0.62, 0.42, WING_TOP - 0.02, WING_TOP + 0.42); }
  return c.pack();
}

const made = {}; export const cast = (k) => (made[k] ||= { hq: post, hq2: wings, hqr: wreck }[k]());

/** Steel, wood, canvas and wire on and around the concrete: a Kit, painted with its own sheet (assets/ground/post.webp). */
const G = [0.92, 0.96, 0.84], RUST = [0.78, 0.6, 0.46], IRON = [0.42, 0.42, 0.4];
let seed = 1; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
/** A rolled steel joist standing between two heights. */
function joist(k, x, z, y0, y1, w = 0.18, o = {}) { const c = o.col || G; for (const s of [-1, 1]) k.box(w, y1 - y0, 0.022, 'steel', { at: [x, (y0 + y1) / 2, z + (s * w) / 2], col: c, uv: [x * 0.4, z * 0.3] }); k.box(0.02, y1 - y0, w, 'steel', { at: [x, (y0 + y1) / 2, z], col: c }); for (const y of [y0 + 0.012, y1 - 0.012]) k.box(w + 0.12, 0.024, w + 0.12, 'steel', { at: [x, y, z], col: RUST }); }
/** Eyes of bent steel along an edge, to tie the camouflage net to. */
function hooks(k, a, b, n) { if (k.far) return; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = [0, 1, 2].map((m) => a[m] + (b[m] - a[m]) * t), d = Math.atan2(b[2] - a[2], b[0] - a[0]), u = [Math.cos(d) * 0.05, 0, Math.sin(d) * 0.05]; k.beam([p[0] - u[0], p[1] - 0.05, p[2] - u[2]], [p[0] - u[0] * 0.8, p[1] + 0.09, p[2] - u[2] * 0.8], 0.018, 'steel', { round: 1, seg: 4, col: RUST }); k.beam([p[0] + u[0], p[1] - 0.05, p[2] + u[2]], [p[0] + u[0] * 0.8, p[1] + 0.09, p[2] + u[2] * 0.8], 0.018, 'steel', { round: 1, seg: 4, col: RUST }); k.beam([p[0] - u[0] * 0.9, p[1] + 0.09, p[2] - u[2] * 0.9], [p[0] + u[0] * 0.9, p[1] + 0.09, p[2] + u[2] * 0.9], 0.018, 'steel', { round: 1, seg: 4, col: RUST }); } }
const LEAF = [[0.36, 0.47, 0.24], [0.45, 0.54, 0.29], [0.56, 0.52, 0.35], [0.42, 0.34, 0.23], [0.28, 0.37, 0.2], [0.33, 0.42, 0.22]];
/** A camouflage net over a surface f(u, v) -> [x, y, z], u and v from 0 to 1: a mesh of cord with strips of dyed canvas knotted in. */
function net(k, f, nu, nv, strips, up = [0, 1, 0]) {
  const N = (u, v) => { const e = 0.02, a = f(u - e, v), b = f(u + e, v), c = f(u, v - e), d = f(u, v + e), p = [0, 1, 2].map((m) => b[m] - a[m]), q = [0, 1, 2].map((m) => d[m] - c[m]), n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n) || 1, s = n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0 ? -1 : 1; return n.map((x) => (x / l) * s); };
  const cord = { round: 1, seg: 3, col: [0.5, 0.48, 0.36] }; if (!k.far) for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) k.beam(f(i / nu, j / nv), f(i / nu, (j + 1) / nv), 0.014, 'burlap', cord); if (!k.far) for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) k.beam(f(i / nu, j / nv), f((i + 1) / nu, j / nv), 0.014, 'burlap', cord);
  const P = [], I = [], C = [], NN = []; for (let s = 0; s < strips; s++) {
    const u = rnd(), v = rnd(), p = f(u, v), n = N(u, v), a = rnd(0, PI * 2), t = Math.abs(n[1]) > 0.7 ? [Math.cos(a), 0, Math.sin(a)] : [n[2] * Math.cos(a), Math.sin(a), -n[0] * Math.cos(a)], w = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], L = rnd(0.1, 0.27), W = rnd(0.028, 0.06), c = LEAF[Math.floor(rnd(0, 5.99))], h = rnd(0.0, 0.05), b = P.length / 3, g = rnd(0.7, 1.15), Z = [0, 1, 2, 3].map(() => rnd()), S = k.far ? 1.45 : 1; if (k.far && s % 5 > 1) continue; // from afar fewer, larger strips and no cords
    for (const [x, y, z] of [[-L * S, -W * S, Z[0] * 0.09 - 0.07], [-L * S, W * S, Z[1] * 0.09 - 0.07], [0, -W * S, 0.04], [0, W * S, 0.05], [L * S, -W * S, Z[2] * 0.1 - 0.09], [L * S, W * S, Z[3] * 0.1 - 0.09]]) { for (let m = 0; m < 3; m++) P.push(p[m] + t[m] * x + w[m] * y + n[m] * (z + h)); NN.push(...n); C.push(c[0] * g, c[1] * g, c[2] * g); } for (const q of [0, 2]) I.push(b + q, b + q + 2, b + q + 1, b + q + 1, b + q + 2, b + q + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); const at = k.c.length; k.add(g, 'burlap', { rep: 0.8, tint: 0 }); for (let i = 0; i < C.length; i++) k.c[at + i] = C[i];
}
const wave = (x, z) => 0.05 * Math.sin(x * 2.3 + z * 1.1) + 0.04 * Math.sin(z * 3.1 - x * 0.7);
/** One leaf of the steel door, hung at the side s (-1 left, 1 right): armour plate in an angle-iron frame. The origin is its lower hinge. */
function hqleaf(k, s) {
  const D = DOOR, w = D.w / 2 - 0.02, x = -s * (w / 2 + 0.005); for (const f of [1, -1]) k.box(w, D.h - 0.06, 0.025, 'steel', { at: [x, D.h / 2 + 0.01, f * 0.0125], col: G, uv: [s * 0.2, 0] }); for (const y of [0.32, 1.1, 1.88]) for (const f of [1, -1]) k.box(w * 0.94, 0.085, 0.03, 'steel', { at: [x, y, f * 0.035], col: G }); for (const y of [0.32, 1.88]) k.cyl(0.03, 0.03, 0.2, 'steel', { at: [0, y, 0.05], seg: 8, col: RUST }); for (const f of [1, -1]) k.beam([x - s * (w / 2 - 0.1), 0.92, f * 0.09], [x - s * (w / 2 - 0.1), 1.26, f * 0.09], 0.03, 'steel', { round: 1, col: IRON });
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) for (const f of [1, -1]) k.cyl(0.013, 0.009, 0.014, 'steel', { at: [x + (e * w * 0.93) / 2, 0.14 + i * 0.24, f * 0.03], rot: [(f * PI) / 2, 0, 0], seg: 6, col: G }); if (s > 0) { k.box(0.2, 0.06, 0.03, 'steel', { at: [x, 1.58, 0.04], col: 0.14 }); k.box(0.26, 0.1, 0.02, 'steel', { at: [x, 1.66, 0.035], col: G }); } // the slot to look out of
}
export const hqleafl = (k) => hqleaf(k, -1), hqleafr = (k) => hqleaf(k, 1);
export function hqfit(k) {
  seed = 1944;
  for (const [x, z] of [[-7.1, 3.3], [-3.9, 3.3], [-1.1, 3.3], [2.1, 3.3], [-7.1, -0.6], [2.1, -0.6], [-7.1, -4.6], [2.1, -4.6]]) joist(k, x, z, 6.34, 7.12);
  // the rangefinder on the open floor: four metres of tube with an eye at either end
  const ry = 6.88, rz = 1.9, dark = [0.62, 0.64, 0.56]; k.cyl(0.1, 0.1, 3.9, 'steel', { at: [-2.5, ry, rz], rot: [0, 0, PI / 2], seg: 14, col: dark, flat: false }); k.cyl(0.155, 0.155, 1.1, 'steel', { at: [-2.5, ry, rz], rot: [0, 0, PI / 2], seg: 14, col: dark }); for (const s of [-1, 1]) { k.cyl(0.14, 0.14, 0.34, 'steel', { at: [-2.5 + s * 1.95, ry, rz], rot: [0, 0, PI / 2], seg: 14, col: dark }); k.cyl(0.075, 0.075, 0.1, 'steel', { at: [-2.5 + s * 1.98, ry, rz + 0.15], rot: [PI / 2, 0, 0], seg: 12, col: 0.12, rough: 0.12 }); k.cyl(0.115, 0.115, 0.05, 'steel', { at: [-2.5 + s * 1.0, ry, rz], rot: [0, 0, PI / 2], seg: 14, col: RUST }); } k.cyl(0.14, 0.1, 0.4, 'steel', { at: [-2.5, 6.54, rz], seg: 12, col: dark }); k.box(0.16, 0.1, 0.24, 'steel', { at: [-2.5, ry + 0.06, rz - 0.22], col: 0.3 });
  for (const [x, z] of [[-5.75, 6.75], [-4.1, 6.98], [-2.6, 6.98], [-1.1, 6.98], [0.55, 6.75]]) joist(k, x, z, SLIT[0], SLIT[1], 0.1);
  // the frame of the door; its two leaves swing, so they are pieces of their own (hqleaf)
  const D = DOOR, zd = D.z - D.deep + 0.06; for (const s of [-1, 1]) k.box(0.07, D.h + 0.1, 0.07, 'steel', { at: [D.x + s * (D.w / 2 + 0.005), D.h / 2, D.z - 0.02], col: RUST });
  k.box(D.w + 0.12, 0.07, 0.07, 'steel', { at: [D.x, D.h + 0.01, D.z - 0.02], col: RUST }); k.box(D.w, 0.05, 0.3, 'steel', { at: [D.x, 0.02, D.z - 0.12], col: RUST });
  for (let i = 0; i < 9; i++) k.box(1.24 + rnd(-0.06, 0.06), 0.045, 0.21, 'wood', { at: [D.x + rnd(-0.03, 0.03), 0.045, D.z + 0.34 + i * 0.255], rot: [0, rnd(-0.03, 0.03), rnd(-0.01, 0.01)], col: rnd(0.75, 1.05), uv: [rnd(), rnd()] }); for (const s of [-1, 1]) k.box(0.07, 0.05, 2.35, 'wood', { at: [D.x + s * 0.45, 0.0, D.z + 1.36], col: 0.6 }); // the duckboards
  // its lamp, its board, the box where the wires come in
  k.beam([D.x, 2.7, D.z + 0.06], [D.x, 2.64, D.z + 0.19], 0.03, 'steel', { round: 1, col: IRON }); k.cyl(0.13, 0.05, 0.09, 'steel', { at: [D.x, 2.6, D.z + 0.19], seg: 14, col: IRON }); k.box(2.06, 0.4, 0.035, 'sign', { at: [D.x, 3.0, 9.232], flat: false, tint: 0 });
  for (const x of [-0.94, 0.94]) k.box(0.05, 0.46, 0.03, 'wood', { at: [D.x + x, 3.0, 9.21], col: 0.7 }); k.box(0.32, 0.44, 0.14, 'steel', { at: [8.35, 1.62, 5.45], col: G }); k.box(0.26, 0.05, 0.16, 'steel', { at: [8.35, 1.86, 5.45], col: RUST }); for (const x of [8.27, 8.35, 8.43]) k.beam([x, 1.82, 5.45], [x, 3.75, 5.44], 0.022, 'steel', { round: 1, seg: 5, col: 0.16 }); for (const y of [2.4, 3.1]) k.box(0.26, 0.03, 0.05, 'steel', { at: [8.35, y, 5.44], col: RUST });
  // air: two cowls and the periscope tube on the lower roof, the stove pipe on the other side
  for (const [x, z] of [[4.2, -3], [5.6, -3]]) { k.cyl(0.3, 0.3, 0.05, 'steel', { at: [x, 4.08, z], seg: 14, col: RUST }); k.cyl(0.19, 0.19, 0.72, 'steel', { at: [x, 4.42, z], seg: 14, col: G }); k.cyl(0.34, 0.3, 0.14, 'steel', { at: [x, 4.84, z], seg: 14, col: G }); k.cyl(0.3, 0.05, 0.14, 'steel', { at: [x, 4.98, z], seg: 14, col: G }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; k.cyl(0.02, 0.02, 0.04, 'steel', { at: [x + Math.cos(a) * 0.25, 4.12, z + Math.sin(a) * 0.25], seg: 6, col: RUST }); } }
  k.cyl(0.24, 0.24, 0.08, 'steel', { at: [6.4, 4.09, 1], seg: 14, col: RUST }); k.cyl(0.11, 0.11, 1.0, 'steel', { at: [6.4, 4.6, 1], seg: 12, col: G }); k.cyl(0.14, 0.14, 0.22, 'steel', { at: [6.4, 5.16, 1], seg: 12, col: dark }); k.box(0.1, 0.09, 0.04, 'steel', { at: [6.4, 5.17, 1.13], col: 0.1 });
  k.cyl(0.085, 0.085, 1.5, 'steel', { at: [-8.2, 4.75, -3.6], seg: 10, col: 0.32 }); k.cyl(0.16, 0.05, 0.13, 'steel', { at: [-8.2, 5.62, -3.6], seg: 10, col: 0.3 }); k.beam([-8.2, 5.1, -3.6], [-7.5, 5.1, -3.6], 0.03, 'steel', { col: RUST });
  // the steel door from the map room to the lower roof
  k.box(0.9, 1.8, 0.05, 'steel', { at: [0.9, 4.98, -5.06], col: G }); for (const y of [4.4, 5.55]) k.box(0.84, 0.08, 0.075, 'steel', { at: [0.9, y, -5.08], col: G }); k.beam([0.62, 4.85, -5.14], [0.62, 5.1, -5.14], 0.028, 'steel', { round: 1, col: IRON });
  // the ladder on the back wall, for the men who watch from the roof (js/sim/climb.js)
  for (const x of [6.92, 7.48]) { k.beam([x, -0.5, -7.46], [x, 5.05, -6.98], 0.055, 'steel', { round: 1, col: RUST }); for (const [y, z] of [[1.5, -6.85], [3.4, -6.85]]) k.beam([x, y, -7.46 + (y + 0.5) * 0.0865], [x, y, z], 0.035, 'steel', { col: RUST }); } for (let y = 0.33; y < 4.4; y += 0.33) k.beam([6.92, y, -7.46 + (y + 0.5) * 0.0865], [7.48, y, -7.46 + (y + 0.5) * 0.0865], 0.032, 'steel', { round: 1, col: IRON });
  // the wireless: a lattice mast stayed with wires, a star aerial, two rods
  const m = [-5.2, 7.8, -3]; k.box(1.3, 0.1, 1.3, 'steel', { at: [m[0], 7.86, m[2]], col: RUST }); mast(k, m, 12.4); for (const [x, y, z] of [[2.7, 7.8, 3.9], [-7.7, 7.8, 3.9], [-7.7, 7.8, -5.5], [2.7, 7.8, -5.5]]) { for (const h of [7.2, 11.4]) k.beam([m[0], m[1] + h, m[2]], [x, y, z], 0.013, 'steel', { round: 1, seg: 3, col: 0.3 }); k.cyl(0.05, 0.05, 0.12, 'steel', { at: [x, y + 0.04, z], seg: 6, col: RUST }); }
  const s = [2.2, 7.8, -4.3]; k.beam(s, [s[0], s[1] + 3.0, s[2]], 0.05, 'steel', { round: 1, col: G }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2, y = s[1] + 3.0; k.beam([s[0], y, s[2]], [s[0] + Math.cos(a) * 0.42, y + 0.3, s[2] + Math.sin(a) * 0.42], 0.016, 'steel', { round: 1, seg: 4, col: IRON }); } k.beam([s[0], s[1] + 3, s[2]], [s[0], s[1] + 3.5, s[2]], 0.016, 'steel', { round: 1, seg: 4, col: IRON }); for (const [x, z, h] of [[1.2, 2.9, 2.6], [-0.4, -5.2, 3.4]]) { k.cyl(0.07, 0.05, 0.16, 'steel', { at: [x, 7.88, z], seg: 8, col: IRON }); k.beam([x, 7.9, z], [x + 0.06, 7.9 + h, z], 0.016, 'steel', { round: 1, seg: 4, col: 0.2 }); }
  k.beam([m[0] + 0.3, 7.9, m[2]], [1.5, 7.86, -5.7], 0.02, 'steel', { round: 1, seg: 4, col: 0.14 }); k.beam([1.5, 7.86, -5.75], [1.5, 6.0, -5.36], 0.02, 'steel', { round: 1, seg: 4, col: 0.14 }); k.beam([1.5, 6.0, -5.34], [1.5, 4.06, -5.34], 0.02, 'steel', { round: 1, seg: 4, col: 0.14 });
  for (const [a, b, n] of [[[-7.6, 7.66, 4.32], [2.6, 7.66, 4.32], 8], [[3.07, 7.66, 3.8], [3.07, 7.66, -5.4], 7], [[-8.07, 7.66, -5.4], [-8.07, 7.66, 3.8], 7], [[3.2, 3.75, 5.42], [8.0, 3.75, 5.42], 4], [[8.92, 3.75, 4.4], [8.92, 3.75, -6.2], 8], [[-8.92, 3.75, -6.2], [-8.92, 3.75, 4.4], 8], [[-8.2, 3.75, -6.87], [6.4, 3.75, -6.87], 11]]) hooks(k, a, b, n);
  // the net, tied down over the slab and hanging over its seaward corner and its back
  const top = (x, z) => 7.92 + 0.07 + wave(x, z) + 0.12 * Math.max(0, Math.sin(x * 1.3) * Math.sin(z * 1.1)); net(k, (u, v) => { const x = -8.3 + u * 7.1, z = -6.1 + v * 7.4 + 0.5 * Math.sin(u * 5); return [x, top(x, z), z]; }, 12, 12, 2100); net(k, (u, v) => { const x = -8.3 - 0.12 * v - 0.16 * Math.sin(u * 9) * v, z = -6.0 + u * 7.6; return [x, 7.92 - v * (2.2 + 0.7 * Math.sin(u * 7 + 1)), z]; }, 12, 5, 900, [-1, 0, 0]); net(k, (u, v) => { const x = -8.3 + u * 6.4, z = -6.05 - 0.14 * v - 0.14 * Math.sin(u * 8) * v; return [x, 7.92 - v * (1.7 + 0.6 * Math.sin(u * 6)), z]; }, 10, 4, 640, [0, 0, -1]);
  const hood = (u, v) => { const x = -7.7 + u * 4.2 + 0.3 * Math.sin(v * 4), z = 3.8 + v * 3.6; return [x, 6.3 - 1.75 * clamp(v * 1.9) ** 0.8 - Math.max(0, v - 0.86) * 5 + wave(x, z), z]; }; net(k, hood, 8, 8, 850, [0, 0.8, 0.6]);
  // sandbags: two lines before the bow and at the corner of the yard, for the men who fight from here, and a nest on the lower roof
  k.bags([[-8.4, 10.7], [-5.6, 10.95], [-1.4, 10.95], [2.3, 10.7]], 5); k.bags([[10.4, 4.95], [12.8, 4.8], [14.1, 3.6], [14.4, 1.5]], 6); k.bags(arc(2.1, -2, 2, 14, 3.6, 0.6), 4, { y: 4.05 }); k.bags([[-6.6, 3.42], [1.6, 3.42]], 1, { y: 6.35, thin: 1 });
  // what stands about: cans, ammunition boxes, a drum
  for (const [x, z, a] of [[8.15, 5.98, 0.1], [8.36, 5.98, -0.05], [8.57, 6.0, 0.04], [8.8, 6.02, 0.3]]) can(k, x, z, a); for (let i = 0; i < 5; i++) k.box(0.92, 0.3, 0.4, 'wood', { at: [2.95 + rnd(-0.04, 0.04) + (i > 2 ? 0.1 : 0), 0.15 + (i % 3) * 0.31, 8.05 + (i > 2 ? 0.5 : 0)], rot: [0, rnd(-0.12, 0.12), 0], col: [0.78, 0.86, 0.62], uv: [rnd(), rnd()] });
}
const arc = (r, a0, a1, n, cx, cz) => [...Array(n + 1)].map((_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; });
function can(k, x, z, a) { const c = Math.cos(a), s = Math.sin(a), P = (dx, y, dz) => [x + dx * c + dz * s, y, z - dx * s + dz * c]; k.box(0.16, 0.42, 0.34, 'steel', { at: P(0, 0.21, 0), rot: [0, a, 0], col: G }); for (const e of [-1, 1]) { k.beam(P(e * 0.083, 0.07, -0.12), P(e * 0.083, 0.35, 0.12), 0.02, 'steel', { col: G }); k.beam(P(e * 0.083, 0.35, -0.12), P(e * 0.083, 0.07, 0.12), 0.02, 'steel', { col: G }); } for (const e of [-0.045, 0, 0.045]) k.beam(P(e, 0.465, -0.09), P(e, 0.465, 0.07), 0.018, 'steel', { round: 1, seg: 5, col: G }); k.cyl(0.035, 0.035, 0.06, 'steel', { at: P(0, 0.44, 0.13), seg: 8, col: RUST }); }
/** How high the walls still stand after the last night: struck from the sea, low where it was hit, whole at the back on the left. */
const HIT = [2.2, 5.2]; const gone = (x, z, y0, y1, far = 6.4) => { const d = Math.hypot(x - HIT[0], (z - HIT[1]) * 1.1), t = clamp((d - 1.5) / far), h = y0 + (y1 - y0) * t * (2 - t) + 0.55 * lump(x * 0.7, 2, z * 0.7) + 0.32 * lump(x * 2.1, 5, z * 2.1) + 0.12 * lump(x * 6, 8, z * 6); return h > y1 - 0.12 ? y1 : Math.max(y0 + 0.12, h); };
const low = (x, z) => { const b = Math.hypot(x - 4.6, z + 6.9), h = gone(x, z, 0.35, 4.05) - 2.3 * Math.exp(-((b / 1.9) ** 4)) * (1 + 0.3 * lump(x * 2.7, 9, z * 2.7)); return h; }, high = (x, z) => gone(x, z, 1.4, 6.35, 9);
const rect = (x0, x1, z0, z1) => (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.min(c > 0 ? x1 / c : c < 0 ? x0 / c : 1e9, s > 0 ? z1 / s : s < 0 ? z0 / s : 1e9); };
function wreck() {
  const c = new Cast(); seed = 88; c.stump(box(-8.9, 8.9, -6.85, 5.4, 1.3, 0.8), -0.6, low, 1.2); c.stump(BOW(0), -0.6, (x, z) => Math.min(2.02, gone(x, z, 0.3, 2.6, 5)), 0.9, [0.02, 0.62]); c.stump(box(3.75, 7.45, 4.6, DOOR.z, 0.3), -0.6, (x, z) => (Math.abs(x - DOOR.x) < 0.8 && z > 8 ? 0.05 : clamp(1.0 + (x - 3.75) * 0.42 + 0.4 * lump(x * 1.6, 3, z * 1.6), 0.4, 2.9)), 0.5);
  c.stump(box(-7.5, 2.5, -5.3, 3.7, 1.7, 0.6), 3.7, (x, z) => Math.max(3.75, high(x, z)), 0.8, [0.33, 0.93]); // what is left of the map room, on what is left of its floor
  c.slab((a) => { const x = Math.cos(a), z = Math.sin(a); return Math.min(rect(-3.6, 6.6, -3.2, 5.6)(a), 5.2 - 1.6 * Math.max(0, x + z)); }, 0.8, [-5.0, 3.62, -3.4], [0, 0, 0], (a) => Math.cos(a) < -0.2 && Math.sin(a) < 0.4);
  // the great roof, broken over the back wall: one half leans from the map room to the yard, the other lies before the bow
  c.slab(rect(-4.6, 4.9, -4.4, 4.7), 0.72, [-1.7, 4.35, -0.6], [0.36, 0.14, -0.36], (a) => Math.cos(a) < 0.5 && Math.sin(a) < 0.5); c.slab(rect(-2.6, 2.4, -2.1, 1.9), 0.72, [4.3, 1.5, 3.3], [-0.42, 0.5, 0.34]); c.slab(rect(-3.0, 2.2, -1.2, 1.3), 1.7, [-3.4, 0.75, 9.0], [1.05, 0.16, 0.05], (a) => Math.abs(Math.sin(a)) > 0.8); c.slab(rect(-1.9, 1.7, -1.1, 1.0), 1.5, [2.0, 0.6, 9.9], [0.45, -0.7, -0.2]); c.slab(rect(-2.0, 2.1, -2.3, 2.2), 0.45, [6.2, 1.85, 7.2], [0.12, 0.05, 0.4]);
  // the heap inside
  c.torn(c.top, 26, 19, (i, j) => { const x = -7.8 + (i / 25) * 15.6, z = -5.7 + (j / 18) * 10.2, d = Math.hypot(x - 1.4, z - 0.4); return [x, 0.12 + 1.25 * Math.exp(-((d / 4.6) ** 2)) + 0.32 * lump(x * 0.9, 1, z * 0.9) + 0.2 * lump(x * 2.3, 4, z * 2.3), z]; }, () => [0, 1, 0], 0.8);
  for (let i = 0; i < 130; i++) { const a = rnd(0, PI * 2), r = 2.5 + 10.5 * Math.sqrt(rnd()), x = HIT[0] - 1.2 + Math.sin(a) * r * 1.05, z = 3.4 + Math.cos(a) * r * 0.85, s = rnd(0.12, 0.62) * (r > 9 ? 0.6 : 1) * (i % 11 ? 1 : 1.5), inside = Math.abs(x) < 8 && z > -6 && z < 4.6; c.chunk(x, s * 0.35 + (inside ? 0.5 * Math.exp(-(((x - 1.4) / 4.6) ** 2)) : 0), z, s * rnd(0.8, 1.5), s * rnd(0.45, 0.8), s, rnd(0, 6), i * 3.7); }
  return c.pack();
}
/** Bent iron, burnt timber, the fallen mast and the rags of the net on the ruin. */
export function hqruin(k) {
  seed = 77; const burnt = [0.42, 0.34, 0.28], bars = (x, y, z, n, up = 1) => { for (let i = 0; i < n; i++) { const a = rnd(0, PI * 2), l = rnd(0.35, 1.15), p = [x + rnd(-0.35, 0.35), y - 0.15, z + rnd(-0.35, 0.35)], q = [p[0] + Math.cos(a) * l * 0.35, p[1] + 0.15 + l * 0.6 * up, p[2] + Math.sin(a) * l * 0.35], e = [q[0] + Math.cos(a + rnd(-0.6, 0.6)) * l * 0.5, q[1] + l * rnd(-0.25, 0.3), q[2] + Math.sin(a + rnd(-0.6, 0.6)) * l * 0.5]; k.beam(p, q, 0.03, 'steel', { round: 1, seg: 5, col: RUST }); k.beam(q, e, 0.03, 'steel', { round: 1, seg: 5, col: RUST }); } };
  const T = trace(box(-8.4, 8.4, -6.3, 4.8, 1.0, 0.6)); for (let i = 0; i < 46; i++) { const q = T.at((T.L * (i + rnd())) / 46), h = low(q.x, q.z); if (h < 4) bars(q.x, h, q.z, 3); } const U = trace(box(-7.1, 2.1, -4.9, 3.3, 1.4, 0.5)); for (let i = 6; i < 18; i++) { const q = U.at((U.L * (i + rnd())) / 20), h = high(q.x, q.z); if (h > 3.9 && h < 6.3) bars(q.x, h, q.z, 3); }
  for (const [x, z, y, a, b] of [[-3.9, 3.1, 0.7, 1.1, 0.4], [2.3, 2.2, 1.2, 0.7, 2.2], [0.4, 6.9, 0.2, 1.4, 1.2], [6.9, 2.5, 0.5, 1.2, -0.7], [-6.3, 8.6, 0.15, 1.5, 0.9]]) { const d = [Math.sin(b) * Math.sin(a), Math.cos(a), Math.cos(b) * Math.sin(a)]; k.beam([x, y, z], [x + d[0] * 1.5, y + d[1] * 1.5, z + d[2] * 1.5], 0.17, 'steel', { col: burnt, w2: 0.04 }); k.beam([x, y, z], [x + d[0] * 1.5, y + d[1] * 1.5, z + d[2] * 1.5], 0.04, 'steel', { col: burnt, w2: 0.17 }); }
  const A = new THREE.Vector3(-3.4, 5.6, -1.6), B = new THREE.Vector3(10.8, 0.5, 13.2), ax = B.clone().sub(A).normalize(), s1 = new THREE.Vector3(0, 1, 0).cross(ax).normalize(), s2 = ax.clone().cross(s1), L = A.distanceTo(B), sag = (f) => -0.9 * Math.sin(f * PI) * (f < 0.62 ? 1 : 1.0), at = (i, f) => { const r = 0.5 * (1 - f * 0.72), b = (i / 3) * PI * 2, p = A.clone().addScaledVector(ax, L * f).addScaledVector(s1, Math.cos(b) * r).addScaledVector(s2, Math.sin(b) * r); p.y += sag(f) * 0.35; return p.toArray(); };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 15; j++) { k.beam(at(i, j / 15), at(i, (j + 1) / 15), 0.05, 'steel', { round: 1, seg: 5, col: burnt }); k.beam(at(i, j / 15), at((i + 1) % 3, (j + 1) / 15), 0.024, 'steel', { col: burnt }); k.beam(at(i, (j + 1) / 15), at((i + 1) % 3, (j + 1) / 15), 0.024, 'steel', { col: burnt }); }
  const R = ['wall', 'top'].map((n) => cast('hqr').geometry(n)).map((g) => relief(g.attributes.position.array, g.index.array)), pile = new Pile((x, z) => Math.max(R[0](x, z), R[1](x, z))), lie = (w, h, d, x, z, ...rot) => { const T = board(w, h, d), p = pile.fit(T, x, z, new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ'))), e = new THREE.Euler().setFromQuaternion(p.q, 'YXZ'); pile.add(T, p); return { at: [p.x, p.y, p.z], rot: [e.x, e.y, e.z] }; }; // whatever fell off lies on the ground, on the broken slabs, or across something else
  for (let i = 0; i < 26; i++) { const a = rnd(0, PI * 2), r = rnd(4, 11), l = rnd(0.7, 1.9), b = rnd(0, PI * 2), x = Math.sin(a) * r, z = 2 + Math.cos(a) * r * 0.9; for (let t = 0; t < 8 && !k.drop(pile, l, 0.045, 0.17, 'wood', x + (t && rnd(-2, 2)), z + (t && rnd(-2, 2)), b, { most: 0.6, col: 0.12 + (i % 9) * 0.045 }); t++); }
  k.box(0.73, 2.16, 0.05, 'steel', { ...lie(0.73, 2.16, 0.05, 6.4, 12.1, PI / 2, 0.5, 0), col: burnt }); k.box(0.73, 2.16, 0.05, 'steel', { at: [4.55, 0.95, 9.35], rot: [-0.35, 0.25, 0.12], col: burnt }); k.box(2.06, 0.4, 0.035, 'sign', { ...lie(2.06, 0.4, 0.035, 2.7, 12.4, -PI / 2, 0.35, 0), flat: false, tint: 0, col: 0.7 });
  for (const [x, z] of [[-1.5, 12.2], [7.8, 10.4]]) k.cyl(0.29, 0.29, 0.88, 'steel', { at: [x, 0.27, z], rot: [PI / 2, x, 0], seg: 14, col: burnt }); k.cyl(0.19, 0.19, 0.72, 'steel', { at: [7.4, 1.2, 0.6], rot: [0.9, 0.4, 0], seg: 12, col: burnt }); k.cyl(0.1, 0.1, 3.4, 'steel', { ...lie(0.2, 3.4, 0.2, -0.6, 8.4, 0, 0.7, PI / 2), seg: 12, col: burnt });
  const M = new THREE.Matrix4().compose(new THREE.Vector3(-1.7, 4.35, -0.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.36, 0.14, -0.36, 'YXZ')), new THREE.Vector3(1, 1, 1)), w = new THREE.Vector3(), over = (x, y, z) => w.set(x, y, z).applyMatrix4(M).toArray(), was = k.c.length; net(k, (u, v) => { const x = -4.5 + u * 5, z = -4.3 + v * 4.6; return over(x, 0.42 + wave(x, z), z); }, 7, 7, 420); net(k, (u, v) => { const z = -4.3 + u * 4.4, p = over(-4.62, 0.4, z); return [p[0] - 0.12 * v, p[1] - v * (1.4 + 0.7 * Math.sin(u * 7)), p[2]]; }, 6, 3, 200, [-1, 0, 0]); for (let i = was; i < k.c.length; i++) k.c[i] *= 0.6;
  for (let i = 0; i < 34; i++) { const x = rnd(-8.5, 3), z = rnd(9.8, 12.2); k.bag(x, rnd(-0.03, 0.06), z, rnd(0, 6), { col: rnd(0.4, 0.8) }); }
}
/** What stands on the two wings of a stronger command post. */
export function hq2fit(k) {
  seed = 1943; const T = WING_TOP; for (const { x: [x0, x1], z: [z0, z1], ring: [rx, rz], dish } of WINGS) {
    const side = x0 > 5, near = side ? z1 : z0, y = T - 0.3; hooks(k, [x0 + 0.6, y, near + (side ? 0.02 : -0.02)], [x1 - 0.6, y, near + (side ? 0.02 : -0.02)], 7); hooks(k, [x1 + 0.02, y, z0 + 0.6], [x1 + 0.02, y, z1 - 0.6], 5);
    for (const [x, z] of side ? [[9.4, -4.9], [15.0 - 0.6, 0.1 - 0.5]] : [[-2.3, -7.2], [3.9, -7.1]]) { k.cyl(0.24, 0.24, 0.05, 'steel', { at: [x, T + 0.03, z], seg: 14, col: RUST }); k.cyl(0.14, 0.14, 0.6, 'steel', { at: [x, T + 0.32, z], seg: 12, col: G }); k.cyl(0.27, 0.22, 0.12, 'steel', { at: [x, T + 0.68, z], seg: 14, col: G }); k.cyl(0.22, 0.04, 0.1, 'steel', { at: [x, T + 0.79, z], seg: 14, col: G }); }
    for (const e of [-0.2, 0.2]) k.beam([rx + e, T - 0.7, rz + (side ? 0.6 : -0.6)], [rx + e, T + 0.4, rz + (side ? 0.6 : -0.6)], 0.035, 'steel', { round: 1, col: RUST }); for (let i = 0; i < 3; i++) k.beam([rx - 0.2, T - 0.5 + i * 0.32, rz + (side ? 0.6 : -0.6)], [rx + 0.2, T - 0.5 + i * 0.32, rz + (side ? 0.6 : -0.6)], 0.03, 'steel', { round: 1, col: IRON });
    k.box(1.7, 0.16, 1.7, 'steel', { at: [dish[0], T + 0.06, dish[1]], col: RUST }); // the bed of the radar
    const far = side ? z0 : x0, F = side ? (u, v) => [x0 + 0.5 + u * (x1 - x0 - 0.7), T + 0.08 + wave(u * 6, v * 3), z0 - 0.15 + v * 1.7] : (u, v) => [x0 - 0.15 + v * 1.1, T + 0.08 + wave(v * 3, u * 6), z0 + 0.4 + u * (z1 - z0 - 0.6)]; net(k, F, 12, 4, 420);
    net(k, side ? (u, v) => [x0 + 0.5 + u * (x1 - x0 - 0.7), T + 0.06 - v * (1.0 + 0.45 * Math.sin(u * 9)), far - 0.16 - 0.12 * v] : (u, v) => [far - 0.16 - 0.12 * v, T + 0.06 - v * (0.9 + 0.35 * Math.sin(u * 8)), z0 + 0.4 + u * (z1 - z0 - 0.6)], 12, 3, 330, side ? [0, 0, -1] : [-1, 0, 0]);
  }
  k.bags([[15.95, -5.4], [15.95, -0.6]], 3); k.bags([[-2.4, -12.2], [3.9, -12.2]], 3);
}
/** A radar of the Wuerzburg kind: a ribbed dish of three metres in two halves, its spinning dipole in front, the sets in boxes behind. It turns about its foot. */
export function radar(k) {
  const col = [0.8, 0.84, 0.74], y = 1.75; k.cyl(0.42, 0.36, 0.5, 'steel', { at: [0, 0.25, 0], seg: 16, col: RUST }); k.cyl(0.2, 0.17, 1.0, 'steel', { at: [0, 0.9, 0], seg: 14, col }); k.box(1.0, 0.86, 0.52, 'steel', { at: [0, y - 0.05, -0.36], col }); k.box(0.5, 0.52, 0.34, 'steel', { at: [0.74, y - 0.25, -0.32], col }); for (const s of [-1, 1]) k.box(0.42, 0.6, 0.02, 'steel', { at: [s * 0.24, y - 0.02, -0.63], col: G });
  const R = 1.5, tip = -0.3, c = Math.cos(tip), s = Math.sin(tip), P = (x, u, w) => [x, y + u * c - w * s, 0.12 + u * s + w * c], bowl = (r) => (r * r) * 0.17, g = new THREE.LatheGeometry([...Array(9)].map((_, i) => new THREE.Vector2(0.03 + (i / 8) * (R - 0.03), bowl((i / 8) * R))), 36); k.add(g, 'steel', { at: P(0, 0, 0), rot: [PI / 2 + tip, 0, 0], col, rep: 0.5 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, q = (r, back) => P(Math.sin(a) * r, Math.cos(a) * r, bowl(r) - back); let l = q(0.25, 0.1); for (const [r, b] of [[0.7, 0.13], [1.1, 0.1], [1.47, 0.03]]) { const n = q(r, b); k.beam(l, n, 0.035, 'steel', { col, w2: 0.07 }); l = n; } } for (const r of [0.75, R]) for (let i = 0; i < 30; i++) { const q = (j) => P(Math.sin((j / 30) * PI * 2) * r, Math.cos((j / 30) * PI * 2) * r, bowl(r) - (r < 1 ? 0.12 : 0.0)); k.beam(q(i), q(i + 1), 0.04, 'steel', { round: 1, seg: 5, col }); }
  k.beam(P(0, -R, bowl(R) + 0.02), P(0, R, bowl(R) + 0.02), 0.05, 'steel', { col: RUST }); k.beam(P(0, 0, 0), P(0, 0, 0.95), 0.07, 'steel', { round: 1, col: IRON }); k.cyl(0.11, 0.11, 0.16, 'steel', { at: P(0, 0, 0.9), rot: [PI / 2 + tip, 0, 0], seg: 12, col: IRON }); k.beam(P(-0.26, 0, 1.0), P(0.26, 0, 1.0), 0.035, 'steel', { round: 1, col: 0.8 });
}
export const FITTINGS = { hq: hqfit, hq2: hq2fit, hqr: hqruin };
/** A three-sided lattice, narrowing as it goes up. */
function mast(k, m, H, wide = 0.5) { const leg = (i, y) => { const r = wide * (1 - (y / H) * 0.72), a = (i / 3) * PI * 2; return [m[0] + Math.sin(a) * r, m[1] + y, m[2] + Math.cos(a) * r]; }, st = H / 14; for (let i = 0; i < 3; i++) { k.beam(leg(i, 0), leg(i, H), 0.05, 'steel', { round: 1, seg: 5, col: G }); for (let j = 0; j < 14; j++) { k.beam(leg(i, j * st), leg((i + 1) % 3, (j + 1) * st), 0.024, 'steel', { col: G }); k.beam(leg(i, (j + 1) * st), leg((i + 1) % 3, (j + 1) * st), 0.024, 'steel', { col: G }); } } k.beam([m[0], m[1] + H - 0.3, m[2]], [m[0], m[1] + H + 2.6, m[2]], 0.03, 'steel', { round: 1, col: IRON }); for (const y of [H - 1.6, H + 0.2, H + 1.6]) k.beam([m[0] - 0.9, m[1] + y, m[2]], [m[0] + 0.9, m[1] + y, m[2]], 0.025, 'steel', { round: 1, col: IRON }); }
/** Light behind the slits and in the lamp over the door. The brightness of a corner is how much of the light it carries. */
export function hqglow(k) {
  const o = { rough: 1, metal: 0, tint: 0 }, strip = (at, y0, y1, n, light) => { const P = [], N = [], L = [], I = [], m = 4; for (let i = 0; i <= n; i++) { const p = at(i / n); for (let j = 0; j <= m; j++) { const v = j / m; P.push(p.x, y0 + (y1 - y0) * v, p.z); N.push(p.nx, 0, p.nz); L.push(light(i / n, v)); if (i && j) { const q = i * (m + 1) + j; I.push(q - m - 2, q - 1, q, q - m - 2, q, q - m - 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); const a = k.c.length; k.add(g, 'burlap', o); L.forEach((l, q) => { for (let h = 0; h < 3; h++) k.c[a + q * 3 + h] = l; }); };
  const lamp = (...L) => (u, v) => { let s = 0.045; for (const [c, w, b] of L) s += b * Math.exp(-(((u - c) / w) ** 2)); for (const [c, w] of [[0.36, 0.022], [0.62, 0.028], [0.67, 0.02]]) s *= 1 - 0.75 * Math.exp(-(((u - c) / w) ** 4)) * (v < 0.7 ? 1 : 0.2); return s * (0.45 + 0.75 * v); }; // men at the instruments stand dark before the light
  const B = trace(BOW(-1.13)), a = B.near(-6.2, 5.4), b = B.near(1.0, 5.4), lo = Math.min(a, b), hi = Math.max(a, b); strip((t) => B.at(lo + (hi - lo) * t), 2.04, 2.54, 60, lamp([0.28, 0.1, 0.62], [0.7, 0.14, 0.42])); strip((t) => ({ x: -5.3 + 5.6 * t, z: 2.72, nx: 0, nz: 1 }), 5.31, 5.53, 40, lamp([0.4, 0.16, 0.4])); k.add(new THREE.SphereGeometry(0.055, 8, 6), 'burlap', { ...o, at: [DOOR.x, 2.54, DOOR.z + 0.19], col: 5 });
}
