// The tanks as one force. The command post spreads them over the three stretches of the front, left, centre and right, and sends one across
// when a stretch has lost its own or is hard pressed. Inside his stretch every crew thinks for itself: down to the water's edge while the beach
// is clear, fire as they come ashore, and before they are all round it back off up the beach with the gun still on them, first to the edge of
// the bluff, then behind it. When they are dealt with, forward again. What the player orders, and what an officer leads, is left alone.
import { clamp, angDiff } from './util.js';
import { coast, HQ } from './map.js';
import { send, wingOf } from './command.js';
import { berthFor } from './clear.js';
import { drive } from './soldiers.js';

/** The stretch of each wing in which tanks stand, from z to z. */
const SPAN = [[-134, -50], [-40, 40], [50, 134]];
/** How far down the beach from the shingle they go: past the last obstacles, some thirty metres short of the water. The edge of the bluff, the ground behind it, and the last line before the command post. Metres. */
const SHORE = 58, EDGE = [-60, -92], REAR = -116, YARD = HQ.x + 50;
/** How much faster a tank is forwards than backwards. */
export const BACKWARDS = 0.7;
/** How much of them has to be close before a crew gives ground: on the beach, and at the edge of the bluff, where the men are beside it. */
const PUSH = [1.5, 6];
/** From how far beyond that distance on it stops backing, and from how far on it goes forward again. Metres, and seconds of quiet before it does. */
const EASE = 11, CLEAR = 26, CALM = 3;
/** Below the first share of its strength a tank stays behind the bluff for the engineers, until it has the second. */
const SPENT = 0.45, FIT = 0.7;
/** Seconds between two looks at the whole front, and how long a tank that has been sent across stays there. */
const LOOK = 5, SETTLE = 30;

const far = (a, x, z) => Math.hypot(a.x - x, a.z - z), runs = (v) => !v.dead && !v.gone && !(v.burn > 0), might = (v) => (v.empty ? 0 : v.lack > 12 ? 0.3 : v.u.hp > 6000 ? 1.5 : 1);
const weight = (q) => clamp(q.def.hp / 150, 0.5, 14);
/** How close a crew lets it come: the bigger it is, the less. */
const keep = (q) => 20 + Math.min(14, q.def.hp / 180) + q.r;

/** Does this tank decide for itself where it stands? Not one that the player drives, or that he or the officer in it has sent somewhere. */
export const free = (v) => !!v.u.tank && runs(v) && !v.order && !v.helm && !v.crew?.[0]?.hero && (v.wing != null || !v.home);
/** What its crew is about, for the panel: 'shore', 'edge', 'rear' or 'yard' is where it stands or is going, 'back' while it gives ground, 'spent' when it waits for repairs, 'aid' on its way to a gap in the line. Null when somebody else decides. */
export const doing = (v) => (!free(v) || v.wing == null || v.hold ? null : v.aid ? 'aid' : v.back ? 'back' : v.spent ? 'spent' : v.line || null);
/** The stretch it counts for. */
export const wingAt = (v) => (v.order ? wingOf(v.order.z) : free(v) && v.wing != null ? v.wing : wingOf(v.home?.[1] ?? v.z));

