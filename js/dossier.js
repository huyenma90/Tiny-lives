// The commander's file: the page that shows what was found in the morning, and the board where all of it lies side by side.
import { h } from './ui.js';
import { t, pick, lang } from './i18n.js';
import { CLUES, ASKS, found } from './clues.js';
import { Drawing } from './draw.js';
import { lastPage, typed } from './muster.js';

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
const waves = (c, held) => h('ol', { class: 'waves' }, c.waves.map(([n, p, k], i) => h('li', { style: `--i:${i}` }, h('b', {}, String(n)), h('span', {}, pick(p)), h('i', {}, n <= held ? t(`k.${k}`) : '?'))));

function paper(c, held) {
  const kind = PAPER[c.kind]; if (!kind) return null;
  const head = c.head ? h('h3', {}, pick(c.head)) : null, date = c.date ? h('p', { class: 'dt' }, pick(c.date)) : null, stamp = c.stamp ? h('b', { class: 'stamp' }, c.stamp) : null;
  if (kind === 'news') return h('div', { class: 'leaf news' }, h('div', { class: 'mast' }, c.paper), date, head, h('div', { class: 'cols' }, h('span', { class: 'half' }, photo(c.pics[0], '')), lines(c)));
  return h('div', { class: `leaf ${kind}` }, stamp, date, head, lines(c), c.waves ? waves(c, held) : null, c.foot ? h('p', { class: 'ft' }, pick(c.foot)) : null);
}

/** The parts of a find in the order in which they are told, each with the name of its recording: what it is, the heading, the lines, the foot, and what the commander writes beside it. */
const parts = (e) => { const L = [['t', [e.querySelector('.side h2'), e.querySelector('.from')]]], add = (k, q) => q && L.push([k, [q]]); add('h', e.querySelector('.leaf h3')); e.querySelectorAll('.ln p').forEach((p, i) => add(i, p)); add('f', e.querySelector('.ft')); add('n', e.querySelector('.note')); add('r', e.querySelector('.mine .them')); return L; };
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), pack = (L, c) => `finds/${L}-${c.id}`;
/** Fetches what the next morning will show while the page before it is still being read. */
export const ahead = (ui, held) => { const c = CLUES.find((q) => q.n === held); if (!c) return; ui.g.sound.find(pack(lang(), c)); for (const id of c.pics || []) new Image().src = `assets/clues/${id}.webp`; if (c.form) new Image().src = `assets/clues/${c.form}.webp`; };

/** Puts every word in a box of its own, so that each can appear when the narrator comes to it. --a: how far into the sentence it stands. */
function words(el) {
  const all = el.textContent.length || 1; let at = 0; const cut = (n) => { for (const k of [...n.childNodes]) { if (k.nodeType !== 3) { cut(k); continue; } const f = document.createDocumentFragment(); for (const w of k.data.split(/(\s+)/)) { if (!w.trim()) f.append(w); else f.append(h('span', { class: 'w', style: `--a:${(at / all).toFixed(3)}` }, w)); at += w.length; } k.replaceWith(f); } }; cut(el);
}

/** Tells a find aloud from beginning to end. Without a recording the words still come at the pace of a voice. on(i): which part is being told, -1 when it is over. */
class Teller {
  constructor(ui, c, e, on) { this.snd = ui.g.sound; this.c = c; this.e = e; this.on = on; this.L = lang(); this.P = parts(e); this.me = 0; }
  async start(late = 0) {
    const me = (this.me = Math.random() + 1), { snd, L, c, P } = this, gone = () => this.me !== me || !this.e.isConnected; this.snd.start(); await Promise.race([snd.find(pack(L, c)), wait(3)]); if (late) await wait(late);
    for (let i = 0; i < P.length; i++) { if (gone()) return this.over(me); const [k, els] = P[i], r = snd.part(L, c.id, k, pack(L, c)), n = els.reduce((a, q) => a + q.textContent.length, 0), secs = r?.spoken || (k === 'r' ? Math.min(9, 2 + n / 60) /* nobody reads the names out: they are written down while it is quiet */ : Math.max(1.4, n / 14)); if (r) await snd.tell(L, c.id, k, 0.1, pack(L, c)); if (gone()) return this.over(me); await wait((r?.lead || 0) + 0.1); if (gone()) return this.over(me); let q = 0; for (const el of els) { const s = (el.textContent.length / n) * secs; el.style.setProperty('--t', `${s.toFixed(2)}s`); el.style.setProperty('--w', `${q.toFixed(2)}s`); q += s + (els.length > 1 ? 0.3 : 0); } this.on(i, els); await wait(secs + (r ? r.tail + 0.15 : 0.6) + (P[i + 1]?.[0] === 'n' ? 0.7 : 0)); } /* the commander takes a moment before he writes */
    this.over(me, true);
  }
  over(me, done) { if (this.me !== me) return; this.me = 0; this.snd.quiet(); this.on(-1, null, done); }
  stop() { this.over(this.me); }
  get busy() { return !!this.me; }
}

