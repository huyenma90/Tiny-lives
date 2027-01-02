// The rules the game was asked to keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { HQ, coast } from '../js/sim/map.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { WEAPONS, UNITS, SUPPORT, PREP, NIGHTS, AFTER, MONSTERS, nightPlan, ROOM, TECH, LAST } from '../js/sim/data.js';
import { STRIP } from '../js/sim/map.js';

const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); each?.(sim); sim.events.length = 0; } };
const count = (n) => nightPlan(n).w.reduce((a, w) => a + w[1], 0);

test('every kind of soldier carries the ammunition it should', () => {
  assert.deepEqual([WEAPONS.g43.mags, WEAPONS.g43.mag], [3, 25]);
  assert.deepEqual([WEAPONS.mp40.mags, WEAPONS.mp40.mag], [2, 50]);
  assert.deepEqual([WEAPONS.mg42.mags, WEAPONS.mg42.mag], [2, 150]);
  assert.equal(UNITS.mortar.n, 2);
  const sim = new Sim({ seed: 3 }), m = sim._soldier('rifle', -100, 0); assert.equal(m.arm.mag + m.arm.mags * m.arm.d.mag, 75);
});

test('a minute to prepare, then the sea opens in the east', () => {
  const sim = new Sim({ seed: 3 }); assert.equal(PREP, 60); run(sim, 59.5); assert.equal(sim.phase, 'prep'); assert.equal(sim.monsters.length, 0);
  run(sim, 3); assert.equal(sim.phase, 'night'); assert.ok(sim.monsters.length > 0); for (const m of sim.monsters) assert.ok(m.x > coast(m.z), 'comes out of the water'); assert.ok(HQ.x < -100);
});

test('hundreds at first, more than a thousand later, and always more', () => {
  assert.ok(count(0) >= 200 && count(0) < 600, `${count(0)}`); assert.ok(count(9) > 1000, `${count(9)}`); for (let n = 1; n < 10; n++) assert.ok(count(n) > count(0)); assert.ok(count(9) > count(4));
  assert.ok(nightPlan(12).w.length > 0, 'the thirteenth night is planned');
});

test('each new creature is announced on the night it first appears', () => {
  const seen = new Set(); [...NIGHTS, ...AFTER].forEach((n, i) => { for (const [k] of n.w) if (!seen.has(k)) { assert.ok(n.new.includes(k), `${k} on night ${i + 1}`); seen.add(k); } }); assert.deepEqual([...seen].sort(), Object.keys(MONSTERS).filter((k) => !MONSTERS[k].limb).sort());
});

test('the nearer the command post, the brighter', () => {
  const sim = new Sim({ seed: 3 }); run(sim, 1); const mean = (x) => { let s = 0; for (let z = -60; z <= 60; z += 4) s += sim.lightAt(x, z); return s / 31; };
  const rear = (mean(-217) + mean(-195)) / 2, middle = (mean(-110) + mean(-90)) / 2, sea = (mean(30) + mean(60)) / 2; assert.ok(rear > middle && middle > sea, [rear, middle, sea].join(' '));
});

test('a searchlight lights the beach once it is built', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 5000; run(sim, 0.5); let s; for (let x = -70; x < -40 && !s; x += 3) if (!sim.canPlace('searchlight', x, 20)) { sim.build('searchlight', x, 20); s = sim.structs.at(-1); }
  const inBeam = () => sim.lightAt(s.x + Math.sin(s.beam) * 50, s.z + Math.cos(s.beam) * 50); assert.ok(s); assert.equal(s.built, 0); sim.hire('engineer'); run(sim, 50); assert.equal(s.built, 1, 'soldiers went out and built it'); assert.ok(inBeam() > sim.light.ambient + 0.4, `${inBeam()} over ${sim.light.ambient}`);
});