// --- the command post: who goes where ---------------------------------------------------------------------------------------------
/** How much each stretch needs: as much as the next one while nothing is known, later by what has come ashore there over the last half a minute or so. */
function needs(sim) { const W = sim.cmd?.on ? sim.cmd.wings : null, P = (sim.surge ||= [0, 0, 0]); for (let i = 0; i < 3; i++) P[i] += ((W ? W[i].tide : 0) - P[i]) * 0.02; const all = P[0] + P[1] + P[2]; return P.map((p) => 1 + (clamp((3 * p) / (all || 1), 0.5, 2.2) - 1) * clamp((all - 15) / 45)); }
const ORDER = [1, 0, 2];
/** Gives every tank that has none a stretch of the front, and now and then moves one from where it is missed least to where it is needed most. */
export function deploy(sim) {
  const T = sim.vehicles.filter((v) => v.u.tank && runs(v)), S = [0, 0, 0], N = [0, 0, 0], need = needs(sim), put = (v, i, k = 1) => { S[i] += k * might(v); N[i] += k; }; for (const v of T) if (!free(v) || v.wing != null) put(v, wingAt(v)); let moved = false;
  for (const v of T) if (free(v) && v.wing == null) { let b = 1, bs = 1e9; for (const i of ORDER) { const s = (S[i] + might(v)) / need[i] + (N[i] ? 0 : -9); if (s < bs - 1e-6) { bs = s; b = i; } } v.wing = b; v.slot = null; put(v, b); moved = true; }
  if (sim.t >= (sim.armourT || 0) && (sim.phase === 'night' || sim.phase === 'prep')) {
    sim.armourT = sim.t + LOOK; const load = (i) => S[i] / need[i], lo = [...ORDER].sort((a, b) => load(a) - load(b))[0]; let best = null, bd = 1e9;
    for (const v of T) { const i = v.wing; if (!free(v) || i == null || i === lo || v.aid || v.hold || v.spent || v.back || N[i] < 2 || (v.sentT || 0) > sim.t) continue; const out = sim.phase === 'night' && v.x > EDGE[0] + 14; if (v.near < (out ? 60 : 34) || (N[lo] && (S[lo] + might(v)) / need[lo] > load(i) * (out ? 0.65 : 0.75))) continue; /* down on the beach it has to be worth the risk */ const d = far(v, EDGE[0], clamp(v.z, ...SPAN[lo])) - load(i) * 20; if (d < bd) { bd = d; best = v; } }
    if (best) { best.wing = lo; best.slot = null; best.sentT = sim.t + SETTLE; best.over = true; moved = true; if (sim.phase === 'night' && sim.cmd?.on) send(sim, sim.cmd, 'tank', lo, 'hq', { x: EDGE[0], z: (SPAN[lo][0] + SPAN[lo][1]) / 2 }); }
  }
  if (moved || sim.armourN !== T.length) { sim.armourN = T.length; for (const i of ORDER) line(sim, T, i); }
}
/** Spreads the tanks of one stretch evenly along it, without one crossing the other's way. */
function line(sim, T, i) { const L = T.filter((v) => free(v) && v.wing === i).sort((a, b) => a.z - b.z), [a, b] = SPAN[i]; L.forEach((v, k) => { const z = a + ((k + 0.5) * (b - a)) / L.length; if (!v.slot || Math.abs(v.slot.z - z) > 9) { v.slot = { z, shore: null, edge: null, rear: null, yard: null }; v.calm = CALM; } }); }

/** The place for a tank at one of the three lines, worked out when it is first needed. */
function spot(sim, v, k) {
  const s = v.slot; if (s[k]) return s[k]; if (k === 'shore') return (s[k] = [coast(s.z) + SHORE, s.z]); if (k === 'rear') return (s[k] = berthFor(sim, REAR, s.z * 0.8, v)); if (k === 'yard') return (s[k] = berthFor(sim, YARD, s.z * 0.4, v));
  let best = [EDGE[1], s.z], bs = -1e9; for (let x = EDGE[0]; x >= EDGE[1]; x -= 4) { const [a, b] = sim.nav.roomy(x, s.z), y = sim.map.height(a, b) + 2.3; if (Math.hypot(a - x, b - s.z) > 9) continue; let n = 0; for (const u of [-42, -22, -4, 20, 42]) for (const d of [-20, 0, 20]) if (sim.sees(a, y, b, coast(b + d) + u, sim.map.height(coast(b + d) + u, b + d) + 1, b + d, 7)) n++; for (const o of sim.vehicles) if (o !== v && !o.gone && Math.hypot((o.slot?.edge || [o.x])[0] - a, (o.slot?.edge || [0, o.z])[1] - b) < 11) n -= 6; n -= sim.map.slope(a, b) * 6; if (n > bs) { bs = n; best = [a, b]; } } return (s[k] = best); // from where it sees most of the slope and the beach
}

