// The unit as people: the page with everybody who is here and everybody who no longer is, the names read out in the morning, and the last page of the story, where those stand who lived.
import { h } from './ui.js';
import { t, lang, NAMES, pick } from './i18n.js';
import { isOld, nights, senior, VETERAN } from './sim/roster.js';
import { TOP, rankOf, ranked } from './sim/rank.js';
import { unpack } from './sim/traits.js';
import { golden } from './profile.js';

/** The stripes on his sleeve: one for every step he has risen. */
export const STRIPES = (n) => (n ? `<svg class="stripe" viewBox="0 0 16 ${7 + n * 5}" style="height:${5 + n * 4}px">${Array.from({ length: n }, (_, i) => `<path transform="translate(0 ${i * 5})" d="M1.500 1.500L8 6.300l6.500-4.800v3L8 9.300 1.500 4.500z"/>`).join('')}</svg>` : '');
const stripes = (n) => (n ? h('span', { class: 'st', html: STRIPES(n), title: t(`rk.${n}`) }) : '');
/** Hạ sĩ Hans Keller. */
export const titled = (name, rank) => (rank ? `${t(`rk.${rank}`)} ${name}` : name);

// --- in words ----------------------------------------------------------------------------------------------------------
const small = (s) => s[0].toLowerCase() + s.slice(1);
/** A creature as the one who did it: "con chó biển", "a sea hound". */
export const culprit = (k) => { const n = t(`k.${k}`); if (k === 'leviathan') return n; if (lang() === 'vi') return n.startsWith('Kẻ') ? small(n) : `con ${small(n)}`; return k === 'drowned' ? 'one of the Drowned' : k === 'coat' ? 'a White Coat' : `a ${small(n)}`; };
/** How he ended. */
export const fate = (f) => (f.how === 'eaten' || f.how === 'turned' ? t(`d.${f.how}`) : f.foe ? t(`d.${f.how}.${f.foe === 'own' ? 'own' : 'by'}`, { m: f.foe === 'own' ? '' : culprit(f.foe) }) : t(`d.${f.how}`));
const spell = (n, s = '') => t(`sv${s}.${n > 1 ? 'n' : n}`, { n });
/** How long he has been here, in one line. `night`: the one on or to come. */
export const service = (m, night) => { const n = nights(m, night), s = !isOld(m, night) ? spell(n) : n >= VETERAN ? t('sv.old', { n }) : t('sv.long'); return ranked(m) ? `${t(`rk.${m.rank || 0}`)}. ${s}` : s; };
/** What he is called on the field: by his rank, or as an old hand if he has none. */
export const called = (m, night) => (m.rank ? titled(m.name, m.rank) : isOld(m, night) ? t('vet.name', { n: m.name }) : m.name);

/** What he has done: a medic is asked for the men he has saved, everybody else for what he has killed. */
const deeds = (m) => (m.k === 'medic' ? t('sel.saved', { n: m.saved || 0 }) : t('sel.kills', { n: m.kills || 0 }));

// --- who is there --------------------------------------------------------------------------------------------------------
/** The unit as it is now, or as the last evening that was kept has it: after the film of the last morning only that one still knows who lived through the night. */
export function unit(sim, kept = null) {
  const done = sim.phase === 'won', night = sim.night + (done ? 1 : 0), from = done && sim.bombed && kept; const men = from ? kept.men.map(([k, , , , , name, kills, since, xp, traits, saved]) => ({ k, name, kills, since, xp, traits: unpack(traits), saved })).map((m) => ({ ...m, rank: rankOf(m, night) })) : [...sim.soldiers.filter((m) => !m.dead), ...sim.wounded]; return { night, men: [...men].sort((a, b) => (b.rank || 0) - (a.rank || 0) || senior(a, b)), dead: sim.fallen, before: Math.max(0, sim.total.lost - sim.fallen.length) };
}

