// The man in the hatch of a tank. He stands head and shoulders above the cupola, sees farther than the gunner does through his sight, and fights
// with what he carries: a rifleman with his rifle, a machine-gunner with his machine gun over the rim. An officer keeps to his glasses there and
// draws the pistol when something comes close (js/sim/platoon.js). When all his magazines are empty he goes down and fetches new ones from the racks.
import { angDiff, clamp, turnTo } from './util.js';
import { fullMags, pickTarget, shoot } from './soldiers.js';
import { quiet } from './orders.js';
import { shipped } from './truck.js';
import { speak } from './speak.js';

/** Down in the turret for new magazines, and how long it takes to get up into the hatch or down from it. Seconds. */
const STOCK = 5, RISE = 0.6;
/** How far he can bend over the rim. */
const DIP = -0.75;
const runs = (v) => !v.dead && !v.gone && !(v.burn > 0);

/** Who stands in the hatch of this tank: the first of its crew, as soon as he is in. */
export const topman = (v) => { const m = v?.u?.tank && runs(v) ? v.crew?.[0] : null; return m?.inside && !m.dead ? m : null; };
/** Where his feet are when he stands in the hatch. */
export function hatchOf(v) { const [l, up, o] = v.u.tank.hatch, s = Math.sin(v.turret), c = Math.cos(v.turret); return shipped(v, [l * c + o * s, up, v.u.tank.ring + o * c - l * s]); }
/** The tank in whose hatch somebody's eyes are, at this place: it does not stand in his way. */
export const under = (sim, x, z) => sim.vehicles.find((v) => { const o = topman(v); return o && Math.abs(o.x - x) < 0.4 && Math.abs(o.z - z) < 0.4; }) || null;
/** He goes where his tank goes. */
export function carry(v) { const o = topman(v); if (o) [o.x, o.y, o.z] = hatchOf(v); }
/** Which way is up for somebody on board: he leans as the hull leans. */
export function upright(v) { const a = shipped(v, [0, 1, 0]), b = shipped(v, [0, 0, 0]); return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }

/** Up into the hatch, or down for more rounds. True while he is not up there. */
export function rise(sim, m, dt) {
  const a = m.arm; m.phatch = m.hatch || 0; m.hatch = clamp(m.phatch + (m.stockT > 0 ? -dt : dt) / RISE);
  if (m.stockT > 0 && (m.stockT -= dt) <= 0) { m.stockT = 0; a.mag = a.d.mag; a.mags = fullMags(sim, a); m.burst = 0; sim.emit('reload', { x: m.x, y: m.y, z: m.z, w: a.w }); } return m.hatch < 1;
}
/** All his magazines are empty, or nearly, and there is time: the tank has more. */
export const restock = (m) => { m.stockT = STOCK; m.reloadT = 0; };

/** One step of a soldier in the hatch. */
export function stepTop(sim, m, v, dt) {
  const a = m.arm; m.at = m.moving = false; m.speed = 0; m.want = 'mount'; if (rise(sim, m, dt)) { m.target = null; m.near = v.near; m.anim = 'idle'; m.pitch *= 0.8; m.yaw = v.yaw + v.turret; return; }
  m.led = v.led; /* whoever leads the tank leads him */ m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.34 + sim.R() * 0.2; m.target = pickTarget(sim, m, a); } fight(sim, m, v, a, dt); m.led = null;
}
function fight(sim, m, v, a, dt) {
  const T = m.target && !m.target.dead && !m.target.under ? m.target : null, r = T ? Math.hypot(T.x - m.x, T.z - m.z) : 0, want = T ? Math.atan2(T.x - m.x, T.z - m.z) : v.yaw + v.turret + Math.sin(sim.t * 0.21 + m.shade * 9) * 0.5;
  m.yaw = turnTo(m.yaw, want, dt * (T ? 7 : 2)); m.pitch = T ? clamp(Math.atan2(T.y + (T.air || 0) + T.def.h * 0.6 - m.y - 1.35, r), DIP, 0.9) : m.pitch * (1 - dt * 3);
  if (m.reloadT > 0) { m.anim = 'reload'; if ((m.reloadT -= dt) <= 0) { a.mags--; a.mag = a.d.mag; } return; }
  if (a.mag <= 0 || (!T && m.near > 40 && a.mag < a.d.mag * 0.5)) { if (a.mags > 0) { m.reloadT = a.d.reload; m.animT = 0; m.burst = 0; m.anim = 'reload'; sim.emit('reload', { x: m.x, y: m.y, z: m.z, w: a.w }); speak(sim, m, 'reload', 0.3); } else restock(m); return; }
  m.anim = !T ? 'idle' : m.shotT && sim.t - m.shotT < 0.22 ? 'fire' : 'aim'; if (T && m.fireT <= 0 && Math.abs(angDiff(m.yaw, want)) < 0.12 && !quiet(m)) { shoot(sim, m, a, T, r, null, false); m.anim = 'fire'; }
}
