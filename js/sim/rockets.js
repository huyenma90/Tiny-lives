// The two rocket weapons. The Nebelwerfer throws six rockets one after the other into the thickest crowd; they land anywhere within a dozen metres, it takes long to
// load, and the smoke they leave shows everything on the beach where it stands. The Panzerschreck is carried by two men: one has the tube and a pistol, the
// other his spare rockets and a rifle. Alone the gunner needs nearly twice as long to load, and when he falls the loader takes up the tube.
import { clamp, turnTo } from './util.js';
import { UNITS, WEAPONS } from './data.js';
import { NEBEL, tubeAt } from './muzzle.js';
import { rise } from './lay.js';
import { place } from './sim.js';
import { speak } from './speak.js';
import { armOf, pickTarget } from './soldiers.js';
import { firm } from './space.js';
import { upThere } from './climb.js';
import { roomOf } from './room.js';

// --- the Nebelwerfer ----------------------------------------------------------------------------------------------------------------
/** How long its smoke gives it away, and from how far off they come for it: those who walk, those who break down works, and those who fly. Seconds, metres. */
export const PLUME = { last: 15, walk: 48, siege: 90, fly: 90 };
/** How far up the tubes point for a target that far away, and when there is none. */
const lift = (r) => 0.42 + 0.42 * clamp(r / WEAPONS.nebel.range), REST = 0.5;
/** The current goes through the cable: from now on they leave by themselves. */
export function volley(sim, m, s, a, T, r, wait) {
  const d = a.d, lead = 1.6 + r / 105, sp = T.speed || 0; if (s.loadT > sim.t) { m.fireT = s.loadT - sim.t; return; } s.loadT = sim.t + wait; m.fireT = wait;
  s.rip = { n: 0, t: 0.5, x: T.x + Math.sin(T.yaw) * sp * lead, z: T.z + Math.cos(T.yaw) * sp * lead, r, by: m, wide: d.scatter / sim.sky().aim, dmg: d.dmg * (1 + 0.25 * sim.lvl('shells')), blast: d.blast * (1 + 0.1 * sim.lvl('shells')) }; speak(sim, m, 'salvo', 0.8);
}
/** One step of a launcher: the tubes go up or down, and what has been lit leaves them one by one. */
export function stepRockets(sim, s, dt) {
  const g = s.rip, on = s.manned && sim.t - s.manned < 0.3; s.pitch = turnTo(s.pitch, g ? lift(g.r) : on && s.aimR ? lift(s.aimR) : REST, dt * 0.35); if (!g) return; g.t -= dt;
  while (g.t <= 0 && g.n < WEAPONS.nebel.salvo) {
    const R = sim.R, d = WEAPONS.nebel, yaw = s.yaw + s.turret, [gx, , gz] = s.def.gunAt, [bx, bz] = place(s, gx, gz), p = tubeAt(bx, s.y + rise(s, gx, gz), bz, yaw, s.pitch, g.n), a = R.range(0, 6.283), q = Math.sqrt(R()) * g.wide, x = g.x + Math.sin(a) * q, z = g.z + Math.cos(a) * q, r = Math.hypot(x - p.x, z - p.z);
    sim.shells.push({ k: 'rocket', w: 'nebel', x0: p.x, z0: p.z, y0: p.y, x, z, y1: null, t: 0, T: 1.1 + r / 105, dmg: g.dmg, blast: g.blast, crater: d.crater, h: (r * Math.tan(s.pitch)) / 4, by: g.by, stun: 1, side: 0 });
    sim.emit('cannon', { x: p.x, y: p.y, z: p.z, yaw, p: s.pitch, b: [bx, bz], w: 'nebel', n: g.n, tx: x, tz: z }); sim.stats.shots++; s.flash = Math.max(s.flash, 0.6); g.n++; g.t += d.gap;
  }
  if (g.n >= WEAPONS.nebel.salvo) { s.rip = null; s.plume = sim.t + PLUME.last; sim.plumes = sim.structs.filter((o) => o.plume > sim.t); }
}
/** Is the crew keeping its heads down? Nobody stands beside it while it fires. */
export const ducks = (s) => !!s?.rip;
/** The launcher whose smoke something sees from where it is, the nearest one; null if there is none. */
export function smokeOf(sim, m) {
  if (!sim.plumes?.length) return null; const far = m.def.siege ? PLUME.siege : m.def.fly ? PLUME.fly : PLUME.walk; let best = null, bd = far; for (const s of sim.plumes) { if (s.dead || !(s.plume > sim.t)) continue; const d = Math.hypot(s.x - m.x, s.z - m.z); if (d < bd) { bd = d; best = s; } } return best;
}

