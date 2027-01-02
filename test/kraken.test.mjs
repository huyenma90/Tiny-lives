// The giant octopus (js/sim/kraken.js, js/view/kraken.js): fast and not tough, it goes where the most men stand, winds its arms round them, and lifts tanks off the ground.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { newVehicle } from '../js/sim/soldiers.js'; import { ARM, HOIST, ROOTS, rootOf } from '../js/sim/kraken.js'; import { NIGHTS, MONSTERS } from '../js/sim/data.js';
const X = -62, field = (seed = 3) => { const s = new Sim({ seed }); s.beginPrep(); s.soldiers.length = 0; s.vehicles.length = 0; s.structs.length = 0; s._restruct(); s.startNight(); s.waves = []; s.len = 1e4; s.doom.man = s.doom.car = 0; return s; };
const man = (s, x, z) => { const m = s._soldier('rifle', x, z); m.order = { x, z }; m.arm.mag = m.arm.mags = 0; m.spot = [x, z]; return m; };
/** Men who stand where they were put: without ammunition they would run for more. */
const stand = (s) => { for (const m of s.soldiers) if (m.spot && !m.seized && !m.down && m.plunge == null) { m.x = m.px = m.spot[0]; m.z = m.pz = m.spot[1]; } };
const beast = (s, x, z = 0) => { const k = spawnMonster(s, 'kraken', x, z, 1, 1); k.out = true; k.yaw = -Math.PI / 2; return k; };
const run = (s, t, each) => { const E = []; for (let a = 0; a < t; a += DT) { stand(s); s.step(DT); E.push(...s.events); s.events.length = 0; if (each?.(E) === false) break; } return E; };
const until = (s, t, ok) => { let yes = false; run(s, t, () => { yes = !!ok(); return !yes; }); return yes; };

test('it is faster than anything of its size, and has less blood', () => {
  const big = Object.entries(MONSTERS).filter(([k, d]) => d.r >= 2 && k !== 'kraken'), K = MONSTERS.kraken; for (const [k, d] of big) { assert.ok(K.speed > d.speed, k); } for (const k of ['leviathan', 'matron', 'worm']) assert.ok(K.hp < MONSTERS[k].hp, k);
});
test('it goes to where the most men stand, past those who stand alone', () => {
  const s = field(); for (let i = 0; i < 3; i++) man(s, X + 6, -46 + i * 3); for (let i = 0; i < 14; i++) man(s, X - (i >> 2) * 2, 30 + (i % 4) * 2.5); const k = beast(s, X + 45, -10); run(s, 12); assert.ok(Math.hypot(k.x - X, k.z - 33) < 16, `it stands at ${k.x.toFixed(0)}, ${k.z.toFixed(0)}`);
});
test('two of them go for two crowds, unless one crowd is worth far more than the other', () => {
  const crowd = (s, z, n) => { for (let i = 0; i < n; i++) man(s, X - (i >> 2) * 2, z + (i % 4) * 2.5); }, aims = (a, b) => { const s = field(); crowd(s, -34, a); crowd(s, 30, b); const K = [beast(s, X + 60, -8), beast(s, X + 60, 8)]; run(s, 1); return K.map((k) => Math.sign(k.plan.at[1])); };
  assert.deepEqual(aims(12, 14).sort(), [-1, 1], 'one each'); assert.deepEqual(aims(2, 20), [1, 1], 'both to the big one');
});
test('an arm takes a man up, he cannot fire, and in the end he is eaten', () => {
  const s = field(), m = man(s, X, 0); man(s, X, 3); const k = beast(s, X + 12), lost = s.stats.lost; assert.ok(until(s, 8, () => m.seized), 'it has him'); const y = m.y; let high = 0; assert.ok(until(s, ARM.eat + 1, () => { high = Math.max(high, m.y - s.map.height(m.x, m.z)); assert.equal(m.target, null); return m.dead; }));
  assert.ok(high > 2.5, `he was ${high.toFixed(1)} m up`); assert.ok(m.gone && !s.wounded.includes(m) && !s.bodies.includes(m), 'nothing of him is left'); assert.ok(s.stats.lost > lost); assert.ok(k.fed >= 1); void y;
});
test('shooting the arm off sets him free', () => {
  const s = field(), m = man(s, X, 0), k = beast(s, X + 12), hp = k.hp; assert.ok(until(s, 8, () => m.seized && m.y - s.map.height(m.x, m.z) > 2)); const a = m.seized, E = []; s.hurt(a, 1e5, { x: X, z: 0 }); E.push(...s.events); assert.ok(a.dead); assert.equal(m.seized, null); assert.ok(E.some((e) => e.t === 'sever'));
  run(s, 1.5); assert.ok(!m.dead && !m.gone); assert.ok(m.y - s.map.height(m.x, m.z) < 0.3, 'he is back on the ground'); assert.ok(k.hp < hp, 'it bleeds for it');
});
test('an arm that lies on the ground is no target, one that is raised is', () => {
  const s = field(); man(s, X, 0); const k = beast(s, X + 12); s.step(DT); assert.ok(k.arms.every((a) => a.under)); assert.ok(until(s, 6, () => k.arms.some((a) => a.st === 'aim'))); const a = k.arms.find((o) => o.st === 'aim'); assert.ok(!a.under && a.glow >= 0); assert.ok(k.arms.filter((o) => o.st !== 'rest').length <= ARM.busy);
});
test('six arms gone, and the whole thing dies', () => { const s = field(); man(s, X, 0); const k = beast(s, X + 12); s.step(DT); for (let i = 0; i < ARM.lose; i++) { assert.ok(!k.dead); s.kill(k.arms[i]); } s.step(DT); assert.ok(k.dead); assert.ok(k.arms.every((a) => a.dead)); });
test('it dies with a man in its arms: he falls and lives', () => { const s = field(), m = man(s, X, 0), k = beast(s, X + 12); assert.ok(until(s, 8, () => m.seized)); s.kill(k); run(s, 2); assert.ok(!m.seized && !m.dead && !m.gone); assert.ok(m.y - s.map.height(m.x, m.z) < 0.3); });
test('two arms lift a tank and squeeze it, and up there it neither drives nor fires', () => {
  const s = field(), v = newVehicle(s, 'panzer', X, 0); v.max = v.hp = 1e5; s.vehicles.push(v); const k = beast(s, X + 14); assert.ok(until(s, 12, () => v.lifted >= HOIST.up - 0.01), 'it is up'); assert.ok(v.coils.size >= HOIST.hands); assert.ok(v.y - s.map.height(v.x, v.z) > 3);
  const foe = spawnMonster(s, 'brute', X - 20, 0); foe.out = true; const [x, z, hp, n] = [v.x, v.z, v.hp, foe.hp], E = run(s, 2); assert.ok(!E.some((e) => e.t === 'cannon' || (e.t === 'shot' && e.w === 'mg42')), 'not a shot'); assert.ok(Math.hypot(v.x - x, v.z - z) < 0.01); assert.ok(v.hp < hp - v.max * HOIST.crush * 1.5, 'it is being crushed'); assert.equal(foe.hp, n);
  for (const a of [...v.coils].slice(0, v.coils.size - 1)) s.kill(a); const F = run(s, 3, () => !(v.lifted > 0) ? false : undefined); assert.ok(F.some((e) => e.t === 'slam'), 'one arm is too weak: it falls'); void k;
});
test('a tank on its own is crushed in the end', () => { const s = field(), v = newVehicle(s, 'panzer', X, 0); s.vehicles.push(v); beast(s, X + 14); assert.ok(until(s, 30, () => v.dead || v.burn > 0)); });
test('the player is struck, not carried off', () => { const s = field(), m = man(s, X, 0); m.hero = true; m.hp = m.max = 1e5; beast(s, X + 12); let seized = false; run(s, 8, () => { if (m.seized) seized = true; }); assert.ok(!seized); assert.ok(m.hp < 1e5); });
test('it does not fight the command post, and no arm is counted on the map before it has risen', () => { const s = field(), k = beast(s, 150); run(s, 1); assert.ok(k.y < 0); for (const a of k.arms || []) assert.ok(a.under); });
test('it comes from the nineteenth night on, several at a time, and the twentieth has every creature there is', () => {
  NIGHTS.forEach((n, i) => assert.equal(n.w.some((w) => w[0] === 'kraken'), i >= 18, `night ${i + 1}`)); assert.ok(NIGHTS[18].new.includes('kraken')); const many = (n) => NIGHTS[n].w.filter((w) => w[0] === 'kraken').reduce((a, w) => a + w[1], 0); assert.ok(many(18) >= 3 && many(19) > many(18), `${many(18)}, then ${many(19)}`); const last = new Set(NIGHTS[19].w.map((w) => w[0])); for (const [k, d] of Object.entries(MONSTERS)) if (!d.limb) assert.ok(last.has(k), `${k} is missing on the last night`);
});
test('the feet of its arms keep to its body whichever way it turns', () => { const k = { x: 3, y: 1, z: -2, yaw: 0 }, O = [0, 0, 0]; for (let i = 0; i < ROOTS.length; i++) { const d = Math.hypot(ROOTS[i][0], ROOTS[i][2]); for (const yaw of [0, 1, 2.5, -2]) { k.yaw = yaw; rootOf(k, i, O); assert.ok(Math.abs(Math.hypot(O[0] - 3, O[2] + 2) - d) < 1e-9); } } });

