// The tanks share out the front, go down to the water by themselves, and give ground with their guns on whatever comes too close.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { coast, HQ } from '../js/sim/map.js';
import { wingOf } from '../js/sim/command.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle, CREW } from '../js/sim/soldiers.js';
import { tell } from '../js/sim/orders.js';
import { doing } from '../js/sim/armour.js';
import { hatchOf } from '../js/sim/hatch.js';
import { angDiff } from '../js/sim/util.js';

const quiet = (phase = 'night') => { const s = new Sim({ seed: 3, plain: true }); s.waves = []; s.phase = phase; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.lightAt = () => 1; s.doom.man = s.doom.car = 0; return s; };
const run = (s, t, each) => { for (let i = 0; i < t / DT; i++) { s.step(DT); if (each?.()) return true; s.events.length = 0; } return false; };
const tank = (s, k, x, z) => { const v = newVehicle(s, k, x, z); s.vehicles.push(v); for (let i = 0; i < CREW; i++) { const m = s._soldier('rifle', x, z); m.ride = v; m.up = m.inside = true; v.crew.push(m); } return v; };
const platoon = (s, n, x = -130) => Array.from({ length: n }, (_, i) => tank(s, i % 3 === 2 ? 'tiger' : 'panzer', x - (i % 2) * 12, -24 + Math.floor(i / 2) * 12));
const beast = (s, k, x, z, o = {}) => { const m = spawnMonster(s, k, x, z); m.rise = -1; m.out = true; Object.assign(m, o); return m; };
const split = (L) => [0, 1, 2].map((i) => L.filter((v) => !v.dead && wingOf(v.z) === i).length), down = (v) => v.x - coast(v.z);

test('however many there are, they spread over the left, the centre and the right, and go down to the water', () => {
  for (const n of [3, 7]) { const s = quiet('prep'), L = platoon(s, n); run(s, 75); const w = split(L); assert.ok(Math.max(...w) - Math.min(...w) <= 1, `${n} tanks: ${w}`); for (const v of L) { assert.ok(down(v) > 45 && s.map.height(v.x, v.z) > 0.3, `${down(v).toFixed(0)} m down the beach`); assert.equal(doing(v), 'shore'); } for (const a of L) for (const b of L) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 15, 'not in a heap'); }
  const s = quiet('prep'), [v] = platoon(s, 1); run(s, 60); assert.equal(wingOf(v.z), 1, 'a single one takes the middle');
});

test('when they come too close it backs up the beach, its front and its gun towards them, and fires all the way', () => {
  for (const k of ['panzer', 'tiger']) {
    const s = quiet(), v = tank(s, k, -60, 0); run(s, 60); const x0 = v.x; assert.ok(down(v) > 45); for (let i = 0; i < 24; i++) beast(s, 'drowned', x0 + 26 + (i % 4) * 2, v.z - 9 + Math.floor(i / 4) * 3, { hp: 4000, max: 4000 }); let guns = 0, mg = 0, turned = 0, near = 99;
    assert.ok(run(s, 60, () => { if (v.back && v.speed < -0.8) { assert.equal(doing(v), 'back'); for (const e of s.events) { if (e.t === 'cannon' && e.w === v.u.w) guns++; if (e.t === 'shot' && e.w === 'mg42') mg++; } turned = Math.max(turned, Math.abs(angDiff(v.yaw, Math.PI / 2))); } if (v.back) near = Math.min(near, ...s.monsters.map((q) => Math.hypot(q.x - v.x, q.z - v.z))); return v.x < x0 - 45; }), `${k} is ${(x0 - v.x).toFixed(0)} m back`);
    assert.ok(guns >= 2 && mg > 20, `${k}: ${guns} shells and ${mg} rounds on the way back`); assert.ok(turned < 1.3, `it never shows them its tail: ${turned.toFixed(2)}`); assert.ok(near > 6, `they do not reach it: ${near.toFixed(1)} m`);
    s.monsters.length = 0; assert.ok(run(s, 60, () => down(v) > 45), 'and forward again once they are gone');
  }
});

test('one or two of them do not move a tank', () => {
  const s = quiet(), v = tank(s, 'panzer', -60, 0); run(s, 60); const x0 = v.x; for (const d of [-2, 2]) beast(s, 'drowned', x0 + 24, v.z + d); run(s, 20); assert.ok(Math.abs(v.x - x0) < 3); assert.equal(s.monsters.length, 0);
});

