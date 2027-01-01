// An officer in a tank. He takes the commander's place in the hatch and leads from there: his own tank, those close by, which hear him over the
// wireless, and the men on foot around them. All of them are one squad. His orders move the tanks as they move the men, and the guns fire at what
// he points out. He gets in when the player sends him; of his own accord only if another officer stays with the men on foot.
import { HQ } from './map.js';
import { angDiff, clamp, turnTo } from './util.js';
import { aboard, callCrew, CREW, drive, leaveCar } from './soldiers.js';
import { carry, restock, rise, topman } from './hatch.js';
import { PISTOL, draw, gaze, scout } from './officer.js';
import { part } from './orders.js';
import { outlook } from './sight.js';
import { SQUAD } from './data.js';
import { speak } from './speak.js';

/** How many tanks follow his besides his own, from how far off they join him, how far they may drift before he loses them, how far behind the men
 *  they stand and how far beside each other. Metres. */
const MORE = 2, NEAR = 42, KEEP = 65, BEHIND = 11, ABREAST = [0, 10, -10];
/** Up to here they follow the men by themselves: the top of the bluff, from where the guns reach the whole beach. Only the player sends them down. */
const EDGE = -62;
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), runs = (v) => !v.dead && !v.gone && !(v.burn > 0);

/** The officer who commands this tank from its hatch, if there is one. */
export const chief = (v) => { const m = topman(v); return m?.k === 'officer' ? m : null; };
/** Does this man command the tank he sits in? */
export const commands = (m) => !!m?.inside && chief(m.ride) === m;
/** The officers among these, also those in the tanks among them. */
export const heads = (men) => [...new Set(men.map((m) => (m.vehicle ? chief(m) : m)).filter((m) => m?.k === 'officer' && !m.dead))];
/** How many he has something to say to: men and tanks. */
export const strength = (S) => (S ? S.men.length + (S.cars?.length || 0) : 0);

/** Has the tank room for an officer? One is enough, and one who is on his way counts. */
export const wants = (v) => !!v?.u?.tank && runs(v) && !(v.crew || []).some((m) => m.k === 'officer');
/** Sends him to a tank. Its crew stays as it is until he is there. */
export function enter(sim, v, o) { leaveCar(sim, o); o.want = 'idle'; o.spot = o.toss = o.depot = null; o.back = o.throwT = o.fetchT = 0; callCrew(sim, v, o); }
/** He is in: the man who has commanded so far makes room for him and goes on as a rifleman. */
export function takeOver(sim, v, o) { const L = v.crew.filter((m) => m !== o); v.crew = [o, ...L]; if (v.crew.length > CREW) leaveCar(sim, L.find((m) => !m.inside) || L[0]); o.view = null; o.viewT = 0; o.hatch = 0; o.target = o.goal = o.path = null; carry(v); }
/** The player steps up to a tank and climbs in. */
export function climbIn(sim, v, o) { leaveCar(sim, o); callCrew(sim, v, o); o.inside = o.up = true; o.room = o.deck = o.stair = null; takeOver(sim, v, o); }

/** One step of an officer in the hatch. */
export function stepChief(sim, o, v, dt) {
  const S = o.squad, a = o.arm; v.helm = null; o.near = v.near; o.at = o.moving = false; o.speed = 0; o.want = 'mount'; if (o.signT > 0) o.signT -= dt; o.thinkT -= dt;
  if (o.thinkT <= 0) { o.thinkT = 0.5; if (sim.t > (o.viewT || 0)) { o.viewT = sim.t + 3; o.view = outlook(sim, o.x, o.y + 1.65, o.z); } if (S) lookout(sim, o, S, v); }
  if (rise(sim, o, dt)) { o.target = null; o.anim = 'idle'; o.pitch *= 0.8; return; } if (o.reloadT > 0 && (o.reloadT -= dt) <= 0 && a.mags > 0) { a.mags--; a.mag = a.d.mag; }
  if (sim.tick % 6 === o.id % 6 || o.target?.dead || o.target?.under) o.target = nearby(sim, o); if (o.target) { draw(sim, o, a, o.target, dt); if (a.mag + a.mags <= 0) restock(o); return; } if (a.mag < a.d.mag * 0.5 && !(o.reloadT > 0)) { if (a.mags > 0) o.reloadT = a.d.reload; else if (o.near > 40) restock(o); } // the pistol, for what has come this close
  if (o.signT > 0) { o.anim = 'signal'; o.pitch *= 0.8; o.yaw = turnTo(o.yaw, S ? Math.atan2(S.x - o.x, S.z - o.z) : o.yaw, dt * 6); } else gaze(sim, o, dt);
}
/** The nearest creature within reach of his pistol, if he has a clear shot at it. Most of the hull is in front of him, so it counts from there. */
function nearby(sim, o) { let b = null, bd = PISTOL + 3; sim.mb.each(o.x, o.z, bd, (q) => { if (q.dead || q.under || q.air > 8) return; const d = far(q, o); if (d < bd && sim.wallAt(o.x, o.y + 1.4, o.z, q.x, q.y + (q.air || 0) + q.def.h * 0.6, q.z) >= 1) { bd = d; b = q; } }); return b; }
/** Whom he leads: the men around his tank. If there are none yet, whoever comes by. */
function lookout(sim, o, S, v) {
  const own = v.order && !v.order.led ? v.order : null; S.held = S.place || (own ? { x: own.x + BEHIND, z: own.z } : null); S.ready = true;
  if (S.held || S.told.move || S.men.length > 2 || sim.t < (o.lookT || 0)) return; o.lookT = sim.t + 8; scout(sim, o, S); if (far(o, S) > SQUAD.join + BEHIND) { S.x = v.x + BEHIND; S.z = v.z; } S.ready = true;
}

