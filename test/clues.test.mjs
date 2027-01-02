// The commander's file: everything in both languages, spread over the twenty nights, and enough on the last morning to answer all three questions.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
globalThis.document ||= { documentElement: {} }; globalThis.document.createElement ||= () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {} });
const { CLUES, ASKS, found } = await import('../js/clues.js'), { NIGHTS, MONSTERS, nightPlan } = await import('../js/sim/data.js'), root = new URL('..', import.meta.url).pathname;
/** Every [vi, en] pair in a find, wherever it stands. */
const pairs = (v, out = []) => { if (Array.isArray(v)) { if (v.length === 2 && v.every((x) => typeof x === 'string') && !/^[\d:./]+$/.test(v[0])) out.push(v); else v.forEach((x) => pairs(x, out)); } else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => k !== 'pics' && pairs(x, out)); return out; };

test('every line of the story is there in Vietnamese and in English', () => {
  for (const c of CLUES) { for (const k of ['title', 'from', 'note']) assert.equal(c[k]?.length, 2, `${c.id}.${k}`); assert.ok(c.lines.length, c.id); for (const l of c.lines) { const p = Array.isArray(l[1]) ? l[1] : l; assert.ok(p.length === 2 && p[0] && p[1] && p[0] !== p[1], `${c.id}: ${l}`); } }
  const all = pairs([CLUES, ASKS]); assert.ok(all.length > 120); for (const [vi, en] of all) { assert.ok(vi.trim() && en.trim()); assert.ok(!/[–—]/.test(vi + en), vi); assert.ok(!/[ạảãấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđ]/i.test(en), `Vietnamese in the English: ${en}`); }
});
test('a find comes on the first morning and on the last, and never two mornings in a row without one', () => {
  const n = CLUES.map((c) => c.n); assert.equal(n[0], 1); assert.equal(n.at(-1), NIGHTS.length); for (let i = 1; i < n.length; i++) assert.ok(n[i] > n[i - 1] && n[i] - n[i - 1] <= 2, `night ${n[i]}`); assert.equal(new Set(CLUES.map((c) => c.id)).size, CLUES.length);
  assert.deepEqual(found(0), []); assert.equal(found(5).length, 5); assert.equal(found(99).length, CLUES.length);
});
test('the three questions are open at first and all answered by the last morning, each answer resting on a find', () => {
  const at = Object.fromEntries(CLUES.map((c) => [c.id, c.n])); assert.equal(ASKS.length, 3); for (const { a } of ASKS) { a.forEach(([id], i) => { assert.ok(at[id], id); if (i) assert.ok(at[id] > at[a[i - 1][0]], id); }); assert.ok(at[a.at(-1)[0]] >= 17, 'the last answer must not come before the turn of the story'); }
});
test('every photograph is there, and none lies about unused', () => {
  const want = new Set(CLUES.flatMap((c) => [...(c.pics || []), ...(c.form ? [c.form] : [])])); for (const p of want) assert.ok(fs.statSync(`${root}assets/clues/${p}.webp`).size > 5000, p); for (const f of fs.readdirSync(`${root}assets/clues`)) assert.ok(want.has(f.replace('.webp', '')), f);
});
test('the order of release on the map is the order in which the creatures really come', () => {
  const { waves } = CLUES.find((c) => c.waves), first = {}; for (let n = 0; n < NIGHTS.length; n++) for (const [k] of nightPlan(n).w) first[k] ??= n + 1;
  for (const [n, , k] of waves) { assert.ok(MONSTERS[k], k); assert.equal(first[k], n, `${k} comes on night ${first[k]}, the map says ${n}`); }
});
test('every find is read out from beginning to end, in both languages, and each report begins with a call to the commander', () => {
  for (const L of ['vi', 'en']) for (const c of CLUES) {
    const b = fs.readFileSync(`${root}assets/voice/finds/${L}-${c.id}.bin`), n = b.readUInt32LE(4), idx = JSON.parse(b.subarray(8, 8 + n))[c.id], want = ['t', ...(c.head ? ['h'] : []), ...c.lines.map((_, i) => String(i)), ...(c.foot ? ['f'] : []), 'n']; assert.equal(b.toString('latin1', 0, 4), 'VOX1'); assert.deepEqual(Object.keys(idx).sort(), want.sort(), `${L} ${c.id}`);
    for (const [k, [at, bytes, secs, lead, said]] of Object.entries(idx)) { assert.ok(8 + n + at + bytes <= b.length && bytes > 3000, `${L} ${c.id} ${k}`); assert.ok(said > 0.4 && lead >= 0 && lead + said <= secs + 0.05, `${L} ${c.id} ${k}`); }
    assert.equal(idx.t[3] > 0.6, c.id !== 'last', `${L} ${c.id}`); assert.ok(b.length < 700e3, `${L} ${c.id}: ${b.length}`);
  }
});
test('a find cannot be skipped before it has been looked at for five seconds', async () => { const { HOLD } = await import('../js/dossier.js'); assert.equal(HOLD, 5); });
test('leaving merit unspent is asked about, unless there is nothing it could buy', async () => {
  const { UI } = await import('../js/ui.js'), { TECH } = await import('../js/sim/data.js'), ask = (merit, dear) => { let went = 0, box = null; UI.prototype.unspent.call({ g: { sound: { ui() {} } }, box: (title, ...kids) => { box = { title, acts: kids.at(-1) }; } }, { merit, canLearn: (k) => (dear ? 'merit' : null) }, () => went++); return { went, box }; };
  assert.ok(Object.keys(TECH).length); assert.equal(ask(0, false).went, 1); assert.equal(ask(1, true).went, 1); const { went, box } = ask(3, false); assert.equal(went, 0); assert.match(box.title, /3/); assert.equal(box.acts.length, 2); assert.equal(box.acts[0][1], undefined); box.acts[1][1]();
});
