// The electric eel. It drags itself ashore, stops, and for a good second the charge climbs up its flanks where everybody can see it. Then it lets go: the bolt
// goes into one man and leaps from him to all who stand near enough, and from them on. Engines stop, lamps go out. Concrete keeps
// it out, distance between the men breaks the chain, rain makes it longer, and one that is hit hard while it charges loses the charge.
import { turnTo } from './util.js';
import { shelterOf, roofed } from './shelter.js';
import { nearest } from './speak.js';
import { scare } from './morale.js';

/** range: how far it throws; wind: how long it charges, time: and how long it takes altogether (the clip `cast` keeps the same times); cd: between two; jump: how far the bolt leaps from one to the next,
 *  wet: and how much farther in the rain; most: how many it can go through; man, fade: what it does to the first, and what is left after every leap; daze: how long a man is then good for nothing;
 *  car: what it does to a vehicle, stall: and how long that stands still; lamp: how near to the bolt lamps go out, for how long at least and at most;
 *  nerve: what share of its strength it must lose while it charges for the charge to go; rest: how long it then waits; least: how many it wants to be worth it. */
export const ARC = { range: 30, wind: 1.3, time: 2, cd: [7, 11], jump: 5.5, wet: 1.4, most: 9, man: 54, fade: 0.9, daze: 2.2, car: 170, stall: 5, lamp: 13, out: [6, 10], nerve: 0.1, rest: 3.5 };
/** Can the bolt go into him? Not under a roof, and not in a vehicle: there it goes into the vehicle. */
const bare = (s) => { if (s.dead || s.down || s.inside || s.up || s.fall > 0 || s.seized || s.gone) return false; const w = shelterOf(s); return !(w && roofed(w, s)); };
const car = (v) => !v.dead && !v.gone;
const leap = (sim) => ARC.jump * (sim.sky().rain ? ARC.wet : 1);

