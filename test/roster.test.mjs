// The garrison as people: no two of one name, nights counted, the dead written down once each and with what killed them, and all of it kept from night to night.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js'; import { reckon } from '../js/sim/medic.js'; import { spawnMonster } from '../js/sim/monsters.js';
import { FIRST, FAMILY, VETERAN, came, line, nights, senior, served, veteran } from '../js/sim/roster.js';
const map = buildMap(1944), make = (o = {}) => new Sim({ plain: true, map, ...o }), twice = (s) => JSON.parse(JSON.stringify(s.save()));

test('no name comes twice in a campaign, and comrades who came together share neither half of it', () => {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a); assert.equal(gcd(FIRST.length, FAMILY.length), 1); assert.equal(new Set(FIRST).size, FIRST.length); assert.equal(new Set(FAMILY).size, FAMILY.length);
  const t = make({ who: 3 }), L = [...t.soldiers.map((m) => m.name)]; while (L.length < 2000) { L.push(t._soldier('rifle', -100, 0).name); t.soldiers.pop(); } assert.equal(new Set(L).size, 2000); for (let i = 0; i + 30 < 400; i++) { const w = L.slice(i, i + 30).map((n) => n.split(' ')); assert.equal(new Set(w.map((q) => q[0])).size, 30); assert.equal(new Set(w.map((q) => q[1])).size, 30); }
});
test('every campaign has men of its own, and the same one always has the same', () => {
  const names = (who) => make({ who }).soldiers.map((m) => m.name); assert.deepEqual(names(8), names(8)); assert.equal(names(8).filter((n) => names(9).includes(n)).length, 0);
});
test('what the men are called changes nothing about the battle', () => { const play = (who) => { const s = make({ who, seed: 77 }); s.startNight(); for (let i = 0; i < 900; i++) s.step(0.05); return [s.monsters.length, s.stats.kills, ...s.soldiers.map((m) => +m.x.toFixed(4))]; }; assert.deepEqual(play(1), play(2)); });
test('a man grows old with the nights he lives through', () => {
  const s = make(), a = s.soldiers[0]; assert.equal(served(s, a), 0); for (let n = 1; n <= VETERAN; n++) { assert.ok(!veteran(s, a)); s.phase = 'won'; s.reward = { gold: 0, merit: 0 }; assert.equal(served(s, a), n, 'the morning after counts'); s.nextNight(); assert.equal(served(s, a), n); } assert.ok(veteran(s, a)); const b = s._soldier('smg', -90, 0); assert.equal(b.since, VETERAN); assert.ok(!veteran(s, b)); assert.ok(senior(a, b) < 0);
});
test('the dead are written down once each, with the night and what struck them', () => {
  const s = make(), M = s.soldiers, q = spawnMonster(s, 'hound', -80, 0); s.night = 4; s.doom.man = 1; s.hitMan(M[0], 999, { by: q }); s.doom.man = 0; s.hitMan(M[1], 999, { by: q }); s.hitMan(M[2], 999, { by: 'own' }); s.hitMan(M[3], 999); const [a, b, c, d] = M.map((m) => m.name); assert.deepEqual(s.fallen.map((f) => [f.name, f.how, f.foe, f.night]), [[a, 'slain', 'hound', 4]], 'the others may still be saved'); assert.equal(reckon(s), 3);
  assert.deepEqual(s.fallen.map((f) => [f.name, f.how, f.foe]), [[a, 'slain', 'hound'], [b, 'bled', 'hound'], [c, 'bled', 'own'], [d, 'bled', null]]); assert.equal(s.fallen.length, s.stats.lost);
});
test('our own shell is called that, and what a creature throws or bursts into is put down to it', () => {
  const hit = (o) => { const s = make(), m = s.soldiers[0]; s.doom.man = 1; m.at = false; m.post = null; m.room = null; s.blast(m.x, m.y, m.z, 9, 4000, o(s)); return s.fallen.find((f) => f.name === m.name)?.foe; }; assert.equal(hit(() => ({ k: 'shell' })), 'own'); assert.equal(hit((s) => ({ k: 'spit', foe: 1, by: spawnMonster(s, 'ray', 0, 0) })), 'ray'); assert.equal(hit((s) => ({ k: 'gas', hurtsAll: 1, by: spawnMonster(s, 'bloater', 0, 0) })), 'bloater');
});
test('names, nights, kills and graves come back from the save, and the next man is still a new one', () => {
  const s = make({ who: 21 }); s.night = 6; s.soldiers[0].kills = 12; s._soldier('mg', -90, 4); s.doom.man = 1; s.hitMan(s.soldiers[1], 999); s.soldiers = s.soldiers.filter((m) => !m.dead); const k = twice(s), b = make({ save: k }); assert.deepEqual(b.soldiers.map(line), s.soldiers.map(line)); assert.deepEqual(b.fallen, s.fallen); assert.deepEqual(twice(b), k); assert.equal(b._soldier('rifle', -90, 0).name, s._soldier('rifle', -90, 0).name);
});
test('a campaign from before there was a book goes on, and its men are not taken for newcomers', () => {
  const s = make(); s.night = 9; s.soldiers[0].kills = 55; const k = twice(s); delete k.who; delete k.born; delete k.fallen; k.men = k.men.map((m) => m.slice(0, 7)); const b = make({ save: k }), [a, c] = b.soldiers; assert.deepEqual(b.fallen, []); assert.deepEqual(b.soldiers.map((m) => m.name), s.soldiers.map((m) => m.name)); assert.equal(came(a.since), 9); assert.ok(a.since < 0); assert.ok(veteran(b, a)); assert.ok(!veteran(b, c)); assert.equal(nights(c, 12), 3); for (let i = 0; i < 200; i++) b._soldier('rifle', -90, 0); assert.equal(new Set(b.soldiers.map((m) => m.name)).size, b.soldiers.length);
});
