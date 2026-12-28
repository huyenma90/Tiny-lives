import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Game } from '../js/game.js';
import * as S from '../js/sim.js';
import { CAST, hint } from '../js/cast.js';
import { EVENTS, ORDERS, NEWS, FACTS } from '../js/events.js';
import { play, policies } from '../tools/autoplay.js';

const pair = (p, at) => {
  assert.ok(Array.isArray(p) && p.length === 2, `${at} needs Vietnamese and English`);
  p.forEach((s) => { assert.ok(s.trim(), `${at} is empty`); assert.ok(!s.includes('—'), `${at} has an em dash`); });
};

test('every line exists in both languages', () => {
  for (const e of EVENTS) {
    pair(e.t, e.id);
    for (const [i, c] of e.c.entries()) {
      pair(c.l, `${e.id}[${i}].l`); pair(c.r, `${e.id}[${i}].r`); pair(c.ok, `${e.id}[${i}].ok`);
      if (!c.sure) pair(c.no, `${e.id}[${i}].no`);
      if (c.fact) assert.ok(FACTS[c.fact] , `${e.id}[${i}] uses unknown fact ${c.fact}`);
    }
  }
  for (const o of [...ORDERS.mine, ...ORDERS.other]) { pair(o.l, o.id); pair(o.ok, o.id); if (!o.sure) pair(o.no, o.id); }
  for (const n of NEWS) { pair(n.t, 'news'); assert.ok(FACTS[n.fact]); }
  Object.entries(FACTS).forEach(([k, v]) => pair(v, k));
});

test('the night starts at 22:00 with zombies already on the ground floor of both towers', () => {
  const g = new Game(1);
  assert.equal(g.now, 22 * 60);
  for (const t of [g.mine, g.other]) { assert.ok(t.zombies.length > 0); assert.ok(t.zombies.every((z) => z.f === 0)); }
});

test('the aunt knocks first and leaves if nobody opens', () => {
  const g = new Game(3);
  g.advance(6);
  assert.equal(g.door.who, 'hanh');
  g.advance(18);
  assert.equal(g.door, null);
  assert.ok(g.log.some((l) => l.kind === 'missed' && l.who === 'hanh'));
});

test('results reach the player only through a visit or a call', () => {
  const g = new Game(5);
  g.advance(6); g.openDoor(); g.choose(0); g.nextStage();
  assert.equal(g.tasks.length, 1);
  assert.ok(g.notes.mine.every((n) => n === null));
  g.advance(20);
  assert.ok(g.notes.mine.every((n) => n === null), 'the notebook stays empty until someone reports');
  for (let i = 0; i < 60 && !g.door; i++) g.advance(0.5);
  g.openDoor();
  assert.equal(g.talk.stage, 'report');
  assert.ok(g.notes.mine.some((n) => n !== null));
});

test('knowing more improves the odds', () => {
  const g = new Game(5), ch = EVENTS.find((e) => e.id === 'guns').c[0];
  g.mine.intel = 10; const blind = g.chance(ch, 'mine', 'linh');
  g.mine.intel = 80; g.fact('gun_route');
  assert.ok(g.chance(ch, 'mine', 'linh') > blind + 0.3);
  assert.ok(g.chance(ch, 'mine', 'linh') > g.chance(ch, 'mine', 'khang'), 'the runner beats the bragger');
});

test('what people say matches their ability, unless they bluff', () => {
  for (const c of CAST.filter((x) => !x.child && !x.bluff)) for (const k of ['str', 'spd', 'talk', 'tech']) {
    if (c.stats[k] <= 0.4) assert.equal(hint(c.key, k), c.no);
    if (c.stats[k] >= 0.68) assert.equal(hint(c.key, k), c.yes);
  }
  assert.equal(hint('khang', 'nerve'), CAST.find((c) => c.key === 'khang').yes);
});

test('a bitten person turns where they stand unless isolated', () => {
  const g = new Game(9), t = g.mine, [a, b] = t.people.filter((p) => p.f === 6);
  for (const p of [a, b]) { p.state = 'bitten'; p.turnAt = g.now + 1; }
  b.quarantined = true;
  const f = a.f, before = t.zombies.length;
  S.stepTower(t, { ...g.rng, rate: () => false, chance: () => false }, g.now + 2, 0.5);
  assert.equal(a.state, 'zombie'); assert.equal(b.state, 'dead');
  assert.equal(t.zombies.length, before + 1); assert.equal(t.zombies.at(-1).f, f);
});

