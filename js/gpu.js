// What the player is told when the browser does not draw with a graphics card: a page that explains how to turn it on, or a small card on the title where there may be a better one in the computer.
import { h } from './ui.js';
import { t } from './i18n.js';
import { browserOf } from './device.js';

const UA = navigator.userAgent, WIN = /Windows/.test(UA);
/** What there is to say about the chip: 'none', or 'part' where it is known how to change that. */
const case_ = (g) => { const by = g.chip?.by; return by === 'none' || (by === 'part' && WIN) ? by : ''; };
const hushed = (g, k) => !!g.settings.hush?.includes(k);
/** Kept apart for the two cases: whoever does not want to hear about a better card still hears when the browser stops using any. */
const hush = (g, k, on) => { const l = (g.settings.hush || []).filter((x) => x !== k); g.settings.hush = on ? [...l, k] : l; g.saveSettings(); };

/** An address of the browser's own settings. No page may open one, so it is there to be copied. */
function address(url) {
  const a = h('code', {}, url), b = h('button', { type: 'button', onclick: async () => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(a); s.removeAllRanges(); s.addRange(r); /* marked as well, in case the clipboard is closed to us */ try { await navigator.clipboard.writeText(url); b.textContent = t('gpu.copied'); setTimeout(() => { b.textContent = t('gpu.copy'); }, 1800); } catch { /* he copies it himself */ } } }, t('gpu.copy'));
  return h('span', { class: 'addr' }, a, b);
}
const AT = { chrome: 'chrome://settings/system', edge: 'edge://settings/system', firefox: 'about:preferences' };
/** How graphics acceleration is turned on in this browser. */
function turnOn() {
  const b = browserOf(UA), steps = !b ? ['gpu.other', 'gpu.end'] : b === 'firefox' ? ['gpu.addr', 'gpu.firefox', 'gpu.end'] : ['gpu.addr', `gpu.${b}`, 'gpu.chrome.end'];
  return [h('ol', {}, steps.map((k) => h('li', {}, t(k), k === 'gpu.addr' ? address(AT[b]) : null))), h('p', { class: 'small' }, t('gpu.still'))];
}
const change = () => h('ol', {}, ['gpu.win1', 'gpu.win2', 'gpu.win3', 'gpu.end'].map((k) => h('li', {}, t(k))));

/** The page with the steps. `acts`: its buttons, or the one that closes it. */
function guide(ui, k, acts = null) {
  const g = ui.g, box = h('input', { type: 'checkbox', checked: hushed(g, k), onchange: () => hush(g, k, box.checked), onkeydown: (e) => { if (e.key === 'Escape') m.close(); } }), no = h('label', { class: 'hush' }, box, t('gpu.hush')), none = k === 'none';
  const m = ui.box(t(none ? 'gpu.none' : 'gpu.card'), h('p', {}, t(none ? 'gpu.none.d' : 'gpu.card.d', { n: g.chip.name })), ...(none ? turnOn() : [change()]), no, ...(acts ? [acts] : [])); m.classList.add('gpu'); return m;
}

/** On the title. Without any graphics chip the page opens by itself, once in a visit; about a better card there is only a small card in the corner. */
export function remind(ui) {
  const g = ui.g, k = case_(g); if (!k || hushed(g, k)) return;
  if (k === 'none') { if (g.reminded) return; g.reminded = true; guide(ui, k, [[t('gpu.play'), null, true]]); return; }
  const c = h('aside', { class: 'gpu-card' }, h('b', {}, t('gpu.part')), h('p', {}, t('gpu.part.d', { n: g.chip.name })), h('div', {}, h('button', { onclick: () => { g.sound.start(); g.sound.ui('click'); guide(ui, k).addEventListener('change', () => { c.hidden = hushed(g, k); }); } }, t('gpu.how')), h('button', { onclick: () => { g.sound.start(); g.sound.ui('click'); hush(g, k, true); c.remove(); } }, t('gpu.hush')))); ui.page.append(c);
}
/** In the settings: the way back to the same page, also for those who did not want to be reminded. */
export function offer(ui) { const k = case_(ui.g); return k ? h('button', { class: 'gpu-how', onclick: () => guide(ui, k) }, t(k === 'none' ? 'gpu.how.none' : 'gpu.card')) : null; }

/** The browser knows WebGL 2 but gave no canvas for it: the loading page `b` makes way for the steps. Chrome does this on a Mac and on Linux when graphics acceleration is off, for it no longer lets the processor draw. */
export function noway(b) {
  b.className = 'full modal gpu noway'; b.replaceChildren(h('div', { class: 'box', role: 'alert' }, h('h2', {}, t('gpu.fail')), h('p', {}, t('gpu.fail.d')), ...turnOn(), h('div', { class: 'acts' }, h('button', { class: 'btn hot', onclick: () => location.reload() }, t('gpu.retry')))));
}
