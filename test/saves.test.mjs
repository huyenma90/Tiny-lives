// Three places for a campaign: what was kept before there were three is still there, and none of them touches another.
import test from 'node:test'; import assert from 'node:assert/strict'; import { SLOTS, all, load, keep, erase, latest } from '../js/saves.js'; import { Sim } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js';
const fresh = (o = {}) => { const m = new Map(Object.entries(o)); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) }; return m; }, old = { v: 2, night: 6, gold: 900, merit: 3, men: [], structs: [], cars: [] };
test('a campaign from before there were slots is found in the first, unchanged, and the others are empty', () => {
  const was = JSON.stringify(old), m = fresh({ 'tiny-lives-normandy': was }); assert.equal(SLOTS, 3); assert.deepEqual(all(), [old, null, null]); assert.equal(latest(undefined), 0); assert.equal(m.get('tiny-lives-normandy'), was, 'looking at it does not write');
});
test('each slot keeps its own campaign, and erasing one leaves the others', () => {
  const m = fresh({ 'tiny-lives-normandy': JSON.stringify(old) }); keep(1, { ...old, night: 2 }, 5); keep(2, { ...old, night: 9 }, 7); assert.deepEqual(all().map((s) => [s.night, s.at]), [[6, undefined], [2, 5], [9, 7]]); assert.equal(m.size, 3); erase(1); assert.deepEqual(all().map((s) => s?.night), [6, undefined, 9]);
});
test('it goes on with the slot played last, or else with the one saved last', () => {
  fresh(); assert.equal(latest(2), 0, 'nothing is kept: the first'); keep(1, old, 50); keep(2, old, 20); assert.equal(latest(2), 2); assert.equal(latest(0), 1, 'that one is empty'); for (const odd of [undefined, null, 9, -1, 'x']) assert.equal(latest(odd), 1); fresh({ 'tiny-lives-normandy': JSON.stringify(old) }); assert.equal(latest(1), 0, 'an old one has no time and is found all the same');
});
test('what cannot be read counts as empty, and without any storage the game goes on', () => {
  fresh({ 'tiny-lives-normandy': '{broken', 'tiny-lives-normandy-2': '{"v":99}' }); assert.deepEqual(all(), [null, null, null]); globalThis.localStorage = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } }; keep(0, old); erase(0); assert.equal(load(0), null); assert.equal(latest(0), 0);
});
test('a battle picked up from a slot is the one that was put there', () => {
  fresh(); const map = buildMap(1944), a = new Sim({ map }); a.gold = 1234; keep(2, a.save()); const b = new Sim({ map, save: load(2) }); assert.equal(b.gold, 1234); assert.deepEqual(b.save(), a.save(), 'the time it was kept at does not get into the battle');
});
