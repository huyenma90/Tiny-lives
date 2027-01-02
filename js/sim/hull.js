// A hull is solid: a tank or a half-track slides along a house or a work, it never drives into one.

/** Works a hull rolls over: wire is crushed, holes and trenches are bridged. */
const over = (s) => s.k === 'wire' || s.def.dig != null;
/** Works low enough to be pushed aside when there is no other way out. */
const LOW = 1.4;

/** Everything that stops a hull, as boxes. Rebuilt when the works change. */
export function bulks(map, structs) {
  const out = []; const put = (x, z, yaw, hw, hd, low) => out.push({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hw, hd, r: Math.hypot(hw, hd), low });
  for (const b of map.blocks) put(b.x, b.z, b.yaw, b.hw, b.hd, false); for (const w of map.walls) put(w.x, w.z, w.yaw, 0.35, 2, true);
  for (const s of structs) if (!s.dead && s.def.box && !over(s) && s.built > 0.3) put(s.x, s.z, s.yaw, s.def.box[0], s.def.box[1], s.def.h <= LOW);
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
    if (best <= 0) continue; const m = Math.min(best, most); v.x += bx * m; v.z += bz * m; v.yaw += ((bx * c - bz * s) * m * Math.sign(ba) * 0.5) / Math.max(1, end); hit = Math.max(hit, -(bx * s + bz * c) * Math.sign(v.speed || 1), 0.01);
  }
  return hit;
}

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
  if (hit > 0.35 && v.path) { v.speed *= 1 - Math.min(1, dt * 5 * hit); v.jam = (v.jam || 0) + dt; if (v.jam > 1.5) { v.jam = 0; v.backT = 1.2; v.tries = (v.tries || 0) + 1; if (v.tries > 2) { v.tries = 0; v.thin = 6; } } } else if (hit > 0.35 && v.helm) v.speed *= 1 - Math.min(1, dt * 5 * hit); else if (v.jam > 0) v.jam = Math.max(0, v.jam - dt * 0.4); else if (!v.path) v.tries = 0;
}
