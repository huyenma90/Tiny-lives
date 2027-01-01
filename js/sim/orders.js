// What an officer can shout to his squad. He gives these orders himself as he sees fit; the player can give them in his place, and then
// they stand until the player takes them back or the day breaks.
//   where they stand:  rally  all of them to where he is; if the player has become him, they go along with him
//                      hold   nobody gives up his place, whatever comes    back, up   one bound to the rear or to the front, together
//   how they fire:     focus  all of them at one creature    free   everybody picks his own    wait   not a shot until they are close
import { HQ, coast } from './map.js';
import { cellOf } from './nav.js';
import { WAIT } from './data.js';
import { crowd } from './officer.js';
import { commands, strength } from './platoon.js';
import { speak, toward } from './speak.js';

export const ORDERS = ['rally', 'hold', 'back', 'up', 'focus', 'free', 'wait'];
/** One bound, and how close to the command post and to the water a squad can be sent. Metres. */
const BOUND = 20, HOME = 24, WATER = 12;
const WORDS = { rally: 'gather', hold: 'stand', back: 'fallback', up: 'onward', focus: 'thatone', free: 'atwill', wait: 'hush' };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), alive = (q) => q && !q.dead && !q.gone;

/** Nobody in his squad gives up his place just now. */
export const firm = (m) => !!m.led?.squad?.firm;
/** The player wants him to stay where he is: he does not leave for work either. */
export const told = (m) => m.led?.squad?.told?.move === 'hold';
/** He has been told to wait, and nothing is on top of him. */
export const quiet = (m) => m.led?.squad?.told?.fire === 'wait' && m.near > WAIT.self;
/** What the squad is doing at the moment, whoever has ordered it. */
export const now = (S, t) => ({ move: S.told.move || (S.bound && t < S.bound.t ? S.bound.k : S.firm ? 'hold' : null), fire: S.told.fire || (S.mark ? 'focus' : 'free') });

/** Where his men are on the whole. */
const heart = (S) => { const M = S.men.filter((m) => m.want !== 'ammo' && !m.hero), n = M.length; return n ? { x: M.reduce((a, m) => a + m.x, 0) / n, z: M.reduce((a, m) => a + m.z, 0) / n } : S; };
/** Where one bound takes them: if there is cover for them about there, that; otherwise open ground on which they can stand. dir: -1 to the rear, 1 to the front. */
export function bay(sim, S, dir) {
  const at = heart(S), X = at.x + dir * BOUND, mine = new Set(S.men.map((m) => m.id)), ok = (x, z) => x > HQ.x + HOME && x < coast(z) - WATER && sim.nav.walkable(cellOf(x, z)) && sim.map.height(x, z) > 0.4; let best = null, bs = 1.2;
  const L = sim.posts.filter((p) => p.crew < 0 && p.role == null && !p.aid && (!p.by || mine.has(p.by)) && p.s?.k !== 'hq' && !p.s?.def.roof && Math.abs(p.x - X) < 16 && Math.abs(p.z - at.z) < 28);
  for (const p of L) { if (Math.abs(p.x - X) > 6 || Math.abs(p.z - at.z) > 20 || !(p.x > HQ.x + HOME && p.x < coast(p.z) - WATER)) continue; const v = L.filter((q) => far(q, p) < 9).map((q) => 0.25 + q.cover).sort((a, b) => b - a).slice(0, S.men.length).reduce((a, b) => a + b, 0) - Math.abs(p.z - at.z) / 14 - Math.abs(p.x - X) / 10 - (dir < 0 ? crowd(sim, p.x, p.z, 10) * 0.3 : 0); if (v > bs) { bs = v; best = { x: p.x, z: p.z }; } }
  if (best) return best; for (const [a, b] of [[0, 0], [0, 6], [0, -6], [-dir * 6, 0], [-dir * 6, 7], [-dir * 6, -7]]) if (ok(X + a, at.z + b)) return { x: X + a, z: at.z + b }; return null;
}