/** An officer without men, while another one leads those on foot: is there a tank near him that could do with him? */
export function volunteer(sim, o) {
  if (o.order || o.squad?.men.length > 2 || sim.t < (o.carT || 0)) return false; o.carT = sim.t + 4; if (!sim.alive.some((m) => m !== o && m.k === 'officer' && !m.ride && !(m.fall > 0))) return false;
  const v = sim.vehicles.filter((q) => wants(q) && aboard(q) === CREW && far(q, o) < 70).sort((a, b) => far(a, o) - far(b, o))[0]; if (!v) return false; enter(sim, v, o); return true;
}

/** The tanks of a squad, looked after twice a second: who belongs to it, and where each of them is to stand. */
export function stepPlatoon(sim, S) {
  const { o, told: T, place: R } = S, v = commands(o) ? o.ride : null, was = S.cars || [];
  S.cars = v ? [v, ...sim.vehicles.filter((q) => q !== v && q.u.tank && runs(q) && !chief(q) && (!q.led || q.led === o) && aboard(q) >= CREW && far(q, v) < (q.led === o ? KEEP : NEAR)).sort((a, b) => far(a, v) - far(b, v)).slice(0, MORE)] : [];
  disband(was.filter((q) => !S.cars.includes(q)), o); const stay = (q, k) => { if (q.order?.k === k) return; q.order = q.did = { x: q.x, z: q.z, k, led: true }; q.home = [q.x, q.z]; q.path = null; q.hunts = false; };
  S.cars.forEach((q, i) => {
    q.led = o; if (q === v && o.hero) { q.order = null; return; } if (q.order && !q.order.led) return; // the player drives it, or has sent it somewhere himself
    const side = ABREAST[i], go = (x, z, k) => { if (q.order?.k === k && Math.hypot(q.order.x - x, q.order.z - z) < 5) return; q.order = { x, z, k, led: true }; q.thinkT = Math.min(q.thinkT, 0.1); };
    if (T.move === 'hold') stay(q, 'hold'); else if (R?.k === 'ring') { if (q === v) stay(q, 'ring'); else go(R.x - 2, R.z + side, 'ring'); } else if (R) go(Math.max(R.x - BEHIND, HQ.x + 20), R.z + side, 'line');
    else { q.order = null; if (S.men.length > 2 && !o.hero && !S.held && sim.phase !== 'dawn') follow(sim, S, q, side); }
  });
}
/** The tanks stay behind the men they fight with: the men are their eyes, and the guns are the men's cover. */
function follow(sim, S, v, side) { const x = clamp(S.x - BEHIND, HQ.x + 20, EDGE), z = S.z + side, [hx, hz] = v.home || [v.x, v.z]; if (Math.hypot(hx - x, hz - z) < 13 || (sim.t < (v.moveT || 0) && !S.bound)) return; v.moveT = sim.t + 9; v.home = [x, z]; drive(sim, v, x, z); }
/** They are on their own again. */
export function disband(cars, o) { for (const q of cars || []) { if (q.led === o) q.led = null; if (q.order?.led) q.order = null; } }

/** The player sends tanks somewhere. Where an officer is in one of them, his squad goes along: the men ahead of it, the other tanks beside it. */
export function send(sim, cars, x, z) {
  const all = [...cars]; for (const v of cars) { const S = chief(v)?.squad; if (!S) continue; for (const q of S.cars || []) if (!all.includes(q)) all.push(q);
    part(S); S.told.move = null; S.firm = false; const men = S.men.filter((m) => !m.hero && !(m.post?.crew >= 0 && m.at)); if (men.length) sim.order(men, x + BEHIND, z, true); for (const m of men) if (m.order) m.order.led = true; }
  all.forEach((v, i) => { v.order = { x, z: z + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ABREAST[1] }; });
}

/** The driver does what the player in the hatch tells him: towards where the stick points, and backwards if that is behind the tank. */
export function steer(v, yaw, l) { if (l < 0.15) { v.helm = null; return; } const back = Math.abs(angDiff(v.yaw, yaw)) > (v.helm?.go < 0 ? 1.9 : 2.3); v.helm = { yaw: back ? yaw + Math.PI : yaw, go: back ? -1 : 1, l: clamp(l) }; v.path = v.order = v.did = null; v.hunts = false; v.home = [v.x, v.z]; }
/** One step of driving by hand. `free`: how much of his speed those in front leave him. */
export function helm(v, full, free, dt) { const H = v.helm, e = Math.abs(angDiff(v.yaw, H.yaw)); v.yaw = turnTo(v.yaw, H.yaw, dt * 1.1); const top = (H.go < 0 ? -0.5 : free) * full * H.l * (e > 0.7 ? 0.15 : 1 - 0.7 * clamp((e - 0.1) / 0.6)); v.speed += (top - v.speed) * Math.min(1, dt * (Math.abs(top) < Math.abs(v.speed) ? 3 : 1.6)); }
