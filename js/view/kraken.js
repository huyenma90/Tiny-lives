// The arms of the giant octopus as they are drawn. Each is one model, threaded on a line of points from its foot to its tip like the sand worm. This works
// out the lines: an arm walks on the ground, rears up and aims, strikes, winds itself round a man or a tank, or lies there when it has been shot off.
import { clamp, lerp, smooth, angDiff } from '../sim/util.js';
import { ARM, ROOTS } from '../sim/kraken.js';

/** Points on a line, how long an arm is as it was made, and how far apart the points are then. An arm stretches: the points move apart. */
export const N = 81, LONG = 14, STEP = LONG / (N - 1);
/** How thick it is at a share of its length. */
const thick = (u) => 0.62 * (0.93 * (1 - u) ** 0.85 + 0.07);
const P = new Float32Array(600), B = new Float32Array(600), L = new Float32Array(200); let n = 0;
const add = (x, y, z, bx, by, bz) => { if (n >= 200) return; const i = n * 3; P[i] = x; P[i + 1] = y; P[i + 2] = z; B[i] = bx; B[i + 1] = by; B[i + 2] = bz; n++; };
/** A piece of curve from a to b that leaves along p and comes in along q; the back turns from u to v. */
function bow(a, p, b, q, u, v, m, skip = 0) { for (let i = skip; i <= m; i++) { const t = i / m, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2; add(a[0] * h0 + p[0] * h1 + b[0] * h2 + q[0] * h3, a[1] * h0 + p[1] * h1 + b[1] * h2 + q[1] * h3, a[2] * h0 + p[2] * h1 + b[2] * h2 + q[2] * h3, lerp(u[0], v[0], t), lerp(u[1], v[1], t), lerp(u[2], v[2], t)); } }

/** Spreads N points evenly over what has been drawn and writes them to one row: place, and the way the back looks, packed into one number. */
function spread(data, row, ease = 1) {
  let l = 0; L[0] = 0; for (let i = 1; i < n; i++) { const a = i * 3, b = a - 3; l += Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); L[i] = l; } let j = 0; let px = 0, py = 1, pz = 0;
  for (let i = 0; i < N; i++) {
    const d = (i / (N - 1)) * l; while (j < n - 2 && L[j + 1] < d) j++; const k = clamp((d - L[j]) / (L[j + 1] - L[j] || 1)), a = j * 3, b = a + 3, o = (row * N + i) * 4; const x = lerp(P[a], P[b], k), y = lerp(P[a + 1], P[b + 1], k), z = lerp(P[a + 2], P[b + 2], k);
    if (ease < 1 && data[o + 3] !== 0) { data[o] = lerp(data[o], x, ease); data[o + 1] = lerp(data[o + 1], y, ease); data[o + 2] = lerp(data[o + 2], z, ease); } else { data[o] = x; data[o + 1] = y; data[o + 2] = z; }
    const tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], tl = Math.hypot(tx, ty, tz) || 1; let ux = lerp(B[a], B[b], k), uy = lerp(B[a + 1], B[b + 1], k), uz = lerp(B[a + 2], B[b + 2], k); const q = (ux * tx + uy * ty + uz * tz) / (tl * tl); ux -= tx * q; uy -= ty * q; uz -= tz * q; let ul = Math.hypot(ux, uy, uz); if (ul < 0.08) { const r = (px * tx + py * ty + pz * tz) / (tl * tl); ux = px - tx * r; uy = py - ty * r; uz = pz - tz * r; ul = Math.hypot(ux, uy, uz) || 1; } ux /= ul; uy /= ul; uz /= ul; px = ux; py = uy; pz = uz;
    data[o + 3] = pack(ux, uy, uz);
  }
}
/** A direction in one number: folded onto a square, eleven bits each way. */
export function pack(x, y, z) { const s = Math.abs(x) + Math.abs(y) + Math.abs(z); let a = x / s, b = z / s; if (y < 0) { const q = a; a = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(q)) * (b < 0 ? -1 : 1); } return Math.round((a + 1) * 1023.5) * 2048 + Math.round((b + 1) * 1023.5); }

