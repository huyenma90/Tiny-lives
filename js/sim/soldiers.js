// Every man thinks for himself: find ammunition, obey an order, serve a gun, build, or take the best place to shoot from.
import { clamp, lerp, angDiff, turnTo, TAU } from './util.js';
import { HQ } from './map.js';
import { inBox } from './nav.js';
import { UNITS, WEAPONS, STRUCTS } from './data.js';
import { speak, postWords, JOBS } from './speak.js';
import { stepMedic, tended } from './medic.js';
import { spray, tank } from './flame.js';
import { dodge, friends, held } from './ownfire.js';
import { DROP, LIFT, MOUTH, about, tubeAt, REACH } from './drill.js';
import { mortarPlace } from './team.js';
import { answer } from './command.js';
import { ROOM, roomOf, roomAt, wayIn, wayTo, corner, floorIn, levelOf, into } from './room.js';
import { stepHero } from './hero.js';
import { place } from './sim.js';
import { rise } from './lay.js';
import { DRIVE, FAST, GUN, enlist, fillCrew, leaveTruck, manned, seated, stepCrew, stepRider, tailOf } from './truck.js';
import { BESIDE, calm, company, nerves, shake, shun, swamped } from './morale.js';

const FIRST = ['Hans', 'Karl', 'Otto', 'Franz', 'Emil', 'Werner', 'Paul', 'Kurt', 'Heinz', 'Josef', 'Georg', 'Walter', 'Fritz', 'Ernst', 'Anton', 'Willi', 'Rolf', 'Bruno', 'Erich', 'Max'], LAST = ['Keller', 'Brandt', 'Vogel', 'Schuster', 'Lang', 'Weber', 'Kraus', 'Berger', 'Huber', 'Seidel', 'Richter', 'Franke', 'Lorenz', 'Winter', 'Sommer', 'Beck', 'Pohl', 'Ritter', 'Haas', 'Jung'];
/** How far a man knows what is going on, in metres. Beyond that he only has the radio. */
const SIGHT = 60;
/** Creatures with a warning of their own. */
const CALL = new Set(['leviathan', 'worm', 'matron', 'butcher', 'hound', 'howler', 'ray']);
export const armOf = (sim, w) => { const d = WEAPONS[w]; return { w, d, mag: d.flame ? tank(sim, d) : d.mag, mags: d.mags - 1 + (d.shell || d.flame ? 0 : sim.lvl('mags')) }; };
export const fullMags = (sim, a) => a.d.mags - 1 + (a.d.shell || a.d.flame ? 0 : sim.lvl('mags'));

export function newSoldier(sim, k, x, z, { team = 0, role = 0 } = {}) {
  const u = UNITS[k], R = sim.R, id = sim.id++, max = sim.manHp(k), doc = k === 'medic'; const pistol = k === 'mortar' && role === 1;
  return { id, k, u, team, role, x, z, y: sim.map.height(x, z), yaw: Math.PI / 2, hp: max, max, arm: doc ? { ...armOf(sim, u.w), mags: 0 } : armOf(sim, pistol ? 'g43' : u.w), smoke: doc ? 1 : 0, name: `${R.pick(FIRST)} ${R.pick(LAST)}`, kills: 0, anim: 'idle', animT: R() * 3, phase: R() * 3, speed: 0, pitch: 0, post: null, at: false, job: null, order: null, path: null, pi: 0, fear: 0, target: null, thinkT: R() * 0.4, fireT: 0, burst: 0, reloadT: 0, meleeT: 0, want: 'idle', busy: 0, fall: 0, dead: false, flash: 0, hero: false, shade: R(), moveT: 0, stuck: 0 };
}

const gunHere = (m) => (m.at && m.post && m.post.crew === 0 && m.post.s?.def.gun ? m.post.s : null);
/** The gun a soldier is serving at the moment, his own or a fixed one. */
export function armNow(sim, m) { const s = gunHere(m); if (!s) return m.arm; if (!s.arm) s.arm = armOf(sim, s.def.gun); return s.arm; }

export function stepSoldier(sim, m, dt) {
  m.flash = Math.max(0, m.flash - dt * 4); calm(sim, m, dt); m.animT += dt; m.fireT -= dt; m.moving = false;
  if (m.fall > 0) { m.fall -= dt * lerp(13, 5.2, clamp(((m.drop ?? 99) - m.fall - 5) / 5)); m.anim = 'hang'; if (m.fall <= 0) { m.fall = 0; sim.emit('land', { x: m.x, y: m.y, z: m.z }); speak(sim, m, 'land'); } return; }
  if (m.hero) return stepHero(sim, m, dt);
  if (m.k === 'medic') return stepMedic(sim, m, dt);
  if (m.dodge && dodge(sim, m, dt)) return;
  if (m.ride && ride(sim, m, dt)) return;
  if (m.daze > 0) { m.daze -= dt; m.anim = 'cower'; m.speed = 0; return; } // hands over his ears
  if (m.nurse && tended(sim, m)) { m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.4; m.target = pickTarget(sim, m, armNow(sim, m)); } m.y = m.at && m.post && m.post.h ? m.post.y : m.room ? floorIn(m.room, m.x, m.z, m.y) : sim.map.height(m.x, m.z); return; }
  m.thinkT -= dt; if (m.thinkT <= 0) { m.thinkT = 0.34 + sim.R() * 0.2; think(sim, m); }
  if (m.reloadT > 0) { m.reloadT -= dt; if (m.reloadT <= 0) { const a = armNow(sim, m); if (a.mags > 0) { a.mags--; a.mag = a.d.mag; } } }
  const goal = m.goal; if (goal) walk(sim, m, dt); else m.speed = 0;
  if (!m.moving) act(sim, m, dt); if (m.at && m.post?.s?.def.dig) m.post.s.held = sim.t;
  if (m.speed > 0.3) { m.anim = m.speed > 2.4 ? 'run' : 'walk'; m.phase += m.speed * dt; }
  if (m.room && !m.at && !goal) m.room = roomAt(sim, m.x, m.z); m.y = m.at && m.post && m.post.h ? lerp(m.y, m.post.y, Math.min(1, dt * 9)) : m.room ? lerp(m.y, floorIn(m.room, m.x, m.z, m.y), Math.min(1, dt * 9)) : sim.map.height(m.x, m.z);
}

