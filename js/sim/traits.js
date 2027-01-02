// What kind of man he is. Everybody is given one, two or three traits on the day he comes, and keeps them. None of them is simply good or bad:
// each helps him in one situation and harms him in another. They come in pairs that contradict each other, and nobody has both halves of a pair.
// m.traits are their names, m.own is what they make of him together: numbers that are 1, 0 or false unless a trait says otherwise.
import { rng } from './util.js';
import { coast } from './map.js';

/** foe: the trait that contradicts it. not: what else does not go with it. for: the kinds of soldier it means something to; all of them if it is missing.
 *  The rest goes into m.own, see PLAIN. Two traits of one man multiply where the plain number is 1 and add up where it is 0. */
export const TRAITS = {
  bold: { foe: 'timid', for: 'rifle smg flamer gasser engineer medic', fear: 0.55, jumpy: 0.35, hold: 1.5, dare: 1.9, charge: true },
  timid: { foe: 'bold', not: 'hunter avenger spark stubborn', for: 'rifle smg mg flamer gasser sniper engineer schreck mortar medic', fear: 1.4, jumpy: 1.75, hold: 0.8, dare: 0.5, flee: 1.35, skittish: true },
  hunter: { foe: 'awed', not: 'timid', for: 'rifle smg mg flamer gasser sniper engineer', awe: 0.25, big: 1.3, small: 0.88, taste: 1.1 },
  awed: { foe: 'hunter', not: 'bold', for: 'rifle smg mg flamer gasser sniper engineer', awe: 1.7, big: 0.9, small: 1.2, taste: -1.1 },
  exact: { foe: 'hasty', for: 'rifle smg mg sniper engineer schreck mortar officer', aim: 1.25, rate: 0.8, load: 0.9 },
  hasty: { foe: 'exact', for: 'rifle smg mg sniper engineer schreck mortar officer', aim: 0.82, rate: 1.3, load: 1.35 },
  fleet: { foe: 'steady', speed: 1.2, winded: 0.72 },
  steady: { foe: 'fleet', for: 'rifle smg mg sniper engineer schreck mortar', speed: 0.84, planted: 1.13 },
  hulk: { foe: 'slight', hp: 1.3, seen: -5 },
  slight: { foe: 'hulk', hp: 0.8, seen: 6 },
  owl: { foe: 'dim', for: 'rifle smg mg sniper engineer', night: 1.5, dark: 1.3, glare: 0.86 },
  dim: { foe: 'owl', for: 'rifle smg mg sniper engineer', night: 0.65, dark: 0.85, glare: 1.18 },
  spark: { foe: 'gloomy', not: 'timid loner', cheer: 1, loss: 2 },
  gloomy: { foe: 'spark', cheer: -1, grief: 0, numb: true },
  loner: { foe: 'needy', not: 'spark', for: 'rifle smg mg flamer gasser sniper engineer', crowd: -0.35, apart: true },
  needy: { foe: 'loner', for: 'rifle smg mg flamer gasser sniper engineer schreck mortar', crowd: 0.4, close: true },
  worker: { foe: 'lazy', not: 'drowsy', for: 'rifle smg flamer gasser engineer', build: 1.4, zeal: true },
  lazy: { foe: 'worker', not: 'restless', for: 'rifle smg flamer gasser engineer', build: 0.65, idle: true },
  avenger: { foe: 'soft', not: 'timid', for: 'rifle smg mg flamer gasser sniper engineer', grief: 0, wrath: true },
  soft: { foe: 'avenger', for: 'rifle smg mg flamer gasser engineer schreck mortar medic', grief: 1.4, kind: true, nurse: 1.4, dare: 0.8 },
  stubborn: { foe: 'drilled', for: 'rifle smg mg flamer gasser sniper engineer', fear: 0.75, jumpy: 0.5, hold: 1.35, herd: 0, deaf: true },
  drilled: { foe: 'stubborn', for: 'rifle smg mg flamer gasser sniper engineer', obeys: true },
  restless: { foe: 'drowsy', not: 'lazy', for: 'rifle smg flamer gasser sniper', eye: 1.3, roams: true },
  drowsy: { foe: 'restless', not: 'worker', for: 'rifle smg flamer gasser sniper', naps: true },
};
export const NAMES = Object.keys(TRAITS);
/** A man without any: fear: what is left of a fright; jumpy: how much small creatures coming near frighten him; hold: how many of them around him he bears; dare: how much danger he goes into for a wounded man; flee: how fast he runs away;
 *  awe, big, small, taste: how he takes the giants, how he hits them and the others, and how much he would rather fire at them; aim, rate, load: how he handles his weapon; speed, winded, planted: how he runs, how he aims out of breath and at his post;
 *  hp, seen: how strong he is, and how many metres farther off than he is the creatures take him to be; night, dark, glare: how far he sees in the dark, how he aims there and in bright light; eye: how far he sees;
 *  cheer: what he does for the spirits of those beside him; loss: how it shakes them when he falls or runs; grief, herd: how it shakes him when they do; crowd: how much he seeks the others; build: how fast he works. */
