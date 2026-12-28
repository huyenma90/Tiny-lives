import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../js/sim.js';
import { Game } from '../js/game.js';
import { intro, BREAK } from '../js/intro.js';
import { makeRng } from '../js/rng.js';
import { Motion, personGoal, zombieGoal, clipOf, fear, hungerFor, paceOf, Routine, hosted, GAITS, wx, doorZ, FL, HALF, DEEP } from '../js/motion.js';

const FPS = 30, MIN_PER_SEC = 1 / 4;

/** Plays the opposite tower for `minutes` and hands every body to `see` on every frame. */
function watch(seed, minutes, see, all) {
  const rng = makeRng(seed), t = S.makeTower(rng, 'other', [], 39, 6), motion = new Motion();
  t.barrier[4] = 60; t.trust = 60;
  let now = S.START, due = 0;
  for (let frame = 0; now < S.START + minutes; frame++) {
    due += MIN_PER_SEC / FPS;
    if (due >= S.STEP) { due -= S.STEP; now += S.STEP; S.stepTower(t, rng, now); }
    const ctx = { ranks: new Map(), at: (id) => motion.get(id), wall: (f) => t.barrier[f] > 0 }, last = new Map([...motion.all].map(([id, p]) => [id, { ...p }]));
    const acts = new Map(), undead = t.zombies.map((z) => motion.get(z.id)), living = t.people.map((p) => motion.get(p.id)), goals = new Map();
    for (const p of t.people) if (S.alive(p)) { const g = personGoal(p, ctx); acts.set(p.id, fear(motion.get(p.id), g, p.act, undead, living)); goals.set(p.id, g); motion.step(p.id, p.look, g, 1 / FPS); }
    for (const z of t.zombies) motion.step(z.id, z.look, zombieGoal(z, ctx, paceOf(z, now)), 1 / FPS, z.was);
    motion.crowd(1 / FPS);
    for (const [id, p] of motion.all) see(last.get(id), p, id);
    all?.([...motion.all.values()], t, acts);
  }
}

test('nobody in the opposite tower jumps, leaves the building or walks through a wall', () => {
  let steps = 0, stairs = 0;
  for (const seed of [1, 2, 3]) watch(seed, 200, (a, b) => {
    assert.ok(Math.abs(b.X) < HALF - 0.3 && b.Z < -0.15 && b.Z > 0.35 - DEEP, `outside at ${b.X.toFixed(2)},${b.Z.toFixed(2)}`);
    if (!a || Math.abs(a.f - b.f) > 0.5) return; // new here, or carried up by a rescue
    const d = Math.hypot(a.X - b.X, a.y - b.y, a.Z - b.Z); steps++;
    assert.ok(d < 0.25, `jumped ${d.toFixed(2)} m`);
    if (Math.abs(b.f - Math.round(b.f)) > 0.01) { stairs++; return; }
    for (const c of [2, 4, 5, 7]) if ((a.X - wx(c)) * (b.X - wx(c)) < 0) assert.ok(Math.abs(b.Z - doorZ(c)) < 0.45, `through the wall at column ${c}, z ${b.Z.toFixed(2)}`);
  });
  assert.ok(steps > 1e5 && stairs > 1000, `${steps} steps, ${stairs} on stairs`);
});

test('legs walk exactly when a body travels, for every action there is', () => {
  const acts = ['idle', 'look', 'talk', 'walk', 'run', 'build', 'fight', 'wave', 'phone', 'cower', 'shamble', 'bash', 'attack', 'climb', 'stare'];
  for (const act of acts) for (const zombie of [false, true]) for (const type of ['walker', 'runner', 'brute', 'screamer']) for (const sick of [false, true]) for (const v of [0.4, 1.2, 2.4]) for (const id of [1, 2, 3]) for (const moving of [false, true]) {
    const clip = clipOf({ id, zombie, type, sick, v, woman: false, clip: null }, act, moving);
    assert.equal(GAITS.includes(clip), moving, `${zombie ? type : 'person'} ${act} ${moving ? 'moving' : 'still'} plays ${clip}`);
  }
});

test('nobody charges at the window', () => {
  watch(4, 200, (a, b) => { if (b.going && b.speed > 0.3 && b.yaw !== null && Math.cos(b.yaw) > 0.7) assert.ok(b.Z < -0.7, `heading for the glass at z ${b.Z.toFixed(2)}`); });
});

