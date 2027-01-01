// Finds what moves on a vehicle and writes it into its model: node tools/bake/moving.mjs [halftrack panzer tiger]
// What goes round when it drives:
// Every wheel, with the hubs and bolts on it, is told by its shape: a round piece low down at the side. Tracks are of two kinds: a smooth belt whose
// links are only painted on, which is moved by sliding its picture, and one made of single links, each of which moves to the place of the next.
// Four small numbers for every point (`roll`): 0 nothing, 1.. the number of its wheel, 100 a link and how far it is to the next one, 110 a belt and
// which way its picture runs. The rest is in `meta.roll`.
// And the gun: the shield in the front of the turret and the sleeve round the barrel go up and down with it about the same axle, but only the barrel
// runs back when it fires (part 5, where the barrel is part 2). To be run again after a model has been baked anew (tools/bake/run.mjs).
import { readFileSync, writeFileSync } from 'node:fs';

const T = { Uint16Array, Int8Array, Uint8Array, Uint32Array }, DIR = new URL('../../assets/models/', import.meta.url);
export const LINK = 100, BELT = 110;
/** What its belt is painted with: the strip of the sheet begins at v0 and repeats every `per`. */
const CARS = { halftrack: { v0: 0.04, per: 1 / 6 }, panzer: { v0: 0, per: 1 / 3, axle: [0, 2.14, 0.34], cradle: (c) => c.hi[2] < 1.4 && c.lo[2] > 0.25 && c.hi[0] - c.lo[0] < 0.55 && Math.abs(c.mid[0]) < 0.05 && c.mid[1] < 2.3 }, tiger: { links: true, cradle: (c) => c.hi[2] < 1.8 && c.lo[2] > 0.9 && size(c, 0) > 1.2 && c.mid[1] > 2.2 && c.mid[1] < 2.35 && size(c, 1) > 0.3 } };
/** The numbers of the parts of a gun: what turns with the turret, the barrel, and what holds the barrel. */
const TURRET = 1, BARREL = 2, CRADLE = 5;

function open(k) {
  const b = readFileSync(new URL(`${k}.bin`, DIR)), n = b.readUInt32LE(0), m = JSON.parse(b.subarray(4, 4 + n)), base = b.byteOffset + 4 + n;
  for (const l of m.lods) for (const [q, v] of Object.entries(l)) if (Array.isArray(v)) l[q] = new T[v[2]](b.buffer.slice(base + v[0], base + v[0] + v[1] * T[v[2]].BYTES_PER_ELEMENT)); return m;
}
function save(k, m) {
  let at = 0; const P = [], lods = m.lods.map((l) => Object.fromEntries(Object.entries(l).map(([q, a]) => { if (!ArrayBuffer.isView(a)) return [q, a]; const d = Buffer.from(a.buffer, a.byteOffset, a.byteLength), e = [at, a.length, a.constructor.name]; P.push(d, Buffer.alloc((4 - (d.length % 4)) % 4)); at += d.length + ((4 - (d.length % 4)) % 4); return [q, e]; })));
  let j = Buffer.from(JSON.stringify({ ...m, lods })); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const h = Buffer.alloc(4); h.writeUInt32LE(j.length); writeFileSync(new URL(`${k}.bin`, DIR), Buffer.concat([h, j, ...P]));
}
/** The pieces a mesh falls into, told by which corners share a place. */
function pieces(m, l) {
  const [lo, hi] = m.bbox, N = l.count, P = Array.from({ length: N }, (_, i) => [0, 1, 2].map((k) => lo[k] + (l.pos[i * 4 + k] / 65535) * (hi[k] - lo[k]))), up = [...Array(N).keys()], root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, at = new Map(), C = new Map();
  for (let i = 0; i < N; i++) { const k = `${l.pos[i * 4]},${l.pos[i * 4 + 1]},${l.pos[i * 4 + 2]}`; if (at.has(k)) up[root(i)] = root(at.get(k)); else at.set(k, i); } for (let i = 0; i < l.idx.length; i += 3) for (const j of [1, 2]) up[root(l.idx[i])] = root(l.idx[i + j]);
  for (let i = 0; i < N; i++) { const r = root(i); let c = C.get(r); if (!c) C.set(r, (c = { v: [], lo: [99, 99, 99], hi: [-99, -99, -99] })); c.v.push(i); for (const k of [0, 1, 2]) { c.lo[k] = Math.min(c.lo[k], P[i][k]); c.hi[k] = Math.max(c.hi[k], P[i][k]); } } for (const c of C.values()) c.mid = [0, 1, 2].map((k) => (c.lo[k] + c.hi[k]) / 2); return { P, C: [...C.values()] };
}
const size = (c, k) => c.hi[k] - c.lo[k], side = (c) => Math.sign(c.mid[0]), away = (p, w) => Math.hypot(p[1] - w.y, p[2] - w.z);

