// Promotion: a man rises with what he has killed and with the nights he has lived through, and whoever has risen keeps his head and shoots straighter.
import { clamp } from './util.js';
import { crewOf } from './truck.js';
import { nights, served } from './roster.js';
import { own } from './traits.js';

/** What it takes to be promoted, counted in small creatures: the first step a hundred, and every further one more than the step before. */
export const STEPS = [0, 100, 250, 450, 700], TOP = STEPS.length - 1;
/** A night lived through, and a man carried in by stretcher, count like this many of them. */
export const NIGHT = 10, CARRY = 5;
/** What is left of a fright when it reaches him, and how much more often he hits. */
export const COOL = [1, 0.85, 0.7, 0.58, 0.5], SKILL = [1, 1.08, 1.16, 1.23, 1.3];

/** How many small ones a creature counts for. What is paid for it says how hard it is to bring down; none counts for more than a whole first step. */
export const worth = (def) => clamp(Math.round(def.gold / 3), 1, 100);
/** An officer has his commission, and a vehicle is not promoted. */
export const ranked = (m) => !m.vehicle && m.k !== 'officer';
export const points = (sim, m) => (m.xp || 0) + NIGHT * served(sim, m);
const step = (n) => { let r = TOP; while (n < STEPS[r]) r--; return r; };
/** The same for somebody who is only a line in the save. */
export const rankOf = (m, night) => (ranked(m) ? step((m.xp || 0) + NIGHT * nights(m, night)) : 0);
/** Looks whether he has earned his next stripe. Nobody is ever reduced. `quiet`: he had it before, it is only worked out again. What he is by nature (traits.js) goes on counting. */
export function grade(sim, m, quiet = false) {
  if (!ranked(m)) { m.rank = 0; if (m.own) { m.cool = m.own.fear; m.skill = m.own.aim; } return; } const r = Math.max(quiet ? 0 : m.rank || 0, step(points(sim, m))), up = !quiet && r > (m.rank || 0); m.rank = r; m.cool = COOL[r] * own(m).fear; m.skill = SKILL[r] * own(m).aim; if (!up) return; (sim.stats.rose ||= {})[m.name] = r; sim.emit('promoted', { m, rank: r });
}
/** Something counts for him. */
export const earn = (sim, m, n) => { m.xp = (m.xp || 0) + n; if (!m.dead) grade(sim, m); };
/** A creature is dead: who did it gets the credit, and those who did it in a tank or a truck share it. */
export function credit(sim, by, q) { if (!by?.u) return; /* they kill one another too, when one bursts */ const n = worth(q.def); if (!by.vehicle) return earn(sim, by, n); const L = crewOf(by).filter((m) => m && !m.dead); for (const m of L) earn(sim, m, n / L.length); }
/** How far along he is to the next step: [what he has, what he needs], or null at the top. */
export const ahead = (sim, m) => (!ranked(m) || m.rank >= TOP ? null : [Math.floor(points(sim, m)), STEPS[(m.rank || 0) + 1]]);