/** Why he cannot give this order: nobody to give it to, or nowhere to go. '' if he can. */
export function cannot(sim, o, k) { const S = o.squad; return o.dead || !strength(S) ? 'men' : (k === 'back' || k === 'up') && !bay(sim, S, k === 'up' ? 1 : -1) ? k : ''; }

/** The player's word through his officers. q: the creature meant by `focus`. The same order again takes it back, but `back` and `up` are one bound more. Returns why not, or ''. */
export function tell(sim, men, k, q = null) {
  const L = men.filter((o) => o.k === 'officer' && !o.dead); let why = 'men', on = null;
  for (const o of L) {
    const no = cannot(sim, o, k); if (no) { why = no; continue; } why = ''; const S = o.squad, T = S.told; if (!(k === 'focus' || k === 'free' || k === 'wait')) for (const v of S.cars || []) if (v.order && !v.order.led) v.order = null; // his tanks as well
    if (k === 'back' || k === 'up') { const p = bay(sim, S, k === 'up' ? 1 : -1); T.move = null; settle(S); S.bound = { k, t: sim.t + 7 }; if (k === 'back') S.veil = sim.t + 5; S.place = { ...p, k: 'line' }; spots(sim, S); }
    else if (k === 'rally') { on ??= T.move !== 'rally'; T.move = on ? 'rally' : null; settle(S); if (!on) { part(S); continue; } S.place = { x: o.x, z: o.z, k: 'ring', on: o.hero }; spots(sim, S); }
    else if (k === 'hold') { on ??= T.move !== 'hold'; T.move = on ? 'hold' : null; settle(S); if (!on) { part(S); continue; } S.firm = true; if (S.place) S.place.on = false; else root(S); }
    else { on ??= !(T.fire === k && (!q || T.q === q)); T.q = on && k === 'focus' ? q : null; T.fire = on ? k : null; if (!on) continue; const was = S.mark; if (k === 'focus' && q) S.mark = q; else if (k !== 'focus') S.mark = null; for (const m of [...S.men, ...(S.cars || [])]) { m.thinkT = Math.min(m.thinkT, 0.1 + sim.R() * 0.3); if (!S.mark && m.target === was) m.target = null; } }
    shout(sim, o, k === 'back' || k === 'up' ? toward(sim, WORDS[k], S.place.x, S.place.z) : WORDS[k]); S.ackT = sim.t + 1.2; sim.emit('told', { k, id: o.id, x: o.x, z: o.z });
  }
  return why;
}
/** He is his own master again. */
export function trust(o) { const S = o.squad; if (!S) return; S.told = { move: null, fire: null, q: null }; settle(S); part(S); }
/** Is anything of what they do the player's wish? */
export const bidden = (S) => !!(S.told.move || S.told.fire || S.place);
const settle = (S) => { S.firm = false; S.stand = 0; S.bound = null; };
/** The player's order is always heard, however lately he has said the same. */
function shout(sim, o, k) { if (o.said) delete o.said[k]; if (sim.said) delete sim.said[k]; o.signT = 1.3; if (!(o.throwT > 0)) o.animT = 0; if (o.hero) sim.emit('say', { k, id: o.id, m: o, x: o.x, y: o.y, z: o.z, urgent: true }); else speak(sim, o, k); }

