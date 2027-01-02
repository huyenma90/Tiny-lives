// Over a wall by hand. Nobody walks through the sea wall or a row of sandbags: where the way leads across one he puts his hands on top, pulls
// himself up, gets a foot on it, swings the other leg across and drops down behind it. What is no higher than his knee he steps over.
//   m.vault = { k, u, ... }   which of the WAYS it is, and how far he has got, from 0 to 1.
// The rules, the picture and the model baker (tools/bake/soldier.js) all read from here how he is carried along, so that his hands stay where he puts them.
import { lerp, smooth, turnTo } from './util.js';

/** From where he stands before it to where he stands behind it, in metres. */
export const SPAN = 1.5;
/** How high a thing each of them was made for, in metres, and how long it takes, in seconds. */
export const WAYS = { vault: { top: 1.24, time: 2.2 }, hurdle: { top: 0.92, time: 1.8 }, stile: { top: 0.56, time: 1.3 } };
/** How far forward and how high he has been carried at u: [metres, metres]. */
export const rides = (k, u) => [SPAN * smooth(0.1, 0.86, u), (WAYS[k].top - (k === 'stile' ? 0.05 : 0.35)) * (smooth(0.12, 0.48, u) - smooth(0.58, 0.86, u))];
/** What is a little higher or lower than what it was made for lifts him by the difference as long as he is on it. */
const onTop = (u) => smooth(0.04, 0.2, u) - smooth(0.62, 0.86, u);
/** Directions he tries besides the one he is going, in radians: a wall is climbed square on. */
const ASIDE = [0, -0.26, 0.26, -0.52, 0.52, -0.79, 0.79, -1.05, 1.05], FAR = 3.2, FREE = 0.9;
/** Where he wants to get is right behind it: then he comes down where he can walk there, or he has climbed along the wall and stands on the side he came from. In metres. */
const NEAR = 4;

/** Can he walk on from where he comes down to this place? Right at the foot of the wall he first takes half a step away from it. */
export const open = (f, A, x, z) => [0, 0.35].some((d) => f.clear(A.x1 + Math.sin(A.yaw) * d, A.z1 + Math.cos(A.yaw) * d, x, z));
/** Where he could cross what stands before him, when he wants to go in the direction (ux, uz): null when it is too high or too wide. f: js/sim/feet.js. to: where he wants to get in the end. He does not climb where that brings him no farther. */
export function across(f, x, z, ux, uz, to = null) {
  const way = Math.atan2(ux, uz); let best = null, least = 1e9; for (const o of ASIDE) {
    const s = Math.sin(way + o), c = Math.cos(way + o); let a = -1, b = -1, h = 0; for (let d = 0; d <= FAR; d += 0.05) { const X = x + s * d, Z = z + c * d; if (f.at(X, Z)) { const t = f.height(X, Z); if (!t || (a < 0 && d > FREE)) break; if (a < 0) a = d; h = Math.max(h, t); } else if (a >= 0) { b = d; break; } }
    if (b < 0) continue; let cost = b - a + a * 0.5 + Math.abs(o) * 0.35; const mid = (a + b) / 2, wide = (b - a) / 2 + 0.05, half = Math.max(SPAN / 2, wide), far = f.at(x + s * (mid + half), z + c * (mid + half)) ? wide : half, X = x + s * (mid + far), Z = z + c * (mid + far); if (to) { const p = to[0] - x, q = to[1] - z, l = Math.hypot(p, q) || 1; if (((X - x) * p + (Z - z) * q) / l < Math.min(0.75, l * 0.6)) continue; if (!f.at(...to) && !open(f, { x1: X, z1: Z, yaw: way + o }, ...to)) { if (l < NEAR) continue; cost += 3; } } if (cost >= least) continue; least = cost; best = { x0: x + s * (mid - half), z0: z + c * (mid - half), x1: X, z1: Z, yaw: way + o, h };
  } return best;
}
/** He begins to climb over it. */
export function vault(m, A) { const k = A.h > 1.08 ? 'vault' : A.h > 0.74 ? 'hurdle' : 'stile'; m.vault = { ...A, k, u: 0, was: 0, d: A.h - WAYS[k].top, sx: m.x - A.x0, sz: m.z - A.z0 }; m.anim = k; m.animT = 0; m.speed = 0; m.clamber = 0; m.at = false; }
/** One step of it. True as long as he is busy with it. */
export function stepVault(sim, m, dt) {
  const V = m.vault; V.was = V.u; V.u = Math.min(1, V.u + dt / WAYS[V.k].time); const H = (x, z) => sim.map.height(x, z), [go, up] = rides(V.k, V.u), q = go / SPAN, slip = 1 - smooth(0, 0.14, V.u); m.x = lerp(V.x0, V.x1, q) + V.sx * slip; m.z = lerp(V.z0, V.z1, q) + V.sz * slip; m.y = lerp(H(V.x0, V.z0), H(V.x1, V.z1), q) + up + V.d * onTop(V.u);
  m.anim = V.k; m.animT = V.u * WAYS[V.k].time; m.speed = 0; m.moving = true;
  if (m.hero) { const I = sim.input || {}, P = I.tap; m.yaw = I.yaw ?? m.yaw; m.pitch = I.pitch ?? 0; if (P) P.fire = P.reload = P.melee = P.use = false; } /* he can look about, but both his hands are busy */ else { m.yaw = turnTo(m.yaw, V.yaw, dt * 9); m.pitch *= 0.8; }
  if (V.u < 1) return true;
  m.vault = null; m.y = H(m.x, m.z); m.feetX = m.x; m.feetZ = m.z; const P = m.path; if (P?.over) P.over = P.over.filter((p) => p[0] !== P[m.pi] || p[1] !== P[m.pi + 1]); return true;
}
/** Hit, or seized, while he is on it: he comes down on the side that is nearer. */
export function tumble(sim, m) { const V = m.vault; if (!V) return; m.vault = null; [m.x, m.z] = V.u < 0.45 ? [V.x0, V.z0] : [V.x1, V.z1]; m.y = sim.map.height(m.x, m.z); }