test('survival thresholds pick the ending', () => {
  const end = (share) => {
    const g = new Game(2); let i = 0;
    for (const t of [g.mine, g.other]) t.people.forEach((p) => { p.state = i++ / 80 < share ? 'ok' : 'dead'; });
    g.finish('dawn'); return g.result.type;
  };
  assert.equal(end(0.1), 'sad'); assert.equal(end(0.3), 'good'); assert.equal(end(0.7), 'best');
});

test('dying leaves the other tower to its own fate', () => {
  const g = new Game(2); g.now = S.END - 1; g.other.people.forEach((p) => { p.f = 8; }); g.finish('dead');
  assert.equal(g.result.type, 'light');
  const h = new Game(2); h.other.people.forEach((p) => { p.state = 'dead'; }); h.finish('dead');
  assert.equal(h.result.type, 'dark');
});

const until = (g, done, max = 400) => { for (let i = 0; i < max && !done(); i++) g.advance(0.5); };
const letIn = (g, id, choice) => { const ev = EVENTS.find((e) => e.id === id); g.door = { ev, who: ev.who, turned: null, until: g.now + 9 }; g.openDoor(); g.choose(choice); g.nextStage(); };

test('a guest talks inside the room and never knocks again', () => {
  for (let seed = 1; seed < 9; seed++) {
    const g = new Game(seed);
    letIn(g, 'na_lost', 0);
    assert.deepEqual(g.guests(), ['na']);
    let inside = 0;
    until(g, () => {
      assert.notEqual(g.door?.who, 'na');
      if (g.room) { assert.equal(g.room.who, 'na'); g.talkInside(); assert.equal(g.talk.src, 'room'); inside++; while (g.talk?.stage === 'report') g.nextStage(); if (g.talk) { g.choose(0); g.hangUp(); } }
      return g.result || inside > 3;
    }, 900);
    assert.ok(inside >= 2, `seed ${seed}: ${inside} talks inside`);
  }
});

test('a guest is safe from the corridor and is never sent on errands', () => {
  const g = new Game(4);
  letIn(g, 'na_lost', 0); g.admit('sau');
  g.talk = { src: 'door', stage: 'ask', choices: [] };
  assert.ok(!g.candidates({ pick: 'med' }).includes('sau'));
});

test('a bitten guest turns inside the room unless you act', () => {
  const g = new Game(6), p = g.person('phong');
  p.state = 'bitten'; p.turnAt = g.now + 20; p.hidden = true;
  letIn(g, 'phong_fever', 1);
  assert.deepEqual(g.guests(), ['phong']);
  const door = g.mine.playerDoor;
  until(g, () => { if (g.room && !g.room.turned) g.room = null; return g.talk; }, 200);
  assert.equal(g.talk.src, 'room'); assert.equal(g.talk.turned, 'phong'); assert.equal(g.talk.who, null);
  assert.equal(p.state, 'zombie'); assert.ok(g.mine.playerDoor < door);
});

test('whole nights finish, and playing well beats ignoring everyone', () => {
  const run = (p) => Array.from({ length: 12 }, (_, i) => play(policies[p], i * 31 + 5).result);
  const share = (rs) => rs.reduce((s, r) => s + r.pct, 0) / rs.length;
  const ignore = run('ignore'), careful = run('careful'); run('random');
  assert.ok(ignore.filter((r) => r.how === 'dead').length >= 8);
  assert.ok(share(careful) > share(ignore) + 0.15);
});