function think(sim, m) {
  const a = armNow(sim, m), night = sim.phase !== 'prep'; m.target = pickTarget(sim, m, a); const near = m.near, dry = a.mag <= 0 && a.mags <= 0 && !a.d.shell, low = !a.d.shell && a.mags === 0 && a.mag < a.d.mag * 0.5;
  if (night) { if (m.target && !m.saw) { m.saw = true; speak(sim, m, 'contact'); } const K = m.target?.def; if (K && m.target.k !== m.sawK) { m.sawK = m.target.k; if (CALL.has(m.target.k)) speak(sim, m, m.target.k); else if (K.armour) speak(sim, m, 'brute'); else if (K.fly) speak(sim, m, 'fly'); } if (!m.target && near < 38 && m.at && !gunHere(m) && sim.lightAt(m.x + 22, m.z) < 0.25) speak(sim, m, 'dark', 0.12); } else m.saw = false;
  // 0. swamped, or his nerve is gone: better to give up the place than the men
  const run = night ? nerves(sim, m, near) : (company(sim, m), null), flee = (word, t) => { sim._release(m); m.at = false; m.back = t; m.fled = m.broke = true; m.reT = 0; speak(sim, m, word); shake(sim, m, 8, 0.16); };
  if (run && (run === 'awe' || (m.post && m.at)) && !(m.back > 0) && m.x > HQ.x + 45) flee(run, 6);
  if (night && m.post && m.at && !(m.back > 0) && near < 7 && !m.post.s?.def.roof && m.post.s?.k !== 'hq' && m.x > HQ.x + 45) { let crowd = 0; sim.mb.each(m.x, m.z, 9, (q) => { crowd += q.def.hp > 500 ? 4 : 1; }); if (swamped(m, crowd)) flee('retreat', 7); }
  // 1. ammunition
  if ((dry && near > 2.2) || (low && !m.target && near > 26) || m.want === 'ammo') { if (m.want !== 'ammo') { const p = nearestAmmo(sim, m); if (p) { m.want = 'ammo'; m.depot = p; m.gunRef = gunHere(m); goTo(sim, m, p.x, p.z, p.r); if (dry) sim.emit('dry', { x: m.x, y: m.y, z: m.z, id: m.id }); speak(sim, m, a.d.flame ? 'fuel' : dry ? 'dry' : 'low'); } } if (m.want === 'ammo') { if (m.depot?.s?.dead) { m.want = 'idle'; return; } if (!m.goal && !m.fetchT) m.fetchT = 1.7; return; } }
  if (m.ride) { const v = m.ride, [x, z] = v.k === 'panzer' ? [v.x - Math.sin(v.yaw) * 4.4, v.z - Math.cos(v.yaw) * 4.4] : tailOf(v, m.seat); m.want = 'mount'; if (!m.goal || Math.hypot(m.goal.x - x, m.goal.z - z) > 1.2) goTo(sim, m, x, z, v.k === 'panzer' ? 0.9 : 0.5); return; }
  // 2. orders
  if (m.order && !(m.back > 0)) { const o = m.order; if (m.broke) { m.broke = false; sim._release(m); m.at = false; } if (!m.post) { let best = null, bd = 6.5; const mine = m.k === 'mortar' ? mortarPlace(sim, m) : null; for (const p of sim.posts) { if (p.by || ((p.role != null || (p.crew >= 0 && p.s.def.gun === 'mortar')) && !mine?.(p))) continue; const d = Math.hypot(p.x - o.cx, p.z - o.cz) + Math.hypot(p.x - o.x, p.z - o.z) * 0.2 - (p.crew === 0 && m.k === 'mg' ? 3 : 0) - (roomOf(p.s)?.levels ? p.h * 0.1 : 0); if (d < bd) { bd = d; best = p; } } if (best) take(sim, m, best); else if (Math.hypot(m.x - o.x, m.z - o.z) > 1.1) { if (!m.goal || Math.hypot(m.goal.x - o.x, m.goal.z - o.z) > 0.6) goTo(sim, m, o.x, o.z); } else m.goal = null; } else if (!m.at) goPost(sim, m); m.want = 'fight'; return; }
  // The command post is on the radio: he decides for himself whether he can go. While he holds the line there, nothing else calls him away.
  if (m.call && sim.t >= m.call.t) { const p = answer(sim, m); if (p) { m.reT = 9; take(sim, m, p); return; } }
  if (m.aid) { if (m.aid.over || m.back > 0) m.aid = null; else if (m.post) { m.want = 'fight'; m.job = null; if (!m.at) goPost(sim, m); return; } else { m.call = { h: m.aid, t: 0 }; m.aid = null; } }
  // 3. work, when nothing is close
  const free = m.k !== 'mortar' && !(m.k === 'sniper' && night) && !(m.post?.crew >= 0 && night); if (free && near > (m.k === 'engineer' ? 16 : 30) && (!night || m.k === 'engineer' || (!m.target && m.fear < 0.3))) { const j = findJob(sim, m, night); if (j) { if (m.job !== j) { sim._release(m); m.at = false; m.job = j; const [x, z] = jobSpot(j, m); goTo(sim, m, x, z); speak(sim, m, j.built < 1 ? JOBS[j.k] || j.k : 'repair'); } m.want = 'build'; return; } } m.job = null;
  // 4. daylight: go and find what is left of them
  if (sim.phase === 'dawn' && hunt(sim, m, a)) return;
  // 5. somewhere good to fight from
  m.want = 'fight'; if (m.post && m.at && m.fear > 0.75 && m.hp < m.max * 0.55 && near < 5 && !m.post.s?.def.roof) flee('retreat', 6);
  m.reT = (m.reT ?? 0) - 0.42; if (m.back > 0) m.back -= 0.42; if (!m.post || (m.reT <= 0 && near > 18 && !(m.at && m.target && near < 60 && roomOf(m.post.s)?.levels))) { m.reT = night ? 7 : 3.5; choosePost(sim, m); } if (m.post && !m.at) goPost(sim, m);
}

function pickTarget(sim, m, a) {
  const G = gunHere(m), at = roomOf(G) ? place(G, G.def.gunAt[0], G.def.gunAt[2]) : null, ex = at ? at[0] : m.x, ez = at ? at[1] : m.z; // the gun in a bunker stands closer to the gap than its gunner
  const d = a.d, R = d.range * (m.post?.high ? 1.12 : 1), ey = m.y + (m.u?.vehicle ? 2.4 : 1.3); let best = null, bs = -1e9, near = 1e9; const list = sim.monsters, bx = m.at && m.post && m.post.s ? m.post.yaw : m.k === 'halftrack' && m.speed > 0.5 ? m.yaw : null, tight = m.k === 'halftrack' ? ARC : gunHere(m)?.def.roof ? 1.0 : 2.0, keen = a.w === 'mg42' ? 2.2 : d.scope || d.sight ? 1.5 : 1; // machine-gunners also fire at what they only hear
  if (d.shell && !d.direct) { const F = sim.cmd?.focus?.head; // where the command post wants the fire. Mortars look for the thickest crowd, away from their own men
    for (let i = 0; i < Math.min(26, list.length); i++) { const q = list[(sim.R() * list.length) | 0], r = Math.hypot(q.x - m.x, q.z - m.z); if (r < near) near = r; if (q.under || q.air > 1 || r < d.min || r > d.range || q.y < -2.2) continue; let n = 0; sim.mb.each(q.x, q.z, 6, (o) => { n += o.def.hp > 500 ? 5 : 1; }); const v = n * (0.5 + sim.lightAt(q.x, q.z)) * (F && Math.hypot(q.x - F.x, q.z - F.z) < 24 ? 1.6 : 1) - friends(sim, q.x, q.z, d.blast * (1 + 0.2 * sim.lvl('shells')) + 2.5) * 40; if (v > bs) { bs = v; best = q; } } m.near = near; return bs > 0 ? best : null; }
  for (let i = 0; i < list.length; i++) {
    const q = list[i]; if (q.dead || q.under) continue; const dx = q.x - m.x, dz = q.z - m.z, r = Math.hypot(dx, dz); if (r < near) near = r; if (r > R || (q.y < -1.1 && !q.air) || r > sim.seeAt(q.x, q.z) * keen) continue; const lit = sim.lightAt(q.x, q.z), up = q.air > 1; if (q.def.hide && lit < (d.scope ? 0.25 : 0.42) && r > 13) continue; if (lit < 0.3 && r > (24 + 95 * lit * sim.sky().sight) * (d.scope ? 1.8 : d.sight ? d.sight : d.air && up ? 3 : 1)) continue;
    let v = 40 / (r + 6) + lit * 0.5 + (q === m.target ? 0.5 : 0) - (m.fear > 0.4 ? r * 0.02 : 0); if (d.direct) v += Math.min(3, q.def.hp / 700) - (r < 8 ? 3 : 0); else if (d.scope) v += (q.def.danger || 0) * 1.6 - (q.hp < d.dmg * 0.4 ? 0.8 : 0) + Math.min(1, r / 60); else if (d.air) v += up ? 5 : q.def.armour ? 0.4 : 0; else if (q.def.armour) v -= 0.8; if (bx != null && Math.abs(angDiff(bx, Math.atan2(dx, dz))) > tight) v -= 5; if (v > bs && d.direct && !m.vehicle && friends(sim, q.x, q.z, d.blast + 1, m)) v -= 9; if (v > bs) { if (r > 9 && !sim.sees(m.x, ey, m.z, q.x, q.y + (q.air || 0) + q.def.h * 0.75, q.z, r > 40 ? 9 : 6)) continue; if ((r > 3 || m.room) && sim.wallAt(ex, ey, ez, q.x, q.y + (q.air || 0) + q.def.h * 0.75, q.z) < 1 - q.r / r) continue; bs = v; best = q; }
  }
  m.near = near; return bs > -3 ? best : null;
}