/** Everybody to one place, in a ring round it or in a line towards the sea: each has his own spot, or takes cover if there is some within a few steps. Who joins them later comes too. */
function spots(sim, S) {
  const { o, place: R } = S, M = S.men.filter((m) => !m.hero), n = Math.max(5, M.length); M.forEach((m, i) => {
    if (m.order?.led && m.order.cx === R.x && m.order.cz === R.z) return; const a = (i / n) * 6.283 + 0.4, r = (commands(o) ? 5.4 : 2.6) + (i % 2), dx = R.k === 'ring' ? Math.sin(a) * r : (i % 2) * -1.6, dz = R.k === 'ring' ? Math.cos(a) * r : (i - (M.length - 1) / 2) * 1.7, ok = sim.nav.walkable(cellOf(R.x + dx, R.z + dz));
    m.aid = m.call = m.job = null; m.back = 0; sim._release(m); m.goal = null; m.path = null; m.thinkT = 0; m.order = { x: R.x + (ok ? dx : 0), z: R.z + (ok ? dz : 0), cx: R.x, cz: R.z, led: true };
  });
  if (R.k === 'ring' && !o.hero && !o.ride) { if (!o.order?.led) { sim._release(o); o.spot = null; o.goal = null; o.order = { x: R.x, z: R.z, cx: R.x, cz: R.z, led: true }; } } else if (o.order) { o.order = null; o.spot = null; o.goal = null; }
  S.held = R; S.x = R.x; S.z = R.z; S.line = null; S.gone = false;
}
/** Nobody moves from where he is now: those who were on their way stop there, or take the nearest cover. */
function root(S) { for (const m of S.men) if (!m.hero && m.want !== 'ammo') { m.aid = m.call = null; m.back = 0; if (!m.at && !m.order && !m.stair) m.order = { x: m.x, z: m.z, cx: m.x, cz: m.z, led: true }; } if (S.held) return; S.line = { ...heart(S) }; S.x = S.line.x; S.z = S.line.z; S.gone = false; S.keep = 0; }
/** They need not stay in that place any longer, and he looks afresh for the best stretch of the front. */
export function part(S) { S.place = S.held = S.line = null; S.waits = 0; for (const m of [S.o, ...S.men]) if (m.order?.led) { m.order = null; m.reT = 0; m.thinkT = Math.min(m.thinkT, 0.2); } }

/** Called twice a second for every squad: what stands, what has run out, and when those who wait may fire. */
export function stepOrders(sim, S) {
  const { o, told: T } = S; if (sim.phase === 'dawn' && bidden(S)) trust(o); S.firm = T.move === 'hold' || sim.t < S.stand; if (S.bound && sim.t > S.bound.t) S.bound = null; if (T.q && !alive(T.q)) T.q = null;
  const R = S.place; if (R) { if (R.on && !o.hero) { part(S); T.move = null; } else { if (T.move === 'rally' && o.hero) { R.on = true; if (far(R, o) > 5) { R.x = o.x; R.z = o.z; } } spots(sim, S); } }
  if (S.ackT && sim.t > S.ackT) { S.ackT = 0; const m = S.men.filter((q) => !q.hero).sort((a, b) => far(a, o) - far(b, o))[0]; if (m) { if (m.said) delete m.said.order; speak(sim, m, 'order'); } }
  if (T.fire === 'wait' && sim.phase === 'night') { let near = 0; sim.mb.each(S.x, S.z, WAIT.r, (q) => { if (!q.dead && !q.under && far(q, S) < WAIT.r) near++; }); if (near > 2 || S.cars?.some((v) => v.near < WAIT.self) || S.men.some((m) => m.near < WAIT.self || m.at && m.near < WAIT.r * 0.7)) { T.fire = null; S.salvo = sim.t + WAIT.last; shout(sim, o, 'volley'); for (const m of [...S.men, ...(S.cars || [])]) m.fireT = Math.min(m.fireT, sim.R() * 0.25); } }
}
/** Hard pressed, but not so hard that they must go, or with nowhere left to go: he tells them to stand. press: how many are among them, as a part of what is too many. */
export function brace(sim, S, press, can) { if (S.told.move || sim.t < S.stand + 5 || S.men.length < 3 || !(press > (can ? 0.35 : 0.25))) return; S.stand = sim.t + 8; S.firm = true; speak(sim, S.o, 'stand'); S.o.signT = 1.3; S.o.animT = 0; }
