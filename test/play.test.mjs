// A whole campaign without graphics, and the save file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { shop, fight } from '../tools/play.mjs';

for (const seed of [1, 7]) test(`a plain commander holds the first three nights (seed ${seed})`, () => {
  const sim = new Sim({ seed }); for (let i = 0; i < 3; i++) { shop(sim); fight(sim); assert.equal(sim.phase, 'won', `night ${i + 1}`); assert.ok(sim.stats.kills > 150); for (const m of sim.soldiers) assert.ok(Number.isFinite(m.x + m.z + m.y + m.hp)); if (i < 2) sim.nextNight(); }
});

test('doing nothing loses in the end', () => {
  const sim = new Sim({ seed: 2 }); sim.night = 4; sim.beginPrep(); fightIdle(sim); assert.equal(sim.phase, 'lost');
});
const fightIdle = (sim) => { for (let i = 0; i < 400 / DT && sim.phase !== 'won' && sim.phase !== 'lost'; i++) { sim.step(DT); sim.events.length = 0; } };

test('a saved evening comes back as it was', () => {
  const a = new Sim({ seed: 5 }); shop(a); for (let i = 0; i < 900; i++) { a.step(DT); a.events.length = 0; } const s = JSON.parse(JSON.stringify(a.save())), b = new Sim({ seed: s.seed, save: s }); for (const k of ['night', 'gold', 'merit']) assert.equal(b[k], a[k], k); assert.deepEqual(b.tech, a.tech); const kinds = (q) => q.structs.filter((x) => !x.dead).map((x) => x.k).sort().join(); assert.equal(kinds(b), kinds(a)); assert.equal(b.men(), a.men()); b.startNight(); for (let i = 0; i < 400; i++) b.step(DT); assert.equal(b.phase, 'night');
});
