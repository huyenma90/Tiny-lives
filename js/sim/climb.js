// The way up to a high place, and down again: the stairs inside the watch tower, the ladder on the flak tower, the one on the back
// wall of the command post. Nobody is lifted onto a platform: he goes to the foot, climbs step by step, and walks to his place.
//   m.stair = { s, u }   the work he is on, and how far along its way he is, in metres. At the end of it he is on the platform.
import { clamp, lerp, turnTo } from './util.js';
import { place } from './sim.js';

/** Corners of each way in the frame of the work: x to the right, y up, z to the front, and how the stretch that begins there is done:
 *  w walked, s steep stairs, l a ladder. The first two are on the ground, wherever that is. deck: corners on the way across the platform to its post with that number. */
export const WAY = {
  tower: { pts: [[2.75, 0, 1.14, 'w'], [1.32, 0, 1.14, 's'], [-0.86, 3.4, 1.14, 'w'], [-1.19, 3.4, 1.02, 'w'], [-1.19, 3.4, 0.66, 's'], [-1.19, 5.93, -0.9, 'w'], [-1.1, 5.93, -1.23, 'w'], [-0.34, 5.93, -1.23, 's'], [1.3, 8.56, -1.23, 'w'], [1.42, 8.6, -0.72]], deck: () => [] },
  flaktower: { pts: [[-1.475, 0, -4.3, 'w'], [-1.475, 0, -3.66, 'l'], [-1.475, 3.42, -3.32, 'w'], [-1.475, 3.4, -2.35]], deck: (i) => (i === 2 ? [[0.9, -1.95]] : []) },
  hq: { pts: [[7.2, 0, -8.6, 'w'], [7.2, 0, -7.72, 'l'], [7.2, 4.07, -7.32, 'w'], [7.2, 4.05, -6.2]], deck: () => [[7.2, -0.6], [5.0, 0.3]] },
};
/** The rungs of a ladder, in the frame of its work: the middle of the lowest one, how far one is above and behind the one below it, and how many there are; the rails go on for two more. They stand where kit.js and post.js build them. */
export const RUNGS = { flaktower: { at: [-1.475, 0.3, -3.32], up: [0.33, 0.03], n: 11 }, hq: { at: [7.2, 0.33, -7.388], up: [0.33, 0.0285], n: 13 } };
/** Metres in a second. */
const PACE = { w: 1.7, s: 1.25, l: 0.95 }, APART = 1.0;
/** Up here nothing from the ground reaches him any more. */
export const CLEAR = 2.2;

