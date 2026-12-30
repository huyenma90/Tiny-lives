// Courage. A man with friends beside him keeps his head; a man alone loses it sooner; a friend who falls or runs shakes everyone near him.
import { clamp } from './util.js';
import { shelterOf } from './shelter.js';
import { speak } from './speak.js';

/** How near, in metres, another man must be to count as standing with you, and how many of them it takes to be as steady as one can be. */
export const BESIDE = 9, ENOUGH = 4;

/** Counts who stands beside a man. m.bond: 0 alone, 1 among friends. Men who are running away are no comfort. */
export function company(sim, m) { let n = 0; sim.sb.each(m.x, m.z, BESIDE, (o) => { if (o !== m && !o.dead && !(o.fall > 0) && !(o.back > 0) && Math.hypot(o.x - m.x, o.z - m.z) < BESIDE) n++; }); m.mates = n; m.bond = clamp(n / ENOUGH); }
/** Something frightening happens to him. Friends and training take part of the weight. */
export function scare(sim, m, much) { if (m.hero) return; m.fear = Math.min(1, m.fear + much * (1.3 - 0.65 * (m.bond || 0)) * (1 - 0.3 * sim.lvl('nerve'))); }
/** Fear wears off, faster in company. */
export function calm(sim, m, dt) { m.fear = Math.max(0, m.fear - dt * 0.12 * (1 + 0.5 * sim.lvl('nerve')) * (0.7 + 0.8 * (m.bond || 0))); }
/** Those near a man who falls or turns and runs see it happen. */
export function shake(sim, from, r, much) { sim.sb.each(from.x, from.z, r, (o) => { const d = Math.hypot(o.x - from.x, o.z - from.z); if (o !== from && !o.dead && !(o.fall > 0) && d < r) scare(sim, o, much * (1 - 0.5 * (d / r)) * (shelterOf(o)?.def.roof ? 0.4 : 1)); }); }
/** Nerves while he thinks: alone in the open with something coming, they go. Returns the word for running if he breaks. */
export function nerves(sim, m, near) {
  company(sim, m); const roof = shelterOf(m)?.def.roof; if (roof) return null;
  if (!m.mates && near < 16) { if (m.fear < 0.8) m.fear = Math.min(0.8, m.fear + 0.42 * (0.12 + 0.012 * (16 - near)) * (1 - 0.3 * sim.lvl('nerve'))); if (m.fear > 0.35) speak(sim, m, 'alone'); }
  else if (m.mates > 2 && near < 15 && m.fear > 0.08 && m.fear < 0.6) speak(sim, m, 'steady', 0.08);
  return near < 9 && m.fear > 0.7 + 0.27 * m.bond ? (m.mates ? 'shaken' : 'alone') : null;
}
/** How many creatures around him make a man give up his place. */
export const swamped = (m, crowd) => { const b = m.bond || 0; return crowd >= 7 + 5 * b || (crowd >= 5 + 3 * b && m.hp < m.max * 0.7); };
/** What the player is told: how he feels, from steady to broken. */
export const mood = (m) => (m.fear > 0.6 ? 'panic' : m.fear > 0.28 ? 'shaky' : (m.bond || 0) >= 0.5 ? 'steady' : 'calm');
