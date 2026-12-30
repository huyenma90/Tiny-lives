// A mortar needs two men. When one of them falls, the other one keeps the tube and the nearest rifleman comes over to load.
// If the fallen man gets back on his feet, he returns to his mortar and the rifleman picks up his old work. When both are down,
// the tube is silent until one of them is back.
import { speak } from './speak.js';
import { armOf } from './soldiers.js';

/** How far a man is called from, how near the creatures may be to the tube, and how near to him. After a call the next one waits. */
const REACH = 120, CLOSE = 50, BUSY = 30, AGAIN = 20;

/** Which places belong to a man of a mortar team: those of his part, beside his mate if the mate has one already. */
export function mortarPlace(sim, m) {
  const mate = sim.alive.find((o) => o !== m && o.k === 'mortar' && o.team === m.team);
  return (p) => (p.role != null ? p.role === m.role : p.crew === m.role && p.s.def.gun === 'mortar') && (!mate?.post || (p.pair ?? p.s) === (mate.post.pair ?? mate.post.s));
}

/** The loader takes over the tube, or the other way round. He only has to shift one step. */
function change(sim, m, role) {
  const q = m.post, p = q && sim.posts.find((o) => !o.by && (q.s ? o.s === q.s && o.crew === role : o.pair === q.pair && o.role === role)); sim._release(m);
  Object.assign(m, { role, goal: null, path: null, mate: null, lift: 0, dropT: 0, from: 0, mark: null, calm: undefined, cold: undefined, thinkT: 0, arm: role ? armOf(sim, 'g43') : m.piece || armOf(sim, 'mortar') }); if (p) { m.post = p; p.by = m.id; }
}

/** The rifleman who can be there first and is not needed where he is. */
function standIn(sim, one) {
  let best = null, bd = REACH; for (const m of sim.alive) {
    if (m.k !== 'rifle' || m.hero || m.order || m.ride || m.fall > 0 || m.back > 0 || m.nurse || m.want === 'ammo' || m.near < BUSY || (m.post?.crew >= 0 && m.at)) continue;
    const d = Math.hypot(m.x - one.x, m.z - one.z) + (m.job ? 25 : 0) + (m.target ? 40 : 0); if (d < bd) { bd = d; best = m; } } return best;
}
function join(sim, m, one) { sim._release(m); Object.assign(m, { k: 'mortar', was: 'rifle', team: one.team, role: 1, job: null, goal: null, path: null, mate: null, thinkT: 0, order: one.order ? { ...one.order, x: one.order.x + 0.6, z: one.order.z - 0.9 } : null }); speak(sim, m, 'loader'); }
function leave(sim, m) { sim._release(m); if (m.role === 0) m.arm = armOf(sim, 'g43'); Object.assign(m, { k: 'rifle', was: null, team: 0, role: 0, piece: null, order: null, goal: null, path: null, mate: null, thinkT: 0 }); }

/** Looks after every mortar team. Called twice a second. */
export function stepTeams(sim) {
  const teams = new Map(); for (const m of sim.alive) if (m.k === 'mortar' && m.team && !(m.fall > 0)) { if (!teams.has(m.team)) teams.set(m.team, []); teams.get(m.team).push(m); }
  for (const L of teams.values()) {
    while (L.length > 2) { const i = L.findIndex((m) => m.was), [m] = L.splice(i < 0 ? 2 : i, 1); leave(sim, m); }
    const late = L.find((m) => m.was && !m.at && m.near < 16); if (late) { L.splice(L.indexOf(late), 1); leave(sim, late); for (const m of L) m.callT = sim.t + AGAIN; if (!L.length) continue; } // caught on the way: he fights where he stands
    if (L.length > 1) { const [a, b] = L; if (sim.phase === 'prep') a.was = b.was = null; // the night is over and nobody came back: he is a mortar man now
      if (a.role === b.role) { const first = a.at || !b.at ? a : b; if (a.role) change(sim, first, 0); else change(sim, first === a ? b : a, 1); } const g = a.role ? b : a; for (const m of L) m.piece = g.arm; continue; }
    const one = L[0]; if (one.was) { leave(sim, one); continue; } // nobody left who knows the tube: it stays silent until one of them is back on his feet
    if (one.role) change(sim, one, 0); one.piece = one.arm; if (one.near < CLOSE || one.back > 0 || sim.t < (one.callT || 0) || sim.queue.some((q) => q.team === one.team)) continue; // with the pack this close the tube will soon be useless and every rifle counts; and nobody is called while the mate is still at the door
    const m = standIn(sim, one); if (m) { join(sim, m, one); one.callT = sim.t + AGAIN; } else speak(sim, one, 'short', 0.15);
  }
}
