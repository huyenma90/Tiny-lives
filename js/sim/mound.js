// The heap of the dead: all those who stayed on the beach, in one. It is slow, and it stops wherever enough of them lie and takes them in: every body makes it whole again and
// larger. Each quarter of its strength that is shot off it falls from it as drowned men who walk on, and when it breaks down a dozen more get up. The dead do not burn twice: fire
// eats it faster than anything, and while it burns it cannot feed.
import { spawnMonster } from './monsters.js';
import { nearest } from './speak.js';
import { scare } from './morale.js';

/** r: how near the dead must lie, least: how many it stops for, most: how many it takes at once; at, time: when in it they are gone, and how long it takes (the clip `cast`); cd: between two; cold: when they have sunk too deep into the ground for it; drag: how fast it rakes them in;
 *  heal: what share of its strength each gives back, max: how much stronger each makes it for good, full: and how strong it gets that way; size, big: the same for how large it is;
 *  shed: how many fall from it at each quarter, spill: and when it breaks down; fire: how much faster it burns than the others. */
export const MAW = { r: 6, least: 4, most: 14, at: 0.95, time: 2, cd: 7, cold: 40, drag: 4, heal: 0.022, max: 0.008, full: 1.5, size: 0.006, big: 1.25, shed: 7, spill: 14, fire: 2.4 };
/** The dead it can get at. */
export const near = (sim, m) => sim.corpses.filter((c) => !c.gone && !c.fling && !c.def.boss && !c.def.limb && !c.def.shell && !c.def.veil && !(c.taken > sim.t) && c.animT > 1 && c.animT < MAW.cold && c.y > -0.6 && Math.hypot(c.x - m.x, c.z - m.z) < MAW.r * m.scale);
/** Drowned men get up around it. */
function rise(sim, m, n, wide) { if (sim.phase !== 'night' && sim.phase !== 'dawn') return; for (let i = 0; i < n && sim.monsters.length < 1300; i++) { const a = (i / n) * Math.PI * 2 + sim.R() * 0.6, r = wide * sim.R.range(0.55, 1), q = spawnMonster(sim, 'drowned', m.x + Math.sin(a) * r, m.z + Math.cos(a) * r, m.hard, m.grit); q.look = 'drowned'; q.out = true; q.born = 1; q.rise = 0; q.animT = 0; q.yaw = a; } }

/** What it was raking in stays where it is. */
function drop(m) { for (const c of m.meal || []) { c.px = c.x; c.pz = c.z; c.taken = 0; } m.meal = null; }
/** One step of it. True while it feeds. */
export function mound(sim, m, dt) {
  const lost = Math.floor(4 * (1 - m.hp / m.max)); if (lost > (m.shed || 0) && lost < 4) { m.shed = lost; rise(sim, m, MAW.shed, m.r + 1.4); sim.emit('shed', { x: m.x, y: m.y + 2, z: m.z, r: m.r }); }
  if (m.feed >= 0) {
    const was = m.feed; m.feed += dt; m.speed = 0; m.anim = 'cast'; m.animT = m.feed; if (m.burn > 0) { drop(m); m.feed = -1; m.feedT = MAW.cd; m.anim = 'idle'; return false; }
    if (m.feed > 0.3 && was < MAW.at) for (const c of m.meal) { const d = Math.hypot(c.x - m.x, c.z - m.z), k = Math.min(Math.max(0, d - m.r * 0.7), MAW.drag * dt) / (d || 1); c.px = c.x; c.pz = c.z; c.x += (m.x - c.x) * k; c.z += (m.z - c.z) * k; } // raked in
    if (was < MAW.at && m.feed >= MAW.at) { const L = m.meal.filter((c) => !c.gone && !c.fling); for (const c of L) c.gone = true; const n = L.length; m.max = Math.min(m.max0 * MAW.full, m.max + m.max0 * MAW.max * n); m.hp = Math.min(m.max, m.hp + m.max0 * MAW.heal * n); m.scale = Math.min(MAW.big, m.scale + MAW.size * n); m.r = m.def.r * m.scale; m.fed = (m.fed || 0) + n; sim.emit('feast', { x: m.x, y: m.y, z: m.z, m, L: L.map((c) => [c.x, c.y, c.z]) }); nearest(sim, m.x, m.z, 'feast', 70); sim.sb.each(m.x, m.z, 22, (s) => { const d = Math.hypot(s.x - m.x, s.z - m.z); if (d < 22 && !s.hero) scare(sim, s, 0.25 * (1 - d / 24)); }); }
    if (m.feed >= MAW.time) { m.feed = -1; m.feedT = MAW.cd; m.anim = 'idle'; } return m.feed >= 0;
  }
  m.max0 ??= m.max; m.feedT = (m.feedT ?? 2) - dt; if (m.feedT > 0 || !m.out || m.atk > 0 || m.burn > 0) return false; m.feedT = 0.5; if ((m.hp >= m.max && m.max >= m.max0 * MAW.full) || near(sim, m).length < MAW.least) return false; m.feed = 0; m.animT = 0; m.target = null; m.meal = near(sim, m).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)).slice(0, MAW.most); for (const c of m.meal) c.taken = sim.t + MAW.at + 0.2; return true;
}
/** It breaks down, and not all of it stays where it lies. */
export function spill(sim, m) { drop(m); rise(sim, m, MAW.spill, m.r + 2.2); }
