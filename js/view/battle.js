// Turns the state of the simulation into pictures: bodies, guns, works, planes, light, weather.
import * as THREE from 'three';
import { Crowd, rowsAt } from './crowd.js';
import { Prop } from './props.js';
import { build } from './kit.js';
import { model, texture } from './assets.js';
import { FX, Rain, Beams, SPR } from './fx.js';
import { U } from './shade.js';
import { clamp, lerp, angDiff } from '../sim/util.js';
import { HQ, coast } from '../sim/map.js';
import { SKIES } from '../sim/data.js';
import { place } from '../sim/sim.js';

const CAPS = { drowned: 1000, husk: 900, crawler: 420, ripper: 220, stalker: 160, bloater: 60, brute: 40, mantis: 130, goonch: 40, worm: 6, leviathan: 3 };
/** Which clips a body uses for each thing it can be doing. */
const CLIPS = {
  drowned: { move: ['walk', 'run'], attack: ['attack', 'attack2'], die: ['die'] }, husk: { move: ['walk', 'run'], attack: ['attack', 'attack2'], die: ['die', 'die2'] }, stalker: { move: ['run'], attack: ['attack'], die: ['die'] }, crawler: { move: ['walk'], attack: ['attack'], die: ['die'] }, ripper: { move: ['walk'], attack: ['attack'], die: ['die'] },
  bloater: { move: ['walk'], attack: ['idle'], die: ['die'] }, brute: { move: ['walk', 'run'], attack: ['attack', 'attack2'], die: ['die'] }, mantis: { move: ['walk'], attack: ['attack'], die: ['die'], fly: 'fly' }, goonch: { move: ['walk'], attack: ['attack'], die: ['die'] }, worm: { move: ['idle'], attack: ['idle'], die: ['idle'] }, leviathan: { move: ['walk'], attack: ['attack', 'roar'], die: ['die'] },
};
/** Structure -> what is drawn: [prop, x, y, z, yaw] in its own frame, 'gun' marks the part that turns. */
const LOOKS = {
  hq: [['@hq', 0, 0, 0]], bags: [['bags', 0, 0, 0]], wire: [['@wire', 0, 0, 0]], hedgehog: [['hedgehog', 0, 0, 0]], teeth: [['teeth', 0, 0, 0]], mines: [], foxhole: [['@foxhole', 0, 0, 0]], nest: [['@nest', 0, 0, 0], ['@tripod', 0, 0, 0.22, 'turn'], ['mg42', 0, 1.07, 0.22, 'mg']],
  casemate: [['@casemate', 0, 0, 0], ['@tripod', 0, 0.6, 0.5, 'turn'], ['mg42', 0, 1.67, 0.5, 'mg']], mortarpit: [['@pit', 0, 0, 0], ['mortar', 0, 0.04, 0.12, 'turn']], pak40: [['pak40', 0, 0, 0.3, 'gun'], ['@bagline', 0, 0, 2.6]], flak88: [['@gunpit', 0, 0, 0], ['flak88', 0, 0, 0, 'gun']], tower: [['tower', 0, 0, 0]], searchlight: [['searchlight', 0, 0, 0.4, 'lamp']], lamp: [['lamp', 0, 0, 0, 'glow']], dump: [['@dump', 0, 0, 0]], aid: [['@aid', 0, 0, 0]], workshop: [['@workshop', 0, 0, 0]],
};
const TALL = { hq: 9, tower: 12, casemate: 4, workshop: 4 };
const out = [0, 0, 0, 0], q = new THREE.Quaternion(), e = new THREE.Euler(), sph = new THREE.Sphere(), v3 = new THREE.Vector3(), C = new THREE.Color();
const LAMP = { r: 1.9, g: 1.25, b: 0.62 };

export class Battle {
  constructor(stage, ground, lights, scenery) {
    Object.assign(this, { stage, ground, lights, scenery }); this.group = new THREE.Group(); this.fx = new FX(); this.rain = new Rain(); this.beams = new Beams(ground.u); this.group.add(this.beams.mesh, this.fx.mesh, this.rain.mesh); stage.scene.add(this.group); this.crowds = {}; this.props = {}; this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4();
    this.flash = []; this.fallen = []; this.bits = []; this.planes = []; this.sky = { ...SKIES.clear }; this.day = 0; this.wet = 0; this.bolt = 0; this.boltT = 8; this.ghost = null; this.shakeAt = null; this.sound = null; this.hide = null; this.bare = null;
  }
  /** Fetches what this night will need, reporting progress 0 to 1. */
  async prepare(sim, onStep = () => {}) {
    const looks = new Set(); for (const w of sim.plan().w) for (const l of (await import('../sim/data.js')).MONSTERS[w[0]].look) looks.add(l); if ([...sim.plan().w].some((w) => w[0] === 'leviathan')) looks.add('drowned').add('husk');
    const props = ['mg42', 'bags', 'hedgehog', 'searchlight', 'lamp', 'crate', '@hq', '@wire', '@foxhole', '@nest', '@tripod', '@dump', '@mine', '@debris', '@chunk', '@plank', '@bomb', 'teeth']; const L = (k) => sim.lvl(k); if (L('concrete')) props.push('@casemate'); else props.push('@casemate'); if (L('mortar')) props.push('mortar', '@pit'); if (L('pak40')) props.push('pak40', '@bagline'); if (L('flak88')) props.push('flak88', '@gunpit'); if (L('tower')) props.push('tower'); if (L('aid')) props.push('@aid'); if (L('workshop')) props.push('@workshop'); if (L('hq')) props.push('@hq2'); if (L('hq') > 1) props.push('@radar'); if (L('halftrack')) props.push('halftrack'); if (L('panzer')) props.push('panzer'); if (L('stuka')) props.push('stuka'); if (L('para')) props.push('ju52', '@chute');
    const jobs = [() => this._soldiers(), ...[...looks].filter((l) => !this.crowds[l]).map((l) => async () => { const a = await model(l); this._crowd(l, a); }), ...props.filter((p) => !this.props[p]).map((p) => () => this._prop(p))]; let n = 0; onStep(0, ''); await Promise.all(jobs.map(async (j) => { await j(); onStep(++n / jobs.length); }));
  }
  _crowd(l, a) { if (this.crowds[l]) return; const c = this.crowds[l] = new Crowd(a.meta, { map: a.map, normalMap: a.normalMap, capacity: CAPS[l] || 100, params: { roughness: 1, metalness: 1, color: new THREE.Color().setScalar({ drowned: 2.1, husk: 1.5, brute: 1.5, leviathan: 1.6, crawler: 1.3 }[l] || 1.25) }, emissive: l === 'stalker' || l === 'leviathan' || l === 'goonch' ? 'outgoingLight += diffuseColor.rgb * diffuseColor.rgb * 0.02;' : null }); this.group.add(c.group); }
  async _soldiers() {
    if (this.men) return; const [s, ...w] = await Promise.all(['soldier', 'gewehr', 'mp40', 'mg42'].map((n) => model(n))); if (this.men) return; this.men = new Crowd(s.meta, { map: s.map, normalMap: s.normalMap, capacity: 200, params: { roughness: 1, metalness: 1 } }); this.group.add(this.men.group); this.arms = {}; ['gewehr', 'mp40', 'mg42'].forEach((n, i) => { const c = new Crowd(w[i].meta, { map: w[i].map, bones: this.men.bones, rigidTo: s.meta.weapon, capacity: 200, params: { roughness: 1, metalness: 1 } }); this.arms[n] = c; this.group.add(c.group); });
  }
  async _prop(name) {
    if (this.props[name]) return; let p; const cap = { bags: 140, '@wire': 110, hedgehog: 110, '@mine': 420, '@debris': 260, '@chunk': 160, '@plank': 160 }[name] || 40; if (name[0] === '@') p = new Prop(build(name.slice(1)), { map: await texture('ground/kit.webp'), capacity: cap }); else { const a = await model(name); p = new Prop(a.meta, { map: a.map, normalMap: a.normalMap, capacity: cap, emissive: name === 'lamp' ? 'if (vL.y > 4.05 && vL.y < 4.55 && vL.x < -.12) outgoingLight += vec3(1., .72, .38) * 9. * vI.w;' : '' }); }
    if (this.props[name]) return; this.props[name] = p; this.group.add(p.group);
  }
  reset() { this.fallen.length = 0; this.bits.length = 0; this.planes.length = 0; this.flash.length = 0; this.fx.clear(); this.day = 0; this.stage.final.uniforms.uSepia.value = 0; }
  freshNight() { this.ground.scar.clear(); this.reset(); }

