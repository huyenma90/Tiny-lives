// Some creatures are worse to face than others: the bigger and the tougher, the sooner a man gives ground and keeps his distance.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { MONSTERS } from '../js/sim/data.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { dread, nerves, tooNear } from '../js/sim/morale.js';

const HQ_YAW = Math.PI / 2, X = -60, field = () => { const s = new Sim({ seed: 5, plain: true }); s.phase = 'night'; s.wave = 99; s.structs = s.structs.filter((q) => q.k === 'hq'); s.monsters.length = 0; s._restruct(); return s; };
const beast = (s, k, x, z) => { const q = spawnMonster(s, k, 20, z); Object.assign(q, { x, z, out: true, rise: -1, under: false, hp: 1e9, max: 1e9, stun: 1e9 }); return q; };
const men = (s, n, x = X) => { const set = []; for (let i = 0; i < n; i++) set.push(Object.assign(s._soldier('rifle', x, i * 2.4 - (n - 1) * 1.2), { rank: 1 })); return set; }; // no recruits: test/recruit.test.mjs is about those
/** Seconds until the first of them breaks with a creature standing so far off. */
const holds = (s, set, q, limit = 60) => { s.tick++; s.sb.fill(set); for (let t = 0; t < limit; t += 0.42) { for (const m of set) { if (nerves(s, m, q ? Math.hypot(q.x - m.x, q.z - m.z) : 99)) return t; m.fear = Math.max(0, m.fear - 0.42 * 0.12 * (0.7 + 0.8 * m.bond)); } } return limit; };

test('terror grows with size and toughness', () => {
  const at = (k) => dread(MONSTERS[k]); assert.equal(at('drowned'), 0); assert.ok(at('leviathan') > 0.97 && at('leviathan') <= 1);
  const row = ['drowned', 'ripper', 'goonch', 'brute', 'matron', 'leviathan']; for (let i = 1; i < row.length; i++) assert.ok(at(row[i]) > at(row[i - 1]) + 0.04, `${row[i]} against ${row[i - 1]}`);
  for (const k in MONSTERS) assert.ok(at(k) >= 0 && at(k) <= 1, k);
});
test('a man alone breaks sooner before a bigger creature, and friends make him last', () => {
  const t = (k, n, d) => { const s = field(), set = men(s, n); return holds(s, set, beast(s, k, X + d, 0)); };
  const a = t('leviathan', 1, 14), b = t('brute', 1, 10), c = t('ripper', 1, 9.5); assert.ok(a < b && b < c, `${a} ${b} ${c}`); assert.ok(a < 4 && b < 12, `${a} ${b}`);
  assert.equal(t('brute', 5, 10), 60, 'five men stand before a brute'); const five = t('leviathan', 5, 14); assert.ok(five > a * 3 && five < 60, `${five}`);
});
test('under a roof he does not run from it', () => { const s = field(), v = s._put('casemate', X, 0, HQ_YAW, 1); s._restruct(); const p = s.posts.find((q) => q.s === v && !(q.crew >= 0)), m = s._soldier('rifle', p.x, p.z); Object.assign(m, { post: p, at: true, room: v }); p.by = m.id; assert.equal(holds(s, [m], beast(s, 'brute', p.x + 9, p.z)), 60); });
test('he gets out of its way, says so, and comes to a stand farther off', () => {
  for (const k of ['brute', 'matron']) {
    const s = field(); for (const x of [X, X - 14, X - 45]) for (const z of [-8, 0, 8]) s._put('bags', x, z, HQ_YAW, 1); s._restruct(); const D = dread(MONSTERS[k]), near = s.posts.filter((p) => p.s?.k === 'bags' && Math.abs(p.x - X) < 4 && Math.abs(p.z) < 4)[0], m = s._soldier('rifle', near.x, near.z); m.post = near; near.by = m.id; m.at = true; m.hp = m.max = 1e6;
    const q = beast(s, k, near.x + 8, near.z), said = []; let run = false; for (let t = 0; t < 26; t += DT) { q.x = near.x + 8; q.z = near.z; s.step(DT); for (const e of s.events) if (e.t === 'say') said.push(e.k); s.events.length = 0; run ||= m.back > 0; }
    assert.ok(run, `${k}: he never ran`); assert.ok(said.includes('awe'), said.join()); assert.ok(Math.hypot(m.x - q.x, m.z - q.z) > tooNear(D), `${k}: ${Math.hypot(m.x - q.x, m.z - q.z).toFixed(1)} m off`);
  }
});
test('a man told to hold a place goes back to it when he has his breath', () => {
  const s = field(), m = s._soldier('rifle', X, 0); m.rank = 1; m.hp = m.max = 1e6; m.order = { x: X, z: 0, cx: X, cz: 0 }; for (let t = 0; t < 3; t += DT) s.step(DT); const q = beast(s, 'matron', X + 8, 0); let far = 0; for (let t = 0; t < 14; t += DT) { q.x = X + 8; q.z = 0; s.step(DT); far = Math.max(far, X - m.x); } assert.ok(far > 6, `${far}`); q.dead = true; q.hp = 0; s.monsters.length = 0; for (let t = 0; t < 25; t += DT) s.step(DT); assert.ok(m.order && Math.hypot(m.x - X, m.z) < 7, `${m.x} ${m.z}`);
});
