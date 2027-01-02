// The command post alone knows the whole field. It finds the broken place and asks for men; every man decides whether he can go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { stays, wingOf } from '../js/sim/command.js';
import { HQ } from '../js/sim/map.js';
import { LINES, RADIO, RECORDED, TAPE, VOICE, unsaid } from '../js/lines.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.(sim)) return i * DT; sim.events.length = 0; } return s; };
const beast = (sim, k, x, z, speed) => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; if (speed != null) m.def = { ...m.def, speed }; return m; };
const pack = (sim, x, z, n = 16, speed) => Array.from({ length: n }, (_, i) => beast(sim, 'drowned', x + (i % 4) * 1.6, z + Math.floor(i / 4) * 1.6, speed));
const men = (sim, n, x, z) => Array.from({ length: n }, (_, i) => sim._soldier('rifle', x + (i % 3) * 3, z + Math.floor(i / 3) * 3));
const heard = (sim, log) => { for (const e of sim.events) if (e.t === 'radio') log.push(e); };

test('the left is broken: the command post hears of it, asks for men, and they come from the right and from the command post', () => {
  const sim = quiet(), left = men(sim, 2, -66, -92), right = men(sim, 8, -50, 84), rest = men(sim, 7, HQ.x + 22, 4), log = []; run(sim, 6); for (const m of left) m.max = m.hp = 1e5; pack(sim, -48, -84, 20, 1.2); const came = new Set();
  run(sim, 40, () => { heard(sim, log); for (const m of [...right, ...rest]) if (m.aid && m.aid.w !== 2) came.add(m); });
  const said = log.map((e) => e.k); assert.ok(said.includes('call') && said.includes('send') && said.includes('yes'), said.join()); assert.ok(said.indexOf('call') < said.indexOf('send') && said.indexOf('send') < said.indexOf('yes'), 'report, order, answer'); assert.equal(log.find((e) => e.k === 'call').w, 0); assert.equal(log.find((e) => e.k === 'send').from, 'hq');
  assert.ok(right.some((m) => came.has(m)) || rest.some((m) => came.has(m)), 'somebody goes'); assert.ok(came.size >= 5, `${came.size} men go`); assert.ok(right.filter((m) => !came.has(m)).length >= 3, 'the right is not stripped'); assert.ok(rest.filter((m) => !came.has(m)).length >= 3, 'the command post keeps a guard');
});

test('and the other way round', () => {
  const sim = quiet(5), R = men(sim, 2, -66, 88), left = men(sim, 8, -50, -84), log = []; run(sim, 6); for (const m of R) m.max = m.hp = 1e5; pack(sim, -48, 82, 20, 1.2); const came = new Set(); run(sim, 40, () => { heard(sim, log); for (const m of left) if (m.aid?.w === 2) came.add(m); });
  assert.equal(log.find((e) => e.k === 'send')?.w, 2); assert.ok(came.size >= 2 && came.size < left.length, `${came.size} of ${left.length} go`);
});

test('they stop the pack: the hole is closed, and everyone is free again', () => {
  const sim = quiet(), left = men(sim, 2, -66, -92), log = []; men(sim, 8, -50, 84); men(sim, 9, HQ.x + 22, 4); run(sim, 6); for (const m of left) m.max = m.hp = 1e5; const P = pack(sim, -48, -84, 14, 1.2); let most = 0, open = 0; run(sim, 25, () => { heard(sim, log); open = Math.max(open, sim.cmd.posts.length); for (const h of sim.cmd.holes) most = Math.max(most, h.men.size); }); assert.ok(most > 2, `${most} men in the gap`); assert.ok(open, 'places to fire from on open ground'); for (const q of P) q.hp = 0.1; run(sim, 60, () => { heard(sim, log); return !sim.monsters.length; }); for (const q of [...sim.monsters]) sim.monsters.splice(sim.monsters.indexOf(q), 1); run(sim, 14, () => heard(sim, log));
  assert.equal(sim.cmd.holes.length, 0); assert.ok(sim.soldiers.every((m) => !m.aid && !m.call)); assert.equal(sim.posts.filter((p) => p.bare).length, 0, 'the places on open ground are gone'); assert.ok(log.some((e) => e.k === 'held' && e.w === 0), log.map((e) => e.k).join());
});

test('whoever has creatures close to him stays where he is, and says so', () => {
  const sim = quiet(), m = men(sim, 1, -50, 84)[0], mates = men(sim, 4, -56, 84); run(sim, 3); assert.equal(stays(sim, m), null); for (const q of pack(sim, m.x + 14, m.z, 6, 0)) q.hp = 1e6; run(sim, DT); assert.equal(stays(sim, m), 'close'); void mates;
  const h = { id: 99, w: 0, x: -80, z: -84, head: { x: -60, z: -84, d: 90, lane: 1, v: 1, pack: 9 }, posts: [], men: new Set(), from: {}, no: 0 }; m.call = { h, t: 0 }; m.quiet = 0; let said = false; run(sim, 1, () => { said ||= sim.events.some((e) => e.t === 'say' && e.k === 'stay' && e.m === m); }); assert.ok(said); assert.equal(h.no, 1); assert.ok(!m.aid && !m.call);
  m.hp = m.max * 0.2; assert.equal(stays(sim, m), 'hurt'); m.hp = m.max; sim.monsters.length = 0; run(sim, DT); m.fear = 0.9; assert.equal(stays(sim, m), 'fear');
});