test('hired men leave the command post and find their own work', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 900; const n = sim.soldiers.length; assert.equal(sim.hire('rifle'), ''); run(sim, 1.2); const m = sim.soldiers[n]; assert.ok(Math.hypot(m.x - HQ.x, m.z - HQ.z) < 22); run(sim, 55); assert.ok(m.at && m.post, 'has taken a position'); assert.ok(m.x > HQ.x + 20);
});

test('a man without ammunition runs to the nearest supply and comes back loaded', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 900; run(sim, 40); const m = sim.soldiers.find((s) => s.k === 'rifle' && !(s.post?.crew >= 0)); /* not one who fires a gun of the works */ m.arm.mag = 0; m.arm.mags = 0; m.thinkT = 0; sim.startNight(); sim.waves = []; let went = false; run(sim, 90, () => { went ||= m.want === 'ammo' || m.fetchT > 0; }); assert.ok(went); assert.equal(m.arm.mags + (m.arm.mag > 0 ? 1 : 0), 3);
});

test('nobody fills up anywhere but at a supply, even when half the garrison runs dry at once', () => {
  const sim = new Sim({ seed: 2, plain: true }); sim.hold = true; for (let i = 0; i < 90; i++) sim._soldier('rifle', -100 + (i % 12) * 2, -20 + (i % 17) * 3); run(sim, 12); const dry = sim.soldiers.filter((m) => m.k === 'rifle' && !(m.post?.crew >= 0) && m.id % 2); for (const m of dry) m.arm.mag = m.arm.mags = m.thinkT = 0;
  const had = new Set(), D = sim.structs.filter((s) => s.def.ammo); run(sim, 60, () => { for (const m of dry) if (m.fetchT > 0 && !had.has(m)) { had.add(m); const d = Math.min(...D.map((s) => Math.hypot(s.x - m.x, s.z - m.z) - (s.k === 'hq' ? 11.5 : 3.2))); assert.ok(d < 2, `he fills up ${d.toFixed(1)} m from the nearest supply`); } }); assert.equal(had.size, dry.length, 'all of them got there'); assert.ok(dry.every((m) => m.arm.mag > 0));
});

test('a machine gun staggers what is near its target', () => {
  const sim = new Sim({ seed: 3 }), a = spawnMonster(sim, 'drowned', -20, 0), b = spawnMonster(sim, 'drowned', -20, 1.5), far = spawnMonster(sim, 'drowned', -20, 20); sim.mb.fill(sim.monsters); sim.stun(-20, 0, WEAPONS.mg42.stun, 0.5); assert.ok(a.stun > 0 && b.stun > 0); assert.equal(far.stun, 0);
});

test('a mortar bomb digs a hole in sand and not in stone', () => {
  const sim = new Sim({ seed: 3 }), y = sim.map.height(20, 6); sim.blast(20, y, 6, 6.6, 190, { crater: 2.3 }); assert.ok(sim.map.height(20, 6) < y - 0.4); let hard = null; for (let x = -175; x < -60 && !hard; x++) for (let z = -90; z < 90 && !hard; z++) if (sim.map.surface(x, z) === 'stone') hard = [x, z];
  if (hard) { const h = sim.map.height(...hard); sim.blast(hard[0], h, hard[1], 6.6, 190, { crater: 2.3 }); assert.equal(sim.map.height(...hard), h); }
});

test('lost only when the command post falls, and the field stays alive after it', () => {
  const sim = new Sim({ seed: 3 }); run(sim, 30); sim.startNight(); for (const m of [...sim.soldiers]) sim.hitMan(m, 1e6); run(sim, 2); assert.equal(sim.men(), 0); assert.equal(sim.phase, 'night', 'losing every man is not the end');
  const horde = []; for (let i = 0; i < 30; i++) { const m = spawnMonster(sim, 'drowned', HQ.x + 30, i - 15); m.out = true; horde.push(m); } sim.hitStruct(sim.hq, 1e6); assert.equal(sim.phase, 'lost'); run(sim, 45); assert.equal(sim.phase, 'lost'); assert.ok(horde.filter((m) => m.x < HQ.x - 12).length > 15, 'they move on inland');
});

