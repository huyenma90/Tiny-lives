// Weather, the airstrip, and how far a voice carries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { STRIP } from '../js/sim/map.js';
import { SKIES, SUPPORT, NIGHTS } from '../js/sim/data.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { poseAt } from '../js/sim/flight.js';
import { carry, EARSHOT } from '../js/audio.js';

const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); each?.(sim); sim.events.length = 0; } };
const under = (sky, seed = 3) => { const sim = new Sim({ seed }), plan = sim.plan(); sim.plan = () => ({ ...plan, sky }); sim.beginPrep(); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 300; return sim; };
/** How often a steady group hits something that never dies, at one distance and in good light. */
function hits(sky, dist) {
  const sim = under(sky); sim.phaseT = 299; sim.gold = 900; for (let i = 0; i < 8; i++) sim.hire('rifle'); run(sim, 5); sim.light.ambient = 1; const men = sim.soldiers.filter((s) => s.k === 'rifle'); let shots = 0, hit = 0; const q = spawnMonster(sim, 'brute', -60 + dist, 0); q.hp = q.max = 1e9; const hurt = sim.hurt.bind(sim); sim.hurt = (...a) => { hit++; return hurt(...a); };
  for (let i = 0; i < 60 / DT; i++) { men.forEach((m, n) => { m.x = -60; m.z = n * 1.5 - 5; m.hp = m.max; m.order = { x: m.x, z: m.z, cx: m.x, cz: m.z }; m.arm.mags = 3; }); q.x = -60 + dist; q.z = 0; q.stun = 9; sim.phaseT = 299; sim.step(DT); shots += sim.events.filter((e) => e.t === 'shot' && e.w === 'g43').length; sim.events.length = 0; } return { shots, rate: shots ? hit / shots : 0 };
}

test('rain makes men miss more', () => {
  const dry = hits('clear', 40), wet = hits('rain', 40); assert.ok(dry.shots > 100 && wet.shots > 100, `${dry.shots} ${wet.shots}`); assert.ok(wet.rate < dry.rate * 0.88 && wet.rate > dry.rate * 0.55, `${wet.rate.toFixed(2)} against ${dry.rate.toFixed(2)}`);
});

test('in fog no rifleman fires at what is too far to see', () => {
  assert.ok(hits('clear', 70).shots > 50); assert.equal(hits('fog', 70).shots, 0); assert.ok(hits('fog', 40).shots > 50);
});

test('one night the fog comes out of the sea, covers most of the beach, and swallows the searchlights', () => {
  assert.ok(NIGHTS.some((n) => SKIES[n.sky].ashore)); const sim = under('seafog'); sim.step(DT); assert.equal(sim.fogAt(40, 0), 0); const far = sim.seeAt(40, 0); sim.phaseT = 300 * 0.55; sim.step(DT); assert.ok(sim.fogAt(8, 0) > 0.9 && sim.fogAt(60, 0) > 0.9, 'over the sand'); assert.ok(sim.fogAt(-60, 0) < 0.05, 'not over the bluff'); assert.ok(sim.seeAt(40, 0) < far * 0.4);
  sim.light.pool(20, 0, 14, 1); const lit = sim.lightAt(20, 0); sim.bank = null; assert.ok(lit < sim.lightAt(20, 0) * 0.55, 'a beam shows little in there');
});

test('hangars stand only on their plots beside the strip, and nothing blocks the strip', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 9000; const q = STRIP.slots[1]; assert.equal(sim.canPlace('hangar', q.x, q.z), 'locked'); sim.merit = 9; sim.learn('stuka'); assert.equal(sim.canPlace('hangar', -60, 0), 'plot'); assert.equal(sim.canPlace('bags', STRIP.x, 10), 'strip'); assert.equal(sim.build('hangar', q.x, q.z), ''); assert.notEqual(sim.canPlace('hangar', q.x, q.z), '');
});

test('a plane takes off, bombs the place it was sent to, lands again and is loaded for the next flight', () => {
  const sim = new Sim({ seed: 3 }); sim.tech.stuka = 1; sim.gold = 9000; assert.equal(sim.canSupport('stuka'), 'hangar'); const q = STRIP.slots[0]; sim.build('hangar', q.x, q.z); const h = sim.structs.at(-1); h.built = 1; h.hp = h.max; sim.pending = true; run(sim, 0.2); sim.startNight(); sim.waves = []; sim.phaseT = sim.len = 1e4; assert.equal(sim.canSupport('stuka'), ''); assert.equal(sim.call('stuka', 20, 30), ''); assert.equal(sim.canSupport('stuka'), 'flying');
  let bang = null, high = 0, back = false; for (let i = 0; i < 160 / DT && !(back && !sim.canSupport('stuka')); i++) { sim.step(DT); for (const e of sim.events) { if (e.t === 'blast' && !bang) bang = e; if (e.t === 'touch') back = true; } const p = sim.wing[0]; if (p.state === 'fly') high = Math.max(high, poseAt(p.plan, p.t).y - sim.map.strip.y); sim.events.length = 0; }
  assert.ok(high > 25, `climbed ${high}`); assert.ok(bang && Math.hypot(bang.x - 20, bang.z - 30) < SUPPORT.stuka.seek + 8, 'bomb near the mark'); assert.ok(back, 'came home'); assert.equal(sim.canSupport('stuka'), '');
});

test('hangars and their planes are kept in a saved game', () => {
  const sim = new Sim({ seed: 3 }); sim.tech.stuka = 1; const q = STRIP.slots[2]; sim._put('hangar', q.x, q.z, Math.PI / 2, 1); const s = JSON.parse(JSON.stringify(sim.save())), b = new Sim({ save: s }); b.step(DT); assert.equal(b.structs.filter((o) => o.k === 'hangar').length, 1); assert.equal(b.canSupport('stuka'), '');
});

test('a voice fades with distance and is gone at a hundred metres', () => {
  assert.equal(carry(3), 1); assert.ok(carry(20) < carry(10) && carry(40) < 0.2); assert.equal(carry(EARSHOT), 0); assert.equal(carry(100), 0);
});