/** Looks for the nearest creature that few others are after, and leaves a thick pack to the guns until it has thinned out. */
function prey(sim, m) {
  const packs = sim.monsters.length > sim.alive.length * 1.2; let best = null, bs = 1e9; const after = sim.after?.t === sim.tick ? sim.after : (sim.after = { t: sim.tick, n: new Map() }); if (!after.n.size) for (const o of sim.alive) if (o.prey && !o.prey.dead) after.n.set(o.prey, (after.n.get(o.prey) || 0) + 1);
  for (const q of sim.monsters) { if (q.dead || q.under || q.y < -1.2) continue; const v = Math.hypot(q.x - m.x, q.z - m.z) + (after.n.get(q) || 0) * (q.def.hp > 1000 ? 3 : 12) - (q === m.prey ? 15 : 0); if (v < bs) { if (packs) { let n = 0; sim.mb.each(q.x, q.z, 11, (o) => { n += o.def.hp > 500 ? 5 : 1; }); if (n > 9) continue; } bs = v; best = q; } } return best;
}
function hunt(sim, m, a) {
  if (m.back > 0) return false; // he has had enough of it for the moment
  if (m.k === 'mortar' || m.hp < m.max * 0.35 || (a.mag <= 0 && a.mags <= 0) || (m.post?.crew >= 0 && m.at && m.target)) { m.prey = null; return false; } const reach = Math.min(34, a.d.range * 0.55);
  if (m.target && m.near < reach) { if (m.post && m.at) return false; m.goal = null; m.path = null; m.want = 'hunt'; return true; } // close enough: down on one knee, and fire
  const q = m.prey = prey(sim, m); if (!q) return false; if (!m.hunting) { m.hunting = true; speak(sim, m, 'hunt', 0.6); } sim._release(m); m.at = false; m.want = 'hunt'; const side = ((m.id * 5) % 7) - 3, x = q.x - 4, z = q.z + side * 3.2; if (!m.goal || m.goal.q !== q || Math.hypot(m.goal.x - x, m.goal.z - z) > 9) { goTo(sim, m, x, z, reach * 0.7); if (m.goal) m.goal.q = q; } return true;
}
function nearestAmmo(sim, m) { let best = null, bd = 1e9; for (const s of sim.structs) if (s.def.ammo && s.built >= 1 && !s.dead) { const d = Math.hypot(s.x - m.x, s.z - m.z) - (s.k === 'hq' ? 6 : 0); if (d < bd) { bd = d; best = { x: s.x, z: s.z, r: s.k === 'hq' ? 11.5 : 3.2, s }; } } for (const v of sim.vehicles) if (!v.dead && v.k === 'halftrack' && v.speed < 0.5 && !v.run) { const d = Math.hypot(v.x - m.x, v.z - m.z); if (d < bd) { bd = d; best = { x: v.x, z: v.z, r: 4, s: v }; } } return best; }
function findJob(sim, m, night) { let best = null, bd = night ? 70 : 1e9; for (const s of sim.structs) { const todo = s.built < 1, hurt = !todo && s.hp < s.max * (m.k === 'engineer' ? 0.92 : 0.6) && !s.def.fixed; if (!todo && !hurt) continue; if (s !== m.job && s.builders >= (s.def.build > 12 ? 4 : 2)) continue; const d = Math.hypot(s.x - m.x, s.z - m.z) + (hurt ? 40 : 0) + s.builders * 12 - (s === m.job ? 25 : 0); if (d < bd) { bd = d; best = s; } } return best; }
function jobSpot(s, m) { const r = s.def.box ? Math.max(...s.def.box) + 0.9 : 2.4, a = Math.atan2(m.x - s.x, m.z - s.z) + ((m.id * 0.7) % 1.6) - 0.8; return [s.x + Math.sin(a) * r, s.z + Math.cos(a) * r]; }

/** Scores every free post: how much of the monsters' road it covers, cover, height, distance, light, who is already there. */
function choosePost(sim, m) {
  let foes = 0; sim.mb.each(HQ.x, HQ.z, 80, () => { foes++; }); sim.home = foes; let guards = 0; for (const o of sim.alive) if (o !== m && o.post?.s?.k === 'hq') guards++; sim.rear = foes < 3 && guards >= Math.floor(sim.alive.length / 10); // one man in ten watches the command post, the rest go to the front
  let up = 0; for (const o of sim.alive) if (o !== m && o.k !== 'sniper' && o.post?.s?.k === 'villa') up++; let come = 0; sim.mb.each(HQ.x, HQ.z, 135, () => { come++; }); sim.loft = come < 4 && up >= Math.floor(sim.alive.length / 12); // and one in twelve the empty houses, until they are wanted there
  const R = m.arm.d.range, wasS = m.post ? score(sim, m, m.post, R) + 0.55 : -1e9; let best = null, bs = wasS; if (m.k === 'mortar') return mortarPost(sim, m);
  const H = sim.hero && !sim.hero.dead ? sim.hero : null; for (const p of sim.posts) { if (p.by || p.aid || p.role != null || (H && Math.hypot(p.x - H.x, p.z - H.z) < 0.9)) continue; if (p.crew >= 0) { const g = p.s.def.gun; if (m.k === 'sniper' || m.k === 'flamer' || g === 'mortar' || (g !== 'mg42' && m.k === 'mg')) continue; } const v = score(sim, m, p, R); if (v > bs) { bs = v; best = p; } } if (best) { const w = postWords(sim, m, best); take(sim, m, best); if (w && m.post === best) speak(sim, m, w); }
}
function score(sim, m, p, R) {
  const d = Math.hypot(p.x - m.x, p.z - m.z); let v = p.val * (R < 60 ? 0.7 : 1.1) + p.cover * 0.7 + p.high * 0.3 + (p.s ? 0.45 : 0) - (p.s?.k === 'hq' && sim.rear ? 2.2 : p.s?.k === 'villa' && sim.loft && m.k !== 'sniper' ? 2.6 : 0) - d / 150 + ((m.id * 7.13 + p.x * 3.7) % 1) * 0.22; const h = sim.heat, told = m.x < HQ.x + 50; if (h && (told || Math.abs(p.z - m.z) < SIGHT)) { const b = clamp(Math.floor((p.z + 180) / 36), 0, 9); v += h[b] * 0.7; }
  if (p.crew >= 0) { const g = p.s.def.gun; v += g === 'mg42' ? (m.k === 'mg' ? 3 : 1.0) : (g === 'flak38' && !sim.fliers ? (p.s.given && !(sim.home > 2) ? -4 : 0.9) : 2.0) - p.crew * 0.25; } else if (m.k === 'mg' && p.s?.def.roof) v += 0.5; else if (m.k === 'sniper') v += p.high * 1.8 + clamp((HQ.x + 105 - p.x) / 40, -1.2, 0.4) - (p.s?.def.dig ? 0.4 : 0); // up high, and well back from the water
  if (m.k === 'flamer') v += clamp((p.x + 62) / 50, -1, 0.7) + p.cover * 0.6 - p.high * 0.8; // up front, where they come close
  v -= shun(m, p); if (m.back > 0) v += (m.x - p.x) * 0.05; let foes = 0; if (d > 4 && (told || d < SIGHT)) sim.mb.each(p.x, p.z, 7, () => { foes++; }); if (foes > 1) v -= foes * 0.6; let tight = 0, with_ = 0; sim.sb.each(p.x, p.z, BESIDE, (o) => { if (o === m) return; const q = Math.hypot(o.x - p.x, o.z - p.z); if (q < 3.2) tight++; if (q < BESIDE) with_++; }); return v - tight * 0.12 + Math.min(3, with_) * (m.back > 0 ? 0.3 : 0.08); // near the others, but not on top of them
}
function mortarPost(sim, m) { if (m.post) return; const mine = mortarPlace(sim, m); let best = null, bs = -1e9; for (const p of sim.posts) { if (p.by || !(p.role != null || p.crew >= 0) || !mine(p)) continue; const v = (p.s ? 60 : 0) - Math.hypot(p.x - m.x, p.z - m.z); if (v > bs) { bs = v; best = p; } } if (best) take(sim, m, best); }
function take(sim, m, p) { sim._release(m); m.post = p; p.by = m.id; m.at = false; goPost(sim, m); }
function goPost(sim, m) { const p = m.post, up = !!roomOf(p.s)?.levels; if (Math.hypot(p.x - m.x, p.z - m.z) < 0.35 && !(up && Math.abs(p.y - m.y) > 0.8)) { arrive(sim, m); return; } if (!m.goal || m.goal.p !== p) { goTo(sim, m, p.x, p.z, 0.4, up ? p.y : null); if (m.goal) m.goal.p = p; else { m.badPost = (m.badPost || 0) + 1; sim._release(m); } } }
function arrive(sim, m) { if (m.aid) { speak(sim, m, 'plug'); if (m.aid.thin) { m.aid.men.delete(m.id); m.aid = null; } } else if (m.fled) { m.fled = false; speak(sim, m, 'regroup'); } else if (sim.phase === 'prep') speak(sim, m, 'watch', 0.5); m.at = true; m.goal = null; m.path = null; m.x = m.post.x; m.z = m.post.z; m.room = roomOf(m.post.s) ? m.post.s : null; }
export function goTo(sim, m, x, z, r = 0.4, y = null) { m.at = false; m.goal = { x, z, r }; const A = roomAt(sim, m.x, m.z), B = roomAt(sim, x, z), over = A !== B; if (A && !over) { m.path = [...wayTo(A, m.x, m.z, m.y, levelOf(A, y ?? A.y)), x, z]; if (ROOM[A.k].levels) m.path.doors = [A]; m.pi = 0; return; } if (!over && Math.hypot(x - m.x, z - m.z) < 5) { m.path = [x, z]; m.pi = 0; return; } if ((sim.pathN || 0) > 7 && sim.pathTick === sim.tick) { m.goal = null; m.thinkT = 0.06; return; } if (sim.pathTick !== sim.tick) { sim.pathTick = sim.tick; sim.pathN = 0; } sim.pathN++; m.path = over ? byDoor(sim, m, x, z, A, B, y) : sim.nav.path(m.x, m.z, x, z); m.pi = 0; if (!m.path) { m.goal = null; m.job = null; m.noWay = (m.noWay || 0) + 1; } }

