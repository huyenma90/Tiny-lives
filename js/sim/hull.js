// A hull is solid: a tank or a half-track slides along a house or a work, it never drives into one.
import { angDiff } from './util.js';
import { parted } from './wall.js';

/** Works a hull rolls over: wire is crushed, holes and trenches are bridged. */
const over = (s) => s.k === 'wire' || s.def.dig != null;
/** Works low enough to be pushed aside when there is no other way out. */
const LOW = 1.4;
export const gives = (s) => s.def.h <= LOW;
/** Does this work stop a hull? */
export const stops = (s) => !!s.def.box && !over(s) && s.built > 0.3;

/** Everything that stops a hull, as boxes. Rebuilt when the works change. */
export function bulks(map, structs) {
  const out = []; const put = (x, z, yaw, hw, hd, low, wall = false) => out.push({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hw, hd, r: Math.hypot(hw, hd), low, wall });
  for (const b of map.blocks) put(b.x, b.z, b.yaw, b.hw, b.hd, false); for (const w of map.walls) put(w.x, w.z, w.yaw, 0.46, 2.15, false, true);
  for (const s of structs) if (!s.dead && stops(s)) put(s.x, s.z, s.yaw, s.def.box[0], s.def.box[1], gives(s));
  return out;
}

/** Holds a vehicle out of what it touches. Returns how squarely it is blocked, 0 to 1. */
export function keepOut(sim, v, dt) {
  const [w, l] = v.u.box, thin = v.thin > 0, r = w * (thin ? 0.7 : 1.02), end = Math.max(0, l - w * 0.95), far = l + 1; let hit = 0; const most = Math.abs(v.speed) * dt * 1.3 + dt * 1.6;
  for (const b of sim.nav.bulk) {
    const ex = v.x - b.x, ez = v.z - b.z; if (Math.abs(ex) > b.r + far || Math.abs(ez) > b.r + far || (thin && b.low)) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw); let best = 0, bx = 0, bz = 0, ba = 0;
    for (const a of [-end, 0, end]) {
      const dx = ex + s * a, dz = ez + c * a, p = dx * b.c - dz * b.s, q = dx * b.s + dz * b.c, cp = Math.max(-b.hw, Math.min(b.hw, p)), cq = Math.max(-b.hd, Math.min(b.hd, q)); let np = p - cp, nq = q - cq, d = Math.hypot(np, nq), o;
      if (d > 1e-4) { np /= d; nq /= d; o = r - d; } else { const pp = b.hw - Math.abs(p), qq = b.hd - Math.abs(q); if (pp < qq) { np = p < 0 ? -1 : 1; nq = 0; o = r + pp; } else { np = 0; nq = q < 0 ? -1 : 1; o = r + qq; } } // its middle is already inside: out by the nearest side
      if (o > best) { best = o; bx = np * b.c + nq * b.s; bz = -np * b.s + nq * b.c; ba = a; }
    }
    if (b.wall) { // the corners of the hull as well: it is smooth and straight, so one sees every hand's breadth that is in it
      const C = Math.abs(b.c * c + b.s * s), S = Math.abs(s * b.c - c * b.s), p = ex * b.c - ez * b.s, q = ex * b.s + ez * b.c, P = b.hw + w * C + l * S - Math.abs(p), Q = b.hd + w * S + l * C - Math.abs(q), o = Math.min(P, Q, w + b.hw * C + b.hd * S - Math.abs(ex * c - ez * s), l + b.hw * S + b.hd * C - Math.abs(ex * s + ez * c)); if (o > Math.max(0.02, best)) { const m = Math.min(o, most), k = P < Q ? [b.c * Math.sign(p), -b.s * Math.sign(p)] : [b.s * Math.sign(q), b.c * Math.sign(q)]; v.x += k[0] * m; v.z += k[1] * m; }
    }
    if (best <= 0) continue; const m = Math.min(best, most); v.x += bx * m; v.z += bz * m; v.yaw += ((bx * c - bz * s) * m * Math.sign(ba) * 0.5) / Math.max(1, end); hit = Math.max(hit, -(bx * s + bz * c) * Math.sign(v.speed || 1), 0.01);
  }
  return hit;
}

/** How deep a hull turned like this stands in what is round it (`L`, from `round`): 0 when it is clear. */
function pinch(v, L, x, z, yaw) {
  const [w, l] = v.u.box, sn = Math.sin(yaw), cs = Math.cos(yaw); let m = 0; for (const b of L) { const ex = x - b.x, ez = z - b.z, C = Math.abs(b.c * cs + b.s * sn), S = Math.abs(sn * b.c - cs * b.s); m = Math.max(m, Math.min(w + b.hw * C + b.hd * S - Math.abs(ex * cs - ez * sn), l + b.hw * S + b.hd * C - Math.abs(ex * sn + ez * cs), b.hw + w * C + l * S - Math.abs(ex * b.c - ez * b.s), b.hd + w * S + l * C - Math.abs(ex * b.s + ez * b.c))); } return m;
}
/** What it could touch where it stands, turning round or driving a few metres. */
const round = (sim, v) => { const r = Math.hypot(...v.u.box) + 3; return sim.nav.bulk.filter((b) => Math.abs(v.x - b.x) < b.r + r && Math.abs(v.z - b.z) < b.r + r && !(v.thin > 0 && b.low)); };
/** How far it sets back at most to get room, in metres, and how much it may touch on the way round. */
const BACK = 4.5, GRAZE = 0.06;
/**
 * It has to turn to `to`, and its nose sweeps round in a wide arc. Which way is there room for that? 1 or -1 for the side to turn to, and 0 when there is none:
 * then v.setback tells it to back straight out first, or to drive straight out if it is its tail that is in the way. A wall close by never stops it for good: when
 * nothing helps it turns the short way, and the wall holds it off.
 */
