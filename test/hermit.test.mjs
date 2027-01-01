// The hermit: steel in front, a crab at the sides, and the small ones behind it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { SHELL, TRAIN, before, covers } from '../js/sim/hermit.js'; import { NIGHTS, MONSTERS } from '../js/sim/data.js';
const X = -30, field = (seed = 3) => { const s = new Sim({ seed }); s.beginPrep(); s.soldiers.length = 0; s.vehicles.length = 0; s.structs.length = 0; s._restruct(); s.startNight(); s.waves = []; s.len = 1e4; return s; };
const big = (s, x = X, z = 0, yaw = -Math.PI / 2) => { const h = spawnMonster(s, 'hermit', x, z); h.out = true; h.yaw = yaw; h.grit = 1; return h; };
const loss = (s, h, f) => { const a = h.hp; f(); const d = a - h.hp; h.hp = a; return d; };

test('a rifle does next to nothing to the steel and bites from the side', () => {
  const s = field(), h = big(s), front = loss(s, h, () => s.hurt(h, 100, { x: X - 40, z: 0, small: 1 })), side = loss(s, h, () => s.hurt(h, 100, { x: X, z: 40, small: 1 })), back = loss(s, h, () => s.hurt(h, 100, { x: X + 40, z: 0, small: 1 }));
  assert.ok(front < side * 0.08, `${front} against ${side}`); assert.ok(side > 60 && Math.abs(side - back) < 1e-6);
});
test('a flat shell loses most of it on the steel, the 88 and the Tiger go through, and what falls from above does not ask', () => {
  const s = field(), h = big(s); s.step(0.05); const hit = (flat) => loss(s, h, () => s.blast(h.x - 1, h.y + 1, h.z, 4, 400, { from: [h.x - 60, h.z], flat })), pak = hit('pak'), flak = hit('flak88'), tiger = hit('kwk36'), mortar = hit(null);
  assert.ok(pak < flak * 0.4, `${pak} ${flak}`); assert.equal(tiger, flak); assert.equal(mortar, flak);
});
test('sparks fly off it, not too many of them', () => {
  const s = field(), h = big(s); s.events.length = 0; for (let i = 0; i < 40; i++) s.hurt(h, 10, { x: X - 30, z: 0, small: 1 }); assert.equal(s.events.filter((e) => e.t === 'clang').length, 1);
});
test('the small ones fall in behind it and keep the steel between themselves and the guns', () => {
  const s = field(), h = big(s, 20), D = []; for (let i = 0; i < 24; i++) { const m = spawnMonster(s, 'drowned', 24 + (i % 6) * 1.5, -6 + (i >> 2) * 2); m.out = true; D.push(m); }
  for (let i = 0; i < 20 * 14; i++) s.step(0.05); const led = D.filter((m) => m.lee === h && !m.dead), safe = led.filter((m) => !before(h, m.x, m.z) && covers(s, m, h.x - 60, h.z));
  assert.ok(led.length >= 18, `${led.length} walk with it`); assert.ok(safe.length >= led.length * 0.85, `${safe.length} of ${led.length} are covered`); assert.ok(led.every((m) => Math.hypot(m.x - h.x, m.z - h.z) < 12));
  assert.ok(new Set(led.map((m) => m.leeI)).size === led.length && h.train.size <= TRAIN.most, 'no two in one place');
});
test('when it falls they go on alone', () => {
  const s = field(), h = big(s, 20), D = []; for (let i = 0; i < 10; i++) { const m = spawnMonster(s, 'drowned', 24, i - 5); m.out = true; D.push(m); } for (let i = 0; i < 20 * 6; i++) s.step(0.05); assert.ok(D.some((m) => m.lee === h));
  s.hurt(h, 1e6, {}); const x0 = D.map((m) => m.x); for (let i = 0; i < 20 * 6; i++) s.step(0.05); assert.ok(D.every((m) => !m.lee)); assert.ok(D.filter((m, i) => m.dead || m.x < x0[i] - 4).length >= 7, 'they keep coming');
});
test('a shot at one behind it mostly strikes the steel', () => {
  const s = field(), h = big(s), q = spawnMonster(s, 'drowned', X + 5, 0); q.out = true; q.lee = h; assert.equal(covers(s, q, X - 50, 0), h); assert.equal(covers(s, q, X, 50), null, 'not from the side'); q.x = X - 5; assert.equal(covers(s, q, X - 50, 0), null, 'not before it');
});
test('it breaks wire and walks on, and turns slowly enough to be taken in the flank', () => {
  const s = field(), h = big(s, X, 0, 0); s.step(0.05); let t = 0; while (Math.abs(h.yaw + Math.PI / 2) > 0.3 && t < 20) { s.step(0.05); t += 0.05; } assert.ok(t > 1.2 && t < 9, `${t} s to turn round`);
});
test('one that has only just come out of the water, or stands stunned, troubles nobody', () => { const s = field(), h = spawnMonster(s, 'hermit', 20, 0), m = spawnMonster(s, 'drowned', 24, 0); m.out = true; h.numb = 3; for (let i = 0; i < 40; i++) s.step(0.05); h.out = true; for (let i = 0; i < 40; i++) s.step(0.05); assert.ok(!h.dead); });
test('it comes from night eighteen, and each time something else stays away', () => {
  assert.ok(NIGHTS.slice(0, 17).every((n) => !n.w.some((w) => w[0] === 'hermit'))); assert.ok(NIGHTS[17].w.some((w) => w[0] === 'hermit')); assert.ok(NIGHTS[17].new.includes('hermit')); assert.ok(MONSTERS.hermit.shell && SHELL.keep < 1);
});
