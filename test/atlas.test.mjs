// The map of Europe before the prologue: it says and shows the same in both languages, asks for nothing that is not there, and always comes to an end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.document ??= { documentElement: {} };
const { STORY, setLang } = await import('../js/i18n.js');
const { ARROWS, ASKED, FRONT, MapFilm, NAMES, NOTES, SHOTS, TOWNS, TROOPS, WALL, place, when } = await import('../js/atlas.js');

const root = new URL('..', import.meta.url).pathname, bin = readFileSync(`${root}assets/atlas/europe.bin`), head = JSON.parse(bin.subarray(8, 8 + bin.readUInt32LE(4))), LANDS = new Set(head.parts.map((p) => p[0])), acts = SHOTS.flatMap((s, i) => s.on.map(([w, what, ...v]) => ({ i, s, w, what, v })));
/** A map that only notes what it is told, and a narrator with lines of a given length (or none). */
const fake = (secs) => { const did = [], said = [], told = [], tunes = []; return { did, said, told, tunes, atlas: new Proxy({}, { get: (_, k) => (...v) => { did.push([k, ...v]); } }), game: { ui: { story: () => (l) => said.push(l) }, sound: { canTell: () => !!secs, length: () => secs, tell: (l, f, i) => told.push([f, i]), quiet() {}, music: (k) => tunes.push([k, did.filter((d) => d[0] === 'leave').length]) }, stage: {} } }; };

test('every line of the map is spoken once, in order, and its voice is there in both languages', () => {
  assert.deepEqual(SHOTS.filter((s) => s.s !== undefined).map((s) => s.s), STORY.map.map((_, i) => i));
  for (const lang of ['vi', 'en']) { const b = readFileSync(`${root}assets/voice/story-${lang}.bin`), idx = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))); STORY.map.forEach((l, i) => { const c = idx.map?.[i], n = l[lang === 'vi' ? 0 : 1].length; assert.ok(c && c[2] > n / 28 && c[2] < n / 6, `${lang} ${i}`); }); for (const f of ['pro', 'end', 'win', 'tut']) assert.ok(idx[f], `${lang} ${f}`); }
});

test('whatever waits for a word finds it, in both languages', () => {
  for (const { i, s, w } of acts) if (Array.isArray(w)) [0, 1].forEach((l) => assert.notEqual(when(STORY.map[s.s][l], w[l], l ? 'en' : 'vi'), null, `${i}: ${w[l]}`));
});

test('the film asks only for arrows, strips and countries that exist, and uses all of them', () => {
  const used = { arrow: new Set(), note: new Set(), ask: new Set() };
  for (const { i, what, v } of acts) { if (used[what]) used[what].add(v[0]); if (what === 'paint') for (const k of [v[0]].flat()) assert.ok(LANDS.has(k), `${i}: ${k}`); if (what === 'clock') assert.ok(v[1] < (v[0] === 'west' ? FRONT.west.length : FRONT.east.length + 1), `${i}: ${v}`); if (what === 'look' && v[0].ride) assert.ok(ARROWS[v[0].ride]); if (what === 'clear') { for (const k of v[0] || []) assert.ok(ARROWS[k], `${i}: ${k}`); for (const k of v[1] || []) assert.ok(NOTES[k] || ASKED[k] || ['wall', 'troops'].includes(k), `${i}: ${k}`); } }
  for (const [k, all] of [['arrow', ARROWS], ['note', NOTES], ['ask', ASKED]]) assert.deepEqual([...used[k]].sort(), Object.keys(all).sort(), k); for (const n of [...NAMES, ...TOWNS]) if (n.on) assert.ok(LANDS.has(n.on), n.on);
});

test('everything lies on the sheet', () => {
  const [x0, y0, x1, y1] = head.sheet.map((v) => v / 100), on = (p, m = 0) => { const [x, y] = place(p); return x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m; };
  for (const [k, a] of Object.entries(ARROWS)) assert.ok(a.p.slice(1).every((p) => on(p)), k); for (const n of [...NAMES, ...TOWNS, ...Object.values(NOTES)]) assert.ok(on(n.at), JSON.stringify(n.t)); for (const p of [...WALL, ...TROOPS, ...Object.values(ASKED)]) assert.ok(on(p), String(p));
  const [x, y] = place([15, 52]); assert.ok(Math.hypot(x, y) < 1e-6); const [a, b] = [place([-0.37, 49.18]), place([2.35, 48.86])]; assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) * 100 - 203) < 4, 'Caen to Paris is 203 km');
});

test('the arrows begin where the war was: Germany strikes until 1942, then only its enemies do', () => {
  const at = acts.filter((a) => a.what === 'arrow').map((a) => [a.i, ARROWS[a.v[0]].of || 'de']); assert.ok(at.filter(([i]) => i < 6).every(([i, o]) => o === 'de' || (o === 'su' && i === 1))); assert.ok(at.filter(([i]) => i > 6).every(([, o]) => o === 'al')); assert.ok(at.some(([i, o]) => i === 6 && o === 'su'));
});

for (const [name, secs] of [['with the narrator', 6], ['without sound', 0]]) for (const lang of ['vi', 'en']) test(`the film runs from beginning to end ${name} (${lang})`, () => {
  setLang(lang); const f = fake(secs); let ends = 0; const film = new MapFilm(f.game, f.atlas, () => ends++); let t = 0; while (!film.done && t < 200) { film.step(1 / 30); t += 1 / 30; }
  assert.equal(ends, 1); assert.ok(t > 40 && t < 130, `${t} s`); assert.deepEqual(f.said.filter(Boolean), STORY.map.map((l) => l[lang === 'vi' ? 0 : 1])); assert.equal(f.told.length, secs ? STORY.map.length : 0); for (const k of ['arrow', 'note', 'ask']) assert.equal(f.did.filter((d) => d[0] === k).length, acts.filter((a) => a.what === k).length, k); setLang('vi');
});

test('it can be left at any moment, and only once', () => {
  for (const n of [0, 40, 700]) { const f = fake(6); let ends = 0; const film = new MapFilm(f.game, f.atlas, () => ends++); for (let i = 0; i < n; i++) film.step(1 / 30); film.stop(); film.stop(); film.step(1); assert.equal(ends, 1); assert.deepEqual(f.tunes.map((q) => q[0]), ['map', null]); assert.equal(f.did.filter((d) => d[0] === 'leave').length, 1); }
});

test('its music begins with it and has begun to fade before the map gives way', () => {
  const f = fake(6), film = new MapFilm(f.game, f.atlas, () => {}); assert.deepEqual(f.tunes, [['map', 0]]); while (!film.done) film.step(1 / 30); assert.deepEqual(f.tunes, [['map', 0], [null, 0], [null, 0]]);
});