/** The morning after: who did not come back, those with the most nights behind them first, and who has been promoted. `all`: opens the whole list. */
export function mourn(sim, kept, all) {
  const { men, night } = unit(sim, kept), L = sim.fallen.filter((f) => f.night === sim.night).sort(senior), room = innerWidth < 700 || innerHeight < 520 ? 6 : 18, n = L.length > room ? room - 1 : L.length, rose = sim.stats.rose || {}, up = men.filter((m) => rose[m.name]), few = Math.ceil(room / 3);
  return h('section', { class: 'mourn' }, L.length ? h('h3', {}, t('r.gone')) : sim.stats.lost ? null : h('p', { class: 'whole' }, t('r.none')), L.length ? h('ul', {}, L.slice(0, n).map((f) => h('li', {}, h('b', {}, titled(f.name, f.rank), stripes(f.rank)), h('span', {}, `${t(`u1.${f.k}`)}. ${spell(nights(f, f.night), 's')}`))), L.length > n ? h('li', { class: 'rest' }, h('button', { onclick: all }, t('r.more', { n: L.length - n }))) : null) : null, up.length ? h('div', { class: 'rose' }, h('h3', {}, t('r.rose')), h('p', {}, up.slice(0, few).map((m) => h('span', {}, stripes(m.rank), titled(m.name, m.rank))), up.length > few ? h('button', { onclick: all }, t('r.more', { n: up.length - few })) : null)) : null);
}

/** Everybody, on one page over whatever is open: the living with the longest here first, the dead by the night that took them. `go(m)`: a press on a man takes the player to him. */
export function showUnit(ui, sim, { kept = null, go = null } = {}) {
  const { men, dead, night, before } = unit(sim, kept), close = () => { p.remove(); if (ui.modal === p) ui.modal = null; ui.g.unpause?.('modal'); }, old = men.filter((m) => isOld(m, night)).length, tally = []; for (let r = TOP; r; r--) { const n = men.filter((m) => m.rank === r).length; if (n) tally.push(h('span', {}, stripes(r), `${t(`rk.${r}`)} `, h('b', { class: 'num' }, String(n)))); }
  const face = (k) => h('img', { src: `assets/icons/${k}.webp`, alt: '', loading: 'lazy', draggable: 'false' }), row = (m) => { const body = [face(m.k), h('b', {}, titled(m.name, m.rank), stripes(m.rank)), h('span', {}, `${t(`u1.${m.k}`)}. ${spell(nights(m, night), 's')}. ${deeds(m)}${m.down ? `. ${t('mu.hurt')}` : ''}`), golden(m.traits)]; return go && !m.down ? h('button', { class: 'man', title: t('mu.find'), onclick: () => { ui.g.sound.ui('click'); close(); go(m); } }, body) : h('div', { class: `man${m.down ? ' hurt' : ''}` }, body); };
  const by = new Map(); for (const f of dead) by.set(f.night, [...(by.get(f.night) || []), f]); const grave = (f) => h('li', {}, h('b', {}, titled(f.name, f.rank), stripes(f.rank)), h('span', {}, `${t(`u1.${f.k}`)}. ${spell(nights(f, f.night), 's')}. ${deeds(f)}`), golden(f.traits), h('span', {}, `${fate(f)}.`));
  const here = h('section', { class: 'here' }, h('h3', {}, t('mu.here'), h('i', { class: 'num' }, String(men.length))), men.length ? h('div', { class: 'men' }, men.map(row)) : h('p', { class: 'none' }, t('mu.empty')));
  const gone = h('section', { class: 'gone' }, h('h3', {}, t('mu.gone'), h('i', { class: 'num' }, String(dead.length + before))), [...by].sort((a, b) => b[0] - a[0]).map(([n, L]) => h('div', { class: 'eve' }, h('h4', {}, `${t('night', { n: n + 1 })}${NAMES[n] ? `: ${pick(NAMES[n])}` : ''}`, h('i', { class: 'num' }, String(L.length))), h('ul', {}, [...L].sort(senior).map(grave)))), before ? h('p', { class: 'none' }, t(dead.length ? 'mu.before' : 'mu.before0', { n: before })) : dead.length ? null : h('p', { class: 'none' }, t('mu.none')));
  const tab = (k, n) => h('button', { onclick: () => { p.dataset.at = k; p.scrollTop = 0; } }, `${t(`mu.${k}`)} ${n}`), p = h('div', { class: 'full unit', 'data-at': 'here', role: 'dialog', 'aria-label': t('mu.title') }, h('header', {}, h('h2', {}, t('mu.title')), h('p', {}, tally, old ? h('span', {}, t('mu.old', { n: old, k: VETERAN })) : null), h('nav', {}, tab('here', men.length), tab('gone', dead.length + before))), h('main', {}, here, gone), h('footer', {}, ui.btn(t('back'), close, true)));
  ui.modal?.remove(); p.close = close; ui.modal = p; ui.root.append(p); ui.g.pauseFor?.('modal'); return p;
}

