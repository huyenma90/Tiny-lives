// What the works do for the men inside them, and who works the gun on the half-track.
import { rise } from '../js/sim/lay.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js';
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
  const man = sim._soldier('rifle', -75, 12); let climbed = false, shots = 0; run(sim, 40, () => { m.x = -35; m.z = 10; shots += sim.events.filter((e) => e.t === 'shot' && e.w === 'mg42').length; if (v.gunner === man && man.up) climbed = true; if (!climbed) assert.equal(shots, 0); }); assert.ok(climbed, 'he ran to it and climbed in'); assert.ok(shots > 40, 'and it fires'); assert.ok(man.y > v.y + 0.7, 'he stands in the bed');
  sim.order([man], -70, 20); assert.ok(!man.up && !v.gunner, 'an order takes him off again');
});

test('every paratrooper leaves the plane where the plane is', () => {
  const sim = quiet(); sim.tech.para = 1; sim._charges(); const had = new Set(sim.soldiers); assert.equal(sim.call('para', -60, 10), ''); let t = 0, n = 0; run(sim, 8, () => { t += DT; for (const s of sim.soldiers) if (!had.has(s)) { had.add(s); n++; assert.ok(Math.abs(s.x + 60) < 1.5, 'under its path'); assert.ok(Math.abs(s.z - (10 + flightOf(t))) < 9, `${s.z} while the plane is at ${10 + flightOf(t)}`); } }); assert.equal(n, SUPPORT.para.men);
});

test('a man walled in by works on every side still finds a way out', () => {
  const sim = quiet(); sim.soldiers.length = 0; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; sim._put('dump', -86 + Math.sin(a) * 7, 10 + Math.cos(a) * 7, a, 1); } sim._restruct(); const p = sim.nav.path(-86, 10, -130, 6); assert.ok(p, 'there is a way'); assert.ok(Math.hypot(p.at(-2) + 130, p.at(-1) - 6) < 3);
});

test('works lie on the slope: bags and pits bend to it, bunkers and towers get a level floor', () => {
  const sites = (sim, k) => { const out = []; for (let x = -78; x < -22; x += 3) for (let z = -100; z < 100; z += 9) { const sl = sim.map.slope(x, z); if (sl > 0.2 && sl < 0.52 && !sim.canPlace(k, x, z, 1.9) && !sim.structs.some((q) => Math.hypot(q.x - x, q.z - z) < 9)) out.push([x, z]); } return out; };
  // bags, wire, dragon's teeth and dumps read the ground itself when they are drawn; the rest stand or bend by this fit
  for (const k of ['nest', 'mortarpit', 'foxhole', 'trench', 'pak40', 'casemate', 'tower', 'aid', 'workshop', 'searchlight']) {
    const sim = quiet(5); sim.gold = 1e6; for (const t of ['concrete', 'mortar', 'pak40', 'tower', 'aid', 'workshop']) sim.tech[t] = 1; const at = sites(sim, k).filter((_, i) => i % 5 === 0).slice(0, 12); assert.ok(at.length > 4, `${k}: ${at.length} places on the slope`); let worst = 0, sum = 0, n = 0;
    for (const [x, z] of at) { if (sim.canPlace(k, x, z, 1.9)) continue; const was = sim.map.H.slice(), s = sim._put(k, x, z, 1.9, 0), [hw, hd] = s.def.box; for (const u of [-1, -0.4, 0.3, 1]) for (const v of [-1, 0, 1]) { const [px, pz] = place(s, u * hw, v * hd), gap = Math.abs(s.y + rise(s, u * hw, v * hd) - sim.map.height(px, pz)); worst = Math.max(worst, gap); sum += gap; n++; } sim.map.H.set(was); sim.structs.pop(); }
    assert.ok(sum / n < 0.08 && worst < 0.3, `${k}: ${(sum / n).toFixed(3)} m off the ground on average, ${worst.toFixed(2)} at worst`);
  }
});

test('a game taken up again finds its works lying as they were', () => {
  const sim = quiet(5); const a = sim._put('nest', -50, 20, 1.7, 1), b = sim._put('casemate', -56, -30, 1.5, 1), again = new Sim({ seed: 5, save: JSON.parse(JSON.stringify(sim.save())) }), like = (s) => again.structs.find((q) => q.k === s.k && Math.hypot(q.x - s.x, q.z - s.z) < 0.1); for (const s of [a, b]) assert.ok(Math.abs(like(s).y - s.y) < 0.05, `${s.k}: ${s.y} then ${like(s).y}`);
});