test('the last men of a strongpoint do not leave it while the enemy is in front of them', () => {
  const sim = quiet(), m = men(sim, 1, -40, 84)[0]; run(sim, DT); assert.equal(stays(sim, m), null); for (const q of pack(sim, m.x + 34, m.z, 12, 0)) q.hp = 1e6; run(sim, DT); assert.equal(stays(sim, m), 'only');
});

test('the command post knows only what somebody sees', () => {
  const sim = quiet(), log = []; men(sim, 8, -50, 84); for (const q of pack(sim, -60, -96, 20, 0)) q.hp = 1e6; run(sim, 15, () => heard(sim, log)); assert.ok(!log.some((e) => e.k === 'call' || e.k === 'send'), log.map((e) => e.k).join()); assert.equal(sim.cmd.holes.length, 0);
  const scout = men(sim, 1, -98, -120)[0]; scout.max = scout.hp = 1e5; run(sim, 8, () => heard(sim, log)); assert.ok(log.some((e) => e.k === 'call' && e.w === 0), 'one man who sees them is enough');
});

test('a wing that no longer answers is taken for lost', () => {
  const sim = quiet(), left = men(sim, 4, -40, -84), log = []; men(sim, 8, -50, 84); men(sim, 6, HQ.x + 22, 4); run(sim, 4, () => heard(sim, log)); for (const m of left) sim.hitMan(m, 1e5, { x: m.x + 2, z: m.z }); run(sim, 14, () => heard(sim, log)); assert.ok(log.some((e) => e.k === 'lost' && e.w === 0), log.map((e) => e.k).join()); assert.ok(sim.soldiers.some((m) => m.aid?.w === 0), 'men are on the way to look');
});

test('a man under the orders of the player, or played by him, is left alone', () => {
  const sim = quiet(), left = men(sim, 2, -66, -92), right = men(sim, 9, -50, 84); run(sim, 4); for (const m of left) m.max = m.hp = 1e5; sim.order(right, -50, 84); run(sim, 3); pack(sim, -48, -84, 20, 1.2); let moved = 0; run(sim, 25, () => { moved += right.filter((m) => m.aid || m.call).length; }); assert.equal(moved, 0); assert.ok(right.every((m) => wingOf(m.z) === 2));
});

test('the men at the front do not know what happens on the other wing', () => {
  const src = readFileSync(new URL('../js/sim/soldiers.js', import.meta.url), 'utf8'); assert.match(src, /told/); const sim = quiet(), m = men(sim, 6, -50, 84); run(sim, 8); const at = m.map((o) => wingOf(o.post?.z ?? o.z)); sim.hq.hp = sim.hq.max; for (const q of pack(sim, -60, -96, 30, 0)) q.hp = 1e6; run(sim, 25); assert.ok(at.filter((w) => w === 2).length >= 4); assert.ok(m.every((o, i) => wingOf(o.z) === at[i]), 'nobody runs off by himself');
});

test('the radio is not used all the time, and every message can be shown and heard', () => {
  const sim = new Sim({ seed: 21, save: null }), log = []; sim.gold = 6000; sim.startNight(); men(sim, 14, -20, -84); men(sim, 14, -20, 80); men(sim, 10, -20, 0); let last = -9; run(sim, 120, () => { for (const e of sim.events) if (e.t === 'radio') { assert.ok(sim.t - last > 3.5, 'one after the other'); last = sim.t; log.push(e); } return sim.phase !== 'night'; }); assert.equal(log[0]?.k, 'start'); assert.ok(log.length < 30, `${log.length} messages`);
  for (const e of log) { const all = RADIO[e.k]; assert.ok(all, e.k); assert.ok(all.length !== 3 || all[e.w], `${e.k} ${e.w}`); }
  for (const L of ['vi', 'en']) { const b = readFileSync(new URL(`../assets/voice/${L}.bin`, import.meta.url)), idx = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)).toString()); const need = (k) => (L === 'vi' ? LINES[k].map((_, i) => i) : [...unsaid(k), ...Object.keys(RECORDED[k] || {}).map((_, i) => TAPE + i)]); for (const k in LINES) { assert.deepEqual([...new Set((idx[k] || []).map((c) => c[0]))].sort((a, b) => a - b), need(k), `${L}: ${k} is heard in the wordings it is written in, and in no others`); for (let v = 0; v < 5; v++) assert.ok(idx[k].some((c) => c[1] === v), `${L}: ${k} by ${v}`); } for (const [k, l] of Object.entries(RADIO)) l.forEach((_, i) => { const v = VOICE[k] ? VOICE[k](i, 'left') : 5; assert.ok(idx[`r_${k}`]?.some((c) => c[0] === i && c[1] === v), `${L}: radio ${k} ${i} by ${v}`); }); }
});
