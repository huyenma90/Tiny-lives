import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../js/sim.js';
import { makeRng } from '../js/rng.js';
import { Motion, personGoal, zombieGoal, wx, doorZ, COL, FL, HALF } from '../js/motion.js';

const FPS = 30, MIN_PER_SEC = 1 / 4;

/** Plays the opposite tower for `minutes` and hands every body to `see` on every frame. */
function watch(seed, minutes, see) {
  const rng = makeRng(seed), t = S.makeTower(rng, 'other', [], 39, 6), motion = new Motion();
  t.barrier[4] = 60; t.trust = 60;
  let now = S.START, due = 0;
  for (let frame = 0; now < S.START + minutes; frame++) {
    due += MIN_PER_SEC / FPS;
    if (due >= S.STEP) { due -= S.STEP; now += S.STEP; S.stepTower(t, rng, now); }
    const ctx = { ranks: new Map(), at: (id) => motion.get(id) }, dt = 1 / FPS;
    const put = (b, goal, zombie) => { const was = motion.get(b.id), last = was && { ...was }; see(last, motion.step(b.id, b.look, goal, dt, b.was), { b, goal, zombie, frame, t }); };
    for (const p of t.people) if (S.alive(p)) put(p, personGoal(p, ctx, t.barrier[p.f] > 0), false);
    for (const z of t.zombies) put(z, zombieGoal(z, ctx, z.type === 'runner' ? 2.2 : Math.max(0.4, S.ZOMBIE_TYPES[z.type].speed * S.hunger(now) * COL * 0.28)), true);
    motion.sweep();
  }
}

test('nobody in the opposite tower jumps, leaves the building or walks through a wall', () => {
  let steps = 0, stairs = 0;
  for (const seed of [1, 2, 3]) watch(seed, 200, (a, b) => {
    assert.ok(Math.abs(b.x) < HALF - 0.3 && b.z < -0.15 && b.z > -5.7, `outside at ${b.x.toFixed(2)},${b.z.toFixed(2)}`);
    if (!a || Math.abs(a.f - b.f) > 0.5) return; // new here, or carried up by a rescue
    const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); steps++;
    assert.ok(d < 0.25, `jumped ${d.toFixed(2)} m`);
    if (Math.abs(b.f - Math.round(b.f)) > 0.01) { stairs++; return; }
    for (const c of [2, 4, 5, 7]) if ((a.x - wx(c)) * (b.x - wx(c)) < 0) assert.ok(Math.abs(b.z - doorZ(c)) < 0.35, `through the wall at column ${c}, z ${b.z.toFixed(2)}`);
  });
  assert.ok(steps > 1e5 && stairs > 1000, `${steps} steps, ${stairs} on stairs`);
});

test('walks are steady, not stop and go', () => {
  const starts = new Map(), frames = new Map();
  watch(5, 120, (a, b, { b: who }) => { if (!a) return; frames.set(who.id, (frames.get(who.id) ?? 0) + 1); if (!a.moving && b.moving) starts.set(who.id, (starts.get(who.id) ?? 0) + 1); });
  let n = 0, secs = 0; for (const v of starts.values()) n += v; for (const v of frames.values()) secs += v / FPS;
  assert.ok(n / (secs / 60) < 4, `${(n / (secs / 60)).toFixed(1)} starts a minute`);
});

test('walking clips say how fast they travel, so they can be played on the spot', () => {
  const { clips } = JSON.parse(readFileSync(new URL('../assets/people/clips.json', import.meta.url)));
  for (const k of ['walk', 'walkf', 'run', 'hurt', 'zwalk', 'zwalk2', 'zrun']) assert.ok(clips[k].speed > 0.5, k);
  assert.ok(FL > 3);
});