test('men who were at the command post when it fell do not break the game', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 2000; for (let i = 0; i < 20; i++) sim.hire('rifle'); run(sim, 50); sim.startNight(); for (let i = 0; i < 30; i++) spawnMonster(sim, 'drowned', HQ.x + 30, i - 15).out = true; run(sim, 6); sim.hitStruct(sim.hq, 1e6); run(sim, 30); assert.equal(sim.phase, 'lost'); for (const m of sim.soldiers) assert.ok(!m.at || m.post, 'nobody holds a post that is gone');
});

test('daylight only stops new ones: the night is won when the last creature is dead', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 1500; for (let i = 0; i < 14; i++) sim.hire('rifle'); run(sim, 40); sim.startNight(); run(sim, 1); sim.waves = [{ type: 'drowned', n: 50, a: 0.9, b: 1, lane: 'a', out: 0 }]; const m = spawnMonster(sim, 'drowned', 60, 0); for (let i = 0; i < 11; i++) spawnMonster(sim, 'drowned', 60 + i, i * 6 - 30); sim.phaseT = 0.05; run(sim, 1);
  assert.equal(sim.phase, 'dawn'); run(sim, 6); assert.equal(sim.phase, 'dawn'); assert.ok(!m.dead || sim.monsters.length, 'they do not burn away'); const most = sim.monsters.length; run(sim, 3); assert.ok(sim.monsters.length <= most, 'nothing more comes ashore');
  let hunted = false; for (let t = 0; t < 170 && sim.phase === 'dawn'; t++) { run(sim, 1); hunted ||= sim.soldiers.some((s) => s.want === 'hunt' && s.goal); } assert.ok(hunted, 'men go out after them'); assert.equal(sim.phase, 'won'); assert.equal(sim.monsters.length, 0); const g = sim.gold; assert.ok(sim.reward.gold > 0 && sim.reward.merit > 0); sim.nextNight(); assert.equal(sim.night, 1); assert.equal(sim.phase, 'prep'); assert.ok(sim.gold > g);
});

test('the command post can still fall after sunrise', () => {
  const sim = new Sim({ seed: 3 }); sim.startNight(); sim.waves = []; spawnMonster(sim, 'brute', HQ.x + 20, 0); sim.phaseT = 0.05; run(sim, 1); assert.equal(sim.phase, 'dawn'); sim.hitStruct(sim.hq, 1e6); run(sim, 1); assert.equal(sim.phase, 'lost');
});

test('only what is unlocked can be bought, and unlocking works', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 9000; assert.equal(sim.canHire('mortar'), 'locked'); assert.equal(sim.canLearn('panzer'), 'need'); sim.merit = 20; for (const k of ['mortar', 'halftrack', 'panzer', 'para', 'stuka', 'hq']) assert.equal(sim.learn(k), ''); const cap = sim.cap(); assert.equal(cap, ROOM[1]); const n = sim.men(); assert.equal(sim.hire('mortar'), ''); assert.equal(sim.men(), n + 2); assert.equal(sim.hire('panzer'), ''); run(sim, 3); assert.equal(sim.vehicles.length, 1);
});

test('a stronger command post has room for more men, and each step brings more than the last', () => {
  assert.equal(ROOM.length, TECH.hq.cost.length + 1); for (let i = 2; i < ROOM.length; i++) assert.ok(ROOM[i] - ROOM[i - 1] > ROOM[i - 1] - ROOM[i - 2], `level ${i}`);
  const sim = new Sim({ seed: 3 }); sim.night = LAST + 1; sim.merit = 99; sim.gold = 1e6; for (const n of ROOM) { assert.equal(sim.cap(), n); while (!sim.canHire('rifle')) sim.hire('rifle'); assert.equal(sim.canHire('rifle'), 'cap'); assert.equal(sim.men(), n); if (n < ROOM.at(-1)) { assert.equal(sim.learn('hq'), ''); assert.equal(sim.canUndo('hq'), '', 'nobody has moved in yet'); } } assert.equal(sim.canUndo('hq'), 'used', 'there would be no room for them');
});

