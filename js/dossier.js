// The commander's file: the page that shows what was found in the morning, and the board where all of it lies side by side.
import { h } from './ui.js';
import { t, pick, lang } from './i18n.js';
import { CLUES, ASKS, found } from './clues.js';

/** A line is [vi, en], or [mark, [vi, en]] with a time, a number or a night in front. */
const split = (l) => (Array.isArray(l[1]) ? [Array.isArray(l[0]) ? pick(l[0]) : l[0], l[1]] : ['', l]);
/** What is written on paper of its own. Of everything else there is only the photograph, and what the men say of it. */
const PAPER = { press: 'news', german: 'typed', allied: 'typed', log: 'book', plan: 'typed' };

/** Film grain, laid over everything, and a weaker one for the tooth of the paper. Each is made once. */
const grains = {}, grit = (k = 127) => { if (grains[k]) return grains[k]; const c = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'), im = g.createImageData(220, 220), d = im.data; for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 128 + (Math.random() + Math.random() - 1) * k; d[i + 3] = 255; } g.putImageData(im, 0, 0); return (grains[k] = `url(${c.toDataURL()})`); };
const sheet = (cls, ...kids) => h('div', { class: `full file ${cls}`, style: `--grain:${grit()};--tooth:${grit(38)}` }, ...kids);
const photo = (id, alt, cls = '') => h('img', { class: `ph ${cls}`, src: `assets/clues/${id}.webp`, alt, draggable: 'false' });
const lines = (c, cls) => h('div', { class: `ln ${cls || ''}` }, c.lines.map((l) => { const [m, p] = split(l); return h('p', m ? { class: 'mk' } : {}, m ? h('b', {}, m) : '', h('span', {}, pick(p))); }));

/** Berlin's rows of tanks: what was put in each, and in pencil the creature that came out of it, as far as the nights have shown. */
const waves = (c, held) => h('ol', { class: 'waves' }, c.waves.map(([n, p, k]) => h('li', {}, h('b', {}, String(n)), h('span', {}, pick(p)), h('i', {}, n <= held ? t(`k.${k}`) : '?'))));

function paper(c, held) {
  const kind = PAPER[c.kind]; if (!kind) return null;
  const head = c.head ? h('h3', {}, pick(c.head)) : null, date = c.date ? h('p', { class: 'dt' }, pick(c.date)) : null, stamp = c.stamp ? h('b', { class: 'stamp' }, c.stamp) : null;
  if (kind === 'news') return h('div', { class: 'leaf news' }, h('div', { class: 'mast' }, c.paper), date, head, h('div', { class: 'cols' }, h('span', { class: 'half' }, photo(c.pics[0], '')), lines(c)));
  return h('div', { class: `leaf ${kind}` }, stamp, date, head, lines(c), c.waves ? waves(c, held) : null, c.foot ? h('p', { class: 'ft' }, pick(c.foot)) : null);
}

/** Reads the lines aloud, one after another, and lights the one being read. */
function voice(ui, c, box) {
  const snd = ui.g.sound, L = lang(); if (!c.voice || !snd.length(L, c.id, 0)) return null;
  let on = 0, id; const ps = [...box.querySelectorAll('.ln p')], b = h('button', { class: 'hear', onclick: () => (on ? stop() : start()) });
  const mark = (i) => { box.classList.toggle('reads', i >= 0); ps.forEach((p, k) => p.classList.toggle('now', k === i)); b.textContent = t(i >= 0 ? 'f.hush' : 'f.hear'); }, stop = () => { on++; on = 0; clearTimeout(id); snd.quiet(); mark(-1); };
  const step = async (i, me) => { if (on !== me || !box.isConnected) return on === me && stop(); if (i >= ps.length) return stop(); mark(i); await snd.tell(L, c.id, i, i ? 0.35 : 0.7); if (on === me) id = setTimeout(() => step(i + 1, me), (snd.length(L, c.id, i) + (i ? 0.55 : 0.9)) * 1000); };
  const start = () => { snd.start(); on = Math.random() + 1; step(0, on); }; mark(-1); setTimeout(() => { if (box.isConnected && !on && snd.canTell(L, c.id, 0)) start(); }, 900); return { b, stop };
}

/** One find. held: how many nights have been held, which decides what the commander can have pencilled in. acts: the buttons, [label, what it does, main one]. */
export function showClue(ui, c, { held = c.n, acts }) {
  ui.clear(); const leaf = paper(c, held), side = h('div', { class: 'side' }), title = pick(c.title);
  const pics = PAPER[c.kind] === 'news' ? [] : (c.pics || []).map((id, i) => photo(id, i ? '' : title, `p${i} ${id}`));
  side.append(h('h2', {}, title), h('p', { class: 'from' }, pick(c.from))); if (!leaf) side.append(lines(c)); const read = voice(ui, c, side); if (read) side.append(read.b); side.append(h('p', { class: 'note' }, pick(c.note)));
  const e = sheet(`clue c-${c.id}${leaf && pics.length ? ' both' : ''}`, h('header', {}, h('span', {}, t('f.dawn', { n: c.n })), h('span', { class: 'num' }, t('f.count', { n: CLUES.indexOf(c) + 1, m: CLUES.length }))), h('main', {}, h('div', { class: 'show' }, pics.length ? h('div', { class: 'pics' }, pics) : null, leaf), side), h('footer', {}, acts.map(([l, f, hot]) => ui.btn(l, () => { read?.stop(); f(); }, hot))));
  return ui._show(e);
}

/** The whole file: three questions with what the commander believes by now, and every find so far. Those of nights after `from` have not been looked at yet. */
export function showFile(ui, { held, from = held, acts }) {
  ui.clear(); const have = new Set(found(held).map((c) => c.id)), back = [[t('f.back'), () => showFile(ui, { held, from, acts }), true]];
  const asks = h('div', { class: 'asks' }, ASKS.map(({ q, a }) => { const l = a.filter(([id]) => have.has(id)); return h('section', {}, h('h3', {}, pick(q)), l.length ? l.map(([id, p], i) => h(i < l.length - 1 ? 's' : 'p', {}, pick(p))) : h('p', { class: 'dunno' }, t('f.dunno'))); }));
  const frame = (c, i) => { if (!have.has(c.id)) return h('div', { class: 'fr no' }, h('span', { class: 'im' }), h('span', { class: 'cap' }, h('b', {}, String(i + 1)), t('f.none'))); const id = c.pics?.[0], isNew = c.n > from; return h('button', { class: 'fr', onclick: () => { ui.g.sound.ui('click'); showClue(ui, c, { held, acts: back }); } }, h('span', { class: 'im' }, id ? h('img', { src: `assets/clues/${id}.webp`, alt: '', loading: 'lazy', draggable: 'false' }) : h('span', { class: `mini ${PAPER[c.kind] || ''}` }, c.stamp ? h('u', {}, c.stamp) : null, h('em', {}, pick(c.head || c.title)), h('span', {}, pick(split(c.lines[0])[1])))), h('span', { class: 'cap' }, h('b', {}, String(i + 1)), pick(c.title), isNew ? h('mark', {}, t('f.new')) : null)); };
  return ui._show(sheet('board', h('header', {}, h('h2', {}, t('f.title')), h('span', { class: 'num' }, t('f.have', { n: have.size, m: CLUES.length }))), asks, h('div', { class: 'reel' }, CLUES.map(frame)), h('footer', {}, acts.map(([l, f, hot]) => ui.btn(l, f, hot)))));
}

const KEY = 'tiny-lives-file', get = () => { try { return JSON.parse(localStorage.getItem(KEY))?.held || 0; } catch { return 0; } };
/** How many nights' finds have been looked at on this machine. It outlives the campaign, so the story can be read again. */
export const seen = get, look = (held) => { try { if (held > get()) localStorage.setItem(KEY, JSON.stringify({ held })); } catch { /* private browsing: nothing is kept */ } };

/** After a night that was held: shows what the morning brought, if anything, then goes on. */
export function morning(ui, held, next) {
  const c = CLUES.find((q) => q.n === held); if (!c) { next(); return false; } const go = () => { look(held); next(); }, file = () => { look(held); showFile(ui, { held, acts: [[t('f.next'), next, true]] }); };
  if (c === CLUES.at(-1)) showClue(ui, c, { acts: [[t('f.next'), file, true]] }); else showClue(ui, c, { acts: [[t('f.next'), go, true], [t('f.open'), file]] }); return true;
}
/** Picking a campaign up again: finds that were never shown, because the page was closed in between or the campaign is older than the story. */
export function missed(ui, held, next) {
  const from = get(), l = found(held).filter((c) => c.n > from); if (!l.length) return next(); if (l.length === 1) return void morning(ui, l[0].n, () => { look(held); next(); }); showFile(ui, { held, from, acts: [[t('f.next'), () => { look(held); next(); }, true]] });
}
