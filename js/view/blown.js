// What an explosion does to the bodies in it. The rules only say who was killed by what and how near he stood; here he is thrown
// off his feet, turns over in the air and lies where he comes down, or, right on top of a shell, comes apart.
import * as THREE from 'three';

const G = 13, R = Math.random, V = () => new THREE.Vector3(), a = V(), b = V(), n = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const half = (h) => { const e = (h >> 10) & 31, f = h & 1023, s = h & 32768 ? -1 : 1; return e ? s * 2 ** (e - 15) * (1 + f / 1024) : s * 2 ** -14 * (f / 1024); };
/** A turn as axis times angle, the way the shader wants it. */
export function spinOf(k, out) { const s = k.w < 0 ? -1 : 1, l = Math.hypot(k.x, k.y, k.z); if (l < 1e-6) return out.set(0, 0, 0); return out.set(k.x, k.y, k.z).multiplyScalar((s * 2 * Math.atan2(l, s * k.w)) / l); }
const ground = (map, x, z) => Math.max(map.height(x, z), -1.2);
const normal = (map, x, z) => n.set(map.height(x - 0.4, z) - map.height(x + 0.4, z), 0.8, map.height(x, z - 0.4) - map.height(x, z + 0.4)).normalize();

const WAYS = [...Array(24)].map((_, i) => { const y = (i + 0.5) / 24, r = Math.sqrt(1 - y * y), f = i * 2.39996; return new THREE.Vector3(Math.cos(f) * r, y, Math.sin(f) * r); });
/** Every piece of a body in the pose of one row: its middle, the side it lies on and its outermost corners, in metres. */
export function cut(crowd, row) {
  const M = crowd.meta, l = M.lods[M.lods.length - 1], w = M.bones * 12, A = M.anim, lo = M.bbox[0], hi = M.bbox[1], P = crowd.parts.up.map(() => []), B = new Map(), at = row * w;
  const bone = (i) => { let m = B.get(i); if (!m) { m = new Float32Array(12); for (let k = 0; k < 12; k++) m[k] = half(A[at + i * 12 + k]); B.set(i, m); } return m; };
  for (let i = 0; i < l.count; i += l.count > 500 ? 2 : 1) {
    const x = (l.pos[i * 4] / 65535) * (hi[0] - lo[0]) + lo[0], y = (l.pos[i * 4 + 1] / 65535) * (hi[1] - lo[1]) + lo[1], z = (l.pos[i * 4 + 2] / 65535) * (hi[2] - lo[2]) + lo[2]; let X = 0, Y = 0, Z = 0;
    for (let k = 0; k < 4; k++) { const v = l.sw[i * 4 + k] / 255; if (v < 0.004) continue; const m = bone(l.si[i * 4 + k]); X += v * (m[0] * x + m[1] * y + m[2] * z + m[3]); Y += v * (m[4] * x + m[5] * y + m[6] * z + m[7]); Z += v * (m[8] * x + m[9] * y + m[10] * z + m[11]); }
    P[l.mat4[i * 4 + 3]]?.push(new THREE.Vector3(X, Y, Z));
  }
  return P.map((L) => {
    if (L.length < 4) return null; const c = V(); for (const p of L) c.add(p); c.multiplyScalar(1 / L.length); for (const p of L) p.sub(c); // it can lie on any of these corners, and it comes to lie on its flat side
    const rim = new Set(), flat = V(); let thin = 1e9; for (const d of WAYS) { let hi = -9, lo = 9, top = null, low = null; for (const p of L) { const e = p.x * d.x + p.y * d.y + p.z * d.z; if (e > hi) { hi = e; top = p; } if (e < lo) { lo = e; low = p; } } rim.add(top).add(low); if (hi - lo < thin) { thin = hi - lo; flat.copy(d); } } return { c, flat, rim: [...rim] };
  });
}