test('every picture the game asks for exists', () => {
  for (const k of ['anchor', ...NEWS.map((n) => n.pic)]) assert.ok(existsSync(new URL(`../assets/news/${k}.jpg`, import.meta.url)), `news ${k}`);
  for (const c of CAST) for (const s of c.unharmed ? [''] : ['', '-bitten', '-zombie']) assert.ok(existsSync(new URL(`../assets/portraits/${c.key}${s}.jpg`, import.meta.url)), c.key + s);
  for (const c of CAST) assert.ok(existsSync(new URL(`../assets/portraits/${c.key}-dark.jpg`, import.meta.url)), `${c.key} in the dark`);
  for (const k of ['na', 'sau', 'phong']) { assert.ok(existsSync(new URL(`../assets/portraits/${k}-room.jpg`, import.meta.url))); assert.ok(existsSync(new URL(`../assets/rooms/guest-${k}.webp`, import.meta.url))); }
  for (const f of ['duy', 'stranger-zombie', 'stranger-dark', 'phong-room-zombie']) assert.ok(existsSync(new URL(`../assets/portraits/${f}.jpg`, import.meta.url)), f);
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  for (const [, u] of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(existsSync(new URL(u, new URL('../css/', import.meta.url))), u);
});

// ---- Duy's errands
const order = (g, id) => { g.talk = null; g.lastCall = -99; g.phone = null; g.callFriend(); const i = g.talk.choices.findIndex((c) => c.id === id); assert.ok(g.choose(i), id); g.talk = null; };
/** A calm opposite tower with `mates` already on Duy's team. */
const calm = (seed, mates) => {
  const g = new Game(seed), t = g.other, duy = g.person('duy'); t.zombies = []; t.inflow = 0; t.nextAsk = Infinity; t.trust = 60; g.nextPhone = Infinity;
  t.people.filter((p) => p !== duy).sort((a, b) => b.f - a.f).slice(0, mates).forEach((p) => { p.team = true; });
  return g;
};
const finished = (g, max = 500) => { const from = g.now; for (let i = 0; i < max && g.other.jobs.length; i++) g.advance(0.5); return g.now - from; };

test('told to check for bites, Duy walks to each person and only finds bites on those they saw', () => {
  const g = calm(3, 0), t = g.other, duy = g.person('duy'), hurt = t.people.filter((p) => p !== duy && p.f >= 6).slice(0, 2);
  for (const p of hurt) { p.state = 'bitten'; p.turnAt = 9999; p.hidden = false; }
  t.trust = 100; // nobody refuses
  order(g, 'p_check'); const seen = new Set(), floors = new Set();
  for (let i = 0; i < 200 && t.jobs.length; i++) {
    g.advance(0.5); floors.add(duy.f);
    for (const id of t.jobs[0]?.seen ?? []) if (!seen.has(id)) { seen.add(id); const q = t.people.find((p) => p.id === id); assert.ok(Math.abs(q.f - duy.f) + Math.abs(q.x - duy.x) < 1.2, 'seen from afar'); }
  }
  assert.ok(seen.size > 8 && floors.size > 2, `${seen.size} people on ${floors.size} floors`);
  assert.ok(hurt.every((p) => p.quarantined));
});

test('everything takes far longer alone than with a team', () => {
  for (const id of ['p_bar', 'p_check']) {
    const time = (n) => { let sum = 0; for (const s of [1, 2, 3]) { const g = calm(s, n); order(g, id); sum += finished(g); } return sum / 3; };
    const alone = time(0), four = time(4); assert.ok(alone > four * 1.8, `${id}: alone ${alone.toFixed(0)}, with four ${four.toFixed(0)}`);
  }
});

test('Duy talks neighbours into the team, and they come along to build', () => {
  const g = calm(5, 0), t = g.other; order(g, 'p_team'); finished(g);
  const n = t.people.filter((p) => p.team).length; assert.ok(n >= 1, 'nobody joined');
  order(g, 'p_bar'); const f = S.line(t); let most = 0;
  for (let i = 0; i < 60 && t.jobs.length; i++) { g.advance(0.5); most = Math.max(most, t.people.filter((p) => p.work && p.f === f).length); }
  assert.equal(most, n + 1); assert.ok(t.barrier[f] > 20);
});

test('a new word interrupts a job, which is picked up again afterwards', () => {
  const g = calm(5, 0), t = g.other; order(g, 'p_bar'); g.advance(6); const wall = t.jobs[0]; order(g, 'p_team');
  assert.equal(t.jobs[0].kind, 'recruit'); assert.equal(t.jobs[1], wall);
  for (let i = 0; i < 100 && t.jobs[0] !== wall; i++) g.advance(0.5);
  assert.equal(t.jobs[0], wall); assert.ok(g.pending.phone.length || g.phone);
});
