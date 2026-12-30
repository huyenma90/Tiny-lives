// What the works do for the men inside them, and who works the gun on the half-track.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
const HQ_YAW = Math.PI / 2;
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle } from '../js/sim/soldiers.js';
import { SUPPORT, STRUCTS, flightOf } from '../js/sim/data.js';
import { inFront } from '../js/sim/shelter.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); each?.(sim); sim.events.length = 0; } };
/** A field with one finished work, manned, and nobody else about. */
const manned = (k, n = 2, seed = 3) => {
  const sim = quiet(seed); sim.soldiers.length = 0; const s = sim._put(k, -38, 10, HQ_YAW, 1); sim._restruct(); const posts = sim.posts.filter((p) => p.s === s).slice(0, n);
  for (const p of posts) { const m = sim._soldier('rifle', p.x, p.z); m.post = p; p.by = m.id; m.at = true; m.y = p.y; m.arm.mag = m.arm.mags = 0; m.think = 1; } return { sim, s, men: sim.soldiers, posts };
};
const hold = ({ men, posts }) => men.forEach((m, i) => { m.post = posts[i]; m.at = true; m.x = posts[i].x; m.z = posts[i].z; m.thinkT = 9; m.goal = null; m.path = null; });

for (const k of ['casemate', 'nest', 'mortarpit']) test(`creatures on the ground must break the ${k} to reach the men in it`, () => {
  const f = manned(k), { sim, s, men } = f; for (let i = 0; i < 8; i++) spawnMonster(sim, 'drowned', -30, 4 + i * 1.5); sim.monsters.forEach((m) => { m.hp = m.max = 1e6; m.rise = -1; }); const full = men.map((m) => m.hp), start = s.hp;
  run(sim, 40, () => { if (!s.dead) { hold(f); men.forEach((m, i) => assert.equal(m.hp, full[i], 'untouched while the work stands')); } }); assert.ok(s.hp < start * 0.8, 'the work takes the blows'); s.hp = 1; run(sim, 40); assert.ok(s.dead); assert.ok(men.every((m) => m.dead || m.hp < m.max) || sim.soldiers.length < 2, 'and then they are in the open');
});

test('creatures go round a foxhole to strike from behind', () => {
  let front = 0, back = 0, first = null; for (let seed = 1; seed < 7; seed++) { const f = manned('foxhole', 2, seed), { sim, s, men } = f; for (let i = 0; i < 3; i++) { const m = spawnMonster(sim, 'drowned', -31, 8 + i * 2); m.hp = m.max = 1e6; } men.forEach((m) => { m.hp = m.max = 1e6; }); const hit = sim.hitMan.bind(sim); sim.hitMan = (m, d, o) => { if (o?.x != null) { if (inFront(s, o.x, o.z)) front++; else back++; first ??= sim.t; } hit(m, d, o); }; run(sim, 30, () => hold(f)); assert.ok(!s.dead, 'the hole itself is left alone'); }
  assert.ok(back > 20, `${back} from behind`); assert.ok(front < back * 0.25, `${front} from the front, ${back} from behind`);
});

test('holes and trenches make most of what is thrown from afar miss', () => {
  const hits = (k) => { const f = manned(k, 1), { sim, men: [m] } = f; let n = 0; for (let i = 0; i < 400; i++) { m.hp = m.max; sim.blast(m.x, m.y + 0.5, m.z, 2, 20, { k: 'spit', foe: 1, from: [m.x + 20, m.z] }); if (m.hp < m.max) n++; f.s.hp = f.s.max; } return n / 400; };
  const hole = hits('foxhole'), trench = hits('trench'), bags = hits('bags'); assert.equal(bags, 1); assert.ok(hole < 0.33, `${hole}`); assert.ok(trench < 0.5, `${trench}`);
});

test('what is thrown at a bunker only hurts the men when it finds the slit', () => {
  const rate = (side) => { const f = manned('casemate', 1), { sim, s, men: [m] } = f; let n = 0; for (let i = 0; i < 400; i++) { m.hp = m.max; s.hp = s.max; sim.blast(m.x, m.y + 0.5, m.z, 2, 20, { k: 'spit', foe: 1, from: [s.x + 20 * side, s.z] }); if (m.hp < m.max) n++; } return n / 400; };
  const front = rate(1); assert.ok(front > 0.15 && front < 0.45, `${front}`); assert.equal(rate(-1), 0, 'never through the back wall');
});

test('gun nests and mortar pits help the men in them to hit, and to hit harder', () => { for (const k of ['nest', 'mortarpit']) assert.ok(STRUCTS[k].aim > 1 && STRUCTS[k].aim < 1.5 && STRUCTS[k].punch > 1 && STRUCTS[k].punch < 1.25); });

test('the gun on a half-track only fires with a man up behind it', () => {
  const sim = quiet(); sim.soldiers.length = 0; const v = newVehicle(sim, 'halftrack', -60, 10); sim.vehicles.push(v); const m = spawnMonster(sim, 'brute', -35, 10); m.hp = m.max = 1e7; const mag = v.arm.mag; run(sim, 12, () => { m.x = -35; m.z = 10; }); assert.equal(v.arm.mag, mag, 'silent and empty');
  const man = sim._soldier('rifle', -75, 12); let climbed = false; run(sim, 40, () => { m.x = -35; m.z = 10; if (v.gunner === man && man.up) climbed = true; if (!climbed) assert.equal(v.arm.mag, mag); }); assert.ok(climbed, 'he ran to it and climbed in'); assert.ok(v.arm.mag < mag || v.arm.mags < 9, 'and it fires'); assert.ok(man.y > v.y + 0.8, 'he stands in the bed');
  sim.order([man], -70, 20); assert.ok(!man.up && !v.gunner, 'an order takes him off again');
});

test('every paratrooper leaves the plane where the plane is', () => {
  const sim = quiet(); sim.tech.para = 1; sim._charges(); const had = new Set(sim.soldiers); assert.equal(sim.call('para', -60, 10), ''); let t = 0, n = 0; run(sim, 8, () => { t += DT; for (const s of sim.soldiers) if (!had.has(s)) { had.add(s); n++; assert.ok(Math.abs(s.x + 60) < 1.5, 'under its path'); assert.ok(Math.abs(s.z - (10 + flightOf(t))) < 9, `${s.z} while the plane is at ${10 + flightOf(t)}`); } }); assert.equal(n, SUPPORT.para.men);
});

test('a man walled in by works on every side still finds a way out', () => {
  const sim = quiet(); sim.soldiers.length = 0; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; sim._put('dump', -86 + Math.sin(a) * 7, 10 + Math.cos(a) * 7, a, 1); } sim._restruct(); const p = sim.nav.path(-86, 10, -130, 6); assert.ok(p, 'there is a way'); assert.ok(Math.hypot(p.at(-2) + 130, p.at(-1) - 6) < 3);
});