test('bodies are solid: almost nobody overlaps, and never for long', () => {
  let pairs = 0, frames = 0, deep = 0, longest = 0, worst = ''; const since = new Map();
  for (const seed of [6, 7]) { since.clear(); watch(seed, 200, () => {}, (all) => {
    frames += all.length;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], key = `${a.id},${b.id}`; if (Math.abs(a.y - b.y) > 1.2) continue;
      const d = Math.hypot(a.X - b.X, a.Z - b.Z); if (d < 0.5) pairs++;
      if (d < 0.35) { deep++; const n = (since.get(key) ?? 0) + 1; since.set(key, n); if (n / FPS > longest) { longest = n / FPS; worst = [a, b].map((p) => `${p.f.toFixed(2)}/${p.col.toFixed(2)}${p.moving ? ' moving' : ''}`).join(' and '); } } else since.delete(key);
    }
  }); }
  console.log(`overlap: ${(pairs / frames * 100).toFixed(2)}% touching, ${(deep / frames * 100).toFixed(2)}% deep, longest ${longest.toFixed(1)} s at ${worst}`);
  assert.ok(deep / frames < 0.004 && longest < 4);
});

test('people and zombies never ignore each other face to face', () => {
  let met = 0, calm = 0;
  for (const seed of [6, 7, 8]) watch(seed, 200, () => {}, (all, t, acts) => {
    const at = new Map(all.map((p) => [p.id, p])), people = t.people.filter(S.alive).map((p) => at.get(p.id));
    for (const z of t.zombies) { if (z.act === 'stare') continue; const m = at.get(z.id);
      const p = people.find((q) => Math.abs(q.y - m.y) < 0.6 && [2, 4, 5, 7].every((c) => (q.col - c) * (m.col - c) > 0) && Math.hypot(q.X - m.X, q.Z - m.Z) < 1.2); if (!p) continue;
      met++; if (!['attack', 'bash'].includes(hungerFor(m, {}, z.act, people)) || !(p.going || ['fight', 'cower'].includes(acts.get(p.id)))) calm++; }
  });
  console.log(`meetings: ${met} frames, ignored ${(calm / met * 100).toFixed(2)}%`);
  assert.ok(met > 500 && calm / met < 0.02);
});

test('walks are steady, not stop and go', () => {
  const starts = new Map(), frames = new Map();
  watch(5, 120, (a, b, id) => { if (!a) return; frames.set(id, (frames.get(id) ?? 0) + 1); if (!a.going && b.going) starts.set(id, (starts.get(id) ?? 0) + 1); });
  let n = 0, secs = 0; for (const v of starts.values()) n += v; for (const v of frames.values()) secs += v / FPS;
  assert.ok(n / (secs / 60) < 4, `${(n / (secs / 60)).toFixed(1)} starts a minute`);
});

test('walking clips say how fast they travel, so they can be played on the spot', () => {
  const { clips } = JSON.parse(readFileSync(new URL('../assets/people/clips.json', import.meta.url)));
  for (const k of ['walk', 'walkf', 'run', 'hurt', 'zwalk', 'zwalk2', 'zrun']) assert.ok(clips[k].speed > 0.5, k);
  assert.ok(FL > 3);
});

