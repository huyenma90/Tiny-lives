// The flamethrower: a few seconds of fire that reach a stone's throw and set a whole pack alight. What burns keeps burning.
import { clamp, angDiff, lerp } from './util.js';
import { coast } from './map.js';
import { speak } from './speak.js';
import { strike, THIN } from './solid.js';
import { MAW } from './mound.js';
import { GAS, bare, cloud, poison } from './gas.js';

/** Metres it reaches, half the width of the cone in radians, seconds a creature goes on burning and what that costs it each second. */
export const FLAME = { reach: 17, wide: 0.19, last: 4, dps: 42 };
export const tank = (sim, d) => (d.gas ? d.mag : Math.round(d.mag * (1 + 0.5 * Math.max(0, sim.lvl('flamer') - 1))));

export function ignite(sim, m, s, by = null) { if (m.dead || m.under || (m.y < -0.35 && !m.air)) return; m.burn = Math.max(m.burn || 0, s * (sim.sky().rain ? 0.7 : 1)); if (by) m.burnBy = by; }
/** Fire is light: whoever stands near the jet, or near something that burns, can be seen and shot at. */
export function flameLight(sim, L) {
  for (const m of sim.alive) if (m.k === 'flamer' && m.shotT && sim.t - m.shotT < 1.1) { const x = Math.sin(m.yaw), z = Math.cos(m.yaw); L.pool(m.x, m.z, 11, 0.6); L.pool(m.x + x * 9, m.z + z * 9, 20, 0.95); L.pool(m.x + x * 20, m.z + z * 20, 14, 0.5); }
  let n = 0; for (const q of sim.monsters) if (q.burn > 0 && !q.dead && (q.id + sim.tick) % 3 && n++ < 24) L.pool(q.x, q.z, 9, 0.6);
}
/** One creature on fire. */
export function smoulder(sim, m, dt) { m.burn -= dt; if (m.y < -0.35 && !m.air) { m.burn = 0; return; } sim.hurt(m, FLAME.dps * (m.def.maw ? MAW.fire : m.def.armour ? 0.6 : 1) * (1 + 0.3 * Math.max(0, sim.lvl('flamer') - 1)) * dt, { quiet: 1, by: m.burnBy }); }

/** Where the nozzle is when he holds it level: low at the hip, or raised to the shoulder to get over a wall. Height of the waist he bends at, then above it, ahead of him, to his right. */
const GRIP = { low: [1.01, 0.11, 0.86, 0.23], high: [1.05, 0.395, 0.95, 0.115] };
/** How much lower than its first direction the jet ends, tried in this order when the straight way is shut: it goes over the wall and falls behind it. */
const SAG = [0, 0.5, 1.1, 2];
function nozzle(m, yaw, grip, pitch) { const [w, up, on, side] = GRIP[grip], c = Math.cos(pitch), n = Math.sin(pitch), o = on * c - up * n, fx = Math.sin(yaw), fz = Math.cos(yaw); return { x: m.x + fx * o - fz * side, y: m.y + w + up * c + on * n, z: m.z + fz * o + fx * side }; }
/** How much of the way a jet gets before something solid stops it, 0 to 1. Houses, bunkers, the sea wall, sandbags and vehicles do; wire and single posts do not. */
export function gets(sim, a, x, y, z, sag = 0) {
  const n = sag ? 4 : 1; let [px, py, pz] = [a.x, a.y, a.z]; for (let i = 1; i <= n; i++) {
    const u = i / n, qx = lerp(a.x, x, u), qz = lerp(a.z, z, u), qy = lerp(a.y, y, u) + sag * u * (1 - u), dx = qx - px, dy = qy - py, dz = qz - pz, D = Math.hypot(dx, dy, dz) || 1e-6, w = sim.wallAt(px, py, pz, qx, qy, qz, true), s = strike(sim, px, py, pz, dx / D, dy / D, dz / D, D, 0, THIN), t = Math.min(w < 1 ? w : 2, s ? s.d / D : 2); if (t < 1) return (i - 1 + t) / n; [px, py, pz] = [qx, qy, qz]; } return 1;
}
/** How he can burn a creature from where he stands: { grip, sag, pitch, n: the nozzle }, or null if something is in between. He keeps it at his shoulder while he stands there. */
export function aimJet(sim, m, T) {
  const r = Math.hypot(T.x - m.x, T.z - m.z), yaw = Math.atan2(T.x - m.x, T.z - m.z), y = T.y + (T.air || 0) + 0.5, at = r - T.r - 0.3, ways = m.way?.grip === 'high' ? RAISED : WAYS; for (const w of ways) {
    const pitch = clamp(Math.atan2(y + w.sag - m.y - (w.grip === 'high' ? 1.44 : 1.12), r), -0.9, 0.9), n = nozzle(m, yaw, w.grip, pitch), far = Math.hypot(T.x - n.x, T.z - n.z); if (at > 1.2 && gets(sim, { x: m.x, y: lerp(m.y + 1.3, n.y, 0.5), z: m.z }, n.x, n.y, n.z) < 1) continue; if (at > 1.2 && gets(sim, n, T.x, y, T.z, w.sag) * far < far - T.r - 0.3) continue; m.way = w; return { ...w, pitch, n };
  } return null;
}
const HIGH = SAG.map((sag) => ({ grip: 'high', sag })), LOW = { grip: 'low', sag: 0 }, WAYS = [LOW, ...HIGH], RAISED = [...HIGH, LOW];

