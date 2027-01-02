// Finding the way. Monsters share one flow field towards the command post; each soldier plans his own path.
import { X0, X1, Z0, Z1, HQ } from './map.js';
import { bulks, gives, stops } from './hull.js';
import { Feet } from './feet.js';
import { parted } from './wall.js';

export const C = 2, NX = Math.floor((X1 - X0) / C), NZ = Math.floor((Z1 - Z0) / C), N = NX * NZ;
export const cellOf = (x, z) => { const i = Math.max(0, Math.min(NX - 1, Math.floor((x - X0) / C))), j = Math.max(0, Math.min(NZ - 1, Math.floor((z - Z0) / C))); return j * NX + i; };
const cx = (c) => X0 + ((c % NX) + 0.5) * C, cz = (c) => Z0 + (Math.floor(c / NX) + 0.5) * C;

class Heap {
  constructor(n) { this.k = new Float32Array(n); this.v = new Int32Array(n); this.n = 0; }
  push(v, k) { if (this.n >= this.v.length) return; let i = this.n++; while (i) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; } this.k[i] = k; this.v[i] = v; }
  pop() { const r = this.v[0]; this.top = this.k[0]; const k = this.k[--this.n], v = this.v[this.n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= this.n) break; if (c + 1 < this.n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; } this.k[i] = k; this.v[i] = v; return r; }
}
const inBox = (b, x, z, m = 0) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) <= b.hw + m && Math.abs(dx * s + dz * c) <= b.hd + m; };
export { inBox };

