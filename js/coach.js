// The first night of a campaign, with a sergeant beside you if you want him: he asks first. One lesson at a time: he says why, the card says how,
// a golden ring shows where, and the lesson is over when it has been done, not when it has been read. While he asks and teaches, the minute of preparation waits.
import { t, lang, pick, STORY } from './i18n.js';
import { h } from './ui.js';
import { UNITS, STRUCTS, SUPPORT } from './sim/data.js';
import { HQ } from './sim/map.js';
import { canPlay } from './sim/hero.js';
import { armNow } from './sim/soldiers.js';
import { clamp } from './sim/util.js';

/** Where the first works go: on the edge of the bluff, before the men who are already there. */
const PLOTS = { bags: [-76, 10], nest: [-76, -18], searchlight: [-78, -34] };
/** Where he stands when he meets the new lieutenant: in the light of the lamp before the command post. And which of his sentences (STORY.ask) is for a no. */
const MEET = { x: HQ.x + 14, z: 8, yaw: Math.PI / 2 }, BYE = 3;
const HIRES = 4, SHOTS = 5, TAB = { men: 1, works: 2, help: 3 };

/** Buying something from a card: first its tab, then the card, then the place. Tells the step what to say and where to point. */
const buy = (tab, k, use) => (c) => {
  const g = c.g, u = g.ui, H = u.hud; if (g.settings.shopDown) return { say: 'fold', ring: H.shop.querySelector('.fold') };
  if (use && (g.placing?.k === k || g.calling === k)) return use(c); if (u.tab !== tab) return { say: 'tab', o: { t: t(`tab.${tab}`) }, ring: H.shop.querySelector(`.tabs button:nth-child(${TAB[tab]})`) };
  return { say: use ? 'pick' : c.step.id, o: { t: t(`${{ men: 'u', works: 's', help: 'c' }[tab]}.${k}`), n: HIRES, a: clamp(c.count, 0, HIRES) }, ring: H.cards.find((q) => q.k === k) };
};
/** A work to be put on the field, `k`, near a marked spot. */
const work = (id, k) => ({ id, phase: 'prep', start(c) { const [x, z] = c.spot = c.plot(k); c.base = c.works(k); c.view(x + (innerHeight < 520 ? -16 : 4), z, c.small ? 95 : 80); /* on a phone held sideways the buttons lie over the middle */ }, now: buy('works', k, (c) => ({ say: id, at: { x: c.spot[0], z: c.spot[1], r: 3.4 }, ring: c.small && c.g.placing?.at && !c.g.placing.why && Math.hypot(c.g.placing.at.x - c.spot[0], c.g.placing.at.z - c.spot[1]) < 5 ? c.g.ui.hud.hint.querySelector('.go') : null })), done: (c) => c.works(k) > c.base, broke: (c) => c.works(k) <= c.base && c.g.sim.gold < STRUCTS[k].gold, end: (c) => c.g._cancel() });