  // --- things that happen -----------------------------------------------------------------------------------------
  light(x, z, r, c, k, t) { if (this.flash.length < 260) this.flash.push({ x, z, r, c, k, t, T: t }); }
  events(sim, list, cam) {
    const fx = this.fx, S = this.sound, R = Math.random, near = (x, z, d) => Math.hypot(x - cam.x, z - cam.z) + cam.y * 0.5 < d;
    for (const v of list) {
      if (S) S.event(v, cam, sim);
      switch (v.t) {
        case 'shot': { const dx = v.tx - v.x, dz = v.tz - v.z, l = Math.hypot(dx, dz) || 1, mg = v.w === 'mg42'; if (near(v.x, v.z, 330)) { fx.muzzle(v.x, v.y, v.z, dx / l, dz / l, mg ? 1.25 : 1); this.light(v.x + dx / l, v.z + dz / l, mg ? 8 : 6, [1.5, 0.95, 0.45], mg ? 0.9 : 0.7, 0.07); } if (v.n % (mg ? 4 : v.w === 'mp40' ? 3 : 2) === 0 || v.hero) fx.tracer(v.x, v.y, v.z, v.tx, v.ty, v.tz, { bright: mg ? 1.2 : 0.75, c: mg ? [1, 0.6, 0.24] : [1, 0.75, 0.42] }); if (near(v.tx, v.tz, 210)) fx.impact(v.tx, v.ty, v.tz, v.surf, v.hero ? 1.25 : 1); break; }
        case 'cannon': { const dx = Math.sin(v.yaw), dz = Math.cos(v.yaw), big = v.w !== 'mortar'; fx.muzzle(v.x, v.y, v.z, dx, dz, big ? 5 : 2.2); this.light(v.x, v.z, big ? 26 : 12, [1.7, 1.05, 0.5], big ? 2.2 : 1.1, 0.14); for (let i = 0; i < (big ? 14 : 4); i++) fx.add(v.x + dx * R() * 2, v.y - 0.2, v.z + dz * R() * 2, dx * (3 + R() * 7) + (R() - 0.5) * 3, 0.5 + R() * 1.4, dz * (3 + R() * 7) + (R() - 0.5) * 3, { s: 0.5, g: 1.5, life: 1.4 + R(), c: [0.7, 0.68, 0.64], a: 0.34, lit: 1, drag: 3 }); if (big) { fx.dust(v.x, sim.map.height(v.x, v.z), v.z, 9, [0.8, 0.7, 0.52], 2.4); this.shake(v.x, v.z, 0.25); } break; }
        case 'blast': { const gas = v.k === 'gas'; fx.blast(v.x, v.y, v.z, v.r, v.surf, gas ? 'gas' : v.k); if (!gas && v.k !== 'slam' && v.k !== 'spit' && v.k !== 'erupt') { this.light(v.x, v.z, 14 + v.r * 5, [1.8, 0.95, 0.4], 1.6 + v.r * 0.3, 0.32 + v.r * 0.03); this.ground.scar.scorch(v.x, v.z, v.r * 0.62, 0.55); } else if (gas) this.ground.scar.blood(v.x, v.z, 4, 0.5); if (v.box) this.ground.changed(); this.shake(v.x, v.z, v.r * 0.075); break; }
        case 'ground': this.ground.changed(); break;
        case 'die': { const m = v.m; if (R() < 0.75) this.ground.scar.blood(v.x, v.z, 0.7 + m.r * 1.3 * R() + m.r, 0.3 + R() * 0.25); if (near(v.x, v.z, 170)) for (let i = 0; i < 5; i++) fx.add(v.x, v.y + (m.air || 0) + m.def.h * 0.5, v.z, (R() - 0.5) * 3, R() * 2.4, (R() - 0.5) * 3, { s: 0.09 + R() * 0.12 * m.r * 2, g: 0.5, life: 0.5, c: [0.14, 0.17, 0.05], a: 0.8, k: i & 1 ? SPR.clod : SPR.smoke, grav: 7, lit: 1 }); break; }
        case 'mandown': this.fallen.push({ m: v.s, x: v.s.x, y: v.s.y, z: v.s.z, yaw: v.from ?? v.s.yaw, t: 0, clip: R() < 0.5 ? 'die' : 'die2', arm: v.s.arm.d.model, shade: v.s.shade }); this.ground.scar.blood(v.x, v.z, 1, 0.5); if (this.fallen.length > 60) this.fallen.shift(); break;
        case 'emerge': if (near(v.x, v.z, 260)) fx.splash(v.x, v.z, 0.7 + v.r); break;
        case 'stomp': fx.dust(v.x, Math.max(0, v.y), v.z, 5, v.y < 0.2 ? [0.7, 0.8, 0.9] : [0.75, 0.66, 0.5], v.r); this.shake(v.x, v.z, 0.05 * v.r); break;
        case 'burrow': fx.dust(v.x, v.y, v.z, 2, [0.85, 0.74, 0.55], 1.8); break;
        case 'erupt': fx.blast(v.x, v.y, v.z, v.down ? 4 : 8, sim.map.surface(v.x, v.z), 'erupt'); this.shake(v.x, v.z, 0.6); break;
        case 'claw': if (v.tk !== 'm') fx.dust(v.x, v.y, v.z, v.big ? 6 : 2, [0.7, 0.62, 0.48], v.big ? 1.3 : 0.5); else for (let i = 0; i < 4; i++) fx.add(v.x, v.y, v.z, (R() - 0.5) * 3, R() * 2, (R() - 0.5) * 3, { s: 0.09, g: 0.3, life: 0.4, c: [0.35, 0.02, 0.02], a: 0.85, k: SPR.clod, grav: 7, lit: 1 }); break;
        case 'stab': for (let i = 0; i < 3; i++) fx.add(v.x, v.y, v.z, (R() - 0.5) * 2, R() * 2, (R() - 0.5) * 2, { s: 0.08, g: 0.3, life: 0.4, c: [0.16, 0.2, 0.05], a: 0.9, k: SPR.clod, grav: 7, lit: 1 }); break;
        case 'work': fx.dust(v.x + (R() - 0.5) * 2, v.y + 0.2, v.z + (R() - 0.5) * 2, 2, [0.75, 0.66, 0.5], 0.6); break;
        case 'built': fx.dust(v.x, v.y, v.z, 10, [0.75, 0.66, 0.5], 1.6); break;
        case 'wreck': this._wreck(v); break;
        case 'land': fx.dust(v.x, v.y, v.z, 4, [0.7, 0.62, 0.5], 0.8); break;
        case 'ash': for (let i = 0; i < 8 + v.r * 6; i++) fx.add(v.x + (R() - 0.5) * v.r, v.y + R() * v.r, v.z + (R() - 0.5) * v.r, (R() - 0.5) * 1.2, 0.8 + R() * 1.6, (R() - 0.5) * 1.2, i % 2 ? { s: 0.35 + v.r * 0.2, g: 0.7, life: 1.6 + R(), c: [0.24, 0.23, 0.22], a: 0.5, lit: 1, drag: 0.8 } : { s: 0.05, life: 1.2 + R(), c: [6, 2.4, 0.6], k: SPR.dot, add: 1 }); break;
        case 'smoulder': fx.add(v.x + (R() - 0.5) * v.r, v.y, v.z + (R() - 0.5) * v.r, 0, 1.3, 0, { s: 0.3 + v.r * 0.2, g: 0.5, life: 1.1, c: [0.5, 0.48, 0.46], a: 0.4, lit: 1 }); break;
        case 'tracks': fx.dust(v.x - Math.sin(v.yaw) * 3, v.y, v.z - Math.cos(v.yaw) * 3, 1, [0.6, 0.52, 0.4], 1); break;
        case 'spit': for (let i = 0; i < 6; i++) fx.add(v.x, v.y, v.z, (R() - 0.5) * 3, R() * 2, (R() - 0.5) * 3, { s: 0.2, g: 0.6, life: 0.5, c: [0.35, 0.6, 0.12], a: 0.7, lit: 1 }); break;
        case 'stuka': this.planes.push({ k: 'stuka', t: 0, T: 10, x: v.x, z: v.z, gy: sim.map.height(v.x, v.z) }); break;
        case 'ju52': this.planes.push({ k: 'ju52', t: 0, T: 13, x: v.x, z: v.z, gy: sim.map.height(v.x, v.z) }); break;
        case 'fall': this._fall(v); break;
        default:
      }
    }
  }
  shake(x, z, k) { const c = this.stage.camera.position, d = Math.hypot(x - c.x, z - c.z) + c.y * 0.6; if (this.rig) this.rig.shake = Math.min(1.6, this.rig.shake + (k * 16) / (d + 12)); }
  bit(k, x, y, z, vx, vy, vz, s = 1, life = 60) { if (this.bits.length > 420) this.bits.shift(); this.bits.push({ k, x, y, z, vx, vy, vz, s, t: 0, life, q: new THREE.Quaternion().random(), ax: new THREE.Vector3().randomDirection(), w: 3 + Math.random() * 8, rest: false, shade: Math.random() }); }
  _wreck(v) { const R = Math.random, stone = ['casemate', 'teeth'].includes(v.k), n = v.k === 'casemate' ? 34 : v.k === 'panzer' || v.k === 'halftrack' ? 8 : 14; for (let i = 0; i < n; i++) this.bit(stone ? (R() < 0.5 ? '@chunk' : '@debris') : R() < 0.6 ? '@plank' : '@debris', v.x + (R() - 0.5) * 3, v.y + 0.4 + R() * 1.6, v.z + (R() - 0.5) * 3, (R() - 0.5) * 7, 2 + R() * 5, (R() - 0.5) * 7, 0.6 + R() * 1.2, 40); this.fx.dust(v.x, v.y + 0.4, v.z, 18, [0.62, 0.56, 0.46], 2.6); if (v.k === 'panzer' || v.k === 'halftrack' || v.k === 'dump') { this.fx.blast(v.x, v.y + 0.6, v.z, 6, 'mud', 'shell'); this.light(v.x, v.z, 40, [1.8, 0.95, 0.4], 3, 0.5); } this.shake(v.x, v.z, 0.4); }
  _fall(v) { this.fallT = 0; this.shake(v.x, v.z, 2); const y = this.simRef.map.height(v.x, v.z); for (let i = 0; i < 6; i++) { const x = v.x + (Math.random() - 0.5) * 14, z = v.z + (Math.random() - 0.5) * 12; this.fx.blast(x, y + 2 + Math.random() * 3, z, 9, 'stone', 'shell'); this.light(x, z, 60, [1.9, 1, 0.4], 4, 0.9); } for (let i = 0; i < 130; i++) { const R = Math.random; this.bit(R() < 0.4 ? '@chunk' : R() < 0.7 ? '@debris' : '@plank', v.x + (R() - 0.5) * 15, y + 2 + R() * 4, v.z + (R() - 0.5) * 12, (R() - 0.5) * 20, 5 + R() * 13, (R() - 0.5) * 20, 0.8 + R() * 2.4, 400); } this.ground.scar.scorch(v.x, v.z, 16, 0.8); }

