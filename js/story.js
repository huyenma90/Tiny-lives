// The film at the start, the one at the end, and what the camera does behind the title.
import { STORY, pick } from './i18n.js';
import { Sim } from './sim/sim.js';
import { coast, HQ } from './sim/map.js';
import { spawnMonster } from './sim/monsters.js';
import { clamp, lerp, smooth } from './sim/util.js';

const E = Math.PI / 2; // looking out to sea
/** A stage for the prologue: the garrison at its posts and nothing else going on. */
export function stageSim(map, sky = 'storm', { men = 14 } = {}) {
  const s = new Sim({ map }); s.phase = 'prep'; s.phaseT = 1e9; s.plan = () => ({ len: 1e9, sky, new: [], w: [['drowned', 0, 0, 1, 'a']] }); s.waves = []; for (let i = 0; i < men; i++) s._soldier(i % 5 === 4 ? 'mg' : 'rifle', -20 + s.R.range(-4, 4), -40 + i * 6); for (const [u, z] of [[-3, -12], [-3, -4], [-3, 4], [-3, 12]]) { s._put('bags', coast(z) + u, z, E, 1); } s._restruct(); return s;
}
const wave = (s, n, x0, x1, z0, z1, k = 'drowned') => { for (let i = 0; i < n; i++) { const z = s.R.range(z0, z1); const m = spawnMonster(s, k, coast(z) + s.R.range(x0, x1), z); m.lane = 3; } };

/** Each shot: length, camera from and to [x, z, distance, yaw, tilt], the line that is spoken, what happens. */
const PRO = [
  { d: 5, open: 1, a: [96, 26, 34, E + 0.16, 0.05], b: [104, 20, 34, E + 0.1, 0.05], s: 1, on: (g) => g.sound.ui('static') },
  { d: 7, a: [0, -40, 210, E + 0.5, 0.42], b: [10, 10, 150, E + 0.1, 0.34], s: 2 },
  { d: 7.5, a: [-166, 6, 46, E + 2.5, 0.22], b: [-168, 2, 34, E + 2.9, 0.3], s: 3, on: (g) => g.sound.ui('static') },
  { d: 6.5, a: [-6, -2, 9, E - 2.5, 0.1], b: [-6, 5, 8, E - 2.2, 0.12], s: 4 },
  { d: 5, a: [66, 0, 26, E, 0.07], b: [78, 0, 22, E, 0.05], s: 0, on: (g, s) => { wave(s, 90, 86, 118, -44, 44); wave(s, 26, 90, 112, -26, 26, 'runner'); for (const m of s.monsters) m.speed = m.def.speed * 0.7; } },
  { d: 6.5, a: [84, 3, 13, E, 0.07], b: [82, -2, 10, E - 0.3, 0.09], s: 5, on: (g) => g.sound.event({ t: 'roar', k: 'brute', x: 0, z: 0 }, g.cam(), g.sim) },
  { d: 6, a: [44, 0, 34, E + 2.7, 0.2], b: [30, 0, 40, E + 3.0, 0.26], s: 6, on: (g, s) => { wave(s, 60, 40, 80, -50, 50); s.phase = 'night'; s.len = 1e9; s.phaseT = 5e8; } },
  { d: 7, a: [10, 0, 90, E + 0.2, 0.5], b: [20, 0, 190, E, 0.62], s: 7 },
];
const END = [
  { d: 6.5, a: [HQ.x, 0, 62, E + 2.2, 0.3], b: [HQ.x, 0, 48, E + 2.6, 0.26], s: 0 },
  { d: 7.5, a: [HQ.x, 0, 40, E + 2.9, 0.16], b: [HQ.x, 0, 36, E + 3.6, 0.2], s: 1 },
  { d: 8, a: [-150, 20, 60, -E + 0.4, 0.12], b: [-180, 10, 70, -E, 0.12], s: 2 },
  { d: 5, a: [-150, -10, 44, -E - 0.3, 0.09], b: [-160, -10, 40, -E - 0.1, 0.09], s: 3 },
  { d: 9, a: [HQ.x, 0, 90, E + 3, 0.5], b: [HQ.x + 30, 0, 300, E + 2.8, 0.75], s: 4, fade: 1 },
];
const WIN = [
  { d: 6, a: [40, -30, 60, E + 0.3, 0.14], b: [50, 10, 50, E, 0.12], s: 0 }, { d: 9, a: [-160, 6, 44, E + 2.6, 0.22], b: [-166, 2, 34, E + 2.9, 0.26], s: 1, on: (g) => g.sound.ui('static') }, { d: 7, a: [90, 0, 60, E, 0.09], b: [120, 0, 40, E, 0.07], s: 2 }, { d: 7, a: [-30, 0, 60, E + 0.4, 0.3], b: [-10, 0, 190, E, 0.5], s: 3, fade: 1 },
];
export class Film {
  constructor(game, kind, onEnd) { this.g = game; this.shots = { pro: PRO, end: END, win: WIN }[kind]; this.lines = STORY[kind]; this.onEnd = onEnd; this.i = -1; this.t = 0; this.say = game.ui.story(() => this.stop()); this._next(); }
  _next() { this.i++; this.t = 0; const s = this.shots[this.i]; if (!s) return this.stop(); s.on?.(this.g, this.g.sim); const l = this.lines[s.s]; this.say(l && l[0] ? pick(l) : ''); }
  stop() { if (this.done) return; this.done = true; this.g.stage.final.uniforms.uBlack.value = 0; this.onEnd(); }
  /** Moves the camera; returns nothing. */
  step(dt) { if (this.done) return; this.t += dt; const s = this.shots[this.i], f = clamp(this.t / s.d), k = f * f * (3 - 2 * f) * 0.5 + f * 0.5, r = this.g.rig, L = (n) => lerp(s.a[n], s.b[n], k); r.x = r.tx = L(0); r.z = r.tz = L(1); r.dist = r.tdist = L(2); r.yaw = r.tyaw = L(3); r.tilt = L(4); r.y = r.ground(r.x, r.z); const edge = 0.4, b = Math.max(1 - smooth(0, s.open ? 1.6 : edge, this.t), smooth(s.d - (s.fade ? 3 : edge), s.d, this.t)); this.g.stage.final.uniforms.uBlack.value = b; if (this.t >= s.d) this._next(); }
}
/** The slow drift along the coast behind the title. */
export function titleCam(rig, t) { rig.tilt = 0.17; rig.x = rig.tx = 20 + Math.sin(t * 0.03) * 8; rig.z = rig.tz = -14 + Math.sin(t * 0.021) * 26; rig.dist = rig.tdist = 46 + 10 * Math.sin(t * 0.027); rig.yaw = rig.tyaw = E + 0.62 + 0.24 * Math.sin(t * 0.019 + 0.4); rig.y = rig.ground(rig.x, rig.z); }
