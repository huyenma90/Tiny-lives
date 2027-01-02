// The sergeant's lessons: each has its words, its voice and an end, and he asks first whether he is needed.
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

test('he calls the player lieutenant, as in his welcome, and never commander', () => {
  const said = [...STORY.ask, ...STORY.tut]; for (const [vi, en] of said) { assert.doesNotMatch(vi.replace(/sở chỉ huy/gi, '').replace('quay lại chỉ huy trận đánh', ''), /chỉ huy/i, vi); assert.doesNotMatch(en, /\bcommander\b|\bsir\b/i, en); assert.equal(/thiếu úy/i.test(vi), /\blieutenant\b/i.test(en), `${vi} / ${en}`); }
  assert.match(STORY.tut[0][0], /thiếu úy/); assert.match(STORY.tut[0][1], /lieutenant/);
});

test('the opening gold pays for everything he asks for', () => {
  assert.ok(START.gold >= UNITS.rifle.gold * 4 + STRUCTS.bags.gold + STRUCTS.nest.gold + STRUCTS.searchlight.gold + SUPPORT.flare.gold);
});

test('while he teaches the minute waits, and afterwards it is a whole minute', () => {
  const s = new Sim(); s.hold = true; for (let i = 0; i < 200; i++) s.step(DT); assert.equal(s.phaseT, PREP); assert.equal(s.phase, 'prep'); s.hold = false; for (let i = 0; i < PREP / DT + 2; i++) s.step(DT); assert.equal(s.phase, 'night');
  s.hold = true; const t = s.phaseT; s.step(DT); assert.ok(s.phaseT < t, 'the night itself never waits');
});

/** Just enough of a page for the sergeant to put his question on. */
const page = () => {
  class E { constructor(tag) { Object.assign(this, { tag, kids: [], on: {}, style: { cssText: '' }, hidden: false, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }); } setAttribute(k, v) { this[k] = v; } addEventListener(k, f) { this.on[k] = f; } append(...l) { for (const c of l) { this.kids.push(c); if (c instanceof E) c.up = this; } } remove() { if (this.up) this.up.kids = this.up.kids.filter((c) => c !== this); this.up = null; } focus() {} all() { return [this, ...this.kids.flatMap((c) => (c instanceof E ? c.all() : []))]; } get text() { return this.kids.map((c) => (c instanceof E ? c.text : c)).join(' '); } }
  Object.assign(globalThis.document, { createElement: (q) => new E(q), body: new E('body') }); globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; const root = new E('div'), told = [];
  const g = { mode: 'play', sim: new Sim(), settings: {}, rig: {}, battle: { guest: null }, lookAt: (...a) => { g.seen = a; }, ui: { root, modal: null, hud: { el: new E('div') }, say: (q) => told.push(q), btn: (label, fn) => { const b = new E('button'); b.append(label); b.press = fn; return b; } }, sound: { tell: (...a) => told.push(a.slice(1, 3).join()), quiet() {}, canTell: () => true, length: () => 3 } }; globalThis.innerWidth = 1600; globalThis.innerHeight = 900; return { g, root, told, buttons: () => root.all().filter((e) => e.press) };
};

test('on the first night he welcomes the new lieutenant and asks before he teaches, and the minute waits for the answer', () => {
  for (const [i, yes] of [[0, true], [1, false]]) for (const esc of yes ? [false] : [false, true]) {
    const p = page(), { g } = p; let said = null; g.coach = new Coach(g, (v) => { said = v; }); assert.ok(g.sim.hold); assert.ok(g.ui.modal); for (const l of STORY.ask.slice(0, 2)) assert.ok(p.root.text.includes(l[0])); assert.ok(p.root.text.includes(`${L.length}`)); assert.ok(g.battle.guest && g.rig.free && g.ui.hud.el.hidden, 'he stands before him, and nothing else is in the way');
    for (let i = 0; i < 300; i++) g.coach.frame(0.05); assert.deepEqual(p.told, ['ask,0', 'ask,1'], 'one sentence after the other, and then he waits'); assert.equal(p.buttons().length, 2); assert.equal(said, null); assert.ok(!g.coach.step, 'no lesson before the answer');
    if (esc) g.ui.modal.close(); else p.buttons()[i].press(); assert.equal(said, yes); assert.equal(g.ui.modal, null); assert.ok(!g.battle.guest && !g.rig.free && g.rig.tilt === null && g.rig.lift === 0 && !g.ui.hud.el.hidden && g.seen, 'the field is as it was'); assert.equal(p.told.includes('ask,2'), !yes); assert.equal(p.told.some((q) => q.includes(STORY.ask[2][0])), !yes); assert.equal(p.buttons().length, 0); assert.equal(!!g.coach, yes); if (!yes) assert.ok(!g.sim.hold, 'the clock runs at once for whoever needs no teaching'); else { assert.ok(g.sim.hold); assert.equal(g.coach.step.id, 'hq'); const c = g.coach; c.box = 'where the ring is'; c.skip.on.click(); assert.ok(!g.coach && !g.sim.hold, 'he goes when he is told to'); } assert.deepEqual(g.settings, {}, 'the answer is not remembered: the next campaign asks again');
  }
});

test('he speaks his welcome aloud in both languages', () => {
  for (const lang of ['vi', 'en']) { const b = readFileSync(`${root}assets/voice/story-${lang}.bin`), idx = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))); assert.equal(Object.keys(idx.ask).length, STORY.ask.length, 'no recording of a line he no longer says'); STORY.ask.forEach((l, i) => { const c = idx.ask?.[i], n = l[lang === 'vi' ? 0 : 1].length; assert.ok(c && c[2] > n / 28 && c[2] < n / 11, `${lang} ${i}: ${c}`); }); }
});

test('the first night is the same with him and without him, and there is no other night to learn on', () => {
  const n = (p) => p.w.reduce((a, w) => a + w[1], 0); assert.equal(n(new Sim().plan()), n(nightPlan(0))); assert.equal(n(nightPlan(0)), 340); assert.ok(!KEYS['m.tut']); assert.ok(!/practice\(|sim\.drill|settings\.tut/.test(['main', 'ui', 'coach'].map((f) => readFileSync(`${root}js/${f}.js`, 'utf8')).join()));
});

test('no class has two methods of the same name: the second would silently replace the first', () => {
  for (const dir of ['js', 'js/sim', 'js/view']) for (const f of readdirSync(root + dir).filter((q) => q.endsWith('.js'))) {
    let seen = new Set(); for (const line of readFileSync(`${root}${dir}/${f}`, 'utf8').split('\n')) { if (/^(export )?(class|const|let|function) /.test(line)) seen = new Set(); const m = /^ {2}(?:async |static )*((?:get |set )?[A-Za-z_$]\w*)\([^)]*\) \{/.exec(line); if (!m || ['if', 'for', 'while', 'switch'].includes(m[1])) continue; assert.ok(!seen.has(m[1]), `${dir}/${f}: ${m[1]}`); seen.add(m[1]); }
  }
});
