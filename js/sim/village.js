// The village houses as the battle sees them: nobody builds or repairs them, creatures leave them alone as long as they are
// empty, and the player can go in and hide. Then whatever wants him has to bring the house down first.
// What stands inside and where its walls are: js/sim/homes.js.
import { HALL, VILLAGE, PLAN, doorstep, sill } from './homes.js';
import { VILLAS } from './map.js';

const KIND = (k, hp) => ({ hp, box: [HALL[k].outX, HALL[k].outZ], h: 5, roof: 1, fixed: 1, round: 1, ward: 'shut', slit: 0.22, men: 99, detour: 0 });
const DEF = { cottage: KIND('cottage', 2400), barn: KIND('barn', 2200) };
/** The houses of the map that still stand, as blocks for everybody but the player. hp: what a saved game says is left of each (0 to 1). */
export function village(map, hp = []) {
  const L = VILLAGE.map(([plan, x, z, yaw], i) => { const k = PLAN[plan].k, def = DEF[k], left = hp[i] ?? 1; return { id: -1 - i, home: 1, k, def, plan, x, z, y: map.height(x, z), yaw, built: 1, hp: def.hp * left, max: def.hp, dead: left <= 0, ajar: 0, crew: [], flash: 0 }; });
  map.blocks = map.blocks.filter((b) => !b.home); for (const s of L) if (!s.dead) { const q = { x: s.x, z: s.z, yaw: s.yaw, hw: s.def.box[0], hd: s.def.box[1] }; map.blocks.push({ ...q, h: s.def.h, home: s }); map.pits.push({ ...q, hw: q.hw + 0.5, hd: q.hd + 0.5 }); } map.version++; return L; // no grass grows through a floor
}
/** What the tall house that stands here looks like inside. */
export const villaPlan = (x, z) => { let n = 0; VILLAS.forEach(([a, b], i) => { if (Math.hypot(a - x, b - z) < Math.hypot(VILLAS[n][0] - x, VILLAS[n][1] - z)) n = i; }); return `villa${n + 1}`; };
/** The doors swing open for the player, and that of the command post for everybody. */
export function stepHalls(sim, dt) {
  const open = (s, near) => { s.ajar = Math.max(0, Math.min(1, (s.ajar || 0) + (near ? dt * 3.5 : -dt * 2))); }, m = sim.hero, at = (s, o, r) => { const [x, z] = sill(s); return Math.hypot(o.x - x, o.z - z) < r; };
  for (const s of sim.homes) if (!s.dead) open(s, m && at(s, m, 1.9)); const q = sim.hq, [x, z] = sill(q); let near = false; if (!q.dead) sim.sb.each(x, z, 3.2, (o) => { if (!near && !o.dead && (o.moving || o.hero) && Math.hypot(o.x - x, o.z - z) < (o.hero ? 2 : 3)) near = true; }); open(q, near);
}
/** A house comes down on whoever is in it. What is left is rubble, and cover. */
export function collapse(sim, s) {
  if (s.dead) return; s.dead = true; s.hp = 0; sim.map.blocks = sim.map.blocks.filter((b) => b.home !== s); const c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const u of [-2.3, 2.3]) { const x = s.x + u * c, z = s.z - u * n; sim.emit('wreck', { k: 'villa', x, y: s.y, z, yaw: s.yaw, home: s.k, tip: null, mute: u > 0 }); sim._put('rubble', x, z, s.yaw, 1); }
  for (const m of sim.soldiers) if (m.room === s) { putOut(sim, m); sim.hitMan(m, 75, { blast: 1 }); } sim.nav.settle(); sim.pending = true;
}
/** Out on the step before the door, when he cannot stay inside. */
export function putOut(sim, m) { [m.x, m.z] = doorstep(m.room); m.px = m.x; m.pz = m.z; m.room = null; m.y = m.py = sim.map.height(m.x, m.z); }