export function swing(sim, v, to) {
  const e = angDiff(v.yaw, to), L = round(sim, v), short = Math.sign(e) || 1; if (!L.length) return short;
  const clear = (x, z, d, a) => { const most = pinch(v, L, x, z, v.yaw) + GRAZE; for (let k = 0.15; k < a + 0.15; k += 0.15) if (pinch(v, L, x, z, v.yaw + d * Math.min(k, a)) > most) return false; return true; }, a = Math.abs(e);
  if (clear(v.x, v.z, short, a)) return short; if (clear(v.x, v.z, -short, Math.PI * 2 - a)) return -short; if (v.setT > sim.t) return short;
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), now = pinch(v, L, v.x, v.z, v.yaw) + GRAZE; for (let d = 0.5; d <= BACK; d += 0.5) for (const k of [-1, 1]) { const x = v.x + s * d * k, z = v.z + c * d * k; let free = true; for (let q = 0.5; q <= d && free; q += 0.5) free = pinch(v, L, v.x + s * q * k, v.z + c * q * k, v.yaw) <= now; if (free && !parted(sim.map, v, { x, z }) && (clear(x, z, short, a) || clear(x, z, -short, Math.PI * 2 - a))) { v.setback = { go: k, x: v.x, z: v.z, d, t: sim.t }; v.setT = sim.t + 6; return 0; } } return short;
}
/** Setting back or forward to get room for the turn: the speed it wants, or null when it is there, has been at it for too long, or something is in its way. */
export function easing(sim, v) { const E = v.setback; if (!E) return null; if (Math.hypot(v.x - E.x, v.z - E.z) >= E.d || sim.t - E.t > 4 || !v.path) { v.setback = null; return null; } return E.go * 2.2; }
/** One that stands still turns to look at something. Not if it would put its nose into a wall for that. */
export function canFace(sim, v, to) { const e = angDiff(v.yaw, to); if (Math.abs(e) < 0.02) return true; const L = round(sim, v), now = pinch(v, L, v.x, v.z, v.yaw) + 0.01; if (!L.length) return true; for (let k = 0.15; k < Math.abs(e) + 0.15; k += 0.15) if (pinch(v, L, v.x, v.z, v.yaw + Math.sign(e) * Math.min(k, Math.abs(e))) > now) return false; return true; }
/** Is something right before it, so that it has to turn on the spot? `way`: 1 when it drives forwards, -1 backwards. */
export function nosed(sim, v, way) { const L = round(sim, v), s = Math.sin(v.yaw) * 0.5 * way, c = Math.cos(v.yaw) * 0.5 * way; return L.length > 0 && pinch(v, L, v.x + s, v.z + c, v.yaw) > pinch(v, L, v.x, v.z, v.yaw) + 0.02; }

/** How far the bags and the thrown-up earth of a work lie outside its box. */
const BANK = 0.4;
/** Whether a vehicle stands on a work, or where one has been marked out. It may roll over a trench with men in it, but it does not stop on top of them. */
export function inTheWay(sim, v) {
  const [w, l] = v.u.box, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); for (const s of sim.structs) {
    if (s.dead || !s.def.box || s.k === 'wire') continue; const H = s.def.box[0] + BANK, K = s.def.box[1] + BANK, ex = v.x - s.x, ez = v.z - s.z; if (Math.hypot(ex, ez) > Math.hypot(w, l) + Math.hypot(H, K)) continue;
    const c = Math.cos(s.yaw), q = Math.sin(s.yaw), C = Math.abs(c * cs + q * sn), S = Math.abs(sn * c - cs * q); // two boxes are apart when one of their four sides keeps them apart
    if (Math.abs(ex * cs - ez * sn) < w + H * C + K * S && Math.abs(ex * sn + ez * cs) < l + H * S + K * C && Math.abs(ex * c - ez * q) < H + w * C + l * S && Math.abs(ex * q + ez * c) < K + w * S + l * C) return true;
  } return false;
}

/** One step of a driver who meets an obstacle: he slides along it, and when that does not help he backs off and looks for another way.
 * After three tries he forces his way: low works give, and the sides may scrape. `drive` finds a way to a point. */
export function bump(sim, v, dt, drive) {
  if (v.thin > 0) v.thin -= dt; const hit = keepOut(sim, v, dt);
  if (v.backT > 0) { v.backT -= dt; if (v.backT <= 0 && v.path) { const { way, aside } = v; drive(sim, v, v.path[v.path.length - 2], v.path[v.path.length - 1], v.rev); v.way = way; v.aside = aside; } return; }
  if (hit > 0.35 && v.path && v.force) v.thin = 6; /* shut in: the low works give */ else if (hit > 0.35 && v.path) { v.speed *= 1 - Math.min(1, dt * 5 * hit); v.jam = (v.jam || 0) + dt; if (v.jam > 1.5) { v.jam = 0; v.backT = 1.2; v.tries = (v.tries || 0) + 1; if (v.tries > 2) { v.tries = 0; v.thin = 6; } } } else if (hit > 0.35 && v.helm) v.speed *= 1 - Math.min(1, dt * 5 * hit); else if (v.jam > 0) v.jam = Math.max(0, v.jam - dt * 0.4); else if (!v.path) v.tries = 0;
}
