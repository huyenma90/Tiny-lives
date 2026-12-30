// What a body does when nothing holds it up any more. The skeleton is cut into stiff pieces joined at the joints, and the
// pieces fall, fold and come to rest on flat ground (extended position based dynamics, Müller et al. 2020). Everything is in
// the finished model's own space: metres, y up, z forward.
import * as THREE from 'three';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;

/** src: gathered mesh; M0: one Matrix4 per bone that puts the bind pose where the fall begins; at: where each bone's joint is then. */
export function pieces(src, M0, at, H, { small = 0.12, keep = null } = {}) {
  const B = src.bones.length, idx = new Map(src.bones.map((b, i) => [b, i])), up = src.bones.map((b) => { for (let p = b.parent; p; p = p.parent) if (idx.has(p)) return idx.get(p); return -1; });
  const n = src.pos.length / 3, pts = Array.from({ length: B }, () => []), v = new V3(), a = new V3(), cell = 0.035 * H, seen = new Set();
  for (let i = 0; i < n; i++) { let best = 0; a.set(0, 0, 0); let s = 0; for (let k = 0; k < 4; k++) { const w = src.sw[i * 4 + k]; if (!w) continue; if (w > src.sw[i * 4 + best]) best = k; a.addScaledVector(v.fromArray(src.pos, i * 3).applyMatrix4(M0[src.si[i * 4 + k]]), w); s += w; } a.divideScalar(s || 1); const b = src.si[i * 4 + best], key = `${b},${Math.round(a.x / cell)},${Math.round(a.y / cell)},${Math.round(a.z / cell)}`; if (seen.has(key)) continue; seen.add(key); pts[b].push(a.clone()); }
  // fingers, toes and spikes stay with what they grow from
  const into = Array.from({ length: B }, (_, i) => i), depth = up.map((_, i) => { let d = 0; for (let p = up[i]; p >= 0; p = up[p]) d++; return d; }), order = [...depth.keys()].sort((x, y) => depth[y] - depth[x]);
  const reach = (b) => pts[b].reduce((m, p) => Math.max(m, p.distanceTo(at[b])), 0);
  for (const b of order) { if (up[b] < 0) continue; if (keep?.test(src.bones[b].name) || (pts[b].length > 5 && reach(b) > small * H)) continue; pts[up[b]].push(...pts[b]); pts[b] = []; into[b] = up[b]; }
  // two bones that turn about the same place (a thigh and its twist) are one piece
  for (const b of depth.keys()) { if (into[b] !== b) continue; for (let c = 0; c < b; c++) if (into[c] === c && up[c] === up[b] && up[b] >= 0 && at[c].distanceTo(at[b]) < 0.012 * H) { pts[c].push(...pts[b]); pts[b] = []; into[b] = c; break; } }
  const root = (b) => { while (into[b] !== b) b = into[b]; return b; };
  const live = [...depth.keys()].filter((b) => into[b] === b && pts[b].length > 3).sort((x, y) => depth[x] - depth[y]), id = new Map(live.map((b, i) => [b, i]));
  const G = live.map((b) => { const P = pts[b], c = P.reduce((s, p) => s.add(p), new V3()).divideScalar(P.length); let up1 = up[b]; while (up1 >= 0 && !id.has(root(up1))) up1 = up[root(up1)]; return { b, name: src.bones[b].name, P, c, up: up1 >= 0 ? id.get(root(up1)) : -1, joint: at[b].clone() }; });
  const all = G.map((g) => g.P.length + G.filter((o) => { for (let u = o.up; u >= 0; u = G[u].up) if (G[u] === g) return true; return false; }).reduce((s, o) => s + o.P.length, 0)), main = all.indexOf(Math.max(...G.map((g, i) => (g.up < 0 ? all[i] : 0))));
  G.forEach((g, i) => { if (g.up >= 0 || i === main) return; let bd = 1e9; const mine = (o) => { for (let u = o; u; u = G[u.up]) if (u === g) return true; return false; }; G.forEach((o, j) => { if (mine(o)) return; for (const p of o.P) { const d = p.distanceTo(g.joint); if (d < bd) { bd = d; g.up = j; } } }); }); // feet that were driven from outside hang on the shin
  for (const g of G) { // its box along its own axes
    const C = [0, 0, 0, 0, 0, 0]; for (const p of g.P) { const x = p.x - g.c.x, y = p.y - g.c.y, z = p.z - g.c.z; C[0] += x * x; C[1] += y * y; C[2] += z * z; C[3] += x * y; C[4] += x * z; C[5] += y * z; }
    const e = new V3(1, 0.7, 0.3).normalize(), t = new V3(); for (let i = 0; i < 40; i++) { t.set(C[0] * e.x + C[3] * e.y + C[4] * e.z, C[3] * e.x + C[1] * e.y + C[5] * e.z, C[4] * e.x + C[5] * e.y + C[2] * e.z); if (t.lengthSq() < 1e-12) break; e.copy(t.normalize()); }
    let lo = 1e9, hi = -1e9; const rr = []; for (const p of g.P) { t.subVectors(p, g.c); const s = t.dot(e); lo = Math.min(lo, s); hi = Math.max(hi, s); rr.push(Math.sqrt(Math.max(0, t.lengthSq() - s * s))); } rr.sort((x, y) => x - y); g.axis = e; g.lo = lo; g.hi = hi; g.rad = Math.max(0.012 * H, rr[Math.floor(rr.length * 0.6)]); g.len = hi - lo; g.vol = Math.PI * g.rad ** 2 * g.len;
  }
  const top = Math.max(...G.map((g) => g.vol)); for (const g of G) g.mass = Math.max(g.vol, top * 0.035);
  const own = src.bones.map((_, b) => { let r = root(b); while (r >= 0 && !id.has(r)) r = up[r] >= 0 ? root(up[r]) : -1; return r >= 0 ? id.get(r) : 0; });
  return { G, own };
}

