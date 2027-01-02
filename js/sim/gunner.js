// A fixed machine gun in the player's hands: the one in a nest of sandbags and the one in a bunker. He takes the gunner's place, looks along the
// barrel, fires the gun's own belts and not the rounds he carries, and gives it back to the others when he goes.
import { clamp, angDiff } from './util.js';
import { STRUCTS } from './data.js';
import { place } from './sim.js';
import { rise } from './lay.js';
import { rim } from './solid.js';
import { ROOM, into } from './room.js';
import { armNow, fullMags, take } from './soldiers.js';
import { CRADLE, onTripod } from './muzzle.js';

/** How the gun behaves in his hands: the same words as HERO in hero.js. It stands on a tripod, so it hardly strays and comes back quickly. */
export const MOUNT = { per: 1 / 12, kick: 0.26, calm: 2.2, reach: 190, full: 90, still: 0.007, walk: 0.007, sight: 0.6, fov: 40 };
/** How high the barrel lies on the tripod when it is level, and where it passes over the tripod when it points down: it is tipped at the cradle, behind that. */
const HIGH = 1.15, DIP = 1.11;
/** His eye: metres above the barrel, behind the pivot and to the right, with his head up and with his cheek on the stock, where the sights line up. */
export const EYE = [[0.19, 0.47, 0], [0.098, 0.48, -0.012]];
/** How far it swings to either side and up, in radians. In a bunker the gap in the concrete is the limit, and below it the sill. */
const ARC = { nest: 2, casemate: 0.86 }, TOP = { nest: 0.9, casemate: 0.4 };
const NEAR = { nest: 1.9, casemate: 1.7 };

/** Is this work one whose gun he can take? */
const armed = (s) => s.def.gun === 'mg42' && !s.dead && s.built >= 1;
const seatOf = (s) => s.crew.find((p) => p.crew === 0);
/** The machine gun within his reach, if any. Into a bunker he has to go by the door first, and behind a nest he must not stand in front of the barrel. */
export function gunBy(sim, m) {
  if (m.deck || m.stair || m.ride) return null; let best = null, bd = 9;
  for (const s of sim.structs) { if (!armed(s) || Math.abs(s.x - m.x) > 5 || Math.abs(s.z - m.z) > 5) continue; const p = seatOf(s), d = p ? Math.hypot(p.x - m.x, p.z - m.z) : 9; if (d > NEAR[s.k] || d > bd || (ROOM[s.k] ? m.room !== s : into(s, m.x, m.z)[1] > 0.6)) continue; bd = d; best = s; }
  return best;
}
/** The gun he is serving already, before the player becomes him. */
export const gunOf = (m) => (m.at && m.post?.crew === 0 && m.post.s && armed(m.post.s) ? m.post.s : null);

/** He takes the gun. Whoever was at it moves over to a free place in the same work and waits there; without one he looks for another. */
export function takeGun(sim, m, s) {
  const p = seatOf(s); if (!p) return false; const o = p.by && p.by !== m.id ? sim.soldiers.find((q) => q.id === p.by) : null; sim._release(m); p.by = m.id; Object.assign(m, { post: p, at: true, gun: s, gunNear: null, x: p.x, z: p.z, y: p.y, room: ROOM[s.k] ? s : null, speed: 0, moving: false, run: false, reloadT: 0, fetchT: 0, meleeT: 0, recoil: 0, sight: 0, fireT: 0.15, gunT: sim.t, spare: null }); armNow(sim, m); if (!o) return true;
  const q = o.at && o.k !== 'officer' ? sim.posts.find((e) => e.s === s && e.crew < 0 && !e.by) : null; Object.assign(o, { post: null, at: false, goal: null, path: null, reloadT: 0, thinkT: 0.3, reT: 0 }); if (q) { take(sim, o, q); m.spare = o; stay(m); } return true;
}
/** The man beside him does not go off to another gun meanwhile. */
export const stay = (m) => { const o = m.spare; if (o) { if (o.dead || o.post?.s !== m.gun || o.post.crew >= 0) m.spare = null; else o.reT = 7; } };
/** He lets go of it and steps back, and the man he took it from takes it again. What he has fired off is missing from the gun until somebody brings more: he remembers which gun it was. */
export function dropGun(sim, m) { const s = m.gun; m.gun = null; m.reloadT = m.recoil = m.sight = 0; if (s && !s.dead) { if (short(sim, s)) m.gunRef = s; const [a, b] = STRUCTS[s.k].posts[0]; [m.x, m.z] = place(s, a, b - 0.75); } if (m.post) sim._release(m); const o = m.spare, p = o && s && !s.dead && o.post?.s === s && !o.dead ? seatOf(s) : null; m.spare = null; if (p && !p.by) take(sim, o, p); }
/** The player leaves him. If nobody waits for the gun, a rifleman or a submachine gunner goes on serving it by himself; the others have their own work to do. */
export function keepGun(sim, m) { if (!m.gun) return; if (!m.spare && (m.k === 'rifle' || m.k === 'smg')) m.gun = null; else dropGun(sim, m); }
/** Has this gun fired off any of its belts? */
export const short = (sim, s) => !!s && !s.dead && !!s.arm && (s.arm.mag < s.arm.d.mag || s.arm.mags < fullMags(sim, s.arm));
/** Has it nothing left at all? */
export const empty = (s) => !!s?.arm && !s.dead && s.arm.mag <= 0 && s.arm.mags <= 0;

