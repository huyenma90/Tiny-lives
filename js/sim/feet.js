// What stands in the way of a man on foot, as finely as he sees it himself: every bag wall, gun and bunker in the shape it is drawn in
// (js/sim/solid.js), on squares of a quarter of a metre. The squares of nav.js are two metres wide: they say which way to take across the
// battlefield, this says where he can put his feet on it. He goes round a work, and into it where it is open. What is low he climbs over
// when the way round would be far longer. Nobody walks through anything.
import { X0, X1, Z0, Z1 } from './map.js';
import { bars, stays } from './solid.js';
import { ROOM, inWall } from './room.js';
import { stands } from './homes.js';
import { place } from './sim.js';
import { afoot } from './clear.js';
import { across, open, vault } from './vault.js';
import { goTo } from './soldiers.js';

/** The side of a square, in metres, and how many there are. */
export const F = 0.25; const NX = Math.ceil((X1 - X0) / F), NZ = Math.ceil((Z1 - Z0) / F);
/** What a square says: 0 is free, up to LOW what stands there can be climbed (its height in units of UNIT), TALL cannot, HOUSE is a wall that only the player has his own rules for. */
const UNIT = 0.04, LOW = 36, TALL = 100, HOUSE = 128;
/** How far from a wall the middle of a man stays. Doors are narrow: there he keeps closer to it. */
const PAD = 0.3, DOOR = 0.2;
/** What a square costs him beyond its length, in metres: to climb there, to climb there with a stretcher in his hands, or to force his way where it cannot be climbed. */
const CLIMB = 4, LADEN = 24, FORCE = 40;
/** To climb right beside what cannot be climbed, as where wire ends at the sea wall: there is no room to swing his legs over. And how far off it has to be, in squares. */
const TIGHT = 30, ROOMY = [2, 4];
/** How far round an obstacle he looks for a way, and the most squares he looks at. */
const MARGIN = 5, MOST = 9000;
/** The sandbags before the command post, in its frame (js/view/post.js lays them), and the pile of boxes between them and the door. */
const YARD = [[-8.4, 10.7, -5.6, 10.95], [-5.6, 10.95, -1.4, 10.95], [-1.4, 10.95, 2.3, 10.7], [10.4, 4.95, 12.8, 4.8], [12.8, 4.8, 14.1, 3.6], [14.1, 3.6, 14.4, 1.5], [2.7, 8.05, 3.3, 8.55]];

// --- what each kind of work covers -----------------------------------------------------------------------------------------
/** Its squares are finer still. Ropes and poles fall between them, so it looks for those twice as closely; over what is thin and low he simply steps. */
const S = 0.125, SUB = [-0.25, 0.25], THIN = 0.6, masks = new Map();
const level = (top) => (top <= 0 ? 0 : top > LOW * UNIT ? TALL : Math.max(1, Math.round(top / UNIT)));
/** A plan of the work seen from above, with the width of a man added all round. `test(x, z)` gives the height of what stands there. */
function plan(r, pad, test, posts, sub = SUB) {
  const n = Math.ceil((r + pad) / S), w = 2 * n + 1, raw = new Uint8Array(w * w), g = new Uint8Array(w * w), k = Math.ceil(pad / S), dots = []; for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (Math.hypot(a, b) * S <= pad) dots.push(b * w + a);
  for (let j = k; j < w - k; j++) for (let i = k; i < w - k; i++) { let h = test((i - n) * S, (j - n) * S); for (const a of sub) for (const b of sub) { const t = test((i - n + a) * S, (j - n + b) * S); if (t > THIN) h = Math.max(h, t); } raw[j * w + i] = level(h); } for (let c = 0; c < raw.length; c++) if (raw[c]) for (const d of dots) if (g[c + d] < raw[c]) g[c + d] = raw[c];
  for (const [x, z] of posts) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (Math.hypot((i - n) * S - x, (j - n) * S - z) < 0.42) g[j * w + i] = 0; /* where a man has his place he can stand, however tight it is */ return { n, w, g, r: r + pad };
}
const box = ([hw, hd], h) => (x, z) => (Math.abs(x) <= hw && Math.abs(z) <= hd ? h : 0);
function maskOf(s) {
  let m = masks.get(s.k); if (m !== undefined) return m; const d = s.def, R = d.box ? Math.hypot(...d.box) : 0, posts = (d.posts || []).filter((p) => p[4] < 1); if (!d.box || s.k === 'hq') m = null;
  else if (ROOM[s.k]) { const q = { k: s.k, x: 0, z: 0, y: 0, yaw: 0, built: 1 }; m = plan(R, DOOR, (x, z) => (inWall(q, x, z, 0.01, 0) ? 9 : 0), []); } else if (s.k === 'wire') m = plan(R, 0.2, box([d.box[0], 0.45], 9), []); else if (s.k === 'rubble' || s.k === 'hangar') m = plan(R, PAD, box(d.box, 9), posts);
  else { const top = bars(s.k); m = plan(top.r, PAD, top, posts); } masks.set(s.k, m); return m;
}