const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new Q4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Rotation of q as an axis times an angle. */
const vec = (q, o) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z), a = 2 * Math.atan2(l, Math.abs(q.w)); return o.set(q.x, q.y, q.z).multiplyScalar(l > 1e-9 ? (s * a) / l : 0); };

/** Lets go of the body. Returns frames of one Matrix4 per bone. push: which way it topples [x, z], how fast, and a twist. */
export function limp(src, M0, at, H, { secs = 2.2, fps = 16, dir = [0, -1], lean = 1.4, spin = 0.4, tone = 0.3, trunk = 24, limb = 62, side = 16, trunks = /spine|hips|pelvis|torso|chest|neck|hub|abdomen|bone0/i, keep = null, small, log = null } = {}) {
  const { G, own } = pieces(src, M0, at, H, { keep, ...(small ? { small } : {}) }), floor = -0.012 * H, low = Math.min(...G.flatMap((g) => g.P.map((p) => p.y))), dy = floor - low, dirs = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) dirs.push(new V3(x, y, z).normalize());
  const total = G.reduce((s, g) => s + g.mass, 0), axis = new V3(dir[1], 0, -dir[0]);
  for (const g of G) {
    g.x = g.c.clone(); g.x.y += dy; g.q = new Q4(); g.xp = new V3(); g.qp = new Q4(); g.im = total / g.mass; const L2 = Math.max(g.len, g.rad * 2) ** 2, r2 = g.rad ** 2; g.ip = g.im / ((3 * r2 + L2) / 12); g.ia = Math.min(g.im / (r2 / 2), g.ip * 2.5); g.e = g.axis.clone();
    g.pts = [...new Set(dirs.map((d) => g.P.reduce((b, p) => (p.dot(d) > b.dot(d) ? p : b), g.P[0])))].map((p) => p.clone().sub(g.c)); g.v = new V3().crossVectors(_a.copy(axis).multiplyScalar(lean).add(_b.set(0, spin, 0)), _c.copy(g.x)); g.w = axis.clone().multiplyScalar(lean); g.w.y += spin;
    if (g.up < 0) continue; const p = G[g.up]; g.jp = g.joint.clone().sub(p.c); g.jc = g.joint.clone().sub(g.c); g.core = trunks.test(g.name) && trunks.test(p.name);
    // knees and elbows: the way they are bent already is the way they fold
    if (!g.core && p.up >= 0 && !trunks.test(p.name)) { const u = _a.subVectors(g.joint, p.joint).normalize(), w = _b.subVectors(g.c, g.joint).normalize(), bend = Math.acos(clamp(u.dot(w), -1, 1)); if (bend > 0.12) { g.hinge = new V3().crossVectors(u, w).normalize(); g.lo2 = -Math.max(0, bend - 0.1); g.hi2 = Math.min(limb / 57.3, 2.4 - bend); } }
  }
  const pairs = []; const ends = (g, A, B) => { A.copy(g.e).multiplyScalar(g.lo + g.rad * 0.8).add(g.x); B.copy(g.e).multiplyScalar(Math.max(g.lo + g.rad, g.hi - g.rad * 0.8)).add(g.x); };
  const A0 = new V3(), A1 = new V3(), B0 = new V3(), B1 = new V3(), near = (g, h) => { ends(g, A0, A1); ends(h, B0, B1); const u = _a.subVectors(A1, A0), v = _b.subVectors(B1, B0), w = _c.subVectors(A0, B0), a = u.dot(u), b = u.dot(v), c = v.dot(v), d = u.dot(w), e = v.dot(w), D = a * c - b * b; let s = D > 1e-9 ? clamp((b * e - c * d) / D, 0, 1) : 0; let t = c > 1e-9 ? clamp((b * s + e) / c, 0, 1) : 0; s = a > 1e-9 ? clamp((b * t - d) / a, 0, 1) : 0; A0.addScaledVector(u, s); B0.addScaledVector(v, t); return A0.distanceTo(B0); };
  G.forEach((g, i) => { for (let j = 0; j < i; j++) { const h = G[j]; if (g.up === j || h.up === i || (g.up === h.up && g.up >= 0)) continue; const r = Math.min((g.rad + h.rad) * 0.85, near(g, h) * 0.95); if (r > 0.01 * H) pairs.push([g, h, r]); } });
  const inv = (g, v, o) => { const k = v.dot(g.e); return o.copy(v).multiplyScalar(g.ip).addScaledVector(g.e, k * (g.ia - g.ip)); };
  const turnBy = (g, v, k) => { _q.set(v.x * 0.5 * k, v.y * 0.5 * k, v.z * 0.5 * k, 0).multiply(g.q); g.q.set(g.q.x + _q.x, g.q.y + _q.y, g.q.z + _q.z, g.q.w + _q.w).normalize(); g.e.copy(g.axis).applyQuaternion(g.q); };
  const rn = new V3(), iv = new V3(), weight = (g, r, n) => { rn.crossVectors(r, n); return g.im + rn.dot(inv(g, rn, iv)); }, shove = (g, r, n, k) => { g.x.addScaledVector(n, k * g.im); rn.crossVectors(r, n); turnBy(g, inv(g, rn, iv), k); };
  const r1 = new V3(), r2 = new V3(), n = new V3(), up = new V3(0, 1, 0), rv = new V3(), tg = new V3(), t2 = new V3(), rel = new Q4(), cj = new Q4(), old = new V3();
  const SUB = 36, h = 1 / fps / SUB, frames = [], total_f = Math.round(secs * fps) + 1; let rest = 0;
  for (let f = 0; f < total_f; f++) {
    frames.push(own.map((i, b) => { const g = G[i], m = new M4().compose(g.x, g.q, _d.set(1, 1, 1)).multiply(new M4().makeTranslation(-g.c.x, -g.c.y, -g.c.z)); return m.multiply(M0[b]); }));
    if (f === total_f - 1) break; const T = f / fps, soft = Math.min(1, 0.12 + 0.88 * clamp((T - tone * 0.3) / tone, 0, 1)), late = clamp((T / secs - 0.55) / 0.4, 0, 1), dw = Math.exp(-(1.2 + late * 14) * h), dv = Math.exp(-(0.15 + late * 6) * h);
    for (let q = 0; q < SUB; q++) {
      for (const g of G) { g.v.y -= 9.81 * h; g.xp.copy(g.x); g.qp.copy(g.q); g.x.addScaledVector(g.v, h); turnBy(g, g.w, h); }
      for (const g of G) { if (g.up < 0) continue; const p = G[g.up];
        cj.copy(p.q).invert(); rel.copy(cj).multiply(g.q); vec(rel, rv); tg.copy(rv); // how far it has turned from where it was, seen from the piece it hangs on
        if (g.hinge) { const a = rv.dot(g.hinge), k = clamp(a, g.lo2 * soft, g.hi2 * soft); tg.addScaledVector(g.hinge, -a); const m = (side / 57.3) * soft, l = tg.length(); if (l > m) tg.multiplyScalar(m / l); tg.addScaledVector(g.hinge, k); } else { const m = ((g.core ? trunk : limb * 0.9) / 57.3) * soft, l = tg.length(); if (l > m) tg.multiplyScalar(m / l); }
        rv.sub(tg); const ang = rv.length(); if (ang > 1e-5) { rv.divideScalar(ang).applyQuaternion(p.q); const wa = rv.dot(inv(p, rv, iv)), wb = rv.dot(inv(g, rv, iv)), k = (ang * 0.5) / (wa + wb); turnBy(p, inv(p, rv, iv), k); turnBy(g, inv(g, rv, iv), -k); }
        r1.copy(g.jp).applyQuaternion(p.q); r2.copy(g.jc).applyQuaternion(g.q); n.copy(p.x).add(r1).sub(g.x).sub(r2); const c = n.length(); if (c > 1e-7) { n.divideScalar(c); const k = c / (weight(p, r1, n) + weight(g, r2, n)); shove(p, r1, n, -k); shove(g, r2, n, k); } }
      for (const [g, o, r] of pairs) { if (g.x.distanceTo(o.x) > (g.len + o.len) * 0.6 + r) continue; const d = near(g, o); if (d >= r || d < 1e-6) continue; n.subVectors(A0, B0).divideScalar(d); r1.subVectors(A0, g.x); r2.subVectors(B0, o.x); const k = ((r - d) * 0.3) / (weight(g, r1, n) + weight(o, r2, n)); shove(g, r1, n, k); shove(o, r2, n, -k); }
      for (const g of G) { if (g.x.y > floor + g.len + g.rad) continue; for (const p of g.pts) { r1.copy(p).applyQuaternion(g.q); const y = g.x.y + r1.y - floor; if (y >= 0) continue; const k = -y / weight(g, r1, up); shove(g, r1, up, k);
        r1.copy(p).applyQuaternion(g.q); old.copy(p).applyQuaternion(g.qp).add(g.xp); t2.copy(g.x).add(r1).sub(old); t2.y = 0; const l = t2.length(); if (l > 1e-8) { t2.divideScalar(l); const kt = Math.min(l / weight(g, r1, t2), 0.9 * k); shove(g, r1, t2, -kt); } } }
      for (const g of G) { g.v.subVectors(g.x, g.xp).divideScalar(h).multiplyScalar(dv); rel.copy(g.qp).invert(); rel.premultiply(g.q); vec(rel, g.w).divideScalar(h).multiplyScalar(dw); if (g.v.length() > 12) g.v.setLength(12); if (g.w.length() > 14) g.w.setLength(14); }
      for (const g of G) { if (g.up < 0) continue; const p = G[g.up], k = Math.min(0.5, (2.5 + late * 20) * h), ma = p.mass / (p.mass + g.mass); rv.subVectors(g.w, p.w).multiplyScalar(k); g.w.addScaledVector(rv, -ma); p.w.addScaledVector(rv, 1 - ma); }
    }
    rest = Math.max(...G.map((g) => g.v.length()));
  }
  // whatever still trembles at the end is eased into the pose it trembles about
  const N = frames.length, still = frames[N - 1].map((_, b) => { const e = new Array(16).fill(0); for (let k = 1; k <= 4; k++) frames[N - k][b].elements.forEach((x, i) => { e[i] += x / 4; }); return e; }), from = Math.floor(N * 0.72); for (let f = from; f < N; f++) { let k = (f - from) / (N - 1 - from); k = k * k * (3 - 2 * k); frames[f].forEach((m, b) => { for (let i = 0; i < 16; i++) m.elements[i] += (still[b][i] - m.elements[i]) * k; }); }
  if (log) log(`${G.length} pieces, at rest to ${rest.toFixed(3)} m/s, middle at ${(G.reduce((s, g) => s + g.x.y * g.mass, 0) / total).toFixed(2)} m of ${H}`);
  return { frames, fps };
}