export class Nav {
  constructor(map) {
    this.map = map; this.feet = new Feet(map); this.pen = new Uint8Array(N); this.low = new Float32Array(N); this.edge = new Uint16Array(N); this.base = new Float32Array(N); this.solid = new Uint8Array(N); this.kerb = new Uint8Array(N); this.quay = new Uint8Array(N); this.pool = new Int32Array(N); this.extra = new Float32Array(N); this.men = new Float32Array(N); this.lanes = [0, 1, 2, 3].map(() => ({ dist: new Float32Array(N), dx: new Float32Array(N), dz: new Float32Array(N), bias: new Float32Array(N).fill(1) })); this.heap = new Heap(N * 4);
    this.g = new Float32Array(N); this.from = new Int32Array(N); this.seen = new Int32Array(N); this.stamp = 0; this.dirty = true;
    for (let c = 0; c < N; c++) { const x = cx(c), z = cz(c), s = Math.max(map.slope(x, z), map.slope(x + 0.7, z), map.slope(x - 0.7, z)), y = map.height(x, z), rd = map.roadDist(x, z); this.base[c] = (1 + 2.6 * s * s) * (rd < 0.5 ? 0.82 : 1) * (y < 0 ? 1.1 : 1); if (s > 1.35) this.solid[c] = 1; if (y < -7.5) this.solid[c] = 1; }
    // Four ways up from the beach: wherever is easiest, by the northern draw, by the southern draw, straight over the bluff.
    for (let c = 0; c < N; c++) { const x = cx(c), z = cz(c), k = x > -125 && x < 30 ? 1 : 0; if (!k) continue; this.lanes[1].bias[c] = z < -45 ? 0.85 : 2.4; this.lanes[2].bias[c] = z > 48 ? 0.85 : 2.4; this.lanes[3].bias[c] = Math.abs(z) < 42 ? 0.6 : 2.6; }
    this.steep = this.solid.slice(); this.settle();
    for (const w of map.walls) { this._stamp({ x: w.x, z: w.z, yaw: w.yaw, hw: 0.6, hd: 2 }, 0.3, (c) => { this.base[c] += 3; }); this._stamp({ x: w.x, z: w.z, yaw: w.yaw, hw: 0.35, hd: 2.15 }, 1.5, (c) => { this.quay[c] = 2; }); }
    for (const h of map.hedges) this._stamp({ x: h.x, z: h.z, yaw: 0, hw: 0.9, hd: 0.9 }, 0.2, (c) => { this.base[c] += 5; });
  }
  /** Where the houses of the map stand. Again whenever one is added or taken away. */
  settle() { this.pools = 0; this.solid.set(this.steep); this.houses = new Map(); for (const b of this.map.blocks) { this._stamp(b, 0.5, (c) => { this.solid[c] = 1; }); this._stamp(b, 5, (c) => { const l = this.houses.get(c); if (l) l.push(b); else this.houses.set(c, [b]); }); } }
  _stamp(b, m, fn) { const r = Math.hypot(b.hw, b.hd) + m + C, i0 = Math.max(0, Math.floor((b.x - r - X0) / C)), i1 = Math.min(NX - 1, Math.floor((b.x + r - X0) / C)), j0 = Math.max(0, Math.floor((b.z - r - Z0) / C)), j1 = Math.min(NZ - 1, Math.floor((b.z + r - Z0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * NX + i; if (inBox(b, cx(c), cz(c), m)) fn(c); } }
  /** Structures as obstacles: monsters weigh breaking through, soldiers walk around. */
  setStructures(list) {
    this.extra.fill(0); this.men.fill(0); this.pen.fill(0); this.low.fill(0); this.pools = 0; this.byCell = new Map();
    for (const s of list) { if (s.dead) continue; const d = s.def; if (!d.box) continue; const b = { x: s.x, z: s.z, yaw: s.yaw, hw: d.box[0], hd: d.box[1] }; this._stamp(b, s.k === 'hq' ? 5.5 : 2.7, (c) => { let l = this.byCell.get(c); if (!l) this.byCell.set(c, (l = [])); l.push(s); }); if (s.built < 1) continue; this._stamp(b, 0.45, (c) => { this.extra[c] += d.detour || 0; if (d.men != null) this.men[c] += d.men; if (s.k === 'bags') this.low[c] += d.men; /* he can climb over those */ if (d.crew && d.men < 50) this.pen[c] = 1; }); }
    for (const s of this.feet.lay(list)) this._fray(s); this._room(list); this.dirty = true;
  }
  /** What a vehicle has to keep clear of. kerb: it cannot get in there at all, 2 because of the sea wall, a house or a high work, 1 because of a low one. A strip along a
   *  work has to be wider than a square, or a row of sandbags that runs between two rows of squares would not be there; where one bag is missing a tank gets through.
   *  fat: 1 = its sides would scrape there on the way past, 2 = it cannot stand there without its nose or tail in a wall, 4 = a tight squeeze it would rather go round. */
  _room(list) {
    const K = this.kerb; K.set(this.quay); for (const s of list) if (!s.dead && stops(s)) this._stamp({ x: s.x, z: s.z, yaw: s.yaw, hw: s.def.box[0], hd: s.def.box[1] }, 1, (c) => { K[c] = Math.max(K[c], gives(s) ? 1 : 2); });
    const f = this.fat = new Uint8Array(N), put = (b, m, e = 1.6) => { this._stamp(b, m + e, (c) => { f[c] |= 6; }); this._stamp(b, m, (c) => { f[c] |= 1; }); }; for (const b of this.map.blocks) put(b, 1.9); for (const w of this.map.walls) put({ x: w.x, z: w.z, yaw: w.yaw, hw: 0.35, hd: 2 }, 1.5); this.bulk = bulks(this.map, list);
    for (const s of list) { const d = s.def; if (!s.dead && d.box && s.k !== 'wire') put({ x: s.x, z: s.z, yaw: s.yaw, hw: d.box[0], hd: d.box[1] }, 1.7, 2.3); }
  }
  /** The nearest place to a point where a vehicle can stand whichever way it is turned, on the same side of the sea wall. */
  roomy(x, z) {
    const c = cellOf(x, z), i = c % NX, j = (c / NX) | 0, ok = (m) => !(this.fat[m] & 2) && this.walkable(m); if (ok(c)) return [x, z]; let best = -1, bd = 1e9; for (let r = 1; r < 14 && best < 0; r++) for (let q = Math.max(0, j - r); q <= Math.min(NZ - 1, j + r); q++) for (let p = Math.max(0, i - r); p <= Math.min(NX - 1, i + r); p++) { const m = q * NX + p; if (Math.max(Math.abs(p - i), Math.abs(q - j)) !== r || !ok(m)) continue; const d = Math.hypot(cx(m) - x, cz(m) - z); if (d < bd && !this._behind(x, z, m)) { bd = d; best = m; } } return best < 0 ? [x, z] : [cx(best), cz(best)];
  }
  /** Does the sea wall stand between this point and the middle of that square? */
  _behind(x, z, c) { return parted(this.map, { x, z }, { x: cx(c), z: cz(c) }); }
  /** May a vehicle drive over this square? Only one that is shut in rolls over the low works (`force`). */
  _wide(c, force = false) { return !this.solid[c] && (force ? this.kerb[c] < 2 : !this.kerb[c] && this.men[c] < 50); }
  /** The square from which a vehicle at this point sets out: its own, or the nearest open one on its side of the sea wall. */
  _from(x, z, force = false) { const c = cellOf(x, z); if (this._wide(c, force)) return c; const i = c % NX, j = (c / NX) | 0; let best = -1, bd = 1e9; for (let q = Math.max(0, j - 4); q <= Math.min(NZ - 1, j + 4); q++) for (let p = Math.max(0, i - 4); p <= Math.min(NX - 1, i + 4); p++) { const m = q * NX + p, d = Math.hypot(cx(m) - x, cz(m) - z); if (d < bd && this._wide(m, force) && !this._behind(x, z, m)) { bd = d; best = m; } } return best; }
  /** Numbers the parts of the map between which no vehicle can pass. Worked out when somebody asks, once for every change of the works. */
  _flood() {
    const P = this.pool, Q = this.from; P.fill(0); for (let a = 0; a < N; a++) { if (P[a] || !this._wide(a)) continue; const n = ++this.pools; let h = 0, t = 0; Q[t++] = a; P[a] = n; while (h < t) { const c = Q[h++], i = c % NX, j = (c / NX) | 0; for (let k = 0; k < 8; k++) { const p = i + DI[k], q = j + DJ[k]; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const m = q * NX + p; if (P[m] || !this._wide(m) || (k > 3 && (!this._wide(j * NX + p) || !this._wide(q * NX + i)))) continue; P[m] = n; Q[t++] = m; } } }
  }
  /** Is there a way for a vehicle from one point to the other? */
  reach(x0, z0, x1, z1) { if (!this.pools) this._flood(); const a = this._from(x0, z0), b = this._from(x1, z1); return a >= 0 && b >= 0 && this.pool[a] === this.pool[b]; }
  /** Is there nothing between a vehicle here and a man over there that it could not pass? Close to him it does not matter: he may lie right at a wall, but on this side of it. */
  beside(x, z, x1, z1) { const d = Math.hypot(x1 - x, z1 - z), n = Math.ceil(d); if (parted(this.map, { x, z }, { x: x1, z: z1 })) return false; for (let i = 1; i < n && d - (i / n) * d > 2.6; i++) if (!this._wide(cellOf(x + ((x1 - x) * i) / n, z + ((z1 - z) * i) / n))) return false; return true; }
  /** The place nearest to the second point to which a vehicle can get from the first one, and where it has room to stand. Null if there is none within `far` metres. */
  nearest(x0, z0, x1, z1, far = 90) {
    if (!this.pools) this._flood(); const a = this._from(x0, z0); if (a < 0) return null; const n = this.pool[a], c = cellOf(x1, z1), i = c % NX, j = (c / NX) | 0; let best = -1, bd = far; for (let r = 0; r * C <= bd + C; r++) for (let q = Math.max(0, j - r); q <= Math.min(NZ - 1, j + r); q++) for (let p = Math.max(0, i - r); p <= Math.min(NX - 1, i + r); p += q === j - r || q === j + r ? 1 : Math.max(1, 2 * r)) { const m = q * NX + p; if (this.pool[m] !== n || this.fat[m] & 2 || Math.max(Math.abs(p - i), Math.abs(q - j)) !== r) continue; const d = Math.hypot(cx(m) - x1, cz(m) - z1); if (d < bd) { bd = d; best = m; } } return best < 0 ? null : [cx(best), cz(best)];
  }
  near(x, z) { return this.byCell?.get(cellOf(x, z)); }
  /** The house that stands in the straight line between two points, if there is one. */
  between(x0, z0, x1, z1, m = 0.3) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 0.9); for (const b of this.map.blocks) { const r = Math.hypot(b.hw, b.hd) + m; if (Math.min(x0, x1) - r > b.x || Math.max(x0, x1) + r < b.x || Math.min(z0, z1) - r > b.z || Math.max(z0, z1) + r < b.z) continue; for (let i = 1; i < n; i++) if (inBox(b, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, m)) return b; } return null; }
  /** Works out a lane in one go. */
  flow(lane = 0) { this._begin(lane); this._spread(1e9); this.dirty = false; }
  /** The works have changed: redo all four lanes, a slice of work per call, so that no single moment is slow. */
  renew() { this.todo = [0, 1, 2, 3]; this.job = null; }
  /** Returns true when the last lane has just been finished. */
  tick(budget = 9000) { if (!this.job) { if (!this.todo?.length) return false; this._begin(this.todo.shift()); } if (!this._spread(budget)) return false; return !this.todo.length; }
  /** Dijkstra outwards from the command post, with distances sorted into a ring of quarter-metre buckets. */
  _begin(lane) {
    const Q = this.q || (this.q = { head: new Int32Array(RING), next: new Int32Array(N * 6), cell: new Int32Array(N * 6), key: new Float32Array(N * 6) }), dist = this.spare || (this.spare = new Float32Array(N)); Q.head.fill(-1); Q.n = 0; Q.left = 0; Q.at = 0; dist.fill(1e9);
    this._stamp({ x: HQ.x, z: HQ.z, yaw: Math.PI / 2, hw: 11, hd: 9.5 }, 1, (c) => { dist[c] = 0; this._put(c, 0); }); this.job = { lane, dist };
  }
  _put(c, d) { const Q = this.q; if (Q.n >= Q.cell.length) return; const b = Math.floor(d * 4) & (RING - 1), i = Q.n++; Q.cell[i] = c; Q.key[i] = d; Q.next[i] = Q.head[b]; Q.head[b] = i; Q.left++; }
  _spread(budget) {
    const { base, solid, extra, job, q: Q } = this, dist = job.dist, L = this.lanes[job.lane], bias = L.bias;
    while (Q.left > 0) {
      const b = Q.at & (RING - 1), e = Q.head[b]; if (e < 0) { Q.at++; continue; } Q.head[b] = Q.next[e]; Q.left--; const c = Q.cell[e], d = dist[c]; if (Q.key[e] > d + 1e-3) continue; if (budget-- <= 0) { this._put(c, d); return false; }
      const i = c % NX, j = (c / NX) | 0; for (let k = 0; k < 8; k++) { const p = i + DI[k], q = j + DJ[k]; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const n = q * NX + p; if (solid[n] || (k > 3 && (solid[j * NX + p] || solid[q * NX + i]))) continue; const w = k > 3 ? 1.414 : 1, nd = d + w * C * base[n] * bias[n] + extra[n] * w; if (nd < dist[n] - 1e-3) { dist[n] = nd; this._put(n, nd); } }
    }
    const { dx, dz } = L; for (let c = 0; c < N; c++) { const i = c % NX, j = (c / NX) | 0; let bx = 0, bz = 0, best = dist[c]; for (let k = 0; k < 8; k++) { const p = i + DI[k], q = j + DJ[k]; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const n = q * NX + p; if (dist[n] >= best || (k > 3 && (solid[j * NX + p] || solid[q * NX + i]))) continue; best = dist[n]; bx = DI[k]; bz = DJ[k]; } const l = Math.hypot(bx, bz) || 1; dx[c] = bx / l; dz[c] = bz / l; }
    this.spare = L.dist; L.dist = dist; this.job = null; return true;
  }
  /** The way downhill at a point, blended between the four nearest cells. */
  dir(x, z, out, lane = 0) {
    const { dist, dx, dz } = this.lanes[lane];
    const fx = (x - X0) / C - 0.5, fz = (z - Z0) / C - 0.5, i = Math.max(0, Math.min(NX - 2, Math.floor(fx))), j = Math.max(0, Math.min(NZ - 2, Math.floor(fz))), u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j)), c = j * NX + i, w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], k = [c, c + 1, c + NX, c + NX + 1]; let a = 0, b = 0;
    for (let q = 0; q < 4; q++) if (!this.solid[k[q]] && dist[k[q]] < 1e8) { a += dx[k[q]] * w[q]; b += dz[k[q]] * w[q]; } const l = Math.hypot(a, b); if (l > 1e-4) { out[0] = a / l; out[1] = b / l; } else { const x1 = HQ.x - x, z1 = HQ.z - z, m = Math.hypot(x1, z1) || 1; out[0] = x1 / m; out[1] = z1 / m; } return out;
  }
  toHQ(x, z) { return this.lanes[0].dist[cellOf(x, z)]; }
  walkable(c) { return !this.solid[c] && this.men[c] < 50; }
  /** A work has risen out of the ground far enough to be in the way. */
  rise(s) { this.feet.add(s); this._fray(s); }
  _fray(s) { const [hw, hd] = s.def.box || [1, 1], r = s.k === 'hq' ? 16 : 4; this._stamp({ x: s.x, z: s.z, yaw: s.yaw, hw, hd }, r, (c) => { this.edge[c] = 0; }); }
  /** Where gas lies: a man without a mask goes round it if that is not far. foul: { square: what it costs him }, or null. */
  taint(L, cost) { this.foul = new Map(); for (const c of L) this._stamp({ x: c.x, z: c.z, yaw: 0, hw: c.r * 0.8, hd: c.r * 0.8 }, 0, (q) => { this.foul.set(q, cost * C); }); }
  /** Does something stand between the middle of this square and that of its neighbour in direction k? Looked up once, until the works there change. */
  _bars(c, k) { let e = this.edge[c]; if (!e) { e = 256; const x = cx(c), z = cz(c); for (let q = 0; q < 8; q++) if (!this.feet.clear(x, z, x + DI[q] * C, z + DJ[q] * C)) e |= 1 << q; this.edge[c] = e; } return (e >> k) & 1; }
  /**
   * The way for a man on foot: [x, z, x, z, ...] or null. He goes round every work, and only the work he comes from and the one he goes to are open to him.
   * `over` holds the points on it to which he has to climb (js/sim/feet.js).
   */
  foot(x0, z0, x1, z1, squeeze = false) {
    const foul = this.mask ? null : this.foul;
    let a = cellOf(x0, z0), b = cellOf(x1, z1), ex = x1, ez = z1; if (this.solid[b]) { b = this._open(b, x0, z0); if (b < 0) return null; ex = cx(b); ez = cz(b); } const { g, from, seen, heap, base, pen, solid, feet } = this, men = (c) => this.men[c] - this.low[c]; if (a === b) return feet.weave([ex, ez], x0, z0);
    const s = ++this.stamp, ai = a % NX, aj = (a / NX) | 0, bi = b % NX, bj = (b / NX) | 0, shut = (c) => men(c) >= 50 || pen[c], A = shut(a), B = shut(b), by = (i, j) => (A && Math.abs(i - ai) < 3 && Math.abs(j - aj) < 3) || (B && Math.abs(i - bi) < 3 && Math.abs(j - bj) < 3); heap.n = 0; g[a] = 0; from[a] = -1; seen[a] = s; heap.push(a, 0); let ok = false;
    while (heap.n) {
      const c = heap.pop(); if (c === b) { ok = true; break; } const i = c % NX, j = (c / NX) | 0; for (let k = 0; k < 8; k++) {
        const p = i + DI[k], q = j + DJ[k]; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const m = q * NX + p; if (m !== b && solid[m]) continue; if (k > 3 && (solid[j * NX + p] || solid[q * NX + i])) continue; let w = (k > 3 ? 1.414 : 1) * C * base[m]; if (shut(m)) { if (m !== b && !squeeze && !by(p, q)) continue; w += squeeze ? 30 : 5; } else w += men(m); if (foul) w += foul.get(m) || 0; if (this._bars(c, k)) w += feet.laden ? 120 : 14;
        const d = g[c] + w; if (seen[m] !== s || d < g[m] - 1e-3) { g[m] = d; seen[m] = s; from[m] = c; heap.push(m, d + Math.hypot(p - bi, q - bj) * C * 0.82); }
      }
    }
    if (!ok) return squeeze ? null : this.foot(x0, z0, x1, z1, true); // works built side by side all round him
    const L = []; for (let c = b; c >= 0; c = from[c]) L.push([cx(c), cz(c)]); L.reverse(); L[0] = [x0, z0]; L[L.length - 1] = [ex, ez];
    const even = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])); let h = 0; for (let i = 1; i < n; i++) { const c = cellOf(p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n); if (solid[c] || men(c) > 2 || pen[c] || foul?.has(c)) return false; h = Math.max(h, base[c]); } return h < 1.9 && feet.clear(...p, ...q); };
    const out = []; for (let k = 0; k < L.length - 1; ) { let m = Math.min(L.length - 1, k + 14); while (m > k + 1 && !even(L[k], L[m])) m--; k = m; out.push(...L[k]); } return feet.weave(out, x0, z0);
  }
  /** A* over the wide squares, for vehicles (`wide`) and creatures, over the whole map if need be. Returns way points [x, z, x, z, ...] or null. A vehicle
   *  goes round the sea wall and round what it cannot roll over, however far that is; `squeeze`: it is shut in, and the low works have to give. */
  path(x0, z0, x1, z1, limit = N, wide = false, squeeze = false) {
    let a = cellOf(x0, z0), b = cellOf(x1, z1); if (wide) { if (!squeeze && !this.reach(x0, z0, x1, z1)) return null; a = this._from(x0, z0, squeeze); b = this._from(x1, z1, squeeze); if (a < 0 || b < 0) return null; } else if (!this.walkable(b)) { b = this._open(b, x0, z0); if (b < 0) return null; } const exact = b === cellOf(x1, z1); if (a === b) return exact || !wide ? [x1, z1] : [cx(b), cz(b)];
    const { g, from, seen, heap, base, men } = this, s = ++this.stamp, bi = b % NX, bj = (b / NX) | 0; heap.n = 0; g[a] = 0; from[a] = -1; seen[a] = s; heap.push(a, 0); let n = 0, ok = false; const open = wide ? (c) => this._wide(c, squeeze) : squeeze ? (c) => !this.solid[c] : (c) => this.walkable(c);
    while (heap.n) { const c = heap.pop(); if (c === b) { ok = true; break; } if (++n > limit) break; const i = c % NX, j = (c / NX) | 0; for (let k = 0; k < 8; k++) { const p = i + DI[k], q = j + DJ[k]; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const m = q * NX + p; if (m !== b && !open(m)) continue; if (k > 3 && (!open(j * NX + p) || !open(q * NX + i))) continue; let w = (k > 3 ? 1.414 : 1) * C * base[m] + Math.min(men[m], 60); if (wide) w += (this.fat[m] & 1 ? 60 : this.fat[m] & 4 ? 5 : 0) + (this.cars ? this.cars[m] : 0); const d = g[c] + w; if (seen[m] !== s || d < g[m] - 1e-3) { g[m] = d; seen[m] = s; from[m] = c; heap.push(m, d + Math.hypot(p - bi, q - bj) * C * 0.82); } } }
    if (!ok) return !squeeze && !wide && n <= limit ? this.path(x0, z0, x1, z1, limit, false, true) : null; // works built side by side all round him: he squeezes through between two of them
    const cells = []; for (let c = b; c >= 0; c = from[c]) cells.push(c); cells.reverse(); const out = []; let k = 0;
    while (k < cells.length - 1) { let m = Math.min(cells.length - 1, k + 14); while (m > k + 1 && !this._clear(cells[k], cells[m], wide)) m--; k = m; out.push(cx(cells[k]), cz(cells[k])); }
    if (wide ? exact : this.walkable(cellOf(x1, z1))) { out[out.length - 2] = x1; out[out.length - 1] = z1; } return out;
  }
  _clear(a, b, wide) { const x0 = cx(a), z0 = cz(a), x1 = cx(b), z1 = cz(b), n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.0); let s = 0; for (let i = 1; i < n; i++) { const c = cellOf(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n); if (!this.walkable(c) || this.men[c] > 2 || (wide && (this.fat[c] & 5 || this.cars?.[c] > 5))) return false; s = Math.max(s, this.base[c]); } return s < 1.9; }
  _open(c, x, z) { let best = -1, d = 1e9; const i = c % NX, j = (c / NX) | 0; for (let r = 1; r < 7; r++) { for (let q = Math.max(0, j - r); q <= Math.min(NZ - 1, j + r); q++) for (let p = Math.max(0, i - r); p <= Math.min(NX - 1, i + r); p++) { if (Math.max(Math.abs(p - i), Math.abs(q - j)) !== r) continue; const m = q * NX + p; if (!this.walkable(m)) continue; const e = Math.hypot(cx(m) - x, cz(m) - z) * 0.05 + r; if (e < d) { d = e; best = m; } } if (best >= 0) return best; } return -1; }
}
const RING = 4096, DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