/** A heap of squares, the cheapest first. */
class Queue {
  constructor(n) { this.k = new Float32Array(n); this.v = new Int32Array(n); this.n = 0; }
  push(v, k) { if (this.n >= this.v.length) return; let i = this.n++; while (i) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; } this.k[i] = k; this.v[i] = v; }
  pop() { const r = this.v[0], k = this.k[--this.n], v = this.v[this.n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= this.n) break; if (c + 1 < this.n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; } this.k[i] = k; this.v[i] = v; return r; }
}
const SIDE = 200, DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];

export class Feet {
  constructor(map) { this.map = map; this.g = new Uint8Array(NX * NZ); this.fix = new Uint8Array(NX * NZ); this.q = new Queue(SIDE * SIDE * 2); this.cost = new Float32Array(SIDE * SIDE); this.from = new Int32Array(SIDE * SIDE); this.seen = new Int32Array(SIDE * SIDE); this.stamp = 0; this.laden = false; }
  _each(x, z, r, fn) { const i0 = Math.max(0, Math.floor((x - r - X0) / F)), i1 = Math.min(NX - 1, Math.floor((x + r - X0) / F)), j0 = Math.max(0, Math.floor((z - r - Z0) / F)), j1 = Math.min(NZ - 1, Math.floor((z + r - Z0) / F)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * NX + i, X0 + (i + 0.5) * F - x, Z0 + (j + 0.5) * F - z); }
  /** What belongs to the map: the sea wall and the obstacles on the beach, the houses. */
  _ground() {
    const g = this.fix; g.fill(0); this.blocks = this.map.blocks.slice(); const turned = (b, pad, v) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); this._each(b.x, b.z, Math.hypot(b.hw, b.hd) + pad, (k, x, z) => { if (Math.abs(x * c - z * s) <= b.hw + pad && Math.abs(x * s + z * c) <= b.hd + pad && g[k] < v) g[k] = v; }); };
    for (const b of this.map.blocks) turned(b, 0.3, HOUSE);
    for (const { s, r, top } of stays(this.map)) { const p = plan(Math.min(r, 6), s.k === 'wall' ? 0.25 : PAD, top, [], []); this._each(s.x, s.z, p.r, (k, x, z) => { const v = p.g[(Math.round(z / S) + p.n) * p.w + Math.round(x / S) + p.n]; if (v > g[k]) g[k] = v; }); }
  }
  /** Lays out every work there is. Called whenever one is added, finished or gone. Returns those that are new and those that are gone. */
  lay(structs) { const was = this.works || new Map(), now = new Map(structs.filter((s) => !s.dead && s.built > RISEN).map((s) => [s, 1])), new_ = [...now.keys()].filter((s) => !was.has(s)), gone = [...was.keys()].filter((s) => !now.has(s)); this.works = now; if (!this.blocks || this.blocks.length !== this.map.blocks.length || this.blocks.some((b, i) => b !== this.map.blocks[i])) this._ground(); this.g.set(this.fix); for (const s of structs) this.add(s); return [...new_, ...gone]; }
  /** One more work. A half-finished one is in the way as well, once it has risen from the ground. */
  add(s) {
    if (s.dead || !(s.built > RISEN)) return; this.works.set(s, 1); const g = this.g, c = Math.cos(s.yaw), n = Math.sin(s.yaw); if (s.k === 'hq') { for (const [k, v] of (this.post ||= this._post(s, c, n))) if (v > g[k]) g[k] = v; return; }
    const m = maskOf(s); if (!m) return; const house = ROOM[s.k] ? HOUSE : 0; this._each(s.x, s.z, m.r, (k, x, z) => { const i = Math.round((x * c - z * n) / S) + m.n, j = Math.round((x * n + z * c) / S) + m.n; if (i < 0 || j < 0 || i >= m.w || j >= m.w) return; const q = m.g[j * m.w + i], v = q && (house || q); if (v > g[k]) g[k] = v; });
  }
  /** The command post with the sandbags round it. It is never moved. */
  _post(s, c, n) {
    const L = []; this._each(s.x, s.z, 16, (k, x, z) => { const a = x * c - z * n, b = x * n + z * c; if (stands(s, s.x + x, s.z + z, 0.3, s.y)) { L.push([k, HOUSE]); return; } for (const [x0, z0, x1, z1] of YARD) { const u = x1 - x0, v = z1 - z0, t = Math.max(0, Math.min(1, ((a - x0) * u + (b - z0) * v) / (u * u + v * v))); if (Math.hypot(a - x0 - u * t, b - z0 - v * t) < 0.3 + PAD) { L.push([k, level(0.95)]); return; } } }); return L;
  }
  /** What is in the way at this place: 0 when nothing is. */
  at(x, z) { const i = Math.floor((x - X0) / F), j = Math.floor((z - Z0) / F); return i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : this.g[j * NX + i]; }
  /** The same for the player, who has his own rules for houses and bunkers. */
  stops(x, z) { const v = this.at(x, z); return v > 0 && v < HOUSE; }
  /** How high he has to climb there, in metres, or 0 when nothing is there or it is too high. */
  height(x, z) { const v = this.at(x, z); return v && v <= LOW ? v * UNIT : 0; }
  /** Can he walk from one place to the other in a straight line? */
  clear(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, n = Math.ceil(Math.hypot(dx, dz) / 0.18), g = this.g; for (let i = 1; i <= n; i++) { const a = Math.floor((x0 + (dx * i) / n - X0) / F), b = Math.floor((z0 + (dz * i) / n - Z0) / F); if (a >= 0 && b >= 0 && a < NX && b < NZ && g[b * NX + a]) return false; } return true; }

  /**
   * Bends a way [x, z, x, z, ...] that begins at (x0, z0) round everything that stands on it. `over` of the result holds the points to which he has to climb.
   */
  weave(P, x0, z0) {
    const out = [], over = []; let x = x0, z = z0, i = 0, n = 0; while (i < P.length) {
      const px = P[i], pz = P[i + 1]; if (this.clear(x, z, px, pz)) { out.push(px, pz); x = px; z = pz; i += 2; continue; } if (n++ > 12) { over.push([px, pz]); out.push(px, pz); x = px; z = pz; i += 2; continue; }
      const l = Math.hypot(px - x, pz - z) || 1, ux = (px - x) / l, uz = (pz - z) / l; let a = 0; while (a < l && !this.at(x + ux * a, z + uz * a)) a += 0.2; if (a > 2.2) { x += ux * (a - 1.6); z += uz * (a - 1.6); out.push(x, z); } /* straight on until shortly before it */
      let tx = 0, tz = 0, on = false; for (let j = i, qx = x, qz = z, free = 0, hit = false; j < P.length && !on; j += 2) { const d = Math.hypot(P[j] - qx, P[j + 1] - qz), m = Math.max(1, Math.ceil(d / 0.2)); for (let e = 1; e <= m; e++) { const bx = qx + ((P[j] - qx) * e) / m, bz = qz + ((P[j + 1] - qz) * e) / m; if (this.at(bx, bz)) { hit = true; free = 0; } else if (hit && (free += d / m) > 1) { tx = bx; tz = bz; on = true; break; } } if (!on && Math.hypot(P[j] - x, P[j + 1] - z) > 26) { tx = P[j]; tz = P[j + 1]; on = true; } if (on) { i = j; break; } qx = P[j]; qz = P[j + 1]; }
      if (!on) { i = P.length; tx = P[i - 2]; tz = P[i - 1]; } const W = this._round(x, z, tx, tz); for (const q of W) { out.push(q[0], q[1]); if (q[2]) over.push([q[0], q[1]]); } x = tx; z = tz;
    }
    if (over.length) out.over = over; return out;
  }
  /** Cuts a way off where it comes within `r` of the goal: he wants to get near a thing, not into it. */
  upto(P, x0, z0, x, z, r) {
    for (let i = 0, a = x0, b = z0; i < P.length; a = P[i], b = P[i + 1], i += 2) { const dx = P[i] - a, dz = P[i + 1] - b, l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 0.25)); for (let k = 1; k <= n; k++) { const u = a + (dx * k) / n, v = b + (dz * k) / n; if (Math.hypot(u - x, v - z) > r - 0.15 || this.at(u, v)) continue; const Q = [...P.slice(0, i), u, v]; if (P.over) Q.over = P.over; return Q; } } return P;
  }
  /** The way from one place to another near by, square by square, then pulled straight: [[x, z, whether he climbs on the way there], ...]. */
  _round(x0, z0, x1, z1) {
    const i0 = Math.max(0, Math.floor((Math.min(x0, x1) - MARGIN - X0) / F)), j0 = Math.max(0, Math.floor((Math.min(z0, z1) - MARGIN - Z0) / F)), w = Math.min(SIDE, NX - i0, Math.ceil((Math.abs(x1 - x0) + 2 * MARGIN) / F)), h = Math.min(SIDE, NZ - j0, Math.ceil((Math.abs(z1 - z0) + 2 * MARGIN) / F)), cell = (x, z) => Math.max(0, Math.min(h - 1, Math.floor((z - Z0) / F) - j0)) * w + Math.max(0, Math.min(w - 1, Math.floor((x - X0) / F) - i0));
    const { g, q, cost, from, seen } = this, climb = this.laden ? LADEN : CLIMB, s = ++this.stamp, a = cell(x0, z0), b = cell(x1, z1), bi = b % w, bj = (b / w) | 0, far = (i, j) => { const p = Math.abs(i - bi), r = Math.abs(j - bj); return Math.max(p, r) + 0.414 * Math.min(p, r); }; q.n = 0; cost[a] = 0; from[a] = -1; seen[a] = s; q.push(a, 0); let ok = false, n = 0;
    while (q.n) { const c = q.pop(); if (c === b) { ok = true; break; } if (++n > MOST) break; const i = c % w, j = (c / w) | 0; for (let k = 0; k < 8; k++) { const p = i + DI[k], r = j + DJ[k]; if (p < 0 || r < 0 || p >= w || r >= h) continue; const m = r * w + p, v = g[(j0 + r) * NX + i0 + p]; if (k > 3 && !v && (g[(j0 + j) * NX + i0 + p] || g[(j0 + r) * NX + i0 + i])) continue; /* not across a corner */ const e = cost[c] + (k > 3 ? 1.414 : 1) * F + (v ? (v > LOW ? FORCE : this._tight(i0 + p, j0 + r) ? Math.max(climb, TIGHT) : climb) * (k > 3 ? 1.414 : 1) : 0); if (seen[m] !== s || e < cost[m] - 1e-4) { cost[m] = e; seen[m] = s; from[m] = c; q.push(m, e + far(p, r) * F); } } }
    if (!ok) return [[x1, z1, true]]; const L = []; for (let c = b; c >= 0; c = from[c]) L.push([X0 + (i0 + (c % w) + 0.5) * F, Z0 + (j0 + ((c / w) | 0) + 0.5) * F]); L.reverse(); L[0] = [x0, z0]; L[L.length - 1] = [x1, z1];
    const out = []; for (let k = 0; k < L.length - 1; ) { let m = Math.min(L.length - 1, k + 50), up = false; while (m > k + 1 && !this.clear(...L[k], ...L[m])) m--; if (m === k + 1 && this.at(...L[m])) { up = true; while (m < L.length - 1 && this.at(...L[m])) m++; } out.push([...L[m], up]); k = m; } return out;
  }
  /** Does something that cannot be climbed stand close to this square? */
  _tight(i, j) { const g = this.g; for (const r of ROOMY) for (let k = 0; k < 4; k++) { const p = i + DI[k] * r, q = j + DJ[k] * r; if (p >= 0 && q >= 0 && p < NX && q < NZ && g[q * NX + p] > LOW) return true; } return false; }
  /** The nearest free place to one where something stands, within three metres. */
  free(x, z) { let best = null, bd = 3; const i = Math.floor((x - X0) / F), j = Math.floor((z - Z0) / F); for (let r = 1; r <= 12 && !(best && r * F > bd + F); r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a += Math.abs(b) === r ? 1 : 2 * r) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= NX || q >= NZ || this.g[q * NX + p]) continue; const e = [X0 + (p + 0.5) * F, Z0 + (q + 0.5) * F], d = Math.hypot(e[0] - x, e[1] - z); if (d < bd) { bd = d; best = e; } } return best; }
}
/** How far a work must have risen before it is in the way. */
export const RISEN = 0.3;