// --- the Panzerschreck --------------------------------------------------------------------------------------------------------------
/** From how near he draws the pistol while there is nothing big to fire at, and how near it has to come before he lets the big one go for it. Metres. */
const NEAR = 22, CLOSE = 6;
/** How near the loader has to be to load for him, where he kneels: behind him and to his left, out of the jet. How much longer it takes alone. How long after the gunner's fall he has the tube. Metres, seconds. */
const BY = 4.5, SIDE = [[-0.72, -0.95], [0.72, -0.95], [-1.1, 0.2], [1.1, 0.2], [-1.6, -1.8], [1.6, -1.8], [0, -2.4]], ALONE = 1.8, TAKES = 3, STRAY = 10;
const team = (m) => m.k === 'schreck' && m.team > 0;
export const gunner = (m) => m.k === 'schreck' && m.role === 0;
const mateOf = (sim, m) => sim.alive.find((o) => o !== m && o.k === 'schreck' && o.team === m.team && o.role !== m.role && !(o.fall > 0) && !o.ride) || null;
/** Which of his two weapons the gunner takes in his hands. Nothing changes while he is loading. */
export function choose(sim, m) {
  m.tube ||= m.arm; m.side ||= armOf(sim, 'm712'); if (m.reloadT > 0) return; const T = pickTarget(sim, m, m.tube), left = m.tube.mag > 0 || m.tube.mags > 0, near = m.near, big = T && left && near > CLOSE; if (big) m.bigT = sim.t; m.mate = mateOf(sim, m);
  const want = big || near > NEAR || sim.t - (m.bigT ?? -9) < 1.5 || (m.side.mag <= 0 && m.side.mags <= 0) ? m.tube : m.side; if (want !== m.arm) { m.arm = want; m.fireT = Math.max(m.fireT, 0.7); m.burst = 0; m.shotT = 0; }
}
/** On his way to a place he stops where he is when something big comes into range. */
export const halts = (m) => gunner(m) && !m.at && !m.stair && !m.room && !(m.back > 0) && m.arm === m.tube && !!m.target && m.near > CLOSE;
/** Seconds until the next rocket is in the tube. */
export const loading = (sim, m, d) => { const o = m.mate, by = o && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < BY && o.near > 3; return (d.reload * (by ? 1 : ALONE)) / (1 + 0.2 * sim.lvl('loaders')); };
/** Is he putting a rocket into his mate's tube just now? Then that is his mate. */
export const serves = (sim, m) => { const o = m.mate; return m.role === 1 && !m.goal && !!o && !o.dead && o.arm === o.tube && o.reloadT > 0 && Math.hypot(o.x - m.x, o.z - m.z) < BY ? o : null; };
/** Where his gunner is, or is going to be. */
const spotOf = (o) => (o.goal || o.at ? o.post || o.goal : null) || o;
/** The loader stays with his gunner. True while that is what he is doing; where there is no room beside the gunner, as in a trench or up a tower, he looks for a place of his own near by. */
export function follow(sim, m, goTo) {
  if (!team(m) || m.role !== 1) return false; const o = (m.mate = mateOf(sim, m)); if (!o || o.hero || m.back > 0) return false; const at = spotOf(o), ox = at.x, oz = at.z, yaw = o.post?.yaw ?? Math.PI / 2, apart = (p) => Math.hypot(p.x - ox, p.z - oz);
  if (o.post && (o.post.h > 1 || upThere(o.post) || roomOf(o.post.s) || o.post.s?.def.dig)) { if (m.post && apart(m.post) < STRAY) return false; if (m.post) { sim._release(m); m.at = false; m.reT = 0; } if (sim.posts.some((p) => !p.by && !p.aid && !p.shut && !(p.crew >= 0) && p.role == null && apart(p) < STRAY)) { m.by2 = null; return false; } }
  let S = m.by2; if (!S || Math.hypot(S.ox - ox, S.oz - oz) > 0.6) { S = null; const s = Math.sin(yaw), c = Math.cos(yaw); for (const [a, b] of SIDE) { const x = ox + a * c + b * s, z = oz - a * s + b * c; if (!firm(sim, x, z) || sim.nav.feet.at(x, z) || sim.posts.some((p) => p.by && p.by !== o.id && p.by !== m.id && Math.hypot(p.x - x, p.z - z) < 0.6)) continue; S = { x, z, ox, oz }; break; } m.by2 = S; if (!S) return false; }
  if (m.post) { sim._release(m); m.at = false; } m.want = 'fight'; if (o.goal && apart(o) > 6 && apart(m) < apart(o) - 2.5) { m.goal = m.path = null; return true; } /* he does not run ahead of him */ if (Math.hypot(m.x - S.x, m.z - S.z) > 0.7 && !(m.goal && Math.hypot(m.goal.x - S.x, m.goal.z - S.z) < 0.3)) goTo(sim, m, S.x, S.z, 0.35); return true;
}
/** A place of his own has to be within reach of his gunner. */
export const astray = (m, p) => { if (!team(m) || m.role !== 1 || !m.mate) return false; const o = spotOf(m.mate); return Math.hypot(p.x - o.x, p.z - o.z) > STRAY; };
/** Twice a second: a tube without a gunner goes to the man who carried the rockets, and two gunners in one team share the work again. */
export function stepTubes(sim) {
  const L = sim.alive.filter((m) => team(m) && !(m.fall > 0)); if (!L.length) return; for (const m of L) {
    const o = L.find((q) => q !== m && q.team === m.team); if (o && m.role === o.role) { const g = m.at || m.id < o.id ? m : o, l = g === m ? o : m; give(sim, g, 0); give(sim, l, 1); continue; }
    if (o || m.role === 0) { m.lone = 0; continue; } m.lone = (m.lone || 0) + 0.5; if (m.lone >= TAKES && !(m.near < 6)) { m.lone = 0; give(sim, m, 0); speak(sim, m, 'taketube'); }
  }
}
/** Hands him the part he has in the team, with what belongs to it. */
function give(sim, m, role) { if (m.role === role && (role ? !m.tube : m.tube)) return; Object.assign(m, { role, reloadT: 0, burst: 0, by2: null, mate: null, thinkT: 0 }); if (role) { m.arm = armOf(sim, 'g43'); m.tube = m.side = null; } else { m.tube = armOf(sim, UNITS.schreck.w); m.side = armOf(sim, 'm712'); m.arm = m.tube; } }
