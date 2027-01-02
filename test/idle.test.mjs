// Nobody stands about in the rear: a few men watch the command post, the rest go up to the line, and spare stretcher teams wait close behind it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { HQ } from '../js/sim/map.js';
import { rearward } from '../js/sim/soldiers.js';
import { spawnMonster } from '../js/sim/monsters.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; sim.doom.man = sim.doom.car = 0; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); each?.(sim); sim.events.length = 0; } };
const men = (sim, n) => Array.from({ length: n }, (_, i) => sim._soldier('rifle', HQ.x + 16 + (i % 8) * 1.5, -12 + Math.floor(i / 8) * 4));
const back = (sim) => sim.alive.filter((m) => m.x < HQ.x + 62);

test('of sixty men at the command post only a handful stay, and the sandbags round it count as well', () => {
  const sim = quiet(); men(sim, 60); const said = new Set(); run(sim, 90, () => { for (const e of sim.events) if (e.t === 'say') said.add(e.k); });
  const guards = sim.alive.filter((m) => m.post && rearward(m.post)).length, upstairs = sim.alive.filter((m) => m.post?.s?.k === 'villa').length; assert.ok(guards >= 1 && guards <= 4, `${guards} on guard`); assert.ok(upstairs <= 4, `${upstairs} in the houses`);
  assert.ok(back(sim).length <= 9, `${back(sim).length} of 60 are still in the rear`); assert.ok(sim.alive.filter((m) => m.at && m.x > HQ.x + 62).length > 45, 'the others have taken a place further up');
});

test('once the beasts are at the command post the limit no longer holds', () => {
  const sim = quiet(), L = men(sim, 30); run(sim, 60); assert.equal(sim.rear, true); for (let i = 0; i < 6; i++) { const q = spawnMonster(sim, 'drowned', HQ.x + 50, -6 + i * 2); q.rise = -1; q.out = true; q.hp = q.max = 1e6; q.def = { ...q.def, speed: 0 }; } for (const m of L) m.reT = 0; run(sim, 5); assert.equal(sim.rear, false);
});

test('spare stretcher teams wait behind the line, each in a place of its own, and come back when it gets dangerous', () => {
  const sim = quiet(); sim.tech.aid = 1; const T = [20, 34, -24].map((z) => sim._put('aid', HQ.x + 42, z, Math.PI / 2, 1)); sim._restruct(); for (let i = 0; i < 12; i++) sim._soldier('medic', HQ.x + 30, -10 + i * 1.6); men(sim, 20);
  run(sim, 70); const out = sim.crews.filter((t) => t.look), home = sim.crews.filter((t) => !t.look); assert.equal(sim.crews.length, 6); assert.equal(home.length, 2, 'two stay for three aid stations'); assert.equal(out.length, 4);
  for (const t of out) { assert.equal(t.st, 'wait'); for (const m of [t.a, t.b]) assert.ok(m.x > HQ.x + 80 && Math.hypot(m.x - t.look.x, m.z - t.look.z) < 4, `at his place: ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`); for (const o of out) if (o !== t) assert.ok(Math.hypot(o.a.x - t.a.x, o.a.z - t.a.z) > 15, 'not in a crowd'); }
  const t = out[0]; for (const m of sim.soldiers) m.hp = m.max = 1e6; const q = spawnMonster(sim, 'drowned', t.look.x + 20, t.look.z); q.rise = -1; q.out = true; q.hp = q.max = 1e6; q.def = { ...q.def, speed: 0 }; for (let i = 0; i < 5; i++) { const o = spawnMonster(sim, 'drowned', t.look.x + 18, t.look.z + i - 2); o.rise = -1; o.out = true; o.hp = o.max = 1e6; o.def = { ...o.def, speed: 0 }; }
  run(sim, 4); assert.equal(t.look, null, 'they leave'); run(sim, 30); assert.ok(T.some((s) => Math.hypot(s.x - t.a.x, s.z - t.a.z) < 14), 'and are back at a tent');
});

test('a fallen man is reached sooner by a team that waits near the line', () => {
  const time = (spare) => { const sim = quiet(); sim.tech.aid = 1; sim._put('aid', HQ.x + 42, 20, Math.PI / 2, 1); sim._restruct(); for (let i = 0; i < (spare ? 4 : 2); i++) sim._soldier('medic', HQ.x + 40, 26 + i * 1.6); run(sim, 40); const m = sim._soldier('rifle', -70, 10); sim.hitMan(m, 1e4, { x: -67, z: 10 }); let at = 99; run(sim, 60, () => { if (at === 99 && m.litter?.on) at = sim.t; }); return at - 40; };
  const a = time(false), b = time(true); assert.ok(b < a - 5, `${b.toFixed(0)} s against ${a.toFixed(0)} s`);
});

test('the stretcher is always where its bearers are, also after they have handed a man in', () => {
  const sim = quiet(); sim.tech.aid = 1; sim._put('aid', HQ.x + 42, 20, Math.PI / 2, 1); sim._restruct(); for (let i = 0; i < 6; i++) sim._soldier('medic', HQ.x + 40, 26 + i * 1.6); let worst = 0, brought = 0; const seen = new Map();
  for (let n = 0; n < 4; n++) { for (const z of [10, 44]) { const m = sim._soldier('rifle', -70, z); sim.hitMan(m, 1e4, { x: -67, z }); } run(sim, 45, () => { for (const t of sim.crews) { const d = Math.hypot(t.x - (t.a.x + t.b.x) / 2, t.z - (t.a.z + t.b.z) / 2); const p = seen.get(t); if (p && d > 4.5) worst = Math.max(worst, Math.hypot(t.x - p[0], t.z - p[1])); seen.set(t, [t.x, t.z]); } }); brought = sim.stats.saved + sim.wounded.filter((c) => c.bed).length; }
  assert.ok(brought >= 6, `${brought} brought in`); assert.ok(worst < 4, `the stretcher jumps ${worst.toFixed(1)} m`);
});