const LESSONS = [
  { id: 'hq', phase: 'prep', read: 1, start: (c) => c.view(HQ.x + 24, 0, 90), now: (c) => ({ say: 'hq', ring: c.g.ui.hud.hq }) },
  { id: 'sea', phase: 'prep', read: 1, start: (c) => c.view(-14, 0, 180), now: (c) => ({ say: 'sea', ring: c.g.ui.hud.ready.querySelector('b') }) },
  { id: 'move', phase: 'prep', start(c) { c.from = [c.g.rig.tx, c.g.rig.tz]; c.g.rig.tdist = Math.min(c.g.rig.tdist, 130); }, now: () => ({ say: 'move' }), done: (c) => Math.hypot(c.g.rig.tx - c.from[0], c.g.rig.tz - c.from[1]) > 28 },
  { id: 'zoom', phase: 'prep', start(c) { c.view(-92, 2, 110); c.far = 110; }, now: () => ({ say: 'zoom' }), done: (c) => { const d = c.g.rig.tdist; c.far = Math.max(c.far, d); return d < c.far * 0.6; } },
  { id: 'turn', phase: 'prep', start(c) { c.from = c.g.rig.tyaw; }, now: () => ({ say: 'turn' }), done: (c) => Math.abs(c.g.rig.tyaw - c.from) > 0.5 },
  { id: 'hire', phase: 'prep', start(c) { c.base = c.g.sim.men(); c.view(HQ.x + 34, 0, 80); }, now: buy('men', 'rifle'), get: (c) => c.g.sim.men() - c.base, done: (c) => c.count >= HIRES, broke: (c) => c.g.sim.gold < UNITS.rifle.gold },
  work('bags', 'bags'), work('nest', 'nest'), work('light', 'searchlight'),
  { id: 'build', phase: 'prep', start(c) { c.g.drop(); c.jobs = c.g.sim.structs.filter((s) => s.built < 1); c.view(-84, -8, 90); }, now: (c) => ({ say: 'build', o: { a: c.jobs.filter((s) => s.built >= 1).length, b: c.jobs.length }, ring: c.g.speed > 1 ? null : c.g.ui.hud.speed }), done: (c) => c.jobs.every((s) => s.built >= 1 || s.dead) },
  { id: 'order', phase: 'prep', start(c) { c.g.speed = 1; c.sent = false; c.g.drop(); const m = c.idle(); c.view(m.x + 6, m.z, 42); c.who = m; },
    now(c) { const g = c.g, n = g.sel.men.length; if (g.sim.soldiers.some((m) => m.order)) c.sent = true; if (c.sent) return { say: 'free', ring: g.ui.hud.sel.querySelector('.fr') }; return n ? { say: 'send' } : { say: 'order', at: { x: c.who.x, z: c.who.z, r: 1.4 } }; }, done: (c) => c.sent && (!c.g.sel.men.length || !c.g.sel.men.some((m) => m.order)) },
  { id: 'ammo', phase: 'prep', read: 1, start(c) { c.g.drop(); const d = c.g.sim.structs.find((s) => s.k === 'dump') || c.g.sim.hq; c.at0 = { x: d.x, z: d.z, r: 4 }; c.view(d.x + 6, d.z, 60); }, now: (c) => ({ say: 'ammo', at: c.at0 }) },
  { id: 'start', phase: 'prep', start(c) { c.g.drop(); c.g.speed = 1; c.view(-60, 0, 130); }, now: (c) => ({ say: 'start', ring: c.g.ui.hud.ready.querySelector('button') }), done: () => false },
  { id: 'come', phase: 'night', read: 16, start: (c) => c.view(-35, 0, 150), now: (c) => ({ say: 'come', ring: c.g.ui.hud.bar.querySelector('.when') }) },
  { id: 'flare', phase: 'night', when: (c) => c.ashore().length > 7, start(c) { const m = c.herd(); c.view(m.x - 12, m.z, 110); c.fired = c.g.sim.flares.length; }, now: buy('help', 'flare', (c) => ({ say: 'flare', at: { ...c.herd(), r: SUPPORT.flare.r * 0.3 } })), done: (c) => c.g.sim.flares.length > c.fired, broke: (c) => c.g.sim.gold < SUPPORT.flare.gold, end: (c) => c.g._cancel() },
  { id: 'hero', phase: 'night', when: (c) => c.ashore().length > 3, start(c) { c.g.drop(); const m = c.shooter(); c.who = m; if (m) c.view(m.x + 4, m.z, 38); }, now(c) { const m = c.who && !c.who.dead && !c.who.inside ? c.who : c.who = c.shooter(), one = c.g.sel.men.find(canPlay); return one ? { say: 'become', ring: c.g.ui.hud.sel.querySelector('.hot') } : { say: 'hero', at: m ? { x: m.x, z: m.z, r: 1.4, y: m.y } : null }; }, done: (c) => !!c.g.sim.hero },
  { id: 'shoot', phase: 'night', start(c) { c.n = 0; c.arm = null; }, get(c) { const m = c.g.sim.hero, a = m && armNow(c.g.sim, m); if (a) { if (a === c.arm && a.mag < c.mag) c.n += c.mag - a.mag; c.arm = a; c.mag = a.mag; } return c.n; }, now: (c) => ({ say: 'shoot', o: { a: Math.min(SHOTS, Math.floor(c.count)), n: SHOTS } }), done: (c) => c.count >= SHOTS || !c.g.sim.hero },
  { id: 'leave', phase: 'night', now: (c) => ({ say: 'leave', ring: c.small ? c.g.ui.he?.el.querySelector('.exit') : null }), done: (c) => !c.g.sim.hero },
  { id: 'hold', phase: 'night', read: 16, now: (c) => ({ say: 'hold', ring: c.g.ui.hud.gold.parentElement }) },
  { id: 'dawn', phase: 'dawn', read: 16, start: (c) => { if (!c.g.sim.hero) c.view(-40, 0, 150); }, now: () => ({ say: 'dawn' }) },
  { id: 'rest', phase: 'won', line: 21, read: 1, when: (c) => !!c.page(), now: (c) => ({ say: 'rest', ring: c.page()?.querySelector('footer .hot') }) },
  { id: 'up', phase: 'shop', line: 20, when: (c) => !!c.page(), start(c) { c.had = c.g.sim.merit; }, now: (c) => ({ say: 'up', ring: c.page()?.querySelector('.up:not(.no):not(.max)') }), done: (c) => c.g.sim.merit < c.had, broke: (c) => !c.page()?.querySelector('.up:not(.no):not(.max)') },
];
/** 'won' is the report of the morning after, 'shop' the upgrades on the next evening. On the page about the monsters in between he says nothing. */
const ORDER = ['prep', 'night', 'dawn', 'won', 'shop'];