test('every clip in use faces the way its body faces', () => {
  const file = (n) => readFileSync(new URL(`../assets/people/${n}`, import.meta.url)), { bones, clips } = JSON.parse(file('clips.json'));
  const data = new Int16Array(new Uint8Array(file('clips.bin')).buffer), size = bones.length * 4 + 3, at = 3 + bones.indexOf('Bip01') * 4;
  const turn = (i) => { const [x, y, z, w] = data.subarray(i * size + at, i * size + at + 4); return [x, y, z, w].map((v) => v / 32767); };
  const used = new Set();
  for (const zombie of [false, true]) for (const type of ['walker', 'runner']) for (const woman of [false, true]) for (const sick of [false, true]) for (const id of [1, 2, 3]) for (const moving of [false, true]) for (const v of [1, 2.5])
    for (const act of ['reach', 'feed', 'idle', 'talk', 'build', 'fight', 'wave', 'phone', 'cower', 'bash', 'attack', 'look', 'window', 'text', 'listen', 'nervous', 'think', 'chat']) used.add(clipOf({ id, zombie, type, woman, sick, v, clip: null }, act, moving));
  const heading = ([x, y, z, w], [a, b, c, d]) => { // turn about the vertical between a pose and the plain standing one
    const q = [-w * a + x * d - y * c + z * b, -w * b + y * d - z * a + x * c, -w * c + z * d - x * b + y * a, w * d + x * a + y * b + z * c];
    return Math.abs(Math.atan2(2 * (q[0] * q[2] + q[3] * q[1]), 1 - 2 * (q[0] ** 2 + q[1] ** 2))) * 57.3;
  };
  const rest = turn(clips.idle.offset / size);
  for (const k of used) for (let i = 0; i < clips[k].frames; i++) { const h = heading(turn(clips[k].offset / size + i), rest); assert.ok(h < 40, `${k} turns ${h.toFixed(0)} degrees away`); }
});

test('zombies on the landing go for the people next door', () => {
  const rng = makeRng(3), t = S.makeTower(rng, 'other', [], 0, 0); t.inflow = 0;
  const p = S.makePerson(rng, 2, 1); p.x = 3; t.people.push(p); for (let i = 0; i < 3; i++) t.zombies.push(S.makeZombie(rng, 2, 4.5));
  const seen = new Set(); let inside = 0;
  for (let now = S.START; now < S.START + 40 && S.alive(p) && p.state === 'ok'; now += S.STEP) {
    p.x = 3; S.stepTower(t, rng, now);
    for (const z of t.zombies) { seen.add(z.act); if (z.x < 4 && t.doors[2][1] > 0) assert.fail('walked through a shut door'); if (z.act === 'bash') assert.ok(z.x > 4, 'bashes the door from inside'); if (z.x < 4) inside++; }
  }
  assert.ok(seen.has('bash') && seen.has('attack') && inside > 0, [...seen].join());
});

test('Duy waves now and then and otherwise gets on with things', () => {
  const t = S.makeTower(makeRng(3), 'other', [], 0, 0), p = S.makePerson(makeRng(3), 7, 1, { key: 'duy' }), motion = new Motion(), r = new Routine(), took = {}; let walked = 0, longest = 0, run = 0;
  t.people.push(p);
  for (let i = 0; i < 600 * FPS; i++) { // ten minutes, raising the binoculars every ten seconds
    const g = personGoal(p, { ranks: new Map(), at: () => null }), act = r.apply(1 / FPS, motion.get(p.id), p, g, 'idle', [], { watched: i % (10 * FPS) < 5 * FPS });
    const m = motion.step(p.id, p.look, g, 1 / FPS); motion.crowd(1 / FPS);
    took[act] = (took[act] ?? 0) + 1; if (m.going) walked++; run = act === 'wave' ? run + 1 : 0; longest = Math.max(longest, run);
    assert.ok(m.col > 2 && m.col < 4, `left the flat, column ${m.col}`);
  }
  assert.ok(took.wave > 0 && took.wave < 600 * FPS * 0.07, `waves for ${took.wave / FPS} s`); assert.ok(longest < 4.5 * FPS);
  for (const k of ['window', 'text', 'listen', 'nervous', 'think']) assert.ok(took[k] > 20 * FPS, `${k}: ${took[k]}`);
  assert.ok(walked > 20 * FPS, `walked ${walked / FPS} s`);
  r.next(1, { danger: true }); assert.ok(['listen', 'nervous'].includes(r.next(1, { danger: true, watched: true })));
  assert.equal(r.next(1, { calling: true }), 'phone');
});

