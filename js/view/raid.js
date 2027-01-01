// The last morning: hundreds of Allied bombers come in from the sea, then hundreds of men come down on parachutes, from the beach to the command post, then the fleet (fleet.js).
// Everything here follows from one clock, so the film can cut forward by setting it. Nothing of it is saved.
import { Prop } from './props.js';
import { Crowd, rowsAt } from './crowd.js';
import { build } from './kit.js';
import { screws, WHIRL } from './airscrew.js';
import { Fleet } from './fleet.js';
import { model, texture } from './assets.js';
import { coast } from '../sim/map.js';
import { cellOf } from '../sim/nav.js';
import { clamp, lerp, smooth, rng } from '../sim/util.js';
import { spawnMonster } from '../sim/monsters.js';
import * as THREE from 'three';

const PI = Math.PI, WEST = -PI / 2, V = 62, FALL = 13, V2 = 46, DROP = 22, SINK = 7.6, DRIFT = 1.3, SLOW = 0.45; // metres and seconds
const out = [0, 0, 0, 0], q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), ax = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
export const RAID = { from: -26, bombs: -2.4, jump: DROP, end: 162 };

/** Where everybody is: planes, bombs and men, laid out once. */
export function planRaid(sim, { rows = 6, seed = 44 } = {}) {
  const R = rng(seed), J = (k) => R.range(-k, k), map = sim.map, bombers = [], bombs = [], lifts = [], men = [];
  for (let r = 0; r < rows; r++) for (let c = -2; c <= 2; c++) { // boxes of nine: three arrowheads, one high, one low
    const bx = r * 150 + Math.abs(c) * 34 + J(12), bz = c * 196 + (r % 2 ? 62 : -34) + J(14), by = 138 + ((r + c + 8) % 3) * 13 + J(3);
    for (const [vx, vz, vy] of [[0, 0, 0], [52, 78, 13], [64, -76, -11]]) for (const [px, pz, py] of [[0, 0, 0], [27, 37, -3], [29, -36, 2]]) bombers.push({ ox: bx + vx + px + J(3), z: bz + vz + pz + J(3), y: by + vy + py + J(1.5), w: R() * 6.28 });
  }
  for (const p of bombers) { if (Math.abs(p.z) > 178) continue; const n = 7, a = R.range(128, 146), s = R.range(15.5, 18.5); for (let i = 0; i < n; i++) { const z = p.z + J(9), x = coast(z) + a - i * s + J(4); if (x < coast(z) + 21) continue; const y1 = Math.max(0, map.height(x, z)), T = Math.sqrt((2 * (p.y - 3 - y1)) / FALL); bombs.push({ x, z, y1, y0: p.y - 3, z0: p.z, T, ti: (p.ox - x) / V }); } }
  bombs.sort((a, b) => a.ti - b.ti);
  const taken = new Map(), key = (x, z) => `${Math.round(x / 3.2)},${Math.round(z / 3.2)}`, nav = sim.nav; for (const s of [...sim.soldiers, ...sim.wounded, ...sim.bodies, ...sim.vehicles]) for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) taken.set(key(s.x + a, s.z + b), 1);
  const free = (x, z) => map.height(x, z) > 0.25 && map.slope(x, z) < 0.42 && !nav.solid[cellOf(x, z)] && !nav.near(x, z) && nav.base[cellOf(x, z)] < 3.4;
  const find = (x, z, far) => { for (let i = 0; i < 16; i++) { const k = (i / 15) * far, u = x + J(k), v = z + J(k); if (free(u, v) && !taken.has(key(u, v))) { taken.set(key(u, v), 1); return [u, v]; } } return null; };
  for (let r = 0; r < 4; r++) for (let c = -5; c <= 5; c++) {
    const p = { ox: r * 84 + Math.abs(c) * 13 + J(5), z: c * 35 + J(4), y: 104 + (r % 2) * 9 + J(3), w: R() * 6.28 }; lifts.push(p); if (Math.abs(c) > 4) continue;
    for (let i = 0; i < 10; i++) { // nobody jumps over water: the first man steps out above the sand, the last one above the command post
      const at = find(coast(p.z) + 34 - i * 27 - (r % 2) * 12 + J(6), p.z + J(7), 22); if (!at) continue; const [x, z] = at, y1 = map.height(x, z), y0 = p.y + 1.5; let down = (y0 - y1) / SINK, te = 0; for (let k = 0; k < 4; k++) te = DROP + (p.ox + 3 - (x + DRIFT * down)) / V2; // over the spot, upwind of it
      const cx = coast(z), low = x > cx - 42, goal = low ? cx + (R() < 0.62 ? R.range(-5, 6) : R.range(8, 46)) : x > -140 ? R.range(-97, -84) : x + J(13); let gx = x, gz = z; const tx = clamp(goal, x - 34, x + 30), tz = z + J(9), n = Math.ceil(Math.hypot(tx - x, tz - z) / 1.5); for (let k = 1; k <= n; k++) { const u = lerp(x, tx, k / n), v = lerp(z, tz, k / n); if (!free(u, v)) break; gx = u; gz = v; } const g = find(gx, gz, 3) || [x, z];
      const d = Math.hypot(g[0] - x, g[1] - z); men.push({ x, z, zp: p.z + 1.2 + J(0.2), down, y0, y1, te: te - SLOW, tl: te + down, gx: g[0], gz: g[1], d, run: Math.atan2(g[0] - x, g[1] - z), wait: R.range(1.3, 3), v: R.range(3.5, 4.4), end: R() < 0.62 ? 'kneel' : R() < 0.72 ? 'idle' : 'cheer', yaw: PI / 2 + J(0.5), shade: R(), sway: R() * 6.28, spin: J(1.4) });
    }
  }
  return { bombers, bombs, lifts, men };
}

