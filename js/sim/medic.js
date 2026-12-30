// The wounded, and the men who go out for them. A man whose strength is gone falls and lies where he fell, still breathing.
// Two medics with a stretcher weigh up whether they can get to him, run out, lift him and carry him to the aid station.
// Whoever has not been brought in when the night is over is dead.
import { HQ } from './map.js';
import { clamp, lerp, turnTo } from './util.js';
import { place } from './sim.js';
import { speak } from './speak.js';
import { company, calm } from './morale.js';
import { goTo, walk, shoot } from './soldiers.js';

/** By level of the aid station: seconds to patch a man up, how many at once, how much of his strength he gets back. */
export const CARE = [[24, 4, 0.7], [11, 8, 1]];
/** How many teams one aid station can keep busy, and how far apart two bearers walk. */
export const TEAMS = 3, SPAN = 2.25;
/** A smoke bomb: how wide the cloud grows, how long it stays, how far it can be thrown. */
export const SMOKE = { r: 8, last: 15, reach: 24 };
/** Above this much danger the medics wait. A cloud of smoke lets them dare more. */
const DARE = 1.5, DARE_SMOKE = 5.5;

export const tents = (sim) => sim.structs.filter((s) => s.def.care && s.built >= 1 && !s.dead);
const care = (sim) => CARE[clamp(sim.lvl('aid') - 1, 0, 1)];

/** Smoke between two places. */
export function veil(list, x0, z0, x1, z1) { let v = 0; const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz; for (const s of list) { const t = l ? clamp(((s.x - x0) * dx + (s.z - z0) * dz) / l) : 0, d = Math.hypot(x0 + dx * t - s.x, z0 + dz * t - s.z); v = Math.max(v, clamp((s.r - d) / 2.5) * clamp((SMOKE.last - s.age) / 2.5)); } return v; }

/** Down, not dead. He keeps his place on the ground; the pose decides on which side of it his body lies. */
export function fall(sim, s, from) {
  const w = s.post?.s, up = s.up ? s.ride : null; if (up) { s.x = up.x - Math.sin(up.yaw) * 4; s.z = up.z - Math.cos(up.yaw) * 4; } else if (w?.def.box && !w.def.dig && s.at && (w.def.roof || s.post.h > 0.5 || w.k === 'hq')) [s.x, s.z] = w.k === 'hq' ? place(w, 5.6 + sim.R.range(-2.5, 2.5), 12) : place(w, sim.R.range(-1, 1), -w.def.box[1] - 1.2); // out of the door and no further
  sim._release(s); s.y = sim.map.height(s.x, s.z); s.up = s.inside = false; if (s.ride?.gunner === s) s.ride.gunner = null; s.ride = null; Object.assign(s, { down: true, fellT: sim.t, back: 0, order: null, job: null, goal: null, path: null, target: null, daze: 0, fetchT: 0, want: 'idle', bed: null, litter: null, care: 0, tryT: 0, side: s.k !== 'flamer' && sim.R() < 0.6 ? 0 : 1, yaw: from }); sim.wounded.push(s); sim.stats.down++;
}
/** Where his body lies, seen from the spot he stood on. */
export const bodyAt = (c) => { const d = c.side ? 0.34 : -0.54; return [c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d]; };

/** What it would mean to walk in there: how many are near and how big, against how many of ours cover the place. */
export function danger(sim, x, z) {
  let foes = 0, guns = 0; sim.mb.each(x, z, 24, (q) => { if (q.dead || q.under) return; const d = Math.hypot(q.x - x, q.z - z); if (d < 24) foes += (q.def.hp > 500 ? 5 : q.def.speed > 5 ? 1.7 : 1) * (1 - d / 28) * (sim.smoked(q.x, q.z) > 0.4 ? 0.2 : 1); });
  sim.sb.each(x, z, 20, (o) => { if (o.k !== 'medic' && Math.hypot(o.x - x, o.z - z) < 20) guns += o.post?.crew >= 0 ? 2.5 : 1; }); return foes / (1 + guns * 0.5);
}
/** The worst of the way there and of the place itself. */
export function risk(sim, a, x, z) { let w = danger(sim, x, z); for (const k of [0.45, 0.75]) w = Math.max(w, danger(sim, lerp(a.x, x, k), lerp(a.z, z, k)) * 0.8); return w; }

