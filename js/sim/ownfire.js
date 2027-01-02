// Our own shells, bombs, mines and grenades hurt our own men as much as anybody. So the guns hold their fire while friends stand
// where the shell would land, and men run out of a place that is about to be bombed. Accidents still happen: shells stray and men move.
import { clamp } from './util.js';
import { X0, X1, Z0, Z1 } from './map.js';
import { covered, shelterOf } from './shelter.js';
import { speak, nearest } from './speak.js';
import { goTo, walk } from './soldiers.js';

/** What a vehicle's armour lets through of our own explosions. */
export const PLATE = 0.35;
/** How many of our men an explosion there could reach. A concrete roof keeps it out. */
export function friends(sim, x, z, r, but = null) { let n = 0; sim.sb.each(x, z, r, (o) => { if (o !== but && !o.dead && !o.inside && !(o.fall > 0) && Math.hypot(o.x - x, o.z - z) < r && !covered(shelterOf(o), o)) n++; }); return n; }
/** May this gun fire at that spot? Speaks up when it may not. */
export function held(sim, m, T, blast) { if (m.hero || !friends(sim, T.x, T.z, blast * 0.85 + 0.8, m)) return false; speak(sim, m.vehicle ? m.crew?.[0] || m.gunner || m : m, 'holdfire', 0.5); return true; }
/** Men in the open leave the circle, men in a hole or under concrete keep their heads down. */
export function scatter(sim, x, z, r, last) {
  sim.strikes.push({ x, z, r, t: last }); let n = 0; for (const m of sim.soldiers) {
    if (m.dead || m.hero || m.inside || m.up || m.ride || m.fall > 0 || m.k === 'medic') continue; const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz); if (d > r) continue; const w = shelterOf(m); if (covered(w, m) || m.stair) continue; n++;
    if (w?.def.dig) { m.dodge = { t: last, stay: 1 }; continue; } const a = d > 0.5 ? Math.atan2(dx, dz) : -Math.PI / 2, k = r + 3; sim._release(m); m.job = null; m.dodge = { t: last, x: clamp(x + Math.sin(a) * k, X0 + 4, X1 - 4), z: clamp(z + Math.cos(a) * k, Z0 + 4, Z1 - 4) };
  } if (n) nearest(sim, x, z, 'scatter', r + 4); return n;
}
/** True for as long as he is busy getting out of the way. */
export function dodge(sim, m, dt) {
  const g = m.dodge; if ((g.t -= dt) <= 0) { m.dodge = null; m.goal = null; m.path = null; m.thinkT = 0; return false; }
  if (g.gas && g.off && !m.goal) { m.dodge = null; m.thinkT = 0; return false; } // out of it: back to work
  if (!g.stay && !g.off) { goTo(sim, m, g.x, g.z, 1); g.off = !!m.goal; }
  if (m.goal) { m.slow = 1; walk(sim, m, dt); m.anim = 'run'; m.phase += m.speed * dt; } else { m.speed = 0; m.anim = 'duck'; } m.y = m.at && m.post?.h ? m.post.y : sim.map.height(m.x, m.z); return true;
}
