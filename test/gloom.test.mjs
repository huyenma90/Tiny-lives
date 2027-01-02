// A night that costs too many men leaves the others low for the whole of the next one: they take fright sooner, run sooner and shoot worse.
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.document ??= { documentElement: {} };
import { Sim, DT } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js'; import { GLOOM, TREMBLE, few, gloomOf } from '../js/sim/data.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { calm, hands, mood, nerves, scare, swamped } from '../js/sim/morale.js'; import { shoot } from '../js/sim/soldiers.js';
const { KEYS, how, setLang } = await import('../js/i18n.js');

const map = buildMap(1944), near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, not ${b}`);
/** An evening after a night that cost so many of so many. */
const after = (toll, night = 5) => new Sim({ map, save: { ...new Sim({ map }).save(), night, toll } });
/** A bare field at night with the men's spirits at g. */
const field = (g, seed = 5) => { const s = new Sim({ map, seed, plain: true }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.structs = s.structs.filter((q) => q.k === 'hq'); s._restruct(); s.lightAt = () => 1; s.doom.man = 0; s.gloom = g; return s; };
const beast = (s, x, z) => Object.assign(spawnMonster(s, 'drowned', 20, z), { x, z, out: true, rise: -1, under: false, hp: 1e9, max: 1e9, stun: 1e9 });

test('three men in ten are too many, and the more were lost the worse it is', () => {
  assert.equal(gloomOf(null, 3), 0, 'nothing is known of last night'); assert.equal(gloomOf([29, 100], 3), 0); near(gloomOf([30, 100], 3), 0.5, 'at the threshold'); near(gloomOf([45, 100], 3), 0.75, 'half way'); near(gloomOf([60, 100], 3), 1, 'at its worst'); near(gloomOf([100, 100], 3), 1, 'no worse than that');
  assert.equal(gloomOf([4, 10], 0), 0, 'a handful are not too many, even of ten'); assert.ok(gloomOf([5, 10], 0) > 0.5); for (let n = 0; n < 20; n++) assert.equal(gloomOf([Math.floor(few(n)), 1], n), 0, `night ${n + 1}: few enough for a point of merit are few enough here`);
});
test('what a night cost is counted in the morning, weighs on the next night alone, and is kept with the campaign', () => {
  const s = new Sim({ map }); assert.equal(s.toll, null); assert.equal(s.gloom, 0, 'the first night'); s.startNight(); s.soldiers.length = 0; for (let i = 0; i < 12; i++) s._soldier('rifle', -100, i * 2 - 12); s.stats.lost = 8; s._win(); assert.deepEqual(s.reward.toll, [8, 20]);
  s.nextNight(); assert.deepEqual(s.toll, [8, 20]); near(s.gloom, gloomOf([8, 20], 0), 'tonight'); assert.ok(s.gloom > 0.5); const again = new Sim({ map, save: JSON.parse(JSON.stringify(s.save())) }); assert.deepEqual(again.toll, [8, 20]); assert.equal(again.gloom, s.gloom, 'also after a night that has to be played again');
  s.startNight(); s._win(); s.nextNight(); assert.deepEqual(s.toll, [0, 12]); assert.equal(s.gloom, 0, 'a night that went well, and it is over'); const { toll, ...old } = s.save(); assert.ok(toll); const o = new Sim({ map, save: old }); assert.equal(o.toll, null); assert.equal(o.gloom, 0, 'a campaign from before this was counted');
});
test('whoever is brought in to the aid station is not lost', () => { const s = new Sim({ map }); s.startNight(); s.soldiers.length = 0; for (let i = 0; i < 10; i++) s._soldier('rifle', -100, i * 2 - 12); const t = s._put('aid', -110, 40, Math.PI / 2, 1), [a, b] = s.soldiers; for (const m of [a, b]) s.hitMan(m, 1e6); for (const m of [a, b]) if (m.slain) { m.slain = false; m.down = true; s.bodies.length = 0; s.stats.lost--; s.wounded.push(m); } s.soldiers = s.soldiers.filter((m) => !m.dead); a.bed = t; s._win(); assert.deepEqual(s.reward.toll, [1, 10]); });
test('they take fright faster, get over it more slowly, and stand up to fewer', () => {
  const blow = (g) => { const s = field(g), m = s._soldier('rifle', -60, 0); scare(s, m, 0.2); const hit = m.fear; m.fear = 0.9; calm(s, m, 1); return [hit, 0.9 - m.fear]; }, [a, a2] = blow(0), [b, b2] = blow(0.5), [c, c2] = blow(1);
  near(b / a, 1 + GLOOM.fear / 2, 'half'); near(c / a, 1 + GLOOM.fear, 'all of it'); near(b2 / a2, 1 - GLOOM.rest / 2, 'half'); near(c2 / a2, 1 - GLOOM.rest, 'all of it'); { const s = field(1), m = s._soldier('rifle', -60, 0); m.cool = 0.5; scare(s, m, 0.2); near(m.fear / c, 0.5, 'one who has seen worse'); } const m = { hp: 10, max: 10, bond: 1 }; assert.ok(!swamped(m, 10, 0) && swamped(m, 10, 1));
});
test('a man runs sooner, even among friends', () => {
  const holds = (g, n) => { const s = field(g), set = []; for (let i = 0; i < n; i++) set.push(Object.assign(s._soldier('rifle', -60, i * 2.4), { rank: 1 })); beast(s, -54, 0); s.tick++; s.sb.fill(set); for (let t = 0; t < 60; t += 0.42) { scare(s, set[0], 0.05); if (nerves(s, set[0], 6)) return t; calm(s, set[0], 0.42); } return 60; };
  const a = holds(0, 1), b = holds(0.5, 1), c = holds(1, 1); assert.ok(a > b && b > c, `alone: ${a} ${b} ${c}`); const f = holds(0, 5), g = holds(1, 5); assert.ok(g < f, `among friends: ${f} ${g}`); assert.ok(g > c, 'who still help');
});
test('a mortar man who is afraid drops his shells farther from the mark', () => {
  const wide = (fear) => { const s = field(0), m = s._soldier('mortar', -100, 0), q = beast(s, -20, 0); let sum = 0; q.speed = 0; for (let i = 0; i < 300; i++) { m.fear = fear; m.arm.mag = 1; s.shells.length = 0; shoot(s, m, m.arm, q, 80, null, false); const e = s.shells[0]; sum += Math.hypot(e.x - q.x, e.z - q.z); } return sum / 300; }, a = wide(0), b = wide(1);
  assert.ok(Math.abs(b / a - 1 / (1 - TREMBLE)) < 0.12, `${a.toFixed(2)} m and ${b.toFixed(2)} m`);
});
test('they hit less often, and so does a man who is afraid', () => {
  const share = (g, fear = 0) => { const s = field(g), m = s._soldier('rifle', -60, 0); m.rank = 1; m.order = { x: -60, z: 0, cx: -60, cz: 0 }; const q = beast(s, -22, 0); let shots = 0, hits = 0; for (let t = 0; t < 400; t += DT) { m.fear = fear; m.back = 0; m.hp = m.max; m.arm.mag = m.arm.d.mag; q.x = -22; q.z = 0; q.stun = 1e9; s.step(DT); for (const e of s.events) if (e.t === 'shot') { shots++; if (e.q) hits++; } s.events.length = 0; } assert.ok(shots > 150, `${shots} shots`); return hits / shots; };
  const a = share(0), b = share(1); assert.ok(b < a * 0.92 && b > a * 0.6, `${a.toFixed(2)} and ${b.toFixed(2)} of all shots hit`); const c = share(0, 0.9); assert.ok(c < a * 0.78 && c > a * 0.5, `${a.toFixed(2)} and ${c.toFixed(2)} of all shots hit`); near(hands({ gloom: 0 }, {}), 1, 'steady'); near(hands({ gloom: 0 }, { fear: 1 }), 1 - TREMBLE, 'terrified'); near(hands({ gloom: 1 }, { fear: 0.5 }), (1 - GLOOM.aim) * (1 - TREMBLE / 2), 'both at once'); near(hands({ gloom: 1 }, {}), 1 - GLOOM.aim, 'at the worst'); near(hands({ gloom: 1 }, { skill: 1.25 }), 1.25 * (1 - GLOOM.aim), 'a better shot is still the better one');
});
test('the player reads how they feel, and the page of rules names the right share', () => {
  assert.equal(mood({ fear: 0, bond: 1 }, 0), 'steady'); assert.equal(mood({ fear: 0, bond: 1 }, 0.5), 'low'); assert.equal(mood({ fear: 0.9, bond: 1 }, 0.5), 'panic'); assert.ok(KEYS['mood.low']); for (const l of ['vi', 'en']) { setLang(l); assert.ok(how().some(([, d]) => d.includes(`${GLOOM.from * 100}%`)), l); }
});
test('the page before the night says it, and says nothing of it before the first', async () => {
  const { UI } = await import('../js/ui.js'), made = []; const el = () => { const e = { kids: [], set className(v) { e.cls = v; }, addEventListener() {}, setAttribute(k, v) { e[k] = v; }, append(...k) { e.kids.push(...k); } }; made.push(e); return e; }, was = document.createElement; document.createElement = el; const text = (e) => (typeof e === 'string' ? e : e.kids.map(text).join(' '));
  try {
    const page = (s) => UI.prototype.spirits.call(null, s); assert.equal(page(new Sim({ map })), null);
    for (const [l, good, bad] of [['vi', 'vững vàng', 'suy sụp'], ['en', 'steady', 'lost heart']]) { setLang(l); const a = page(after([3, 60])), b = page(after([45, 100])), A = text(a), B = text(b); assert.equal(a.class, 'spirits'); assert.ok(A.includes(good) && A.includes('3') && A.includes('60'), A); assert.ok(b.class.includes('low') && B.includes(bad) && B.includes('45') && B.includes('100'), B); assert.ok(B.includes('45%') && B.includes('15%'), `fear and aim at three quarters: ${B}`); assert.ok(!/\{\w+\}/.test(A + B), A + B); }
    setLang('vi'); assert.ok(text(page(after([0, 40]))).includes('không mất ai'));
  } finally { document.createElement = was; }
});
test('nothing that is missing is written out on the page before a night: no "null" under its name', async () => {
  const { UI } = await import('../js/ui.js'), was = document.createElement; /* as in a browser: whatever is handed over that is not an element becomes its text */
  const word = (k) => (typeof k === 'object' && k ? k : String(k)), text = (e) => (typeof e === 'string' ? e : e.kids.map(text).join(' ')); document.createElement = () => ({ kids: [], style: { setProperty() {} }, classList: { toggle() {} }, addEventListener() {}, setAttribute() {}, append(...k) { this.kids.push(...k.map(word)); }, replaceChildren(...k) { this.kids = k.map(word); }, set textContent(v) { this.kids = [String(v)]; } });
  try { for (const l of ['vi', 'en']) { setLang(l); for (let night = 0; night < 24; night++) { let page = null; const ui = Object.assign(Object.create(UI.prototype), { g: {}, clear() {}, _show(p) { page = this.page = p; } }); ui.brief(after([3, 60], night), () => {}); const s = text(page); assert.ok(s.length > 200, s); assert.ok(!/null|undefined|NaN|false|\[object/.test(s), `night ${night + 1}: ${s}`); } } } finally { document.createElement = was; setLang('vi'); }
});