// --- the crew: how close are they? ------------------------------------------------------------------------------------------------
/** What is near the tank on the ground. push: too close. wide: nearly. ahead: in the way forward. dx, dz: where most of it is. */
function look(sim, v) {
  const T = { push: 0, wide: 0, ahead: 0, dx: 0, dz: 0 }; for (const q of sim.monsters) { if (q.dead || q.under || q.air > 1) continue; const dx = q.x - v.x, dz = q.z - v.z; if (Math.abs(dx) > 75 || Math.abs(dz) > 75) continue; const r = Math.hypot(dx, dz), k = keep(q), w = weight(q); if (r < k + CLEAR) T.ahead += w; if (r >= k + EASE) continue; T.wide += w; T.dx += (dx / (r || 1)) * w; T.dz += (dz / (r || 1)) * w; if (r < k) T.push += w; } if (T.wide) { T.dx /= T.wide; T.dz /= T.wide; } return T;
}
/** Sends it there, backwards if that is where its tail points. Not if most of them are on that side: then it stays and fights. */
function go(sim, v, k, T = null) {
  const [x, z] = spot(sim, v, k); drive(sim, v, x, z); const p = v.path; if (!p || v.short) { v.path = null; v.calm = -6; return false; } /* no way there just now */ if (T) while (p.length > 2 && far(v, p[0], p[1]) < 3.6) p.splice(0, 2); /* no step towards them first */ let i = 0; while (i < p.length - 2 && far(v, p[i], p[i + 1]) < 11) i += 2; const a = Math.atan2(p[i] - v.x, p[i + 1] - v.z); if (T && Math.sin(a) * T.dx + Math.cos(a) * T.dz > 0.3) { v.path = null; return false; }
  v.slot[k] = v.home = p.slice(-2); v.line = k; v.rev = !!T && Math.abs(angDiff(v.yaw, a)) > 1.2; return true;
}
/** Twice a second, as long as the crew is complete: forward, stand, or back. */
export function think(sim, v) {
  if (v.wing == null || !v.slot) deploy(sim); if (!v.slot || v.hold || v.aid || (sim.phase !== 'night' && sim.phase !== 'prep')) { v.back = false; return; }
  v.spent = v.hp < v.max * (v.spent ? FIT : SPENT); const T = look(sim, v), on = v.path && v.way === 'on', edge = spot(sim, v, 'edge'), rear = spot(sim, v, 'rear'), alarm = v.x < EDGE[0] + 14 && sim.cmd?.holes.some((h) => h.hq && !h.over);
  if (v.back) { if (v.path && T.wide >= PUSH[0]) { v.ease = 0; return; } if (v.path && (v.ease = (v.ease || 0) + 0.5) < 1.5) return; v.back = false; v.path = null; v.calm = 0; }
  const high = v.x < edge[0] + 6; /* up on the bluff already */ if (T.push >= PUSH[+high] || (v.spent && T.push >= PUSH[0])) {
    if (sim.t < (v.stuckT || 0)) return; const to = !high ? 'edge' : v.x > REAR + 6 && far(v, ...rear) > 7 ? 'rear' : v.x > YARD + 8 ? 'yard' : null; if (to && go(sim, v, to, T)) { v.back = true; v.way = 'back'; v.ease = 0; } else { v.stuckT = sim.t + 2; if (on) v.path = null; } return;
  }
  if (T.wide >= PUSH[0]) { v.calm = 0; if (on) v.path = null; return; } // near enough: it stands and fires
  v.calm = T.ahead < PUSH[0] ? (v.calm || 0) + 0.5 : 0; if (v.path || v.aside || v.calm < CALM) return; const to = alarm ? 'yard' : v.spent ? 'rear' : v.over || v.u.tank.quad ? 'edge' /* open at the top, thin plates, and it reaches far: it stays up there */ : 'shore', g = spot(sim, v, to); if (far(v, ...g) < 5) { v.over = false; return; } if (go(sim, v, to)) v.way = 'on'; else if (to === 'shore' && far(v, ...edge) > 6 && go(sim, v, 'edge')) v.way = 'on';
}