/** The photographs of a find and the paper it is written on are drawn before the player's eyes. Resolves once they can be seen; `rush()` finishes them at once. */
async function draw(e, c) {
  const im = [...e.querySelectorAll('img.ph')], leaf = e.querySelector('.leaf:not(.mine)'), news = leaf?.classList.contains('news'), L = []; await Promise.race([Promise.all(im.map(async (i) => { await i.made; return i.decode().catch(() => 0); })), wait(4)]); if (!e.isConnected) return L; const first = im.length && !news ? 1.5 : 0;
  im.forEach((i, n) => { if (!i.naturalWidth) return; const k = Math.min(1, 1000 / i.naturalWidth), v = h('canvas', { class: i.className, width: Math.round(i.naturalWidth * k), height: Math.round(i.naturalHeight * k), role: 'img', 'aria-label': i.alt }); i.replaceWith(v); L.push(new Drawing(v, { img: i, seed: c.n * 3 + n, wait: news ? 1.7 : n * 2.6, secs: n ? 4.5 : 7 })); });
  if (leaf) {
    const w = leaf.offsetWidth, H = leaf.offsetHeight, k = Math.min(1.5, devicePixelRatio || 1), v = h('canvas', { class: 'wet', width: Math.round(w * k), height: Math.round(H * k) }); leaf.prepend(v); leaf.classList.add('bare'); L.push(new Drawing(v, { seed: c.n, wait: first, secs: 2.6, paper: (g, W, h2) => { g.fillStyle = '#c4c4c1'; g.fillRect(0, 0, W, h2); const q = g.createRadialGradient(W * 0.5, h2 * 0.5, Math.min(W, h2) * 0.3, W * 0.5, h2 * 0.5, Math.hypot(W, h2) * 0.56); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = q; g.fillRect(0, 0, W, h2); }, done: () => { leaf.classList.remove('bare'); leaf.classList.add('dry'); } }));
  }
  for (const d of L) d.start(); return L;
}

/** How long a find has to be looked at before it can be skipped, in seconds. */
export const HOLD = 5;
/** One find. held: how many nights have been held, which decides what the commander can have pencilled in. acts: the buttons, [label, what it does, main one].
 *  fresh: it is seen for the first time, so it is drawn and told. locked: it comes by itself in the morning and cannot be skipped before HOLD seconds have passed. */
export function showClue(ui, c, { held = c.n, acts, fresh = false, locked = false }) {
  ui.clear(); const leaf = paper(c, held), side = h('div', { class: 'side' }), title = pick(c.title);
  const pics = PAPER[c.kind] === 'news' ? [] : (c.pics || []).map((id, i) => photo(id, i ? '' : title, `p${i} ${id}`)), foot = h('footer'), list = c.form ? batch() : null, mine = list && lastPage(list); if (list) { const i = pics[0]; i.removeAttribute('src'); i.made = typed(c.form, list.map((m) => m[0])).catch(() => `assets/clues/${c.id}.webp`).then((u) => { i.src = u; }); } /* it was their own names that stood there */
  side.append(h('h2', {}, title), h('p', { class: 'from' }, pick(c.from))); if (!leaf) side.append(lines(c)); const hear = h('button', { class: 'hear', onclick: () => { ui.g.sound.start(); if (tell.busy) tell.stop(); else { settle(); tell.start(); say(); } } }); side.append(h('p', { class: 'note' }, pick(c.note)), hear);
  const e = sheet(`clue c-${c.id}${leaf && pics.length ? ' both' : ''}${fresh ? ' fresh' : ''}${mine ? ' named' : ''}`, h('header', {}, h('span', {}, t('f.dawn', { n: c.n })), h('span', { class: 'num' }, t('f.count', { n: CLUES.indexOf(c) + 1, m: CLUES.length }))), h('main', {}, h('div', { class: 'show' }, pics.length ? h('div', { class: 'pics' }, pics) : null, leaf, mine), side), foot);
  const btns = (l) => foot.replaceChildren(...l.map(([l, f, hot]) => ui.btn(l, () => { leave(); f(); }, hot))), say = () => { hear.textContent = t(tell.busy ? 'f.hush' : 'f.hear'); }; let art = [], open = !locked, told = !fresh, hand = 0, id = 0;
  const tell = new Teller(ui, c, e, (i, els, done) => { say(); e.classList.toggle('reads', i >= 0 && told); for (const q of e.querySelectorAll('.now')) q.classList.remove('now'); if (i < 0) { if (done) { told = true; settle(); } return; } els.forEach((q) => q.classList.add('on', 'now')); if (tell.P[i][0] === 'r') e.classList.add('wrote'); follow(els.at(-1)); });
  /* the page moves along with the voice, unless the reader has just moved it himself */ const follow = (q) => { if (performance.now() - hand < 5000 || e.scrollHeight <= e.clientHeight + 4) return; const a = q.getBoundingClientRect(), low = e.clientHeight - foot.offsetHeight - 10, by = a.bottom > low ? Math.min(a.bottom - low, a.top - 70) : a.top < 10 ? a.top - 40 : 0; if (by) e.scrollBy({ top: by, behavior: 'smooth' }); };
  const settle = () => { for (const d of art) d.finish(); e.classList.remove('fresh'); told = true; if (open) btns(acts); }, leave = () => { clearTimeout(id); for (const d of art) d.stop(); tell.stop(); };
  for (const n of ['wheel', 'touchmove']) e.addEventListener(n, () => { hand = performance.now(); }, { passive: true }); if (open) btns(acts); say(); ui._show(e); if (!fresh) return e;
  for (const [, els] of tell.P) els.forEach(words); e.querySelector('main').addEventListener('click', (v) => { if (open && !told && !v.target.closest('button')) settle(); });
  draw(e, c).then((l) => { if (!e.isConnected) return; art = l; if (told) return settle(); tell.start(leaf && !pics.length ? 1.1 : 0.7); say(); if (locked) id = setTimeout(() => { open = true; if (told) btns(acts); else btns([[t('skip'), acts[0][1]]]); }, HOLD * 1000); }); return e;
}

