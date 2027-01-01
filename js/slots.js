// The page with the three places for a campaign: each shows how far it has come and a map of the defences as they stand, drawn from what is kept.
import { h } from './ui.js';
import { t, pick, lang, NAMES } from './i18n.js';
import { all } from './saves.js';
import { STRUCTS, LAST } from './sim/data.js';
import { HQ, X0, X1, Z0, Z1, DEEP, REAR } from './sim/map.js';
import { BLUE, STEEL } from './dots.js';

/** The part of the field on the card, from the sea to behind the command post, and how many points there are to a metre. */
const TOP = 85, LOW = -240, K = 1.5;

/** The field as it lies in a campaign: its works, men and vehicles. Without one, the bare beach. */
function chart(terra, s) {
  const c = h('canvas', { width: (Z1 - Z0) * K, height: (TOP - LOW) * K, 'aria-hidden': 'true' }), g = c.getContext('2d'), P = (x, z) => [(z - Z0) * K, (TOP - x) * K]; g.drawImage(terra, 0, (TOP - X1) * K, c.width, (X1 - X0) * K); g.fillStyle = 'rgba(3,8,14,.14)'; g.fillRect(0, 0, c.width, c.height); if (!s) return c;
  const deep = (x) => (s.v >= 2 || x >= REAR ? x : x - DEEP); /* from before the map was made deeper */
  for (const [k, x, z, yaw, built, hp] of s.structs) { const d = STRUCTS[k], [a, b] = P(deep(x), z); if (!d) continue; if (!d.box) { g.fillStyle = 'rgba(230,190,110,.8)'; for (const [u, v] of [[-5, -3], [0, 3], [5, -3]]) g.fillRect(a + u - 1.2, b + v - 1.2, 2.4, 2.4); continue; } g.save(); g.translate(a, b); g.rotate(Math.PI / 2 - yaw); g.fillStyle = built < 1 ? 'rgba(233,171,84,.55)' : hp < 0.4 ? '#d1503a' : '#d6caac'; const w = Math.max(2, d.box[0]) * K, q = Math.max(1.5, d.box[1]) * K; g.fillRect(-w, -q, w * 2, q * 2); g.restore(); }
  const [a, b] = P(HQ.x, HQ.z); g.fillStyle = '#f0e4c4'; g.fillRect(a - 16, b - 12, 32, 24);
  for (const [, x, z] of s.men) { const [u, v] = P(deep(x), z); g.fillStyle = 'rgba(6,12,16,.7)'; g.beginPath(); g.arc(u, v, 4.2, 0, 7); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.arc(u, v, 3, 0, 7); g.fill(); }
  for (const [, x, z] of s.cars || []) { const [u, v] = P(deep(x), z); g.fillStyle = 'rgba(6,12,16,.7)'; g.fillRect(u - 7, v - 7, 14, 14); g.fillStyle = STEEL; g.fillRect(u - 5.5, v - 5.5, 11, 11); } return c;
}

/** When it was kept, in words: today and yesterday by name, before that by date. Older versions did not note it. */
export function when(at, now = Date.now()) {
  if (!at) return t('s.old'); const day = (x) => new Date(x).setHours(0, 0, 0, 0), ago = Math.round((day(now) - day(at)) / 864e5), L = lang() === 'vi' ? 'vi-VN' : 'en-GB', d = new Date(at), time = d.toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit', hour12: false });
  return t(ago === 0 ? 's.today' : ago === 1 ? 's.yday' : 's.date', { h: time, d: d.toLocaleDateString(L, { day: 'numeric', month: 'numeric', year: 'numeric' }) });
}

export function showSlots(ui) {
  ui.clear(); const g = ui.g, l = all(), full = l.every(Boolean), out = () => ui.title(), press = (f) => () => { g.sound.start(); g.sound.ui('click'); f(); }; ui._terrain(g.map);
  const card = (s, i) => {
    const pic = h('div', { class: 'pic' }, chart(ui.terra, s), h('b', { class: 'no' }, t('s.slot', { i: i + 1 }))); if (!s) return h('section', { class: 'slot none' }, pic, h('div', { class: 'txt' }, h('h3', {}, t('s.none')), ui.btn(t('m.new'), () => g.newGame(i), !l.some(Boolean) && !i)));
    const last = i === g.slot, won = s.night > LAST, go = () => g.resume(i), fact = (n, k) => h('div', {}, h('b', { class: 'num' }, String(n)), h('span', {}, t(k))); pic.classList.add('way'); pic.addEventListener('click', press(go)); if (last && l.filter(Boolean).length > 1) pic.append(h('span', { class: 'last' }, t('s.last')));
    return h('section', { class: `slot${last ? ' on' : ''}` }, pic, h('div', { class: 'txt' },
      h('h3', {}, t('night', { n: s.night + 1 }), won ? h('small', { class: 'won' }, t('s.won')) : NAMES[s.night] ? h('small', {}, pick(NAMES[s.night])) : null),
      h('div', { class: `way${won ? ' won' : ''}`, role: 'img', 'aria-label': t('s.held', { n: Math.min(s.night, LAST + 1), m: LAST + 1 }) }, Array.from({ length: LAST + 1 }, (_, n) => h('i', { class: n < s.night ? 'on' : '' }))),
      h('div', { class: 'facts' }, fact(s.men.length, 'men'), fact(s.cars?.length || 0, 's.cars'), fact(s.gold, 'gold'), fact(s.merit, 'merit')), h('p', { class: 'at' }, when(s.at)),
      h('div', { class: 'acts' }, ui.btn(t('s.go'), go, last), h('button', { class: 'rid', 'aria-label': t('s.ask', { i: i + 1 }), onclick: press(() => rid(s, i)) }, t('s.rid')))));
  };
  const rid = (s, i) => ui.box(t('s.ask', { i: i + 1 }), h('p', {}, t('s.sure', { n: s.night + 1, m: s.men.length })), [[t('s.yes'), () => { g.erase(i); showSlots(ui); }], [t('s.no'), null, true]]);
  const page = h('div', { class: 'full slots' }, h('div', { class: 'in' }, h('header', {}, ui.out(out), h('h2', {}, t('s.title')), h('p', {}, t(full ? 's.full' : 's.d'))), h('main', {}, l.map(card)))); page.leave = out; return ui._show(page);
}
