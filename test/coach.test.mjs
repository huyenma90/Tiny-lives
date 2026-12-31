// The sergeant's lessons: each has its words, its voice and an end, and none of it touches the campaign.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.document ??= { documentElement: {} };
const { KEYS, STORY } = await import('../js/i18n.js');
const { Coach } = await import('../js/coach.js');
import { Sim, DT } from '../js/sim/sim.js';
import { START, UNITS, STRUCTS, SUPPORT, PREP, nightPlan } from '../js/sim/data.js';

const root = new URL('..', import.meta.url).pathname, L = Coach.LESSONS, src = readFileSync(`${root}js/coach.js`, 'utf8');

test('every lesson has one line to say and a card that tells what to do', () => {
  assert.equal(L.length, STORY.tut.length); assert.deepEqual(L.map((l, i) => l.line ?? i).sort((a, b) => a - b), L.map((_, i) => i), 'each line is said once'); assert.deepEqual([...new Set(L.map((l) => l.id))].length, L.length);
  const said = new Set([...L.map((l) => l.id), ...[...src.matchAll(/say: (?:[^,}]*\? )?'(\w+)'/g)].map((m) => m[1])]); assert.ok(said.size > L.length); for (const k of said) assert.ok(KEYS[`tut.${k}`], k);
});

test('what is done with a finger is told in other words than what is done with a mouse', () => {
  for (const [k, v] of Object.entries(KEYS)) if (k.startsWith('tut.') && !k.endsWith('.t') && /chuột|phím|W A S D|Esc/.test(v[0])) { const w = KEYS[`${k}.t`]; assert.ok(w, `${k} has no words for a phone`); assert.ok(!/chuột|phím|W A S D|Esc/.test(w[0]) && !/click|mouse|key|W A S D|Esc/i.test(w[1]), `${k}.t`); }
});

test('every lesson ends: it is read, or it can be done, or it can be passed over', () => {
  for (const l of L) { assert.ok(l.read || l.done, l.id); assert.ok(['prep', 'night', 'dawn', 'won', 'shop'].includes(l.phase), l.id); } const at = L.map((l) => ['prep', 'night', 'dawn', 'won', 'shop'].indexOf(l.phase)); assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

test('the sergeant says every line aloud in both languages', () => {
  for (const lang of ['vi', 'en']) { const b = readFileSync(`${root}assets/voice/story-${lang}.bin`), idx = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))); STORY.tut.forEach((_, i) => { const c = idx.tut?.[i]; assert.ok(c && c[2] > 1 && c[2] < 8, `${lang} ${i}`); assert.ok(8 + b.readUInt32LE(4) + c[0] + c[1] <= b.length, `${lang} ${i} is cut off`); }); }
});

test('the opening gold pays for everything he asks for', () => {
  assert.ok(START.gold >= UNITS.rifle.gold * 4 + STRUCTS.bags.gold + STRUCTS.nest.gold + STRUCTS.searchlight.gold + SUPPORT.flare.gold);
});

test('while he teaches the minute waits, and afterwards it is a whole minute', () => {
  const s = new Sim(); s.hold = true; for (let i = 0; i < 200; i++) s.step(DT); assert.equal(s.phaseT, PREP); assert.equal(s.phase, 'prep'); s.hold = false; for (let i = 0; i < PREP / DT + 2; i++) s.step(DT); assert.equal(s.phase, 'night');
  s.hold = true; const t = s.phaseT; s.step(DT); assert.ok(s.phaseT < t, 'the night itself never waits');
});

test('the practice night is small, and the first night of the campaign is what it was', () => {
  const n = (p) => p.w.reduce((a, w) => a + w[1], 0), d = new Sim({ drill: true }); assert.ok(n(d.plan()) < 100); assert.equal(d.waves.reduce((a, w) => a + w.n, 0), n(d.plan())); assert.equal(n(new Sim().plan()), n(nightPlan(0))); assert.equal(n(nightPlan(0)), 340);
});

test('no class has two methods of the same name: the second would silently replace the first', () => {
  for (const dir of ['js', 'js/sim', 'js/view']) for (const f of readdirSync(root + dir).filter((q) => q.endsWith('.js'))) {
    let seen = new Set(); for (const line of readFileSync(`${root}${dir}/${f}`, 'utf8').split('\n')) { if (/^(export )?(class|const|let|function) /.test(line)) seen = new Set(); const m = /^ {2}(?:async |static )*((?:get |set )?[A-Za-z_$]\w*)\([^)]*\) \{/.exec(line); if (!m || ['if', 'for', 'while', 'switch'].includes(m[1])) continue; assert.ok(!seen.has(m[1]), `${dir}/${f}: ${m[1]}`); seen.add(m[1]); }
  }
});
