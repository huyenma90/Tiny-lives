// The cloud jelly: a bell of glass as wide as a house that drifts ten metres up, over the heads of the pack. What walks beneath it heals as fast as rifles wound it; whoever of ours
// stands beneath it is stung by its tentacles and cannot lift a hand. Nothing on the ground can hold it up: that is what the flak is for. Its own light gives away what it covers.
import { HQ } from './map.js';
import { shelterOf, roofed } from './shelter.js';
import { scare } from './morale.js';

/** every: seconds between two turns of it; r: how wide it heals, mend, most: what share of their strength it gives back each time, and how much at most; sting: how wide the tentacles hang, dmg: what they do each time,
 *  daze: how long a man is then good for nothing; glow: how far its light reaches and how bright it is; home: how near the command post it must be to go for that; slow: how much of its speed it keeps when it has run ahead of all the others. */
export const VEIL = { every: 0.5, r: 9.5, mend: 0.035, most: 60, sting: 4.2, dmg: 7, daze: 0.9, glow: 11, power: 0.5, home: 24, slow: 0.45 };
/** One step of it, beside its way through the air. */
export function jelly(sim, m, dt) {
  m.veilT = (m.veilT ?? sim.R() * VEIL.every) - dt; if (m.veilT > 0) return; m.veilT += VEIL.every; if (!m.out) return; let n = 0, led = 0, stung = null;
  sim.mb.each(m.x, m.z, VEIL.r + 4, (q) => { if (q === m || q.dead || q.under || q.def.veil || q.def.limb) return; led++; if (q.hp >= q.max || q.burn > 0 || sim.t < (q.mendT || 0) || Math.hypot(q.x - m.x, q.z - m.z) > VEIL.r) return; q.mendT = sim.t + VEIL.every * 0.8; q.hp = Math.min(q.max, q.hp + Math.min(VEIL.most, q.max * VEIL.mend)); n++; }); // two of them over one do not heal it twice
  sim.sb.each(m.x, m.z, VEIL.sting, (s) => { const w = shelterOf(s); if (s.dead || s.fall > 0 || s.inside || (w && roofed(w, s)) || Math.hypot(s.x - m.x, s.z - m.z) > VEIL.sting) return; sim.hitMan(s, VEIL.dmg, { x: m.x, z: m.z, open: 1, by: m }); if (!s.hero && !s.dead) { s.daze = Math.max(s.daze || 0, VEIL.daze); scare(sim, s, 0.08); } stung = s; });
  m.alone = led < 3; if (n) sim.emit('mend', { x: m.x, y: m.y, z: m.z, n, air: m.air, m }); if (stung) sim.emit('sting', { x: stung.x, y: stung.y + 1.4, z: stung.z, top: m.y + m.air });
}
/** What it goes for: nothing but the command post, once it hangs over it. */
export const over = (sim, m) => (Math.hypot(m.x - HQ.x, m.z - HQ.z) < VEIL.home && !sim.hq.dead ? sim.hq : null);
/** Its light falls on those beneath it. */
export function veilLight(sim, L) { for (const m of sim.monsters) if (m.def.veil && !m.dead && m.out) L.pool(m.x, m.z, VEIL.glow, VEIL.power); }
