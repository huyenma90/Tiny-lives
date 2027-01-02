// The gas thrower: it looks like the flamethrower and is aimed like one (flame.js), but what comes out is poison. It eats at whatever breathes it, armour or
// not, and whoever has it in his lungs is easier to kill with anything else. The price: the cloud stays where it was blown, drifts a little way inland on the
// wind, and asks nobody whose side he is on. Only the gas troopers wear a mask.
import { clamp } from './util.js';
import { X0, X1, Z0, Z1 } from './map.js';
import { roofed, shelterOf } from './shelter.js';
import { speak } from './speak.js';

/** last: seconds a cloud hangs there, and wash: how much faster the rain takes it down; r: how wide it gets, metres, and grow: how long that takes; tall: how high it reaches; join: gas blown this close
 *  to a cloud feeds it instead of making another; most: how many there are at once; drift: metres a second it goes inland in a wind of 1. dps: what it costs a creature each second, cling: for how long
 *  after its last breath of it, weak: how much harder everything else hits it in that time. man: what it costs one of ours without a mask each second, shut: what is left of that under a roof or in
 *  a vehicle. cost: how many metres of detour a square of it is worth to a man on his way. */
export const GAS = { last: 25, wash: 1.5, r: 4.4, grow: 3.5, tall: 3, join: 2.8, most: 40, drift: 0.22, dps: 62, cling: 3.5, weak: 1.25, man: 9, shut: 0.2, cost: 4 };
/** Whom gas does nothing to. */
export const masked = (m) => m.k === 'gasser';
const wide = (c) => GAS.r * (0.42 + 0.58 * clamp(c.age / GAS.grow)) * (0.7 + 0.3 * clamp(c.t / 6));

/** Gas is blown to this place. by: who did it, and gets what it kills. */
export function cloud(sim, x, z, by = null, last = GAS.last) {
  const y = Math.max(0, sim.map.height(x, z)); let near = null, bd = GAS.join; for (const c of sim.clouds) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; near = c; } } if (near) { near.t = Math.max(near.t, last); near.by = by || near.by; return near; }
  if (sim.clouds.length >= GAS.most) { let i = 0; sim.clouds.forEach((c, j) => { if (c.t < sim.clouds[i].t) i = j; }); sim.clouds.splice(i, 1); } const c = { id: sim.id++, x, z, y, t: last, age: 0, r: 0, by }; c.r = wide(c); sim.clouds.push(c); return c;
}
/** The cloud over this place, or null. `more`: this close to one counts as well. */
export function gasAt(sim, x, z, more = 0) { for (const c of sim.clouds) if (Math.hypot(c.x - x, c.z - z) < c.r + more) return c; return null; }
/** A creature has breathed it. What swims under water or flies high over it has not. */
export function poison(sim, m, by = null, s = GAS.cling) { if (m.dead || m.under || m.def.limb || (m.y < -0.35 && !m.air) || m.air > GAS.tall + 1) return; m.gas = Math.max(m.gas || 0, s); if (by) m.gasBy = by; }
/** What it does to one creature that has breathed it. */
export function choke(sim, m, dt) { m.gas -= dt; sim.hurt(m, GAS.dps * dt, { quiet: 1, by: m.gasBy, w: 'gas' }); }

/** Would gas blown there reach somebody of ours who has no mask and no roof over him? */
export function bare(sim, x, z, r, but = null) { let n = 0; sim.sb.each(x, z, r, (o) => { if (o !== but && !o.dead && !masked(o) && !o.inside && !(o.fall > 0) && Math.hypot(o.x - x, o.z - z) < r && !out(sim, o)) n++; }); return n; }
/** Above the cloud, or behind a door. */
function out(sim, o) { const w = shelterOf(o); return !!w && (w.def.perch || roofed(w, o) || o.y - sim.map.height(o.x, o.z) > GAS.tall); }

export function stepGas(sim, dt) {
  const L = sim.clouds, N = sim.nav; if (!L.length) { if (N.foul) N.foul = null; return; } const w = sim.sky();
  for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; c.age += dt; c.t -= dt * (w.rain ? GAS.wash : 1); if (c.t <= 0) { L.splice(i, 1); continue; } c.x = Math.max(X0 + 4, c.x - w.wind * GAS.drift * dt); c.y = Math.max(0, sim.map.height(c.x, c.z)); c.r = wide(c); }
  if (sim.tick % 5 === 2) for (const c of L) sim.mb.each(c.x, c.z, c.r + 1, (m) => { if (Math.hypot(m.x - c.x, m.z - c.z) < c.r + m.r * 0.5) poison(sim, m, c.by); });
  if (sim.tick % 10 === 4) breathe(sim, 10 * dt); if (sim.tick % 20 === 9) N.taint(L, GAS.cost);
}
/** However many clouds a man stands in, he has only one pair of lungs. */
function breathe(sim, dt) {
  const had = new Set(); for (const c of sim.clouds) sim.sb.each(c.x, c.z, c.r, (m) => {
    if (had.has(m) || m.dead || masked(m) || m.inside || m.fall > 0 || Math.hypot(m.x - c.x, m.z - c.z) > c.r || m.y - sim.map.height(m.x, m.z) > GAS.tall) return; had.add(m); const s = shelterOf(m); if (s?.def.perch) return; const shut = (s && roofed(s, m)) || m.up;
    sim.hitMan(m, GAS.man * dt * (shut ? GAS.shut : 1), { open: 1, by: 'own' }); m.gasT = sim.t; if (m.dead || shut) return; speak(sim, m, 'gassed'); leave(sim, m, c);
  });
}
/** Whoever stands in it gets out of it, on the side that is nearest and clear. Whoever only runs through it runs on, and the player decides for himself. */
function leave(sim, m, c) {
  if (m.hero || m.ride || m.stair || m.vault || m.dodge || m.seized || m.k === 'medic' || m.crew || m.fetchT > 0 || m.rout || (m.goal && !gasAt(sim, m.goal.x, m.goal.z))) return;
  let best = null, bs = 1e9; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = c.x + Math.sin(a) * (c.r + 2.2), z = c.z + Math.cos(a) * (c.r + 2.2); if (x < X0 + 4 || x > X1 - 4 || z < Z0 + 4 || z > Z1 - 4 || gasAt(sim, x, z, 0.5)) continue; let foes = 0; sim.mb.each(x, z, 7, () => { foes++; }); const v = Math.hypot(x - m.x, z - m.z) + foes * 3 + (x - c.x) * 0.25; if (v < bs) { bs = v; best = [x, z]; } } if (!best) return;
  sim._release(m); m.job = null; m.dodge = { t: 3.5, x: best[0], z: best[1], gas: 1 };
}
/** The tank on a fallen man's back has a hole in it. */
export function leak(sim, m) { cloud(sim, m.x, m.z, m); sim.emit('leak', { x: m.x, y: m.y + 0.9, z: m.z }); }
