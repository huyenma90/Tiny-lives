// The unit on paper: who stands on the last page, whom the list shows after the film, and how the dead are spoken of in both languages.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs';
globalThis.document ??= { documentElement: {}, getElementById: () => null, createElement: () => ({}) }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { setLang, has } = await import('../js/i18n.js'), { called, culprit, fate, service, spot, survivors, unit } = await import('../js/muster.js');
import { Sim } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js'; import { MONSTERS, UNITS } from '../js/sim/data.js'; import { VETERAN, line } from '../js/sim/roster.js';
const map = buildMap(1944), make = (o = {}) => new Sim({ plain: true, map, ...o });

test('the last page has those who stood when the last bomb had fallen, and those who lay wounded before the first', () => {
  const s = make({ who: 4 }); s.night = 19; const late = s._soldier('smg', -90, 0), M = s.soldiers, hurt = [M[1]], men = [...M.filter((m) => m !== M[1]), M[1]].map(line), up = [M[0], M[3], late, { name: 'Somebody New' }], L = survivors(men, up, hurt);
  assert.deepEqual(new Set(L.map((m) => m[0])), new Set([M[0], M[1], M[3], late].map((m) => m.name)), 'nobody who came for the picture only'); assert.deepEqual(L.at(-1), [late.name, 0], 'whoever came last stands last'); assert.ok(L.slice(0, 3).every((m) => m[1] === 1)); assert.equal(survivors(men).length, men.length, 'while it is not known yet, all of them'); assert.deepEqual(survivors(men, [], []), []);
});
test('after the film the list still shows the army of the morning', () => {
  const s = make({ who: 4 }), n = s.soldiers.length; s.night = 19; s.phase = 'won'; const kept = { men: s.soldiers.map(line) }, old = s.soldiers[0].name; assert.equal(unit(s, kept).men.length, n); s.bombed = true; s.soldiers.length = 2; assert.equal(unit(s, kept).men.length, n); assert.equal(unit(s).men.length, 2); assert.equal(unit(s, kept).night, 20); assert.ok(unit(s, kept).men.some((m) => m.name === old)); s.total.lost = 7; assert.equal(unit(s).before, 7, 'the dead of an older version have no names');
});
test('every end a man can come to has words, in both languages', () => {
  for (const l of ['vi', 'en']) { setLang(l); for (const k of Object.keys(MONSTERS).filter((q) => !MONSTERS[q].limb)) for (const how of ['slain', 'bled']) { const w = fate({ how, foe: k }); assert.ok(w.includes(culprit(k)) && !/[{}]|undefined/.test(w), w); } for (const how of ['slain', 'bled', 'eaten', 'turned']) for (const foe of ['own', null]) assert.ok(!/[{}]/.test(fate({ how, foe }))); } setLang('vi'); assert.equal(culprit('hound'), 'con chó biển'); assert.equal(culprit('crawler'), 'kẻ bò'); setLang('en'); assert.equal(culprit('hound'), 'a sea hound'); setLang('vi');
  for (const [k, u] of Object.entries(UNITS)) if (!u.vehicle) assert.ok(has(`u1.${k}`), k);
});
test('an old hand is called one', () => { const m = { name: 'Hans Keller', since: 0, kills: 3 }; assert.equal(called(m, VETERAN - 1), 'Hans Keller'); assert.equal(called(m, VETERAN), 'Cựu binh Hans Keller'); assert.equal(called({ ...m, rank: 2 }, VETERAN), 'Hạ sĩ Hans Keller'); assert.equal(service(m, 0), 'Binh nhì. Mới tới'); assert.equal(service(m, 2), 'Binh nhì. Đã qua 2 đêm'); assert.equal(service(m, 9), 'Binh nhì. Cựu binh, đã qua 9 đêm'); assert.equal(service({ ...m, since: -10, kills: 40 }, 9), 'Binh nhì. Cựu binh, ở đây từ lâu'); });
test('the names are typed onto the sheet in the photograph, not beside it', () => { assert.ok(existsSync(new URL('../assets/clues/last-open.webp', import.meta.url))); let y = 0; for (let i = 0; i < 14; i++) { const [a, b] = spot(0.1, (340 + i * 92) / 1000), [c, d] = spot(0.9, (340 + i * 92) / 1000); assert.ok(a > 60 && c < 740 && b > y && b < 790 && Math.abs(d - b) < 45, `${i}: ${a},${b} ${c},${d}`); y = b; } });
