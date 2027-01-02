// What kind of men they are (js/sim/traits.js): how the traits are given out and kept, and what each of them does to a man when it helps him and when it harms him.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js'; import { UNITS } from '../js/sim/data.js'; import { rng } from '../js/sim/util.js';
import { spawnMonster } from '../js/sim/monsters.js'; import { company, hands, scare, shake, swamped } from '../js/sim/morale.js'; import { stepSquads } from '../js/sim/officer.js';
import { NAMES, NAP, PLAIN, TRAITS, blend, clash, draw, endow, gait, haste, heed, knack, mean, own, pluck, suits, unpack } from '../js/sim/traits.js'; import { t, setLang, has } from '../js/i18n.js';
globalThis.document ??= { documentElement: {} };

const map = buildMap(1944), X = -50, run = (s, sec, each) => { for (let i = 0; i < sec / DT; i++) { s.step(DT); if (each?.() === true) return true; s.events.length = 0; } return false; };
const field = (seed = 5) => { const s = new Sim({ map, seed, plain: true }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.lightAt = () => 1; s.doom.man = 0; return s; };
const man = (s, L, x = X, z = 0, k = 'rifle') => { const was = s.plain; s.plain = false; const m = s._soldier(k, x, z); endow(s, m, L); s.plain = was; m.rank = 1; m.cool = own(m).fear; m.skill = own(m).aim; return m; }; // with a rank: recruits are another story
const beast = (s, x, z, k = 'drowned', hp = 1e6) => { const q = spawnMonster(s, k, x, z); q.out = true; q.born = 1; q.hp = q.max = hp; return q; };
const pin = (q, x, z) => { q.x = x; q.z = z; q.stun = 1e9; };

test('twenty-four of them in twelve pairs that contradict each other, each with a name and two sides in both languages', () => {
  assert.equal(NAMES.length, 24); for (const k of NAMES) { const f = TRAITS[k].foe; assert.ok(TRAITS[f], k); assert.equal(TRAITS[f].foe, k); for (const o of (TRAITS[k].not || '').split(' ').filter(Boolean)) assert.ok(TRAITS[o], `${k}: ${o}`); for (const u of (TRAITS[k].for || 'rifle').split(' ')) assert.ok(UNITS[u], `${k}: ${u}`); }
  for (const l of ['en', 'vi']) { setLang(l); for (const k of NAMES) for (const e of ['', '.a', '.b']) assert.ok(has(`tr.${k}${e}`) && t(`tr.${k}${e}`).length > 2, k + e); } assert.ok(clash('bold', 'timid') && clash('timid', 'bold') && !clash('bold', 'hulk'));
});
test('everybody has one, two or three that go together and mean something to his kind, and no two traits are always drawn', () => {
  for (const k of ['rifle', 'smg', 'mg', 'flamer', 'sniper', 'engineer', 'mortar', 'medic', 'officer']) { const R = rng(9), n = [0, 0, 0, 0], met = new Set(); for (let i = 0; i < 1500; i++) { const L = draw(R, k); n[L.length]++; for (const a of L) { met.add(a); assert.ok(suits(a, k), `${k} ${a}`); for (const b of L) assert.ok(a === b || !clash(a, b), `${a} with ${b}`); } } assert.equal(n[0], 0); assert.ok(n[1] > 300 && n[2] > 400 && n[3] > 200, n.join()); assert.equal(met.size, NAMES.filter((a) => suits(a, k)).length, k); }
});
test('they are kept with him, and a man out of an older save gets his own, the same every time', () => {
  const s = new Sim({ map, seed: 8 }), of = (q) => q.soldiers.map((m) => m.traits.join()); for (const m of s.soldiers) assert.ok(m.traits.length >= 1 && m.traits.length <= 3); assert.ok(s.soldiers.every((m) => !m.traits.includes('stubborn')), 'those of the first night obey'); s.soldiers[0].saved = 4; endow(s, s.soldiers[1], ['hulk', 'timid']);
  const save = JSON.parse(JSON.stringify(s.save())), back = new Sim({ map, save }); assert.deepEqual(of(back), of(s)); assert.equal(back.soldiers[0].saved, 4); assert.equal(back.soldiers[1].max, UNITS.rifle.hp * 1.3); assert.equal(back.soldiers[1].hp, back.soldiers[1].max);
  const old = { ...save, men: save.men.map((l) => l.slice(0, 9)) }, a = new Sim({ map, save: old }), b = new Sim({ map, save: old }); assert.ok(a.soldiers.every((m) => m.traits.length)); assert.deepEqual(of(a), of(b)); assert.notDeepEqual(of(new Sim({ map, seed: 8, who: 1 })), of(new Sim({ map, seed: 8, who: 2 })), 'every campaign has other men'); assert.deepEqual(unpack(''), []);
});
test('a medic is asked for the men he saved, and they count once they are on their feet again', () => {
  const s = field(); s.tech.aid = 1; s._put('aid', -98, 0, Math.PI / 2, 1); s._restruct(); const a = man(s, [], -96, 8, 'medic'), b = man(s, [], -96, 10, 'medic'), m = man(s, [], -80, 4); s.hitMan(m, 1e4, { open: 1 }); assert.ok(run(s, 120, () => !m.down && !m.dead)); assert.deepEqual([a.saved, b.saved], [1, 1]);
});

test('reckless: he leaves his cover and runs at what he cannot hit from there; nobody else does', () => {
  const goes = (L) => { const s = field(), m = man(s, L), q = beast(s, 35, 0); m.order = { x: X, z: 0, cx: X, cz: 0 }; run(s, 3, () => pin(q, 35, 0)); m.order = null; let n = 1e9; const ran = run(s, 2, () => { pin(q, 35, 0); return !!m.dash; }); run(s, 15, () => { pin(q, 35, 0); n = Math.min(n, Math.hypot(m.x - q.x, m.z - q.z)); }); return [ran, n]; }; const [ran, near] = goes(['bold']); assert.ok(ran); assert.ok(near < 48, `${near} m`); assert.equal(goes([])[0], false);
  const s = field(), m = man(s, ['bold']), q = beast(s, 35, 0); m.order = { x: X, z: 0, cx: X, cz: 0 }; assert.ok(!run(s, 8, () => { pin(q, 35, 0); return !!m.dash; }), 'an order holds him');
});
test('reckless against timid: what the one shrugs off is too much for the other, who then runs faster than anybody', () => {
  const s = field(), [a, b, c] = [['bold'], [], ['timid']].map((L, i) => { const m = man(s, L, X, i * 30); scare(s, m, 0.4); return m; }); assert.ok(a.fear < b.fear * 0.7 && c.fear > b.fear * 1.3, `${a.fear} ${b.fear} ${c.fear}`); c.back = 3; b.back = 3; assert.equal(gait(b), 1); assert.ok(gait(c) > 1.3); c.back = 0; assert.equal(gait(c), 1);
  const f = (L) => { const S = field(), m = man(S, L), q = beast(S, X + 13, 0); run(S, 12, () => { pin(q, m.x + 13, m.z); m.hp = m.max; return m.back > 0; }); return m.back > 0; }; assert.ok(f(['timid']), 'one small creature is enough'); assert.ok(!f([])); assert.ok(swamped({ hp: 1, max: 1, bond: 0 }, 8) && !swamped({ hp: 1, max: 1, bond: 0, own: blend(['bold']) }, 8));
});
test('what they aim at: giants for the one, small fry for the other; light and dark; out of breath; at his post', () => {
  const s = field(), big = { def: { hp: 3000 } }, small = { def: { hp: 80 } }, k = (L, T, lit = 0.5, o = {}) => knack(s, Object.assign({ own: L.length ? blend(L) : PLAIN, mates: 1 }, o), T, lit); assert.equal(k([], big), 1); assert.ok(k(['hunter'], big) > 1.2 && k(['hunter'], small) < 1); assert.ok(k(['awed'], big) < 1 && k(['awed'], small) > 1.1);
  assert.ok(k(['owl'], small, 0.1) > 1.2 && k(['owl'], small, 0.9) < 0.9); assert.ok(k(['dim'], small, 0.1) < 0.9 && k(['dim'], small, 0.9) > 1.1); assert.ok(k(['fleet'], small, 0.5, { ranT: s.t }) < 0.8 && k(['fleet'], small) === 1); assert.ok(k(['steady'], small, 0.5, { at: true }) > 1.1); assert.ok(k(['loner'], small, 0.5, { mates: 0 }) > 1.1 && k(['loner'], small, 0.5, { mates: 4 }) < 1); assert.ok(k(['needy'], small, 0.5, { mates: 3 }) > 1.1); assert.ok(k(['drilled'], small, 0.5, { order: {} }) > 1.1 && k(['drilled'], small) < 1);
  const e = man(s, ['exact']), h = man(s, ['hasty']); assert.ok(hands(s, e) > 1.2 && haste(s, e) < 0.9); assert.ok(hands(s, h) < 0.9 && haste(s, h) > 1.2);
});
test('in the dark the night owl sees farther than others, the night-blind less far', () => {
  const sees = (L) => { const s = field(); s.lightAt = () => 0.02; const m = man(s, L); m.order = { x: X, z: 0, cx: X, cz: 0 }; for (let r = 12; r < 70; r += 2) { s.monsters.length = 0; const q = beast(s, X + r, 0); m.target = null; run(s, 0.8, () => pin(q, X + r, 0)); if (m.target !== q) return r; } return 70; }; const a = sees(['owl']), b = sees([]), c = sees(['dim']); assert.ok(a > b + 6 && c < b - 4, `${a} ${b} ${c}`);
});
test('hulking and scrawny: strength, and whom they go for first', () => {
  const s = field(), a = man(s, ['hulk'], X, 4), b = man(s, ['slight'], X, -3); assert.equal(a.max, 130); assert.equal(b.max, 80); const q = beast(s, X + 9, 0); q.target = null; q.thinkT = 0; for (const m of [a, b]) m.daze = 9; run(s, 1); assert.equal(q.target, a, 'the big one, though he stands farther off'); s.tech.vigor = 1; s._level('vigor', 0); assert.equal(a.max, 130 * 1.25);
});
test('inspiring and gloomy: what they do for the spirits of those beside them, and how it is when they fall', () => {
  const beside = (L) => { const s = field(), m = man(s, []), o = man(s, L, X, 2); s.sb.fill([m, o]); company(s, m); m.fear = 0; scare(s, m, 0.4); return [m.cheer, m.fear]; }; const [c1, f1] = beside(['spark']), [c0, f0] = beside([]), [c2, f2] = beside(['gloomy']); assert.deepEqual([c1, c0, c2], [1, 0, -1]); assert.ok(f1 < f0 && f0 < f2);
  const falls = (L, me = []) => { const s = field(), m = man(s, me), o = man(s, L, X, 2); s.sb.fill([m, o]); company(s, m); o.dead = true; shake(s, o, 11, 0.3); return m.fear; }; assert.ok(falls(['spark']) > falls([]) * 1.5); assert.equal(falls([], ['gloomy']), 0); const s = field(), g = man(s, ['gloomy']), m = man(s, []); s.gloom = 1; assert.ok(hands(s, m) < 1 && hands(s, g) === 1);
});
test('lone wolf and the one who hates to be alone: courage with and without company', () => {
  const s = field(), at = (L, mates) => pluck(s, { own: blend(L), mates }); assert.ok(at(['loner'], 0) < 0.5 && at(['loner'], 4) > 1); assert.ok(at(['needy'], 0) > 1.5 && at(['needy'], 3) < 0.8);
});
test('hard-working and lazy: at night the one goes out to build, the other stays where he is; by day he waits for somebody else to begin', () => {
  const works = (L, phase, sec) => { const s = field(); s.phase = phase; s.phaseT = 1e4; const m = man(s, L, X, 0); run(s, 2); const b = s._put('bags', X + 6, 30, Math.PI / 2, 0); b.built = 0; s.pending = true; run(s, sec, () => m.job === b); return m.job === b; }; assert.ok(works(['worker'], 'night', 3)); assert.ok(!works(['lazy'], 'night', 20)); assert.ok(works([], 'prep', 4)); assert.ok(!works(['lazy'], 'prep', 6)); assert.ok(works(['lazy'], 'prep', 20)); assert.ok(own(man(field(), ['worker'])).build > 1.3);
});
test('vengeful and soft-hearted: a friend falls, and the one rages while the other freezes', () => {
  const s = field(), a = man(s, ['avenger'], X, 0), b = man(s, ['soft'], X, 3), c = man(s, [], X, 6), f = man(s, [], X, 1.5); beast(s, 60, 0); run(s, 0.3); a.at = b.at = false; s.hitMan(f, 1e4, { open: 1 }); assert.ok(a.rage > s.t + 10 && a.fear === 0); assert.ok(haste(s, a) > 1.3 && pluck(s, a) < 0.2); assert.ok(b.daze > 1.5); assert.ok(!c.rage && !c.daze); run(s, 13); assert.equal(haste(s, a), 1, 'it passes');
  const S = field(), h = man(S, ['soft'], X, 0), w = man(S, [], X, 3); w.hp = 40; for (const m of [h, w]) m.order = null; run(S, 6, () => { h.x = w.x = X; h.z = 0; w.z = 3; h.goal = w.goal = null; h.at = true; }); assert.ok(w.hp > 44, `he looks after him: ${w.hp}`);
});
test('headstrong: no order of the player, no officer and no call of the command post moves him, unless the player is still being taught', () => {
  const s = field(), a = man(s, ['stubborn'], X, 0), b = man(s, [], X, 3); s.events.length = 0; s.order([a, b], -20, 20); assert.equal(a.order, null); assert.ok(b.order); const r = s.events.find((e) => e.t === 'refused'); assert.deepEqual([r.men, r.all], [[a], false]); assert.ok(s.events.some((e) => e.t === 'quirk' && e.m === a && e.k === 'stubborn')); s.events.length = 0; s.order([a], -20, 20); assert.ok(!s.events.some((e) => e.t === 'order')); assert.ok(s.events.find((e) => e.t === 'refused').all);
  const o = man(s, [], X - 6, 2, 'officer'); b.order = null; for (let i = 0; i < 4; i++) man(s, [], X, 5 + i * 2); run(s, 12, () => !!b.led); stepSquads(s); assert.ok(b.led === o); assert.ok(!a.led); s.hold = true; assert.deepEqual(heed(s, [a]), [a]);
});
test('disciplined: under orders he keeps his head better than others, without them worse', () => { const s = field(), o = blend(['drilled']); assert.ok(pluck(s, { own: o, order: {} }) < 0.7); assert.ok(pluck(s, { own: o, led: {} }) < 0.7); assert.ok(pluck(s, { own: o }) > 1); });
test('restless: he does not stay where he is, but he does not run off to the other end of the beach either', () => {
  const s = field(), m = man(s, ['restless']), L = []; run(s, 100, () => { if (m.at && m.post && L.at(-1) !== m.post) L.push(m.post); }); assert.ok(L.length >= 4 && new Set(L).size >= 3, `${L.length} moves, ${new Set(L).size} places`); for (let i = 1; i < L.length; i++) assert.ok(Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z) < 45, 'one step at a time');
});
test('sleepyhead: he falls asleep when nothing happens, sleeps through what is still far off, wakes when it is close, and is the better for it', () => {
  const s = field(), m = man(s, ['drowsy']); assert.ok(run(s, 60, () => m.nap), 'asleep'); m.hp = 60; const q = beast(s, m.x + 26, m.z), px = m.x, pz = m.z; run(s, 4, () => pin(q, px + 26, pz)); assert.ok(m.nap && !m.target, 'he does not see it'); assert.equal(m.anim, 'squat'); assert.ok(m.hp > 62); run(s, 2, () => pin(q, px + NAP.wake - 3, pz)); assert.ok(!m.nap && m.target === q, 'up again'); assert.ok(m.freshT > s.t); assert.ok(!run(field(), 30, () => false)); const S = field(), w = man(S, []); assert.ok(!run(S, 40, () => w.nap));
});
test('the medics: how much danger the two of them take for a wounded man is what both of them together are made of', () => { const s = field(), a = man(s, ['bold'], X, 0, 'medic'), b = man(s, [], X, 2, 'medic'), c = man(s, ['timid'], X, 4, 'medic'); assert.ok(mean('dare', a, b) > 1.3 && mean('dare', b, c) < 0.8 && Math.abs(mean('dare', b, b) - 1) < 1e-9); });
test('a trait is shown over his head now and then, not all the time', () => { const s = field(), a = man(s, ['stubborn']); let n = 0; for (let i = 0; i < 20; i++) { s.events.length = 0; s.order([a], 0, 0); n += s.events.filter((e) => e.t === 'quirk').length; } assert.equal(n, 1); });