/** Runs every team and everybody in the aid stations. Called once a step, before the men move. */
export function stepCrews(sim, dt) {
  const L = sim.crews, T = tents(sim); for (let i = L.length - 1; i >= 0; i--) { const t = L[i]; if (!t.a.dead && !t.b.dead) continue; drop(sim, t); for (const m of [t.a, t.b]) { m.crew = null; m.bear = 0; } L.splice(i, 1); }
  const free = sim.alive.filter((m) => m.k === 'medic' && !m.crew && !(m.fall > 0)); while (free.length > 1) { const a = free.shift(); let j = 0, bd = 1e9; free.forEach((o, i) => { const d = Math.hypot(o.x - a.x, o.z - a.z) - (o.team && o.team === a.team ? 1e3 : 0); if (d < bd) { bd = d; j = i; } }); const b = free.splice(j, 1)[0], t = { a, b, st: 'wait', c: null, t: 0, low: 0, x: a.x, z: a.z, yaw: Math.PI / 2, id: sim.id++ }; a.crew = b.crew = t; L.push(t); }
  for (const t of L) team(sim, t, dt, T); beds(sim, dt);
  for (const s of sim.smokes) { s.age += dt; s.r = SMOKE.r * clamp(s.age / 1.6) * (s.age > SMOKE.last - 3 ? clamp((SMOKE.last - s.age) / 3) * 0.4 + 0.6 : 1); } if (sim.smokes.length && sim.smokes[0].age > SMOKE.last) sim.smokes.shift();
}
function beds(sim, dt) {
  const [time, n, back] = care(sim), used = new Map(); for (const c of sim.wounded) {
    if (!c.bed) { if (!c.litter && sim.tick % 50 === c.id % 50) speak(sim, c, 'help', 0.3); continue; }
    if (c.bed.dead) { const a = c.id * 2.4; c.x = c.bed.x + Math.sin(a) * 4.5; c.z = c.bed.z + Math.cos(a) * 4.5; c.y = sim.map.height(c.x, c.z); c.bed = null; c.cot = null; continue; }
    const k = used.get(c.bed) || 0; used.set(c.bed, k + 1); c.cot = k; if (k >= n) continue; c.care += dt; if (c.care > time) heal(sim, c, back);
  }
  if (sim.wounded.some((c) => !c.down)) sim.wounded = sim.wounded.filter((c) => c.down);
}
/** Back on his feet, outside the aid station. */
function heal(sim, c, share) { const [x, z] = place(c.bed, sim.R.range(-0.8, 0.8), 6.6); Object.assign(c, { down: false, dead: false, bed: null, cot: null, hp: c.max * share, x, z, px: x, pz: z, y: sim.map.height(x, z), yaw: Math.PI / 2, fear: 0, thinkT: 0, anim: 'idle', reT: 0, saw: false, quiet: 0 }); c.py = c.y; c.arm.mag = c.arm.d.mag; if (!sim.soldiers.includes(c)) sim.soldiers.push(c); sim.stats.saved++; sim.total.saved = (sim.total.saved || 0) + 1; speak(sim, c, 'mended'); sim.emit('mended', { m: c, x, z }); }
/** The night is over: those in the aid station live, the others do not. */
export function reckon(sim) { let lost = 0; for (const c of sim.wounded) if (c.bed) heal(sim, c, 1); else { c.down = false; c.litter = null; sim.bodies.push(c); lost++; } sim.wounded = []; sim.crews = []; for (const m of sim.soldiers) { m.crew = null; m.bear = 0; } sim.stats.lost += lost; sim.total.lost += lost; return lost; }

function drop(sim, t) { const c = t.c; t.c = null; if (!c) return; c.litter = null; if (t.on) { c.x = t.x; c.z = t.z; c.yaw = t.yaw; c.y = sim.map.height(c.x, c.z); c.side = 0; c.fellT = sim.t - 9; const d = 0.54; c.x += Math.sin(c.yaw) * d; c.z += Math.cos(c.yaw) * d; } t.on = false; }
const home = (T, x, z) => { let b = null, bd = 1e9; for (const s of T) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; };
const foeNear = (sim, m, r) => { let best = null, bd = r; sim.mb.each(m.x, m.z, r, (q) => { if (q.dead || q.under || q.air > 6) return; const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < bd) { bd = d; best = q; } }); return best; };

