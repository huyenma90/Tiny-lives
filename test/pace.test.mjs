// How much of the picture is drawn follows what the machine can do in time.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Pace } from '../js/view/pace.js';
/** A machine that needs `full` ms for a whole picture, of which `fixed` do not depend on its size; the screen shows 60 a second. `tells`: the card says how long it took. */
const run = (p, s, { full, fixed = 1, cpu = 3, tells = true }) => { const seen = []; for (let t = 0; t < s * 1000;) { const gpu = fixed + (full - fixed) * p.k * p.k, ms = Math.max(1, Math.ceil(Math.max(gpu, cpu) / (1000 / 60) - 1e-6)) * (1000 / 60); if (tells) p.drawn(gpu); p.step(ms); t += ms; seen.push(ms); } return seen.slice(-120).reduce((a, b) => a + b, 0) / 120; };
test('a fast machine draws everything, and goes on doing so', () => { const p = new Pace(); run(p, 20, { full: 9 }); assert.equal(p.k, 1); });
test('a slow card draws fewer pixels until it keeps up, whether or not it says how long it takes', () => {
  for (const tells of [true, false]) { const p = new Pace(); p.lo = 0.3; const ms = run(p, 20, { full: 48, tells }); assert.ok(ms < 18, `${ms} ms with tells ${tells}`); assert.ok(p.k > 0.4 && p.k < 0.62, `k ${p.k}`); }
});
test('it reacts within two seconds', () => { const p = new Pace(); p.lo = 0.3; run(p, 2, { full: 40 }); assert.ok(p.k < 0.7, `k ${p.k}`); });
test('when the processor is what is slow, the picture stays sharp', () => { for (const tells of [true, false]) { const p = new Pace(); run(p, 12, { full: 6, cpu: 30, tells }); assert.ok(p.k > 0.9, `k ${p.k} with tells ${tells}`); } });
test('when it gets easier the picture gets sharper again, and it does not swing to and fro', () => {
  const p = new Pace(); p.lo = 0.3; run(p, 10, { full: 40 }); const low = p.k; run(p, 60, { full: 8 }); assert.ok(p.k > 0.95, `k ${p.k} after ${low}`);
  const q = new Pace(); q.lo = 0.3; run(q, 15, { full: 30 }); let n = 0, k = q.k; for (let i = 0; i < 30; i++) { run(q, 2, { full: 30 }); if (q.k !== k) n++; k = q.k; } assert.ok(n < 12, `${n} changes in a minute`);
});
test('a tab that was away is no reason to draw less', () => { const p = new Pace(); for (let i = 0; i < 50; i++) { p.step(5000); p.step(16.7); } assert.equal(p.k, 1); });
