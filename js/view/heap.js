// How broken things come to rest. Nothing hangs in the air: every board and every stone sinks until three points hold it up, with its
// weight between them. Those points lie on the ground, or on what came down before it.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), turn = new THREE.Quaternion();

/** A thing that can lie about: `pts` are the places where it may touch something, `faces` the planes around it ([x, y, z, distance]), both seen from its middle. */
const thing = (pts, faces) => ({ pts, faces, r: Math.max(...pts.map((p) => Math.hypot(...p))), low: Math.min(...pts.map((p) => -p[1])) });
/** A board or a beam, `w` long, `h` thick and `d` wide. It may lie across anything, so it is felt all along. */
export function board(w, h, d, step = 0.1) {
  const pts = [], cut = (l, t) => Math.max(1, Math.min(24, Math.ceil(l / t))), A = cut(w, step), B = cut(h, Math.max(0.25, step)), C = cut(d, Math.max(0.25, step)); for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) for (let k = 0; k <= C; k++) if (!(i % A) || !(j % B) || !(k % C)) pts.push([(i / A - 0.5) * w, (j / B - 0.5) * h, (k / C - 0.5) * d]);
  return thing(pts, [[1, 0, 0, w / 2], [-1, 0, 0, w / 2], [0, 1, 0, h / 2], [0, -1, 0, h / 2], [0, 0, 1, d / 2], [0, 0, -1, d / 2]]);
}
/** A stone with these corners, flat [x, y, z, x, y, z...]. */
export function stone(P) {
  const pts = [...new Map(Array.from({ length: P.length / 3 }, (_, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]).map((p) => [p.map((x) => x.toFixed(4)).join(), p])).values()], faces = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), N = pts.length;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (let k = j + 1; k < N; k++) {
    a.set(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1], pts[j][2] - pts[i][2]); b.set(pts[k][0] - pts[i][0], pts[k][1] - pts[i][1], pts[k][2] - pts[i][2]); a.cross(b); const l = a.length(); if (l < 1e-9) continue; a.divideScalar(l); let d = a.x * pts[i][0] + a.y * pts[i][1] + a.z * pts[i][2]; if (d < 0) { a.negate(); d = -d; }
    if (pts.every((p) => a.x * p[0] + a.y * p[1] + a.z * p[2] < d + 1e-5)) faces.set([a.x, a.y, a.z].map((x) => x.toFixed(2)).join(), [a.x, a.y, a.z, d]);
  }
  return thing(pts, [...faces.values()]);
}

/** Where the middle (0, 0) of a triangle of points lies in it: three shares, all above zero inside. */
const shares = (A, B, C) => { const s = B[0] * C[1] - C[0] * B[1], t = C[0] * A[1] - A[0] * C[1], u = A[0] * B[1] - B[0] * A[1], w = s + t + u; return Math.abs(w) < 1e-10 ? null : [s / w, t / w, u / w]; };
/** The lowest plane y = c + a x + b z that none of the points [x, z, y] sticks out of, lowest at the middle: [c, a, b]. Three of them hold it up, and the middle lies between those three. */
export function prop(L) {
  let T = [[0, 40, -400], [-35, -20, -400], [35, -20, -400]], P = [-400, 0, 0]; for (let k = 0; k < 60; k++) {
    let far = 1e-6, at = null; for (const p of L) { const d = p[2] - P[0] - P[1] * p[0] - P[2] * p[1]; if (d > far) { far = d; at = p; } } if (!at) break;
    let best = null, in_ = -1e9; for (let i = 0; i < 3; i++) { const t = [at, T[(i + 1) % 3], T[(i + 2) % 3]], s = shares(...t); if (s && Math.min(...s) > in_) { in_ = Math.min(...s); best = t; } } if (!best) break; T = best;
    const [A, B, C] = T, x1 = B[0] - A[0], z1 = B[1] - A[1], y1 = B[2] - A[2], x2 = C[0] - A[0], z2 = C[1] - A[1], y2 = C[2] - A[2], D = x1 * z2 - x2 * z1, a = (y1 * z2 - y2 * z1) / D, b = (x1 * y2 - x2 * y1) / D; P = [A[2] - a * A[0] - b * A[1], a, b];
  }
  return P;
}

/** Do these points [x, z] lie all round the middle? How far the nearest line between two of them is from it, or 0. */
const around = (L) => { let least = 9; for (let i = 0; i < 24; i++) { const s = Math.sin(i * Math.PI / 12), c = Math.cos(i * Math.PI / 12); least = Math.min(least, Math.max(-9, ...L.map(([x, z]) => x * s + z * c))); } return Math.max(0, least); };

