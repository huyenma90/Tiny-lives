// A round that strikes a creature is seen to hurt it, and changes nothing else.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js';

const field = () => { const s = new Sim({ seed: 3, plain: true }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.plan = () => ({ sky: 'clear', w: [] }); return s; };
const foe = (s, k, x, z) => { const q = spawnMonster(s, k, x, z); Object.assign(q, { rise: -1, out: true, y: s.map.height(x, z) }); return q; };

test('a hit is noted with the side it came from, and the pain is gone within half a second', () => {
  const s = field(), q = foe(s, 'brute', -40, 4); s.hurt(q, 20, { x: -60, z: 4 }); assert.ok(q.pain >= 0.5 && q.pain <= 1); assert.equal(q.hits, 1); assert.ok(q.kx > 0 && Math.abs(q.kz) < 1e-9); for (let i = 0; i < 0.5 / DT; i++) s.step(DT); assert.equal(q.pain, 0);
});
test('fire that eats at it does not make it start at every moment', () => { const s = field(), q = foe(s, 'brute', -40, 4); s.hurt(q, 5, { quiet: 1, x: -60, z: 4 }); assert.ok(!q.pain && !q.hits); });
test('a round that strikes says whom, and one that misses says nobody', () => {
  const s = field(), E = []; for (let i = 0; i < 4; i++) s._soldier('rifle', -58, i * 3); for (let i = 0; i < 6; i++) foe(s, 'drowned', -36, i * 2); for (let i = 0; i < 12 / DT; i++) { s.step(DT); E.push(...s.events.filter((v) => v.t === 'shot')); s.events.length = 0; }
  const hit = E.filter((v) => v.surf === 'flesh'); assert.ok(hit.length > 5 && hit.length < E.length, `${hit.length} of ${E.length}`); assert.ok(hit.every((v) => v.q?.def)); assert.ok(E.filter((v) => v.surf !== 'flesh').every((v) => !v.q));
});
test('pain is only shown: without it the same fight ends the same way', () => {
  const fight = (numb) => { const s = field(); for (let i = 0; i < 6; i++) s._soldier(i % 2 ? 'smg' : 'rifle', -60, i * 3 - 8); for (let i = 0; i < 24; i++) foe(s, ['drowned', 'hound', 'brute'][i % 3], -30 + (i % 4) * 3, i - 12); for (let i = 0; i < 20 / DT; i++) { s.step(DT); s.events.length = 0; if (numb) for (const m of s.monsters) m.pain = m.hits = 0; } return JSON.stringify([s.stats.kills, s.monsters.map((m) => [m.k, m.x, m.z, m.hp]), s.soldiers.map((m) => [m.x, m.z, m.hp])]); };
  assert.equal(fight(true), fight(false));
});
