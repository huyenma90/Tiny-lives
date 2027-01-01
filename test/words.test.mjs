// Both languages are complete, and every picture and model the game asks for is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
globalThis.document ??= { documentElement: {} };
const { KEYS, STORY, NAMES, has } = await import('../js/i18n.js');
import { UNITS, STRUCTS, SUPPORT, TECH, MONSTERS, SKIES, BUILD_MENU, HIRE_MENU, NIGHTS } from '../js/sim/data.js';

const root = new URL('..', import.meta.url).pathname, src = (d) => readdirSync(root + d).filter((f) => f.endsWith('.js')).map((f) => readFileSync(`${root}${d}/${f}`, 'utf8')).join('\n');

test('every line exists in Vietnamese and English, with the same blanks to fill', () => {
  for (const [k, v] of Object.entries(KEYS)) { assert.equal(v.length, 2, k); for (const s of v) assert.ok(typeof s === 'string' && s.trim(), k); const b = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join(); assert.equal(b(v[0]), b(v[1]), k); }
  for (const [k, l] of Object.entries(STORY)) l.forEach((p, i) => { assert.equal(p.length, 2, `${k} ${i}`); assert.equal(!p[0], !p[1], `${k} ${i}`); }); assert.ok(NAMES.length >= NIGHTS.length);
});

test('the men call out what they do, never who is speaking', async () => {
  const { LINES, RECORDED } = await import('../js/lines.js'), me = /(?<![\p{L}'])(tôi|tao|tớ|mình|I|I'm|I'll|I've|me|my)(?![\p{L}])/iu;
  for (const [k, l] of Object.entries(LINES)) for (const p of l) { assert.equal(p.length, 2, k); for (const s of p) assert.ok(!me.test(s.replace('một mình', '').replace('Một mình', '')), `${k}: ${s}`); }
  for (const [k, l] of Object.entries(RECORDED)) { assert.ok(LINES[k], k); for (const s of Object.values(l)) assert.ok(!me.test(s), `${k}: ${s}`); }
});

test('everything with a name has one', () => {
  const need = [...Object.keys(UNITS).flatMap((k) => [`u.${k}`, `u.${k}.d`, `q.${k}`]), ...[...BUILD_MENU, 'hq'].map((k) => `s.${k}`), ...BUILD_MENU.map((k) => `s.${k}.d`), ...Object.keys(SUPPORT).flatMap((k) => [`c.${k}`, `c.${k}.d`]), ...Object.keys(TECH).flatMap((k) => [`t.${k}`, `t.${k}.d`]), ...Object.keys(MONSTERS).flatMap((k) => [`k.${k}`, `k.${k}.d`, `k.${k}.w`]), ...Object.keys(SKIES).map((k) => `sky.${k}`)]; assert.deepEqual(need.filter((k) => !has(k)), []);
});

test('no line is asked for that was never written', () => {
  const used = new Set([...(src('js') + src('js/view')).matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1])); assert.ok(used.size > 40); assert.deepEqual([...used].filter((k) => !has(k)), []);
});

test('icons for everything on sale and every creature', () => {
  const need = [...HIRE_MENU, ...BUILD_MENU, ...Object.keys(SUPPORT), ...Object.keys(MONSTERS).filter((k) => !MONSTERS[k].limb).map((k) => `k-${k}`)]; assert.deepEqual(need.filter((k) => !existsSync(`${root}assets/icons/${k}.webp`)), []);
});
test('every creature has had its feet put on the ground', () => {
  const head = (id) => { const b = readFileSync(`${root}assets/models/${id}.bin`), n = b.readUInt32LE(0); return JSON.parse(b.subarray(4, 4 + n).toString()); };
  const looks = new Set(Object.values(MONSTERS).filter((m) => !m.burrow).flatMap((m) => m.look)); assert.deepEqual([...looks, 'soldier'].filter((id) => !head(id).planted), [], 'run tools/bake/plant.mjs on these');
});
void STRUCTS;
