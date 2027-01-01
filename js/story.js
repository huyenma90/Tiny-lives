// The film at the start, the one at the end, and what the camera does behind the title.
import { STORY, pick, lang } from './i18n.js';
import { Sim } from './sim/sim.js';
import { coast, HQ, FLAG } from './sim/map.js';
import { SEA } from './view/landing.js';
import { spawnMonster } from './sim/monsters.js';
import { speak } from './sim/speak.js';
import { clamp, lerp, smooth } from './sim/util.js';
import { Raid, lastStand } from './view/raid.js';

const E = Math.PI / 2; // looking out to sea
/** A stage for the prologue: the garrison at its posts and nothing else going on. */
export function stageSim(map, sky = 'storm', { men = 14 } = {}) {
  const s = new Sim({ map }); s.phase = 'prep'; s.phaseT = 1e9; s._bank = () => { s.bank = null; }; s.plan = () => ({ len: 1e9, sky, new: [], w: [['drowned', 0, 0, 1, 'a']] }); s.waves = []; for (let i = 0; i < men; i++) s._soldier(i % 5 === 4 ? 'mg' : 'rifle', -20 + s.R.range(-4, 4), -40 + i * 6); for (const [u, z] of [[-3, -12], [-3, -4], [-3, 4], [-3, 12]]) { s._put('bags', coast(z) + u, z, E, 1); } s._restruct(); return s;
}
const wave = (s, n, x0, x1, z0, z1, k = 'drowned') => { for (let i = 0; i < n; i++) { const z = s.R.range(z0, z1); const m = spawnMonster(s, k, coast(z) + s.R.range(x0, x1), z); m.lane = 3; } };