const at = (m, k) => { const x = lerp(m.px ?? m.x, m.x, k), z = lerp(m.pz ?? m.z, m.z, k), y = lerp(m.py ?? m.y, m.y, k), w = m.pyaw == null ? m.yaw : m.pyaw + angDiff(m.pyaw, m.yaw) * k; return [x, y, z, w]; };
const R = [0, 0, 0], V = [0, 0, 0], UP = [0, 1, 0];
/** Winds round an upright man, from the top downwards. */
function roundMan(x, y, z, a0, r, turns, top, low, m) { for (let i = 1; i <= m; i++) { const t = i / m, a = a0 + t * turns * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), q = r * (1 - 0.18 * t); add(x + s * q, y + lerp(top, low, t), z + c * q, s, 0.15, c); } }
/** Where on the side of a hull an arm first touches it, as an angle: high up, so that it goes on over the roof. */
const OVER = 0.55;
/** Winds round a vehicle, across it: over the roof and under the belly. `o` tells where along it. */
function roundCar(v, x, y, z, yaw, o, side, grow, map, m) { const hw = v.u.box[0] + 0.42, hh = 1.35, s = Math.sin(yaw), c = Math.cos(yaw); for (let i = 1; i <= m; i++) { const t = (i / m) * grow, a = OVER + t * 1.3 * Math.PI * 2, q = 1 - 0.05 * t, u = Math.cos(a) * hw * q * side, h = Math.sin(a), w = o + t * 0.75; const px = x + c * u + s * w, pz = z - s * u + c * w, py = y + 1.25 + h * hh * (h > 0 ? 1.1 : 1); add(px, Math.max(py, map.height(px, pz) + 0.12), pz, c * Math.cos(a) * side, h, -s * Math.cos(a) * side); } }

/** Where its feet stand while it slithers: an arm holds on to one spot until the body has gone past it, lets go, and is thrown ahead. */
function foot(a, m, x, z, way, map, dt, t) {
  const F = a._foot ||= { x: 0, z: 0, fx: 0, fz: 0, u: 1, set: false }, out = 7.4 + (a.i % 5) * 0.5, lead = clamp((m.speed || 0) * 0.5, 0, 4), wx = x + Math.sin(way) * out + Math.sin(m.yaw) * lead, wz = z + Math.cos(way) * out + Math.cos(m.yaw) * lead;
  if (!F.set) { F.set = true; F.x = F.fx = wx; F.z = F.fz = wz; } const off = Math.hypot(wx - F.x, wz - F.z), free = m.speed > 0.6 ? 3 + (a.i % 3) * 0.9 : 4.5;
  if (F.u >= 1 && off > free) { F.fx = F.x; F.fz = F.z; F.u = 0; } if (F.u < 1) { F.u = Math.min(1, F.u + dt * (m.speed > 2 ? 3.6 : 1.6)); F.x = wx; F.z = wz; } const u = smooth(0, 1, F.u); V[0] = lerp(F.fx, F.x, u) + Math.sin(t * 0.7 + a.i * 2) * 0.25; V[2] = lerp(F.fz, F.z, u) + Math.cos(t * 0.6 + a.i) * 0.25; V[1] = map.height(V[0], V[2]) + Math.sin(u * Math.PI) * 1.9 * (F.u < 1 ? 1 : 0) + 0.16; return F.u < 1 ? Math.sin(u * Math.PI) : 0;
}