export const PLAIN = Object.freeze({ fear: 1, jumpy: 1, hold: 1, dare: 1, flee: 1, awe: 1, big: 1, small: 1, taste: 0, aim: 1, rate: 1, load: 1, speed: 1, winded: 1, planted: 1, hp: 1, seen: 0, night: 1, dark: 1, glare: 1, eye: 1, cheer: 0, loss: 1, grief: 1, herd: 1, crowd: 0, build: 1, nurse: 1 });
const SKIP = new Set(['foe', 'not', 'for']);
export const own = (m) => m.own || PLAIN;

/** Do these two go together in one man? */
export const clash = (a, b) => { const A = TRAITS[a], B = TRAITS[b]; return a === b || A.foe === b || B.foe === a || !!A.not?.split(' ').includes(b) || !!B.not?.split(' ').includes(a); };
export const suits = (key, k) => !TRAITS[key].for || TRAITS[key].for.split(' ').includes(k);
/** How many he has: one in three has one, nearly half have two, the rest three. */
const COUNT = [0.33, 0.78];
/** Draws them for somebody, out of a chance of their own. `not`: what he cannot be. */
export function draw(R, k, not = []) { const u = R(), n = u < COUNT[0] ? 1 : u < COUNT[1] ? 2 : 3, L = []; for (let i = 0; i < n; i++) { const P = NAMES.filter((a) => suits(a, k) && !not.includes(a) && !L.some((b) => clash(a, b))); if (!P.length) break; L.push(R.pick(P)); } return L; }
/** What they make of him together. */
export function blend(L) { const o = { ...PLAIN }; for (const key of L) for (const [k, v] of Object.entries(TRAITS[key])) if (!SKIP.has(k)) o[k] = PLAIN[k] === 0 ? o[k] + v : PLAIN[k] === undefined ? v : o[k] * v; return o; }
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
/** Makes him the man he is. Without `L` they are drawn from his name and his campaign: a man out of an older save, who brings none along, always gets the same ones. */
export function endow(sim, m, L = null) { m.traits = sim.plain ? [] : L ? L.filter((k) => TRAITS[k]) : draw(rng(seedOf(m.name) ^ Math.imul(sim.who + 1, 2654435761)), m.k, sim.settling ? ['stubborn'] : []); m.own = m.traits.length ? blend(m.traits) : PLAIN; m.max = sim.manHp(m.k, m); m.hp = m.max; return m; }
export const is = (m, key) => !!m.traits?.includes(key);

/** He does something only he would do. His trait is shown over his head, now and then. */
export function shows(sim, m, k, every = 20) { const S = (m.shown ||= {}); if (!is(m, k) || sim.t < (S[k] ?? -1e9) + every) return; S[k] = sim.t; sim.emit('quirk', { m, k }); }

