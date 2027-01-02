// The last morning: hundreds of Allied bombers come in from the sea and bomb the whole beach, then hundreds of men come down on parachutes on every side, then the fleet (fleet.js).
// Everything here follows from one clock, so the film can cut forward by setting it. Nothing of it is saved. Where things are is worked out in bombing.js.
import { Prop } from './props.js';
import { Crowd, rowsAt } from './crowd.js';
import { build } from './kit.js';
import { screws, WHIRL } from './airscrew.js';
import { Fleet } from './fleet.js';
import { model, texture } from './assets.js';
import { coast } from '../sim/map.js';
import { clamp, lerp, smooth } from '../sim/util.js';
import { RAID, V, FALL, V2, DROP, SLOW, planRaid, planDrop, planPins, spared, hit, settle, hang } from './bombing.js';
import * as THREE from 'three';

const PI = Math.PI, WEST = -PI / 2, NEAR = 13; // NEAR: no parachute comes this close to the camera
const out = [0, 0, 0, 0], at = {}, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), ax = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
export class Raid {
  constructor(battle, sim, { low = false } = {}) { this.b = battle; this.sim = sim; this.low = low; Object.assign(this, planRaid(sim, { rows: low ? 5 : 6 })); this.men = []; this.safe = new Set(); this.jolt = 0; this.t = RAID.from; this.at = 0; this.far = Math.max(...this.bombs.map((b) => b.T)); this.holes = 0; this.hums = []; this.pyres = []; this.sea = new Fleet(this, { low }); this.kept = { gold: sim.gold, stats: structuredClone(sim.stats), total: { ...sim.total }, fallen: [...sim.fallen], born: sim.born }; Raid.load(battle).catch(() => {}); }
  /** Fetches the models ahead of time. */
  static async load(B) {
    if (B.raidKit) return B.raidKit; return (B.raidKit = (async () => {
      const [bomber, lift, man, gun, kit] = await Promise.all([model('b17'), model('c47'), model('trooper'), model('garand'), texture('ground/kit.webp'), Fleet.load(B)]), P = (n, a, capacity, o = {}) => { const p = new Prop(a.meta, { map: a.map, normalMap: a.normalMap, capacity, ...o }); B.props[n] = p; B.group.add(p.group); };
      P('raid:bomber', bomber, 300, { shadow: false }); P('raid:lift', lift, 60, { shadow: false }); P('raid:whirl', { meta: build('whirl'), map: kit }, 1400, WHIRL); P('raid:radial', { meta: build('radial'), map: kit }, 400, { shadow: false }); P('raid:bomb', { meta: build('bomb'), map: kit }, 520, { shadow: false }); P('raid:chute', { meta: build('chute'), map: kit }, 640, { slump: 5.3, emissive: 'if (vL.y > 5.2) outgoingLight += diffuseColor.rgb * vec3(1., .74, .5) * .55 * uSkyC.r * 2.4;' }); P('raid:cloth', { meta: build('cloth'), map: kit }, 640);
      const c = new Crowd(man.meta, { map: man.map, normalMap: man.normalMap, capacity: 1400, params: { roughness: 1, metalness: 1, side: THREE.DoubleSide } }), g = new Crowd(gun.meta, { map: gun.map, bones: c.bones, rigidTo: man.meta.weapon, capacity: 1400, params: { roughness: 1, metalness: 1 } }); B.crowds['raid:men'] = c; B.crowds['raid:guns'] = g; B.group.add(c.group, g.group); this.ready = true; return true;
    })());
  }
  /** Where the aeroplane is that the film flies along with: one of the bombers near the middle, one of the transports. */
  bomber(t) { const p = this.bombers[this.pick ??= this.bombers.reduce((b, p, i, L) => (p.ox < 120 && Math.abs(p.z + 20) < Math.abs(L[b].z + 20) ? i : b), 0)]; return { x: p.ox - V * t, y: p.y, z: p.z }; }
  lift(t) { const p = this.lifts[this.pick2 ??= this.lifts.reduce((b, p, i, L) => (p.ox < 40 && Math.abs(p.z) < Math.abs(L[b].z) ? i : b), 0)]; return { x: p.ox - V2 * (t - DROP), y: p.y, z: p.z }; }
  /** Jumps to a moment without playing what lies between. What the bombs in between would have done has been done. */
  cut(t) { const j = t - this.t; if (j > 6) this.b.fx.clear(); for (const f of this.pyres) f.t += Math.max(0, j); if (j > 0) for (const v of this.sim.vehicles) { if (v.burn > 0) v.burn = Math.max(Math.random() * 5, v.burn - j); else if (v.dead) v.deadT = (v.deadT || 0) + j; } /* what has been burning goes on burning meanwhile */ this.t = t; this.jolt = 0; for (const m of this.men) m.hide = false; this._quietly(() => { while (this.at < this.bombs.length && this.bombs[this.at].ti < t) this._bomb(this.bombs[this.at++]); }); this._settle(); if (j > 6) for (let i = 0; i < 46; i++) { this.b._burning(this.sim, 0.13); for (const f of this.pyres) if (Math.random() < 0.65) this._smoke(f); this.b.fx.update(0.13); } /* what burns has been burning all along */ }
  /** What happens in here is not seen or heard: of all of it only the burnt ground is left, and whoever fell lies where he fell. */
  _quietly(fn) {
    const S = this.sim, n = S.events.length, had = new Set(S.corpses); fn(); let moved = false; for (const v of S.events.splice(n)) { if (v.t === 'blast') { this.b.ground.scar.scorch(v.x, v.z, v.r * 0.62, 0.55); moved ||= !!v.box; } else if (v.t === 'mandown') this.b.ground.scar.blood(v.x, v.z, 1.1, 0.5, true); }
    for (const m of S.corpses) if (!had.has(m)) { m.animT = 6; m.blown = null; } for (const c of [...S.wounded, ...S.bodies]) if (S.t - c.fellT < 0.01) c.fellT = S.t - 9; if (moved) this.b.ground.changed();
  }
  /** The last bomb has fallen: who is left, who jumps down on them, and where the boats will find room between the wrecks. */
  _settle() { if (this.settled || this.at < this.bombs.length) return; this.settled = true; const S = this.sim; this._quietly(() => settle(S)); this.men = planDrop(S, this.lifts, { low: this.low }); this.pins = planPins(S, this.men); this.sea.land(); }
  /** No parachute comes down right in front of the camera: whoever would is left out of this shot. `path`: [moment, x, y, z]. */
  clear(path) { for (const m of this.men) m.hide = path.some(([t, x, y, z]) => t > m.te && t < m.tl + 2 && (hang(m, t, at), Math.hypot(at.x - x, at.y + 4 - y, at.z - z) < NEAR)); }
  /** How loud the engines are, 0 to 1. */
  get hum() { const t = this.t; return Math.max(smooth(-19, -1, t) * (1 - smooth(12, 19, t)), smooth(14, DROP, t) * (1 - smooth(DROP + 5, DROP + 16, t)) * 0.7); }
  /** Puts the books back the way the night left them and clears what is left of the last wave. */
  finish() { if (this.done) return; this.done = true; for (const g of this.hums) this.b.sound?.hush(g, 2.5); const S = this.sim, K = this.kept; S.bombed = true; if (this.t < RAID.end - 8) this.cut(RAID.end - 8); this.sea.meet(); S.monsters.length = 0; S.gold = K.gold; S.stats = K.stats; S.total = K.total; S.fallen = K.fallen; S.born = K.born; }

