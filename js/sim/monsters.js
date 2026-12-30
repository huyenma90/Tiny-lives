// What comes out of the sea. They follow one shared flow towards the command post and turn on whatever lives or stands in reach.
import { clamp, angDiff, turnTo, TAU } from './util.js';
import { HQ, coast, X1 } from './map.js';
import { inBox, cellOf } from './nav.js';
import { MONSTERS } from './data.js';
import { shelterOf, shutTo, inFront, wayRound } from './shelter.js';
import { speak } from './speak.js';

export function spawnMonster(sim, k, x, z, hard = 1) {
  const def = MONSTERS[k], R = sim.R, look = def.look[R() < 0.62 ? 0 : def.look.length - 1], hp = def.hp * R.range(0.85, 1.15) * hard, scale = def.boss ? 1 : R.range(0.9, 1.12);
  const m = { id: sim.id++, k, def, look, hard, x: Math.min(X1 - 4, x), z, y: 0, yaw: -Math.PI / 2, hp, max: hp, scale, r: def.r * scale, anim: 'idle', animT: R() * 3, phase: R() * 4, stun: 0, flash: 0, cd: R() * def.cd, atk: 0, target: null, tk: '', thinkT: R() * 0.4, speed: 0, shade: R(), sway: R() * TAU, air: def.fly || 0, under: !!def.burrow, rise: -1, wet: 1, spitT: def.spit ? def.spit.cd * R.range(0.6, 1.2) : 0, broodT: def.brood || 0, charge: 0, dead: false, kx: 0, kz: 0, pace: R.range(0.86, 1.14), out: false, lane: 0, off: R.range(-9, 9) };
  const q = R(); m.lane = z < -45 ? (q < 0.5 ? 1 : q < 0.75 ? 3 : 0) : z > 45 ? (q < 0.5 ? 2 : q < 0.75 ? 3 : 0) : q < 0.55 ? 3 : q < 0.7 ? 1 : q < 0.85 ? 2 : 0;
  m.y = sim.map.height(m.x, m.z); sim.monsters.push(m); return m;
}

const D = [0, 0], E = [0, 0];
/** Which way to the command post for this one: head-on over the beach, then its own lane, a little beside the others. */
function way(sim, m) {
  const n = sim.nav; n.dir(m.x, m.z, D, m.lane); if (m.x > -130) { const b = m.z + m.off; if (!n.solid[cellOf(m.x, b)]) { n.dir(m.x, b, E, m.lane); D[0] = D[0] * 0.45 + E[0] * 0.55; D[1] = D[1] * 0.45 + E[1] * 0.55; } }
  const u = m.x - coast(m.z), k = clamp((u - 9) / 30) * 0.9; if (k > 0) { D[0] = D[0] * (1 - k) - k; D[1] *= 1 - k; } const c = crowd, i = clamp(Math.floor((m.x + 240) / 6), 1, 78), j = clamp(Math.floor((m.z + 210) / 6), 1, 68) * 80 + i, g = clamp((c[j + 80] - c[j - 80]) * 0.05, -0.5, 0.5); D[1] -= g; const l = Math.hypot(D[0], D[1]) || 1; D[0] /= l; D[1] /= l;
}
const crowd = new Float32Array(80 * 70);
export function stepMonsters(sim, dt) {
  const list = sim.monsters; let k = 0; const heat = new Float32Array(10); crowd.fill(0); for (const m of list) crowd[clamp(Math.floor((m.z + 210) / 6), 0, 69) * 80 + clamp(Math.floor((m.x + 240) / 6), 0, 79)]++;
  for (let i = 0; i < list.length; i++) { const m = list[i]; if (!m.dead) stepOne(sim, m, dt); if (!m.dead) { list[k++] = m; heat[clamp(Math.floor((m.z + 180) / 36), 0, 9)]++; } } list.length = k; const top = Math.max(12, ...heat); sim.heat = heat.map((h, i) => (h + 0.5 * ((heat[i - 1] || 0) + (heat[i + 1] || 0))) / top / 1.6);
  for (const c of sim.corpses) c.animT += dt;
}

