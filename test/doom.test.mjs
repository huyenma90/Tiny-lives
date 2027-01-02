// One man in ten who falls is dead at once, and one car in ten that is destroyed blows up with all it carries. Nobody can bring those back. Everything else is as it was.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : next(s, c));`));
const THREE = await import('three'), { Battle } = await import('../js/view/battle.js'), { Sim, DT } = await import('../js/sim/sim.js'), { newVehicle } = await import('../js/sim/soldiers.js'), { DOOM } = await import('../js/sim/data.js'), { fall } = await import('../js/sim/medic.js'), { burn } = await import('../js/sim/mend.js');

const quiet = (man = 0, car = man, seed = 3) => { const s = new Sim({ seed, plain: true }); s.waves = []; s.soldiers.length = s.vehicles.length = 0; s.phase = 'night'; s.phaseT = s.len = 1e4; s.lightAt = () => 1; s.tech.aid = 1; s.doom.man = man; s.doom.car = car; return s; };
const run = (s, sec, fn) => { const E = []; for (let i = 0; i < sec / DT; i++) { s.step(DT); E.push(...s.events); s.events.length = 0; if (fn?.()) break; } return E; };
const drop = (s, x, z) => { const m = s._soldier('rifle', x, z); s.hitMan(m, 1e4, { x: x + 3, z }); return m; };
const car = (s, k = 'panzer', x = -90, z = 14) => { const v = newVehicle(s, k, x, z); v.home = [x, z]; s.vehicles.push(v); return v; };

test('it is one in ten of both, drawn anew for every man and every car', () => {
  assert.deepEqual(DOOM, { man: 0.1, car: 0.1 }); let men = 0, cars = 0; const N = 1500; for (const seed of [3, 8]) { const s = quiet(0, 0, seed); assert.deepEqual(new Sim({ seed }).doom, DOOM); s.doom = { ...DOOM }; s.blast = () => {}; const m = s._soldier('rifle', -60, 10), v = car(s);
    for (let i = 0; i < N; i++) { fall(s, m, 0); v.burn = 0.01; burn(s, v, DT); assert.ok(m.slain === (s.bodies.length > 0) && v.blown === v.lost); s.wounded.length = s.bodies.length = s.fires.length = s.events.length = 0; } men += s.stats.slain; cars += s.stats.blown; }
  for (const n of [men, cars]) assert.ok(n > 2 * N * 0.08 && n < 2 * N * 0.12, `${n} of ${2 * N}`);
});

test('a man who is killed outright is lost at once: he lies among the dead, no team goes out for him, and the morning does not bring him back', () => {
  const s = quiet(1); s._put('aid', -92, 20, Math.PI / 2, 1); s._restruct(); const T = [0, 1].map((i) => s._soldier('medic', -90, 24 + i * 2, { team: 77, role: i })), m = drop(s, -62, 14), E = [...s.events]; s.events.length = 0;
  assert.ok(m.dead && m.slain && !m.down); assert.ok(s.bodies.includes(m) && !s.wounded.includes(m)); assert.deepEqual([s.stats.down, s.stats.slain, s.stats.lost, s.total.lost], [1, 1, 1, 1]); const e = E.find((q) => q.t === 'mandown'); assert.ok(e.slain);
  const F = run(s, 40); assert.ok(!s.soldiers.includes(m)); assert.ok(Math.hypot(m.x + 62, m.z - 14) < 1, 'he lies where he fell'); assert.ok(!F.some((q) => q.t === 'say' && ['medgo', 'smoke', 'medno', 'down'].includes(q.k)), 'nobody speaks of fetching him'); assert.ok(T.every((q) => Math.hypot(q.x - m.x, q.z - m.z) > 8), 'nobody goes'); s._win(); assert.equal(s.stats.lost, 1, 'and he is not counted twice'); run(s, 0.2); s.nextNight(); assert.ok(!s.soldiers.includes(m) && !s.bodies.includes(m));
});
test('whoever stands near says which of the two it is', () => {
  for (const [p, k, no] of [[1, 'slain', 'down'], [0, 'down', 'slain']]) { const s = quiet(p); for (let i = 0; i < 3; i++) s._soldier('rifle', -64, 10 + i * 3); drop(s, -60, 12); const said = s.events.filter((e) => e.t === 'say').map((e) => e.k); assert.ok(said.includes(k) && !said.includes(no), said.join()); }
});