// --- the last page of the story ---------------------------------------------------------------------------------------------
/** What is kept of the last morning: the name of everybody who lived, and whether he was there from the first night on. `men`: the lines of the save. `up`: who was still standing when the last bomb had fallen, or nothing while it is not known yet. `hurt`: who lay wounded before the first one fell, for nobody dies of that on this morning. */
export function survivors(men, up = null, hurt = []) { const ok = up && new Set([...up, ...hurt].map((m) => m.name)); return men.map(([, , , , , name, kills, since]) => ({ name, kills, since })).filter((m) => !ok || ok.has(m.name)).sort(senior).map((m) => [m.name, m.since === 0 ? 1 : 0]); }

/** Berlin's list as it lay on the table, a photograph of a form with nobody on it (tools/clues.html), with the names of this campaign typed into it. Where a point of the paper, in thousandths of its 1300 by 1700, lies in the picture: */
const H = [404.4308, -123.2373, 212.6538, 14.4253, 278.6906, 119.993, -0.0086, -0.1704], ROWS = 14;
export const spot = (u, v) => { const w = H[6] * u + H[7] * v + 1; return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w]; };
/** Keller, Hans. */
const filed = (n) => { const i = n.lastIndexOf(' '); return `${n.slice(i + 1)}, ${n.slice(0, i)}`; };
export async function typed(form, names) {
  const im = new Image(); im.src = `assets/clues/${form}.webp`; await Promise.all([im.decode(), document.fonts.load('600 46px Typed', 'Aä')]); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, type = (text, x, y) => [...text].forEach((k, i) => { if (k === ' ') return; const u = (x + i * 27.6) / 1000, v = (y + (R() - 0.5) * 2.8) / 1000, e = 0.01, [px, py] = spot(u, v), [ax, ay] = spot(u + e, v), [bx, by] = spot(u, v + e); g.setTransform((ax - px) / 10, (ay - py) / 10, (bx - px) / 10, (by - py) / 10, px, py); g.globalAlpha = 0.66 + R() * 0.24; g.fillText(k, 0, 0); });
  g.font = '600 46px Typed'; g.fillStyle = '#1b1b1b'; g.filter = 'blur(.5px)'; ['Kommandeur', 'Weber, Karl', ...names.map(filed)].slice(0, ROWS).forEach((n, i) => { const y = 340 + i * 92; type(String(i + 1).padStart(2, ' '), 100, y); type(n, 230, y); }); return c.toDataURL('image/webp', 0.86);
}
/** The page in the commander's own book on which he wrote down who was left. L: what survivors() kept. */
export function lastPage(L) {
  const a = L.filter((m) => m[1]).map((m) => m[0]), b = L.filter((m) => !m[1]).map((m) => m[0]), part = (k, l) => [k ? h('b', {}, t(k)) : null, h('span', {}, `${l.join(', ')}.`)];
  return h('div', { class: `leaf book mine${L.length > 72 ? ' many' : ''}` }, h('p', { class: 'dt' }, t('bt.head')), h('div', { class: 'them' }, ...(a.length && b.length ? [...part('bt.first', a), ...part('bt.later', b)] : L.length ? part(a.length ? 'bt.first' : '', a.length ? a : b) : []), h('strong', {}, L.length ? t('bt.count', { n: L.length + 2 }) : t('bt.two'))));
}