/** What the jet does to a creature it reaches, e metres from him. Fire sears it from outside, and armour helps; gas does not ask for armour. */
function lick(sim, m, q, d, e) { if (d.gas) { sim.hurt(q, d.dmg * (1 - 0.3 * (e / d.range)), { quiet: 1, by: m, w: 'gas' }); poison(sim, q, m); return; } sim.hurt(q, d.dmg * (1 + 0.3 * Math.max(0, sim.lvl('flamer') - 1)) * (q.def.armour ? 0.6 : 1) * (1 - 0.4 * (e / d.range)), { quiet: 1, by: m }); ignite(sim, q, FLAME.last, m); }
/** One puff, ten a second. Holds back while one of ours stands in the way, and while there is no way for the jet. With gas also while one without a mask stands where the cloud would lie. */
export function spray(sim, m, a, T, r) {
  const R = sim.R; for (const o of near(sim, m, r + 1.5)) if (o !== m && !o.dead && !(a.d.gas && o.k === m.k)) { m.fireT = 0.35; return; } if (a.d.gas && bare(sim, T.x, T.z, GAS.r * 0.9, m)) { m.fireT = 0.5; m.target = null; speak(sim, m, 'holdfire', 0.4); return; } const was = m.way?.grip, J = (r < 3 || sim.sees(m.x, m.y + 1.3, m.z, T.x, T.y + (T.air || 0) + T.def.h * 0.6, T.z, 3)) && aimJet(sim, m, T);
  if (!J) { m.fireT = 0.4; m.target = null; return; } m.dip = J.pitch; if ((was || 'low') !== J.grip) { m.fireT = 0.3; return; } // he raises it first
  const d = a.d, { n } = J, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); m.pitch = J.pitch; m.shotT = sim.t; a.mag--; m.puff = (m.puff || 0) + 1; m.fireT = m.puff % 16 ? 1 / d.rate : 0.45 + R() * 0.3; if (m.puff % 16 === 1) speak(sim, m, d.gas ? 'gasout' : 'flame', 0.6); sim.stats.shots++;
  sim.mb.each(m.x + fx * 9, m.z + fz * 9, 13, (q) => { if (q.dead || q.under) return; const dx = q.x - m.x, dz = q.z - m.z, e = Math.hypot(dx, dz) - q.r; if (e > d.range || q.air > 5) return; if (Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) > FLAME.wide + q.r / Math.max(1, e)) return; if (q !== T && e > 1.2 && shut(sim, m, J, q)) return; lick(sim, m, q, d, e); });
  const far = Math.max(0.6, Math.hypot(T.x - n.x, T.z - n.z)), on = Math.max(1, Math.min(d.range - 1, far + (J.sag ? 0.7 : 2.5))), y = T.y + (T.air || 0) + 0.5, e = on / far, sag = J.sag * e * e, ty = J.sag ? lerp(n.y, y, e) + J.sag * e * (1 - e) : y, k = gets(sim, n, n.x + fx * on, ty, n.z + fz * on, sag), len = on * k, x = n.x + fx * len, z = n.z + fz * len; if (d.gas) { if (m.puff % 5 === 0) cloud(sim, x, z, m); } else if (m.puff % 6 === 0 && k === 1 && sim.map.height(x, z) > 0.05) patch(sim, x + R.range(-1, 1), z + R.range(-1, 1), 5);
  sim.emit(d.gas ? 'gas' : 'flame', { ...n, yaw: m.yaw, len, ty: lerp(n.y, ty, k) + sag * k * (1 - k), sag: sag * k * k, stop: k < 1 ? 1 : 0, id: m.id });
}
/** Is this creature behind something, seen from the nozzle? Asked anew for each of them a few times a second. */
function shut(sim, m, J, q) { const M = (m.shuts ||= new Map()), o = M.get(q.id); if (o && sim.t - o.t < 0.35 && o.grip === J.grip) return o.v; if (M.size > 60) M.clear(); const far = Math.hypot(q.x - J.n.x, q.z - J.n.z), v = gets(sim, J.n, q.x, q.y + (q.air || 0) + 0.5, q.z, J.sag) * far < far - q.r - 0.3; M.set(q.id, { t: sim.t, grip: J.grip, v }); return v; }
/** The jet of the man the player has become: it goes where he points it, up and down too, and burns whatever is in it, our own men as well. */
export function jet(sim, m, d, { x, y, z, yaw, rise, len, stop = 0 }) {
  const R = sim.R, fx = Math.sin(yaw), fz = Math.cos(yaw), ty = y + rise * len; m.puff = (m.puff || 0) + 1;
  sim.mb.each(x + fx * 9, z + fz * 9, 13, (q) => { if (q.dead || q.under) return; const dx = q.x - x, dz = q.z - z, e = Math.max(0, Math.hypot(dx, dz) - q.r); if (e > len + 0.6 || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > FLAME.wide * 0.8 + q.r / Math.max(0.8, e)) return; const at = y + rise * e, lo = q.y + (q.air || 0), w = 0.5 + e * 0.07; if (at < lo - w || at > lo + q.def.h + w) return; const fresh = !((d.gas ? q.gas : q.burn) > 0); lick(sim, m, q, d, e); if (fresh && !q.dead) sim.emit('herohit', {}); });
  sim.sb.each(x + fx * 8, z + fz * 8, 11, (o) => { if (o === m || o.dead || o.inside || o.fall > 0 || (d.gas && o.k === m.k)) return; const dx = o.x - x, dz = o.z - z, e = Math.hypot(dx, dz); if (e > len || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > 0.07 + 0.35 / Math.max(0.6, e)) return; const at = y + rise * e; if (at < o.y - 0.4 || at > o.y + 2.3 || sim.wallAt(x, y, z, o.x, o.y + 1.1, o.z) < 1) return; sim.hitMan(o, d.gas ? 3 : 6, { x: m.x, z: m.z, open: 1, by: m }); });
  const gx = x + fx * len, gz = z + fz * len, g = sim.map.height(gx, gz); if (d.gas) { if (m.puff % 5 === 0 && ty < g + 2.5) cloud(sim, gx, gz, m); } else if (m.puff % 5 === 0 && g > 0.05 && ty < g + 1.6) patch(sim, gx + R.range(-0.8, 0.8), gz + R.range(-0.8, 0.8), 5); sim.emit(d.gas ? 'gas' : 'flame', { x, y, z, yaw, len, ty, stop, id: m.id });
}
/** Burning ground: hurts what walks over it, lights the place, goes out by itself. */
export function patch(sim, x, z, t) { if (x > coast(z) + 60 && sim.map.height(x, z) < 0.05) return; let n = 0; for (const f of sim.fires) if (f.hot) n++; if (n > 36) { const i = sim.fires.findIndex((f) => f.hot); sim.fires.splice(i, 1); } sim.fires.push({ x, z, t: t * (sim.sky().rain ? 0.6 : 1), hot: 1 }); }
export function singe(sim) { for (const f of sim.fires) if (f.hot) sim.mb.each(f.x, f.z, 1.7, (m) => { if (Math.hypot(m.x - f.x, m.z - f.z) < 1.7 && !(m.air > 1.5)) ignite(sim, m, 1.6); }); }
/** The tank on a fallen man's back goes up now and then, and takes what stands over him with it. */
export function burst(sim, m) { sim.sb.each(m.x, m.z, 4.5, (o) => { const d = Math.hypot(o.x - m.x, o.z - m.z); if (o !== m && !o.dead && d < 4.5) sim.hitMan(o, 80 * (1 - 0.6 * d / 4.5), { x: m.x, z: m.z, blast: 1, by: m }); }); sim.emit('fireball', { x: m.x, y: m.y + 0.8, z: m.z }); patch(sim, m.x, m.z, 6); sim.mb.each(m.x, m.z, 5, (q) => { if (Math.hypot(q.x - m.x, q.z - m.z) < 5) { sim.hurt(q, 180, { x: m.x, z: m.z, by: m }); ignite(sim, q, FLAME.last, m); } }); }

/** Our own men inside the cone. */
function near(sim, m, r) { const L = []; sim.sb.each(m.x + Math.sin(m.yaw) * r * 0.5, m.z + Math.cos(m.yaw) * r * 0.5, r * 0.6 + 1, (o) => { if (o.inside) return; const dx = o.x - m.x, dz = o.z - m.z, e = Math.hypot(dx, dz); if (e > 0.4 && e < r && Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) < clamp(0.16 + 0.5 / e, 0, 1)) L.push(o); }); return L; }