/** The whole file: three questions with what the commander believes by now, and every find so far. Those of nights after `from` have not been looked at yet. */
const read = new Set();
export function showFile(ui, { held, from = held, acts }) {
  ui.clear(); const have = new Set(found(held).map((c) => c.id)), back = [[t('f.back'), () => showFile(ui, { held, from, acts }), true]];
  const asks = h('div', { class: 'asks' }, ASKS.map(({ q, a }) => { const l = a.filter(([id]) => have.has(id)); return h('section', {}, h('h3', {}, pick(q)), l.length ? l.map(([id, p], i) => h(i < l.length - 1 ? 's' : 'p', {}, pick(p))) : h('p', { class: 'dunno' }, t('f.dunno'))); }));
  const frame = (c, i) => { if (!have.has(c.id)) return h('div', { class: 'fr no' }, h('span', { class: 'im' }), h('span', { class: 'cap' }, h('b', {}, String(i + 1)), t('f.none'))); const id = c.pics?.[0], isNew = c.n > from; return h('button', { class: 'fr', onclick: () => { ui.g.sound.ui('click'); showClue(ui, c, { held, acts: back, fresh: isNew && !read.has(c.id) }); read.add(c.id); } }, h('span', { class: 'im' }, id ? h('img', { src: `assets/clues/${id}.webp`, alt: '', loading: 'lazy', draggable: 'false' }) : h('span', { class: `mini ${PAPER[c.kind] || ''}` }, c.stamp ? h('u', {}, c.stamp) : null, h('em', {}, pick(c.head || c.title)), h('span', {}, pick(split(c.lines[0])[1])))), h('span', { class: 'cap' }, h('b', {}, String(i + 1)), pick(c.title), isNew ? h('mark', {}, t('f.new')) : null)); };
  return ui._show(sheet('board', h('header', {}, h('h2', {}, t('f.title')), h('span', { class: 'num' }, t('f.have', { n: have.size, m: CLUES.length }))), asks, h('div', { class: 'reel' }, CLUES.map(frame)), h('footer', {}, acts.map(([l, f, hot]) => ui.btn(l, f, hot)))));
}

const KEY = 'tiny-lives-file', kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, get = () => kept().held || 0, put = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...kept(), ...o })); } catch { /* private browsing: nothing is kept */ } };
/** How many nights' finds have been looked at on this machine. It outlives the campaign, so the story can be read again. */
export const seen = get, look = (held) => { if (held > get()) put({ held }); };
/** Who lived to see the end of the last campaign that came this far, as survivors() in muster.js puts them. It stays with the file, so the last page can be opened again. */
export const keepBatch = (batch) => put({ batch }), batch = () => { const b = kept().batch; return Array.isArray(b) ? b : null; };

/** After a night that was held: shows what the morning brought, if anything, then goes on. */
export function morning(ui, held, next) {
  const c = CLUES.find((q) => q.n === held); if (!c) { next(); return false; } const go = () => { look(held); next(); }, file = () => { look(held); showFile(ui, { held, acts: [[t('f.next'), next, true]] }); };
  if (c === CLUES.at(-1)) showClue(ui, c, { fresh: true, locked: true, acts: [[t('f.next'), file, true]] }); else showClue(ui, c, { fresh: true, locked: true, acts: [[t('f.next'), go, true], [t('f.open'), file]] }); return true;
}
/** Picking a campaign up again: finds that were never shown, because the page was closed in between or the campaign is older than the story. */
export function missed(ui, held, next) {
  const from = get(), l = found(held).filter((c) => c.n > from); if (!l.length) return next(); if (l.length === 1) return void morning(ui, l[0].n, () => { look(held); next(); }); showFile(ui, { held, from, acts: [[t('f.next'), () => { look(held); next(); }, true]] });
}
