// The marks drawn over the picture: how hurt our own side is can be read there, how hurt a creature is can not.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module';
const THREE_AT = new URL('../vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(THREE_AT)}, shortCircuit: true } : next(s, c));`));
let drawn = []; const pen = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'fillRect' ? (...a) => drawn.push([o.fillStyle, ...a]) : k === 'measureText' ? () => ({ width: 50 }) : () => drawn.push(k)) });
Object.assign(globalThis, { document: { getElementById: () => ({ getContext: () => pen }), documentElement: {} }, innerWidth: 1280, innerHeight: 720 });
const { Overlay } = await import('../js/view/overlay.js'), { Sim } = await import('../js/sim/sim.js'), { spawnMonster } = await import('../js/sim/monsters.js'), { MONSTERS } = await import('../js/sim/data.js');

/** A quiet night, looked at from close by: nobody on the field but those the test puts there. */
const field = () => { const sim = new Sim({ seed: 3, plain: true }); sim.waves = []; sim.phase = 'night'; sim.soldiers.length = 0; sim.structs = sim.structs.filter((s) => s.k === 'hq'); sim.fogAt = () => 0; const g = { sim, mode: 'play', rig: { dist: 60 }, sel: { men: [], s: null }, marks: [], map: sim.map, stage: { camera: { position: { x: 0, y: 40, z: 0 } } }, screen: (x, y, z) => [640 + x, 360 + z] }; return [sim, g, new Overlay(g)]; };
const marks = (o) => { drawn = []; o.draw(0.016, 1); return drawn.filter((d) => d !== 'setTransform' && d !== 'clearRect'); };

test('nothing over a creature shows how much it has left, however big it is and however hurt', () => {
  const [sim, , o] = field(); for (const k of Object.keys(MONSTERS)) { spawnMonster(sim, k, 20, 0); const m = sim.monsters.at(-1); m.hp = m.max * 0.4; m.under = false; } assert.ok(sim.monsters.length >= Object.keys(MONSTERS).length); assert.deepEqual(marks(o), []);
});

test('our own men and works still show it', () => {
  const [sim, , o] = field(), m = sim._soldier('rifle', 0, 0); m.hp = m.max * 0.5; sim.soldiers.push(...(sim.soldiers.includes(m) ? [] : [m])); const a = marks(o); assert.equal(a.length, 2, JSON.stringify(a)); assert.deepEqual([a[1][0], a[1][3]], ['#8fb573', 10]);
  m.hp = m.max; assert.deepEqual(marks(o), []); const s = sim.structs[0], w = { ...s, k: 'bags', def: { box: [2, 1], h: 1 }, hp: 50, max: 100, built: 1 }; sim.structs.push(w); assert.equal(marks(o).at(-1)[3], 13);
});