// --- courage ------------------------------------------------------------------------------------------------------------
/** What is left of a fright for him as he stands there now. */
export function pluck(sim, m) {
  const o = own(m); if (o === PLAIN) return 1; if (m.rage > sim.t) return 0.1; let w = 1;
  if (o.apart) w *= !m.mates ? 0.4 : m.mates > 2 ? 1.25 : 1; if (o.close) w *= m.mates > 1 ? 0.75 : m.mates || m.led ? 1 : 1.7; if (o.obeys) w *= m.order || m.led ? 0.6 : 1.15; if (o.idle && rested(sim, m)) w *= 0.8; return w;
}
/** How much it shakes him that somebody near him falls or runs. */
export const moved = (o, from) => own(from).loss * (from.dead ? own(o).grief : own(o).herd);
/** A man near them has fallen: some see red, and some can do nothing for a moment. */
export function mourn(sim, s) {
  sim.sb.each(s.x, s.z, 14, (m) => { const o = m.own; if (!o || m === s || m.dead || m.hero || m.fall > 0 || !(o.wrath || o.kind) || Math.hypot(m.x - s.x, m.z - s.z) > 14) return; if (o.wrath) { m.rage = sim.t + 12; m.fear = 0; shows(sim, m, 'avenger', 12); } else if (m.k !== 'medic' && !m.ride && !m.stair && !(m.post?.crew >= 0 && m.at) && !(m.back > 0) && !m.rout && sim.t > (m.weptT || 0)) { m.daze = Math.max(m.daze || 0, 1.8); m.weptT = sim.t + 20; shows(sim, m, 'soft', 12); } });
}

// --- his weapon ---------------------------------------------------------------------------------------------------------
/** From this strength on a creature is one of the big ones. */
export const BIG = 400;
const rested = (sim, m) => m.at && sim.t - (m.atT ?? sim.t) > 18;
/** How much better or worse he hits this one, here and now, than another man would. lit: how well it is lit. */
export function knack(sim, m, T, lit) {
  const o = own(m); if (o === PLAIN) return 1; let w = T.def.hp > BIG ? o.big : o.small; if (lit < 0.35) w *= o.dark; else if (lit > 0.6) w *= o.glare; if (sim.t - (m.ranT ?? -9) < 3) w *= o.winded; if (m.at) w *= o.planted;
  if (o.apart) w *= !m.mates ? 1.15 : m.mates > 2 ? 0.9 : 1; if (o.close && m.mates > 1) w *= 1.12; if (o.obeys) w *= m.order || m.led ? 1.12 : 0.93; if (o.idle && rested(sim, m)) w *= 1.1; if (m.rage > sim.t) w *= 0.9; if (m.freshT > sim.t) w *= 1.2; return w;
}
export const haste = (sim, m) => own(m).rate * (m.rage > sim.t ? 1.35 : 1);
export const gait = (m) => (m.crew?.on ? 1 : own(m).speed * (m.back > 0 || m.rout ? own(m).flee : 1)); // two men with a stretcher keep in step

// --- orders and work ----------------------------------------------------------------------------------------------------
/** Does he do what he is told? While the player is being taught, everybody does. */
export const heeds = (sim, m) => !m.own?.deaf || sim.hold;
/** Who of them goes where he is sent. The others show what they think of it. */
export function heed(sim, men) { const L = men.filter((m) => heeds(sim, m)); const no = men.filter((m) => !L.includes(m)); if (no.length) { for (const m of no) shows(sim, m, 'stubborn', 1.5); sim.emit('refused', { men: no, all: !L.length }); } return L; }
/** How near the creatures may be while he still goes and builds, and how far he goes for it at night. */
export const ROOMY = 30, EAGER = 16, FAR = 70, FARTHER = 110;
/** Is that work for him? Who is lazy leaves it to the others for a while, and never goes out at night. */
export const willing = (sim, m, s, night) => !own(m).idle || m.k === 'engineer' || s === m.job || (!night && !s.builders && sim.t - (s.noted ??= sim.t) > 9);

