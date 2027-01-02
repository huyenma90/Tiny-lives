// Makes the guns fit for the men who serve them, after they have been baked: node tools/bake/served.mjs [flak88 pak40 flak38]
// The models come without a crew, and some of what a crew needs is missing or hangs wrong:
// flak88   one seat between two handwheels, looking past both of them: each wheel gets a seat of its own, with a rest for the feet.
// pak40    only the barrel was a part of its own, so it swung about inside its breech and shield: now the shield turns with it, and breech and cradle go
//          up and down with it. Its handwheels are a little larger, so that a hand can be seen to turn them.
// flak38   the guns were modelled looking up at 34 degrees and were baked level, which left the seats and the platform standing on end:
//          platform, seats, shields and handwheels are put level again, and go round with the mount; only the guns go up and down.
// And every handwheel turns. Four small numbers for every point (`roll`): 1.. the number of its wheel, 20 a magazine that can be drawn out sideways.
// The rest is in `meta.crank`: for each wheel its middle [x, y, z], the axis it turns about (0: x, 1: z), which of the two angles of an instance turns it,
// how large it is, and where its knob is, as an angle. A model is changed only once; to be run again after it has been baked anew (tools/bake/run.mjs).
import { readFileSync, writeFileSync } from 'node:fs';

const T = { Uint16Array, Int8Array, Uint8Array, Uint32Array }, DIR = new URL('../../assets/models/', import.meta.url), BASE = 0, TURRET = 1, BARREL = 2, CRADLE = 5, MAG = 20;
function open(k) {
  const b = readFileSync(new URL(`${k}.bin`, DIR)), n = b.readUInt32LE(0), m = JSON.parse(b.subarray(4, 4 + n)), base = b.byteOffset + 4 + n;
  for (const l of m.lods) for (const [q, v] of Object.entries(l)) if (Array.isArray(v)) l[q] = new T[v[2]](b.buffer.slice(base + v[0], base + v[0] + v[1] * T[v[2]].BYTES_PER_ELEMENT)); return m;
}
function save(k, m) {
  let at = 0; const P = [], lods = m.lods.map((l) => Object.fromEntries(Object.entries(l).map(([q, a]) => { if (!ArrayBuffer.isView(a)) return [q, a]; const d = Buffer.from(a.buffer, a.byteOffset, a.byteLength), e = [at, a.length, a.constructor.name]; P.push(d, Buffer.alloc((4 - (d.length % 4)) % 4)); at += d.length + ((4 - (d.length % 4)) % 4); return [q, e]; })));
  let j = Buffer.from(JSON.stringify({ ...m, lods })); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const h = Buffer.alloc(4); h.writeUInt32LE(j.length); writeFileSync(new URL(`${k}.bin`, DIR), Buffer.concat([h, j, ...P]));
}
const sub = (a, b) => a.map((x, k) => x - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, far = (a, b) => Math.hypot(...sub(a, b)), size = (c, k) => c.hi[k] - c.lo[k];

/** One mesh, unpacked so that it can be worked on: its points, and the pieces it falls into, told by which corners share a place. */
class Mesh {
  constructor(m, l) {
    const [lo, hi] = m.bbox, N = l.count; this.l = l; this.P = Array.from({ length: N }, (_, i) => [0, 1, 2].map((k) => lo[k] + (l.pos[i * 4 + k] / 65535) * (hi[k] - lo[k]))); this.N = Array.from({ length: N }, (_, i) => [0, 1, 2].map((k) => l.nor[i * 4 + k] / 127)); this.uv = Array.from({ length: N }, (_, i) => [l.uv[i * 2], l.uv[i * 2 + 1]]); this.mat = Array.from({ length: N }, (_, i) => [...l.mat.subarray(i * 4, i * 4 + 4)]); this.roll = Array.from({ length: N }, () => [0, 0, 0, 0]); this.idx = [...l.idx];
    const up = [...Array(N).keys()], root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, at = new Map(), C = new Map();
    for (let i = 0; i < N; i++) { const k = `${l.pos[i * 4]},${l.pos[i * 4 + 1]},${l.pos[i * 4 + 2]}`; if (at.has(k)) up[root(i)] = root(at.get(k)); else at.set(k, i); } for (let i = 0; i < l.idx.length; i += 3) for (const j of [1, 2]) up[root(l.idx[i])] = root(l.idx[i + j]);
    for (let i = 0; i < N; i++) { const r = root(i); let c = C.get(r); if (!c) C.set(r, (c = { v: [], lo: [99, 99, 99], hi: [-99, -99, -99] })); c.v.push(i); for (const k of [0, 1, 2]) { c.lo[k] = Math.min(c.lo[k], this.P[i][k]); c.hi[k] = Math.max(c.hi[k], this.P[i][k]); } } this.C = [...C.values()]; for (const c of this.C) { c.mid = [0, 1, 2].map((k) => (c.lo[k] + c.hi[k]) / 2); c.part = this.mat[c.v[0]][3]; }
  }
  near(p, r) { return this.C.filter((c) => far(c.mid, p) < r); }
  part(c, n) { c.part = n; for (const i of c.v) this.mat[i][3] = n; }
  drop(L) { const out = new Set(L.flatMap((c) => c.v)); this.idx = this.idx.filter((_, i) => !out.has(this.idx[i - (i % 3)])); this.C = this.C.filter((c) => !L.includes(c)); }
  turn(c, at, a) { const C = Math.cos(a), S = Math.sin(a), t = ([x, y, z]) => [x, y * C - z * S, y * S + z * C]; for (const i of c.v) { const p = t(sub(this.P[i], at)); this.P[i] = p.map((x, k) => x + at[k]); this.N[i] = t(this.N[i]); } }
  /** The same piece once more somewhere else. */
  copy(c, d) { const at = new Map(); for (const i of c.v) { at.set(i, this.P.length); this.P.push(this.P[i].map((x, k) => x + d[k])); this.N.push(this.N[i]); this.uv.push(this.uv[i]); this.mat.push([...this.mat[i]]); this.roll.push([...this.roll[i]]); } for (let i = 0, n = this.idx.length; i < n; i += 3) if (at.has(this.idx[i])) this.idx.push(at.get(this.idx[i]), at.get(this.idx[i + 1]), at.get(this.idx[i + 2])); }
  /** A bent pipe through these places, painted like point `like` of the model. */
  pipe(pts, r, like, n = 8) {
    let side = null; const R = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = unit(sub(b, a)); side = unit(sub(side || (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), d.map((x) => x * dot(side || (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), d)))); const t = cross(d, side), at = this.P.length; for (let j = 0; j < n; j++) { const w = (j / n) * 2 * Math.PI, o = side.map((x, k) => x * Math.cos(w) + t[k] * Math.sin(w)); this._point(p.map((x, k) => x + o[k] * r), o, like); } return { at, d }; });
    for (let i = 1; i < R.length; i++) for (let j = 0; j < n; j++) { const a = R[i - 1].at, b = R[i].at, k = (j + 1) % n; this.idx.push(a + j, a + k, b + k, a + j, b + k, b + j); } // and a lid on either end
    for (const [e, s] of [[R[0], -1], [R.at(-1), 1]]) { const at = this.P.length; for (let j = 0; j < n; j++) this._point(this.P[e.at + j], e.d.map((x) => x * s), like); for (let j = 1; j < n - 1; j++) this.idx.push(at, ...(s > 0 ? [at + j, at + j + 1] : [at + j + 1, at + j])); }
  }
  _point(p, n, like) { this.P.push(p); this.N.push(n); this.uv.push(this.uv[like]); this.mat.push([...this.mat[like]]); this.roll.push([0, 0, 0, 0]); }
}
/** Packs it again. The box round all of it may have changed, so every mesh of a model has to be done before. */
function pack(m, M) {
  const lo = [99, 99, 99], hi = [-99, -99, -99]; for (const q of M) { const used = new Set(q.idx), to = new Map(), keep = [...used].sort((a, b) => a - b); keep.forEach((i, n) => to.set(i, n)); for (const k of ['P', 'N', 'uv', 'mat', 'roll']) q[k] = keep.map((i) => q[k][i]); q.idx = q.idx.map((i) => to.get(i)); for (const p of q.P) for (const k of [0, 1, 2]) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
  m.bbox = [lo, hi]; M.forEach(({ l, P, N, uv, mat, roll, idx }) => { const n = P.length; Object.assign(l, { count: n, tris: idx.length / 3, pos: new Uint16Array(n * 4), nor: new Int8Array(n * 4), uv: Uint16Array.from(uv.flat()), mat: Uint8Array.from(mat.flat()), roll: Int8Array.from(roll.flat()), idx: Uint16Array.from(idx) }); P.forEach((p, i) => { for (const k of [0, 1, 2]) { l.pos[i * 4 + k] = Math.round(((p[k] - lo[k]) / (hi[k] - lo[k])) * 65535); l.nor[i * 4 + k] = Math.round(N[i][k] * 127); } }); });
}
/** Everything within reach of a handwheel goes round with it: rim, spokes, hub, knob. How the knob stands is counted from -z (or -x) upwards. */
function wheel(M, n, { at, axis = 0, r, deep = 0.045, by, big = 1, knob }) {
  const [u, v] = axis ? [0, 1] : [2, 1], w = axis ? 2 : 0; M.forEach((q) => { for (const c of q.C) if (c.part !== BASE && c.v.every((i) => Math.hypot(q.P[i][u] - at[u], q.P[i][v] - at[v]) < r * 1.25 && Math.abs(q.P[i][w] - at[w]) < deep)) for (const i of c.v) { q.roll[i][0] = n; for (const k of [u, v]) q.P[i][k] = at[k] + (q.P[i][k] - at[k]) * big; } });
  return { at, axis, by, r: +(r * big).toFixed(4), ...(knob && { knob: +Math.atan2(knob[v] - at[v], -(knob[u] - at[u])).toFixed(4) }) };
}

const WORK = {
  flak88(m, M) {
    const A = [-0.5, 1.06, -1.17], B = [-0.5, 1.06, -0.17]; m.crank = [wheel(M, 1, { at: A, r: 0.18, by: 0, deep: 0.1 }), wheel(M, 2, { at: B, r: 0.18, by: 1, deep: 0.1 })];
    M.forEach((q, li) => {
      const seat = q.near([-0.77, 0.77, -1.02], 0.03)[0], arm = q.near([-0.56, 0.86, -0.815], 0.04)[0], like = arm.v[0]; for (const [w, hold] of [[A, [-0.44, 0.95, -0.86]], [B, [-0.44, 0.95, -0.44]]]) { const s = [-1, 0.8, w[2]]; q.copy(seat, sub(s, seat.mid)); q.pipe([[s[0], 0.79, s[2]], [-0.93, 0.68, s[2]], [-0.82, 0.66, s[2] + (hold[2] - s[2]) * 0.3], hold], 0.022, like, li ? 5 : 9); q.pipe([[-0.91, 0.67, s[2]], [-0.66, 0.34, s[2]]], 0.018, like, li ? 5 : 8); q.pipe([[-0.66, 0.34, s[2] - 0.25], [-0.66, 0.34, s[2] + 0.25]], 0.018, like, li ? 5 : 8); }
      q.drop([seat, arm, ...q.near([-0.745, 0.505, -0.15], 0.04), ...q.near([-0.745, 0.6, -0.56], 0.04)]);
    });
  },
  pak40(m, M) {
    m.pivots = [[0, 1.02, 0], [0, 1.12, 0]]; const breech = [[0, 1.15, -0.77], [0.06, 1.34, -0.62], [-0.17, 1.31, -0.78], [-0.01, 1.32, -0.79], [-0.01, 1.34, -0.57], [-0.09, 1.33, -0.87], [-0.1, 1.32, -1]], top = (c) => c.mid[1] > 0.7 && Math.abs(c.mid[0]) < 0.8 && c.hi[1] < 1.6 && !(c.mid[1] < 0.75 && size(c, 1) > 0.3) && Math.hypot(Math.abs(c.mid[0]) - 0.83, c.mid[1] - 0.49) > 0.2;
    const cradle = [[0, 0.93, 0.42], [0, 0.94, -0.26], [0.09, 0.91, -1.18], [-0.1, 0.94, -1.18], [0, 0.94, -1.17], [0, 1.03, 0.54]], of = (c, L, r = 0.05) => L.some((p) => far(c.mid, p) < r);
    for (const q of M) for (const c of q.C) { if (c.part === BARREL || !top(c)) continue; q.part(c, of(c, breech) ? BARREL : of(c, cradle) || (Math.abs(c.mid[0]) < 0.13 && c.hi[1] < 1.1 && c.lo[2] > 0.38) || (Math.abs(c.mid[0]) < 0.13 && c.mid[2] < -1) ? CRADLE : TURRET); }
    m.crank = [wheel(M, 1, { at: [-0.57, 0.85, -0.35], r: 0.055, by: 0, big: 1.9, knob: [-0.57, 0.91, -0.35] }), wheel(M, 2, { at: [-0.35, 0.78, -0.42], axis: 1, r: 0.055, by: 1, big: 1.9, knob: [-0.35, 0.84, -0.42] })];
  },
  flak38(m, M) {
    const P = m.pivots[1], TILT = (34.2 * Math.PI) / 180, mags = [[0.88, 1.1, -0.04], [0.88, 1.49, -0.03]].flatMap(([x, y, z]) => [[x, y, z], [-x, y, z]]), round = [[0.43, 1.27, 0.31], [0.33, 1.24, -0.12], [0.18, 1.28, 0.44], [0.43, 1.93, 0.17], [0.54, 1.11, -0.69], [0.54, 1.5, -0.68], [0.6, 1.02, 0.16], [0.6, 1.41, 0.17]];
    /** What lies square to the barrels belongs to the guns, what lies square to the sloping platform belongs to the mount. */
    const mine = (q, c, l) => { if (round.some((p) => far([Math.abs(c.mid[0]), c.mid[1], c.mid[2]], p) < 0.075)) return true; if (c.hi[1] - c.lo[1] < 0.3 && Math.abs(Math.abs(c.mid[0]) - 0.31) < 0.03 && far([0, c.mid[1], c.mid[2]], [0, 1.9, -0.67]) < 0.12) return false; const s = new Set(c.v); let gun = 0, rest = 0; for (let i = 0; i < l.idx.length; i += 3) { if (!s.has(l.idx[i])) continue; const [a, b, d] = [0, 1, 2].map((k) => q.P[l.idx[i + k]]), n = cross(sub(b, a), sub(d, a)), A = Math.hypot(...n); if (A < 1e-9 || Math.abs(n[0] / A) > 0.3) continue; const w = (((Math.atan2(n[2], n[1]) * 180) / Math.PI) % 90 + 90) % 90; if (Math.min(w, 90 - w) < 7) gun += A; else if (Math.abs(w - 34) < 9) rest += A; } return gun + rest < 1e-7 ? Math.abs(Math.abs(c.mid[0]) - 0.44) < 0.17 && c.mid[1] > 0.9 : gun > rest; };
    const first = M[0].C.filter((c) => c.part === BARREL).map((c) => ({ c, gun: mine(M[0], c, M[0].l) })); M.forEach((q, li) => { for (const c of q.C) { if (c.part !== BARREL) continue; const g = li ? first.reduce((a, b) => { const d = far(b.c.mid, c.mid) + [0, 1, 2].reduce((s, k) => s + Math.abs(size(b.c, k) - size(c, k)), 0); return d < a.d ? { d, g: b.gun } : a; }, { d: 9 }).g : first.find((o) => o.c === c).gun; if (g) { if (mags.some((p) => far(p, c.mid) < 0.04)) for (const i of c.v) q.roll[i] = [MAG, Math.sign(c.mid[0]), 0, 0]; continue; } q.part(c, TURRET); q.turn(c, P, -TILT); for (const k of [0, 1, 2]) { c.lo[k] = Math.min(...c.v.map((i) => q.P[i][k])); c.hi[k] = Math.max(...c.v.map((i) => q.P[i][k])); } c.mid = [0, 1, 2].map((k) => (c.lo[k] + c.hi[k]) / 2); } });
    const hub = M[0].C.filter((c) => c.part === TURRET && c.v.length > 400 && size(c, 0) < 0.04); m.crank = [-1, 1].map((s, i) => { const h = hub.find((c) => Math.sign(c.mid[0]) === s), at = h.mid.map((x) => +x.toFixed(4)), knob = M[0].C.filter((c) => c.part === TURRET && Math.sign(c.mid[0]) === s && c.v.length === 60 && far(c.mid, h.mid) < 0.16)[0]; return wheel(M, i + 1, { at, r: 0.115, by: i, deep: 0.05, knob: knob.mid }); });
  },
};
for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(WORK)) {
  const m = open(k); if (m.crank) { console.log(k, 'is done already'); continue; } const M = m.lods.map((l) => new Mesh(m, l)); WORK[k](m, M); pack(m, M); save(k, m);
  console.log(k, JSON.stringify(m.crank), m.lods.map((l, i) => `lod ${i}: ${l.count} points, ${[1, 2, MAG].map((n) => { let c = 0; for (let j = 0; j < l.count; j++) c += l.roll[j * 4] === n; return c; }).join(' / ')} on wheels and magazines, parts ${[0, 1, 2, 5].map((p) => { let c = 0; for (let j = 0; j < l.count; j++) c += l.mat[j * 4 + 3] === p; return c; }).join(' / ')}`).join('; '));
}