/** Writes the line of one arm into row `row`. k: between two steps of the battle, t: the time. */
export function limb(a, map, k, t, dt, data, row) {
  n = 0; const m = a.of, [x, y, z, yaw] = at(m, k), D = ROOTS[a.i], s = Math.sin(yaw), c = Math.cos(yaw), low = m.anim === 'move' && !m.dead ? 0.7 : 0, late = (1 - k) * 0.05; R[0] = x + D[0] * c + D[2] * s; R[1] = y + D[1] - low - (m.dead ? 1.05 * smooth(0, 2, m.animT) : 0); R[2] = z - D[0] * s + D[2] * c; const o = [D[3] * c + D[5] * s, D[4], -D[3] * s + D[5] * c], way = Math.atan2(o[0], o[2]), E = a._e ||= { st: '', at: 0 };
  if (a.dead) return fallen(a, map, dt, data, row, R);
  if (E.st !== a.st) { E.st = a.st; E.at = t; } const since = t - E.at, sw = Math.sin(t * 1.3 + a.i * 1.7), T = a.T;
  if (a.st === 'rest' || !T) {
    const lift = foot(a, m, x, z, way, map, dt, t), dx = V[0] - R[0], dz = V[2] - R[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; bow(R, [o[0] * 4.5, 3 + o[1] * 4, o[2] * 4.5], V, [ux * 6, -2.6 + lift * 2, uz * 6], UP, UP, 14);
    const side = a.i % 2 ? 1 : -1, still = m.speed > 1 ? 0.35 : 1; let h = Math.atan2(ux, uz), px = V[0], pz = V[2], py = V[1]; for (let i = 1; i <= 18; i++) { const q = i / 18; h += side * (0.05 + q * q * 0.42 * still) + Math.sin(t * 1.6 + i * 0.5 + a.i) * 0.045; px += Math.sin(h) * 0.28; pz += Math.cos(h) * 0.28; const g = map.height(px, pz) + thick(0.55 + q * 0.45) * 0.8; py = lerp(Math.max(py - 0.05, g), g, 0.5) + lift * 0.1 * (1 - q); add(px, Math.max(g, py), pz, 0, 1, 0); }
    spread(data, row, since < 0.5 && E.at > 0 ? clamp(dt * 9) : 1); return true;
  }
  const [qx, qy, qz, qw] = a.tk === 's' ? a.spot : at(T, k), car = a.tk === 'v', dx = qx - R[0], dz = qz - R[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, bx = -ux, bz = -uz;
  if (a.st === 'aim') { // it rears up, its tip bent over like a hook, suckers towards the man it has chosen
    const u = smooth(0, 1, (a.t - late) / (ARM.aim * 0.8)), up = 3 + 6.2 * u, f = Math.min(4.6, l * 0.5), top = [R[0] + ux * f + bz * sw * 0.5, R[1] + up, R[2] + uz * f - bx * sw * 0.5]; bow(R, [ux * 5 + o[0] * 2, 5 * u, uz * 5 + o[2] * 2], top, [ux * 1.5, 6 * u, uz * 1.5], UP, [bx, 0.1, bz], 16);
    let h = 1.35, px = 0, py = 0; const r = 0.34; for (let i = 1; i <= 16; i++) { h -= 0.16 + 0.07 * i / 16 + 0.02 * Math.sin(t * 5 + i); px += Math.cos(h) * r; py += Math.sin(h) * r; add(top[0] + ux * px, Math.max(top[1] + py, map.height(top[0], top[2]) + 0.3), top[2] + uz * px, -Math.sin(h) * ux, Math.cos(h), -Math.sin(h) * uz); } spread(data, row, clamp(dt * 10)); return true;
  }
  if (a.st === 'strike' || a.st === 'lie') { // thrown out at full stretch; on a work it stays for a moment where it came down
    const u = a.st === 'lie' ? 1 : clamp((a.t - late) / ARM.strike), e = u * u, S = a.spot, f = [lerp(R[0] + ux * 5, S[0], e), lerp(R[1] + 7, S[1] + (car ? 1.8 : a.tk === 's' ? 0.25 : 1), e), lerp(R[2] + uz * 5, S[2], e)]; bow(R, [ux * 7, 7 * (1 - e * 0.6), uz * 7], f, [ux * 5, -7 * e, uz * 5], UP, [bx * 0.4 * e, 1, bz * 0.4 * e], 24); const sag = a.tk === 's' && T.def.h > 2 ? 0 : 0.5; for (let i = 1; i <= 8; i++) { const q = i / 8; add(f[0] + ux * q * 1.6, Math.max(f[1] - q * e * sag + (1 - e) * q * 0.6, map.height(f[0], f[2]) + 0.15), f[2] + uz * q * 1.6, 0, 1, 0); } spread(data, row, clamp(dt * 26)); return true;
  }
  if (car) { // round the hull, and then up with it
    const g = smooth(0, 1, (a.t - late) / 1.1), C = [...(T.coils || [])], j = Math.max(0, C.indexOf(a)), off = C.length > 1 ? (j / (C.length - 1) - 0.5) * T.u.box[1] * 1.15 : 0, cs = Math.cos(qw), sn = Math.sin(qw), side = (R[0] - qx) * cs - (R[2] - qz) * sn > 0 ? 1 : -1, hw = T.u.box[0] + 0.42, near = Math.cos(OVER), high = Math.sin(OVER), e = [qx + cs * hw * near * side + sn * off, qy + 1.25 + high * 1.485, qz - sn * hw * near * side + cs * off], up = 4 + (T.lifted || 0) * 0.5;
    bow(R, [ux * 5 + o[0] * 2, up * 1.6, uz * 5 + o[2] * 2], e, [cs * side * high * -4.5, near * 4.5, sn * side * high * 4.5], UP, [cs * side * near, high, -sn * side * near], 26); hull(T, qx, qy, qz, qw, off, side, g, map); spread(data, row, clamp(dt * 12)); return true;
  }
  const w = smooth(0, 1, (a.t - late) / ARM.wind), a0 = Math.atan2(-uz, ux), rad = 0.44, top = 1.52, e = [qx + Math.sin(a0) * rad, qy + top, qz + Math.cos(a0) * rad], hi = clamp(qy - map.height(qx, qz), 0, 5), tan = [ux * 3.4, -1.6 - hi * 0.25, uz * 3.4]; // it comes past him on one side and goes round from there
  bow(R, [ux * 5 + o[0] * 2, 7 + hi * 1.1, uz * 5 + o[2] * 2], e, tan, UP, [Math.sin(a0), 0.15, Math.cos(a0)], 28); roundMan(qx, qy, qz, a0, rad, 2.35 * w, top, 0.62, Math.max(6, Math.round(60 * w))); if (w > 0.6) { const q = a0 + 2.35 * Math.PI * 2; for (let i = 1; i <= 5; i++) add(qx + Math.sin(q + i * 0.16) * (rad * 0.82 + i * 0.13), qy + 0.62 - i * 0.05 + i * i * 0.022, qz + Math.cos(q + i * 0.16) * (rad * 0.82 + i * 0.13), 0, 1, 0); } spread(data, row, a.t < 0.3 ? clamp(dt * 20) : 1); return true;
}
function hull(v, x, y, z, yaw, o, side, grow, map) { roundCar(v, x, y, z, yaw, o, side, Math.max(0.12, grow), map, 44); }

/** Shot off, or all of it dead: what was in the air comes down where it was, thickest part first, and lies. */
function fallen(a, map, dt, data, row, root) {
  const S = a._lie ||= { y: new Float32Array(N * 3), v: new Float32Array(N), from: a._row ?? -1 }, q = S.y; if (!S.on) { S.on = true; if (a._last) q.set(a._last); else for (let i = 0; i < N; i++) { q[i * 3] = root[0]; q[i * 3 + 1] = root[1]; q[i * 3 + 2] = root[2]; } }
  const sink = Math.max(0, a.animT - 34) * 0.09, tied = a.with && !a.with.gone; for (let i = 0; i < N; i++) { const j = i * 3, g = map.height(q[j], q[j + 2]) + thick(i / (N - 1)) * 0.72; if (tied && i < 2) q[j + 1] = Math.max(g, root[1]); else if (q[j + 1] > g) { S.v[i] += 9.8 * dt; q[j + 1] = Math.max(g, q[j + 1] - S.v[i] * dt); } else { q[j + 1] = g; S.v[i] = 0; } }
  for (let r = 0; r < 2; r++) for (let i = 1; i < N - 1; i++) { const j = i * 3; for (const e of [0, 1, 2]) { const mid = (q[j - 3 + e] + q[j + 3 + e]) / 2; if (e === 1 ? q[j + 1] > mid + 0.02 : S.v[i] > 0) q[j + e] = lerp(q[j + e], mid, 0.12); } }
  for (let i = 0; i < N; i++) { const o = (row * N + i) * 4, j = i * 3; data[o] = q[j]; data[o + 1] = q[j + 1] - sink; data[o + 2] = q[j + 2]; data[o + 3] = pack(0.3 * Math.sin(i * 0.3 + a.i), 1, 0.3 * Math.cos(i * 0.21)); } return a.animT < 52;
}
/** Keeps where an arm is, for the moment it is shot off. */
export function keep(a, data, row) { const q = a._last ||= new Float32Array(N * 3); for (let i = 0; i < N; i++) { const o = (row * N + i) * 4; q[i * 3] = data[o]; q[i * 3 + 1] = data[o + 1]; q[i * 3 + 2] = data[o + 2]; } }