/** Picks whoever is near, reachable and worth the danger. */
function choose(sim, t) {
  let best = null, bs = 1e9; for (const c of sim.wounded) { if (c.bed || c.litter || c.tryT > sim.t || c.y < -0.7) continue; const [x, z] = bodyAt(c), r = risk(sim, t.a, x, z), max = t.a.smoke > 0 || t.b.smoke > 0 ? DARE_SMOKE : DARE; if (r > max) { c.tryT = sim.t + 5; if (!best) t.shy = c; continue; } const v = Math.hypot(x - t.a.x, z - t.a.z) + r * 16; if (v < bs) { bs = v; best = c; } } return best;
}
function team(sim, t, dt, T) {
  const { a, b } = t; t.t -= dt; const s = home(T, a.x, a.z), low = t.st === 'wait' || t.st === 'load' || t.st === 'guard' || t.st === 'smoke' || t.st === 'give'; t.low = clamp(t.low + (low ? -dt : dt) * 2.2); t.apart = Math.hypot(a.x - b.x, a.z - b.z);
  if (t.st === 'wait') {
    t.on = false; if (s) { [t.x, t.z] = place(s, -4.4, 2.6 + SPAN / 2); t.yaw = s.yaw; } if (s && t.t <= 0) { t.t = 0.7; const near = Math.hypot(a.x - s.x, a.z - s.z) < 9; if (near) for (const m of [a, b]) { m.arm.mag = m.arm.d.mag; m.smoke = 1; } t.shy = null; const c = choose(sim, t); if (c) { t.c = c; c.litter = t; t.st = 'go'; t.t = 0; speak(sim, a, 'medgo'); } else if (t.shy) speak(sim, a, 'medno', 0.5); }
    if (t.st === 'wait') return;
  }
  const c = t.c;
  if (t.st === 'go') {
    if (!c || !c.down || !s) { drop(sim, t); t.st = 'home'; return; } const [x, z] = bodyAt(c), d = Math.hypot(x - a.x, z - a.z);
    if (t.t <= 0) { t.t = 0.45; const r = risk(sim, a, x, z); if (r > DARE && d < SMOKE.reach && d > 5) { const m = a.smoke > 0 ? a : b.smoke > 0 ? b : null; if (m) { t.st = 'smoke'; t.t = 1.1; t.by = m; t.to = [x, z]; m.animT = 0; speak(sim, m, 'smoke'); return; } if (r > DARE * 1.6) { c.tryT = sim.t + 9; drop(sim, t); t.st = 'home'; speak(sim, a, 'medno'); return; } } else if (r > DARE_SMOKE * 1.2) { c.tryT = sim.t + 9; drop(sim, t); t.st = 'home'; speak(sim, a, 'medno'); return; } }
    if (d < 1.9 && t.apart < SPAN + 1.6) { t.st = 'load'; t.t = 2.4; t.x = x; t.z = z; t.yaw = c.yaw; speak(sim, a, 'lift'); }
  } else if (t.st === 'smoke') { if (t.t < 0.55 && t.by) { const m = t.by, R = sim.R; t.by = null; m.smoke = 0; sim.shells.push({ k: 'smoke', x0: m.x + Math.sin(m.yaw) * 0.4, z0: m.z + Math.cos(m.yaw) * 0.4, y0: m.y + 1.7, x: t.to[0] + R.range(-1, 1) + 2.5, z: t.to[1] + R.range(-1, 1), t: 0, T: 0.8 + Math.hypot(t.to[0] - m.x, t.to[1] - m.z) / 26, dmg: 0, blast: 0, crater: 0, h: 3.6, by: m, side: 0 }); } if (t.t <= 0) t.st = t.on ? 'carry' : 'go'; }
  else if (t.st === 'load') { if (!c?.down) { t.c = null; t.st = 'home'; return; } if (t.t < 1.5 && !t.on) { t.on = true; c.x = t.x; c.z = t.z; } if (t.t <= 0) { if (s && Math.hypot(b.x - s.x, b.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z)) { t.a = b; t.b = a; } t.st = 'carry'; } }
  else if (t.st === 'carry') {
    if (!c) { t.st = 'home'; return; } if (s && Math.hypot(a.x - place(s, 0, 6.4)[0], a.z - place(s, 0, 6.4)[1]) < 1.3) { t.st = 'give'; t.t = 1.2; speak(sim, a, 'medin'); return; }
    if (t.t <= 0) { t.t = 0.4; const q = foeNear(sim, a, 9) || foeNear(sim, b, 9), m = a.smoke > 0 ? a : b.smoke > 0 ? b : null; if (q) { let n = 0; sim.mb.each(q.x, q.z, 8, () => { n++; }); if (m && n > 2 && Math.hypot(q.x - m.x, q.z - m.z) > 3.5) { t.st = 'smoke'; t.t = 1.1; t.by = m; t.to = [q.x - 2, q.z]; m.animT = 0; speak(sim, m, 'smoke'); } else if (a.arm.mag + b.arm.mag > 0) { t.st = 'guard'; t.t = 5; } } }
  } else if (t.st === 'guard') { const q = foeNear(sim, a, 12) || foeNear(sim, b, 12); if (!q || t.t <= 0 || a.arm.mag + b.arm.mag <= 0) { t.st = t.c ? 'carry' : 'home'; t.t = 2.5; } }
  else if (t.st === 'give') { if (t.t <= 0) { if (c && s) { c.bed = s; c.litter = null; c.care = 0; c.x = s.x; c.z = s.z; } t.c = null; t.on = false; t.st = 'wait'; t.t = 0.3; } }
  else if (t.st === 'home') { if (t.t <= 0) { t.t = 0.5; if (foeNear(sim, a, 7) && a.arm.mag + b.arm.mag > 0) { t.st = 'guard'; t.t = 4; return; } const c2 = s && choose(sim, t); if (c2) { t.c = c2; c2.litter = t; t.st = 'go'; return; } } const p = s ? place(s, 0, 7) : [HQ.x + 12, HQ.z + 6]; if (Math.hypot(a.x - p[0], a.z - p[1]) < 3) { t.st = 'wait'; t.t = 0; } }
}