export class Coach {
  static LESSONS = LESSONS;
  /** `then` is told the answer: whether he teaches tonight. */
  constructor(game, then) {
    this.g = game; this.then = then; this.i = -1; this.small = document.body.classList.contains('touch'); this.wait = 0; this.at = null; this.said = -1;
    this.ringEl = h('div', { class: 'spot', hidden: true }); this.name = h('b'); this.num = h('span', { class: 'num' }); this.skip = h('button', { class: 'skip', onclick: () => this.off() }); this.q = h('p', { class: 'q' }); this.how = h('p', { class: 'how' }); this.go = h('button', { class: 'go', onclick: () => this.next() }); this.bar = h('i');
    this.el = h('aside', { class: 'coach', hidden: true, 'aria-live': 'polite' }, h('div', { class: 'top' }, this.name, this.num, this.skip), this.q, this.how, h('div', { class: 'foot' }, h('div', { class: 'way' }, this.bar), this.go)); this.key = (e) => { if (e.code === 'Enter' && !this.el.hidden && this.step?.read && !this.g.ui.modal && e.target.tagName !== 'BUTTON') this.next(); }; addEventListener('keydown', this.key); game.sim.hold = true; this.ask();
  }
  /** The player is a young lieutenant who has just been posted here, and the sergeant meets him before the command post: a welcome first, then whether he should
   *  show him round. Nothing else can be pressed until he has his answer. Esc is a no. */
  ask() {
    const g = this.g, u = g.ui, say = (yes) => { this._met(); if (yes) this.next(); else { this.off(); g.sound.tell(lang(), 'ask', BYE, 0.1); u.say(`${t('tut.who')}: ${pick(STORY.ask[BYE])}`, '', 0); } this.then?.(yes); }, yes = u.btn(t('ask.yes'), () => say(true), true);
    this.words = STORY.ask.slice(0, BYE).map((l, i) => h(i < BYE - 1 ? 'p' : 'h2', { class: 'say' }, pick(l))); this.line = -1; this.rest = 0.5; this.metT = 0; u.hud.el.hidden = true; g.battle.guest = { k: 'weber', shade: 0, flash: 0, ...MEET };
    const m = this.sheet = u.modal = h('div', { class: 'full modal ask' }, h('div', { class: 'box', role: 'dialog', 'aria-label': t('tut.who') }, h('b', {}, t('tut.who')), this.words, h('div', { class: 'acts' }, yes, u.btn(t('ask.no'), () => say(false))), h('small', {}, t('ask.d', { n: LESSONS.length })))); m.close = () => say(false); u.root.append(m); setTimeout(() => yes.focus()); /* once the press that opened the field is over: the interface lets go of whatever was pressed */ this._meet(0);
  }
  /** While he waits for the answer: he says one sentence after the other, and the camera stands before him like the man he is talking to. */
  _meet(dt) {
    const g = this.g, r = g.rig, wide = innerWidth > innerHeight; this.metT += dt; this.rest -= dt; if (this.rest <= 0 && this.line < BYE - 1) { const i = ++this.line, l = pick(STORY.ask[i]); this.words[i].classList.add('on'); g.sound.tell(lang(), 'ask', i, 0.1); this.rest = (g.sound.canTell(lang(), 'ask', i) ? g.sound.length(lang(), 'ask', i) : l.length / 17) + 0.5; }
    const d = (wide ? 3 : 3.5) + 0.5 * Math.exp(-this.metT / 5), c = MEET.yaw + Math.PI + 0.12, half = d * 0.364, side = wide ? half * (innerWidth / innerHeight) * 0.5 : 0; /* he stands on the left of a wide screen and in the upper half of a tall one, the words take the rest */
    g.battle.guest.yaw = Math.atan2(-Math.cos(c) * side - Math.sin(c) * d, Math.sin(c) * side - Math.cos(c) * d); /* he looks at whom he talks to */
    r.free = true; r.tilt = 0.03; r.yaw = r.tyaw = c; r.dist = r.tdist = d; r.x = r.tx = MEET.x - Math.cos(c) * side; r.z = r.tz = MEET.z + Math.sin(c) * side; r.lift = g.sim.map.height(MEET.x, MEET.z) + (wide ? 1.38 : 1.92 - half * 0.86);
  }
  /** He has his answer, and the player sees the whole field again. */
  _met() { if (!this.sheet) return; const g = this.g, r = g.rig; this.sheet.remove(); this.sheet = null; g.ui.modal = null; g.battle.guest = null; if (g.ui.hud) g.ui.hud.el.hidden = false; r.free = false; r.tilt = null; r.lift = 0; g.lookAt(-70, 0, 120, true); }
  get phase() { const g = this.g; return g.mode === 'play' ? g.sim.phase : g.ui.page?.classList.contains('armoury') ? 'shop' : g.mode; }
  page() { const p = this.g.ui.page; return this.g.mode !== 'play' && p?.classList.contains('after') ? p : null; }
  /** The camera glides to what the lesson is about, and looks out to sea again, however he had turned it. */
  view(x, z, d) { const r = this.g.rig; this.g.lookAt(x, z, d); r.tyaw = Math.PI / 2 + Math.round((r.tyaw - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI; r.tlean = 0; }
  works(k) { return this.g.sim.structs.filter((s) => s.k === k).length; }
  /** The marked spot, or the nearest one to it that is free. */
  plot(k) { const [x, z] = PLOTS[k], S = this.g.sim; for (let r = 0; r < 26; r += 3) for (let a = 0; a < (r ? 10 : 1); a++) { const px = x + Math.cos(a * 0.628) * r, pz = z + Math.sin(a * 0.628) * r; if (!S.canPlace(k, px, pz) || S.gold < STRUCTS[k].gold) return [px, pz]; } return [x, z]; }
  /** A rifleman out in the open near the line, best of all one who already sees something to shoot at. */
  shooter() { const r = { x: -84, z: 0 }, far = (m) => Math.hypot(m.x - r.x, m.z - r.z) - (m.target && !m.target.dead ? 60 : 0); return this.g.sim.soldiers.filter((m) => canPlay(m) && m.k === 'rifle' && !m.inside && !m.room).sort((a, b) => far(a) - far(b))[0] || null; }
  idle() { return this.shooter() || this.g.sim.soldiers[0] || { x: -90, z: 0 }; }
  ashore() { return this.g.sim.monsters.filter((m) => !m.dead && m.y > 0.1 && !m.under); }
  /** The middle of the crowd round the creature that has come furthest. */
  herd() { const L = this.ashore(); if (!L.length) return this.lastHerd || { x: -5, z: 0 }; const f = L.reduce((a, b) => (b.x < a.x ? b : a)), N = L.filter((m) => Math.hypot(m.x - f.x, m.z - f.z) < 26), q = { x: 0, z: 0 }; for (const m of N) { q.x += m.x / N.length; q.z += m.z / N.length; } const o = this.lastHerd; return this.lastHerd = o && Math.hypot(o.x - q.x, o.z - q.z) < 40 ? { x: o.x + (q.x - o.x) * 0.05, z: o.z + (q.z - o.z) * 0.05 } : q; }
  next() { this.i++; this.ok = 0; this.t = 0; this.live = false; this.step = LESSONS[this.i]; if (!this.step) return this.off(); if (this.step.phase !== 'prep') this.free(); }
  /** The minute runs again. On the evening before the next night it waits for the player, not for the sergeant. */
  free() { if (this.g.mode === 'play') this.g.sim.hold = false; }
  /** The end of it: by itself, or because he would rather find out alone. */
  off() { this._met(); this.free(); removeEventListener('keydown', this.key); this.el.remove(); this.ringEl.remove(); this.g.ui.root.classList.remove('coached'); this.at = null; if (this.g.coach === this) this.g.coach = null; if (this.said === this.i) this.g.sound.quiet(); }

  /** Every frame: is the lesson done, what does the card say, and where is the ring. */
  frame(dt) {
    if (this.sheet) return this._meet(dt); const g = this.g, P = ORDER.indexOf(this.phase); if (P < 0) return this.hide(); while (this.step && ORDER.indexOf(this.step.phase) < P) this.next(); const s = this.step; if (!s) return;
    if (ORDER.indexOf(s.phase) > P || (!this.live && s.when && !s.when(this))) return this.hide(); if (this.ok > 0) { this.ok -= dt; if (this.ok <= 0) { this.next(); return this.frame(0); } return this.place(this.shown0 || {}); }
    if (!this.live) { this.live = true; this.t = 0; this.count = 0; s.start?.(this); } this.t += g.paused && g.mode === 'play' ? 0 : dt; this.count = s.get ? s.get(this) : 0;
    if (this.said !== this.i) { this.said = this.i; g.sound.tell(lang(), 'tut', s.line ?? this.i, 0.25); }
    if (!s.read && s.done(this)) { s.end?.(this); this.ok = s.id === 'shoot' && !g.sim.hero ? 0.01 : 0.9; g.sound.ui('learn'); this.el.classList.add('ok'); this.at = null; this.ringEl.hidden = true; return; } if (s.broke?.(this) || (s.read > 1 && this.t > s.read)) { this.next(); return; }
    const n = this.shown0 = s.now(this); this.at = n.at || null; this.place(n);
  }
  hide() { if (!this.el.hidden) { this.el.hidden = true; this.ringEl.hidden = true; this.g.ui.root.classList.remove('coached'); } this.at = null; }
  /** Writes the card and puts the ring where it belongs. */
  place(n) {
    const g = this.g, u = g.ui, s = this.step, page = this.page(), home = page || u.root; if (this.ringEl.parentElement !== u.root) u.root.append(this.ringEl); if (this.el.parentElement !== home) { if (page) page.querySelector('header').after(this.el); else home.append(this.el); }
    const k = `tut.${n.say}`, touch = this.small && t(`${k}.t`) !== `${k}.t` ? `${k}.t` : k, key = `${this.i}${touch}${JSON.stringify(n.o || 0)}${lang()}${this.ok > 0}`; if (this.keyed !== key) {
      this.keyed = key; this.el.classList.toggle('ok', this.ok > 0); this.name.textContent = t('tut.who'); this.num.textContent = `${this.i + 1}/${LESSONS.length}`; this.skip.textContent = t('tut.skip'); this.q.textContent = STORY.tut[s.line ?? this.i][lang() === 'vi' ? 0 : 1]; this.how.textContent = t(touch, n.o); this.go.textContent = t(s.read ? 'tut.next' : 'tut.pass'); this.go.classList.toggle('hot', !!s.read); this.bar.style.width = `${((this.i + (this.ok > 0 ? 1 : 0)) / LESSONS.length) * 100}%`; }
    if (this.el.hidden) { this.el.hidden = false; u.root.classList.add('coached'); } const H = this.el.offsetHeight; if (H !== this.h) { this.h = H; u.root.style.setProperty('--coach', `${H}px`); }
    const R = !page && u.hud?.ready, low = innerWidth <= 860 && innerHeight > 520, top = low ? `${R && !R.hidden && !g.sim.hero ? Math.round(R.getBoundingClientRect().bottom + 6) : 82}px` : ''; if (this.top !== top) { this.top = top; this.el.style.top = top; u.root.style.setProperty('--ctop', top || '84px'); } // on a phone it hangs under the button that starts the night
    const e = this.ok > 0 || u.modal ? null : n.ring; if (e !== this.ringAt) { this.ringAt = e; if (e?.closest?.('.cards, .after')) e.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    const r = e?.isConnected ? e.getBoundingClientRect() : null; this.ringEl.hidden = !r || r.width < 2; if (r && r.width >= 2) { const w = 5, b = `translate(${Math.round(r.left - w)}px,${Math.round(r.top - w)}px)`, z = `${Math.round(r.width + w * 2)}px ${Math.round(r.height + w * 2)}px`; if (this.box !== b + z) { this.box = b + z; const [W, Hh] = z.split(' '); Object.assign(this.ringEl.style, { transform: b, width: W, height: Hh }); } }
  }
}
