// The urchin: a ball of spines as high as a shed. It rolls up the beach faster than a man runs, over sandbags and wire and whoever stands in its way, but it
// cannot roll over steel: on hedgehogs and dragon's teeth it sits fast, opens, gnaws at them, and shows its soft inside. When it dies it bursts, and
// its spines do not ask whom they hit: in the open they go through our men, and through the small ones that walk beside it.
import { shelterOf, roofed } from './shelter.js';
import { nearest } from './speak.js';

/** stops: the works it sticks on; hold: for how long, wear: what that costs the work altogether, free: how long it then rolls past everything; bare: what a hit does to it while it sits there;
 *  ram: what it does to a man it rolls over, every so many steps, from what speed; wire: what it does to wire in a second;
 *  r, men, own: how far its spines fly when it bursts, and what they do to a man and to one of its own kind close by; low: what is left of it for a man in a hole. */
export const ROLL = { stops: new Set(['hedgehog', 'teeth']), hold: 5, wear: 620, free: 2.4, bare: 1.6, ram: 26, every: 6, fast: 2.6, wire: 260, r: 6.5, men: 62, own: 150, low: 0.3 };

/** It has run onto steel. True if it is caught. */
export function snag(sim, m, s) {
  if (m.stuck > 0 || sim.t < (m.freeT || 0)) return false; m.stuck = ROLL.hold; m.snagged = s; m.speed = 0; m.hop = m.hopY = 0; m.animT = 0; sim.emit('clang', { x: m.x + (s.x - m.x) * 0.5, y: m.y + 0.8, z: m.z + (s.z - m.z) * 0.5, big: true, a: 0 }); nearest(sim, m.x, m.z, 'snag', 60); return true;
}
/** One step of it. True while it is caught: then it does nothing else. */
export function roll(sim, m, dt) {
  if (m.stuck > 0) {
    const s = m.snagged; m.stuck -= dt; m.speed = 0; m.y = sim.map.height(m.x, m.z); m.target = null; m.atk = 0; if (m.anim !== 'attack' || m.animT > 1.5) { m.anim = 'attack'; m.animT = 0; m.alt = !m.alt; }
    if (s && !s.dead) sim.hitStruct(s, (ROLL.wear / ROLL.hold) * dt); if (!s || s.dead || m.stuck <= 0) { m.stuck = 0; m.snagged = null; m.freeT = sim.t + ROLL.free; m.anim = 'idle'; } return true;
  }
  if (m.speed > ROLL.fast && (sim.tick + m.id) % ROLL.every === 0) sim.sb.each(m.x, m.z, m.r + 0.9, (s) => { if (s.dead || s.fall > 0 || s.up || shelterOf(s) || Math.hypot(s.x - m.x, s.z - m.z) > m.r + 0.5 || Math.abs(s.y - m.y) > 1.5) return; sim.hitMan(s, ROLL.ram, { x: m.x, z: m.z, by: m }); sim.emit('claw', { x: s.x, y: s.y + 0.8, z: s.z, tk: 'm', big: false }); });
  return false;
}
/** It bursts. */
export function spines(sim, m, by) {
  const r = ROLL.r * m.scale; sim.emit('spines', { x: m.x, y: m.y + 1.2, z: m.z, r }); if (m.y < -1) return;
  sim.sb.each(m.x, m.z, r, (s) => { const d = Math.hypot(s.x - m.x, s.z - m.z), w = shelterOf(s); if (d > r || s.dead || s.fall > 0 || s.inside || (w && roofed(w, s)) || Math.abs(s.y - m.y) > 3) return; sim.hitMan(s, ROLL.men * (1 - 0.6 * (d / r)) * (w ? ROLL.low : 1), { x: m.x, z: m.z, open: 1, by: m }); });
  const L = []; sim.mb.each(m.x, m.z, r, (q) => { if (q !== m && !q.dead && !q.under && !(q.air > 3) && !(q.def.armour >= 0.3)) { const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < r) L.push([q, d]); } }); for (const [q, d] of L) sim.hurt(q, ROLL.own * (1 - 0.5 * (d / r)), { x: m.x, z: m.z, by });
}
