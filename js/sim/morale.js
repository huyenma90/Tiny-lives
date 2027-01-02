// Courage. A man with friends beside him keeps his head; a man alone loses it sooner; a friend who falls or runs shakes everyone near him.
import { GLOOM, GREEN, SQUAD, TREMBLE } from './data.js';
import { clamp } from './util.js';
import { shelterOf } from './shelter.js';
import { speak } from './speak.js';
import { freeze, officerBy, recruit, timid } from './recruit.js';
import { moved, own, pluck } from './traits.js';

/** How near, in metres, another man must be to count as standing with you, and how many of them it takes to be as steady as one can be. */
export const BESIDE = 9, ENOUGH = 4;

/** How terrible a creature is to look at, from 0 (one of the drowned) to 1 (the leviathan): how much it can take, and how far it stands above a man. */
export const dread = (def) => clamp((Math.log2(Math.max(1, def.hp / 84)) / 9) * 0.6 + clamp((def.h - 1.8) / 11) * 0.4);
/** From how far off it weighs on a man, and how near is too near for one whose nerve is gone. */
export const looms = (D) => 10 + 26 * D, tooNear = (D) => 9 + 12 * D;
/** Those worth fearing for themselves, found once a tick. */
function beasts(sim) { if (sim.beastT !== sim.tick) { sim.beastT = sim.tick; sim.beasts = []; for (const q of sim.monsters) if (!q.dead && !q.under && q.def.hp > 200) { const D = dread(q.def); if (D > 0.1) sim.beasts.push({ q, D }); } } return sim.beasts; }
/** What he sees standing before him: m.big is the one that weighs on him most, m.awe how much; face to face with it counts double. A gun that can hurt it, or an order to hold, steadies him. */
function face(sim, m) { let w = 0; m.big = null; for (const b of beasts(sim)) { const d = Math.hypot(b.q.x - m.x, b.q.z - m.z), near = tooNear(b.D), v = b.D * (1 - d / looms(b.D) + (d < near ? 1 - d / near : 0)); if (v > w) { w = v; m.big = b; m.bigR = d; } } if (m.post?.crew >= 0 && m.at) w *= 0.55; if (m.order) w *= 0.75; m.awe = w * own(m).awe; }
/** How much a place is worth less for lying close to what he is afraid of. */
export const shun = (m, p) => { const b = m.big; if (!b || b.q.dead || !(m.back > 0 || m.fear > 0.35) || p.s?.def.roof) return 0; const r = tooNear(b.D) + 6, d = Math.hypot(p.x - b.q.x, p.z - b.q.z); return d < r ? (1 - d / r) * 4 : 0; };