/** What the film opens on: the last wave wading ashore, and the men who are left lined up behind the sea wall. */
export function lastStand(sim, { many = 430 } = {}) {
  const R = rng(20), T = [['drowned', 0.4], ['runner', 0.26], ['crawler', 0.12], ['stalker', 0.08], ['hound', 0.05], ['ripper', 0.045], ['bloater', 0.02], ['brute', 0.025]]; sim.monsters = sim.monsters.filter((m) => m.x > coast(m.z) + 20 && !m.under && !m.def.boss && !m.air).slice(0, 160);
  for (let i = sim.monsters.length; i < many; i++) { let u = R(), k = 'drowned'; for (const [n, p] of T) { if ((u -= p) < 0) { k = n; break; } } const z = R.range(-125, 125), m = spawnMonster(sim, k, coast(z) + 62 + 92 * Math.sqrt(R()), z); m.lane = 3; m.rise = -1; m.out = true; }
  sim.corpses = sim.corpses.filter((c) => Math.abs(c.x - coast(c.z) + 7) > 4 || Math.abs(c.z) > 34); // nobody kneels in a dead creature
  const boss = spawnMonster(sim, 'leviathan', coast(-34) + 118, -34); boss.rise = -1; boss.out = true;
  const wall = sim.posts.filter((p) => !p.s && p.z > -34 && p.z < 34 && p.x > coast(p.z) - 12 && p.x < coast(p.z) - 2), men = sim.soldiers.filter((m) => !m.dead && !m.ride && !m.fall && ['rifle', 'smg'].includes(m.k)).sort((a, b) => b.x - a.x); for (const [i, p] of wall.entries()) {
    const m = men[i] || sim._soldier('rifle', p.x, p.z); if (m.post && m.post !== p) m.post.by = 0; const o = sim.soldiers.find((s) => s !== m && s.post === p); if (o) { o.post = null; o.at = false; } Object.assign(m, { x: p.x, z: p.z, px: p.x, pz: p.z, y: p.y, py: p.y, yaw: p.yaw, pyaw: p.yaw, post: p, at: true, goal: null, path: null, want: 'fight', job: null, fear: 0, hp: Math.max(m.hp, m.max * 0.5), order: { x: p.x, z: p.z, cx: p.x, cz: p.z } }); p.by = m.id; m.arm.mag = Math.max(m.arm.mag, 9);
  }
}
export class Raid {
  constructor(battle, sim, { low = false } = {}) { this.b = battle; this.sim = sim; Object.assign(this, planRaid(sim, { rows: low ? 5 : 6 })); this.t = RAID.from; this.at = 0; this.far = Math.max(...this.bombs.map((b) => b.T)); this.holes = 0; this.hums = []; this.pyres = []; this.sea = new Fleet(this, { low }); this.kept = { gold: sim.gold, stats: structuredClone(sim.stats), total: { ...sim.total } }; Raid.load(battle).catch(() => {}); }
  /** Fetches the models ahead of time. */
  static async load(B) {
    if (B.raidKit) return B.raidKit; return (B.raidKit = (async () => {
      const [bomber, lift, man, gun, kit] = await Promise.all([model('b17'), model('c47'), model('trooper'), model('garand'), texture('ground/kit.webp'), Fleet.load(B)]), P = (n, a, capacity, o = {}) => { const p = new Prop(a.meta, { map: a.map, normalMap: a.normalMap, capacity, ...o }); B.props[n] = p; B.group.add(p.group); };
      P('raid:bomber', bomber, 300, { shadow: false }); P('raid:lift', lift, 60, { shadow: false }); P('raid:whirl', { meta: build('whirl'), map: kit }, 1400, WHIRL); P('raid:radial', { meta: build('radial'), map: kit }, 400, { shadow: false }); P('raid:bomb', { meta: build('bomb'), map: kit }, 520, { shadow: false }); P('raid:chute', { meta: build('chute'), map: kit }, 400, { slump: 5.3, emissive: 'if (vL.y > 5.2) outgoingLight += diffuseColor.rgb * vec3(1., .74, .5) * .55 * uSkyC.r * 2.4;' }); P('raid:cloth', { meta: build('cloth'), map: kit }, 400);
      const c = new Crowd(man.meta, { map: man.map, normalMap: man.normalMap, capacity: 960, params: { roughness: 1, metalness: 1, side: THREE.DoubleSide } }), g = new Crowd(gun.meta, { map: gun.map, bones: c.bones, rigidTo: man.meta.weapon, capacity: 960, params: { roughness: 1, metalness: 1 } }); B.crowds['raid:men'] = c; B.crowds['raid:guns'] = g; B.group.add(c.group, g.group); this.ready = true; return true;
    })());
  }
  /** Where the aeroplane is that the film flies along with: one of the bombers near the middle, one of the transports. */
  bomber(t) { const p = this.bombers[this.pick ??= this.bombers.reduce((b, p, i, L) => (p.ox < 120 && Math.abs(p.z + 20) < Math.abs(L[b].z + 20) ? i : b), 0)]; return { x: p.ox - V * t, y: p.y, z: p.z }; }
  lift(t) { const p = this.lifts[this.pick2 ??= this.lifts.reduce((b, p, i, L) => (p.ox < 40 && Math.abs(p.z) < Math.abs(L[b].z) ? i : b), 0)]; return { x: p.ox - V2 * (t - DROP), y: p.y, z: p.z }; }
  /** Jumps to a moment without playing what lies between. */
  cut(t) { const j = t - this.t; if (j > 6) this.b.fx.clear(); for (const f of this.pyres) f.t += Math.max(0, j); this.t = t; while (this.at < this.bombs.length && this.bombs[this.at].ti < t) this.at++; }
  /** How loud the engines are, 0 to 1. */
  get hum() { const t = this.t; return Math.max(smooth(-19, -1, t) * (1 - smooth(12, 19, t)), smooth(14, DROP, t) * (1 - smooth(DROP + 5, DROP + 16, t)) * 0.7); }
  /** Puts the books back the way the night left them and clears what is left of the last wave. */
  finish() { if (this.done) return; this.done = true; for (const g of this.hums) this.b.sound?.hush(g, 2.5); const S = this.sim, K = this.kept; if (this.t < RAID.end - 8) this.cut(RAID.end - 8); this.sea.meet(); S.monsters.length = 0; S.gold = K.gold; S.stats = K.stats; S.total = K.total; }