  _bomb(b) {
    const S = this.sim, soft = b.x < coast(b.z) + 90; S.bombed = true; /* from here on nothing more comes out of the sea */ const hole = this.holes < (b.sea ? 40 : 170) && soft && Math.random() < 0.34; if (hole) this.holes++; if (this.pyres.length < 30 && Math.random() < 0.07 && soft) this.pyres.push({ x: b.x, z: b.z, t: 0, k: 0.7 + Math.random() * 0.8 });
    if (!b.sea && !this.down) { this.down = true; this.safe = spared(S, this.bombs); for (const m of S.soldiers) if (!m.dead && !m.ride && !m.inside) { m.daze = 20; m.path = m.goal = null; } } /* they throw themselves down where they are */ hit(S, b, this.safe, hole ? 3 + Math.random() * 1.6 : 0);
    const c = this.b.stage.camera.position; this.jolt = Math.min(1, this.jolt + 1.3 / (1 + (Math.hypot(c.x - b.x, c.y, c.z - b.z) / 14) ** 2));
  }
  frame(sim, dt, cp) {
    const B = this.b, P = B.props, t = (this.t += dt), time = B.time; if (sim !== this.sim) return; this.jolt *= Math.exp(-dt * 3.2); while (this.at < this.bombs.length && this.bombs[this.at].ti <= t) this._bomb(this.bombs[this.at++]); this._settle(); if (!Raid.ready || !P['raid:bomber']) return;
    const plane = (p, x, y, kind, size) => { const prop = P[kind === 'b17' ? 'raid:bomber' : 'raid:lift']; if (x < -900 || x > 2600 || !B._vis(x, y, p.z, 20)) return; const d = Math.hypot(x - cp.x, y - cp.y, p.z - cp.z), w = time * 0.5 + p.w, px = (size * B.pxk) / d; q.setFromEuler(e.set(0.012 * Math.sin(w), WEST + 0.01 * Math.sin(w * 0.7), 0.035 * Math.sin(w * 0.8), 'YXZ')); prop.push(px > 260 ? 0 : px > 60 ? 1 : 2, x, y + Math.sin(w) * 0.8, p.z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5, 0.07); if (px > 40) screws(P, kind, x, y + Math.sin(w) * 0.8, p.z, q, time, true, 'raid:whirl'); };
    for (const p of this.bombers) plane(p, p.ox - V * t, p.y, 'b17', 31); for (const p of this.lifts) plane(p, p.ox - V2 * (t - DROP), p.y, 'c47', 29);
    for (let i = this.at; i < this.bombs.length; i++) { const b = this.bombs[i], u = t - (b.ti - b.T); if (b.ti - this.far > t) break; if (u < 0) continue; const x = b.x + V * (b.T - u), y = b.y0 - 0.5 * FALL * u * u, z = lerp(b.z0, b.z, u / b.T); if (!B._vis(x, y, z, 2) || Math.hypot(x - cp.x, y - cp.y, z - cp.z) < 11) continue; q.setFromUnitVectors(Z, ax.set(-V, -FALL * u, 0).normalize()); P['raid:bomb'].push(0, x, y, z, 1.9, q.x, q.y, q.z, q.w); }
    for (const f of this.pyres) { f.t += dt; if (Math.random() < dt * 5) this._smoke(f); } // columns of smoke that stand over the beach afterwards
    this._men(sim, dt, t, cp); this.sea.frame(dt, cp);
  }
  /** One puff of the columns of smoke that stand over the beach afterwards. */
  _smoke(f) { const R = Math.random, k = f.k * clamp(1.15 - f.t / 90); if (k <= 0) return; const c = 0.16 + 0.1 * R(); this.b.fx.add(f.x + (R() - 0.5) * 2, Math.max(0, this.sim.map.height(f.x, f.z)) + 0.8, f.z + (R() - 0.5) * 2, 1.2 + R(), 3.4 * k + R() * 1.6, (R() - 0.5) * 0.9, { s: 1.1 * k, g: 0.95 * k, life: 7 + R() * 4, c: [c, c * 0.95, c * 0.9], a: 0.4, lit: 1, drag: 0.12 }); }
  _men(sim, dt, t, cp) {
    const B = this.b, P = B.props, C = B.crowds['raid:men'], G = B.crowds['raid:guns'], M = C.meta;
    for (const m of this.men) {
      if (t < m.te || m.gone || m.hide || this.sea.ring(m.gx, m.gz)) continue; const fell = t - m.te, on = t - m.tl; let x = m.x, z = m.z, y = m.y1, yaw = m.yaw, name = 'kneel', c = 0;
      if (on < 0) { const open = clamp((fell - 0.5) / 1.1); hang(m, t, at); ({ x, y, z } = at); const s = lerp(0.1, 1, open * open * (3 - 2 * open)) * (1 + 0.1 * Math.sin(clamp(fell - 1.4, 0, 1) * PI)), sw = 0.13 * (1 - 0.4 * open); name = 'hang'; c = B.time + m.sway; yaw = m.hang + m.spin * Math.sin(B.time * 0.25 + m.sway); if (B._vis(x, y + 5, z, 7)) { q.setFromEuler(e.set(Math.sin(B.time * 1.1 + m.sway) * sw, m.sway, Math.cos(B.time * 0.9 + m.sway) * sw)); P['raid:chute'].push(0, x, y + 1.6 - 1.6 * s, z, s, q.x, q.y, q.z, q.w, 0, 0, 0, 1, m.shade); } } else {
        const drop = clamp(on / 1.7), g = sim.map.height(m.x, m.z); if (B._vis(m.x, g + 2, m.z, 9)) { if (drop < 1) { const f = drop * (2 - drop) * 0.35 + drop * drop * 0.65; q.setFromAxisAngle(ax.set(Math.cos(m.sway), 0, Math.sin(m.sway)), Math.sin(f * 2) * 1.05); P['raid:chute'].push(0, m.x, g - 4.4 * f * f, m.z, 1 - 0.2 * f, q.x, q.y, q.z, q.w, 0, 0, smooth(0, 0.6, drop), 1, m.shade); } if (drop > 0.5) { const k = 1, u = m.x + Math.sin(m.sway) * -5 * 0.8, v = m.z + Math.cos(m.sway) * 5 * 0.8, h = (a, b) => sim.map.height(a, b); q.setFromUnitVectors(UP, ax.set((h(u - k, v) - h(u + k, v)) / (2 * k), 1, (h(u, v - k) - h(u, v + k)) / (2 * k)).normalize()); q2.setFromAxisAngle(UP, m.sway); q.multiply(q2); P['raid:cloth'].push(0, u, h(u, v) + 0.03 - 0.5 * (1 - smooth(0.5, 1, drop)), v, 0.8 + 0.35 * m.shade, q.x, q.y, q.z, q.w, 0, 0, 0, 1, m.shade); } }
        const go = on - m.wait, gone = Math.max(0, go * m.v); if (go > 0 && gone < m.d) { const f = gone / m.d; x = lerp(m.x, m.gx, f); z = lerp(m.z, m.gz, f); yaw = m.run; name = 'run'; c = gone / M.clips.run.speed; } else if (gone >= m.d) { x = m.gx; z = m.gz; name = m.end; c = B.time * (0.85 + m.shade * 0.3) + m.sway; } y = sim.map.height(x, z); }
      if (m.face != null) { let w = yaw - m.face; w = Math.atan2(Math.sin(w), Math.cos(w)); m.face += w * Math.min(1, dt * 7); } else m.face = yaw; if (!B._vis(x, y + 0.9, z, 2.4)) continue; const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z), s = B._pose(m, M, name, c, dt); rowsAt(M.clips[name], Math.max(0, c), out); let l = Math.min(2, B._lod(d, 1.8, 4)); const a = [x, y, z, m.face, out[0], out[1], out[2], s.p, s.m, 1, 0.12 + 0.5 * m.shade, 0, 0, 1.05, 0, 0]; C.push(l, ...a); G.push(Math.max(1, l), ...a);
    }
  }
}
