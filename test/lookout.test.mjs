// Snipers: they stand high, and where the beach lies before them, not in the houses behind the bluff.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { HQ, coast } from '../js/sim/map.js';
import { stays } from '../js/sim/command.js';
import { spawnMonster } from '../js/sim/monsters.js';

const EDGE = -112, quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; sim.doom.man = sim.doom.car = 0; return sim; };
const run = (sim, s) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); sim.events.length = 0; } };
const snipers = (sim, n) => Array.from({ length: n }, (_, i) => sim._soldier('sniper', HQ.x + 18, -8 + i * 2));
const beast = (sim, x, z) => { const q = spawnMonster(sim, 'drowned', x, z); q.rise = -1; q.out = true; q.hp = q.max = 1e6; q.def = { ...q.def, speed: 0, dmg: 0 }; return q; };
/** How much of the sand before him he has in sight. */
const sand = (sim, m) => { let n = 0, k = 0; for (let u = 4; u <= 60; u += 8) for (let d = -40; d <= 40; d += 20) { const z = m.z + d, x = coast(z) + u; k++; if (sim.sees(m.x, m.y + 1.3, m.z, x, sim.map.height(x, z) + 1, z, 7)) n++; } return n / k; };

test('from the command post snipers go up to the edge of the bluff, and have the beach in sight', () => {
  const sim = quiet(), S = snipers(sim, 6); run(sim, 50); for (const m of S) { const at = `${m.post?.s?.k || 'edge'} ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`; assert.ok(m.at && m.post.high && m.x > EDGE, at); assert.ok(sand(sim, m) > 0.8, `${at} sees ${(sand(sim, m) * 100).toFixed(0)}% of the sand`); }
});

test('a watch tower at the front is the best place, one behind the bluff is not worth staying for', () => {
  const sim = quiet(), [far, back] = [[-60, 10], [-180, -20]].map(([x, z]) => sim._put('tower', x, z, Math.PI / 2, 1)); sim._restruct(); const S = snipers(sim, 4); run(sim, 65); const on = (t) => S.filter((m) => m.post?.s === t).length; assert.equal(on(far), 2, 'both places up there'); assert.equal(on(back), 0); assert.ok(S.every((m) => m.at && m.post.high && m.x > EDGE));
});

test('where the trenches are full, men with ordinary weapons make room for him and find another place', () => {
  const sim = quiet(), edge = sim.posts.filter((p) => p.high && p.x > EDGE), L = edge.map((p) => { const m = sim._soldier('rifle', p.x, p.z); m.post = p; p.by = m.id; m.at = true; m.reT = 1e6; return m; }); L[0].order = { x: L[0].x, z: L[0].z, cx: L[0].x, cz: L[0].z }; const kept = L[0].post; run(sim, 2); assert.ok(edge.every((p) => p.by), 'full');
  const S = snipers(sim, 3); run(sim, 50); for (const m of S) assert.ok(m.at && m.post.high && m.x > EDGE, `${m.x.toFixed(0)}, ${m.z.toFixed(0)}`); assert.equal(kept.by, L[0].id, 'not one under orders'); const out = L.filter((m) => !edge.includes(m.post)); assert.equal(out.length, 3); assert.ok(out.every((m) => m.at && m.post), 'each has a new place');
});

test('with the beasts at the command post he stays up behind them, and does not run through them to the front', () => {
  const sim = quiet(); for (let i = 0; i < 6; i++) beast(sim, HQ.x + 74, -8 + i * 3); const [m] = snipers(sim, 1); m.hp = m.max = 1e6; run(sim, 20); assert.ok(sim.home > 2); assert.ok(m.x < EDGE && m.post?.high, `${m.post?.s?.k} ${m.x.toFixed(0)}`);
});

test('as long as he has something to shoot at, the command post does not get him down from there', () => {
  const sim = quiet(), [m] = snipers(sim, 1); run(sim, 45); for (let i = 0; i < 2; i++) sim._soldier('rifle', m.x - 2, m.z + 3 + i); run(sim, 0.2); assert.equal(stays(sim, m), null, 'nothing to do: he can go'); beast(sim, m.x + 70, m.z); run(sim, 1); assert.ok(m.target); assert.equal(stays(sim, m), 'close');
});