function choose(sim, m) {
  const d = m.def; let best = null, bd = 1e9; m.tk = '';
  if (d.hide && sim.R() < 0.7) for (const s of sim.structs) if (s.def.light && s.built > 0.2) { const e = Math.hypot(s.x - m.x, s.z - m.z); if (e < 60 && e < bd) { bd = e; best = s; m.tk = 's'; } }
  if (!best) sim.sb.each(m.x, m.z, Math.min(d.aggro, 60), (s) => { const e = Math.hypot(s.x - m.x, s.z - m.z) + (s.y - m.y > 2.5 ? 6 : 0); if (e < d.aggro && e < bd && !(s.fall > 2)) { bd = e; best = s; m.tk = 'm'; } });
  if (d.aggro > 60 && !best) for (const s of sim.alive) { const e = Math.hypot(s.x - m.x, s.z - m.z); if (e < bd && !(s.fall > 2)) { bd = e; best = s; m.tk = 'm'; } }
  if (best && m.tk === 'm') { const p = shelterOf(best); if (best.up) { if (!d.fly) { best = best.ride; m.tk = 'v'; } } else if (shutTo(p, m, best)) { best = p; m.tk = 's'; } } if (!best) for (const v of sim.vehicles) if (!v.dead) { const e = Math.hypot(v.x - m.x, v.z - m.z); if (e < d.aggro + 3 && e < bd) { bd = e; best = v; m.tk = 'v'; } }
  m.target = best;
}
const reachOf = (m, t) => m.def.reach + (m.tk === 's' ? Math.max(0, Math.min(...(t.def.box || [0.3]))) + 0.15 : m.tk === 'v' ? 1.8 : 0.3);
const gap = (m, t) => { if (m.tk !== 's' || !t.def.box) return Math.hypot(t.x - m.x, t.z - m.z) - (m.tk === 'v' ? 1.8 : 0.3) - m.r * 0.6; const c = Math.cos(t.yaw), s = Math.sin(t.yaw), dx = m.x - t.x, dz = m.z - t.z, a = Math.max(0, Math.abs(dx * c - dz * s) - t.def.box[0]), b = Math.max(0, Math.abs(dx * s + dz * c) - t.def.box[1]); return Math.hypot(a, b) - m.r * 0.8; };