/** Into a bunker and out of it there is only the door. */
function byDoor(sim, m, x, z, A, B, y) {
  const O = A ? wayIn(A, m.x, m.z) : [], I = B ? wayIn(B, x, z, y ?? undefined) : [], a = A ? O.slice(0, 2) : [m.x, m.z], b = B ? I.slice(0, 2) : [x, z], mid = Math.hypot(a[0] - b[0], a[1] - b[1]) < 3 ? [] : sim.nav.path(a[0], a[1], b[0], b[1]); if (!mid) return null;
  const P = A ? wayTo(A, m.x, m.z, m.y, 0) : []; for (let i = O.length - 2; i >= 0; i -= 2) P.push(O[i], O[i + 1]); const n = mid.length; if (A) for (let i = 0; i < Math.min(n, 6); i += 2) { const c = corner(A, mid[i], mid[i + 1]); if (c.length) { mid.splice(i, 0, ...c); break; } } if (B && n) for (let i = mid.length - 2; i >= Math.max(0, mid.length - 6); i -= 2) { const c = corner(B, mid[i], mid[i + 1]); if (c.length) { mid.splice(i + 2, 0, ...c); break; } } P.push(...mid, ...I, x, z); P.doors = [A, B].filter(Boolean); return P;
}
export function walk(sim, m, dt) {
  const g = m.goal, p = m.path; if (!p) { m.goal = null; return; } const last = m.pi >= p.length - 2, tx = p[m.pi], tz = p[m.pi + 1], dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), left = Math.hypot(g.x - m.x, g.z - m.z);
  if ((left < g.r && (last || !p.doors)) || (last && d < 0.25)) { m.goal = null; m.path = null; m.speed = 0; if (g.p && m.post === g.p) arrive(sim, m); return; } const tight = p.doors?.some((s) => Math.hypot(tx - s.x, tz - s.z) < (ROOM[s.k].levels ? 6.2 : 4.6)), stair = m.room && ROOM[m.room.k].levels; if (p.doors) m.room = roomAt(sim, m.x, m.z); if (d < (last ? 0.25 : tight ? 0.35 : 1.1)) { m.pi += 2; if (m.pi >= p.length) { m.goal = null; m.path = null; } m.moving = true; return; }
  // Someone too close to ignore: turn and shoot before running on.
  if (m.target && m.near < 6.5 && m.want !== 'ammo' && m.want !== 'mount' && armNow(sim, m).mag > 0) { m.speed = 0; return; }
  const s = m.u.speed * (1 + 0.12 * sim.lvl('boots')) * (m.want === 'fight' && sim.phase === 'prep' && left < 5 ? 0.6 : 1) * (1 - 0.35 * clamp(sim.map.slope(m.x, m.z))) * (0.8 + 0.2 * (m.hp / m.max)) * (m.slow || 1) * (stair ? 0.62 : 1); let ux = dx / d, uz = dz / d;
  sim.sb.each(m.x, m.z, 0.9, (o) => { if (o === m || o.dead || stair) return; const ex = m.x - o.x, ez = m.z - o.z, e = Math.hypot(ex, ez); if (e < 0.85 && e > 0.01) { const side = ux * ez - uz * ex > 0 ? 1 : -1; ux += (ex / e) * 0.5 - uz * side * 0.35; uz += (ez / e) * 0.5 + ux * side * 0.35; } }); const l = Math.hypot(ux, uz) || 1;
  m.speed += (s - m.speed) * Math.min(1, dt * 7); const step = Math.min(m.speed * dt, d); m.x += (ux / l) * step; m.z += (uz / l) * step; m.yaw = turnTo(m.yaw, Math.atan2(ux, uz), dt * 9); m.pitch *= 0.8; m.moving = true; m.at = false;
  m.stuckD = m.stuckD ?? left; m.moveT += dt; if (m.moveT > 3) { const on = m.stuckI !== m.pi; m.stuckI = m.pi; if (Math.abs(m.stuckD - left) < 1.2 && !(p.doors && on)) { m.goal = null; m.path = null; m.job = null; sim._release(m); } m.stuckD = left; m.moveT = 0; }
}

function act(sim, m, dt) {
  m.speed = 0; const a = armNow(sim, m), gun = gunHere(m), st = m.at && m.post ? m.post.stance : 'aim', kneel = st === 'kneel' || (!m.at && !m.goal), wall = m.at && m.post && st === 'aim';
  if (m.fetchT > 0) { m.fetchT -= dt; m.anim = 'build'; if (m.fetchT <= 0) { m.fetchT = 0; refill(sim, m); m.want = 'fight'; m.thinkT = 0; } return; }
  if (m.want === 'build' && m.job && !m.goal) { const s = m.job; if (s.dead || (s.built >= 1 && s.hp >= s.max)) { m.job = null; return; } m.yaw = turnTo(m.yaw, Math.atan2(s.x - m.x, s.z - m.z), dt * 7); m.anim = 'build'; const w = dt * (m.u.build || 1) * (1 + 0.3 * sim.lvl('tools')); s.builders = Math.max(s.builders, 1); s.touch = sim.t; if (!s.team) s.team = new Set(); s.team.add(m.id); if (s.built < 1) { s.built = Math.min(1, s.built + w / s.def.build); s.hp = Math.min(s.max, s.hp + (w / s.def.build) * s.max * 0.9); if (sim.tick % 9 === m.id % 9) sim.emit('work', { x: s.x, y: s.y, z: s.z, k: s.k }); if (s.built >= 1) { sim.emit('built', { k: s.k, x: s.x, y: s.y, z: s.z }); speak(sim, m, 'built'); m.job = null; sim.pending = true; if (s.def.dig) sim._dig(s); } } else { s.hp = Math.min(s.max, s.hp + w * 14); if (s.hp >= s.max) m.job = null; } return; }
  if (gun) { const n = gun.crew.filter((p) => p.by && sim.alive.find((o) => o.id === p.by)?.at).length; gun.manned = sim.t; gun.help = n / gun.def.crew; }
  if (m.at && m.post?.crew > 0 && m.k !== 'mortar') { m.anim = st; m.yaw = turnTo(m.yaw, m.post.yaw + (m.post.s.turret || 0) * 0.3, dt * 4); if (m.near > 5 || !m.target) return; }
  if (m.k === 'mortar' && m.at && m.post) { if (sim.tick % 5 === m.id % 5) { const o = sim.alive.find((q) => q !== m && q.k === 'mortar' && q.at && q.post && q.role !== m.role && (q.post.s ? q.post.s === m.post.s : q.post.pair === m.post.pair)); m.mate = o && !(o.near < 6) ? o : null; } if (m.role === 1) { m.anim = 'loader'; m.yaw = turnTo(m.yaw, (m.mate ? m.mate.yaw : m.post.yaw + (m.post.s ? Math.PI / 2 : 0)) - Math.PI / 2, dt * 6); if (m.near > 6) return; } if (m.role === 0 && (a.d.shell || m.dropT > 0) && serve(sim, m, m.dropT > 0 ? m.tube : a, dt)) return; }
  const T = m.target && !m.target.dead && !m.target.under ? m.target : null;
  if (m.meleeT > 0) { m.meleeT -= dt; m.anim = 'melee'; return; }
  if (T && m.near < 1.9 + T.r && (a.mag <= 0 || sim.R() < dt * 0.5) && !gun && !m.post?.h) { m.meleeT = 0.8; m.animT = 0; speak(sim, m, 'melee', 0.6); m.yaw = Math.atan2(T.x - m.x, T.z - m.z); sim.hurt(T, 46, { x: m.x, z: m.z, by: m }); sim.emit('stab', { x: T.x, y: T.y + 1, z: T.z, q: T, m }); return; }
  if (m.throwT > 0) { m.throwT -= dt; m.anim = 'throw'; if (T) m.yaw = turnTo(m.yaw, Math.atan2(T.x - m.x, T.z - m.z), dt * 9); if (m.throwT <= 0.55 && m.toss) toss(sim, m); return; } if (T && (!gun || m.k === 'mg') && nadeAt(sim, m, T)) return;
  if (m.reloadT > 0) { m.anim = st === 'gunner' ? 'gunner' : kneel || wall ? 'kreload' : 'reload'; return; } if (a.mag <= 0 && a.mags > 0) { m.reloadT = a.d.reload || 1 / a.d.rate; m.animT = 0; if (!a.d.shell) { sim.emit('reload', { x: m.x, y: m.y, z: m.z, w: a.w }); speak(sim, m, 'reload', 0.6); } return; }
  if (m.k === 'mortar' && m.at && m.role === 0 && a.d.shell) { // the tube stays where it was laid; it is brought round slowly, and back to the front when all is quiet
    const w = T ? Math.atan2(T.x - m.x, T.z - m.z) : m.cold ? m.post.yaw : m.yaw; m.pitch = 0; m.anim = 'crew'; m.yaw = turnTo(m.yaw, w, dt * 1.3); if (gun) gun.turret = angDiff(gun.yaw, m.yaw); return; }
  if (!T) { m.pitch *= 1 - dt * 3; m.anim = st === 'gunner' || st === 'crew' ? st : m.k === 'mg' && m.at && !wall ? 'gunner' : m.k === 'mortar' && m.at ? 'crew' : m.at ? (sim.phase === 'prep' && !m.post.s ? 'idle' : m.post.cover > 0.5 && ((sim.t * 0.09 + m.shade) % 1) < 0.3 ? 'duck' : wall ? 'idle' : 'kneel') : 'idle'; m.yaw = turnTo(m.yaw, m.at ? m.post.yaw + Math.sin(sim.t * 0.21 + m.shade * 9) * 0.35 : Math.PI / 2, dt * 2.5); if (gun) gun.turret += (0 - gun.turret) * dt; return; }
  const dx = T.x - m.x, dz = T.z - m.z, r = Math.hypot(dx, dz), want = Math.atan2(dx, dz), ty = T.y + (T.air || 0) + T.def.h * 0.6; m.yaw = turnTo(m.yaw, want, dt * (gun ? 3.2 : 7)); m.pitch = clamp(Math.atan2(ty - m.y - 1.35, r), -0.9, 0.9); if (gun) { gun.turret = angDiff(gun.yaw, m.yaw); gun.pitch = m.pitch; if (gun.def.roof) gun.turret = clamp(gun.turret, -0.95, 0.95); }
  const heavy = m.k === 'mg' && m.at && !gun && !wall; m.anim = a.d.flame && sim.t - (m.shotT || -9) < 0.8 ? 'flame' : st === 'gunner' || heavy ? 'gunner' : a.d.shell ? 'crew' : kneel ? 'kneel' : 'aim'; if (Math.abs(angDiff(m.yaw, want)) > 0.12 || a.mag <= 0) return;
  if (m.k === 'mortar' && m.role === 0 && a.d.shell && m.at) return; if (m.fireT > 0) { if (m.shotT && sim.t - m.shotT < 0.22 && !a.d.shell && !a.d.flame && m.anim !== 'gunner') m.anim = kneel ? 'kfire' : 'fire'; return; } shoot(sim, m, a, T, r, gun, kneel);
}

