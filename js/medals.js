// The case with the medals and the sheet with the records, and how both are told in the morning.
import { h } from './ui.js';
import { t, lang, has } from './i18n.js';
import { MEDALS, ROWS, GOAL, honours, looked } from './honours.js';
import { all } from './saves.js';
import { seen } from './dossier.js';
import { LAST } from './sim/data.js';

export const num = (n) => n.toLocaleString(lang() === 'vi' ? 'vi-VN' : 'en-GB');
const day = (at) => new Date(at).toLocaleDateString(lang() === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'numeric', year: 'numeric' });
/** The book as it stands, with what was played before there was one. */
export const book = () => honours(all(), seen());
const art = (k, lazy) => h('img', { src: `assets/medals/${k}.webp`, width: 320, height: 400, alt: '', draggable: 'false', ...(lazy ? { loading: 'lazy' } : {}) });
/** What has to be done for it. */
const task = (k) => t(`md.${k}.d`, { a: GOAL.late, n: num({ late: GOAL.few, stretcher: GOAL.saved, home: GOAL.home, ace: GOAL.ace, hero: GOAL.hero, myriad: GOAL.myriad, alone: GOAL.alone, steel: GOAL.steel }[k] || 0), c: GOAL.tanks });

/** The page, from the title. */
export function showMedals(ui) {
  ui.clear(); const b = book(), fresh = new Set(b.fresh), out = () => ui.title(), ids = Object.keys(MEDALS), have = ids.filter((k) => b.got[k]).length; looked();
  const medal = (k) => { const g = b.got[k], w = !g && MEDALS[k].way?.(b); return h('li', { class: `md${g ? ' got' : ''}${fresh.has(k) ? ' new' : ''}` }, h('span', { class: 'pin' }, art(k, true), fresh.has(k) ? h('mark', {}, t('f.new')) : null), h('b', {}, t(`md.${k}`)), h('p', {}, task(k)), g ? h('small', {}, g.n ? h('span', {}, t('night', { n: g.n })) : null, h('span', {}, day(g.at))) : w && w[0] ? h('div', { class: 'way', role: 'img', 'aria-label': `${num(w[0])} / ${num(w[1])}` }, h('i', { style: `width:${Math.min(100, (w[0] / w[1]) * 100)}%` }), h('span', { class: 'num' }, `${num(w[0])} / ${num(w[1])}`)) : null); };
  const row = (k, v, note) => h('div', {}, h('dt', {}, t(`rc.${k}`)), h('dd', { class: v ? 'num' : 'num none' }, v || '–'), note ? h('p', {}, note) : null), kills = (q) => (q.v ? t('rc.kills', { n: num(q.v) }) : '');
  const sheet = h('section', { class: 'sums' }, h('h3', {}, t('rc.title')), h('div', { class: 'far' }, h('span', {}, t('rc.far')), h('strong', { class: 'num' }, b.far ? String(b.far) : '–'), h('p', {}, b.far > LAST + 1 ? t('rc.past', { n: b.far - LAST - 1 }) : b.far ? t('rc.of', { n: LAST + 1 }) : t('rc.zero'))),
    h('dl', {}, row('most', kills(b.most), b.most.v && t('night', { n: b.most.n })), row('ace', kills(b.ace), b.ace.v && [b.ace.who, has(`u.${b.ace.k}`) && t(`u.${b.ace.k}`)].filter(Boolean).join(', ')), row('hero', kills(b.hero), b.hero.v && t('night', { n: b.hero.n })), row('clean', b.clean ? t('rc.nights', { n: b.clean }) : ''), row('home', b.home != null ? t('rc.men', { n: num(b.home) }) : ''), row('sum', b.nights ? kills({ v: b.kills }) : '', b.nights && t('rc.nights', { n: num(b.nights) }))), h('p', { class: 'at' }, t('rc.all')));
  const page = h('div', { class: 'full medals' }, h('div', { class: 'in' }, h('header', {}, ui.out(out), h('h2', {}, t('md.title')), h('p', { class: 'num' }, t('md.have', { n: have, m: ids.length }))), h('main', {}, sheet, h('section', { class: 'case' }, Object.entries(ROWS).flatMap(([r, l]) => [h('h3', {}, t(`md.row.${r}`)), h('ul', {}, l.map(medal))]))))); page.leave = out; return ui._show(page);
}

/** In the morning: the medals the night brought, laid down one after another, and the records it broke. Nothing when there are none. */
export function awards(ui, won) {
  if (!won?.medals.length && !won?.news.length) return null; const L = won.medals, e = h('div', { class: `awards n${Math.min(L.length, 5)}` }, L.length ? h('ul', {}, L.map((k, i) => h('li', { style: `--i:${i}` }, art(k), h('div', {}, h('b', {}, t(`md.${k}`)), h('p', {}, task(k)))))) : null);
  L.forEach((k, i) => setTimeout(() => e.isConnected && ui.g.sound.ui('medal'), 480 + i * 420)); return e;
}
export const broken = (won) => (won?.news || []).map(([k, v]) => h('p', { class: 'rec' }, h('b', {}, t('rc.new')), t(`rc.new.${k}`, { n: num(v) })));
/** After the twentieth night every night is about how far he gets. tonight: the one he is about to play. */
export const mark = (tonight) => { const far = book().far; return tonight <= LAST + 1 ? '' : tonight > far ? t('rc.now') : t('rc.best', { n: far }); };
