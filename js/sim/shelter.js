// What the works do for the men inside them.
//  - 'shut' works (bunker, gun nests, gun pits, tower): nothing on the ground reaches the men until the work itself is broken.
//    Only a roof also keeps out what comes from the air.
//  - The watch tower is a 'perch': whoever wants the men on it has to bring it down, whether he walks, flies or spits.
//  - 'front' works (foxhole, trench): a blow from the front mostly goes over the men, so creatures go round to the back.
//  - `duck` is the chance that something thrown from afar misses the men; `slit` the chance that it finds the gap in the concrete.
import { angDiff } from './util.js';
import { nearest } from './speak.js';
import { atDoor } from './room.js';
import { HALL, sill } from './homes.js';
import { CLEAR } from './climb.js';

export const FRONT = 1.7; // radians off straight ahead that still count as the front
/** The finished work a man is standing in, if any. */
export const shelterOf = (man) => (man.stair && !man.stair.s.dead && man.y - man.stair.s.y > CLEAR ? man.stair.s : man.deck && !man.deck.dead ? man.deck : man.room && !man.room.dead ? man.room : man.at && man.post?.s && !man.post.s.dead && man.post.s.built >= 1 ? man.post.s : null);
/** Must this creature break the work before it can touch the man? */
export const shutTo = (work, m, man) => !!work && (work.def.perch ? true : roofed(work, man) ? !gapes(work, m, man) : !m.def.fly && (work.def.ward === 'shut' || (work.k === 'hq' && (man.stair || man.deck || man.post?.h > 2))));
/** Has he a roof over his head there? In the command post only in its rooms, not behind the sandbags before it. */
export const roofed = (work, man) => !!(work.def.roof || (work.k === 'hq' && man?.room === work));
const onSill = (work, o, r) => { if (!HALL[work.k]) return atDoor(work, o, r); const [x, z] = sill(work); return Math.hypot(o.x - x, o.z - z) < r; };
/** The player stands in the open door of a bunker, with a creature on the step. */
const gapes = (work, m, man) => man.hero && work.ajar > 0.5 && man.room === work && onSill(work, man, 1.5) && onSill(work, m, 2.2 + m.r);
/** Neither shells nor gas get at the men in or on this work. */
export const covered = (work, man) => !!work && !!(roofed(work, man) || work.def.perch);
export const inFront = (work, x, z) => Math.abs(angDiff(work.yaw, Math.atan2(x - work.x, z - work.z))) < FRONT;
/** Where to go to get at a man in a hole: round the nearer end, then in from behind. */
export function wayRound(work, man, m, out) {
  const c = Math.cos(work.yaw), s = Math.sin(work.yaw), dx = m.x - work.x, dz = m.z - work.z, lx = dx * c - dz * s, lz = dx * s + dz * c, [hw, hd] = work.def.box, side = Math.abs(lx) > 0.5 ? Math.sign(lx) : m.id & 1 ? 1 : -1;
  let gx, gz; if (lz > -hd * 0.4 && Math.abs(lx) < hw + m.r + 0.35) { gx = side * (hw + m.r + 0.9); gz = Math.min(lz, hd + 1); } else if (lz > -hd - 0.3) { gx = side * (hw + m.r + 0.7); gz = -hd - 1.2; } else { gx = (man.x - work.x) * c - (man.z - work.z) * s; gz = -hd - 0.2; }
  out[0] = work.x + gx * c + gz * s; out[1] = work.z - gx * s + gz * c; return out;
}
/** Something thrown lands among men in a work. Returns what is left of the harm: 0 is a miss. */
export function thrownAt(sim, work, kind, from, memo, man) {
  if (work.def.perch) return 0; // it strikes the tower, not the men on it
  if (kind === 'spit' && sim.lvl('camo') && sim.R() < 0.25 * sim.lvl('camo')) return 0; // nets and turf: they aim at the wrong place
  if (roofed(work, man)) { if (kind === 'gas') return 0.2; if (kind !== 'spit' || !from) return 0; if (memo.has(work)) return memo.get(work); const open = (work.def.round || inFront(work, from[0], from[1])) && sim.R() < (work.def.slit || 0); memo.set(work, open ? 1 : 0); if (open) nearest(sim, work.x, work.z, 'slit', 6); if (open) sim.emit('slit', { x: work.x + Math.sin(work.yaw) * work.def.box[1], y: work.y + 1.5, z: work.z + Math.cos(work.yaw) * work.def.box[1] }); return open ? 1 : 0; }
  if (work.def.duck && kind === 'spit' && sim.R() < work.def.duck) return 0; return 1;
}