/** Is the next point on his way one that he has to climb to? */
export const climbs = (m) => { const P = m.goal && m.path, L = P?.over; return !!L && L.some((q) => q[0] === P[m.pi] && q[1] === P[m.pi + 1]); };
/** How fast he pulls himself up, comes down again, and is put out of a wall, metres in a second. */
const UP = 1.5, DOWN = 3.5, OUT = 2.5;
/** How far he goes along a wall for a better place to climb it, in metres. */
const ASIDE = 3;
/** Is somebody else climbing at this place? */
const taken = (sim, m, A) => sim.alive.some((o) => { const V = o.vault; return V && o !== m && (Math.hypot(V.x0 - A.x0, V.z0 - A.z0) < 0.8 || Math.hypot(V.x1 - A.x0, V.z1 - A.z0) < 0.8); });
/** Then he takes the next place along the wall. False when there is none: he waits for his turn. */
function beside(sim, m, A) {
  const f = sim.nav.feet, P = m.path, s = Math.sin(A.yaw), c = Math.cos(A.yaw); for (const k of [0.95, -0.95, 1.9, -1.9]) { const x = A.x0 + c * k - s * 0.3, z = A.z0 - s * k - c * 0.3; if (f.at(x, z) || !f.clear(m.feetX, m.feetZ, x, z)) continue; const B = across(f, x, z, s, c); if (!B || Math.abs(B.yaw - A.yaw) > 0.3 || !open(f, B, A.x1 + s * 0.35, A.z1 + c * 0.35) || taken(sim, m, B)) continue; const Q = [x, z, B.x1, B.z1, ...P.slice(m.pi + 2)]; Q.over = [[B.x1, B.z1], ...(P.over || [])]; if (P.doors) Q.doors = P.doors; m.path = Q; m.pi = 0; return true; } return false;
}
/** From where he stands he would come down on the wrong side, or not at all. Looks for the nearest place a few steps along from which he gets across, and goes there first. */
function sidestep(sim, m) {
  const f = sim.nav.feet, P = m.path, to = [P[m.pi], P[m.pi + 1]]; if (sim.t < (m.sideT || 0)) return false; for (let r = 0.5; r <= ASIDE; r += 0.5) for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6, x = m.feetX + Math.sin(a) * r, z = m.feetZ + Math.cos(a) * r; if (f.at(x, z) || !f.clear(m.feetX, m.feetZ, x, z)) continue; const dx = to[0] - x, dz = to[1] - z, l = Math.hypot(dx, dz) || 1, B = across(f, x, z, dx / l, dz / l, to); if (!B || taken(sim, m, B)) continue;
    const Q = [x, z, ...P.slice(m.pi)]; Q.over = P.over; if (P.doors) Q.doors = P.doors; m.path = Q; m.pi = 0; m.sideT = sim.t + 4; return true;
  } m.sideT = sim.t + 4; return false;
}
/** Once a step, after everybody has moved: whoever has stepped into something slides along it instead, and looks for another way if that does not help. */
export function keepOff(sim, dt) {
  const f = sim.nav.feet; for (const m of sim.alive) {
    if (m.hero || m.at || m.seized || !afoot(m)) { m.feetX = null; m.clamber = 0; continue; } const v = f.at(m.x, m.z);
    if (!v) { m.feetX = m.x; m.feetZ = m.z; if (m.clamber > 0) m.y += m.clamber = Math.max(0, m.clamber - DOWN * dt); continue; }
    if (climbs(m)) {
      const P = m.path, dx = P[m.pi] - m.x, dz = P[m.pi + 1] - m.z, l = Math.hypot(dx, dz) || 1; if (m.feetX != null && !m.bear) { const A = across(f, m.feetX, m.feetZ, dx / l, dz / l, [P[m.pi], P[m.pi + 1]]); if (A) { if (!taken(sim, m, A)) vault(m, A); else if (!beside(sim, m, A)) { m.x = m.feetX; m.z = m.feetZ; m.speed = 0; m.moving = false; m.anim = 'idle'; } continue; } if (sidestep(sim, m)) { m.x = m.feetX; m.z = m.feetZ; continue; } }
      const h = f.height(m.x, m.z), low = (m.clamber || 0) < h * 0.75, k = low ? 0.06 : 0.5; if (m.feetX != null) { m.x = m.feetX + (m.x - m.feetX) * k; m.z = m.feetZ + (m.z - m.feetZ) * k; } m.clamber = Math.min(Math.max(h, (m.clamber || 0) - DOWN * dt), (m.clamber || 0) + UP * dt); m.y += m.clamber; m.moveT = 0; m.feetX = m.x; m.feetZ = m.z; continue; // with a stretcher, or where there is no other way: first up, then across
    }
    if (m.feetX != null && !f.at(m.feetX, m.feetZ)) slide(f, m); else { const p = f.free(m.x, m.z); if (p) { const dx = p[0] - m.x, dz = p[1] - m.z, d = Math.hypot(dx, dz), k = Math.min(1, (OUT * dt) / (d || 1)); m.x += dx * k; m.z += dz * k; } } /* it was built where he stands, or he has been pushed in */ m.feetX = m.x; m.feetZ = m.z;
    const P = m.path; if (!P || !m.goal || m.room || sim.t < (m.bendT || 0)) continue; m.bendT = sim.t + 0.6; f.laden = !!m.crew; const W = f.weave([P[m.pi], P[m.pi + 1]], m.x, m.z); if (W.over && !P.doors) { f.laden = false; const G = m.goal; goTo(sim, m, G.x, G.z, G.r); if (!m.path) { m.goal = G; m.path = P; } continue; } /* something was built across his way after he had set out: he looks for another */ const Q = [...W, ...P.slice(m.pi + 2)], over = [...(W.over || []), ...(P.over || [])]; if (P.doors) Q.doors = P.doors; if (over.length) Q.over = over; m.path = Q; m.pi = 0; f.laden = false;
  }
}
/** He was free a moment ago and has walked into something: what is left of his step leads along it. */
function slide(f, m) {
  let nx = 0, nz = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (f.at(m.feetX + a * F, m.feetZ + b * F)) { nx -= a; nz -= b; } const l = Math.hypot(nx, nz), dx = m.x - m.feetX, dz = m.z - m.feetZ; if (l) { nx /= l; nz /= l; const k = Math.min(0, dx * nx + dz * nz), x = m.feetX + dx - nx * k, z = m.feetZ + dz - nz * k; if (!f.at(x, z)) { m.x = x; m.z = z; return; } }
  if (!f.at(m.x, m.feetZ)) m.z = m.feetZ; else if (!f.at(m.feetX, m.z)) m.x = m.feetX; else { m.x = m.feetX; m.z = m.feetZ; }
}