function stepOne(sim, m, dt) {
  const d = m.def, R = sim.R; m.flash = Math.max(0, m.flash - dt * 6); m.animT += dt; if (m.stun > 0) m.stun -= dt; m.cd -= dt; if (d.regen && m.hp < m.max) m.hp = Math.min(m.max, m.hp + d.regen * dt);
  if (m.burnT != null) { m.burnT -= dt; if (m.burnT < 1.2 && sim.tick % 6 === m.id % 6) sim.emit('smoulder', { x: m.x, y: m.y + (m.air || 0) + 1, z: m.z, r: m.r }); if (m.burnT <= 0) { m.under = false; m.def = { ...d, burst: 0 }; sim.emit('ash', { x: m.x, y: m.y + 1, z: m.z, r: m.r }); m.air = 0; sim.kill(m); return; } }
  if (d.burrow) return worm(sim, m, dt); if (m.rise >= 0) { m.rise += dt; m.anim = 'rise'; m.speed = 0; if (m.rise > 1.55) { m.rise = -1; m.out = true; } m.y = sim.map.height(m.x, m.z); return; }
  m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.35 + R() * 0.3; if (!(m.atk > 0)) choose(sim, m); if (d.brood && sim.phase === 'night' && (m.broodT -= 0.5) <= 0) { m.broodT = d.brood; for (let i = 0; i < 9; i++) { const a = R.range(0, TAU); spawnMonster(sim, 'drowned', m.x + Math.sin(a) * 7, m.z + Math.cos(a) * 7).out = true; } } }
  if (m.target && (m.target.dead || m.target.gone)) { m.target = null; m.atk = 0; }
  // A blow that has begun is finished.
  if (m.atk > 0) { const was = m.atk; m.atk -= dt; const T = m.target, dur = Math.min(d.cd * 0.85, 1.5); if (T) m.yaw = turnTo(m.yaw, Math.atan2(T.x - m.x, T.z - m.z), dt * 5); const at = dur * (1 - d.hit); if (was > at && m.atk <= at && T && !T.dead && gap(m, T) < d.reach + 0.6) strike(sim, m, T); m.speed = 0; m.y = sim.map.height(m.x, m.z); return; }
  if (d.spit && !d.fly) { m.spitT -= dt; if (m.spitT <= 0 && sim.phase === 'night') spit(sim, m); if (m.spitAnim > 0) { m.spitAnim -= dt; m.anim = 'attack'; m.speed = 0; return; } }
  const T = m.target, hole = T && m.tk === 'm' && !d.fly && !d.crush ? shelterOf(T) : null, round = hole?.def.ward === 'front' && inFront(hole, m.x, m.z) && Math.hypot(T.x - m.x, T.z - m.z) < 9 ? hole : null; m.lap = round ? (m.lap || 0) + dt : Math.max(0, (m.lap || 0) - dt * 2);
  if (T && m.cd <= 0 && (!round || m.lap > 6) && gap(m, T) < d.reach && Math.abs((T.y ?? m.y) - m.y - (m.air || 0)) < (m.tk === 's' ? 30 : 2.6)) { if (d.burst) { sim.kill(m); return; } m.cd = d.cd * R.range(0.85, 1.2); m.atk = Math.min(d.cd * 0.85, 1.5); m.anim = 'attack'; m.animT = 0; m.alt = R() < 0.5; m.speed = 0; if (m.air) m.air = Math.max(0.2, m.air); return; }
  // Where to
  const g = T ? gap(m, T) : 0; let ux, uz; if (T && (g < 9 || d.fly || m.tk === 'm')) { const l = Math.hypot(T.x - m.x, T.z - m.z) || 1; ux = (T.x - m.x) / l; uz = (T.z - m.z) / l; if (g > 14 && !d.fly) { way(sim, m); ux = ux * 0.5 + D[0] * 0.5; uz = uz * 0.5 + D[1] * 0.5; } } else if (sim.phase === 'lost' && m.x < HQ.x + 34) { const a = (m.sway - Math.PI) * 0.16; ux = -Math.cos(a); uz = Math.sin(a) + (Math.abs(m.z - HQ.z) < 13 && m.x > HQ.x - 9 && !d.crush ? (m.z < HQ.z ? -1.1 : 1.1) : 0); const l = Math.hypot(ux, uz); ux /= l; uz /= l; if (m.x < -228) { m.dead = true; return; } } else { way(sim, m); ux = D[0]; uz = D[1]; if (d.fly) { const l = Math.hypot(HQ.x - m.x, HQ.z - m.z) || 1; ux = (HQ.x - m.x) / l; uz = (HQ.z - m.z) / l; } const w = Math.sin(sim.t * 0.5 + m.sway) * 0.34; const a = ux, b = uz; ux = a - b * w; uz = b + a * w; }
  if (round && m.lap <= 6) { wayRound(round, T, m, E); const l = Math.hypot(E[0] - m.x, E[1] - m.z) || 1; if (sim.tick % 10 === m.id % 10 && m.lap > 0.5) speak(sim, T, 'flank'); ux = (E[0] - m.x) / l; uz = (E[1] - m.z) / l; }
  let sp = d.speed * m.pace; if (T && g < d.reach * 0.7 && !round) sp = 0; if (m.stun > 0) sp *= 0.45; if (m.y < -0.4) sp *= 0.85; else { const s = sim.map.slope(m.x, m.z); sp *= 1 - 0.35 * clamp(s); }
  if (d.charge) { m.charge -= dt; if (m.charge < -7 && T && g > 7 && g < 26) { m.charge = 3; sim.emit('roar', { x: m.x, y: m.y + 3, z: m.z, k: m.k }); } if (m.charge > 0) sp = d.charge; }
  if (d.fly) { const want = T && Math.hypot(T.x - m.x, T.z - m.z) < 11 ? (T.y - m.y) * (T.at ? 1 : 0) + 0.1 : d.fly; m.air += clamp(want - m.air, -dt * 7, dt * 4); if (m.stun > 0) m.air = Math.max(1.5, m.air - dt * 4); }
  // Room for one another
  let px = 0, pz = 0, n = 0; sim.mb.each(m.x, m.z, m.r + 0.9, (o) => { if (o === m || o.dead || o.under || n > 10 || !!o.air !== !!m.air) return; const ex = m.x - o.x, ez = m.z - o.z, rr = (m.r + o.r) * 0.92, q = ex * ex + ez * ez; if (q < rr * rr) { const l = Math.sqrt(q) || 0.01, f = ((rr - l) / rr) * (o.r > m.r * 1.6 ? 1.5 : o.r < m.r * 0.6 ? 0.1 : 0.62); px += (ex / l || Math.sin(m.sway)) * f; pz += (ez / l || Math.cos(m.sway)) * f; n++; } });
  if (!m.air) { let block = null; const near = sim.nav.near(m.x, m.z); if (near) for (const s of near) { if (s.dead || !s.def.box) continue; const b = { x: s.x, z: s.z, yaw: s.yaw, hw: s.def.box[0], hd: s.def.box[1] }; if (s.def.pass) { if (inBox(b, m.x, m.z, 0.25)) { if (d.crush) sim.hitStruct(s, 400 * dt * d.crush); else if (!(s.k === 'wire' && d.underwire)) { sp *= s.def.slow * (s.def.big && m.r > 0.9 ? 0.6 : 1); if (s.def.dps && !d.crush && R() < dt * 0.6) { m.target = s; m.tk = 's'; } } } } else if (s.def.dig && !d.crush && !(sim.t - (s.held ?? -9) < 0.5)) { if (inBox(b, m.x, m.z, 0.1)) sp *= 0.7; } else if (inBox(b, m.x + ux * 0.5, m.z + uz * 0.5, m.r * (s.def.dig ? 0.3 : 0.75))) block = s; }
    if (block) { if (m.target !== block && (!T || g > 1.2) && !(block.def.dig && !d.crush)) { m.target = block; m.tk = 's'; m.thinkT = 1.2; } const c = Math.cos(block.yaw), s = Math.sin(block.yaw), dx = m.x - block.x, dz = m.z - block.z, lx = (dx * c - dz * s) / block.def.box[0], lz = (dx * s + dz * c) / block.def.box[1]; let nx, nz; if (Math.abs(lx) > Math.abs(lz)) { nx = c * Math.sign(lx); nz = -s * Math.sign(lx); } else { nx = s * Math.sign(lz); nz = c * Math.sign(lz); } const into = ux * nx + uz * nz; if (into < 0) { ux -= nx * into; uz -= nz * into; if (block.def.dig && Math.hypot(ux, uz) < 0.4) { const w = m.id & 1 ? 1 : -1; ux += nz * w * 0.8; uz -= nx * w * 0.8; } } if (inBox({ x: block.x, z: block.z, yaw: block.yaw, hw: block.def.box[0], hd: block.def.box[1] }, m.x, m.z, m.r * 0.4)) { px += nx * 0.6; pz += nz * 0.6; } sp *= 0.6; if (block.k === 'hq' && m.cd <= 0) { m.target = block; m.tk = 's'; } } }
  m.speed += (sp - m.speed) * Math.min(1, dt * 5); let nx = m.x + ux * m.speed * dt + clamp(px, -1, 1) * dt * 3.4, nz = m.z + uz * m.speed * dt + clamp(pz, -1, 1) * dt * 3.4; if (!m.air && !d.crush) { if (sim.nav.solid[cellOf(nx, nz)]) { if (!sim.nav.solid[cellOf(nx, m.z)]) nz = m.z; else if (!sim.nav.solid[cellOf(m.x, nz)]) nx = m.x; else if (!sim.nav.solid[cellOf(m.x, m.z)]) { nx = m.x; nz = m.z; } } }
  const moved = Math.hypot(nx - m.x, nz - m.z) / dt; m.x = nx; m.z = nz; const h = sim.map.height(nx, nz); m.y = d.crush && d.boss ? m.y + (h - m.y) * Math.min(1, dt * 3) : h; m.phase += Math.min(moved, m.speed + 1) * dt; if (m.speed > 0.2) m.yaw = turnTo(m.yaw, Math.atan2(ux, uz), dt * (d.boss ? 1 : 5)); else if (T) m.yaw = turnTo(m.yaw, Math.atan2(T.x - m.x, T.z - m.z), dt * 5);
  m.anim = m.air > 0.8 ? 'fly' : m.speed > 0.25 ? 'move' : 'idle'; m.wet = h < 0.3 ? 1 : Math.max(0, m.wet - dt * 0.03);
  if (!m.out && h > -0.75) { m.out = true; if (m.look === 'drowned' && m.k === 'drowned' && R() < 0.42) { m.rise = 0; m.animT = 0; } sim.emit('emerge', { x: m.x, z: m.z, r: m.r, k: m.k }); }
  if (d.crush && sim.tick % 11 === m.id % 11 && moved > 0.6) sim.emit('stomp', { x: m.x, y: h, z: m.z, r: m.r });
}

