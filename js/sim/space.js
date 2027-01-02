// Elbow room: nobody stands in the place of another. Where men come to a halt, step out of a tent or wait for something to do, each looks for a spot
// of his own a pace away. A post has its own place for everybody, so this is only for those who stand about.
import { cellOf } from './nav.js';
import { inCar } from './solid.js';

/** How close two standing men may come, in metres, and how far apart the spots lie that a man looks at. */
export const ROOMY = 0.8, PACE = 0.95;
/** On his feet and standing still? */
const still = (o) => !o.dead && !(o.fall > 0) && !o.inside && !o.ride && !o.up && !o.moving && o.plunge == null;
/** Free to step aside: not at a post, on a ladder, in a house, at work on a gun, carrying, or being bandaged. */
const loose = (m) => still(m) && !m.hero && !m.goal && !m.stair && !m.room && !(m.at && m.post) && !m.nurse && !m.bear && m.k !== 'medic' && m.k !== 'officer' && !(m.daze > 0) && !(m.meleeT > 0) && !(m.throwT > 0) && !(m.target && m.near < 9);

/** Is there somebody at this place, or on his way to stop there? */
export function taken(sim, x, z, me, r = ROOMY) {
  let hit = false; sim.sb.each(x, z, r + 0.2, (o) => { if (hit || o === me || o.dead || o.inside || o.ride || (o.moving && o.goal)) return; if (Math.hypot(o.x - x, o.z - z) < r) hit = true; }); if (hit) return true;
  for (const o of sim.alive) if (o !== me && o.goal && !o.dead && Math.abs(o.goal.x - x) < r && Math.abs(o.goal.z - z) < r && (o.goal.r || 0) < 0.5 && Math.hypot(o.goal.x - x, o.goal.z - z) < r) return true; return false;
}
/** Can a man stand there? Not in a wall, a work, a vehicle or the sea. */
export const firm = (sim, x, z) => sim.nav.walkable(cellOf(x, z)) && !sim.nav.feet.at(x, z) && !sim.structs.some((s) => s.def.box && !s.dead && !s.def.pass && Math.abs(s.x - x) < 14 && Math.abs(s.z - z) < 14 && inWork(s, x, z)) && !inCar(sim, x, z, 0.4) && sim.map.height(x, z) > -0.3;
const inWork = (s, x, z) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = x - s.x, b = z - s.z; return Math.abs(a * c - b * n) < s.def.box[0] + 0.3 && Math.abs(a * n + b * c) < s.def.box[1] + 0.3; };
/** The nearest free spot around a place, or null if he may as well stay. */
export function spotBy(sim, x, z, me, from = PACE, rings = 3, leave = false) {
  if (!leave && !taken(sim, x, z, me)) return [x, z]; const a0 = ((me.id * 2.399) % (Math.PI * 2)); for (let k = 0; k < rings; k++) { const r = from + k * PACE, n = 6 + k * 5; let best = null, bd = 1e9; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, d = Math.hypot(px - me.x, pz - me.z); if (d < bd && firm(sim, px, pz) && sim.nav.feet.clear(me.x, me.z, px, pz) && !doorway(sim, px, pz) && !taken(sim, px, pz, me)) { bd = d; best = [px, pz]; } } if (best) return best; } return null;
}
/** The ground before the door of an aid station, where the stretchers go in and out. */
const doorway = (sim, x, z) => sim.structs.some((s) => { if (!s.def.care || s.dead || Math.abs(s.x - x) > 10 || Math.abs(s.z - z) > 10) return false; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = x - s.x, b = z - s.z, q = a * n + b * c; return Math.abs(a * c - b * n) < 1.45 && q > s.def.box[1] && q < 9; });
/** How far to either side of his way a man looks for a gap, in the order in which he likes them. */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75];
/** Others on his way: he goes round those who stand, and keeps clear of those who run. Returns the direction he takes. `d`: how far it is to the next point. */
export function around(sim, m, ux, uz, d) {
  const L = []; let px = 0, pz = 0, hit = false; sim.sb.each(m.x, m.z, 1.8, (o) => {
    if (o === m || o.dead || o.inside || o.ride || Math.abs(o.y - m.y) > 1.5 || o === m.crew?.a || o === m.crew?.b) return; const ex = o.x - m.x, ez = o.z - m.z, e = Math.hypot(ex, ez); if (e > 1.8) return;
    if (o.moving) { if (e < 0.85 && e > 0.01) { const side = ux * ez - uz * ex < 0 ? 1 : -1; px += (-ex / e) * 0.5 - uz * side * 0.35; pz += (-ez / e) * 0.5 + ux * side * 0.35; } return; }
    const on = ex * ux + ez * uz, off = ex * uz - ez * ux; L.push(ex, ez); if (on > 0 && on < Math.min(1.5, d + 0.25) && Math.abs(off) < 0.56) { hit = true; if (m.crew?.on && loose(o) && !o.give) { const s = off < 0 ? -1 : 1; for (const k of [s, -s]) { const w = k * 1.15 - off, x = o.x + uz * w, z = o.z - ux * w; if (firm(sim, x, z)) { o.give = { x, z, t: 1.5 }; break; } } } } // a stretcher comes through: make room
  });
  if (!hit) return [ux + px, uz + pz]; const keep = m.passT > sim.t ? m.pass : 0; let best = null, bw = 1e9; for (const t of TURNS) { const w = Math.abs(t) + (keep && t && Math.sign(t) !== keep ? 1.2 : 0); if (w >= bw) continue; const c = Math.cos(t), s = Math.sin(t), vx = ux * c + uz * s, vz = uz * c - ux * s, far = Math.min(1.25, d + 0.25); let free = true; for (let i = 0; i < L.length && free; i += 2) { const on = L[i] * vx + L[i + 1] * vz; if (on > 0 && on < far && Math.abs(L[i] * vz - L[i + 1] * vx) < 0.56) free = false; } if (free && t && !m.room && !sim.nav.feet.clear(m.x, m.z, m.x + vx * 0.6, m.z + vz * 0.6)) free = false; /* nor into a wall */ if (free) { bw = w; best = [vx, vz, t]; } }
  if (!best) return [ux, uz]; /* they stand all round him: he squeezes through */ if (best[2]) { m.pass = Math.sign(best[2]); m.passT = sim.t + 1.2; } return best;
}
/** Once a step: whoever stands in another man's place walks to a free one. One in fifteen men is looked at each time. */
export function spread(sim) {
  for (const m of sim.alive) { if ((sim.tick + m.id) % 15 || !loose(m) || (m.shoveT || 0) > sim.t) continue; let by = null; sim.sb.each(m.x, m.z, ROOMY, (o) => { if (by || o === m || !still(o) || Math.abs(o.y - m.y) > 1.2 || Math.hypot(o.x - m.x, o.z - m.z) > ROOMY - 0.12) return; if (!loose(o) || o.id < m.id) by = o; }); if (!by && !doorway(sim, m.x, m.z)) continue;
    const p = spotBy(sim, m.x, m.z, m, PACE, 3, !by); m.shoveT = sim.t + (p ? 0.8 : 2.5); if (p) { m.goal = { x: p[0], z: p[1], r: 0.2, aside: 1 }; m.path = p; m.pi = 0; } }
}