/** Each shot: length, camera from and to [x, z, distance, yaw, tilt, metres above the ground it looks at], the line that is spoken, what happens. */
const PRO = [
  { d: 5, open: 1, a: [96, 26, 34, E + 0.16, 0.05], b: [104, 20, 34, E + 0.1, 0.05], s: 1 },
  { d: 7, a: [0, -40, 210, E + 0.5, 0.42], b: [10, 10, 150, E + 0.1, 0.34], s: 2 },
  { d: 7.5, a: [HQ.x + 6, 6, 46, E + 2.5, 0.22], b: [HQ.x + 4, 2, 34, E + 2.9, 0.3], s: 3 },
  { d: 6.5, a: [-6, -2, 9, E - 2.5, 0.1], b: [-6, 5, 8, E - 2.2, 0.12], s: 4 },
  { d: 5, a: [66, 0, 26, E, 0.07], b: [78, 0, 22, E, 0.05], s: 0, on: (g, s) => { wave(s, 90, 86, 118, -44, 44); wave(s, 26, 90, 112, -26, 26, 'runner'); for (const m of s.monsters) m.speed = m.def.speed * 0.7; } },
  { d: 6.5, a: [84, 3, 13, E, 0.07], b: [82, -2, 10, E - 0.3, 0.09], s: 5 },
  { d: 6, a: [44, 0, 34, E + 2.7, 0.2], b: [30, 0, 40, E + 3.0, 0.26], s: 6, on: (g, s) => { wave(s, 60, 40, 80, -50, 50); s.phase = 'night'; s.len = 1e9; s.phaseT = 5e8; } },
  { d: 7, a: [10, 0, 90, E + 0.2, 0.5], b: [20, 0, 190, E, 0.62], s: 7 },
];
const END = [
  { d: 6.5, a: [HQ.x, 0, 62, E + 2.2, 0.3], b: [HQ.x, 0, 48, E + 2.6, 0.26], s: 0 },
  { d: 7.5, a: [HQ.x, 0, 40, E + 2.9, 0.16], b: [HQ.x, 0, 36, E + 3.6, 0.2], s: 1 },
  { d: 8, a: [HQ.x + 22, 20, 60, -E + 0.4, 0.12], b: [HQ.x - 8, 10, 70, -E, 0.12], s: 2 },
  { d: 5, a: [HQ.x + 22, -10, 44, -E - 0.3, 0.09], b: [HQ.x + 12, -10, 40, -E - 0.1, 0.09], s: 3 },
  { d: 9, a: [HQ.x, 0, 90, E + 3, 0.5], b: [HQ.x + 30, 0, 300, E + 2.8, 0.75], s: 4, fade: 1 },
];
/** A man near the middle of the wall. */
const near = (s, x, z) => s.soldiers.reduce((b, m) => (m.dead || m.inside ? b : !b || Math.hypot(m.x - x, m.z - z) < Math.hypot(b.x - x, b.z - z) ? m : b), null);
const cut = (t, more) => (g, s) => { g.battle.raid.cut(t); more?.(g, s, g.battle.raid); };
/** The last morning. A shot with `ride` flies along with an aeroplane, and its places are counted from there. `cut` sets the clock of the air raid (view/raid.js): bombs from -2.4, men jump from 22 and land from about 34, and then that of the fleet (SEA in view/fleet.js). */
const WIN = [
  { d: 6.5, open: 1, a: [74, -14, 40, E + 0.22, 0.07], b: [81, -16, 35, E + 0.18, 0.06], s: 0, on: (g, s) => { const low = g.settings.quality === 'low'; g.battle.raid = new Raid(g.battle, s, { low }); lastStand(s, { many: low ? 260 : 430 }); g.battle.raid.cut(-26); } },
  { d: 8.5, a: [-10, -13, 12, E + 0.98, 0.17], b: [-9, -9, 11, E + 0.8, 0.13], s: 1, on: cut(-17, (g, s, r) => { r.hums.push(g.sound.engines(34, 0.62, 5)); }), mid: [5.5, (g, s) => speak(s, near(s, -13, -12), 'planes')] },
  { d: 6.6, a: [0, 0, 40, E - 0.42, -0.1, 1], b: [-1, 0, 27, E - 0.95, -0.42, 2], s: 2, on: cut(-9.2), ride: (r, t) => r.bomber(t) },
  { d: 6.5, a: [18, 4, 62, E + 0.42, 0.13, 6], b: [26, 0, 66, E + 0.3, 0.16, 8], s: 3, on: cut(-2.8) },
  { d: 7, a: [40, 30, 190, E + 0.95, 0.3], b: [40, -10, 210, E + 0.75, 0.34], s: 0, still: 1, on: cut(4) },
  { d: 8.5, a: [-9, 6, 12, E - 0.95, 0.15], b: [-7, 9, 10, E - 0.65, 0.09], s: 4, on: cut(12.5, (g, s, r) => { s.monsters.length = 0; r.hums.push(g.sound.engines(26, 0.4, 3)); }) },
  { d: 5.5, a: [6, 4, 36, E + 2.3, 0.1, 0], b: [-4, 3, 31, E + 2.75, 0.2, -3], s: 0, still: 1, on: cut(20.6), ride: (r, t) => r.lift(t) },
  { d: 8.5, a: [-70, 8, 150, E + 2.6, 0.12, 34], b: [-110, 0, 140, E + 2.95, 0.15, 30], s: 5, on: cut(23.5) },
  { d: 5, a: [HQ.x + 20, 6, 30.5, E + 2.5, 0.1, 5], b: [HQ.x + 20, 2, 26, E + 2.8, 0.1, 3], s: 0, still: 1, on: cut(37.2), mid: [2, (g, s) => { speak(s, near(s, HQ.x + 18, 4), 'saved'); s.cheerT = 5; }] },
  { d: 10, a: [-9, -8, 15, E + 0.16, 0.12, 1], b: [-4, 0, 26, E - 0.04, 0.1, 5], s: 6, on: cut(57, (g, s, r) => { s.cheerT = 0; r.hums.push(g.sound.engines(40, 0.3, 6)); }) },
  { d: 5.5, a: [-22, 74, 74, E - 0.34, 0.085, 4], b: [-16, 58, 66, E - 0.56, 0.075, 4], s: 0, still: 1, on: cut(69), ride: (r, t) => r.sea.ship(t) },
  { d: 8.5, a: [-3, 2, 19, E - 0.9, 0.1, 1.4], b: [-5, 1, 16, E - 1.1, 0.12, 1.3], s: 7, on: cut(82.5), ride: (r) => r.sea.boat() },
  { d: 9, a: [50, 7, 15, E + 0.4, 0.07, 0.6], b: [46, 2, 12, E + 0.16, 0.08, 0.6], s: 8, on: cut(94) },
  { d: 4, a: [FLAG[0], FLAG[1] + 1, 17, E + 3.3, -0.1, 4.6], b: [FLAG[0], FLAG[1] + 1, 15, E + 3.2, -0.06, 3.2], s: 9, on: cut(SEA.flag + 0.6, (g, s, r) => r.sea.strike()) },
  { d: 5, a: [FLAG[0], FLAG[1] + 1, 12, E + 2.75, -0.05, 2.5], b: [FLAG[0], FLAG[1] + 1, 13.5, E + 2.5, -0.14, 4.4], s: 10, on: cut(SEA.flag + 9) },
  { d: 6.5, a: [1, 3, 17, E + 0.48, 0.045, 1.25], b: [3, 0, 12.5, E + 0.2, 0.03, 1.35], s: 0, still: 1, on: cut(SEA.meet - 3, (g, s, r) => r.sea.meet()), ride: (r) => r.sea.place },
  { d: 9.5, a: [2, -1, 15, E + 2.75, 0.09, 0.6], b: [1, 1, 12, E + 3.05, 0.07, 0.7], s: 11, on: cut(SEA.yield - 3), ride: (r) => r.sea.place },
  { d: 11, a: [6, 0, 40, E + 0.3, 0.2, 2], b: [60, 0, 230, E + 0.05, 0.3, 10], s: 0, still: 1, fade: 1, on: cut(SEA.free - 3) },
];
/** Seconds between the cut and the narrator's first word: the subtitle fades in meanwhile. */
const LEAD = 0.7;
export class Film {
  constructor(game, kind, onEnd) { this.g = game; this.shots = { pro: PRO, end: END, win: WIN }[kind]; this.lines = STORY[kind]; this.kind = kind; this.onEnd = onEnd; this.i = -1; this.t = 0; this.say = game.ui.story(() => this.stop()); this._next(); }
  _next() { this.i++; this.t = 0; const s = this.shots[this.i]; if (!s) return this.stop(); s.on?.(this.g, this.g.sim); this.mid = s.mid; const l = s.still ? null : this.lines[s.s]; this.d = s.d; this.due = false; if (!l || !l[0]) return this.say('');
    this.say(pick(l)); this.due = true; this._read(); }
  /** The narrator reads the line of this shot, and the shot stays up until it is read to the end. If the browser has only just allowed
   *  sound, or his recordings are still on their way, he comes in a moment later. */
  _read() {
    const s = this.shots[this.i], snd = this.g.sound; if (this.t > 3) this.due = false; if (!this.due || !snd.canTell(lang(), this.kind, s.s)) return;
    const wait = Math.max(0.05, LEAD - this.t); this.due = false; this.d = Math.max(this.d, this.t + wait + snd.length(lang(), this.kind, s.s) + (s.fade ? 1.6 : 0.5)); snd.tell(lang(), this.kind, s.s, wait);
  }
  stop() { if (this.done) return; this.done = true; this.g.sound.quiet(); this.g.rig.lift = 0; this.g.rig.free = false; this.g.battle.raid?.finish(); this.g.stage.final.uniforms.uBlack.value = 0; this.onEnd(); }
  /** Moves the camera; returns nothing. */
  step(dt) { if (this.done) return; this.t += dt; if (this.due) this._read(); const s = this.shots[this.i], f = clamp(this.t / this.d), k = f * f * (3 - 2 * f) * 0.5 + f * 0.5, r = this.g.rig, L = (n) => lerp(s.a[n] || 0, s.b[n] || 0, k); r.x = r.tx = L(0); r.z = r.tz = L(1); r.dist = r.tdist = L(2); r.yaw = r.tyaw = L(3); r.tilt = L(4); r.lift = L(5); const p = s.ride?.(this.g.battle.raid, this.g.battle.raid.t + dt); r.free = !!p; if (p) { r.x = r.tx += p.x; r.z = r.tz += p.z; r.lift += p.y; } else r.y = r.ground(r.x, r.z); const edge = 0.4, b = Math.max(1 - smooth(0, s.open ? 1.6 : edge, this.t), smooth(this.d - (s.fade ? 3 : edge), this.d, this.t)); this.g.stage.final.uniforms.uBlack.value = b; if (this.mid && this.t >= this.mid[0]) { const f = this.mid[1]; this.mid = null; f(this.g, this.g.sim); } if (this.t >= this.d) this._next(); }
}
/** The slow drift along the coast behind the title. */
export function titleCam(rig, t) { rig.tilt = 0.17; rig.x = rig.tx = 20 + Math.sin(t * 0.03) * 8; rig.z = rig.tz = -14 + Math.sin(t * 0.021) * 26; rig.dist = rig.tdist = 46 + 10 * Math.sin(t * 0.027); rig.yaw = rig.tyaw = E + 0.62 + 0.24 * Math.sin(t * 0.019 + 0.4); rig.y = rig.ground(rig.x, rig.z); }