test('a team on an errand is drawn where the rules say, without jumps or anyone walking through walls', () => {
  for (const id of ['p_check', 'p_bar', 'p_team']) {
    const g = new Game(4), t = g.other, motion = new Motion(); t.zombies = []; t.inflow = 0; t.trust = 60; g.nextPhone = Infinity; let lag = 0, n = 0, late = 0;
    t.people.filter((p) => p.key !== 'duy' && p.f > 5).slice(0, 3).forEach((p) => { p.team = true; });
    g.callFriend(); g.choose(g.talk.choices.findIndex((c) => c.id === id)); g.talk = null;
    for (let frame = 0, due = 0; frame < 120 * FPS && t.jobs.length; frame++) {
      due += MIN_PER_SEC / FPS; if (due >= S.STEP) { due -= S.STEP; g.advance(S.STEP); }
      const ctx = { ranks: new Map(), at: (i) => motion.get(i), wall: (f) => t.barrier[f] > 0 }, last = new Map([...motion.all].map(([i, p]) => [i, { ...p }]));
      for (const p of t.people) if (S.alive(p)) motion.step(p.id, p.look, personGoal(p, ctx), 1 / FPS);
      motion.crowd(1 / FPS);
      for (const p of t.people.filter((q) => q.work)) {
        const a = last.get(p.id), b = motion.get(p.id); if (!a) continue;
        assert.ok(Math.hypot(a.X - b.X, a.y - b.y, a.Z - b.Z) < 0.25, `${id}: jumped`); assert.ok(b.Z < -0.15 && b.Z > 0.35 - DEEP);
        const off = Math.abs(b.f - p.f - (p.work.dir ?? 0) * p.moveT / S.CLIMB); n++; lag += off; if (p.act !== 'go' && p.act !== 'build' && off > 0.3) late++;
      }
    }
    assert.ok(n > 1000 && lag / n < 0.4, `${id}: ${(lag / n).toFixed(2)} floors behind`); assert.ok(late / n < 0.1, `${id}: at work before arriving ${(late / n * 100).toFixed(0)}%`);
  }
});

test('Duy never talks to thin air: there is always somebody a step away who came to talk', () => {
  const t = S.makeTower(makeRng(3), 'other', [], 0, 0), duy = S.makePerson(makeRng(3), 7, 1, { key: 'duy' }), pal = S.makePerson(makeRng(8), 7, 1), motion = new Motion(), r = new Routine(); let chats = 0;
  duy.x = 2.4; pal.x = 3.9; t.people.push(duy, pal);
  for (let i = 0; i < 400 * FPS; i++) {
    const ctx = { ranks: new Map(), at: (id) => motion.get(id) }, acts = {};
    if (i % (60 * FPS) === 0) pal.x = 2.3 + (i / FPS % 7) * 0.2; // the neighbour moves about between talks
    for (const p of t.people) {
      const m = motion.get(p.id), g = personGoal(p, ctx); let act = 'idle'; if (m) { m.calm = true; act = hosted(m, g, act); }
      if (p === duy) act = r.apply(1 / FPS, m, p, g, act, [motion.get(pal.id)].filter(Boolean), {});
      acts[p.key ?? 'pal'] = act; motion.step(p.id, p.look, g, 1 / FPS);
    }
    motion.crowd(1 / FPS); if (acts.duy !== 'chat') continue;
    const a = motion.get(duy.id), b = motion.get(pal.id); chats++;
    assert.ok(Math.hypot(a.X - b.X, a.Z - b.Z) < 1.8, 'too far apart'); assert.ok(!b.going, 'the other one is walking off');
    assert.ok(Math.min(a.col, b.col) > 3 && Math.max(a.col, b.col) < 3.8, `behind a pillar at ${a.col.toFixed(2)} and ${b.col.toFixed(2)}`);
  }
  assert.ok(chats > 20 * FPS, `${chats} frames of talk`);
});

test('the guard is on stage from the start, fights back and goes down under the pack', () => {
  const near = (c) => { const g = c.find((a) => a.guard); return c.filter((a) => a.zombie && Math.hypot(a.x - g.x, a.z - g.z) < 1.6).length; };
  assert.equal(intro(0).filter((a) => a.guard).length, 1); assert.equal(near(intro(0)), 0);
  assert.equal(intro(BREAK + 1).find((a) => a.guard).act, 'fight'); assert.equal(intro(BREAK).find((a) => a.guard).fall, 0);
  const end = intro(60); assert.equal(end.find((a) => a.guard).fall, 1); assert.ok(near(end) >= 2); assert.ok(end.every((a) => !a.moving));
  for (let t = 0, last = null; t < 25; t += 1 / 30) { const c = intro(t); if (last) c.forEach((a, i) => assert.ok(Math.hypot(a.x - last[i].x, a.z - last[i].z) < 0.1, 'jumped')); last = c; }
});
