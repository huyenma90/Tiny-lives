// What the rain is heard on: water, sand or earth, and only from close by.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildMap, coast, HQ } from '../js/sim/map.js';
import { rainfall, GROUNDS, CLOSE, FAR } from '../js/rainfall.js';
import { Sound, RAIN } from '../js/audio.js';
import { CREDITS } from '../js/credits.js';

const map = buildMap(1944), from = (x, z, d) => { const at = { x, z }, y = Math.max(0, map.height(x, z)); return [{ x: x - d * 0.8, y: y + d * 0.6, z }, at]; };
const hear = (x, z, d) => rainfall(map, ...from(x, z, d)), most = (q) => GROUNDS.reduce((a, b) => (q[b] > q[a] ? b : a));

test('close to the water, the sand and the earth each has its own rain', () => {
  for (const z of [-120, -40, 0, 60, 130]) { assert.equal(most(hear(170, z, 9)), 'sea', `sea ${z}`); assert.equal(most(hear(coast(z) + 45, z, 9)), 'sand', `sand ${z}`); assert.equal(most(hear(-150, z, 9)), 'soil', `soil ${z}`); }
  assert.ok(hear(170, 0, 9).sea > 0.99 && hear(-150, 0, 9).soil > 0.99, 'and nothing else is mixed in');
});

test('along the edge of the water both are heard, and the shares always make one whole', () => {
  let x = 60; while (map.height(x, 0) > 0) x++; const q = hear(x, 0, 20); assert.ok(q.sea > 0.15 && q.sand > 0.15, JSON.stringify(q));
  for (let i = -300; i < 240; i += 9) { const s = hear(i, 20, 30); assert.ok(Math.abs(s.sea + s.sand + s.soil - 1) < 1e-9); }
});

test('the nearer the lens the louder, and from high up no single drop is heard', () => {
  const d = [5, 15, 30, 50, 75].map((k) => hear(170, 0, k).near); for (let i = 1; i < d.length; i++) assert.ok(d[i] < d[i - 1], d.join()); assert.equal(hear(HQ.x, 0, CLOSE).near, 1); assert.equal(hear(170, 0, FAR + 1).near, 0); assert.equal(hear(-60, 0, 120).near, 0, 'the view a night begins with');
});

/** The dials of a browser's sound: whatever is asked of one is there at once. */
const dial = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } }), open = () => { const s = new Sound(); s.ctx = { currentTime: 0 }; s.sea = { gain: dial() }; s.far = { frequency: dial() }; s.wall = { frequency: dial() }; s.rain = Object.fromEntries(['sky', ...GROUNDS].map((k) => [k, { gain: dial() }])); return s; };
const loud = (s) => Object.fromEntries(Object.entries(s.rain).map(([k, g]) => [k, g.gain.value])), sum = (q) => Math.sqrt(Object.values(q).reduce((a, v) => a + v * v, 0));

test('far off only the sky is heard, and softly; close by the drops are much louder', () => {
  const s = open(); s.mood({ rain: 1, on: hear(-60, 0, 120) }); const far = loud(s); assert.deepEqual([far.sea, far.sand, far.soil], [0, 0, 0]); assert.equal(far.sky, RAIN.sky);
  for (const x of [170, 50, -150]) { s.mood({ rain: 1, on: hear(x, 0, 8) }); assert.ok(sum(loud(s)) > 4 * far.sky, `${x}`); }
});

test('no rain, no sound of it; under a roof it is dull and softer; a film without a place hears the sky', () => {
  const s = open(), on = hear(-150, 0, 6); s.mood({ rain: 0, on }); assert.equal(sum(loud(s)), 0); s.mood({ rain: 1, on }); const out = s.rain.soil.gain.value; assert.equal(s.wall.frequency.value, RAIN.open); s.mood({ rain: 1, on, roof: true }); assert.ok(s.rain.soil.gain.value < 0.6 * out && s.wall.frequency.value < 1000); s.mood({ rain: 1 }); assert.deepEqual(loud(s), { sky: RAIN.sky, sea: 0, sand: 0, soil: 0 });
});

test('all four recordings are there, and whoever recorded the drops is named', () => { for (const k of ['sky', ...GROUNDS]) assert.ok(existsSync(new URL(`../assets/sound/rain-${k}.mp3`, import.meta.url)), k); assert.ok(CREDITS.filter((c) => /^Rain/.test(c[0]) && c[2] === 'CC0').length >= 5); });
