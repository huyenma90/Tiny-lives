// Two light anti-aircraft towers stand beside the command post from the first night.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { FLAKS, HQ } from '../js/sim/map.js'; import { STRUCTS, MONSTERS } from '../js/sim/data.js'; import { spawnMonster } from '../js/sim/monsters.js';
const own = (s) => s.structs.filter((q) => q.given), run = (s, t, f) => { for (let i = 0; i < t * 20; i++) { s.step(DT); f?.(); s.events.length = 0; } }, hands = (s) => own(s).map((q) => q.crew.filter((p) => p.by).length);
test('they are there at the start, one on each side, unlocked or not', () => {
  const s = new Sim({ seed: 3 }), T = own(s); assert.equal(T.length, 2); assert.ok(T.every((q) => q.k === 'flaktower' && q.built === 1)); assert.ok(T[0].z < HQ.z && T[1].z > HQ.z); assert.equal(s.lvl('flak38'), 0);
  for (const q of T) { const gap = Math.abs(q.z - HQ.z) - STRUCTS.hq.box[0] - STRUCTS.flaktower.box[0]; assert.ok(gap > 3 && gap < 12, `${gap} m from the wall`); assert.ok(s.map.roadDist(q.x, q.z) > 2.9, 'not on the road'); }
  const n = s.structs.length, g = s.gold; s.cancel(T[0]); assert.equal(s.structs.length, n, 'cannot be sold'); assert.equal(s.gold, g);
});
test('men serve them when something flies, and leave them empty when nothing does', () => {
  const s = new Sim({ seed: 3 }); for (let i = 0; i < 24; i++) s._soldier('rifle', HQ.x + 12, i - 12); s.phaseT = 99; run(s, 25); assert.equal(s.fliers, false); assert.deepEqual(hands(s), [0, 0]);
  s.night = 6; s.beginPrep(); run(s, 25); assert.equal(s.fliers, true); assert.deepEqual(hands(s), [3, 3]);
  s.phase = 'night'; s.phaseT = 900; s.waves = []; for (let i = 0; i < 8; i++) { const m = spawnMonster(s, 'mantis', HQ.x + 60 + i * 2, i * 3 - 12); m.rise = -1; m.out = true; m.air = MONSTERS.mantis.fly; } let shots = 0; run(s, 40, () => { for (const e of s.events) if (e.t === 'shot' && e.w === 'flak38') shots++; }); /* most of the riflemen are up at the line now, so the guns have to do it */ assert.ok(shots > 10, `${shots} shots`); assert.ok(s.stats.by.mantis >= 4, `${s.stats.by.mantis} down`);
});
test('one that falls is put up again before the next night, for nothing', () => {
  const s = new Sim({ seed: 3 }); s.hitStruct(own(s)[0], 1e6); run(s, 0.2); assert.equal(own(s).length, 1); const b = new Sim({ seed: 3, save: JSON.parse(JSON.stringify(s.save())) }); assert.deepEqual(own(b).map((q) => q.built).sort(), [0, 1], 'marked out in the loaded game'); s.beginPrep(); const g = s.gold; run(s, 40); assert.ok(own(s).length === 2 && own(s).every((q) => q.built >= 1)); assert.equal(s.gold, g);
});
test('a game saved before they existed gets them, and pays back what stood in the way', () => {
  const s = new Sim({ seed: 3 }), v = JSON.parse(JSON.stringify(s.save())); delete v.guard; v.structs = v.structs.filter((q) => q[0] !== 'flaktower'); v.structs.push(['nest', FLAKS[1][0], FLAKS[1][1], 1.57, 1, 1]); const b = new Sim({ seed: 3, save: v }); assert.deepEqual(own(b).map((q) => q.built), [1, 1]); assert.equal(b.gold, v.gold + STRUCTS.nest.gold); assert.ok(!b.structs.some((q) => q.k === 'nest' && Math.hypot(q.x - FLAKS[1][0], q.z - FLAKS[1][1]) < 1));
});