/** Whom it throws at: where the most stand near one another. */
function mark(sim, m) {
  const J = leap(sim), L = []; sim.sb.each(m.x, m.z, ARC.range, (s) => { const r = Math.hypot(s.x - m.x, s.z - m.z); if (r > ARC.range || !bare(s)) return; let n = 1; sim.sb.each(s.x, s.z, J, (o) => { if (o !== s && bare(o) && Math.hypot(o.x - s.x, o.z - s.z) < J) n++; }); L.push([Math.min(n, 6) - r * 0.06, s, 'm']); });
  for (const v of sim.vehicles) { const r = Math.hypot(v.x - m.x, v.z - m.z); if (car(v) && r < ARC.range && !(v.jolt > sim.t)) L.push([2.6 - r * 0.06, v, 'v']); } L.sort((a, b) => b[0] - a[0]);
  for (const [, T, tk] of L.slice(0, 4)) if (sim.wallAt(m.x, m.y + 2, m.z, T.x, T.y + 1.3, T.z) >= 1) return [T, tk]; return null;
}
/** The way of the bolt: [whom, what he is, out of which of them before him it leaps into him]. It branches: the next is always whoever stands nearest to one it has already. */
export function chain(sim, T, tk) {
  const J = leap(sim), C = [[T, tk, -1]], had = new Set([T]), L = []; const reach = (i) => { const a = C[i][0]; sim.sb.each(a.x, a.z, J, (s) => { const d = Math.hypot(s.x - a.x, s.z - a.z); if (d < J && !had.has(s) && bare(s)) L.push([d, s, 'm', i]); }); for (const v of sim.vehicles) { const d = Math.hypot(v.x - a.x, v.z - a.z) - 1.5; if (d < J && !had.has(v) && car(v)) L.push([d, v, 'v', i]); } };
  reach(0); while (C.length < ARC.most && L.length) { let b = 0; for (let i = 1; i < L.length; i++) if (L[i][0] < L[b][0]) b = i; const [[, s, k, from]] = L.splice(b, 1); if (had.has(s)) continue; had.add(s); C.push([s, k, from]); reach(C.length - 1); } return C;
}
function strike(sim, m) {
  const { T, tk } = m.zapAt, hx = m.x + Math.sin(m.yaw) * 2.6 * m.scale, hz = m.z + Math.cos(m.yaw) * 2.6 * m.scale, P = [[hx, m.y + 1.3 * m.scale, hz]]; if (T.dead || T.gone || Math.hypot(T.x - m.x, T.z - m.z) > ARC.range + 6 || (tk === 'm' && !bare(T))) { sim.emit('arc', { x: hx, y: P[0][1], z: hz, P: [...P, [hx + Math.sin(m.yaw) * 4, m.y, hz + Math.cos(m.yaw) * 4]], F: [-1, 0], n: 0 }); return; }
  const C = chain(sim, T, tk), F = [-1], deep = []; C.forEach(([s, k, from], i) => {
    deep[i] = from < 0 ? 0 : deep[from] + 1; F.push(from + 1);
    P.push([s.x, s.y + (k === 'v' ? 1.6 : 1.1), s.z]); const f = ARC.fade ** deep[i]; if (k === 'v') { sim.hitVehicle(s, ARC.car * f); if (!(s.burn > 0)) s.jolt = sim.t + ARC.stall; } else { sim.hitMan(s, ARC.man * f, { x: m.x, z: m.z, open: 1, by: m }); if (!s.dead && !s.hero) { s.daze = Math.max(s.daze || 0, ARC.daze * f * (1 - 0.3 * sim.lvl('nerve'))); scare(sim, s, 0.3); } } });
  if (!sim.lvl('power')) for (const s of sim.structs) if ((s.def.light || s.def.pool) && P.some((p) => Math.hypot(p[0] - s.x, p[2] - s.z) < ARC.lamp)) s.out = Math.max(s.out || 0, sim.R.range(...ARC.out));
  sim.emit('arc', { x: P[1][0], y: P[1][1], z: P[1][2], P, F, n: C.length }); nearest(sim, P[1][0], P[1][2], 'shock', 40);
}
/** One step of it. True while it charges and throws. `m.glow`: how much of the charge can be seen on it, 0 to 1. */
export function eel(sim, m, dt) {
  if (m.zap >= 0) {
    const was = m.zap, T = m.zapAt.T; m.zap += dt; m.speed = 0; m.anim = 'cast'; m.animT = m.zap; m.y = sim.map.height(m.x, m.z); m.glow = m.zap < ARC.wind ? (m.zap / ARC.wind) ** 1.6 : Math.max(0, 1 - (m.zap - ARC.wind) * 2.4);
    if (m.zap < ARC.wind) { m.yaw = turnTo(m.yaw, Math.atan2(T.x - m.x, T.z - m.z), dt * 3); if (m.zapHp - m.hp > m.max * ARC.nerve) { m.zap = -1; m.glow = 0; m.anim = 'idle'; m.zapT = ARC.rest; m.stun = Math.max(m.stun, 1); sim.emit('fizzle', { x: m.x, y: m.y + 1, z: m.z }); return false; } } // shot out of it
    else if (was < ARC.wind) strike(sim, m); if (m.zap >= ARC.time) { m.zap = -1; m.glow = 0; m.anim = 'idle'; m.zapT = sim.R.range(...ARC.cd); } return m.zap >= 0;
  }
  m.glow = 0; m.zapT = (m.zapT ?? sim.R.range(0.5, 3)) - dt; if (m.zapT > 0 || !m.out || m.atk > 0 || m.vault || (sim.phase !== 'night' && sim.phase !== 'dawn')) return false;
  const q = mark(sim, m); if (!q) { m.zapT = 0.8; return false; } m.zapAt = { T: q[0], tk: q[1] }; m.zap = 0; m.zapHp = m.hp; m.target = null; sim.emit('charge', { x: m.x, y: m.y + 1, z: m.z, T: ARC.wind, m }); return true;
}
