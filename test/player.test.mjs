// The player as submachine gunner, flamethrower and sniper: each weapon behaves in his hands as it should.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { HERO, canPlay, mateAhead, strays, zoomOf } from '../js/sim/hero.js'; import { tell } from '../js/sim/orders.js';

const be = (k, tech = {}) => { const s = new Sim({ seed: 3 }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.plan = () => ({ sky: 'clear', w: [] }); Object.assign(s.tech, tech); const m = s._soldier(k, -60, 0); m.hero = true; s.hero = m; s.input = { yaw: Math.PI / 2, pitch: 0, mx: 0, mz: 0, tap: {} }; return [s, m]; };
const run = (s, t, f) => { const E = []; for (let i = 0; i < Math.round(t / DT); i++) { s.step(DT); f?.(); E.push(...s.events); s.events.length = 0; } return E; };
const foe = (s, k, x, z) => { const q = spawnMonster(s, k, x, z); Object.assign(q, { rise: 0, out: true, y: s.map.height(x, z) }); q.def = { ...q.def, speed: 0 }; q.speed = 0; return q; };
/** Points him at a creature: his eye is where the camera would be. */
const aim = (s, m, q, h = 0.6) => { const I = s.input, dx = q.x - m.x, dz = q.z - m.z; I.ox = m.x; I.oy = m.y + 1.6; I.oz = m.z; I.yaw = Math.atan2(dx, dz); I.pitch = Math.atan2(q.y + q.def.h * h - I.oy, Math.hypot(dx, dz)); };

test('six kinds of men can be taken over, the others not', () => {
  const [s] = be('rifle'); for (const k of ['rifle', 'smg', 'flamer', 'gasser', 'sniper', 'officer']) assert.ok(canPlay(s._soldier(k, -80, 9)), k); for (const k of ['mg', 'engineer', 'medic']) assert.ok(!canPlay(s._soldier(k, -80, 9)), k); assert.deepEqual(Object.keys(HERO).length, 6);
});
test('the submachine gun fires for as long as the trigger is held, about eight rounds a second, and strays more and more', () => {
  const [s, m] = be('smg'); run(s, 0.3); const calm = strays(s, m, false); s.input.fire = true; run(s, 2); const shot = 50 - m.arm.mag; assert.ok(shot >= 15 && shot <= 18, `${shot} rounds`); assert.ok(strays(s, m, false) > calm * 1.6); s.input.fire = false; run(s, 1.2); assert.ok(strays(s, m, false) < calm * 1.05);
});
test('the submachine gun loses its force far away', () => {
  const hurt = (d) => { const [s, m] = be('smg'); let sum = 0, n = 0; for (let i = 0; i < 40; i++) { const q = foe(s, 'brute', m.x + d, 0); q.y = m.y; const hp = q.hp; aim(s, m, q); m.recoil = 0; m.arm.mag = 50; m.fireT = 0; s.input.ads = true; m.sight = 1; s.input.tap.fire = true; s.map.height = () => m.y; s.step(DT); s.events.length = 0; if (q.hp < hp) { sum += hp - q.hp; n++; } s.monsters.length = 0; } return n ? sum / n : 0; };
  const near = hurt(12), far = hurt(100); assert.ok(near > 0 && far > 0 && far < near * 0.7, `${near} ${far}`);
});
test('the sniper works the bolt after every round and has to reload after five', () => {
  const [s, m] = be('sniper'); run(s, 0.3); s.input.fire = true; const E = run(s, 3.2); assert.equal(5 - m.arm.mag, 3); assert.equal(E.filter((v) => v.t === 'bolt').length, 3); run(s, 4.5); assert.ok(m.reloadT > 0 || m.arm.mags < 8);
});
test('the scope makes the sniper hit what he points at a hundred metres away; from the hip he mostly misses', () => {
  const hits = (ads) => { const [s, m] = be('sniper'); let n = 0; s.map.height = () => m.y; for (let i = 0; i < 30; i++) { const q = foe(s, 'drowned', m.x + 100, 0); q.y = m.y; aim(s, m, q); m.recoil = 0; m.arm.mag = 5; m.fireT = 0; s.input.ads = ads; m.sight = ads ? 1 : 0; s.input.tap.fire = true; s.step(DT); s.events.length = 0; if (q.dead) n++; s.monsters.length = 0; } return n; };
  const a = hits(true), b = hits(false); assert.ok(a >= 29, `${a}`); assert.ok(b <= 15, `${b}`);
});
test('better scopes enlarge more', () => { const [s, m] = be('sniper'), z = zoomOf(s, m); s.tech.optics = 2; assert.equal(zoomOf(s, m), z + 2); assert.equal(zoomOf(...be('rifle')), 1); });
test('the jet burns what it is pointed at and nothing behind him, and the tank runs dry', () => {
  const [s, m] = be('flamer'); s.map.height = () => m.y; const q = foe(s, 'brute', m.x + 9, 0), o = foe(s, 'brute', m.x - 6, 0); for (const w of [q, o]) { w.y = m.y; w.hp = w.max = 1e6; w.def = { ...w.def, dmg: 0 }; } const full = m.arm.mag; aim(s, m, q); s.input.fire = true; const E = run(s, 1); assert.ok(q.burn > 0 && q.hp < 1e6); assert.ok(!(o.burn > 0)); assert.ok(E.some((v) => v.t === 'flame')); assert.ok(E.some((v) => v.t === 'herohit')); assert.ok(full - m.arm.mag >= 9 && full - m.arm.mag <= 11); m.hp = m.max = 1e9; run(s, full / 10 + 1); assert.equal(m.arm.mag, 0); assert.equal(m.arm.mags, 0);
});
test('pointed at the sky, the jet goes over their heads', () => { const [s, m] = be('flamer'); s.map.height = () => m.y; const q = foe(s, 'drowned', m.x + 11, 0); q.y = m.y; aim(s, m, q); s.input.pitch = 0.5; s.input.fire = true; run(s, 0.6); assert.ok(!(q.burn > 0)); });
test('fire does not ask whose side a man is on, and the player is warned', () => {
  const [s, m] = be('flamer'); run(s, 0.1); assert.ok(!mateAhead(s, m)); const o = s._soldier('rifle', m.x + 6, 0); s.step(DT); o.x = m.x + 6; o.z = 0; s.sb.clear?.(); s.step(DT); assert.ok(mateAhead(s, m)); aim(s, m, { x: o.x, y: o.y, z: o.z, def: { h: 1.8 } }); const hp = o.hp; s.input.fire = true; run(s, 0.4, () => { o.x = m.x + 6; o.z = 0; }); assert.ok(o.hp < hp);
});
test('a fuel tank with room in it can be filled at the dump', () => { const [s, m] = be('flamer', { flamer: 2 }); m.arm.mag = 120; const hq = s.hq; m.x = hq.x + 9; m.z = hq.z; m.y = s.map.height(m.x, m.z); s.input.tap.use = true; run(s, 1.6); assert.equal(m.arm.mag, 150); });

test('a kind picked in the list turns gold on the small map, men and vehicles alike, and nothing is drawn over it', async () => {
  const { dots, GOLD } = await import('../js/dots.js'); const sim = new Sim({ seed: 3 }); for (const k of ['smg', 'medic', 'mortar']) for (let i = 0; i < 3; i++) sim._soldier(k, -150 + i * 4, i * 5);
  for (const k of ['halftrack', 'panzer', 'tiger']) { Object.assign(sim.tech, { halftrack: 1, panzer: 1, tiger: 1 }); sim.gold = 9999; sim.vehicles.push({ k, x: -100, z: 5 * sim.vehicles.length, vehicle: true, hp: 1, max: 1 }); }
  const all = [...sim.soldiers, ...sim.vehicles]; assert.ok(dots(sim).every((d) => d[4] !== GOLD), 'nobody is gold before a kind is picked'); assert.equal(dots(sim).length, all.length);
  for (const k of new Set(all.map((m) => m.k))) { const L = dots(sim, k), mine = all.filter((m) => m.k === k), gold = L.filter((d) => d[4] === GOLD); assert.equal(L.length, all.length); assert.equal(gold.length, mine.length, k); assert.deepEqual(L.slice(-mine.length), gold, `${k} is drawn last`); for (const m of mine) assert.ok(gold.some((d) => d[0] === m.x && d[1] === m.z && d[2] === (m.vehicle ? 'box' : 'dot')), k); }
});
/** The player as an officer with five riflemen around him. */
const lead = () => { const [s, m] = be('officer'); s.structs = s.structs.filter((q) => !q.def.gun && !q.def.roof); s._restruct(); s.lightAt = () => 1; for (let i = 0; i < 5; i++) s._soldier('rifle', m.x + 6, m.z - 6 + i * 3); run(s, 6); assert.ok(m.squad.men.length >= 4, `${m.squad.men.length} men`); return [s, m]; };
test('the officer picks a creature by aiming at it: the press orders fire on it and does not go into his pistol', () => {
  for (const glass of [true, false]) {
    const [s, m] = lead(), L = [-9, 0, 9].map((z) => foe(s, 'drowned', m.x + 45, m.z + z)), q = L[2]; for (const c of L) c.hp = c.max = 1e5; if (glass) s.input.ads = true; else m.picking = true; aim(s, m, q); run(s, 0.3); assert.equal(m.eyed, q, 'the one in the middle of the view'); if (glass) assert.equal(m.anim, 'glass'); const mag = m.arm.mag; s.input.fire = s.input.tap.fire = true; run(s, 0.6);
    assert.equal(m.squad.told.fire, 'focus'); assert.equal(m.squad.told.q, q); assert.equal(m.picking, false); assert.equal(m.arm.mag, mag, 'no shot'); s.input.fire = false; run(s, 3); assert.ok(m.squad.men.filter((c) => c.target === q).length >= m.squad.men.length - 1, 'they all turn to it');
    s.input.ads = false; run(s, 0.2); s.input.tap.fire = true; run(s, 0.3); assert.equal(m.arm.mag, mag - 1, 'with the glasses down the pistol fires again');
  }
});
test('the officer throws his smoke and his stun grenade once each', () => {
  const [s, m] = lead(); m.smoke = m.bang = 1; s.input.pitch = -0.1; for (const k of ['stun', 'smoke']) { s.input.tap[k] = true; const n = []; run(s, 2, () => { for (const q of s.shells) if (q.k === k && !n.includes(q)) n.push(q); }); assert.equal(n.length, 1, k); assert.equal(m[k === 'stun' ? 'bang' : 'smoke'], 0); s.input.tap[k] = true; run(s, 2, () => { for (const q of s.shells) if (!n.includes(q)) n.push(q); }); assert.equal(n.length, 1, `${k} again`); }
});
test('called together, the squad runs to the player and goes where he goes', () => {
  const [s, m] = lead(), S = m.squad, off = () => Math.max(...S.men.map((c) => Math.hypot(c.x - m.x, c.z - m.z))); tell(s, [m], 'rally'); run(s, 6); assert.ok(off() < 9, `${off().toFixed(1)} m away`); s.input.yaw = -Math.PI / 2; s.input.mz = 1; run(s, 10); s.input.mz = 0; run(s, 6); assert.ok(m.x < -85, 'he has walked away'); assert.ok(off() < 11, `${off().toFixed(1)} m away after the walk`);
});