/** A tower that is brought down leans over for this long, slowly at first, until it lies on the ground. Returns its lean in radians. */
export const TOPPLE = 1.7, lean = (t) => (Math.PI / 2) * Math.pow(clamp(t / TOPPLE), 2.4);
/** Metres along the way that one round of the climbing poses takes. */
export const ROUND = { climb: 0.8, ladder: 0.683 };
/** The way of this work, measured on the map. */
export function wayOf(sim, s) {
  if (s._way) return s._way; const W = WAY[s.k]; if (!W) return null; const P = W.pts.map(([a, y, b, how], i) => { const [x, z] = place(s, a, b); return { x, z, y: i < 2 ? sim.map.height(x, z) : s.y + y, how, at: 0 }; });
  for (let i = 1; i < P.length; i++) P[i].at = P[i - 1].at + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y, P[i].z - P[i - 1].z); return (s._way = { P, len: P.at(-1).at, deck: (post) => W.deck(+post.key.split('-')[1]).map(([a, b]) => place(s, a, b)) });
}
export const footOf = (sim, s) => wayOf(sim, s).P[0];
/** The strip of ground at the foot of it, which has to stay free. */
export const doorstep = (s) => { const W = WAY[s.k]; if (!W) return null; const [a, b] = W.pts, [x, z] = place(s, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2); return { x, z, yaw: s.yaw, hw: Math.abs(a[0] - b[0]) / 2 + 0.4, hd: Math.abs(a[2] - b[2]) / 2 + 0.4 }; };
/** Can this post only be reached by climbing? */
export const upThere = (p) => !!p?.s && p.h > 1 && !!WAY[p.s.k];
/** Which stretch of the way is this? */
export function stretch(W, u) { let i = 0; while (i < W.P.length - 2 && u >= W.P[i + 1].at) i++; return i; }
/** Puts him where he is on his way: on the step under his feet, his face to the stairs whether he goes up or down them. */
export function setOn(sim, m) {
  const C = m.stair, W = wayOf(sim, C.s), i = stretch(W, C.u), a = W.P[i], b = W.P[i + 1], t = clamp((C.u - a.at) / (b.at - a.at || 1)); m.x = lerp(a.x, b.x, t); m.z = lerp(a.z, b.z, t); m.y = i ? lerp(a.y, b.y, t) : sim.map.height(m.x, m.z); C.how = a.how; C.yaw = Math.atan2(b.x - a.x, b.z - a.z); return i;
}
/** Is somebody else on it who is coming the other way, or right in front of him? */
function busy(sim, m, dir) {
  const C = m.stair, L = wayOf(sim, C.s).len; for (const o of sim.alive) { const q = o.stair; if (o === m || !q || q.s !== C.s || q.u >= L || q.u <= 0) continue; const d = (q.u - C.u) * dir; if (C.u <= 0 || C.u >= L) { if (q.dir === -dir || (d > 0 && d < APART)) return true; } else if (q.dir === dir && d > 0 && d < APART) return true; } return false;
}
/** Begins to climb: he has come to the foot of it. */
export function mount(m, s) { m.stair = { s, u: 0, dir: 1, how: 'w', yaw: m.yaw }; m.path = null; m.goal = { x: m.post.x, z: m.post.z, r: 0.3, p: m.post, up: 1 }; m.room = null; }
/** Across the platform, straight or round what stands on it. True when he is there. */
function across(sim, m, to, dt) { const dx = to[0] - m.x, dz = to[1] - m.z, d = Math.hypot(dx, dz), v = PACE.w * dt; if (d <= v) { m.x = to[0]; m.z = to[1]; return true; } m.x += (dx / d) * v; m.z += (dz / d) * v; m.yaw = turnTo(m.yaw, Math.atan2(dx, dz), dt * 9); m.speed = PACE.w; m.moving = true; return false; }

/**
 * One step of a man who is on the stairs or on the platform. He is on his way up as long as his post is up there, otherwise down.
 * Returns 'up' when he has reached his post, true while he is busy with it, false when he may do as he likes.
 */
export function stepClimb(sim, m, dt) {
  const C = m.stair, s = C.s; if (s.dead) { m.stair = null; m.plunge = 0; return true; } const W = wayOf(sim, s), up = upThere(m.post) && m.post.s === s, top = W.P.at(-1); if (m.at && up) return false; m.at = false; m.speed = 0; m.moving = false; m.anim = 'idle'; m.room = null; m.pitch *= 0.8;
  if (C.u >= W.len) { // on the platform
    C.u = W.len; m.y = s.y + WAY[s.k].pts.at(-1)[1]; const D = (C.D = up ? W.deck(m.post) : C.D || []); if (C.i > D.length) C.i = D.length; /* he was on the way to another place up here, a longer one */ if (up) { if (C.i == null) C.i = 0; const to = C.i < D.length ? D[C.i] : [m.post.x, m.post.z]; if (across(sim, m, to, dt)) { if (C.i >= D.length) return 'up'; C.i++; } }
    else { if (C.i == null) C.i = D.length; const to = C.i > 0 ? D[C.i - 1] : [top.x, top.z]; if (across(sim, m, to, dt)) { if (C.i > 0) C.i--; else if (!busy(sim, m, -1)) { C.dir = -1; C.u = W.len - 1e-3; C.i = null; } } }
    if (m.moving) m.anim = 'walk'; return true;
  }
  C.dir = up ? 1 : -1; if (busy(sim, m, C.dir)) { const keep = m.yaw; setOn(sim, m); m.yaw = keep; if (C.u <= 0 && C.dir < 0) m.stair = null; if (C.how !== 'w') m.anim = C.how === 'l' ? 'ladder' : 'climb'; return true; }
  const v = PACE[W.P[stretch(W, C.u)].how] * (0.8 + 0.2 * (m.hp / m.max)) * (1 + 0.08 * sim.lvl('boots')); C.u += v * C.dir * dt; if (C.u >= W.len) { C.u = W.len; C.i = null; m.x = top.x; m.z = top.z; m.y = top.y; return true; } if (C.u <= 0) { C.u = 0; setOn(sim, m); m.stair = null; m.thinkT = 0; return true; }
  setOn(sim, m); m.moving = true; m.speed = v; const steep = C.how !== 'w'; m.yaw = turnTo(m.yaw, steep || C.dir > 0 ? C.yaw : C.yaw + Math.PI, dt * 9); m.anim = steep ? (C.how === 'l' ? 'ladder' : 'climb') : 'walk'; m.phase += v * dt * (steep ? C.dir : 1); return true;
}