function strike(sim, m, T) {
  const d = m.def; let dmg = d.dmg * sim.R.range(0.8, 1.2) * (m.charge > 0 ? 1.7 : 1); m.charge = Math.min(m.charge, 0);
  const p = m.tk === 'm' ? shelterOf(T) : null; if (p && shutTo(p, m, T)) { m.target = p; m.tk = 's'; T = p; } else if (p?.def.ward === 'front' && !d.fly && inFront(p, m.x, m.z) && sim.R() < (d.crush ? 0.5 : 0.85)) { sim.emit('claw', { x: p.x + Math.sin(p.yaw) * p.def.box[1], y: p.y + 0.4, z: p.z + Math.cos(p.yaw) * p.def.box[1], tk: 's', big: d.h > 2.5 }); return; } // over their heads
  if (m.tk === 'm') { sim.hitMan(T, dmg, { x: m.x, z: m.z }); if (d.crush) sim.sb.each(m.x + Math.sin(m.yaw) * 2, m.z + Math.cos(m.yaw) * 2, 3.4, (s) => { if (s !== T && !shutTo(shelterOf(s), m, s) && Math.hypot(s.x - T.x, s.z - T.z) < 3) sim.hitMan(s, dmg * 0.6, { x: m.x, z: m.z }); }); } else if (m.tk === 'v') sim.hitVehicle(T, dmg * (d.crush ? 2.2 : 0.4)); else sim.hitStruct(T, dmg * (d.crush || 0.8) * m.hard);
  sim.emit('claw', { x: m.x + Math.sin(m.yaw) * (m.r + 0.7), y: m.y + d.h * 0.55, z: m.z + Math.cos(m.yaw) * (m.r + 0.7), tk: m.tk, big: d.h > 2.5 });
}
/** Bile thrown in an arc at guns and huddled men. */
function spit(sim, m) {
  const s = m.def.spit, R = sim.R; m.spitT = s.cd * R.range(0.8, 1.3); let T = null, bs = 0; for (const o of sim.alive) { const r = Math.hypot(o.x - m.x, o.z - m.z); if (r < 9 || r > s.range) continue; let n = 1; sim.sb.each(o.x, o.z, 4, () => { n++; }); const v = n + (o.post?.crew >= 0 ? 2 : 0) - r * 0.02 + R(); if (v > bs) { bs = v; T = o; } } if (!T) { const q = sim.structs.find((o) => o.def.box && !o.def.pass && Math.hypot(o.x - m.x, o.z - m.z) < s.range); if (!q) { m.spitT = 1.5; return; } T = q; }
  m.yaw = Math.atan2(T.x - m.x, T.z - m.z); m.spitAnim = 0.9; m.animT = 0; m.anim = 'attack'; const r = Math.hypot(T.x - m.x, T.z - m.z); for (let i = 0; i < (s.n || 1); i++) { const o = i ? 5 : 1.2; sim.shells.push({ k: 'spit', x0: m.x + Math.sin(m.yaw) * m.r, z0: m.z + Math.cos(m.yaw) * m.r, y0: m.y + m.def.h * 0.75, x: T.x + R.range(-o, o), z: T.z + R.range(-o, o), t: -0.45 - i * 0.15, T: 0.9 + r / 34, dmg: s.dmg, blast: s.blast, crater: 0, h: 5 + r * 0.16, side: 1 }); } sim.emit('spit', { x: m.x, y: m.y + m.def.h * 0.7, z: m.z });
}
/** The worm travels under the sand, bursts out beneath the works, thrashes, and goes down again. */
function worm(sim, m, dt) {
  const R = sim.R, d = m.def; m.thinkT -= dt;
  if (m.under) {
    if (!m.target || m.target.dead || m.thinkT <= 0) { m.thinkT = 6; let best = null, bs = -1e9; for (const s of sim.structs) { if (!s.def.box || s.def.pass || s.built < 0.5) continue; const r = Math.hypot(s.x - m.x, s.z - m.z); let men = 0; sim.sb.each(s.x, s.z, 7, () => { men++; }); const v = -r * 0.03 + men * 0.8 + (s.k === 'hq' ? (sim.progress() > 0.7 ? 2 : -3) : 0) + R(); if (v > bs) { bs = v; best = s; } } m.target = best || sim.hq; m.tk = 's'; }
    const T = m.target, dx = T.x - m.x, dz = T.z - m.z, l = Math.hypot(dx, dz) || 1; m.x += (dx / l) * d.speed * dt; m.z += (dz / l) * d.speed * dt; m.y = sim.map.height(m.x, m.z); m.yaw = Math.atan2(dx, dz); if (sim.tick % 3 === 0) sim.emit('burrow', { x: m.x, y: Math.max(0, m.y), z: m.z }); if (l < (T.k === 'hq' ? 13 : 3)) { m.under = false; m.up = 0; m.upFor = 9 + R() * 3; m.cd = 1.6; sim.blast(m.x, m.y, m.z, 7, d.dmg, { k: 'erupt', foe: 1 }); sim.emit('erupt', { x: m.x, y: m.y, z: m.z }); } return;
  }
  m.up += dt; m.anim = 'idle'; if (m.cd <= 0) { m.cd = d.cd; let T = null, bd = d.reach + 4; for (const s of sim.structs) if (s.def.box) { const r = Math.hypot(s.x - m.x, s.z - m.z) - Math.max(...s.def.box); if (r < bd) { bd = r; T = s; m.tk = 's'; } } sim.sb.each(m.x, m.z, d.reach + 2, (s) => { const r = Math.hypot(s.x - m.x, s.z - m.z) - 2; if (r < bd) { bd = r; T = s; m.tk = 'm'; } }); if (T) { m.yaw = Math.atan2(T.x - m.x, T.z - m.z); m.lash = 1; sim.blast(T.x, m.y, T.z, 3.5, d.dmg * 0.55, { k: 'slam', foe: 1 }); } } m.lash = Math.max(0, (m.lash || 0) - dt * 1.1); if (m.up > m.upFor) { m.under = true; m.thinkT = 0; sim.emit('erupt', { x: m.x, y: m.y, z: m.z, down: 1 }); }
}
void coast; void angDiff; void reachOf;