/** One medic's own movements. The one in front finds the way, the one behind is led by the stretcher between them. */
export function stepMedic(sim, m, dt) {
  company(sim, m); calm(sim, m, dt); const t = m.crew; m.want = t?.c ? 'rescue' : 'idle'; m.near = 99; m.target = null; m.bear = 0; const ground = () => { m.y = sim.map.height(m.x, m.z); }, stop = (anim) => { m.goal = null; m.path = null; m.speed = 0; m.anim = anim; ground(); };
  if (m.arm.mag <= 0 || !t || t.st !== 'guard') { /* hands full, or nothing left to fire */ } else { const q = foeNear(sim, m, m.arm.d.range * 0.6); if (q) { m.target = q; m.near = Math.hypot(q.x - m.x, q.z - m.z); const want = Math.atan2(q.x - m.x, q.z - m.z); m.yaw = turnTo(m.yaw, want, dt * 9); m.pitch = clamp(Math.atan2(q.y + (q.air || 0) + q.def.h * 0.6 - m.y - 1.4, m.near), -0.9, 0.9); stop(m.shotT && sim.t - m.shotT < 0.22 ? 'pfire' : 'paim'); if (m.fireT <= 0) { shoot(sim, m, m.arm, q, m.near, null, false); m.animT = 0; } return; } }
  const T = tents(sim), s = home(T, m.x, m.z), idle = (i) => { const p = s ? place(s, -3.4, 2.6 + i * SPAN) : [HQ.x + 13, HQ.z + 8 + i * SPAN]; if (Math.hypot(p[0] - m.x, p[1] - m.z) > 0.7) { if (!m.goal) { m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.4; goTo(sim, m, p[0], p[1], 0.5); } } m.slow = 1; if (m.goal) walk(sim, m, dt); m.anim = m.speed > 2.4 ? 'run' : m.speed > 0.3 ? 'walk' : 'idle'; m.phase += m.speed * dt; ground(); return; } stop('idle'); m.yaw = turnTo(m.yaw, Math.PI / 2 + Math.sin(sim.t * 0.21 + m.shade * 9) * 0.4, dt * 2); };
  if (!t) return idle(0); const lead = m === t.a, o = lead ? t.b : t.a;
  if (t.st === 'wait') return idle(lead ? 0 : 1);
  if (t.st === 'smoke') { if (t.by === m || t.t < 0.55) { m.yaw = turnTo(m.yaw, Math.atan2(t.to[0] - m.x, t.to[1] - m.z), dt * 9); } return stop(t.by === m || (t.t < 0.55 && m.smoke === 0 && m.animT < 1.2) ? 'throw' : t.on ? 'crew' : 'idle'); }
  if (t.st === 'guard') return stop(m.arm.mag > 0 ? 'paim' : 'crew');
  if (t.st === 'load' || t.st === 'give') { if (t.st === 'load') { const k = (lead ? 1 : -1) * (Math.hypot(t.x + Math.sin(t.yaw) - t.a.x, t.z + Math.cos(t.yaw) - t.a.z) < Math.hypot(t.x - Math.sin(t.yaw) - t.a.x, t.z - Math.cos(t.yaw) - t.a.z) ? 1 : -1), x = t.x + Math.sin(t.yaw) * k * SPAN / 2, z = t.z + Math.cos(t.yaw) * k * SPAN / 2, d = Math.hypot(x - m.x, z - m.z); if (d > 0.12) { const v = Math.min(d, 2.2 * dt) / d; m.x += (x - m.x) * v; m.z += (z - m.z) * v; m.yaw = turnTo(m.yaw, Math.atan2(x - m.x, z - m.z), dt * 9); m.speed = 1.4; m.phase += 1.6 * dt; m.anim = 'walk'; ground(); return; } m.yaw = turnTo(m.yaw, Math.atan2(t.x - m.x, t.z - m.z), dt * 8); } return stop('crew'); }
  // on the move: the leader walks, the other is towed
  const load = t.on ? 0.66 : 0.95;
  if (lead) {
    const p = t.st === 'go' && t.c ? bodyAt(t.c) : s ? place(s, 0, t.st === 'carry' ? 6.4 : 7) : [HQ.x + 12, HQ.z + 6]; if (t.apart > SPAN + 0.9) { stop(t.on ? 'bear' : 'idle'); m.yaw = turnTo(m.yaw, Math.atan2(o.x - m.x, o.z - m.z), dt * 5); return; }
    if (!m.goal || Math.hypot(m.goal.x - p[0], m.goal.z - p[1]) > 1.5) { m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.3; goTo(sim, m, p[0], p[1], 0.8); if (!m.goal && m.noWay > 6) { m.noWay = 0; if (t.c && !t.on) { t.c.tryT = sim.t + 20; drop(sim, t); t.st = 'home'; } } } }
    m.slow = load; if (m.goal) walk(sim, m, dt); else m.speed = 0; m.slow = 1;
  } else {
    const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz) || 1; if (d > SPAN + 0.9) { if (!m.goal || Math.hypot(m.goal.x - o.x, m.goal.z - o.z) > 2.5) { m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.3; goTo(sim, m, o.x, o.z, SPAN * 0.95); } } m.slow = 1; if (m.goal) walk(sim, m, dt); m.anim = m.speed > 2.4 ? 'run' : m.speed > 0.3 ? 'walk' : 'idle'; m.phase += m.speed * dt; ground(); return; }
    m.goal = null; m.path = null; const x = o.x + (dx / d) * SPAN, z = o.z + (dz / d) * SPAN, mv = Math.hypot(x - m.x, z - m.z), v = Math.min(mv, dt * 6.5) / (mv || 1); m.x += (x - m.x) * v; m.z += (z - m.z) * v; m.speed = lerp(m.speed, (mv * v) / dt, 0.3); m.yaw = turnTo(m.yaw, Math.atan2(o.x - m.x, o.z - m.z), dt * 8);
  }
  m.bear = 1; m.phase += m.speed * dt; m.anim = m.speed > 2.4 ? 'bearrun' : m.speed > 0.3 ? 'bearwalk' : 'bear'; ground();
  if (!lead) { const f = t.a; t.x = (f.x + m.x) / 2; t.z = (f.z + m.z) / 2; t.yaw = Math.atan2(f.x - m.x, f.z - m.z); if (t.on && t.c) { t.c.x = t.x; t.c.z = t.z; t.c.yaw = t.yaw; t.c.y = m.y; } }
}
