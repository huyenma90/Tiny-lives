// What comes over the sea after the parachutes: hundreds of Allied ships out of the haze, landing craft that run up on the sand, the men in
// them, and the meeting on the beach. Like the air raid it follows one clock (see RAID in raid.js), so the film can cut about in it.
import { Prop } from './props.js';
import { build } from './kit.js';
import { rowsAt } from './crowd.js';
import { WAKE, plates } from './ships.js';
import { model, texture } from './assets.js';
import { PI, WEST, SEA, KIND, FLOOR, SILL, RAMP, SPEED, DOWN, planShips, planLanding, planMeeting, shipAt } from './landing.js';
import { planStand } from './bombing.js';
import { Banner } from './flag.js';
import { coast, FLAG } from '../sim/map.js';
import { clamp, lerp, smooth } from '../sim/util.js';
import * as THREE from 'three';

const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), n = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), out = [0, 0, 0, 0];
/** How much of the ships and of the balloons over them the mist lets through, and which of them it covers. */
const VEIL = { value: 1 }, HIGH = { value: 1 }, BIG = ['cruiser', 'battleship', 'lst', 'liberty', 'balloon'];
export class Fleet {
  constructor(raid, { low = false } = {}) { this.raid = raid; this._veil(raid.b, 1); this.b = raid.b; this.sim = raid.sim; this.low = low; this.ships = planShips(low); this.boats = []; this.men = []; this.roles = new Map(); this.guns = []; this.guests = []; }
  /** The same ships before the film, while the last men hold on: nothing but shadows that the morning mist slowly gives up. Nobody says a word about them. */
  static afar(B, low) { return Object.assign(Object.create(Fleet.prototype), { b: B, ships: planShips(low) }); }
  /** What can be made out of them at moment `t` of the film's clock, when `k` of the two minutes is over: nothing at first, never more than a shape. */
  loom(t, k, cp) { const seen = 0.46 * smooth(0.12, 1, k); if (seen < 0.01) return; this._veil(this.b, seen, 0.2 * smooth(0.5, 1, k)); /* the balloons stand dark against the sky: too plain a hint, and easily taken for creatures on wings */ this._ships(t, cp); }
  /** Seen through mist they are drawn over sky and sea, which shine through them. */
  _veil(B, k, high = k) { const was = VEIL.value < 1; VEIL.value = k; HIGH.value = high; if (was === k < 1) return; for (const n of BIG) { const p = B.props[`sea:${n}`]; if (!p) continue; p.material.transparent = k < 1; for (const l of p.lods) l.mesh.renderOrder = k < 1 ? 2.5 : 0; } }
  static async load(B) {
    const [cruiser, battleship, boat, gewehr, mp40, kar98, kit] = await Promise.all([model('cruiser'), model('battleship'), model('lcvp'), model('gewehr'), model('mp40'), model('kar98'), texture('ground/kit.webp')]), P = (name, a, capacity, o = {}) => { const p = new Prop(a.meta, { map: a.map, normalMap: a.normalMap, capacity, ...o }); B.props[name] = p; B.group.add(p.group); }, made = (s) => ({ meta: build(s), map: kit });
    P('sea:cruiser', cruiser, 60, { shadow: false, veil: VEIL, emissive: plates(7, 15.6, 72) }); P('sea:battleship', battleship, 8, { shadow: false, veil: VEIL, emissive: plates(7.5, 14, 70) }); P('sea:lcvp', boat, 260); P('sea:lst', made('lst'), 90, { shadow: false, veil: VEIL, emissive: plates(0, 6.4) }); P('sea:liberty', made('liberty'), 64, { shadow: false, veil: VEIL, emissive: plates(0, 7) }); P('sea:balloon', made('balloon'), 90, { shadow: false, veil: HIGH }); P('sea:wake', made('wake'), 420, WAKE); B.props['sea:wake'].group.traverse((o) => { o.renderOrder = 3; }); /* over the sea, which is drawn second */ for (const [k, a] of Object.entries({ gewehr, mp40, kar98 })) P(`lay:${k}`, a, 24);
  }
  /** Once the last bomb has fallen it is known where a boat can run up and where its men find room between the craters and the wrecks. */
  land() { if (!this.boats.length) Object.assign(this, planLanding(this.sim, { low: this.low })); }
  /** The last of us who still hold together, with the others all round them. */
  stand() { if (this.site) return; const s = (this.site = planStand(this.sim)); this.sim.corpses = this.sim.corpses.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) > 17); }
  /** Is this place inside the ring? Then whoever stood there by chance makes room. */
  ring(x, z) { const s = this.site; return !!s && this.raid.t < SEA.meet && Math.hypot(x - s.x, z - s.z) < 19; }
  /** Brings both sides together: from now on our men stand where planMeeting puts them, and whoever or whatever was there before makes room. */
  meet() { if (this.place) return; Object.assign(this, planMeeting(this.sim, this.yard?.map((r) => r.m))); for (const m of [...this.men, ...this.raid.men]) if (this._here(m.gx, m.gz)) m.gone = true; this.sim.corpses = this.sim.corpses.filter((c) => !this._here(c.x, c.z)); }
  /** Whoever is nearest to the mast takes the line, and a few come to watch. */
  strike() {
    if (this.yard) return; const map = this.sim.map, [fx, fz] = FLAG, men = this.sim.soldiers.filter((m) => !m.dead && !m.ride && !m.inside && !m.fall && ['rifle', 'smg', 'sniper'].includes(m.k)).sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz)); while (men.length < 6) men.push(this.sim._soldier('rifle', fx, fz)); this.yard = [[0.12, 0.4], [-0.9, 3.6], [1.5, 4.3], [2.3, 3.9], [-2.2, 4.6], [3.5, 5]].map(([a, r], i) => { const x = fx + 0.02 + Math.sin(a) * r, z = fz + 0.17 + Math.cos(a) * r; return { m: men[i], x, z, y: map.height(x, z), yaw: Math.atan2(fx + 0.02 - x, fz + 0.17 - z), name: i ? 'stand' : 'haul' }; });
  }
  _here(x, z) { const p = this.place; return Math.abs(z - p.z) < 21 && x - p.x > -13 && x - p.x < 17; }
  /** What one of our own men does once the film has taken him over: at the mast, in the meeting, in the ring, or wherever the parachutes have found him. Nothing if he is not in it, 'away' if he would stand in its way. `arm`: what he still holds in his hands. */
  role(m) { const y = this.yard?.find((r) => r.m === m), up = y && this.raid.t > SEA.flag + 17.5; if (y) return { ...y, name: up ? 'stand' : y.name }; if (this.yard && !m.ride && !m.inside && Math.hypot(m.x - FLAG[0], m.z - FLAG[1]) < 6.5) return 'away'; const r = this.roles.get(m), t = this.raid.t, map = this.sim.map; if (r) return { x: r.x, z: r.z, y: map.height(r.x, r.z), yaw: r.yaw, name: r.flag ? 'banner' : t < r.up ? 'stand' : t < SEA.free ? 'yield' : r.rest };
    if (this.place && !m.ride && this._here(m.x, m.z)) return 'away'; const h = t < SEA.meet && this.site?.ours.get(m); if (h) { const on = t < h.lay; return { ...h, y: map.height(h.x, h.z), name: on ? h.name : h.rest, arm: on ? m.arm.d.model : null }; } if (!m.ride && this.ring(m.x, m.z)) return 'away';
    const p = this.raid.pins?.get(m); if (!p || t < p.from) return null; const over = t - SEA.flag - 14 - p.up; return { ...p, y: map.height(p.x, p.z), name: over < 0 ? p.name : over < 16 ? 'yield' : p.rest, arm: over < 0 && (p.name === 'aim' || p.name === 'kneel') ? m.arm.d.model : null }; }
  /** Where a ship is, for a camera that sails along. */
  ship(t, kind = 'cruiser') { const s = (this.pick ??= this.ships.filter((s) => s.kind === kind).sort((a, b) => a.x + Math.abs(a.z) * 0.7 - b.x - Math.abs(b.z) * 0.7)[0]), [x, z] = this._at(s, t); return { x, y: 0, z, yaw: s.yaw }; }
  /** The first boat to touch the sand near the middle: where its ramp comes down. */
  boat() { const b = (this.pick2 ??= this.boats.filter((b) => Math.abs(b.z) < 45).sort((a, b) => a.tl + Math.abs(a.z) * 0.02 - b.tl - Math.abs(b.z) * 0.02)[0]); return { x: b.x - SILL[1] - 2, y: 0, z: b.z }; }
  _at(s, t) { return shipAt(s, t); }

  frame(dt, cp) {
    const t = this.raid.t, B = this.b, P = B.props; if (!P['sea:wake']) return; this._ships(t, cp); this._banner(dt); if (t < SEA.from) return; this._boats(t, cp); this._men(t, dt, cp); this._guests(t, dt, cp); this._ring(t, dt, cp); const laid = this.site && t < SEA.meet ? [...this.site.ours.values()].filter((o) => t >= o.lay + 0.35).map((o) => o.gun) : [];
    for (const g of [...this.guns, ...laid]) { const p = P[`lay:${g.k}`] || P['lay:gewehr'], y = this._ground(g.x, g.z); q2.setFromAxisAngle(UP, g.a); q.multiply(q2).multiply(q2.setFromAxisAngle(v.set(0, 0, 1), g.flip * PI * 0.47)); p.push(0, g.x, y + 0.035, g.z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5); }
  }
  /** The white sheet in front of our line. */
  _banner(dt) { const B = this.b, r = [...this.roles.values()].find((r) => r.flag); if (r && !B.banner) B.group.add((B.banner = new Banner()).group); if (B.banner) { B.banner.group.visible = !!r; if (r) B.banner.update(dt, r.x, this.sim.map.height(r.x, r.z), r.z, r.yaw, B.sky.wind, B.wet); } }
  /** Height of the ground, and `q` laid along its slope. */
  _ground(x, z) { const h = (a, b) => this.sim.map.height(a, b), k = 0.5; q.setFromUnitVectors(UP, n.set((h(x - k, z) - h(x + k, z)) / (2 * k), 1, (h(x, z - k) - h(x, z + k)) / (2 * k)).normalize()); return h(x, z); }
  _wake(x, z, yaw, l, k) { const p = this.b.props['sea:wake']; q2.setFromAxisAngle(UP, yaw); p.push(0, x, 0.16 + l * 0.002, z, l, q2.x, q2.y, q2.z, q2.w, 0, 0, 0, 1, 0.5, 0, 0, k); }
  _ships(t, cp) {
    const B = this.b, P = B.props, time = B.time; for (const s of this.ships) {
      const small = s.kind === 'lcvp'; if (small && t < SEA.from) continue; const K = KIND[s.kind], [x, z] = this._at(s, t), d = Math.hypot(x - cp.x, z - cp.z), top = s.balloon ? s.balloon + 10 : 0;
      if (top && B._vis(x, top, z, 14)) { const w = time * 0.22 + s.w; q.setFromEuler(e.set(0.1 + 0.05 * Math.sin(w * 1.7), WEST + 0.5 + 0.3 * Math.sin(w), 0.04 * Math.sin(w * 1.3), 'YXZ')); P['sea:balloon'].push(0, x + 3 * Math.sin(w), top, z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, s.shade); }
      if (!B._vis(x, 12, z, K.l * 0.6)) continue; const p = P[`sea:${K.of || s.kind}`], px = (K.l * B.pxk) / d, w = time * (small ? 1.5 : 0.35) + s.w; q.setFromEuler(e.set((small ? 0.045 : 0.006) * Math.sin(w), s.yaw, (small ? 0.05 : 0.01) * Math.sin(w * 0.8 + 1), 'YXZ'));
      p.push(Math.min(p.lods.length - 1, small ? (px > 200 ? 0 : px > 60 ? 1 : 2) : px > 900 ? 0 : px > 330 ? 1 : px > 110 ? 2 : 3), x, -K.dip * 1 + (small ? 0.18 : 0.25) * Math.sin(w * 1.1), z, K.s || 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, s.shade); if (px > 24 && t < SEA.stop) this._wake(x, z, s.yaw, K.l * 0.96, small ? 1 : 0.35 + s.v * 0.13); if (small && d < 110) this._crew(s, x, z, w, cp);
    }
  }
  /** The men standing in a boat that waits for its turn, when the camera is near enough to miss them. */
  _crew(s, x, z, w, cp) { s.crew ??= Array.from({ length: 12 }, (_, i) => ({ side: (i % 2 ? 0.52 : -0.52) + 0.08 * Math.sin(i * 7 + s.w), at: 3.6 - (i >> 1) * 1.15 + 0.12 * Math.sin(i * 5 + s.w), shade: (Math.sin(i * 12.9 + s.w * 78) * 437.5 % 1 + 1) % 1, sway: i * 1.7 + s.w, face: null })); const a = Math.sin(s.yaw), c = Math.cos(s.yaw), lift = 0.045 * Math.sin(w), y = -KIND.lcvp.dip + 0.18 * Math.sin(w * 1.1) + FLOOR; for (const m of s.crew) this._put(m, x + a * m.at + c * m.side, y - m.at * lift, z + c * m.at - a * m.side, s.yaw, 'idle', this.b.time * 0.9 + m.sway, 0.02, cp); }
  /** Where a boat of the first waves is: it runs in, slows down as the keel touches, and stays. */
  _in(b, t) { const u = b.tl - t, d = u > 0 ? SPEED * (u > 2 ? u - 1 : (u * u) / 4) : 0, on = smooth(14, 0, d); return { x: b.x + d, y: lerp(-KIND.lcvp.dip + 0.16 * Math.sin(this.b.time * 1.5 + b.w), b.y, on), d, roll: (1 - on) * 0.05 * Math.sin(this.b.time * 1.2 + b.w), open: clamp((t - b.tl - 0.25) / DOWN) }; }
  _boats(t, cp) {
    const B = this.b, P = B.props['sea:lcvp']; for (const b of this.boats) { const a = (b.now = this._in(b, t)); if (!B._vis(a.x, 1, b.z, 8)) continue; const px = (11 * B.pxk) / Math.hypot(a.x - cp.x, a.y - cp.y, b.z - cp.z), o = a.open * a.open; q.setFromEuler(e.set(a.d > 0 ? 0.03 * Math.sin(B.time * 1.5 + b.w) : 0, b.yaw, a.roll, 'YXZ')); P.push(px > 200 ? 0 : px > 60 ? 1 : 2, a.x, a.y, b.z, 1, q.x, q.y, q.z, q.w, 0, -1.56 * o, 0, 1, b.shade); if (a.d > 0.3) this._wake(a.x, b.z, b.yaw, 10.6, clamp(a.d / 6) * 1.1); }
  }
  _put(m, x, y, z, yaw, name, c, dt, cp, scale = 1.03) {
    const B = this.b, C = B.crowds['raid:men'], G = B.crowds['raid:guns'], M = C.meta; if (m.face != null) { let w = yaw - m.face; w = Math.atan2(Math.sin(w), Math.cos(w)); m.face += w * Math.min(1, dt * 7); } else m.face = yaw; if (!B._vis(x, y + 0.9, z, 2.4)) return;
    const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z), s = B._pose(m, M, name, c, dt); rowsAt(M.clips[name], Math.max(0, c), out); const l = Math.min(2, B._lod(d, 1.8, 4)), a = [x, y, z, m.face, out[0], out[1], out[2], s.p, s.m, 1, 0.12 + 0.5 * m.shade, 0, 0, scale, 0, 0]; C.push(l, ...a); G.push(Math.max(1, l), ...a);
  }
  _men(t, dt, cp) {
    const B = this.b, M = B.crowds['raid:men'].meta, map = this.sim.map, tip = SILL[1] + RAMP * 0.99; if (t > SEA.meet - 6) { for (const m of this.men) if (!m.gone) this._put(m, m.gx, map.height(m.gx, m.gz), m.gz, WEST, m.end, B.time * (0.85 + m.shade * 0.3) + m.sway, dt, cp); return; }
    for (const m of this.men) {
      const b = m.b, a = b.now || this._in(b, t), go = Math.max(0, t - b.tl - 0.25 - DOWN * 0.8 - m.off); let x, y, z = b.z + m.side, yaw = WEST, name = 'idle', c = B.time * 0.9 + m.sway; const walked = go * m.v, l = m.at + walked; // along the boat, towards the bow
      if (l < tip) { x = a.x - l; y = a.y + (l < SILL[1] ? FLOOR + (SILL[0] - FLOOR) * smooth(3.8, SILL[1], l) : lerp(SILL[0], map.height(b.x - tip, b.z) - a.y, (l - SILL[1]) / (tip - SILL[1]))) + 0.02; if (go > 0) { name = 'run'; c = walked / M.clips.run.speed; } }
      else { const x0 = b.x - tip, D = Math.hypot(m.gx - x0, m.gz - z), r = l - tip, f = Math.min(1, r / Math.max(0.1, D)); x = lerp(x0, m.gx, f); z = lerp(z, m.gz, f); y = map.height(x, z); yaw = f < 1 ? Math.atan2(m.gx - x0, m.gz - (b.z + m.side)) : WEST; if (f < 1) { name = 'run'; c = walked / M.clips.run.speed; } else name = m.end; if (f < 1 && y < 0.1 && Math.random() < dt * 9 && B._vis(x, 1, z, 2)) B.fx.splash(x, z, 0.5); }
      this._put(m, x, y, z, yaw, name, c, dt, cp);
    }
  }
  _ring(t, dt, cp) { const B = this.b; if (this.site && t < SEA.meet) for (const m of this.site.theirs) this._put(m, m.gx, this.sim.map.height(m.gx, m.gz), m.gz, m.yaw, m.end, B.time * (0.85 + m.shade * 0.3) + m.sway, dt, cp); }
  _guests(t, dt, cp) {
    const B = this.b, M = B.crowds['raid:men'].meta, W = M.clips.walk.speed; for (const m of this.guests) { const D = Math.hypot(m.gx - m.x, m.gz - m.z), r = Math.max(0, t - m.t0) * W * 1.06, f = Math.min(1, r / D), x = lerp(m.x, m.gx, f), z = lerp(m.z, m.gz, f); this._put(m, x, this.sim.map.height(x, z), z, f < 1 ? Math.atan2(m.gx - m.x, m.gz - m.z) : m.yaw, f < 1 ? 'walk' : t < SEA.free ? m.end : m.rest, f < 1 ? r / W : B.time * (0.85 + m.shade * 0.3) + m.sway, dt, cp); }
  }
}