test('an arm is drawn as one line: no gaps, no knots, from its foot to what it holds', async () => {
  const { limb, N } = await import('../js/view/kraken.js'), s = field(), v = newVehicle(s, 'panzer', X, 9); v.max = v.hp = 1e5; s.vehicles.push(v); for (let i = 0; i < 6; i++) man(s, X - 2, -6 + i * 2.2); const k = beast(s, X + 14), data = new Float32Array(N * 4 * ROOTS.length), O = [0, 0, 0]; let held = 0, hull = 0;
  run(s, 9, () => { if (!k.arms || k.dead) return; for (const a of k.arms) { if (a.dead) continue; limb(a, s.map, 1, s.t, DT, data, a.i); const P = (i) => data.subarray((a.i * N + i) * 4, (a.i * N + i) * 4 + 3), L = []; for (let i = 1; i < N; i++) L.push(Math.hypot(P(i)[0] - P(i - 1)[0], P(i)[1] - P(i - 1)[1], P(i)[2] - P(i - 1)[2])); const all = L.reduce((p, c) => p + c, 0);
    for (let i = 0; i < N * 4; i++) assert.ok(Number.isFinite(data[a.i * N * 4 + i])); assert.ok(all < 34, `${a.st}: ${all.toFixed(1)} m long`); assert.ok(Math.max(...L) < 1.2, `${a.st}: a gap of ${Math.max(...L).toFixed(2)} m`);
    if (a.st === 'hold' && a.t > 1) { rootOf(k, a.i, O); assert.ok(Math.hypot(P(0)[0] - O[0], P(0)[2] - O[2]) < 0.6, 'it starts at the body'); const T = a.T, q = P(N - 8); assert.ok(Math.hypot(q[0] - T.x, q[2] - T.z) < (a.tk === 'v' ? 5 : 1.2), 'and ends round what it holds'); if (a.tk === 'v') hull++; else held++; } } });
  assert.ok(held > 20 && hull > 20, `${held} ${hull}`);
});