test('paratroopers land and fight', () => {
  const sim = new Sim({ seed: 3 }); sim.merit = 5; sim.learn('para'); sim.startNight(); sim.waves = []; const n = sim.soldiers.length; assert.equal(sim.call('para', -60, 10), ''); run(sim, 20); assert.equal(sim.soldiers.length, n + 8); assert.ok(sim.soldiers.every((s) => !(s.fall > 0)));
});

test('the last creature hides behind a house: they go all the way to it, or the night would never end', () => {
  const sim = new Sim({ seed: 3 }), house = sim.structs.find((s) => s.k === 'villa'); sim.waves = []; sim.startNight(); run(sim, 1); sim.waves = []; sim.phaseT = 0.05; run(sim, 1); assert.equal(sim.phase, 'dawn'); sim.monsters.length = 0; sim.soldiers.length = 0;
  const q = spawnMonster(sim, 'drowned', house.x + 9, house.z), at = [q.x, q.z]; q.rise = -1; q.out = true; for (let i = 0; i < 3; i++) sim._soldier('rifle', house.x - 11, house.z + i - 1); let near = 99; for (let t = 0; t < 60 / DT && !q.dead; t++) { [q.x, q.z] = at; sim.step(DT); sim.events.length = 0; for (const m of sim.soldiers) near = Math.min(near, Math.hypot(m.x - q.x, m.z - q.z)); } assert.ok(q.dead, `nobody shot it, the nearest came within ${near.toFixed(0)} m`);
});

test('support stays in hand while there is more of it to come tonight, and no longer', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = SUPPORT.flare.gold * 3; sim.startNight(); sim.waves = []; sim.phaseT = sim.len = 1e4; assert.equal(sim.supportIn('flare'), 0); assert.equal(sim.supportIn('barrage'), null, 'locked'); assert.equal(sim.call('flare', 0, 0), '');
  const s = sim.supportIn('flare'); assert.ok(s > SUPPORT.flare.cd - 1 && s <= SUPPORT.flare.cd, `${s} seconds to wait`); assert.equal(sim.call('flare', 0, 0), 'wait'); run(sim, s + 0.1); assert.equal(sim.supportIn('flare'), 0);
  assert.equal(sim.call('flare', 0, 0), ''); sim.gold = SUPPORT.flare.gold - 1; assert.equal(sim.supportIn('flare'), null, 'no gold for another'); sim.gold = 900; sim.support.flare.left = 0; assert.equal(sim.supportIn('flare'), null, 'the last one is gone');
});

test('a dive bomber in the air is waited for, a lost one is not', () => {
  const sim = new Sim({ seed: 3 }); sim.tech.stuka = 1; assert.equal(sim.supportIn('stuka'), null, 'no hangar'); for (const q of STRIP.slots.slice(0, 2)) sim._put('hangar', q.x, q.z, Math.PI / 2, 1); sim.startNight(); sim.waves = []; sim.phaseT = sim.len = 1e4; run(sim, 1);
  assert.equal(sim.call('stuka', 20, 30), ''); assert.equal(sim.supportIn('stuka'), 0, 'the second plane can go at once'); assert.equal(sim.call('stuka', 20, -30), ''); const s = sim.supportIn('stuka'); assert.ok(s > 5 && s < 200, `${s} seconds to wait`); run(sim, s + 1); assert.equal(sim.supportIn('stuka'), 0);
  sim.wing = []; sim.structs = sim.structs.filter((o) => o.k !== 'hangar'); assert.equal(sim.supportIn('stuka'), null);
});