/** What lies on a piece of ground. `ground(x, z)`: how high it is there. */
export class Pile {
  constructor(ground) { this.ground = ground; this.on = []; }
  /** How high it is at a place, with everything that lies there already. */
  top(x, z, on = this.on) {
    let h = this.ground(x, z); for (const p of on) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > p.r * p.r || p.y + p.r < h) continue; let lo = -1e9, hi = 1e9; for (const f of p.faces) { const e = f[3] - f[0] * dx - f[2] * dz; if (f[1] > 1e-5) hi = Math.min(hi, e / f[1]); else if (f[1] < -1e-5) lo = Math.max(lo, e / f[1]); else if (e < 0) { hi = -1e9; break; } } if (hi >= lo && p.y + hi > h) h = p.y + hi; } return h;
  }
  /** How a thing comes to lie at (x, z) when it is let down there turned like `q0`, `s` times its size: its middle, its turn, how far its own upright leans, and how firmly it lies (`hold`: metres from under its middle to the nearest line between what it lies on. The less, the sooner it would topple; at 0 it does). */
  fit(what, x, z, q0, s = 1) {
    const R = what.r * s, on = this.on.filter((p) => Math.hypot(p.x - x, p.z - z) < p.r + R), Q = new THREE.Quaternion().copy(q0), L = what.pts.map(() => [0, 0, 0]); let y = 0; const feel = () => { what.pts.forEach((p, i) => { v.set(p[0] * s, p[1] * s, p[2] * s).applyQuaternion(Q); const l = L[i]; l[0] = v.x; l[1] = v.z; l[2] = this.top(x + v.x, z + v.z, on) - v.y; }); };
    for (let k = 0; ; k++) { // it tips over towards where nothing holds it, and again, until it is held all round
      feel(); const [c, a, b] = prop(L), g = Math.hypot(a, b); y = c; if (g < 0.004) break; if (k === 18) { y = Math.max(...L.map((l) => l[2])); break; } // it lies on the very edge of something, between two of the places where it is felt
      const t = k < 7 ? 1 : 0.7 ** (k - 6); n.set(-a * t, 1, -b * t).normalize(); Q.premultiply(turn.setFromUnitVectors(UP, n)).normalize();
    }
    const hold = around(L.filter((l) => y - l[2] < Math.min(0.025, R * 0.09))); return { x, y, z, q: Q, hold, lean: Math.acos(Math.min(1, Math.abs(v.copy(UP).applyQuaternion(Q).y))) };
  }
  /** It stays there, and the next ones lie on it. */
  add(what, p, s = 1) { this.on.push({ x: p.x, y: p.y, z: p.z, r: what.r * s, faces: what.faces.map(([a, b, c, d]) => { v.set(a, b, c).applyQuaternion(p.q); return [v.x, v.y, v.z, d * s]; }) }); return p; }
}
/** The same turn, but lying on the nearer of its two broad sides. */
export const broad = (q0, out = new THREE.Quaternion()) => { v.copy(UP).applyQuaternion(q0); n.set(0, v.y < 0 ? -1 : 1, 0); return out.copy(q0).premultiply(q.setFromUnitVectors(v, n)); };
/** The ground that a shape makes: its highest surface at every place, or `low` beside it. `P`: corners [x, y, z...], `I`: its triangles. */
export function relief(P, I, low = 0) {
  const cells = new Map(), key = (i, j) => i * 4096 + j; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], X = [P[a], P[b], P[c]], Z = [P[a + 2], P[b + 2], P[c + 2]], D = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]); if (Math.abs(D) < 1e-9) continue; for (let i = Math.floor(Math.min(...X)); i <= Math.max(...X); i++) for (let j = Math.floor(Math.min(...Z)); j <= Math.max(...Z); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([X, Z, [P[a + 1], P[b + 1], P[c + 1]], D]); } }
  return (x, z) => { let h = low; for (const [X, Z, Y, D] of cells.get(key(Math.floor(x), Math.floor(z))) || []) { const u = ((Z[1] - Z[2]) * (x - X[2]) + (X[2] - X[1]) * (z - Z[2])) / D, w = ((Z[2] - Z[0]) * (x - X[2]) + (X[0] - X[2]) * (z - Z[2])) / D; if (u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6) h = Math.max(h, u * Y[0] + w * Y[1] + (1 - u - w) * Y[2]); } return h; };
}
