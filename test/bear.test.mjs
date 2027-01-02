// An anti-aircraft gun fires over the rim of its own work, never through it, and leaves what gets in under it to the men beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { HQ } from '../js/sim/map.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { through } from '../js/sim/solid.js';
import { bears, floorAt, lowest } from '../js/sim/bear.js';

const quiet = () => { const sim = new Sim({ seed: 3, plain: true }); sim.waves = []; sim.soldiers.length = 0; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.lightAt = () => 1; return sim; };
const beast = (sim, x, z, k = 'drowned') => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e7; m.def = { ...m.def, speed: 0.001, dmg: 0 }; return m; };
const crewed = (sim, k, x, z, n = 3) => { for (const s of sim.structs) if (s.def.gun) s.dead = true; const s = sim._put(k, x, z, Math.PI / 2, 1); sim._restruct(); for (let i = 0; i < n; i++) { const p = sim.posts.find((q) => q.s === s && q.crew === i), m = sim._soldier('rifle', p.x, p.z); m.post = p; p.by = m.id; m.x = p.x; m.z = p.z; m.y = p.y; m.at = true; } return s; };
const run = (sim, t, each) => { for (let i = 0; i < t / DT; i++) { sim.step(DT); for (const e of sim.events) each(e); sim.events.length = 0; } };

test('no round of a flak tower goes through its own bags or its own concrete, whatever it fires at', () => {
  const k = 'flaktower', w = 'flak38'; for (const at of [[-90, 6], [-60, -20], [-150, 30]]) {
    const sim = quiet(), s = crewed(sim, k, ...at); for (let i = 0; i < 10; i++) { const a = i * 0.63, r = 9 + i * 6; beast(sim, s.x + Math.cos(a) * r, s.z + Math.sin(a) * r); }
    let shots = 0, bad = 0; run(sim, 25, (e) => { if (e.t !== 'shot' || e.w !== w) return; shots++; if (through(sim, s, [e.x, e.y, e.z], [e.tx, e.ty, e.tz])) bad++; }); assert.ok(shots > 60, `${k}: ${shots} rounds`); assert.equal(bad, 0, `${k}: ${bad} of ${shots} rounds`);
  }
});

test('the barrel itself never dips into the bags, on its way round either', () => {
  const sim = quiet(), s = crewed(sim, 'flaktower', -90, 6), a = beast(sim, s.x + 24, s.z), b = beast(sim, s.x - 26, s.z + 3); let t = 0; run(sim, 24, () => {}); for (const q of [a, b]) { q.dead = false; }
  for (let i = 0; i < 20 / DT; i++) { sim.step(DT); sim.events.length = 0; t += DT; if (t > 8) a.under = true; assert.ok(Math.tan(s.pitch) >= lowest(s, s.yaw + s.turret) - 1e-3, `${s.pitch} at ${s.turret}`); }
});

test('the crew of a flak tower leaves what is right below to those with rifles, and takes what it can reach', () => {
  const sim = quiet(), s = crewed(sim, 'flaktower', -150, 6), near = beast(sim, s.x + 9, s.z), far = beast(sim, s.x + 40, s.z + 2); assert.ok(!bears(s, near)); assert.ok(bears(s, far)); const hit = { flak38: new Set(), other: new Set() };
  run(sim, 20, (e) => { if (e.t === 'shot' && e.q) hit[e.w === 'flak38' ? 'flak38' : 'other'].add(e.q); }); assert.ok(hit.flak38.has(far)); assert.ok(!hit.flak38.has(near)); assert.ok(hit.other.has(near), 'the loaders take their rifles');
});

test('a flak tower still covers the ground from some twenty metres on, and the whole sky', () => {
  const sim = quiet(), s = crewed(sim, 'flaktower', HQ.x + 60, 6); for (let a = 0; a < 6.28; a += 0.2) { const x = s.x + Math.cos(a) * 30, z = s.z + Math.sin(a) * 30; assert.ok(floorAt(s, x, z) < s.y + 1.6, `${(floorAt(s, x, z) - s.y).toFixed(2)} m over the ground at ${a.toFixed(1)}`); }
});

test('anti-tank guns and nests behind the edge of the bluff can still fire down at the beach', () => {
  for (const k of ['pak40', 'nest']) { const sim = quiet(), s = crewed(sim, k, -98, 14, 1), q = beast(sim, -30, 14, 'brute'); assert.ok(bears(s, q), k); }
});

test('a machine-gun nest on the edge of the bluff fires down at the beach over its low front, not through it', () => {
  let n = 0, bad = 0; for (const [x, z] of [[-88, 14], [-94, 40], [-98, 14]]) {
    const sim = new Sim({ seed: 3 }); sim.waves = []; sim.soldiers.length = 0; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.lightAt = () => 1; for (const s of sim.structs) if (s.def.gun) s.dead = true;
    const s = sim._put('nest', x, z, Math.PI / 2, 1); sim._restruct(); const p = sim.posts.find((q) => q.s === s && q.crew === 0), m = sim._soldier('mg', p.x, p.z); m.post = p; p.by = m.id; m.x = p.x; m.z = p.z; m.y = p.y; m.at = true;
    for (const [r, a] of [[12, 0.6], [32, 0], [45, 0], [60, -0.9]]) { for (const q of sim.monsters) q.dead = true; const q = spawnMonster(sim, 'drowned', x + Math.cos(a) * r, z + Math.sin(a) * r); q.rise = -1; q.out = true; q.hp = q.max = 1e7; q.def = { ...q.def, speed: 0.001, dmg: 0 }; for (let i = 0; i < 2 / DT; i++) { sim.step(DT); for (const e of sim.events) if (e.t === 'shot' && e.w === 'mg42') { n++; if (through(sim, s, [e.x, e.y, e.z], [e.tx, e.ty, e.tz])) bad++; } sim.events.length = 0; } }
  }
  assert.ok(n > 60, `it fires (${n})`); assert.equal(bad, 0, `${bad} of ${n} rounds go through its own bags`);
});