/** All the round pieces; those on one axle and on one side are one wheel. */
function wheels({ P, C }) {
  const W = []; for (const c of C) {
    if (Math.abs(c.mid[0]) < 0.3 || c.mid[1] > 1.1 || size(c, 1) < 0.2 || Math.abs(size(c, 1) - size(c, 2)) > 0.04 || c.v.length < 18) continue; const q = { y: c.mid[1], z: c.mid[2], r: size(c, 1) / 2, s: side(c), x0: c.lo[0], x1: c.hi[0] }; if (c.v.some((i) => away(P[i], q) > q.r * 1.08)) continue;
    const w = W.find((o) => o.s === q.s && Math.hypot(o.y - q.y, o.z - q.z) < 0.03); if (!w) { W.push(q); continue; } if (q.r > w.r) Object.assign(w, { y: q.y, z: q.z, r: q.r }); w.x0 = Math.min(w.x0, q.x0); w.x1 = Math.max(w.x1, q.x1);
  } return W.sort((a, b) => b.s - a.s || a.z - b.z);
}
/** The single links of one track in the order in which they follow one another, going round forwards over the top. */
function chain(C, s) {
  const L = C.filter((c) => side(c) === s && size(c, 0) > 0.45 && size(c, 1) < 0.3 && size(c, 2) < 0.3 && Math.abs(c.mid[0]) > 1 && c.mid[1] < 1.35), out = [L.reduce((a, b) => (b.mid[1] < a.mid[1] ? b : a))], left = new Set(L); left.delete(out[0]); const gap = (a, b) => Math.hypot(a.mid[1] - b.mid[1], a.mid[2] - b.mid[2]);
  while (left.size) { const a = out.at(-1), q = [...left].filter((b) => out.length > 1 || b.mid[2] < a.mid[2]).sort((x, y) => gap(a, x) - gap(a, y))[0]; if (!q || gap(a, q) > 0.3) break; out.push(q); left.delete(q); } return { L: out.map((c) => [c.mid[1], c.mid[2]]), lost: left.size };
}

for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(CARS)) {
  const m = open(k), D = CARS[k], top = pieces(m, m.lods[0]), W = wheels(top), info = { wheels: W.map((w) => [w.y, w.z, 1 / w.r].map((x) => +x.toFixed(4))), half: +(W.reduce((a, w) => a + Math.abs(w.x0 + w.x1) / 2, 0) / W.length).toFixed(3) }, said = [`${W.length} wheels`]; let track = null;
  if (D.links) { track = new Map([1, -1].map((s) => [s, chain(top.C, s)])); const gaps = [...track.values()].flatMap(({ L }) => L.map((p, i) => Math.hypot(p[0] - L[(i + 1) % L.length][0], p[1] - L[(i + 1) % L.length][1]))); info.link = +(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(4); said.push(...[...track.values()].map((t) => `${t.L.length} links (${t.lost} left over)`), `pitch ${info.link}, widest gap ${Math.max(...gaps).toFixed(3)}`); }
  const slopes = []; m.lods.forEach((l, li) => {
    const { P, C } = li ? pieces(m, l) : top, R = (l.roll = new Int8Array(l.count * 4)), n = { wheel: 0, link: 0, belt: 0, cradle: 0 };
    for (const c of C) {
      if (D.cradle?.(c)) { let on = 0; for (const i of c.v) if ([TURRET, BARREL, CRADLE].includes(l.mat[i * 4 + 3])) { l.mat[i * 4 + 3] = CRADLE; on = 1; } n.cradle += on; if (on) continue; }
      const w = W.findIndex((o) => o.s === side(c) && c.lo[0] > o.x0 - 0.04 && c.hi[0] < o.x1 + 0.04 && c.v.every((i) => away(P[i], o) < o.r + 0.06)); if (w >= 0) { for (const i of c.v) R[i * 4] = w + 1; n.wheel++; continue; }
      if (D.links) {
        if (!(size(c, 1) < 0.35 && size(c, 2) < 0.35 && Math.abs(c.mid[0]) > 1.05 && c.mid[1] < 1.35)) continue; const { L } = track.get(side(c)), N = L.length; let b = 0, bd = 9; L.forEach((p, i) => { const d = Math.hypot(p[0] - c.mid[1], p[1] - c.mid[2]); if (d < bd) { bd = d; b = i; } }); if (bd > 0.13) continue;
        const turn = (i) => { const p = L[(i + N - 1) % N], q = L[(i + 1) % N]; return Math.atan2(q[0] - p[0], q[1] - p[1]); }, a = L[b], g = L[(b + 1) % N], t = turn(b + 1) - turn(b), co = Math.cos(t), si = Math.sin(t); for (const i of c.v) { const y = P[i][1] - a[0], z = P[i][2] - a[1], dy = g[0] + y * co + z * si - P[i][1], dz = g[1] + z * co - y * si - P[i][2]; R[i * 4] = LINK; R[i * 4 + 1] = Math.round((dy / info.link) * 80); R[i * 4 + 2] = Math.round((dz / info.link) * 80); } n.link++;
      } else if (size(c, 2) > 2.5 && c.lo[1] < 0.12 && c.hi[1] < 1.25 && size(c, 0) < 0.6) {
        const S = []; const mine = new Set(c.v); for (let i = 0; i < l.idx.length; i += 3) { if (!mine.has(l.idx[i])) continue; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = l.idx[i + a], q = l.idx[i + b], dz = P[q][2] - P[p][2], dv = (l.uv[q * 2 + 1] - l.uv[p * 2 + 1]) / 65535; if (P[p][1] < 0.13 && P[q][1] < 0.13 && Math.abs(dz) > 0.3 && Math.abs(P[q][1] - P[p][1]) < 0.02) S.push(dv / dz); } }
        const med = S.sort((a, b) => a - b)[S.length >> 1]; slopes.push(med); for (const i of c.v) { R[i * 4] = BELT; R[i * 4 + 1] = Math.sign(med); } n.belt++;
      }
    } said.push(`lod ${li}: ${n.wheel} pieces on wheels, ${n.link} links, ${n.belt} belts, ${n.cradle} pieces round the barrel`);
  });
  if (slopes.length) { const A = slopes.map(Math.abs); info.belt = [D.v0, +D.per.toFixed(6), +(A.reduce((a, b) => a + b) / A.length).toFixed(5)]; said.push(`belt slopes ${slopes.map((x) => x.toFixed(4)).join(' ')}`); }
  if (D.axle) m.pivots[1] = D.axle; m.roll = info; save(k, m); console.log(k, said.join('; '));
}