/** The gunner of a mortar: a bomb is taken up, held over the mouth once there is something to shoot at, and let go. The shot is
 * the bomb coming back out, and only then does the next one leave the box. Alone, he has to do both men's work. */
function serve(sim, m, a, dt) {
  if (a.mag <= 0 && a.mags > 0) { a.mag = 1; a.mags--; } m.reloadT = 0; if (m.dropT > 0) { m.dropT -= dt; m.anim = 'crew'; if (m.dropT <= 0) { m.dropT = 0; m.lift = 0; const T = m.mark, r = Math.hypot(T.x - m.x, T.z - m.z); shoot(sim, m, a, T, r, gunHere(m), true); m.from = 0; m.loadT = m.fireT = Math.max(1.1, m.fireT * (m.mate ? 1 : 1.5) - DROP - LIFT - 0.3); m.mark = null; } return true; }
  const T = m.target && !m.target.dead && !m.target.under ? m.target : null, want = T ? Math.atan2(T.x - m.x, T.z - m.z) : 0; m.calm = T ? 0 : (m.calm ?? 9) + dt; if (m.calm > 5) { m.cold = true; m.lift = 0; } else if (T && m.cold !== false) { m.cold = false; m.lift = 0; m.from = REACH; m.loadT = m.fireT = Math.max(m.fireT, 1.2); } // nothing to shoot at: the bomb goes back into its box
  const laid = T && a.mag > 0 && m.fireT <= 0 && Math.abs(angDiff(m.yaw, want)) < 0.12; m.lift = clamp((m.lift || 0) + (T && m.fireT <= 0 ? dt : -dt * 0.7) / LIFT);
  if (laid && m.lift >= 1 && m.near > 6) { const blast = a.d.blast; if (held(sim, m, T, blast)) { m.fireT = 0.7; m.loadT = 99; m.target = null; return false; } m.mark = T; m.tube = a; m.dropT = DROP; sim.emit('drop', { x: m.x, y: m.y + 1, z: m.z }); } return false;
}
/** A stick grenade for a pack that has come close, if no friend stands near it. */
const NADE = { dmg: 135, blast: 4.4, min: 6, max: 19 };
export const nadesLeft = (sim, m) => (m.k === 'rifle' || m.k === 'mg' ? sim.lvl('nades') - (m.thrown || 0) : 0);
function nadeAt(sim, m, T) {
  if ((sim.tick + m.id) % 9 || sim.t < (m.nadeT || 0) || nadesLeft(sim, m) <= 0) return false; const r = Math.hypot(T.x - m.x, T.z - m.z); if (r < NADE.min || r > NADE.max || T.air > 1) return false; let n = 0, own = 0; sim.mb.each(T.x, T.z, NADE.blast, (q) => { if (Math.hypot(q.x - T.x, q.z - T.z) < NADE.blast) n += q.def.hp > 400 ? 3 : 1; }); if (n < 4) return false; sim.sb.each(T.x, T.z, 6, (o) => { if (Math.hypot(o.x - T.x, o.z - T.z) < 6) own++; }); if (own) return false;
  m.thrown = (m.thrown || 0) + 1; m.nadeT = sim.t + 6 + sim.R() * 5; m.throwT = 1.1; m.animT = 0; m.toss = { x: T.x + Math.sin(T.yaw) * (T.speed || 0) * 1.2, z: T.z + Math.cos(T.yaw) * (T.speed || 0) * 1.2 }; speak(sim, m, 'nade', 0.7); return true;
}
function toss(sim, m) { const o = m.toss, R = sim.R; m.toss = null; sim.shells.push({ k: 'nade', x0: m.x + Math.sin(m.yaw) * 0.4, z0: m.z + Math.cos(m.yaw) * 0.4, y0: m.y + 1.7, x: o.x + R.range(-0.9, 0.9), z: o.z + R.range(-0.9, 0.9), t: 0, T: 0.75 + Math.hypot(o.x - m.x, o.z - m.z) / 26, dmg: NADE.dmg * (1 + 0.15 * sim.lvl('shells')), blast: NADE.blast, crater: 1.1, h: 3.2, by: m, stun: 1, side: 0 }); }