/** Throws a dead body away from an explosion {x, z, r, near: 0..1}. `wall(x0, y0, z0, x1, y1, z1)` says how far along the way something solid stands; `off([x, z, ...])` how far he has to be moved so as not to lie in the sea wall. */
export function toss(m, e, map, { wall = null, off = null, turns = true, lying = false } = {}) {
  let dx = m.x - e.x, dz = m.z - e.z; const l = Math.hypot(dx, dz); if (l < 0.25) { const f = R() * 6.28; dx = Math.sin(f); dz = Math.cos(f); } else { dx /= l; dz /= l; } const f = (R() - 0.5) * 0.7, c = Math.cos(f), s = Math.sin(f); [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
  const heavy = Math.min(1, 0.52 / m.r), k = Math.min(1.35, Math.max(0.75, e.r / 5.5)) * heavy * (lying ? 0.7 : 1), up = (3.4 + 4.6 * e.near) * k * (0.85 + R() * 0.3), out = (2.4 + 5.2 * e.near) * k * (0.8 + R() * 0.4), y0 = (m.lie ?? m.y) + (m.air || 0);
  const fall = (o) => { let t = 0, y = y0; for (; t < 6; t += 0.02) { y = y0 + up * t - (G * t * t) / 2; if (t > 0.05 && y <= ground(map, m.x + dx * o * t, m.z + dz * o * t)) break; } return t; };
  let v = out, T = fall(v); if (wall) { const w = wall(m.x, y0 + 1, m.z, m.x + dx * v * T, y0 + 1, m.z + dz * v * T); if (w < 1.05) { v *= Math.max(0, w - 0.12); T = fall(v); } } // a house stops him
  let x1 = m.x + dx * v * T, z1 = m.z + dz * v * T, vx = dx * v, vz = dz * v; const o = off?.([x1, z1, x1 + 0.3, z1, x1 - 0.3, z1]); if (o) { x1 += o[0]; z1 += o[1]; vx = (x1 - m.x) / T; vz = (z1 - m.z) / T; } const side = R() < 0.72 ? 1 : -1, j = (R() - 0.5) * 0.9; // mostly over backwards, never quite straight
  m.fling = { t: 0, T: Math.max(0.12, T), x: m.x, y: y0, z: m.z, vx, vy: up, vz, x1, z1, y1: ground(map, x1, z1), axis: new THREE.Vector3(dz * side + dx * j, 0, -dx * side + dz * j).normalize(), turn: turns ? 6.283 * (T > 1.35 && R() < 0.4 ? 2 : 1) : 0, lying }; m.air = 0; m.hopY = 0;
}

/** Tears it apart where it stands. `row` is the pose it dies in. */
export function burst(m, e, crowd, row) {
  const S = m.scale, sy = Math.sin(m.yaw), cy = Math.cos(m.yaw), y0 = m.y + (m.air || 0), k = Math.min(1.3, Math.max(0.8, e.r / 5.5)); m.air = 0; m.bits = [];
  cut(crowd, row).forEach((p, i) => {
    if (!p) return; const x = m.x + (p.c.x * cy + p.c.z * sy) * S, y = y0 + p.c.y * S, z = m.z + (-p.c.x * sy + p.c.z * cy) * S; let dx = x - e.x, dz = z - e.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const f = R() * 6.28, w = 1.5 + R() * 3, h = (2.2 + R() * 4.6) * k, o = (3 + R() * 5) * k, big = i < 2 ? 0.62 : 1;
    m.bits.push({ i, p, row, x, y, z, vx: (dx * o + Math.cos(f) * w) * big, vy: h * big + 1, vz: (dz * o + Math.sin(f) * w) * big, q: new THREE.Quaternion().setFromAxisAngle(UP, m.yaw), w: V().set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar((5 + R() * 9) * big), hits: 0, rest: 0 });
  });
}

/** Moves one piece on. `sill(x, z)`: how high the sea wall stands there; a piece may come to lie on top of it. Returns 'hit' when it strikes the ground, 'still' when it has just come to lie. */
export function fly(o, S, map, dt, sill = () => 0) {
  if (o.rest === 2 || !dt) return ''; const bed = (x, z) => ground(map, x, z) + sill(x, z); let say = ''; const low = () => { let y = 0; for (const p of o.p.rim) y = Math.min(y, a.copy(p).applyQuaternion(o.q).y); return -y * S; };
  if (!o.rest) {
    o.vy -= G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (sill(o.x, o.z) > 0.2 && o.y < bed(o.x, o.z) - 0.25) { o.x -= o.vx * dt; o.z -= o.vz * dt; o.vx *= -0.3; o.vz *= 0.5; } /* it strikes the side of the wall */ const w = o.w.length(); if (w > 1e-3) o.q.premultiply(q.setFromAxisAngle(a.copy(o.w).divideScalar(w), w * dt)); const g = bed(o.x, o.z), h = low();
    if (o.y < g + h) { o.y = g + h; if (o.vy < -1) say = 'hit'; o.vy *= -0.24; o.vx *= 0.5; o.vz *= 0.5; o.w.multiplyScalar(0.5); if (++o.hits > 2 || o.vy < 0.7) { o.rest = 1; o.t = 0; } } return say;
  }
  o.t += dt; const s = Math.exp(-dt * 7); o.x += o.vx * dt; o.z += o.vz * dt; o.vx *= s; o.vz *= s; const N = normal(map, o.x, o.z); // and now it falls over onto its flat side
  a.copy(o.p.flat).applyQuaternion(o.q); if (a.dot(N) < 0) a.negate(); q2.setFromUnitVectors(a, N); q.identity().slerp(q2, Math.min(1, dt * 8)); o.q.premultiply(q);
  const y = bed(o.x, o.z) + low() - 0.02, d = y - o.y; o.y += d > 0 ? d : Math.max(d, -4 * dt); if (o.t > 0.9) { o.rest = 2; say = 'still'; } return say;
}

/** Where a thrown body is now: fills `o` with its place and its turn, and gives how far along its way it is (1 and more: it has landed). */
export function along(f, map, dt, o) {
  f.t += dt; const u = f.t / f.T, t = Math.min(f.t, f.T); o.x = f.x + f.vx * t; o.z = f.z + f.vz * t; o.y = Math.max(f.y + f.vy * t - (G * t * t) / 2, u > 0.5 ? ground(map, o.x, o.z) : -99); const N = normal(map, f.x1, f.z1);
  q.setFromAxisAngle(f.axis, f.turn * Math.min(1, u)); q2.setFromUnitVectors(UP, N); q2.slerp(a4, 1 - Math.min(1, u)); q.premultiply(q2); spinOf(q, o.spin); return u;
}
const a4 = new THREE.Quaternion();