/** Counts who stands beside a man, and sees whether he is a recruit left to himself (m.raw). m.bond: 0 alone, 1 among friends. With an officer watching over him nobody is quite alone. Men who are running away are no comfort. m.cheer: what those beside him do for his spirits, from -1 to 1. */
export function company(sim, m) { let n = 0, c = 0; sim.sb.each(m.x, m.z, BESIDE, (o) => { if (o !== m && !o.dead && !(o.fall > 0) && !(o.back > 0) && Math.hypot(o.x - m.x, o.z - m.z) < BESIDE) { n++; if (o.own) c += o.own.cheer; } }); m.cheer = clamp(c, -1, 1); m.mates = n; m.bond = clamp(Math.max(n / ENOUGH, m.led ? 0.75 : 0)); m.raw = recruit(m) && !officerBy(sim, m); }
/** How much of a fright reaches a man who is led, and less still if he has been told to stand. */
const grit = (m) => (!m.led ? 1 : SQUAD.nerve * (m.led.squad?.firm ? SQUAD.firm : 1));
/** How low his spirits are after a night with too many dead. Who sees everything black anyway expected nothing else. */
const low = (sim, m) => (own(m).numb ? 0 : sim.gloom);
/** How fast he takes fright: training helps, and so does an officer. After a night with too many dead it goes faster (sim.gloom). m.cool: his own share of it, 1 unless something has hardened him. */
const easily = (sim, m) => (1 - 0.3 * sim.lvl('nerve')) * grit(m) * (m.cool ?? 1) * (m.raw ? GREEN.fear : 1) * pluck(sim, m) * (1 - 0.2 * (m.cheer || 0)) * (1 + GLOOM.fear * low(sim, m));
/** How much fear he bears before he runs: more among friends, less when spirits are low, and less again if he is a recruit with no officer near. */
const bears = (sim, m, bond) => 0.7 + 0.27 * bond - GLOOM.hold * low(sim, m) - (m.raw ? GREEN.hold : 0);
/** What his spirits leave him of his aim: hands shake with fear, and all through the night after one with too many dead. */
export const poise = (sim, m) => (1 - TREMBLE * (m.fear || 0)) * (1 - GLOOM.aim * low(sim, m));
/** How well he aims right now, as a share of what his weapon allows. m.skill: his own part in it, 1 unless he has learnt something. The player's own hands are not asked. */
export const hands = (sim, m) => (m.skill ?? 1) * poise(sim, m);
/** Something frightening happens to him. Friends and training take part of the weight. */
export function scare(sim, m, much) { if (m.hero) return; m.fear = Math.min(1, m.fear + much * (1.3 - 0.65 * (m.bond || 0)) * easily(sim, m)); }
/** Fear wears off, faster in company, slower when spirits are low. */
export function calm(sim, m, dt) { m.fear = Math.max(0, m.fear - dt * 0.12 * (1 + 0.5 * sim.lvl('nerve')) * (0.7 + 0.8 * (m.bond || 0)) * (m.led ? SQUAD.rest : 1) * (1 + 0.5 * (m.cheer || 0)) * (1 - GLOOM.rest * low(sim, m))); }
/** Those near a man who falls or turns and runs see it happen. */
export function shake(sim, from, r, much) { sim.sb.each(from.x, from.z, r, (o) => { const d = Math.hypot(o.x - from.x, o.z - from.z); if (o !== from && !o.dead && !(o.fall > 0) && d < r) scare(sim, o, much * moved(o, from) * (1 - 0.5 * (d / r)) * (shelterOf(o)?.def.roof ? 0.4 : 1)); }); }
/** Nerves while he thinks: alone in the open with something coming, they go. Returns the word for running if he breaks. */
export function nerves(sim, m, near) {
  company(sim, m); const roof = shelterOf(m)?.def.roof; m.awe = 0; m.big = null; freeze(sim, m); if (roof) return null; face(sim, m);
  if (m.awe > 0) { m.fear = Math.min(1, m.fear + 0.42 * m.awe * 1.05 * (1.15 - 0.75 * m.bond) * easily(sim, m)); if (m.bigR < tooNear(m.big.D) && m.fear > bears(sim, m, m.bond * (1 - 0.7 * m.big.D))) return 'awe'; }
  const shy = own(m).skittish; if ((m.raw || shy) && sim.phase === 'night' && near < GREEN.sight) m.fear = Math.min(1, m.fear + 0.42 * GREEN.dread * (1 - near / GREEN.sight) * timid(m) * (m.raw ? 1 : 1 - 0.5 * m.bond) * easily(sim, m)); // the timid fear even the small ones
  if (!m.mates && near < 16) { if (m.fear < 0.8) m.fear = Math.min(0.8, m.fear + 0.42 * (0.12 + 0.012 * (16 - near)) * easily(sim, m)); if (m.fear > 0.35 && m.awe < 0.15) speak(sim, m, 'alone'); }
  else if (m.mates > 2 && near < 15 && m.fear > 0.08 && m.fear < 0.6) speak(sim, m, 'steady', 0.08);
  return near < (shy ? 15 : 9) && m.fear > bears(sim, m, m.bond) ? (m.awe > 0.15 ? 'awe' : m.mates ? 'shaken' : 'alone') : null;
}
/** How many creatures around him make a man give up his place. */
export const swamped = (m, crowd, gloom = 0) => { const b = m.bond || 0, k = (1 - GLOOM.crowd * (own(m).numb ? 0 : gloom)) * own(m).hold; return crowd >= (7 + 5 * b) * k || (crowd >= (5 + 3 * b) * k && m.hp < m.max * 0.7); };
/** What the player is told: how he feels, from steady to broken. */
export const mood = (m, gloom = 0) => (m.fear > 0.6 ? 'panic' : m.fear > 0.28 ? 'shaky' : gloom && !own(m).numb ? 'low' : (m.bond || 0) >= 0.5 ? 'steady' : 'calm');