export function shoot(sim, m, a, T, r, gun, kneel) {
  if (a.d.flame) return spray(sim, m, a, T, r); if (a.d.shell && !(m.mark && m.k === 'mortar') && held(sim, m, T, a.d.blast)) { m.fireT = 0.7; m.target = null; return; }
  const d = a.d, R = sim.R, crew = gun ? 0.45 + 0.55 * (gun.help || 0) : m.k === 'mortar' && !gun ? 0.75 : 1; m.shotT = sim.t; m.animT = d.shell ? m.animT : 0;
  if (d.burst) { m.burst = m.burst > 0 ? m.burst - 1 : d.burst; m.fireT = m.burst === 1 ? d.rest * (0.7 + R() * 0.8) : 1 / d.rate; if (m.burst === 1) m.burst = 0; } else m.fireT = (1 / (d.rate * crew * (d.shell ? 1 + 0.2 * sim.lvl('loaders') : 1))) * (0.85 + R() * 0.35);
  const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), hy = gun?.def.roof ? m.y + 1.0 : m.anim === 'gunner' ? m.y + 1.06 : kneel ? m.y + 1.0 : m.y + 1.43; sim.stats.shots++;
  if (d.shell) {
    const lead = d.direct ? r / 260 : 2.2 + r / 90, sp = T.speed || 0, fort = m.at && m.post?.s?.def, bias = (d.direct ? 0.5 : (2.4 + r * 0.012) / (fort?.aim || 1)) / sim.sky().aim * (1 + 0.8 * sim.fogAt(T.x, T.z)), x = T.x + Math.sin(T.yaw) * sp * lead + R.range(-bias, bias), z = T.z + Math.cos(T.yaw) * sp * lead + R.range(-bias, bias), blast = d.blast * (1 + 0.2 * sim.lvl('shells')), dmg = d.dmg * (1 + 0.25 * sim.lvl('shells')) * (fort?.punch || 1), len = d.direct ? 3.4 : 0.8, tube = d.direct || !m.post ? null : tubeAt(m.post), tip = d.direct && gun?.def.tip, up = tip ? gun.pitch || 0 : 0, mouth = tube ? about(tube, m.yaw, [MOUTH[0], MOUTH[2]]) : tip ? [gun.x + fx * tip[1] * Math.cos(up), gun.z + fz * tip[1] * Math.cos(up)] : null, my = tube ? m.y + MOUTH[1] : tip ? gun.y + tip[0] + Math.sin(up) * tip[1] : m.y + 1.4;
    if (gun) { gun.recoil = d.direct ? 0.55 : 0; gun.flash = 1; } sim.shells.push({ k: d.direct ? 'ap' : 'mortar', x0: mouth ? mouth[0] : m.x + fx * len, z0: mouth ? mouth[1] : m.z + fz * len, y0: my, x, z, y1: d.direct ? Math.max(sim.map.height(x, z), T.y + (T.air || 0) + T.def.h * 0.4) : null, t: 0, T: lead, dmg, blast, crater: d.crater, h: d.direct ? 0 : 26 + r * 0.32, by: m, stun: 1, side: 0 }); sim.emit('cannon', { x: mouth ? mouth[0] : m.x + fx * len, y: my, z: mouth ? mouth[1] : m.z + fz * len, yaw: m.yaw, p: up, b: tube || (gun ? [gun.x, gun.z] : null), w: a.w, tx: x, tz: z }); if (!gun) m.flash = Math.max(m.flash, 0.3); if (!d.direct) speak(sim, m, 'mortar'); return;
  }
  a.mag--; const air = T.air > 1, fort = m.at && m.post?.s?.def, lit = Math.max(sim.lightAt(T.x, T.z), d.scope ? 0.5 : d.air && air ? 0.6 : 0), hide = T.def.low ? 0.72 : 1, sky = sim.sky(), blind = r > sim.seeAt(T.x, T.z) || sim.smoked(m.x, m.z, T.x, T.z) > 0.5, fog = sim.fogAt(T.x, T.z); let p = d.acc * sky.aim * (blind ? 0.4 : 1 - 0.3 * fog) * (1 + 0.13 * sim.lvl('aim')) * (1 - 0.62 * Math.pow(r / d.range, 1.25)) * lerp(0.2, 1, clamp(lit * 1.25 - 0.08)) * (kneel || gun || (m.at && m.post && (m.post.s || !m.post.high)) ? 1.1 : 1) * (1 - 0.4 * m.fear) * hide * (fort?.aim || 1) * Math.min(1.5, Math.sqrt(T.r / 0.45)); if (air) p *= d.air ? 1.15 : d.scope ? 0.85 : 0.6; if (d.scope) p = Math.min(0.97, p * (1 + 0.1 * sim.lvl('optics'))); if (r < 7) p = Math.max(p, 0.85); const hit = R() < p, dmg = d.dmg * (1 + (a.w === 'mg42' ? 0.22 * sim.lvl('mgtech') : d.scope ? 0.35 * sim.lvl('optics') : d.air ? 0 : 0.2 * sim.lvl('ap'))) * (fort?.punch || 1) * R.range(0.8, 1.25); let tx = T.x, ty = T.y + (T.air || 0) + T.def.h * R.range(0.4, 0.85), tz = T.z, surf = 'flesh';
  if (hit) { sim.hurt(T, dmg, { x: m.x, z: m.z, by: m, small: 1 - (d.pierce || 0) }); if (d.scope && T.dead && T.def.danger) speak(sim, m, 'snipe', 0.6); if (d.air && air) surf = 'air'; } else if (d.air && air) { const s = 1.2 + r * 0.02; tx += R.range(-s, s); ty += R.range(-s, s); tz += R.range(-s, s); surf = 'air'; } else { const s = 0.5 + r * d.spread * 1.6, over = R.range(-0.5, 1) * (2 + r * 0.06); tx += R.range(-s, s) + fx * over; tz += R.range(-s, s) + fz * over; ty = sim.map.height(tx, tz); if (ty < 0) ty = 0; surf = sim.map.surface(tx, tz); if (sky.aim < 1) speak(sim, m, 'rain', 0.03); } if (blind && fog > 0.5) speak(sim, m, 'blind', 0.3);
  if (d.stun && R() < 0.4) sim.stun(tx, tz, d.stun * (1 + 0.25 * sim.lvl('mgtech')), 0.8); if (surf === 'air') { const rr = d.burstAt + 2 * sim.lvl('fuse'); sim.mb.each(tx, tz, rr, (q) => { if (q !== T && q.air > 1 && Math.hypot(q.x - tx, q.z - tz) < rr && Math.abs(q.y + q.air + q.def.h * 0.5 - ty) < rr + 1) sim.hurt(q, dmg * (0.35 + 0.25 * sim.lvl('fuse')), { x: m.x, z: m.z, by: m }); }); if (!hit && sim.lvl('fuse') && Math.hypot(tx - T.x, tz - T.z) < rr) sim.hurt(T, dmg * 0.5, { x: m.x, z: m.z, by: m }); }
  const M = gun?.def.muzzle; if (M) { const w = gun.yaw + gun.turret, s = Math.sin(w), c = Math.cos(w), side = a.mag & 1 ? M[2] : -M[2], up = a.mag & 2 ? 0.16 : -0.2, cp = Math.cos(gun.pitch), g = gun.def.gunAt; sim.emit('shot', { x: gun.x + s * M[1] * cp + c * side, y: gun.y + g[1] + M[0] + up + Math.sin(gun.pitch) * M[1], z: gun.z + c * M[1] * cp - s * side, tx, ty, tz, w: a.w, surf, q: hit ? T : null, n: a.mag }); gun.recoil = 0.05; return; }
  const A = gun && a.w === 'mg42' && gun.def.gunAt; if (A) { const [gx, gz] = place(gun, A[0], A[2]), cp = Math.cos(m.pitch) * 0.76; sim.emit('shot', { x: gx + fx * cp, y: gun.y + rise(gun, A[0], A[2]) + A[1] + 1.15 + Math.sin(m.pitch) * 0.76, z: gz + fz * cp, tx, ty, tz, w: a.w, surf, q: hit ? T : null, n: a.mag }); return; } // the flash is at the muzzle of the gun, not at the man
  sim.emit('shot', { x: m.x + fx * 0.95 - fz * 0.05, y: hy, z: m.z + fz * 0.95 + fx * 0.05, tx, ty, tz, w: a.w, surf, q: hit ? T : null, n: a.mag });
}
export function refill(sim, m) { m.thrown = 0; const a = m.arm; a.mag = a.d.flame ? tank(sim, a.d) : a.d.mag; a.mags = fullMags(sim, a); if (m.gunRef && !m.gunRef.dead && m.gunRef.arm) { const g = m.gunRef.arm; g.mag = g.d.mag; g.mags = fullMags(sim, g); } m.gunRef = null; m.depot = null; sim.emit('ammo', { x: m.x, y: m.y, z: m.z }); speak(sim, m, 'ammo'); }