  _bomb(b) {
    const S = this.sim; let { x, z } = b; const big = this.t > 0.8 && S.monsters.find((m) => m.def.boss && !m.dead); if (big && Math.random() < 0.3) { x = big.x + (Math.random() - 0.5) * 7; z = big.z + (Math.random() - 0.5) * 7; } // the biggest of them gets a good share
    const near = S.monsters.filter((m) => !m.dead && Math.abs(m.x - x) < 24 && Math.abs(m.z - z) < 24 && m.x > coast(m.z) + 16); if (near.length && Math.random() < 0.6) { const m = near[(Math.random() * near.length) | 0]; x = m.x + (Math.random() - 0.5) * 3; z = m.z + (Math.random() - 0.5) * 3; }
    const ours = (l, r) => l.some((s) => !s.dead && Math.abs(s.x - x) < r && Math.abs(s.z - z) < r); if (ours(S.soldiers, 15) || ours(S.wounded.map((w) => ({ x: w.x, z: w.z })), 15) || ours(S.vehicles, 15) || ours(S.structs, 11)) return; // not one of them falls on us
    const hole = this.holes < 90 && Math.random() < 0.3; if (hole) this.holes++; if (this.pyres.length < 26 && Math.random() < 0.09 && x < coast(z) + 92) this.pyres.push({ x, z, t: 0, k: 0.7 + Math.random() * 0.8 }); S.blast(x, Math.max(0, S.map.height(x, z)), z, 9.5, 4000, { k: 'bomb', crater: hole ? 4 : 0 });
  }
  frame(sim, dt, cp) {
    const B = this.b, P = B.props, t = (this.t += dt), time = B.time; if (sim !== this.sim) return; while (this.at < this.bombs.length && this.bombs[this.at].ti <= t) { if (!this.done) this._bomb(this.bombs[this.at]); this.at++; } if (!Raid.ready || !P['raid:bomber']) return;
    const plane = (p, x, y, kind, size) => { const prop = P[kind === 'b17' ? 'raid:bomber' : 'raid:lift']; if (x < -900 || x > 2600 || !B._vis(x, y, p.z, 20)) return; const d = Math.hypot(x - cp.x, y - cp.y, p.z - cp.z), w = time * 0.5 + p.w, px = (size * B.pxk) / d; q.setFromEuler(e.set(0.012 * Math.sin(w), WEST + 0.01 * Math.sin(w * 0.7), 0.035 * Math.sin(w * 0.8), 'YXZ')); prop.push(px > 260 ? 0 : px > 60 ? 1 : 2, x, y + Math.sin(w) * 0.8, p.z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5, 0.07); if (px > 40) screws(P, kind, x, y + Math.sin(w) * 0.8, p.z, q, time, true, 'raid:whirl'); };
    for (const p of this.bombers) plane(p, p.ox - V * t, p.y, 'b17', 31); for (const p of this.lifts) plane(p, p.ox - V2 * (t - DROP), p.y, 'c47', 29);
    for (let i = this.at; i < this.bombs.length; i++) { const b = this.bombs[i], u = t - (b.ti - b.T); if (b.ti - this.far > t) break; if (u < 0) continue; const x = b.x + V * (b.T - u), y = b.y0 - 0.5 * FALL * u * u, z = lerp(b.z0, b.z, u / b.T); if (!B._vis(x, y, z, 2)) continue; q.setFromUnitVectors(Z, ax.set(-V, -FALL * u, 0).normalize()); P['raid:bomb'].push(0, x, y, z, 1.9, q.x, q.y, q.z, q.w); }
    for (const f of this.pyres) { f.t += dt; const k = f.k * clamp(1.15 - f.t / 34); if (k > 0 && Math.random() < dt * 5) { const c = 0.16 + 0.1 * Math.random(); B.fx.add(f.x + (Math.random() - 0.5) * 2, Math.max(0, sim.map.height(f.x, f.z)) + 0.8, f.z + (Math.random() - 0.5) * 2, 1.2 + Math.random(), 3.4 * k + Math.random() * 1.6, (Math.random() - 0.5) * 0.9, { s: 1.1 * k, g: 0.95 * k, life: 7 + Math.random() * 4, c: [c, c * 0.95, c * 0.9], a: 0.4, lit: 1, drag: 0.12 }); } } // columns of smoke that stand over the beach afterwards
    this._men(sim, dt, t, cp); this.sea.frame(dt, cp);
  }
  _men(sim, dt, t, cp) {
    const B = this.b, P = B.props, C = B.crowds['raid:men'], G = B.crowds['raid:guns'], M = C.meta;
    for (const m of this.men) {
      if (t < m.te || m.gone) continue; const fell = t - m.te, on = t - m.tl; let x = m.x, z = m.z, y = m.y1, yaw = m.yaw, name = 'kneel', c = 0;
      if (on < 0) { const open = clamp((fell - 0.5) / 1.1), rest = -on; x += DRIFT * rest; z = lerp(m.z, m.zp, clamp(rest / m.down)); y = m.y1 + SINK * rest; { const u = Math.exp(-fell / SLOW) * SLOW; x += V2 * u; y -= SINK * u; } /* he leaves with the speed of the aeroplane, and the air takes it from him */ const s = lerp(0.1, 1, open * open * (3 - 2 * open)) * (1 + 0.1 * Math.sin(clamp(fell - 1.4, 0, 1) * PI)), sw = 0.13 * (1 - 0.4 * open); name = 'hang'; c = B.time + m.sway; yaw = m.yaw + m.spin * Math.sin(B.time * 0.25 + m.sway); if (B._vis(x, y + 5, z, 7)) { q.setFromEuler(e.set(Math.sin(B.time * 1.1 + m.sway) * sw, m.sway, Math.cos(B.time * 0.9 + m.sway) * sw)); P['raid:chute'].push(0, x, y + 1.6 - 1.6 * s, z, s, q.x, q.y, q.z, q.w, 0, 0, 0, 1, m.shade); } } else {
        const drop = clamp(on / 1.7), g = sim.map.height(m.x, m.z); if (B._vis(m.x, g + 2, m.z, 9)) { if (drop < 1) { const f = drop * (2 - drop) * 0.35 + drop * drop * 0.65; q.setFromAxisAngle(ax.set(Math.cos(m.sway), 0, Math.sin(m.sway)), Math.sin(f * 2) * 1.05); P['raid:chute'].push(0, m.x, g - 4.4 * f * f, m.z, 1 - 0.2 * f, q.x, q.y, q.z, q.w, 0, 0, smooth(0, 0.6, drop), 1, m.shade); } if (drop > 0.5) { const k = 1, u = m.x + Math.sin(m.sway) * -5 * 0.8, v = m.z + Math.cos(m.sway) * 5 * 0.8, h = (a, b) => sim.map.height(a, b); q.setFromUnitVectors(UP, ax.set((h(u - k, v) - h(u + k, v)) / (2 * k), 1, (h(u, v - k) - h(u, v + k)) / (2 * k)).normalize()); q2.setFromAxisAngle(UP, m.sway); q.multiply(q2); P['raid:cloth'].push(0, u, h(u, v) + 0.03 - 0.5 * (1 - smooth(0.5, 1, drop)), v, 0.8 + 0.35 * m.shade, q.x, q.y, q.z, q.w, 0, 0, 0, 1, m.shade); } }
        const go = on - m.wait, gone = Math.max(0, go * m.v); if (go > 0 && gone < m.d) { const f = gone / m.d; x = lerp(m.x, m.gx, f); z = lerp(m.z, m.gz, f); yaw = m.run; name = 'run'; c = gone / M.clips.run.speed; } else if (gone >= m.d) { x = m.gx; z = m.gz; name = m.end; c = B.time * (0.85 + m.shade * 0.3) + m.sway; } y = sim.map.height(x, z); }
      if (m.face != null) { let w = yaw - m.face; w = Math.atan2(Math.sin(w), Math.cos(w)); m.face += w * Math.min(1, dt * 7); } else m.face = yaw; if (!B._vis(x, y + 0.9, z, 2.4)) continue; const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z), s = B._pose(m, M, name, c, dt); rowsAt(M.clips[name], Math.max(0, c), out); let l = Math.min(2, B._lod(d, 1.8, 4)); const a = [x, y, z, m.face, out[0], out[1], out[2], s.p, s.m, 1, 0.12 + 0.5 * m.shade, 0, 0, 1.05, 0, 0]; C.push(l, ...a); G.push(Math.max(1, l), ...a);
    }
  }
}