const N = 72, rims = new Map(), rimOf = (k) => { let L = rims.get(k); if (!L) rims.set(k, (L = rim(k, DIP, 0.22, N, 0.55))); return L; };
/** The lowest it can point in a direction counted from straight ahead: over the bags, which lean with the slope they lie on, or over the sill of the gap. */
function low(s, w) {
  const R = ROOM[s.k], [, , on] = s.def.gunAt; if (R) return Math.atan(((R.gap.sill + 0.05 - s.def.gunAt[1] - DIP) / (R.front - on)) * Math.cos(w));
  const L = rimOf(s.k), i = (w / (2 * Math.PI)) * N - 0.5, a = Math.floor(i), at = (k) => L[((k % N) + N) % N], t = at(a) + (at(a + 1) - at(a)) * (i - a), out = 1.6; return Math.max(-0.6, Math.atan(t + 0.03 + (rise(s, Math.sin(w) * out, on + Math.cos(w) * out) - rise(s, 0, on)) / out));
}
/** The nearest to this direction that the gun can really be pointed: [yaw, pitch] on the map. */
export function layGun(s, yaw, pitch) { const w = clamp(angDiff(s.yaw, yaw), -ARC[s.k], ARC[s.k]); return [s.yaw + w, clamp(pitch, low(s, w), TOP[s.k])]; }
/** Points it there. The picture does this as well between two steps, so that the barrel does not lag behind his eye. */
export function pointGun(s, yaw, pitch) { const [a, b] = layGun(s, yaw, pitch); s.turret = angDiff(s.yaw, a); s.pitch = b; return [a, b]; }

/** A point that is tipped and turned with the gun: metres ahead of the tripod and above the barrel when it is level. */
function onGun(s, yaw, pitch, on, up, side = 0) { const [lx, ly, lz] = s.def.gunAt, [x, z] = place(s, lx, lz), c = Math.cos(pitch), n = Math.sin(pitch), far = on + CRADLE.back, top = up + HIGH - CRADLE.high, h = far * c - top * n - CRADLE.back; return { x: x + Math.sin(yaw) * h - Math.cos(yaw) * side, y: s.y + rise(s, lx, lz) + ly + CRADLE.high + far * n + top * c, z: z + Math.cos(yaw) * h + Math.sin(yaw) * side }; }
/** Where his eye is, for the picture and for the round. aim: 0 with his head up, 1 with his cheek on the stock. */
export const eyeAt = (s, yaw, pitch, aim = 0) => { const k = aim, [a, b] = EYE; const at = (i) => a[i] + (b[i] - a[i]) * k; return onGun(s, yaw, pitch, -at(1), at(0), at(2)); };
/** The mouth of its barrel, where it is drawn on the tripod. */
export const muzzleAt = (s, yaw, pitch) => { const [lx, ly, lz] = s.def.gunAt, [x, z] = place(s, lx, lz); return onTripod(x, s.y + rise(s, lx, lz) + ly, z, yaw, pitch); };
