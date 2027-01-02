// The siren on the command post: once, when the minute of preparation is over, heard all over the field.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { register } from 'node:module';
const THREE_AT = new URL('../vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(THREE_AT)}, shortCircuit: true } : next(s, c));`));
const { Sim } = await import('../js/sim/sim.js'), { HQ } = await import('../js/sim/map.js'), { alarmAt } = await import('../js/view/post.js'), { build } = await import('../js/view/kit.js'), { Sound, ALARM, blare } = await import('../js/audio.js'), { CREDITS } = await import('../js/credits.js');

/** A browser's sound, as far as the alarm needs it: whatever is asked of a dial is there at once. */
const dial = (value = 0) => ({ value, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; } }), node = () => ({ connect: (to) => to, disconnect() {}, gain: dial(1), frequency: dial(), pan: dial() });
const open = (state = 'running') => { const s = new Sound(), q = []; s.ctx = { state, currentTime: 0, createGain: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: () => { const n = { ...node(), start() { this.on = true; }, stop() { this.on = false; } }; q.push(n); return n; } }; s.roof = node(); s.rev = node(); s._pulse = () => {}; s.horn = Promise.resolve({ duration: 29 }); return { s, q }; };
const at = { x: HQ.x, y: 20, z: 0 }, cam = (x, y = 30) => ({ x, y, z: 0, gy: 0, yaw: Math.PI / 2 });

test('the night begins with one alarm, whether the minute ran out or the player was ready sooner', () => {
  for (const soon of [true, false]) { const sim = new Sim({ seed: 3 }); let n = 0; const look = () => { n += sim.events.filter((e) => e.t === 'nightfall').length; sim.events.length = 0; }; look(); assert.equal(n, 0, 'not while there is still time to build'); if (soon) sim.startNight(); else { sim.phaseT = 0.05; for (let i = 0; i < 20; i++) { sim.step(1 / 20); look(); } } look(); sim.startNight(); look(); assert.equal(n, 1); }
});

test('it stands on the roof of the command post', () => {
  const sim = new Sim({ seed: 3 }), p = alarmAt(sim.hq), m = build('hqfit'); assert.ok(Math.hypot(p.x - HQ.x, p.z - HQ.z) < 6 && p.y > sim.hq.y + 7.8, JSON.stringify(p)); assert.ok(m.lods[0].index.count > 0);
});

test('the farther off the softer, but nobody on the field misses it', () => {
  const d = [5, 60, 120, 200, 400].map(blare); for (let i = 1; i < d.length; i++) assert.ok(d[i] < d[i - 1], d.join()); assert.ok(d[0] > 0.95 * ALARM.near && d.at(-1) > ALARM.far); assert.ok(blare(1e5) >= ALARM.far);
});

test('it follows the lens, is dull under a roof and steps back while the game stands still', async () => {
  const { s, q } = open(); await s.alarm(at, cam(-80)); assert.ok(q[0].on); const w = s.wail, far = w.v.gain.value; s.listen(cam(HQ.x + 20)); assert.ok(w.v.gain.value > far); const near = w.v.gain.value, bright = w.f.frequency.value;
  s.listen(cam(HQ.x + 20), true); assert.ok(Math.abs(w.v.gain.value - near * ALARM.still) < 1e-9); s.now = { roof: true }; s.listen(cam(HQ.x + 20)); assert.equal(w.f.frequency.value, ALARM.roof); assert.ok(ALARM.roof < bright);
});

test('it is cut off when the field is left, never sounds twice at once, and may be missing', async () => {
  const { s, q } = open(); await s.alarm(at, cam(0)); const v = s.wail.v; s.allClear(); assert.ok(!q[0].on && v.gain.value === 0 && !s.wail); s.allClear();
  const a = s.alarm(at, cam(0)); s.allClear(); await a; assert.equal(q.length, 1, 'left while it was still being fetched'); await s.alarm(at, cam(0)); await s.alarm(at, cam(0)); assert.deepEqual(q.map((n) => !!n.on), [false, false, true]); q[2].onended(); assert.equal(s.wail, null);
  s.horn = Promise.resolve(null); await s.alarm(at, cam(0)); assert.equal(q.length, 3); const mute = open('suspended'); await mute.s.alarm(at, cam(0)); assert.equal(mute.q.length, 0);
});

test('the recording is there and whoever made it is named', () => { const f = new URL('../assets/sound/alarm.mp3', import.meta.url); assert.ok(existsSync(f) && readFileSync(f).length < 600e3); assert.equal(CREDITS.filter((c) => /^Siren/.test(c[0])).length, 1); });