// --- what he takes into his head ----------------------------------------------------------------------------------------
/** A run forward at something he cannot hit well from where he is. share: of his range, how near he wants to be; last, again: seconds; out: how far beyond his range he still goes after it, metres; halt: with something this near he stands and fires. */
const DASH = { share: 0.5, far: 0.66, last: 16, again: 14, out: 35, halt: 9 };
const fitToGo = (sim, m) => sim.phase === 'night' && !(m.back > 0) && !m.rout && !m.ride && !m.stair && !m.aid && !m.hero && !m.order && !(m.post?.crew >= 0) && !m.post?.s?.def.roof && !m.led?.squad?.firm && m.hp > m.max * 0.45 && m.fear < 0.6 && m.arm.mag + m.arm.mags > 0;
/** A reckless man, or one who has just seen a friend die, leaves his cover and runs at them. True while he is at it. go(x, z, r): walk there. */
export function charge(sim, m, go) {
  const D = m.dash, R = m.arm.d.range, end = () => { m.dash = null; m.dashT = sim.t + DASH.again; m.goal = m.path = null; m.reT = 0; return false; };
  if (!D) {
    if (!(own(m).charge || m.rage > sim.t) || sim.t < (m.dashT || 0) || m.near < 12 || !fitToGo(sim, m) || m.arm.d.shell) return false; if (m.target && Math.hypot(m.target.x - m.x, m.target.z - m.z) < R * DASH.far) return false;
    let q = null, bd = R + DASH.out; for (const o of sim.monsters) { if (o.dead || o.under || o.y < -0.6 || o.air > 1) continue; const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < bd) { bd = d; q = o; } } if (!q || bd < R * DASH.far) return false;
    sim._release(m); m.at = false; m.job = null; m.dash = { q, t: sim.t + DASH.last }; shows(sim, m, own(m).charge ? 'bold' : 'avenger'); return charge(sim, m, go);
  }
  const q = D.q, r = Math.hypot(q.x - m.x, q.z - m.z); if (sim.t > D.t || q.dead || q.under || !fitToGo(sim, m)) return end(); m.want = 'fight'; if (m.near < DASH.halt || (m.target && Math.hypot(m.target.x - m.x, m.target.z - m.z) < R * DASH.share)) { m.goal = m.path = null; return true; }
  const k = Math.max(0, r - R * DASH.share * 0.9) / (r || 1), z = m.z + (q.z - m.z) * k, x = Math.min(m.x + (q.x - m.x) * k, coast(z) - 4); if (Math.hypot(x - m.x, z - m.z) < 2) { m.goal = m.path = null; return true; } if (!m.goal || Math.hypot(m.goal.x - x, m.goal.z - z) > 6) go(x, z, 1.5); return true;
}

/** Asleep at his post: from how near they wake him, how long it has to be quiet first, and how long he is the better for it. Metres, seconds. */
export const NAP = { wake: 15, far: 42, quiet: 13, fresh: 25, mend: 0.012 };
/** What a man does of himself while nothing happens to him. Called with every thought, dt: seconds since the last. True if that is all he does. */
export function whim(sim, m, dt) {
  const o = own(m); if (o === PLAIN) return false; const post = m.at && m.post && !(m.post.crew >= 0), calm = !(m.back > 0) && !m.rout && !m.order && !m.goal && !m.nurse && m.want !== 'ammo' && !m.ride;
  if (o.naps) {
    if (m.nap) { if (m.near > NAP.wake && !(m.flash > 0) && m.fear < 0.3 && calm && post && !m.led && !(m.call && sim.t >= m.call.t) && sim.phase !== 'dawn' && !(sim.phase === 'prep' && sim.structs.some((s) => s.built < 1 && !s.builders))) { m.hp = Math.min(m.max, m.hp + m.max * NAP.mend * dt); m.target = null; return true; } m.nap = false; m.dozeT = 0; m.freshT = sim.t + NAP.fresh; }
    else { m.dozeT = post && calm && !m.led && !m.target && m.near > NAP.far && !m.job && sim.phase !== 'dawn' ? (m.dozeT || 0) + dt : 0; if (m.dozeT > NAP.quiet) { m.nap = true; shows(sim, m, 'drowsy'); return true; } }
  }
  if (o.roams && post && calm && !m.led?.squad?.firm && m.near > 22 && !m.post.s?.def.perch) { m.stayT = (m.stayT || 0) + dt; if (m.stayT > 15 + (m.id % 5)) { m.stayT = 0; m.dull = { p: m.post, last: m.dull?.near ? m.dull.p : null, t: sim.t + 14, near: true }; m.reT = 0; shows(sim, m, 'restless', 40); } }
  if (o.kind && m.k !== 'medic' && calm && m.near > 26) sim.sb.each(m.x, m.z, 8, (q) => { if (q !== m && !q.dead && !(q.fall > 0) && q.hp < q.max * 0.8 && Math.hypot(q.x - m.x, q.z - m.z) < 8) { q.hp = Math.min(q.max * 0.8, q.hp + q.max * 0.02 * dt); shows(sim, m, 'soft', 40); } });
  return false;
}

/** As it is kept. */
export const pack = (L) => (L || []).join(' ');
export const unpack = (s) => (s == null ? null : s ? s.split(' ') : []);
/** Of two or more men who do something together, the mean of one of these numbers. */
export const mean = (k, ...men) => men.reduce((a, m) => a + own(m)[k], 0) / men.length;