// --- the crew of a tank. Those of a half-track are in truck.js --------------------------------------------------------------
/** A tank goes nowhere without all of its crew: commander, gunner, loader, driver, wireless operator. */
export const CREW = 5;
export const aboard = (v) => (v.crew || []).filter((m) => m.inside).length;
export function callCrew(sim, v, m) { v.crew = [...(v.crew || []), m]; v.empty = false; m.ride = v; m.order = null; sim._release(m); m.at = false; m.job = null; m.goal = null; m.path = null; m.thinkT = 0; m.climb = 0; speak(sim, m, 'mount'); }
export function leaveCar(sim, m) { const v = m.ride; if (!v) return; if (v.k === 'halftrack') return leaveTruck(sim, m); const seat = v.crew ? v.crew.indexOf(m) : -1; if (seat >= 0) v.crew = v.crew.filter((o) => o !== m); if (m.up) { const a = v.yaw + Math.PI + (m.inside ? (seat - 2) * 0.55 : 0), r = m.inside ? 4.4 : 3.8; m.x = v.x + Math.sin(a) * r; m.z = v.z + Math.cos(a) * r; m.y = sim.map.height(m.x, m.z); } m.inside = false; m.ride = null; m.up = false; m.climb = 0; m.goal = null; m.path = null; m.thinkT = 0; if (m.want === 'mount') m.want = 'idle'; }
/** One step of a man who belongs to a vehicle. True while he is climbing or aboard. */
function ride(sim, m, dt) {
  const v = m.ride; if (v.k === 'halftrack') return stepRider(sim, m, dt); if (v.dead || v.gone) { const was = m.up; leaveCar(sim, m); if (was) { speak(sim, m, 'bailout'); sim.hitMan(m, sim.R.range(30, 170), { blast: 1 }); } return m.dead; } if (m.want === 'ammo') return false;
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), put = (a, h) => { m.x = v.x + s * a; m.z = v.z + c * a; m.y = v.y + h; };
  const tail = -4.1, top = 1.75; if (m.inside) { m.near = 99; m.target = null; m.at = false; m.speed = 0; m.want = 'mount'; m.x = v.x; m.z = v.z; m.y = v.y; m.yaw = v.yaw + v.turret; m.anim = 'idle'; return true; }
  if (!m.climb && !m.up) { if (Math.hypot(m.x - v.x - s * tail, m.z - v.z - c * tail) > 1.6) return false; m.climb = 0.01; m.goal = null; m.path = null; }
  m.near = v.near; m.target = null; m.at = false; m.speed = 0; m.want = 'mount'; if (!m.up) { m.climb += dt / 1.5; const k = Math.min(1, m.climb), up = clamp(k * 2.2), over = clamp((k - 0.35) / 0.65); put(lerp(tail + 0.5, -0.9, over), lerp(0, top, up)); m.yaw = turnTo(m.yaw, v.yaw, dt * 9); m.anim = 'walk'; m.phase += dt * 1.6; if (k >= 1) { m.up = m.inside = true; m.climb = 0; if (aboard(v) === CREW) speak(sim, m, 'crewup'); } } return true;
}
const nearestTo = (sim, v, k) => { let b = null, bd = 60; for (const m of sim.alive) { const d = Math.hypot(m.x - v.x, m.z - v.z); if (d < bd && !m.inside && !m.hero) { bd = d; b = m; } } if (b) speak(sim, b, k); };
/** The nearest man with nothing better to do. `seat`: at the wheel or at the gun of a half-track. */
function findCrew(sim, v, seat = -1) { const tank = v.k === 'panzer', wheel = seat === DRIVE; let best = null, bd = Math.hypot(v.x - HQ.x, v.z - HQ.z) < 40 && sim.queue.some((q) => !q.drop && !UNITS[q.k].vehicle) ? 35 : 150; /* while fresh men come out of the door nobody is called back from the front */ for (const m of sim.alive) { if (m.hero || m.ride || m.order || m.fall > 0 || m.k === 'mortar' || m.k === 'medic' || (m.carT || 0) > sim.t || m.aid || ((tank || wheel) && (m.k === 'sniper' || m.k === 'flamer')) || m.want === 'ammo' || (m.post?.crew >= 0 && m.at)) continue; const d = Math.hypot(m.x - v.x, m.z - v.z) + (m.k === 'engineer' ? 25 : 0) + (m.k === 'mg' ? (tank || wheel ? 30 : -10) : 0) + (m.near < 8 ? 60 : 0); if (d < bd) { bd = d; best = m; } } return best; }

