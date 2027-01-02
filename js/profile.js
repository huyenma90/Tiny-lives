// Who is this? The card that comes up when the player presses on a man: his face, his name and rank, what kind of man he is (js/sim/traits.js), and what he has done so far.
import { h } from './ui.js';
import { t, has } from './i18n.js';
import { isOld, nights } from './sim/roster.js';
import { ranked } from './sim/rank.js';
import { STRIPES } from './muster.js';

/** What a trait does for him and what it does to him. To a medic some of them mean something else. */
const says = (k, side, kind) => { const own = `tr.${k}.${side}.${kind}`; return t(has(own) ? own : `tr.${k}.${side}`); };
/** His traits as words in gold, for a line in a list. */
export const golden = (L) => (L?.length ? h('span', { class: 'gold' }, L.map((k) => t(`tr.${k}`)).join(', ')) : null);

/** The card. fill() keeps the numbers on it up to date. */
export function profile(m) {
  const tr = (k) => { const e = h('button', { class: 'tr', type: 'button', title: `${says(k, 'a', m.k)}\n${says(k, 'b', m.k)}`, onclick: () => e.classList.toggle('open') }, h('b', {}, t(`tr.${k}`)), h('span', { class: 'ga' }, says(k, 'a', m.k)), h('span', { class: 'ba' }, says(k, 'b', m.k))); return e; };
  return [h('header', { class: 'id' }, h('img', { src: `assets/icons/${m.k}.webp`, alt: '', draggable: 'false' }), h('div', {}, h('h3', {}, m.name), h('div', { class: 'sv' }), h('div', { class: 'who' }))),
    h('div', { class: 'did' }, h('p', {}, h('b', { class: 'num n1' }), h('span', {}, t(m.k === 'medic' ? 'pf.saved' : 'pf.kills'))), h('p', {}, h('b', { class: 'num n2' }), h('span', {}, t('pf.days')))), m.traits?.length ? h('div', { class: 'trs' }, m.traits.map(tr)) : ''];
}
const put = (e, s) => { if (e && e.textContent !== s) e.textContent = s; };
/** night: the one that is on or about to begin. Whoever came with a campaign from an older version has been here at least that long. */
export function fill(box, m, night) {
  const q = (c) => box.querySelector(c), e = q('.sv'), old = isOld(m, night), key = `${m.rank || 0}${old}`; put(q('.n1'), String((m.k === 'medic' ? m.saved : m.kills) || 0)); put(q('.n2'), `${nights(m, night)}${m.since < 0 ? '+' : ''}`);
  if (e._k !== key) { e._k = key; e.innerHTML = STRIPES(m.rank || 0); e.append(t(ranked(m) ? `rk.${m.rank || 0}` : 'pf.officer') + (old ? `, ${t('pf.old')}` : '')); e.classList.toggle('old', !!m.rank || old); }
}
