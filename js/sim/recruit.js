// The recruit. He has no rank yet (m.rank), and it shows: with no officer near he takes fright at everything, crouches with his hands over his
// ears instead of firing, and once he is hit he may drop everything and run to the command post. There they bind him up, and he comes back.
// An officer close by is all it takes to make a soldier of him.
import { GREEN } from './data.js';
import { HQ } from './map.js';
import { shelterOf } from './shelter.js';
import { speak } from './speak.js';
import { own } from './traits.js';

/** Who comes to the beach straight from the depot. Mortar men, marksmen, engineers, medics and officers have learnt their trade. */
const RAW = new Set(['rifle', 'smg', 'mg', 'flamer', 'gasser']);
export const recruit = (m) => RAW.has(m.k) && !(m.rank > 0);
/** The officer who keeps an eye on him: his own, or any other on his feet close enough. */
export const officerBy = (sim, m) => m.led || sim.squads.find(({ o }) => !o.dead && !o.down && !(o.fall > 0) && Math.hypot(o.x - m.x, o.z - m.z) < GREEN.near)?.o || null;
/** No two of them are alike: what merely worries one is too much for the next. 1 on average. Who is timid or reckless by nature (traits.js) is so whatever his number. */
export const timid = (m) => { const j = own(m).jumpy; return j === 1 ? 0.6 + 0.8 * ((m.id * 0.618) % 1) : j; };
/** At a gun, or under a roof, he has something to hold on to. */
const settled = (m) => (m.post?.crew >= 0 && m.at) || !!shelterOf(m)?.def.roof;

/** Too frightened to fire. It takes less fear to keep him down than it took to get him there. Daylight gives every man his courage back: the last creatures have to be hunted down, or the night would never end. */
export const freeze = (sim, m) => { m.froze = sim.phase === 'night' && !!m.raw && !settled(m) && m.fear > (m.froze ? GREEN.up : GREEN.down); };
export const cowers = (m) => !!m.froze && m.near > GREEN.face && !(m.throwT > 0);

/** He has been hit and is still on his feet: does he run? True if he does. */
export function bolts(sim, m) {
  if (!m.raw || m.rout || m.hero || m.ride || m.stair || m.deck || sim.phase !== 'night' || sim.t < (m.again || 0) || m.x < HQ.x + GREEN.home || settled(m) || sim.R() >= GREEN.run * own(m).jumpy) return false;
  sim._release(m); Object.assign(m, { rout: { t: 0, last: sim.t, order: m.order }, job: null, goal: null, path: null, aid: null, call: null, fetchT: 0, want: 'rout', thinkT: 0, fled: true }); speak(sim, m, 'retreat'); sim.emit('bolt', { m, x: m.x, z: m.z }); return true;
}
/** One thought of a man on the run. False once he is himself again: an officer has stopped him, the player has told him where to go, or he has been bound up and got his breath back. */
export function routs(sim, m, go) {
  const R = m.rout, dt = sim.t - R.last, o = officerBy(sim, m), x = HQ.x + 13 + (m.id % 4) * 1.9, z = HQ.z + 9 - (m.id % 7) * 2.6, d = Math.hypot(m.x - x, m.z - z), back = () => { m.rout = null; m.want = 'fight'; m.goal = m.path = null; m.again = sim.t + GREEN.again; return false; }; R.last = sim.t;
  if (o) { m.fear *= 0.5; speak(sim, o, 'stand'); return back(); } if (m.order !== R.order) return back();
  m.want = 'rout'; if (d > 6 && R.t <= 0) { if (!m.goal) go(x, z); return true; }
  R.t += dt; if (!m.goal || d < 2) { m.goal = m.path = null; m.hp = Math.min(m.max, m.hp + m.max * GREEN.mend * dt); } if ((m.hp >= m.max && R.t > GREEN.rest) || R.t > GREEN.rest * 5) { m.fear = 0; return back(); } return true;
}