  // --- the picture -------------------------------------------------------------------------------------------------
  _vis(x, y, z, r) { sph.center.set(x, y, z); sph.radius = r; return this.frustum.intersectsSphere(sph); }
  _lod(d, size, n) { const px = (size * this.pxk) / Math.max(1, d); return px > 230 ? 0 : px > 78 ? 1 : px > 26 || n < 4 ? 2 : 3; }
  /** Row numbers for a body, fading from the clip it was in before. */
  _pose(o, meta, name, t, dt) {
    let s = o._v; if (!s) s = o._v = { c: name, r: 0, p: 0, m: 0 }; if (s.c !== name) { s.p = s.r; s.m = 1; s.c = name; } s.m = Math.max(0, s.m - dt * 6); rowsAt(meta.clips[name] || meta.clips.idle, Math.max(0, t), out); s.r = out[2] > 0.5 ? out[1] : out[0]; return s;
  }
  frame(sim, dt, k, { day = null } = {}) {
    this.simRef = sim; const cam = this.stage.camera, cp = cam.position; this.k = k; this.pxk = this.stage.vh / (2 * Math.tan((cam.fov * Math.PI) / 360)); this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); U.uTime.value += dt; this.time = U.uTime.value;
    this._weather(sim, dt, day); for (const c of Object.values(this.crowds)) c.begin(); this.men?.begin(); for (const c of Object.values(this.arms || {})) c.begin(); for (const p of Object.values(this.props)) p.begin(); this.beams.begin(); this.budget = [36, 170];
    this._monsters(sim, dt, k, cp); this._people(sim, dt, k, cp); this._works(sim, dt, cp); this._cars(sim, k, cp); this._planes(sim, dt); this._pieces(sim, dt); this._shells(sim, dt, k); this._lamps(sim, dt);
    for (const c of Object.values(this.crowds)) c.end(); this.men?.end(); for (const c of Object.values(this.arms || {})) c.end(); for (const p of Object.values(this.props)) p.end(); this.beams.end(); this.fx.update(dt); this.ground.flush(this.stage.renderer); this.scenery.update(cam, (i) => (sim.map.lamps[i]?.out ? 0 : this.lampK(i)));
  }
  lampK(i) { const t = this.time * 7 + i * 13.7; return (i % 5 === 2 && Math.sin(t * 0.7) + Math.sin(t * 1.9) > 1.55 ? 0.25 : 1) * (1 - this.day * 0.9); }

  _monsters(sim, dt, k, cp) {
    const draw = (m, dead) => {
      const c = this.crowds[m.look]; if (!c) return; const D = m.def, M = c.meta, S = m.scale; let x = lerp(m.px ?? m.x, m.x, k), z = lerp(m.pz ?? m.z, m.z, k), y = lerp(m.py ?? m.y, m.y, k), yaw = m.yaw, tx = 0, tz = 0;
      if (m.under) return; if (m.k === 'worm') { const up = dead ? Math.max(0, 1 - m.animT / 5) : clamp(m.up / 0.9) * clamp((m.upFor - m.up) / 1.2); if (up <= 0) return; y += -7 * (1 - up) + 0.4; if (!this._vis(x, y + 4, z, 20)) return; rowsAt(M.clips.idle, this.time * (dead ? 0.2 : 1) + m.id, out); const L = m.lash || 0; c.push(this._lod(Math.hypot(x - cp.x, y - cp.y, z - cp.z), 9, 3), x - Math.sin(yaw) * 6 + Math.sin(yaw) * 4 * L, y, z - Math.cos(yaw) * 6 + Math.cos(yaw) * 4 * L, yaw + Math.sin(this.time * 1.3) * 0.25, out[0], out[1], out[2], out[0], 0, 1, m.shade, m.flash * 0.25, 0, 1, -Math.sin(yaw) * -0.34 * (1 - L), -Math.cos(yaw) * -0.34 * (1 - L)); return; }
      const wet = y + D.h < 0.12 && !(m.air > 0); if (wet) return; if (dead) { m.dy = m.dy ?? (m.air || 0); m.dy = Math.max(0, m.dy - dt * 9); y += m.dy; const kn = Math.exp(-m.animT * 5) * 0; void kn; if (m.animT > 34) y -= (m.animT - 34) * 0.05 * D.h; if (y < -1.4 || m.animT > 60) return; } else y += m.air || 0; if (!this._vis(x, y + D.h * 0.5, z, D.h * 1.1 + 2)) return; const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z); let l = this._lod(d, D.h * (D.low ? 2 : 1), 3); if (l < 2 && !D.boss) { if (this.budget[l]-- <= 0) l = 2; }
      const L = CLIPS[m.look]; let name, t; const pace = (n) => { const cl = M.clips[n]; return (lerp(m.pp ?? m.phase, m.phase, k) + m.shade * 3) / (cl.speed * S); };
      if (dead) { name = L.die[m.id % L.die.length]; t = m.animT; } else if (m.anim === 'attack') { name = L.attack[(m.alt ? 1 : 0) % L.attack.length]; const cl = M.clips[name], dur = Math.min(D.cd * 0.85, 1.5); t = (m.animT / dur) * ((cl.frames - 1) / cl.fps); if (cl.loop) t = this.time; } else if (m.anim === 'rise' && M.clips.rise) { name = 'rise'; t = m.rise; } else if (m.anim === 'fly') { name = 'fly'; t = this.time + m.shade; } else if (m.anim === 'move') { const fast = L.move[1] && m.speed > (M.clips[L.move[0]].speed + M.clips[L.move[1]].speed) * 0.42 * S; name = L.move[fast ? 1 : 0]; t = pace(name); } else { name = 'idle'; t = this.time + m.shade * 5; }
      const s = this._pose(m, M, name, t, dt); if (D.low || m.k === 'ripper' || dead) { const h = sim.map.height; const e1 = 0.7; tx = clamp((h.call(sim.map, x + e1, z) - h.call(sim.map, x - e1, z)) / (2 * e1), -0.9, 0.9); tz = clamp((h.call(sim.map, x, z + e1) - h.call(sim.map, x, z - e1)) / (2 * e1), -0.9, 0.9); if (m.air > 0.5) tx = tz = 0; }
      c.push(l, x, y, z, yaw, out[0], out[1], out[2], s.p, s.m, S, m.shade, m.flash * 0.35, 0, 1, tx, tz);
      if (!dead && y < 0.15 && y > -1.3 && m.speed > 0.4 && d < 130 && Math.random() < dt * 1.6) this.fx.splash(x, z, 0.45 * D.r + 0.25);
    };
    for (const m of sim.monsters) draw(m, false); for (const m of sim.corpses) if (!m.gone) { m.flash = 0; draw(m, true); }
  }

  _man(m, x, y, z, yaw, name, t, dt, cp, { pitch = 0, arm = null, tilt = null, headless = false } = {}) {
    const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z); if (!this._vis(x, y + 0.9, z, 2.4)) return; const M = this.men.meta, s = this._pose(m, M, name, t, dt); let l = this._lod(d, 1.8, 4); if (l === 0 && d > 5 && this.budget[0]-- <= 0) l = 1; const a = [x, y, z, yaw, out[0], out[1], out[2], s.p, s.m, 1, m.shade, headless ? -1 : (m.flash || 0) * 0.25, -pitch, 1.05, tilt ? tilt[0] : 0, tilt ? tilt[1] : 0]; this.men.push(l, ...a); if (arm && this.arms[arm]) this.arms[arm].push(l, ...a);
  }
  _people(sim, dt, k, cp) {
    if (!this.men) return; const M = this.men.meta;
    for (const m of sim.soldiers) {
      if (m === this.hide) continue; let x = lerp(m.px ?? m.x, m.x, k), z = lerp(m.pz ?? m.z, m.z, k), y = lerp(m.py ?? m.y, m.y, k), yaw = m.hero ? m.yaw : lerp(0, angDiff(m.pyaw ?? m.yaw, m.yaw), k) + (m.pyaw ?? m.yaw); if (m.fall > 0) { const f = Math.max(0, m.fall - dt); y = sim.map.height(x, z) + f; const p = this.props['@chute']; q.setFromEuler(e.set(Math.sin(this.time + m.shade * 6) * 0.12, m.shade * 6, Math.cos(this.time * 0.8 + m.shade * 9) * 0.12)); p?.push(0, x, y + 1.6, z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5); this._man(m, x, y, z, yaw, 'hang', this.time, dt, cp, { arm: null }); continue; }
      let name = m.anim, t = m.animT; const c = M.clips[name] || M.clips.idle, walk = name === 'walk' || name === 'run'; if (walk) t = (lerp(m.pp ?? m.phase, m.phase, k) + m.shade * 2) / c.speed; else if (c.loop) t = this.time * (0.85 + m.shade * 0.3) + m.shade * 7; else if (name === 'reload' || name === 'kreload') t = m.animT * ((c.frames - 1) / c.fps / (m.arm.d.reload || 2.4)); else if (name === 'loader') t = ((this.time * 0.62 + m.shade) % 1) * ((c.frames - 1) / c.fps) ; else if (name === 'fire' || name === 'kfire') t = sim.t - (m.shotT || 0) + k * 0.05;
      const S = m.at && m.post?.crew === 0 && m.post.s?.def.gun ? m.post.s : null, aim = ['aim', 'fire', 'kneel', 'kfire'].includes(name); let arm = m.arm.d.model || null;
      if (name === 'gunner') { const w = S ? S.yaw + S.turret : yaw; if (S) { const g = S.def.gunAt, [px, pz] = place(S, g[0], g[2]); x = px - Math.sin(w) * 0.28; z = pz - Math.cos(w) * 0.28; y = S.y + g[1] - 0.03; yaw = w; } else { this._tripod(x + Math.sin(w) * 0.28, sim.map.height(x, z), z + Math.cos(w) * 0.28, w, m.pitch, sim.t - (m.shotT || 0) < 0.09 ? 0.02 : 0, cp); } arm = null; }
      if (m.k === 'mortar' && m.role === 0) { arm = name === 'crew' ? null : 'gewehr'; if (name === 'crew' && !S && m.at) { const w = yaw, p = this.props.mortar; q.setFromEuler(e.set(0, w, 0)); p?.push(0, x + Math.sin(w) * 0.62, sim.map.height(x, z), z + Math.cos(w) * 0.62, 1, q.x, q.y, q.z, q.w); } } if (['crew', 'loader', 'build'].includes(name)) arm = null;
      this._man(m, x, y, z, yaw, name, t, dt, cp, { pitch: aim ? m.pitch : 0, arm, headless: m === this.bare });
    }
    for (const f of this.fallen) { f.t += dt; if (f.t > 240) continue; const h = (a, b) => sim.map.height(a, b), g = 0.6; f._v = f._v || f.m._v || null; f.flash = 0; this._man(f, f.x, Math.max(h(f.x, f.z), f.y - f.t * 5), f.z, f.yaw, f.clip, f.t, dt, cp, { arm: f.t < 200 ? f.arm : null, tilt: [clamp((h(f.x + g, f.z) - h(f.x - g, f.z)) / (2 * g), -0.8, 0.8), clamp((h(f.x, f.z + g) - h(f.x, f.z - g)) / (2 * g), -0.8, 0.8)] }); }
  }
  _tripod(x, y, z, yaw, pitch, rec, cp, built = 1, flash = 0) { const l = Math.hypot(x - cp.x, y - cp.y, z - cp.z) < 14 ? 0 : 1; q.setFromEuler(e.set(0, yaw, 0)); this.props['@tripod']?.push(0, x, y, z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, built, 0.5, flash); if (built > 0.9) { q.setFromEuler(e.set(-(pitch || 0), yaw, 0, 'YXZ')); const b = 0.16 + rec; this.props.mg42?.push(l, x - Math.sin(yaw) * b, y + 1.07, z - Math.cos(yaw) * b, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5, flash); } }

  _struct(s, cp, { ghost = 0, burnt = 0 } = {}) {
    const L = LOOKS[s.k]; const d = Math.hypot(s.x - cp.x, s.y - cp.y, s.z - cp.z); if (!this._vis(s.x, s.y + 2, s.z, (TALL[s.k] || 3) * 1.6 + 5)) return; const lod = d < 34 ? 0 : 1, b = s.built, fl = ghost || Math.max(0, s.flash) * 0.12;
    for (const [n, lx, ly, lz, kind] of L) { const p = this.props[n]; if (!p) continue; const [x, z] = place(s, lx, lz), y = s.y + ly; if (kind === 'turn' || kind === 'mg') { if (kind === 'mg') continue; const w = s.yaw + (s.turret || 0); if (n === '@tripod') { this._tripod(x, y, z, w, s.pitch, s.manned && this.simRef.t - s.manned < 0.2 && s.arm && s.arm.mag !== s._mag ? 0.02 : 0, cp, b, fl); s._mag = s.arm?.mag; } else { q.setFromEuler(e.set(0, w, 0)); p.push(lod, x, y, z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, b, 0.5, fl); } continue; }
      q.setFromEuler(e.set(0, s.yaw, 0)); p.push(lod, x, y, z, 1, q.x, q.y, q.z, q.w, kind === 'gun' || kind === 'lamp' ? s.turret || 0 : 0, kind === 'gun' ? s.pitch || 0 : kind === 'lamp' ? s.tip ?? 0 : 0, s.recoil || 0, b, (s.id * 0.37) % 1, fl, burnt || (b >= 1 && s.hp < s.max * 0.35 ? 0.4 : 0), kind === 'glow' && b >= 1 ? 1 - this.day * 0.9 : 0); }
    if (s.k === 'hq') { const lv = this.simRef.lvl('hq'); q.setFromEuler(e.set(0, s.yaw, 0)); if (lv) this.props['@hq2']?.push(0, s.x, s.y, s.z, 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5, fl, burnt); if (lv > 1) { q.setFromEuler(e.set(0, this.time * 0.25, 0)); const [x, z] = place(s, -13, -9); this.props['@radar']?.push(0, x, this.simRef.map.height(x, z), z, 1, q.x, q.y, q.z, q.w); } }
  }
  _works(sim, dt, cp) {
    for (const s of sim.structs) { if (s.mines) { const p = this.props['@mine']; if (Math.hypot(s.x - cp.x, s.z - cp.z) + cp.y < 110) for (const m of s.mines) if (m.live && s.built > 0.3) p?.push(0, m.x, sim.map.height(m.x, m.z), m.z, 1, 0, 0, 0, 1); continue; } this._struct(s, cp, { burnt: s.k === 'hq' ? clamp((0.7 - s.hp / s.max) * 1.2, 0, 0.8) : 0 });
      if (s.k === 'hq' && s.hp < s.max * 0.5 && Math.random() < dt * 60) { const [x, z] = place(s, -6 + Math.random() * 11, -4 + Math.random() * 7); this.fx.fire(x, s.y + 4 + Math.random() * 1.6, z, 1.2 + (1 - s.hp / s.max)); } if (s.def.light && s.built >= 1 && s.def.gun == null) { const T = s.aim, dl = s.def.light; const top = s.y + dl.y, d = T ? Math.hypot(T.x - s.x, T.z - s.z) : dl.len * 0.62, ty = T ? Math.max(0, T.y) + 1 : Math.max(0, sim.map.height(s.x + Math.sin(s.beam) * d, s.z + Math.cos(s.beam) * d)), want = Math.atan2(ty - top, d); s.tip = lerp(s.tip ?? want, want, Math.min(1, dt * 2)); } }
    if (sim.phase === 'lost' && !sim.structs.includes(sim.hq)) this._struct(sim.hq, cp, { burnt: 1 }); if (this.ghost) this._struct({ ...this.ghost, built: 1, turret: 0, pitch: 0, recoil: 0, flash: 0, hp: 1, max: 1, id: 1 }, cp, { ghost: this.ghost.ok ? 0.5 : 0.12 });
    for (const f of sim.fires) if (Math.random() < dt * 45) this.fx.fire(f.x + (Math.random() - 0.5) * 2, sim.map.height(f.x, f.z) + 1, f.z + (Math.random() - 0.5) * 2, 1.4); for (const g of sim.gas) if (Math.random() < dt * 8) this.fx.add(g.x + (Math.random() - 0.5) * g.r, sim.map.height(g.x, g.z) + 0.6, g.z + (Math.random() - 0.5) * g.r, 0, 0.3, 0, { s: 1, g: 0.7, life: 2.4, c: [0.42, 0.62, 0.16], a: 0.3, lit: 1 });
  }
  _cars(sim, k, cp) { for (const v of sim.vehicles) { const p = this.props[v.k]; if (!p) continue; const x = lerp(v.px ?? v.x, v.x, k), z = lerp(v.pz ?? v.z, v.z, k), y = lerp(v.py ?? v.y, v.y, k); if (!this._vis(x, y + 1, z, 6)) continue; q.setFromEuler(e.set(v.tx, v.yaw, v.tz, 'YXZ')); const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z); p.push(d < 40 ? 0 : 1, x, y, z, 1, q.x, q.y, q.z, q.w, v.turret, v.pitch, v.recoil * 0.7, 1, 0.5, v.flash * 0.1, v.dead ? 1 : 0); if (v.k === 'halftrack' && !v.dead) { const w = v.yaw + v.turret, [gx, gz] = place(v, 0, 0.25); q.setFromEuler(e.set(-v.pitch, w, 0, 'YXZ')); this.props.mg42?.push(d < 14 ? 0 : 1, gx, y + 2.18, gz, 1, q.x, q.y, q.z, q.w); } } }
  _planes(sim, dt) {
    for (let i = this.planes.length - 1; i >= 0; i--) { const p = this.planes[i]; p.t += dt; if (p.t > p.T) { this.planes.splice(i, 1); continue; } const at = (t) => { if (p.k === 'ju52') return [p.x - 60 + (t - 4.2) * 0 + 0, p.gy + 46, p.z + (t - 5.6) * 46]; const pts = [[-1, -430, 230], [1.6, -240, 215], [2.8, -150, 175], [4.6, -30, 62], [5.6, 55, 42], [7.2, 220, 85], [10, 560, 190]]; let j = 0; while (j < pts.length - 2 && pts[j + 1][0] < t) j++; const f = (t - pts[j][0]) / (pts[j + 1][0] - pts[j][0]), a = pts[Math.max(0, j - 1)], b = pts[j], c = pts[j + 1], d = pts[Math.min(pts.length - 1, j + 2)], cr = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * f + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * f * f + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * f * f * f); return [p.x + cr(1), p.gy + cr(2), p.z]; };
      const a = at(p.t), b = at(p.t + 0.06), pr = this.props[p.k]; v3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); q.setFromEuler(e.set(-Math.asin(v3.y), Math.atan2(v3.x, v3.z), p.k === 'ju52' ? 0.03 : 0, 'YXZ')); pr?.push(0, a[0], a[1], a[2], 1, q.x, q.y, q.z, q.w, 0, 0, 0, 1, 0.5, 0.05); p.at = a; }
  }
  _pieces(sim, dt) {
    const dq = new THREE.Quaternion(); for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; b.t += dt; if (b.t > b.life) { this.bits.splice(i, 1); continue; } if (!b.rest) { b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; dq.setFromAxisAngle(b.ax, b.w * dt); b.q.premultiply(dq); const h = sim.map.height(b.x, b.z) + 0.08 * b.s; if (b.y < h) { b.y = h; if (Math.abs(b.vy) < 1.6) b.rest = true; b.vy *= -0.32; b.vx *= 0.55; b.vz *= 0.55; b.w *= 0.5; } } this.props[b.k]?.push(0, b.x, b.y - Math.max(0, b.t - b.life + 3) * 0.3, b.z, b.s, b.q.x, b.q.y, b.q.z, b.q.w, 0, 0, 0, 1, b.shade); }
  }
  _shells(sim, dt, k) {
    for (const s of sim.shells) { const t = s.t + k * 0.05; if (t < 0) continue; const f = clamp(t / s.T), y1 = s.y1 ?? sim.map.height(s.x, s.z), x = lerp(s.x0, s.x, f), z = lerp(s.z0, s.z, f), y = lerp(s.y0, y1, f) + (s.h || 0) * 4 * f * (1 - f), fx = this.fx, g = Math.max(0.01, f - 0.03), px = lerp(s.x0, s.x, g), pz = lerp(s.z0, s.z, g), py = lerp(s.y0, y1, g) + (s.h || 0) * 4 * g * (1 - g), v = 1 / (0.03 * s.T), vx = (x - px) * v, vy = (y - py) * v, vz = (z - pz) * v;
      if (s.k === 'spit') { fx.add(x, y, z, vx * 0.3, vy * 0.3, vz * 0.3, { s: 0.36, g: -0.4, life: 0.4, c: [0.4, 0.75, 0.15], a: 0.8, lit: 1 }); fx.add(x, y, z, 0, 0, 0, { s: 0.55, life: 0.05, c: [0.35, 0.7, 0.12], k: SPR.dot, add: 1 }); } else if (s.k === 'ap') fx.add(x, y, z, vx, vy, vz, { s: 0.09, life: 0.045, c: [12, 7, 3], k: SPR.dot, add: 1, len: 3.5 }); else if (s.k === 'bomb') { v3.set(vx, vy, vz).normalize(); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3); this.props['@bomb']?.push(0, x, y, z, 2, q.x, q.y, q.z, q.w); } else { fx.add(x, y, z, vx, vy, vz, { s: 0.05, life: 0.045, c: [2.6, 1.7, 0.9], k: SPR.dot, add: 1, len: s.k === 'arty' ? 5 : 1.1 }); if (Math.random() < 0.4) fx.add(x, y, z, 0, 0, 0, { s: 0.12, g: 0.3, life: 0.5, c: [0.6, 0.6, 0.6], a: 0.14, lit: 1 }); } }
  }
  _lamps(sim, dt) {
    const L = this.lights, off = 1 - this.day; L.begin(); sim.map.lamps.forEach((l, i) => { if (l.out) return; const k = l.power * this.lampK(i); if (k > 0.02) L.pool(l.x, l.z, l.r * 1.2, LAMP.r * k, LAMP.g * k, LAMP.b * k, 0.03); }); if (off > 0.05 && sim.phase !== 'lost') { for (const [a, b, r, p] of [[6, 11, 15, 1.3], [-4, 10, 12, 0.6], [12, 0, 12, 0.55]]) { const [x, z] = place(sim.hq, a, b); L.pool(x, z, r, LAMP.r * p * off, LAMP.g * p * off, LAMP.b * p * off, 0.03); } }
    const wideK = 1 + 0.3 * sim.lvl('lens'), haze = 0.22 + U.uFogD.value * 130; for (const s of sim.structs) { if (s.built < 1 || s.dead) continue; const d = s.def; if (d.pool) L.pool(s.x, s.z, d.pool * 1.2, LAMP.r * 0.95 * off, LAMP.g * 0.95 * off, LAMP.b * 0.95 * off, 0.03);
      if (d.light && off > 0.05) { const len = d.light.len * wideK, p = d.light.power * off * 0.95, b = s.beam; L.beam(s.x, s.z, b, len, d.light.wide, 1.15 * p, 1.24 * p, 1.32 * p); L.pool(s.x + Math.sin(b) * 2, s.z + Math.cos(b) * 2, 7, 0.4 * p, 0.42 * p, 0.45 * p); const t = s.tip || -0.1, cy = Math.cos(t), dx = Math.sin(b) * cy, dy = Math.sin(t), dz = Math.cos(b) * cy, tower = s.k === 'tower', o = tower ? 1.2 : 0.9, by = s.y + d.light.y - (tower ? 0 : 0.25); let x0 = s.x, z0 = s.z; if (!tower) { [x0, z0] = place(s, 0, -0.35); } this.beams.add(x0 + dx * o, by + dy * o, z0 + dz * o, dx, dy, dz, len * 1.05, d.light.wide * 0.62, 0.5 * p * haze, 0.55 * p * haze, 0.6 * p * haze, tower ? 0.22 : 0.68); this.fx.add(x0 + dx * o, by + dy * o, z0 + dz * o, 0, 0, 0, { s: tower ? 0.7 : 1.3, life: 0.021, c: [2.2 * p, 2.4 * p, 2.6 * p], k: SPR.dot, add: 1 }); } }
    for (const f of sim.flares) { if (f.t < 0) { continue; } const k = Math.min(1, f.t * 2) * Math.min(1, (f.last - f.t) / 3) * (0.9 + 0.1 * Math.sin(this.time * 23)); L.pool(f.x, f.z, f.r * 1.25, 1.5 * k, 1.35 * k, 1.1 * k, 0.0006); const y = f.y; this.fx.add(f.x, y, f.z, 0, 0, 0, { s: 1.3, life: 0.021, c: [9 * k, 8 * k, 6.5 * k], k: SPR.flash, add: 1 }); if (Math.random() < dt * 26) this.fx.add(f.x, y + 0.6, f.z, 0.8, 0.8, 0, { s: 0.3, g: 0.6, life: 4, c: [1.6, 1.5, 1.3], a: 0.2 }); }
    for (const f of sim.fires) { const k = 0.85 + 0.3 * Math.sin(this.time * 17 + f.x) * Math.sin(this.time * 9.1); L.pool(f.x, f.z, 13, 1.7 * k, 0.8 * k, 0.28 * k, 0.02); } if (sim.hq.hp < sim.hq.max * 0.5) { const k = (0.8 + 0.3 * Math.sin(this.time * 13)) * (1 - sim.hq.hp / sim.hq.max); L.pool(HQ.x, HQ.z, 26, 1.9 * k, 0.85 * k, 0.3 * k, 0.01); }
    for (const v of sim.vehicles) if (!v.dead) L.beam(v.x, v.z, v.yaw, 34, 0.2, 0.6 * off, 0.52 * off, 0.36 * off); const h = sim.hero; if (h && !h.dead) { L.beam(h.x, h.z, h.yaw, 30, 0.24, 0.75 * off, 0.68 * off, 0.52 * off); L.pool(h.x, h.z, 6, 0.22 * off, 0.22 * off, 0.2 * off); }
    for (let i = this.flash.length - 1; i >= 0; i--) { const f = this.flash[i]; f.t -= dt; if (f.t <= 0) { this.flash[i] = this.flash[this.flash.length - 1]; this.flash.pop(); continue; } const k = f.k * (f.t / f.T); L.pool(f.x, f.z, f.r, f.c[0] * k, f.c[1] * k, f.c[2] * k, 0.015); } L.render(this.stage.renderer);
  }
  /** Eases the sky, the fog and the rain towards the night's weather, and the light towards morning. */
  _weather(sim, dt, day) {
    const w = sim.sky(), s = this.sky, k = 1 - Math.exp(-dt * 0.8); for (const n of ['rain', 'fog', 'low', 'moon', 'cloud', 'wind']) s[n] = lerp(s[n], w[n], this.first ? k : 1); this.first = true; const p = sim.progress(), want = day ?? (sim.phase === 'night' ? clamp((p - 0.86) / 0.14) * 0.3 : sim.phase === 'dawn' ? 0.3 + 0.7 * clamp((7 - sim.phaseT) / 6) : sim.phase === 'won' ? 1 : 0); this.day = lerp(this.day, want, 1 - Math.exp(-dt * 1.5)); const D = this.day, g = this.ground, st = this.stage;
    if (w.thunder && sim.phase !== 'won') { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 6 + Math.random() * 14; this.bolt = 1; this.sound?.thunder(); } } this.bolt = Math.max(0, this.bolt - dt * 2.4); const B = this.bolt > 0 ? this.bolt * (Math.sin(this.time * 60) > -0.2 ? 1 : 0.25) : 0;
    this.wet = lerp(this.wet, Math.min(1, s.rain), 1 - Math.exp(-dt * 0.15)); U.uWet.value = this.wet * 0.85; U.uFogD.value = s.fog * (1 - 0.25 * D); U.uFogH.value.set(6, s.low * (1 - 0.6 * D)); U.uGust.value = 0.25 + s.wind; g.u.uTide.value = Math.sin(this.time * 0.02) * 0.12; if (g.seaU.uRough) g.seaU.uRough.value = 0.28 + s.wind * 0.35;
    C.setRGB(0.035, 0.06, 0.085).lerp(new THREE.Color(0.05, 0.065, 0.08), clamp(s.fog * 260)); U.uFogC.value.copy(C).lerp(new THREE.Color(0.52, 0.4, 0.33), D * 0.85); if (B) U.uFogC.value.addScalar(B * 0.06); U.uSkyC.value.setRGB(0.05, 0.09, 0.14).lerp(new THREE.Color(0.42, 0.45, 0.52), D); g.skyU.uCloud.value = s.cloud; g.skyU.uDawn.value = D; g.skyU.uFlash.value = B; g.seaU.uDawnC?.value.setRGB(1.0 * D, 0.5 * D, 0.24 * D);
    const M = st.moon, sun = clamp((D - 0.35) / 0.4); M.intensity = lerp((1.1 + 1.5 * s.moon) * (1 - D * 0.5), 3.4, sun) + B * 5; M.color.setRGB(lerp(0.4, 1, sun), lerp(0.53, 0.62, sun), lerp(0.79, 0.34, sun)); st.moonDir.set(0.62, 0.42, -0.5).lerp(v3.set(0.93, 0.3, 0.16), sun).normalize(); st.hemi.intensity = lerp(1.35 + 0.55 * s.moon, 4.2, D) + B * 4; st.hemi.color.setRGB(lerp(0.07, 0.5, D), lerp(0.12, 0.52, D), lerp(0.19, 0.62, D)); st.final.uniforms.uExp.value = 1.5 - 0.35 * D;
    const cam = st.camera; this.rain.u.uWind.value = 1 + s.wind * 5; this.rain.update(cam, this.look || cam.position, s.rain * (1 - D * 0.6));
  }
}
void coast;