/** The player does it with his own legs: he goes the way he pushes, as far as the stairs allow it. (vx, vz) is that push, 0 to 1. */
export function heroClimb(sim, m, vx, vz, pace, dt) {
  const C = m.stair, W = wayOf(sim, C.s), i = stretch(W, C.u), dir = (j) => { const a = W.P[j], b = W.P[j + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return ((b.x - a.x) * vx + (b.z - a.z) * vz) / l; }; let f = dir(i);
  if (C.u > W.P[i + 1].at - 0.5 && i + 2 < W.P.length) { const g = dir(i + 1); if (Math.abs(g) > Math.abs(f)) f = g; } else if (C.u < W.P[i].at + 0.5 && i > 0) { const g = dir(i - 1); if (Math.abs(g) > Math.abs(f)) f = g; }
  const how = W.P[i].how, v = Math.min(pace, PACE[how] * (how === 'w' ? 1.5 : 1.35)) * clamp(f * 1.5, -1, 1); C.u += v * dt; C.dir = v < 0 ? -1 : 1; m.speed = Math.abs(v); m.phase += v * dt; const top = C.u >= W.len, out = C.u <= 0; C.u = clamp(C.u, 0, W.len); const { x, y, z } = m; setOn(sim, m); if (!C.slip) C.slip = [x - m.x, y - m.y, z - m.z]; const q = (C.left = Math.max(0, (C.left ?? 1) - dt * 3)); m.x += C.slip[0] * q; m.y += C.slip[1] * q; m.z += C.slip[2] * q; /* he steps over to the middle of the stairs, he is not put there */ return top ? 'top' : out ? 'out' : '';
}
/** Does this push take him from the ground onto the first step, or from the platform onto the last one? Then he is on the stairs. */
export function heroMounts(sim, m, vx, vz) {
  if (m.deck) { const W = wayOf(sim, m.deck); if (!W) return false; const n = W.P.length, b = W.P[n - 1], a = W.P[n - 2], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; if (Math.hypot(b.x - m.x, b.z - m.z) > 0.55 || ((a.x - b.x) * vx + (a.z - b.z) * vz) / l < 0.35) return false; m.stair = { s: m.deck, u: W.len - 0.02, dir: -1, how: 'w', yaw: 0 }; m.deck = null; return true; }
  for (const s of sim.structs) { if (!WAY[s.k] || s.built < 1 || s.dead || Math.abs(s.x - m.x) > 12 || Math.abs(s.z - m.z) > 12) continue; const W = wayOf(sim, s), a = W.P[0], b = W.P[1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, on = (m.x - a.x) * ux + (m.z - a.z) * uz, off = Math.abs((m.x - a.x) * uz - (m.z - a.z) * ux); if (off > 0.6 || on < -0.35 || on > l || ux * vx + uz * vz < 0.35) continue; if (s.def.bar?.includes(m.k)) return false; m.stair = { s, u: clamp(on, 0.02, l), dir: 1, how: 'w', yaw: 0 }; return true; } return false;
}
/** The foot of the stairs he stands at, for a word of advice. */
export function atFoot(sim, m, r = 1.7) { for (const s of sim.structs) if (WAY[s.k] && s.built >= 1 && !s.dead && Math.abs(s.x - m.x) < 14 && Math.abs(s.z - m.z) < 14) { const f = footOf(sim, s); if (Math.hypot(f.x - m.x, f.z - m.z) < r) return s; } return null; }