// --- tanks and half-tracks ---------------------------------------------------------------------------------------------
export function newVehicle(sim, k, x, z) { const u = UNITS[k]; return { id: sim.id++, k, u, vehicle: true, x, z, y: sim.map.height(x, z), yaw: Math.PI / 2, hp: sim.carHp(k), max: sim.carHp(k), arm: armOf(sim, u.w), mg: 0, speed: 0, turret: 0, pitch: 0, recoil: 0, fireT: 0, thinkT: 0, near: 99, target: null, path: null, order: null, shade: 0.5, flash: 0, roll: 0, dead: false, burst: 0, tx: 0, tz: 0, fear: 0, name: '' }; }
// Where they stand at night, the most important places first: behind the bluff in the middle, at the heads of the two draws, then the gaps and the road to the command post.
const HOLD = { panzer: [[-86, -20], [-86, 38], [-64, -82], [-62, 80], [-90, 8], [-84, -52], [-84, 62], [-112, -8], [-110, 30], [-108, -40]], halftrack: [[-98, -34], [-102, 44], [-78, -88], [-74, 78], [-104, 14], [-98, -62], [-96, 70], [-124, -20], [-122, 34], [-120, -50]] };
/** The place a vehicle holds: one of the first four that no other has, or else the next free one. */
function station(sim, v) { const L = HOLD[v.k], free = (q) => !sim.vehicles.some((o) => o !== v && !o.dead && o.home && Math.hypot(o.home[0] - q[0], o.home[1] - q[1]) < 11), n = v.id + (sim.R() * 4 | 0); for (let i = 0; i < 4; i++) if (free(L[(n + i) % 4])) return L[(n + i) % 4]; const q = L.find(free) || L[n % L.length]; return q; }
/** How far the gun of a half-track swings to either side: further round its gunner would have to stand on the roof of the cab. */
const ARC = 1.7;
/** Men in the way step aside. Those who are busy where they stand make it slow down. Returns how fast it may go on. */
function shoo(sim, v, dt) {
  if (v.speed < 1.5) return 1; let k = 1; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), far = 3.4 + v.speed * 0.45; sim.sb.each(v.x + s * far * 0.5, v.z + c * far * 0.5, far, (o) => {
    if (o.ride || o.dead || o.fall > 0 || o.hero || o.room) return; const dx = o.x - v.x, dz = o.z - v.z, lz = dx * s + dz * c, lx = dx * c - dz * s; if (lz < -3 || lz > far || Math.abs(lx) > 1.75) return; if (lz > 0 && Math.abs(lx) < 1.5) k = Math.min(k, o.at || o.want === 'build' ? 0.3 : 0.65); if (o.at) return; const w = (lx < 0 ? -1 : 1) * Math.min(1.8 - Math.abs(lx), dt * 4.5); o.x += c * w; o.z -= s * w; }); return k;
}
/** Two vehicles never stand in one another: each gives way by itself, and the younger one waits. Returns how fast it may go on. */
function makeWay(sim, v, dt) { let k = 1; const s = Math.sin(v.yaw), c = Math.cos(v.yaw); for (const o of sim.vehicles) { if (o === v || o.gone) continue; const ex = o.x - v.x, ez = o.z - v.z, d = Math.hypot(ex, ez); if (d > 9) continue; if (!o.dead && v.id > o.id && o.speed > 0.4 && ex * s + ez * c > 0) k = 0.25; const os = Math.sin(o.yaw), oc = Math.cos(o.yaw); for (const a of [-1.8, 0, 1.8]) for (const b of [-1.8, 0, 1.8]) { const px = v.x + s * a - o.x - os * b, pz = v.z + c * a - o.z - oc * b, l = Math.hypot(px, pz) || 0.01, over = 3.3 - l; if (over > 0) { const m = Math.min(over, 1) * Math.min(1, dt * 1.6) * (o.dead ? 1 : 0.5); v.x += (px / l) * m; v.z += (pz / l) * m; } } } return k; }
/** Tracks bridge the small holes and press the loose ground flat: the hull lies on the mean of what is under it. */
function settleCar(sim, v, dt) {
  const M = sim.map, s = Math.sin(v.yaw), c = Math.cos(v.yaw), hd = v.u.box[1] * 0.85; let m = 0, al = 0, ac = 0, aa = 0; for (let i = -3; i <= 3; i++) for (const w of [-1.2, 1.2]) { const a = (i / 3) * hd, h = M.height(v.x + s * a + c * w, v.z + c * a - s * w); m += h; al += h * a; ac += h * w; aa += a * a; }
  const y = m / 14, long = al / aa, side = ac / (14 * 1.44), k = v.laid ? Math.min(1, dt * (7 + v.speed * 1.4)) : 1; v.laid = true; v.y += (y - v.y) * k; v.tx += (-Math.atan(clamp(long, -0.7, 0.7)) - v.tx) * k; v.tz += (Math.atan(clamp(side, -0.7, 0.7)) - v.tz) * k; if (sim.tick % 6 === v.id % 6 && M.press(v.x, v.z, v.yaw, 1.7, hd + 0.5, y, side, long)) sim.emit('ground', {});
}
/** Sends a vehicle somewhere: to the nearest place where there is room for it, and never through a gap it does not fit. */
export function drive(sim, v, x, z) { const [tx, tz] = sim.nav.roomy(x, z); v.path = sim.nav.path(v.x, v.z, tx, tz, undefined, true); v.pi = 0; }
export function stepVehicle(sim, v, dt) {
  v.flash = Math.max(0, v.flash - dt * 4); v.recoil = Math.max(0, v.recoil - dt * 1.6); if (v.dead) { v.deadT += dt; if (v.deadT > 60) v.gone = true; return; } v.thinkT -= dt; v.fireT -= dt; v.mg -= dt;
  if (v.k === 'halftrack') stepCrew(sim, v, dt);
  if (v.k === 'panzer') { v.crew = (v.crew || []).filter((m) => { const ok = !m.dead && m.ride === v && !m.hero; if (!ok && m.ride === v) m.ride = null; return ok; }); v.hold = aboard(v) < CREW; if (v.hold && sim.phase === 'night' && !v.empty) { v.lack = (v.lack || 0) + dt; if (v.lack > 12 && v.crew.length < CREW) { v.lack = -20; sim.emit('nocrew', { x: v.x, z: v.z, n: v.crew.length, of: CREW }); nearestTo(sim, v, 'nocrew'); } } else v.lack = 0; }
  if (v.thinkT <= 0) { v.thinkT = 0.5; v.y0 = v.y; if (v.k === 'halftrack') fillCrew(sim, v, (seat) => findCrew(sim, v, seat)); else if (v.crew.length < CREW && !v.empty) { const m = findCrew(sim, v); if (m) callCrew(sim, v, m); } v.target = pickTarget(sim, v, v.arm); if (!v.home && !v.order && !v.run && !v.duty) { v.home = station(sim, v); drive(sim, v, ...v.home); } if (v.aid && (v.aid.over || v.order)) { v.aid = null; if (!v.order && v.home) drive(sim, v, ...v.home); } if (v.aid && v.aidNew) { v.aidNew = false; const h = v.aid, dx = HQ.x - h.x, dz = HQ.z - h.z, l = Math.hypot(dx, dz) || 1; drive(sim, v, h.x + (dx / l) * 7, h.z + (dz / l) * 7); } if (v.order && v.order !== v.did) { v.did = v.order; v.home = [v.order.x, v.order.z]; v.hunts = false; drive(sim, v, ...v.home); }
    if (sim.phase === 'dawn' && !v.order && !v.run && !v.duty && sim.monsters.length) { if (v.target && v.near < 16) { if (v.hunts) v.path = null; } else if (!v.path) { const q = prey(sim, v); if (q) { drive(sim, v, q.x, q.z); v.hunts = true; } } } else if (v.hunts) { v.hunts = false; if (v.home && !v.run) drive(sim, v, ...v.home); if (v.gunner?.up) speak(sim, v.gunner, 'home'); else speak(sim, v.crew?.[0], 'home'); } } // the beach is clear: back to the place it holds
  if (v.hold) v.speed *= 1 - Math.min(1, dt * (v.speed > 6 ? 2.2 : 3.4)); // waits for its crew, or for those who are getting on and off
  else if (v.path) {
    const p = v.path, tx = p[v.pi], tz = p[v.pi + 1], d = Math.hypot(tx - v.x, tz - v.z); if (d < (v.speed > 6 ? 3.4 : 2.4)) { v.pi += 2; if (v.pi >= p.length) v.path = null; } else {
      const w = Math.atan2(tx - v.x, tz - v.z), e = Math.abs(angDiff(v.yaw, w)), last = v.pi >= p.length - 2, bend = last ? 0 : Math.abs(angDiff(w, Math.atan2(p[v.pi + 2] - tx, p[v.pi + 3] - tz))), quick = v.k === 'halftrack' && (v.run || v.near > 45); v.yaw = turnTo(v.yaw, w, dt * 1.1);
      const full = quick ? FAST : v.u.speed, slow = last ? 2 : lerp(full, 3, clamp((bend - 0.15) / 0.9)), top = Math.min(full, Math.sqrt(slow * slow + 7 * Math.max(0, d - 2.4))) * makeWay(sim, v, dt) * shoo(sim, v, dt) * (e > 0.7 ? 0.15 : 1 - 0.7 * clamp((e - 0.1) / 0.6)) * (v.target && v.near < 14 ? 0.7 : 1); v.speed += (top - v.speed) * Math.min(1, dt * (top < v.speed ? 3 : quick ? 1.1 : 1.6)); } // they fire as they go, so there is no need to stop for it
  } else { makeWay(sim, v, dt); v.speed *= 1 - Math.min(1, dt * 3); if (!v.target) v.yaw = turnTo(v.yaw, Math.PI / 2, dt * 0.3); else if (v.k === 'halftrack' && !(v.door > 0.05)) { const w = angDiff(v.yaw, Math.atan2(v.target.x - v.x, v.target.z - v.z)); if (Math.abs(w) > 1.2) v.yaw += Math.sign(w) * dt * 0.6; } } // the gun only swings so far, the rest is up to the driver
  v.x += Math.sin(v.yaw) * v.speed * dt; v.z += Math.cos(v.yaw) * v.speed * dt; settleCar(sim, v, dt);
  if (v.speed > 1.5) { sim.mb.each(v.x, v.z, 3, (m) => { if (!m.def.crush && !m.air && inBox({ x: v.x, z: v.z, yaw: v.yaw, hw: 1.6, hd: 3.4 }, m.x, m.z, 0.2)) sim.hurt(m, 260 * dt, { x: v.x, z: v.z }); }); if (sim.tick % 4 === 0) sim.emit('tracks', { x: v.x, y: v.y, z: v.z, yaw: v.yaw }); }
  const T = v.target && !v.target.dead && (v.k === 'panzer' ? !v.hold : v.gunner?.up && !v.gunner.out && !(v.gunner.slide > 0)) ? v.target : null, a = v.arm; if (!T) { v.turret *= 1 - dt * 0.5; return; } const dx = T.x - v.x, dz = T.z - v.z, rr = Math.hypot(dx, dz), want = angDiff(v.yaw, Math.atan2(dx, dz)), arc = v.k === 'panzer' ? Math.PI : ARC; v.turret = v.k === 'panzer' ? turnTo(v.turret, want, dt * 1.3) : clamp(v.turret + clamp(clamp(want, -arc, arc) - v.turret, -dt * 1.6, dt * 1.6), -arc, arc); v.pitch = clamp(Math.atan2(T.y + T.def.h * 0.5 - v.y - 2.1, rr), -0.2, 0.35); if (Math.abs(angDiff(v.turret, want)) > 0.1) return; const wy = v.yaw + v.turret, fx = Math.sin(wy), fz = Math.cos(wy);
  if (v.k === 'panzer') { if (v.fireT <= 0 && rr > 7 && held(sim, v, T, a.d.blast)) v.fireT = 0.6; else if (v.fireT <= 0 && rr > 7) { v.fireT = 1 / (a.d.rate * (1 + 0.2 * sim.lvl('loaders'))); v.recoil = 0.5; const T2 = rr / 280, x = T.x + Math.sin(T.yaw) * (T.speed || 0) * T2 + sim.R.range(-0.7, 0.7), z = T.z + Math.cos(T.yaw) * (T.speed || 0) * T2 + sim.R.range(-0.7, 0.7); const gx = v.x - Math.sin(v.yaw) * 0.55 + fx * 4.15, gz = v.z - Math.cos(v.yaw) * 0.55 + fz * 4.15; sim.shells.push({ k: 'ap', x0: gx, z0: gz, y0: v.y + 2.1, x, z, y1: Math.max(sim.map.height(x, z), T.y + T.def.h * 0.3), t: 0, T: T2, dmg: a.d.dmg * (1 + 0.25 * sim.lvl('shells')), blast: a.d.blast, crater: a.d.crater, h: 0, by: v, stun: 1, side: 0 }); sim.emit('cannon', { x: gx, y: v.y + 2.12 + Math.sin(v.pitch || 0) * 2.45 - 4.2 * (Math.sin(v.tx || 0) * Math.cos(v.turret) - Math.sin(v.tz || 0) * Math.sin(v.turret)), z: gz, yaw: wy, p: v.pitch || 0, b: [v.x, v.z], w: 'tank', tx: x, tz: z }); } }
  if (v.mg <= 0 && rr < 70) { v.burst = v.burst > 0 ? v.burst - 1 : 14; v.mg = v.burst === 0 ? 0.9 : 0.075; const R = sim.R, hit = R() < 0.42 * (1 - rr / 110); let tx = T.x, ty = T.y + T.def.h * 0.6, tz = T.z, surf = 'flesh'; if (hit) sim.hurt(T, 24 * (1 + 0.22 * sim.lvl('mgtech')), { x: v.x, z: v.z, by: v, small: 1 }); else { tx += R.range(-2.4, 2.4); tz += R.range(-2.4, 2.4); ty = Math.max(0, sim.map.height(tx, tz)); surf = sim.map.surface(tx, tz); } if (R() < 0.35) sim.stun(tx, tz, 2.6, 0.8); const o = v.k === 'panzer' ? 1.7 : 0.6; sim.emit('shot', { x: v.x + fx * o, y: v.y + (v.k === 'panzer' ? 1.95 : 2.15), z: v.z + fz * o, tx, ty, tz, w: 'mg42', surf, q: hit ? T : null }); }
}
void HQ; void TAU; void STRUCTS;