test('a car that blew up is beyond repair: the crew still gets out first, no engineer goes to it, and it is not among what was left unmended', () => {
  for (const k of ['halftrack', 'panzer', 'tiger']) {
    const s = quiet(0, 1), v = car(s, k); for (let i = 0; i < 3; i++) s._soldier('engineer', -112, 6 + i * 3); s.hitVehicle(v, 1e6); assert.ok(v.burn > 4 && !v.dead, 'it burns as long as any other before it goes up'); const E = run(s, 60), w = E.find((e) => e.t === 'wreck'); assert.ok(w.blown && w.vehicle && v.dead && v.blown && v.lost); assert.equal(s.stats.blown, 1);
    assert.equal(v.fix, 0); assert.ok(!v.builders); assert.ok(!E.some((e) => ['rebuilt', 'work'].includes(e.t) || (e.t === 'say' && ['fixcar', 'runs'].includes(e.k)) || (e.t === 'radio' && /^fix/.test(e.k))), k); const at = [v.x, v.z]; s._win(); const F = run(s, 1); assert.ok(!F.some((e) => e.t === 'forfeit')); assert.ok(!s.stats.scrap); assert.deepEqual([v.x, v.z], at); s.nextNight(); assert.ok(!s.vehicles.includes(v), 'the next evening the wreck is gone');
  }
});
test('the other nine can be mended as before, and works that fall can always be put back up', () => {
  const s = quiet(1, 0), v = car(s), w = s._put('nest', -100, 30, 1.57, 1); s._restruct(); s._soldier('engineer', -112, 14); s.doom.car = 0; s.hitVehicle(v, 1e6); s.hitStruct(w, 1e6); assert.ok(!s.broken[0].lost); const E = run(s, 170, () => !s.broken.length && !v.dead && !(v.burn > 0)); assert.equal(E.filter((e) => e.t === 'rebuilt').length, 2); assert.equal(s.stats.blown, 0);
});
test('a car that blows up hurts those beside it no more than any other, and nothing else that is left to chance comes out differently', () => {
  const night = (p) => { const s = quiet(0, p), v = car(s), L = [3, 4.5, 6, 8].map((d) => s._soldier('rifle', -90 + d, 14)); v.burn = 0.01; burn(s, v, DT); return [L.map((m) => m.hp), s.R()]; }; assert.deepEqual(night(1), night(0));
  const roll = (p) => { const s = quiet(p); drop(s, -60, 10); return s.R(); }; assert.equal(roll(1), roll(0));
});

test('the turret goes up in the air and comes down on the hull, where it stays', () => {
  const b = Object.create(Battle.prototype), at = (v, t, pv) => { const o = b._tossed(v, t, pv), c = new THREE.Vector3(...pv).applyQuaternion(o.q).add(o.at); return { c, q: o.q.clone() }; }; const UP = new THREE.Vector3(0, 1, 0);
  for (const [pv, half] of [[[0, 1.8, -0.55], 1.47], [[0, 1.92, 0.15], 1.78], [[-0.02, 1.8, 0.065], 1.14]]) for (let id = 1; id < 30; id++) { const v = { id, turret: id * 0.4, pitch: 0.1 }, a = at(v, 0, pv), top = at(v, 1, pv), end = at(v, 2.6, pv), late = at(v, 90, pv);
    assert.ok(a.c.distanceTo(new THREE.Vector3(...pv)) < 1e-6 && Math.abs(a.q.angleTo(new THREE.Quaternion().setFromAxisAngle(UP, v.turret))) < 1e-3, 'it starts where it sat'); assert.ok(top.c.y > pv[1] + 4); assert.ok(end.c.distanceTo(late.c) < 1e-6 && end.q.angleTo(late.q) < 1e-6, 'it lies still'); assert.ok(Math.abs(late.c.y - pv[1]) < 0.1 && Math.abs(late.c.x - pv[0]) < half * 0.5, 'on the hull'); const lean = UP.clone().applyQuaternion(late.q).angleTo(UP); assert.ok(lean > 0.15 && lean < 0.35, `askew: ${lean}`);
    let p = at(v, 1.95, pv); for (let t = 1.95; t < 2.6; t += 0.01) { const n = at(v, t, pv); assert.ok(n.c.distanceTo(p.c) < 0.16 && n.q.angleTo(p.q) < 0.2, 'and does not jump'); p = n; } }
});