test('with its back to them it does not reverse into them', () => {
  const s = quiet(), v = tank(s, 'panzer', -60, 0); run(s, 60); const x0 = v.x; for (let i = 0; i < 12; i++) beast(s, 'drowned', x0 - 17, v.z - 9 + i * 1.5, { hp: 1e6, max: 1e6, def: undefined }).def = { ...spawnMonster(s, 'drowned', 200, 0).def, speed: 0 }; run(s, 6); assert.ok(v.x > x0 - 4, `${(x0 - v.x).toFixed(1)} m towards them`);
});

test('a stretch that has lost its tanks gets one from another, and the one that is pressed hardest gets more', () => {
  const s = quiet('prep'), L = platoon(s, 6); run(s, 60); for (const v of L) if (v.wing === 2) { v.dead = true; v.deadT = 0; } s.phase = 'night'; run(s, 60); assert.ok(split(L)[2] >= 1, `${split(L)}`); assert.ok(split(L).every((n) => n), 'and none is left without');
  const p = quiet(), M = platoon(p, 6, -100); for (let i = 0; i < 14; i++) { const q = beast(p, 'brute', 20, -130 + i * 4, { hp: 1e6, max: 1e6 }); q.def = { ...q.def, speed: 0 }; } p._soldier('rifle', -20, -100).hp = 1e6; run(p, 70); const w = [0, 1, 2].map((i) => M.filter((v) => v.wing === i).length); assert.ok(w[0] > w[1] && w[0] > w[2] && w[1] && w[2], `${w}`);
});

test('what the player has ordered is left alone, and released it joins the others again', () => {
  const s = quiet('prep'), L = platoon(s, 4), v = L[0]; v.order = { x: -100, z: 0 }; run(s, 70); assert.ok(Math.hypot(v.x + 100, v.z) < 9, 'where he sent it'); assert.equal(doing(v), null); assert.ok(L.slice(1).every((q) => down(q) > 45)); for (let i = 0; i < 20; i++) beast(s, 'drowned', v.x + 15, v.z - 10 + i, { hp: 1e5, max: 1e5 }); s.phase = 'night'; const at = [v.x, v.z]; run(s, 8); assert.ok(Math.hypot(v.x - at[0], v.z - at[1]) < 2, 'it holds'); s.monsters.length = 0; s.free([v]); assert.ok(run(s, 70, () => down(v) > 45), 'down to the beach with the others');
});

test('an officer in the hatch keeps his word: held tanks stay, released ones fight their stretch', () => {
  const s = quiet(), v = tank(s, 'panzer', -86, 8), o = s._soldier('officer', -94, 8); s.board([o], v); run(s, 12); assert.ok(o.inside); tell(s, [o], 'hold'); run(s, 1); const at = [v.x, v.z]; run(s, 15); assert.ok(Math.hypot(v.x - at[0], v.z - at[1]) < 2.5); s.free([v]); assert.ok(run(s, 70, () => down(v) > 45), `${down(v).toFixed(0)}`);
});

test('a battered tank stays behind the bluff until the engineers have seen to it', () => {
  const s = quiet(), v = tank(s, 'panzer', -60, 0); run(s, 60); v.hp = v.max * 0.3; run(s, 75); assert.ok(v.x < -95 && v.x > HQ.x, `${v.x.toFixed(0)}`); assert.equal(doing(v), 'spent'); v.hp = v.max; assert.ok(run(s, 80, () => down(v) > 45), 'and goes back to work');
});

test('the man in the hatch goes on firing from there while his tank backs off', () => {
  const s = quiet(), v = tank(s, 'panzer', -60, 0); run(s, 60); v.mg = v.fireT = 1e9; const x0 = v.x; for (let i = 0; i < 24; i++) beast(s, 'drowned', x0 + 26 + (i % 4) * 2, v.z - 9 + Math.floor(i / 4) * 3, { hp: 4000, max: 4000 }); let n = 0, hit = 0, h = hatchOf(v);
  run(s, 45, () => { if (v.speed < -0.8) for (const e of s.events) if (e.t === 'shot' && e.w === 'g43') { n++; hit += !!e.q; assert.ok(Math.hypot(e.x - h[0], e.z - h[2]) < 1.6 && e.y > h[1] + 0.9 && e.y < h[1] + 2.2, 'from where he stands'); } h = hatchOf(v); return v.x < x0 - 45; }); assert.ok(n > 6 && hit > n * 0.3, `${n} shots, ${hit} hits`);
});
