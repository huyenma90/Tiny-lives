// The White Coat: what became of the men who did the injecting. It goes where the wounded are first: to a man who lies out there and has not been
// brought in, or else to the tent they were carried to, which it tears down. It kneels at his head and empties its belly into the nape of his neck.
// What gets up afterwards is no longer ours. When nobody is wounded it hunts men, never works or vehicles: whoever it strikes down it can use.
import { turnTo } from './util.js';
import { inBox } from './nav.js';
import { spawnMonster } from './monsters.js';
import { scare } from './morale.js';
import { nearest } from './speak.js';
import { behind } from './wall.js';
import { bury } from './roster.js';

/** seek: how far off it finds a wounded man; tent: and how far off a tent with wounded in it; time: how long the whole thing takes, and when in it the needle goes in and when the man is lost (the
 *  clip `inject` in the picture keeps the same times); nerve: what share of its strength it may lose before it lets go; rest: how long it then waits;
 *  fill: how many men its belly is good for. Empty, it is only one more creature, and a weak one. */
export const NEEDLE = { fill: 2, seek: 90, tent: 45, time: 4.6, in: 1.08, turn: 3.45, nerve: 0.2, rest: 1.4 };
/** How far from the spot he stood on his neck lies, along the way he faces, and where one kneels who bends over it: on his back his head is behind him. */
const NECK = [-1.1, 0.92], KNEEL = 1;
export const napeOf = (c) => { const d = NECK[c.side ? 1 : 0]; return [c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d]; };
const kneelAt = (c) => { const d = NECK[c.side ? 1 : 0], e = d + Math.sign(d) * KNEEL; return [c.x + Math.sin(c.yaw) * e, c.z + Math.cos(c.yaw) * e]; };
/** He lies where anybody can get at him: not in a tent, not already on a stretcher in the medics' hands. */
const lies = (c) => c.down && !c.bed && !c.litter?.on && !c.turned;
const open = (sim, x, z, r) => !sim.map.blocks.some((b) => inBox(b, x, z, r)) && !sim.nav.near(x, z)?.some((s) => !s.dead && s.def.box && !s.def.pass && !s.def.dig && inBox({ x: s.x, z: s.z, yaw: s.yaw, hw: s.def.box[0], hd: s.def.box[1] }, x, z, r));

/** The wounded man it goes for: the nearest that no other is after. Smoke hides him, and it does not reach through the sea wall. */
export function patient(sim, m) {
  let best = null, bd = NEEDLE.seek; for (const c of sim.wounded) {
    if (!lies(c) || (c.prick && c.prick !== m && !c.prick.dead && c.prick.sick === c) || (m.shun === c && sim.t < m.shunT)) continue; const d = Math.hypot(c.x - m.x, c.z - m.z) - (m.sick === c ? 6 : 0);
    if (d < bd && !(sim.smokes.length && d > 2.6 && sim.smoked(m.x, m.z, c.x, c.z) > 0.45)) { const [x, z] = kneelAt(c); if (open(sim, x, z, 0.3) && !behind(sim.map, c, x, z)) { bd = d; best = c; } }
  }
  return best;
}
const leave = (m) => { if (m.sick?.prick === m) m.sick.prick = null; m.sick = null; m.dose = -1; };

/** One step of it. True while it kneels: then nothing else is asked of it. */
export function coat(sim, m, dt) {
  if (m.dose >= 0) {
    const c = m.sick, was = m.dose; m.dose += dt; m.speed = 0; m.anim = 'inject'; m.animT = m.dose; m.y = sim.map.height(m.x, m.z);
    if (c && m.dose < NEEDLE.turn && (!lies(c) || m.max * NEEDLE.nerve < m.doseHp - m.hp)) { const hurt = lies(c); leave(m); m.restT = NEEDLE.rest; m.thinkT = 0; if (hurt) sim.emit('unprick', { m, x: m.x, z: m.z }); return true; } // shot off him, or somebody has carried him away
    if (c) { const [x, z] = kneelAt(c), [nx, nz] = napeOf(c), k = Math.min(1, dt * 7); m.x += (x - m.x) * k; m.z += (z - m.z) * k; m.yaw = turnTo(m.yaw, Math.atan2(nx - m.x, nz - m.z), dt * 7); if (was < NEEDLE.in && m.dose >= NEEDLE.in) { sim.emit('prick', { m, c, x: nx, y: c.y, z: nz }); nearest(sim, nx, nz, 'prick', 34); } if (m.dose >= NEEDLE.turn) { turn(sim, m, c); m.spent = (m.spent || 0) + 1; leave(m); m.dose = NEEDLE.turn; } }
    if (m.dose >= NEEDLE.time) { m.dose = -1; m.anim = 'idle'; } return m.dose >= 0;
  }
  if (m.restT > 0) { m.restT -= dt; if (m.sick) leave(m); return false; }
  const c = m.sick; if (!c) return false; if (!lies(c)) { leave(m); m.target = null; return false; }
  const [x, z] = kneelAt(c), d = Math.hypot(x - m.x, z - m.z); if (m.target?.sick === c) { m.target.x = x; m.target.z = z; m.target.y = c.y; }
  if (d < 6) { m.nearT = (m.nearT || 0) + dt; if (m.nearT > 9) { m.shun = c; m.shunT = sim.t + 20; m.nearT = 0; leave(m); m.target = null; return false; } } else m.nearT = 0; // something keeps it from him
  if (d < 0.55 && !(m.atk > 0) && Math.abs(c.y - m.y) < 1.2) { m.dose = 0; m.doseHp = m.hp; m.nearT = 0; m.target = null; m.speed = 0; }
  return m.dose >= 0;
}
/** The nearest tent in which wounded lie. */
function ward(sim, m) { let best = null, bd = NEEDLE.tent; for (const c of sim.wounded) { const s = c.bed; if (!s?.def?.care || s.dead) continue; const d = Math.hypot(s.x - m.x, s.z - m.z); if (d < bd) { bd = d; best = s; } } return best; }
/** What it wants next: the wounded first. Returns false when there are none in reach: then it goes for the nearest man on his feet. */
export function seek(sim, m) {
  if (m.restT > 0 || m.spent >= NEEDLE.fill) return false; const c = patient(sim, m); if (m.sick && m.sick !== c) leave(m); if (!c) { const s = ward(sim, m); if (!s) return false; m.target = s; m.tk = 's'; return true; } m.sick = c; c.prick = m; const [x, z] = kneelAt(c); m.target = { x, z, y: c.y, sick: c }; m.tk = 'w'; return true;
}
/** He gets up again, and not as one of ours. */
function turn(sim, m, c) {
  c.turned = true; c.down = false; c.gone = true; c.litter = null; const i = sim.wounded.indexOf(c); if (i >= 0) sim.wounded.splice(i, 1); sim.stats.lost++; sim.total.lost++; c.foe = m.k; bury(sim, c, 'turned'); sim.stats.turned = (sim.stats.turned || 0) + 1;
  const q = spawnMonster(sim, 'drowned', c.x, c.z, m.hard, m.grit); q.look = 'drowned'; q.out = true; q.rise = 0; q.born = 1; q.yaw = c.yaw; q.was = c.k; sim.emit('turned', { m: q, c, x: c.x, y: c.y, z: c.z });
  sim.sb.each(c.x, c.z, 14, (s) => { const d = Math.hypot(s.x - c.x, s.z - c.z); if (d < 14 && !s.hero && !(s.fall > 0)) scare(sim, s, 0.3 * (1 - d / 16)); }); nearest(sim, c.x, c.z, 'turned', 30);
}
