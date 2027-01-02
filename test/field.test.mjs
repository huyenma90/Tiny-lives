// Weather, the airstrip, and how far a voice carries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { STRIP } from '../js/sim/map.js';
import { SKIES, SUPPORT, NIGHTS } from '../js/sim/data.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { poseAt, standOf, clearance } from '../js/sim/flight.js';
import { carry, EARSHOT } from '../js/audio.js';

const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); each?.(sim); sim.events.length = 0; } };
const under = (sky, seed = 3) => { const sim = new Sim({ seed, plain: true }), plan = sim.plan(); sim.plan = () => ({ ...plan, sky }); sim.beginPrep(); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 300; return sim; };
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

/** A night without creatures, with a plane in every hangar. */
function field() { const sim = new Sim({ seed: 3, plain: true }); sim.tech.stuka = 2; for (const q of STRIP.slots) sim._put('hangar', q.x, q.z, Math.PI / 2, 1); sim.pending = true; run(sim, 0.5); sim.startNight(); sim.waves = []; sim.phaseT = sim.len = 1e4; return sim; }
const where = (sim, p) => (p.state === 'fly' ? { ...poseAt(p.plan, p.t) } : { ...standOf(sim.map, p.slot), y: sim.map.strip.y }), away = (p) => p.state === 'fly' && p.t > 0 && p.t < p.plan.T;

test('planes called as fast as one can click never touch, share the strip or wait for ever', () => {
  const sim = field(); let calls = 0, bombs = 0, near = 1e9, past = 1e9, both = 0, wait = 0; const seen = new Set(); run(sim, 330, () => {
    if (!sim.canSupport('stuka')) { calls++; sim.call('stuka', 10 + 30 * Math.sin(calls * 2.1), 70 * Math.sin(calls * 1.3)); wait = Math.max(wait, -sim.sent.t); } for (const s of sim.shells) if (s.k === 'bomb' && !seen.has(s)) { seen.add(s); bombs++; }
    const L = sim.wing.map((p) => ({ p, ...where(sim, p) })); let on = 0; for (const a of L) { if (away(a.p) && a.y < sim.map.strip.y + 1 && Math.abs(a.x - STRIP.x) < STRIP.hw - 2) on++; for (const b of L) { if (a === b) break; const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); if (away(a.p) && away(b.p)) near = Math.min(near, d); else past = Math.min(past, d); } } if (on > 1) both++; });
  assert.ok(near > 18, `two on the move came within ${near.toFixed(1)} m`); assert.ok(past > 14.5, `${past.toFixed(1)} m from one that stands`); assert.equal(both, 0, 'one at a time on the strip'); assert.ok(wait > 3 && wait < 50, `longest wait ${wait.toFixed(0)} s`); assert.ok(bombs >= 11, `${bombs} bombs`);
});

test('with the strip free a plane leaves at once, and the next follows within seconds', () => {
  const sim = field(), plan = (i, others) => clearance(sim.map, STRIP.slots[i], 20, 30, others), a = plan(0, []); assert.equal(a.wait, 0); const b = plan(1, [{ plan: a, t: 0 }]); assert.ok(b.wait > 3 && b.wait < 12, `${b.wait}`); const c = plan(2, [{ plan: a, t: 0 }, { plan: b, t: -b.wait }]); assert.ok(c.wait > b.wait && c.wait < 22, `${c.wait}`);
});

test('a plane that waits for the strip is lost with its hangar', () => {
  const sim = field(); sim.call('stuka', 20, 30); sim.call('stuka', 20, 30); const p = sim.sent; assert.ok(p.t < -2); sim.wreck(p.s); run(sim, 0.2); assert.ok(!sim.wing.includes(p)); assert.equal(sim.wing.filter((q) => q.state === 'fly').length, 1);
});

test('no lantern stands where a plane comes out of its hangar', () => {
  const { map } = new Sim({ seed: 3 }); for (const q of STRIP.slots) assert.ok(!map.statics.some((s) => s.k === 'lantern' && s.x < STRIP.x && Math.abs(s.z - q.z) < 3), `plot at ${q.z}`); assert.equal(map.statics.filter((s) => s.k === 'lantern').length, 18);
});

test('hangars and their planes are kept in a saved game', () => {
  const sim = new Sim({ seed: 3 }); sim.tech.stuka = 1; const q = STRIP.slots[2]; sim._put('hangar', q.x, q.z, Math.PI / 2, 1); const s = JSON.parse(JSON.stringify(sim.save())), b = new Sim({ save: s }); b.step(DT); assert.equal(b.structs.filter((o) => o.k === 'hangar').length, 1); assert.equal(b.canSupport('stuka'), '');
});

test('a voice fades with distance and is gone at a hundred metres', () => {
  assert.equal(carry(3), 1); assert.ok(carry(20) < carry(10) && carry(40) < 0.2); assert.equal(carry(EARSHOT), 0); assert.equal(carry(100), 0);
});
