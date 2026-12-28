// Interface: the four views of the room, conversations, the notebook, the ending.
import { Game, DOOR_PATIENCE, PHONE_PATIENCE } from './game.js';
import { team } from './crew.js';
import * as S from './sim.js';
import { CAST, byKey } from './cast.js';
import { FACTS, NEWS } from './events.js';
import { L, T, getLang, setLang, PROLOGUE, FATE, ENDINGS } from './i18n.js';
import * as A from './audio.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VIEWS = ['window', 'desk', 'tv', 'door']; // turning right walks this list
const MIN_PER_SEC = 1 / 4; // one night is thirty-two minutes at normal speed, not counting conversations
const VY = { name: ['Vy', 'Vy'], role: ['Cô bé tầng 8, tòa đối diện', 'The girl from floor 8, opposite tower'] };
const FOCUS = { desk: 0.72, tv: 0.66, door: 0.44 }; // what must stay in frame on a narrow screen
const HEADS = { na: [55.6, 7.6], sau: [53.6, 7.8], phong: [52.2, 10.3] }; // top of the head, in percent of the seat
const SEATS = { na: [755, 325, 320, 395], sau: [244, 273, 211, 385], phong: [435, 410, 250, 292] }; // where guests sit in assets/rooms/tv.jpg: x, y, w, h
const TV_BOX = { left: 700, top: 291, width: 174, height: 127 }; // the screen in assets/rooms/tv.jpg
const I = {
  l: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>', play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M6 4h11a2 2 0 012 2v14H8a2 2 0 01-2-2zM10 8h5M10 12h5"/></svg>',
  snd: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 010 6"/></svg>', mute: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4"/></svg>',
};

let game = null, tower = null, mode = 'load', view = 0, speed = 1, paused = false, book = false, peep = false, scene = 0;
let aired = null; // {news, until}: a bulletin that stays readable for a while after it ends
let storyT = 0; // seconds into the scene at the entrance
let last = 0, hudKey = null, layerKey = null, heartAt = 0, groanAt = 0, ringAt = 0, bashAt = 0, demo = null;
const tips = new Set();
const portraits = {};

const img = (key, state = 'ok') => `assets/portraits/${key}${state === 'ok' ? '' : `-${state}`}.jpg`;
const dark = (src) => src === 'door' && game && !game.power; // no light in the corridor: only a shape
const face = (key, src) => {
  if (!key || key === 'vy') return null;
  if (dark(src)) return img(key, 'dark');
  if (src === 'room') return img(key, 'room');
  const p = game?.mine.people.concat(game.other.people).find((q) => q.key === key);
  return img(key, p && p.state === 'bitten' && !p.hidden && !byKey[key].unharmed ? 'bitten' : 'ok');
};
const dead = (key, src) => (dark(src) ? img('stranger', 'dark') : src === 'room' && key === 'phong' ? img('phong', 'room-zombie') : img(key && !byKey[key].unharmed ? key : 'stranger', 'zombie'));
const nameOf = (k) => L(k === 'vy' ? VY.name : byKey[k]?.name);
const roleOf = (k) => L(k === 'vy' ? VY.role : byKey[k]?.role);
const hhmm = (m) => { const v = Math.floor(m); return `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const floorName = (f) => (f === 0 ? T('ground') : f);

function toast(text, cls = '', ms = 3600) {
  const box = $('#toasts'), d = document.createElement('div');
  d.className = `toast ${cls}`; d.textContent = text; box.append(d);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => d.remove(), ms);
}
function tip(k) { if (!tips.has(k)) { tips.add(k); toast(T(k), '', 6500); } }

// ------------------------------------------------------------------- views
function showView(dir = 0) {
  const v = VIEWS[view], room = $('#room');
  tower.binoculars = false; peep = false; aired = null; $('#folk').innerHTML = '';
  $('#frame').classList.toggle('off', v !== 'window');
  if (v === 'window') { room.classList.remove('on'); } else {
    room.className = dir ? (dir > 0 ? 'turnL' : 'turnR') : '';
    room.style.backgroundPosition = `${focus(v) * 100}% 50%`;
    room.style.backgroundImage = `url(assets/rooms/${v}.jpg)`;
    room.innerHTML = v === 'tv' ? `<div class="tv"><i></i><b></b></div>${game && mode !== 'story' ? game.guests().filter((k) => SEATS[k]).map((k) => `<img class="guest" data-k="${k}" src="assets/rooms/guest-${k}.webp" alt="">`).join('') : ''}` : '';
    void room.offsetWidth;
    room.className = `on${game && !game.power ? ' dark' : ''}`;
    placeTv();
  }
  hudKey = layerKey = null;
}
/** Which part of a painted view stays in frame. A phone follows the guest who is talking or came in last. */
function focus(v) {
  const g = v === 'tv' && game && mode !== 'story' && (SEATS[game.room?.who] ?? SEATS[game.talk?.src === 'room' ? game.talk.who : game.guests().at(-1)]);
  const s = Math.max(innerWidth / 1216, innerHeight / 704), spare = 1216 * s - innerWidth;
  return g && spare > 500 * s ? Math.max(0, Math.min(1, ((g[0] + g[2] / 2) * s - innerWidth / 2) / spare)) : FOCUS[v];
}
function placeTv() { // keep the screen glued to the painted television under background-size: cover
  const el = $('#room .tv'); if (!el) return;
  const s = Math.max(innerWidth / 1216, innerHeight / 704), ox = (innerWidth - 1216 * s) * focus('tv'), oy = (innerHeight - 704 * s) / 2;
  Object.assign(el.style, { left: `${ox + TV_BOX.left * s}px`, top: `${oy + TV_BOX.top * s}px`, width: `${TV_BOX.width * s}px`, height: `${TV_BOX.height * s}px` });
  for (const g of document.querySelectorAll('.guest, .wants')) { const [x, y, w, h] = SEATS[g.dataset.k]; Object.assign(g.style, { left: `${ox + x * s}px`, top: `${oy + y * s}px`, width: `${w * s}px`, height: `${h * s}px` }); }
}
function turn(d) {
  if (mode !== 'play' || paused || game.talk || book) return;
  if (game.action) game.cancelAction();
  view = (view + d + 4) % 4; tips.add('tip_turn'); A.play('tick'); $('#toasts').innerHTML = ''; showView(d);
}

// ------------------------------------------------------------- HUD, buttons
const pan = (at) => { const i = VIEWS.indexOf(at), d = (i - view + 4) % 4; return d === 1 ? 0.8 : d === 3 ? -0.8 : 0; };

const onAir = (a) => (game.now - a.start) / (a.end - a.start); // how far into a bulletin, 0 to 1
const AFTER = 14000;
function hud() {
  const g = game, a = g.action, v = VIEWS[view];
  const left = VIEWS[(view + 3) % 4], right = VIEWS[(view + 1) % 4], back = VIEWS[(view + 2) % 4];
  const alert = (n) => (n === 'door' && g.door) || (n === 'desk' && g.phone) || (n === 'tv' && g.room);
  const key = [mode, getLang(), v, speed, paused, book, peep, A.isMuted(), !!g.door, !!g.phone, g.room?.who, g.guests().join('+'), !!g.talk, a?.type, tower.binoculars, g.power, g.canCall(), g.canOrder(), g.canReinforce(), !!g.bulletin(), g.reinforced, aired?.news.fact, a?.type === 'news' && onAir(a) > 0.4].join();
  if (key !== hudKey) {
    hudKey = key;
    $('#hud').innerHTML = `<div class="clock" id="clk"></div><div class="night"><i id="bar"></i></div><div class="sp"></div>
      <div class="seg"><button class="btn ${paused ? 'on' : ''}" data-a="pause" aria-label="${T('pause')}" title="${T('pause')} (Space)">${paused ? I.play : I.pause}</button>${[1, 2, 4].map((n) => `<button class="btn ${!paused && speed === n ? 'on' : ''}" data-a="speed" data-n="${n}">${n}×</button>`).join('')}</div>
      <button class="btn" data-a="book" title="N">${I.book}<span class="lbl">${T('notebook')}</span></button>
      <button class="btn" data-a="mute" aria-label="${T('sound')}" title="${T('sound')} (M)">${A.isMuted() ? I.mute : I.snd}</button>
      <button class="btn" data-a="lang">${getLang() === 'vi' ? 'EN' : 'VI'}</button>`;
    const busy = g.talk || peep;
    const arrow = (n, c, ic, label) => `<button class="turn ${c} ${alert(n) || (alert(back) && c === 'r') ? 'alert' : ''}" data-a="turn" data-n="${c === 'l' ? -1 : 1}" aria-label="${label}: ${T(`v_${n}`)}">${ic}<span>${T(`v_${n}`)}</span></button>`;
    $('#turns').innerHTML = busy ? '' : arrow(left, 'l', I.l, T('left')) + arrow(right, 'r', I.r, T('right'));
    const show = v === 'tv' && !busy ? (a?.type === 'news' ? a.news : aired?.news) : null;
    let h = '';
    if (!busy) {
      const b = (act, label, main, off) => `<button class="btn ${main ? 'main' : ''}" data-a="${act}" ${off ? 'disabled' : ''}>${label}</button>`;
      if (v === 'window') h = b('bino', T(tower.binoculars ? 'binoOff' : 'binoOn'), !tower.binoculars);
      if (v === 'desk') h = g.phone ? `<div class="wait"><i><b id="wait"></b></i></div>${b('answer', T('answer'), true)}` : b('callD', T(!g.friend() ? 'noFriend' : g.friend() === 'vy' ? 'callV' : 'callD'), false, !g.canCall());
      if (v === 'tv') h = (g.room && !SEATS[g.room.who] ? b('inside', T('hearNews'), true) : '') + (show ? `<div class="caption" aria-live="polite"><b>${T('tvTag')}</b><p id="said"></p></div>` : !g.bulletin() && g.power && g.newsSeen.size ? b('rerun', T('tvAgain')) : b('news', T(!g.power ? 'tvDead' : g.bulletin() ? 'tvOn' : 'tvWait'), !!g.bulletin() && !g.room, !g.bulletin()));
      if (v === 'door') {
        h = g.door ? `<div class="wait"><i><b id="wait"></b></i></div>${b('open', T('open'), true)}${b('peep', T('peep'))}` : b('callN', T(g.deputy() ? 'callN' : 'noNeighbour'), false, !g.canOrder());
        h += a?.type === 'reinforce' ? `<button class="btn" disabled>${T('reinforcing')}<i class="bar" id="act"></i></button>` : b('brace', T(g.reinforced >= 3 ? 'braced' : 'reinforce'), false, !g.canReinforce());
      }
    }
    $('#actions').innerHTML = h;
    // A guest who has something to say: three dots over their head, and you click the person.
    const asks = !busy && !paused && !book && v === 'tv' && SEATS[g.room?.who] ? g.room.who : null, label = asks && `${T('talkTo')} ${nameOf(asks)}`;
    $('#folk').innerHTML = asks ? `<button class="wants" data-a="inside" data-k="${asks}" aria-label="${label}" title="${label} (E)"><span class="dots" style="left:${HEADS[asks][0]}%;top:${HEADS[asks][1]}%"><i></i><i></i><i></i></span></button>` : '';
    for (const el of $('#room').querySelectorAll('.guest')) el.classList.toggle('asks', el.dataset.k === asks);
    if (asks) placeTv();
    const tv = $('#room .tv');
    if (tv) { // the newsreader first, then pictures of what they are talking about
      tv.classList.toggle('on', !!show); tv.lastChild.textContent = show ? T('tvTag') : '';
      tv.firstChild.style.backgroundImage = show ? `url(assets/news/${a?.type === 'news' && onAir(a) < 0.4 ? 'anchor' : show.pic}.jpg)` : '';
    }
    $('#tower').classList.toggle('drag', v === 'window' && tower.binoculars);
  }
  $('#frame').classList.toggle('off', v !== 'window' || tower.binoculars);
  $('#hud').classList.toggle('over', !!g.talk && !book && !paused);
  $('#clk').textContent = hhmm(g.now);
  $('#bar').style.width = `${(g.now - S.START) / (S.END - S.START) * 100}%`;
  const w = $('#wait'), who = v === 'door' ? g.door : g.phone;
  if (w && who) w.style.width = `${Math.max(0, (who.until - g.now) / (v === 'door' ? DOOR_PATIENCE : PHONE_PATIENCE)) * 100}%`;
  if (aired && performance.now() > aired.until) { aired = null; hudKey = ''; }
  const said = $('#said'), on = a?.type === 'news' ? a.news : aired?.news;
  if (said && on) { // the words appear as they are spoken; the rest is there but unseen, so nothing jumps
    const text = L(on.t), n = a?.type === 'news' ? text.lastIndexOf(' ', Math.ceil(text.length * Math.min(1, onAir(a) * 1.15 + 0.06))) : -1, cut = n < 0 || a?.type === 'news' && onAir(a) > 0.82 ? text.length : n;
    if (said.dataset.cut !== `${cut}${text.length}`) { said.dataset.cut = `${cut}${text.length}`; said.innerHTML = `${esc(text.slice(0, cut))}<span>${esc(text.slice(cut))}</span>`; }
  }
  if ($('#act') && a) $('#act').style.width = `${(g.now - a.start) / (a.end - a.start) * 100}%`;
}

// ------------------------------------------------------------------- layers
function setLayer(html, key) { if (key === layerKey) return; layerKey = key; const el = $('#layer'); el.innerHTML = html; el.classList.toggle('on', !!html); }

function layer() {
  if (mode !== 'play') return;
  if (paused) return setLayer(`<div class="veil"></div><div class="center"><div><h1 style="font-size:64px">${T('paused')}</h1><p style="margin:12px 0 22px">${T('pausedSub')}</p><button class="btn main" data-a="pause">${T('resume')}</button></div></div>`, `pause${getLang()}`);
  if (book) return setLayer(notebook(), `book${getLang()}${Math.floor(game.now / 5)}`);
  if (game.talk) return setLayer(talkHtml(), talkKey());
  if (peep) {
    const w = game.door, src = w && (w.who ? face(w.who, 'door') : dead(w.turned, 'door'));
    return setLayer(`<div class="peep"><div class="eye">${src ? `<img src="${src}" alt="${esc(w.who ? nameOf(w.who) : '???')}">` : ''}</div>${src ? '' : `<p>${T('nobody')}</p>`}<button class="btn" data-a="peep">${T('unpeep')}</button></div>`, `peep${w?.who}${!!w}${getLang()}${shade()}`);
  }
  return setLayer('', '');
}

const shade = () => (game.power ? '' : 'dark');
const talkKey = () => { const k = game.talk; return ['t', k.ev?.id, k.orders, k.who, k.stage, k.reports.length, k.picking, getLang(), k.reply?.[0]].join('|'); };
function talkHtml() {
  const g = game, k = g.talk;
  let who = k.who, body = '', foot = '';
  const choices = (rows) => `<div class="choices">${rows}</div>`;
  if (k.stage === 'report') {
    const r = k.reports[0]; if (k.src === 'door' && r.who && g.person(r.who) && !g.person(r.who).guest) who = r.who;
    body = `<p class="line ${r.ok ? 'good' : 'badn'}">${esc(L(r.text))}</p>`;
    foot = `<button class="btn main" data-a="next">${T('next')}</button>`;
  } else if (k.stage === 'ask') {
    const n = team(g.other).length, crew = k.src === 'phone' && k.who === 'duy' ? `<p class="crew">${n ? T('crew').replace('{n}', n) : T('crewNone')}</p>` : '';
    body = `<p class="line">${esc(k.orders ? T('whatNow') : L(k.ev.t))}</p>${crew}` + choices(k.choices.map((c, i) => {
      const off = !g.usable(c) || (c.pick && !g.candidates(c).length);
      const why = !g.usable(c) ? T(k.src === 'phone' && c.done ? 'atIt' :c.pick === 'aim' ? 'needGuns' : 'needMeds') : off ? T('nobodyFree') : '';
      return `<button class="choice" data-a="choose" data-n="${i}" ${off ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(L(c.l))}${why ? `<small>${why}</small>` : ''}</span></button>`;
    }).join(''));
    if (k.who) foot = `<button class="btn" data-a="hang">${T(k.orders ? 'endTalk' : 'leave')}</button>`;
  } else if (k.stage === 'pick') {
    const c = k.choices[k.picking];
    body = `<p class="line">${esc(L(c.l))} ${T('who')}</p>` + choices(g.candidates(c).map((key) => {
      const gos = g.gossipFor(key);
      return `<button class="choice actor" data-a="send" data-k="${key}"><img src="${face(key, k.src)}" alt=""><span><b>${esc(nameOf(key))}</b> <small style="display:inline">${esc(roleOf(key))}</small><q>${esc(L(g.hintFor(key, c)))}</q>${gos?.[0] ? `<span class="gos">${T('gossip')}: ${esc(L(gos))}</span>` : ''}</span></button>`;
    }).join(''));
    foot = `<button class="btn" data-a="back">${T('back')}</button>`;
  } else {
    body = `<p class="line">${esc(L(k.reply))}</p>`;
    foot = `<button class="btn main" data-a="next">${T('next')}</button>`;
  }
  const p = g.person(who), src = who ? face(who, k.src) : k.turned || !k.reports.length ? dead(k.turned, k.src) : null, dim = dark(k.src);
  const pic = src ? `<img src="${src}" alt="${esc(nameOf(who))}">` : `<img src="assets/rooms/${k.src === 'room' ? 'tv' : 'desk'}.jpg" alt="">`;
  return `<div class="talk ${p?.state === 'bitten' && !p.hidden && !dim ? 'sick' : ''} ${k.src === 'room' ? 'inside' : ''}"><div class="pic">${pic}</div><div class="body"><h2>${who ? esc(nameOf(who)) : k.turned && !dim ? esc(nameOf(k.turned)) : k.src === 'room' ? T('myRoom') : '???'}</h2><p class="role">${dim && who ? T('byVoice') : who ? esc(k.src === 'room' ? T('inRoom') : roleOf(who)) : '&nbsp;'}</p>${body}<div class="foot">${foot}</div></div></div>`;
}

function notebook() {
  const g = game;
  const map = (id) => [...Array(S.FLOORS).keys()].reverse().map((f) => {
    const n = g.notes[id][f];
    if (!n) return `<div class="fl old"><b>${floorName(f)}</b><span>${T('nb_never')}</span><time></time></div>`;
    const age = Math.round(g.now - n.at), bits = [`${n.people} ${T('nb_people')}`];
    if (n.zombies) bits.push(`<span class="z">${n.zombies} ${T('nb_dead')}${n.mutant ? `, ${T('nb_mut')}` : ''}</span>`);
    if (n.barrier) bits.push(`<span class="w">${T(`nb_w${n.barrier}`)}</span>`);
    return `<div class="fl ${age > 60 ? 'old' : ''} ${n.zombies ? 'hot' : ''}"><b>${floorName(f)}</b><span>${bits.join(', ')}</span><time>${age} ${T('ago')}</time></div>`;
  }).join('');
  const s = g.mine.supplies, food = s < 12 ? 'f0' : s < 32 ? 'f1' : s < 60 ? 'f2' : 'f3';
  const jobs = g.tasks.map((t) => `<li>${hhmm(t.start)} ${esc(L(t.ch.l))}${t.ch.pick ? ` (${esc(nameOf(t.who))})` : ''}</li>`).join('');
  return `<div class="veil" data-a="book"></div><div class="book"><div class="top"><h2>${T('notebook')}</h2><button class="btn" data-a="book">${T('close')}</button></div>
    <div class="maps"><div><h3>${T('nb_mine')}</h3>${map('mine')}</div><div><h3>${T('nb_other')}</h3>${map('other')}</div></div>
    <div class="maps"><div><h3>${T('nb_jobs')}</h3>${jobs ? `<ul>${jobs}</ul>` : T('nb_noJobs')}<h3>${T('nb_stock')}</h3>${T('nb_food')}: ${T(food)}<br>${T('nb_meds')}: ${g.mine.meds || T('none')}<br>${T('nb_guns')}: ${g.mine.guns || T('none')}</div>
    <div><h3>${T('nb_facts')}</h3>${g.facts.size ? `<ul>${[...g.facts].map((k) => `<li>${esc(L(FACTS[k]))}</li>`).join('')}</ul>` : T('nb_none')}</div></div></div>`;
}

// ------------------------------------------------------------ title, prologue
function title() {
  mode = 'title'; view = 0; showView(); $('#hud').innerHTML = $('#turns').innerHTML = $('#actions').innerHTML = '';
  setLayer(`<div class="title"><div class="in"><h1>${T('title')}</h1><p>${T('tagline')}</p><div class="row"><button class="btn main" data-a="start">${T('start')}</button><button class="btn" data-a="lang">${getLang() === 'vi' ? 'English' : 'Tiếng Việt'}</button></div><small>${T('headphones')}</small></div></div>`, `title${getLang()}`);
}
function prologue() {
  mode = 'story';
  const s = PROLOGUE[scene]; view = VIEWS.indexOf(s.bg); showView();
  tower.binoculars = !!s.zoom; if (s.zoom) $('#frame').classList.add('off'); if (s.zoom) { tower.look.x = 715; tower.look.y = 835; storyT = 0; }
  if (s.zoom) { // what you hear through the glass, in step with js/intro.js
    A.play('groan'); const here = scene; for (const [at, name] of [[5.3, 'bash'], [6.2, 'bash'], [7.2, 'bash'], [8.6, 'groan'], [11.4, 'bash']]) setTimeout(() => { if (mode === 'story' && scene === here) A.play(name); }, at * 1000);
  }
  if (s.ring) A.play('ring'); if (s.bg === 'door') { A.play('bash', -0.4); setTimeout(() => A.play('bash', 0.4), 500); }
  const tv = $('#room .tv'); if (tv && s.on) { tv.classList.add('on'); tv.lastChild.textContent = L(['ĐẠI DỊCH TOÀN CẦU', 'GLOBAL PANDEMIC']); }
  setLayer(`<div class="story ${s.zoom ? 'watch' : ''}">${s.choice ? '' : `<button class="btn skip" data-a="skip">${T('skip')}</button>`}<div class="in"><span class="clock">${s.clock}</span>${s.who ? `<div class="who"><img src="${img(s.who)}" alt=""><h2>${nameOf(s.who)}</h2></div>` : ''}<p>${esc(L(s.t))}</p>
    ${s.choice ? `<div class="choices"><button class="choice" data-a="fate"><kbd>1</kbd><span>${esc(L(FATE.a))}</span></button><button class="choice" data-a="live"><kbd>2</kbd><span>${esc(L(FATE.b))}</span></button></div>` : `<button class="btn main" data-a="story">${T('next')}</button>`}</div></div>`, `story${scene}${getLang()}`);
}
function begin() {
  game = new Game(demoSeed()); mode = 'play'; view = 0; paused = book = false; speed = 1; layerKey = null; tips.clear(); showView();
  setTimeout(() => mode === 'play' && tip('tip_window'), 600); setTimeout(() => mode === 'play' && tip('tip_turn'), 3500);
}
const demoSeed = () => { const s = new URLSearchParams(location.search).get('seed'); return s ? +s : (Math.random() * 2 ** 32) >>> 0; };

// ------------------------------------------------------------------- ending
function ending(type) {
  $('#toasts').innerHTML = '';
  mode = 'end'; paused = book = false; tower.binoculars = false; A.tension(0);
  view = type === 'dark' ? 3 : 0; showView(); $('#hud').innerHTML = $('#turns').innerHTML = $('#actions').innerHTML = '';
  $('#shade').classList.remove('danger');
  const e = ENDINGS[type], r = game?.result;
  let x = `<h1>${esc(L(e.n))}</h1><p class="tx">${esc(L(e.t))}`;
  if (r && type !== 'fate') {
    const extra = [r.duy ? r.how === 'dawn' && ENDINGS.duyYes : ENDINGS.duyNo, r.how === 'dawn' && !r.hanh && ENDINGS.hanhNo, r.na && ENDINGS.naYes].filter(Boolean);
    x += extra.map((p) => ` ${esc(L(p))}`).join('');
    x += `</p><div class="tally"><div><b>${Math.round(r.pct * 100)}%</b><span>${T('e_survived')}</span></div><div class="sm"><b>${r.mine}/${r.mineTotal}</b><span>${T('e_mine')}</span></div><div class="sm"><b>${r.other}/${r.otherTotal}</b><span>${T('e_other')}</span></div></div>
      <button class="btn main" data-a="again">${T('e_again')}</button>
      <h2>${T('e_people')}</h2><div class="faces">${[...r.cast.filter((c) => game.met.has(c.key)), { key: 'duy', ok: r.duy }].map((c) => `<figure class="${c.ok ? '' : 'gone'}"><img src="${c.turned && !byKey[c.key].unharmed ? dead(c.key) : img(c.key)}" alt="" loading="lazy"><figcaption>${esc(nameOf(c.key))}<br>${T(c.ok ? 'alive' : c.turned ? 'turned' : 'lost')}</figcaption></figure>`).join('')}</div>
      <h2>${T('e_log')}</h2><ol class="hist">${game.log.map((l) => `<li><time>${hhmm(l.at)}</time><div>${l.kind === 'missed' ? `${esc(nameOf(l.who))}<p>${T('e_missed')}</p>` : `${esc(L(l.label))}${l.who ? ` (${esc(nameOf(l.who))})` : ''}<p>${l.text ? esc(L(l.text)) : T('pending')}</p>`}</div></li>`).join('')}</ol>`;
  } else x += `</p><button class="btn main" data-a="again">${T('e_again')}</button>`;
  setLayer(`<div class="end"><div class="in">${x}</div></div>`, `end${type}${getLang()}`);
}
let endType = null;

// -------------------------------------------------------------------- input
const act = {
  start() { A.unlock(); scene = 0; prologue(); }, story() { scene++; prologue(); }, skip() { scene = PROLOGUE.length - 1; prologue(); },
  fate() { game = null; endType = 'fate'; ending('fate'); }, live() { begin(); }, again() { game = null; endType = null; demo = null; title(); },
  pause() { paused = !paused; hudKey = ''; }, speed(d) { speed = +d.n; paused = false; },
  mute() { A.setMuted(!A.isMuted()); hudKey = ''; },
  lang() { setLang(getLang() === 'vi' ? 'en' : 'vi'); document.title = T('title'); hudKey = layerKey = null; if (mode === 'title') title(); if (mode === 'story') prologue(); if (mode === 'end') ending(endType); },
  book() { if (paused) return; book = !book; A.play('pen'); }, turn(d) { turn(+d.n); },
  bino() { tower.binoculars = !tower.binoculars; tips.add('tip_window'); A.play('tick'); },
  open() { if (!game.door) return; peep = false; A.play('door'); game.openDoor(); }, peep() { peep = !peep; A.play('tick'); }, answer() { A.play('tick'); game.answer(); }, inside() { A.play('tick'); game.talkInside(); },
  callN() { A.play('knock'); game.callNeighbour(); }, callD() { A.play('tick'); game.callFriend(); },
  brace() { game.reinforce(); }, news() { aired = null; A.play('tick'); game.watchNews(); }, rerun() { A.play('tick'); aired = { news: [...game.newsSeen].at(-1), until: performance.now() + AFTER }; hudKey = ''; },
  next() { game.nextStage(); }, choose(d) { A.play('tick'); game.choose(+d.n); }, send(d) { A.play('tick'); const k = game.talk; game.choose(k.picking, d.k); }, back() { game.backToAsk(); },
  hang() { game.hangUp(); },
};
const needsTime = new Set(['turn', 'bino', 'open', 'peep', 'answer', 'inside', 'callN', 'callD', 'brace', 'news', 'rerun', 'next', 'choose', 'send', 'back', 'hang']);
function run(name, data = {}) {
  A.unlock();
  if (needsTime.has(name) && (paused || !game)) return;
  act[name]?.(data);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { run(b.dataset.a, b.dataset); if (e.detail) b.blur(); } });
document.addEventListener('keydown', (e) => {
  const k = e.key;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = e.target.closest?.('button');
  if (mode === 'play') {
    const v = VIEWS[view];
    if (tower.binoculars && !paused && ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown'].includes(k)) { e.preventDefault(); tower.move(k === 'a' ? -26 : k === 'd' ? 26 : 0, ['w', 'ArrowUp'].includes(k) ? -26 : ['s', 'ArrowDown'].includes(k) ? 26 : 0); return; }
    if (k === 'ArrowLeft') return turn(-1);
    if (k === 'ArrowRight') return turn(1);
    if (k === ' ') { e.preventDefault(); onButton?.blur(); return run('pause'); }
    if (k === 'n' || (k === 'Escape' && book)) return run('book');
    if (k === 'm') return run('mute');
    if (k === 'b' && v === 'window' && !game.talk) return run('bino');
    if (k === 'e' && !game.talk) { if (v === 'door' && game.door) run('open'); if (v === 'desk') run(game.phone ? 'answer' : 'callD'); if (v === 'tv' && game.room) run('inside'); return; }
    if (k === 'Escape' && peep) return run('peep');
    if (k === 'Escape' && game.talk?.stage === 'pick') return run('back');
    if (k === 'Enter' && !onButton && game.talk) return $('#layer .btn.main')?.click();
  }
  if (/^[1-9]$/.test(k) && !book) $('#layer').querySelectorAll('.choice')[+k - 1]?.click();
  else if (k === 'Enter' && !onButton && mode !== 'play') $('#layer .btn.main')?.click();
  return undefined;
});
let drag = null, cv = $('#tower');
function bindTower() {
cv.addEventListener('pointerdown', (e) => { if (tower?.binoculars && mode === 'play') { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } });
cv.addEventListener('pointermove', (e) => {
  if (!drag || paused) return;
  const s = tower.scale(); tower.move((drag[0] - e.clientX) / s, (drag[1] - e.clientY) / s); drag = [e.clientX, e.clientY];
});
cv.addEventListener('pointerup', () => { drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
}
bindTower();
addEventListener('wheel', (e) => { if (tower?.binoculars && !paused && !book) tower.move(e.deltaX * 0.25, e.deltaY * 0.25); }, { passive: true });
addEventListener('resize', () => { tower?.resize(); placeTv(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused) { paused = true; hudKey = ''; } });

// --------------------------------------------------------------------- loop
function cues(t) {
  const g = game;
  const covered = g.talk || book || peep;
  $('#toasts').hidden = !!covered;
  const later = [];
  for (const c of g.cues.splice(0)) {
    if (covered && ['fact', 'noted', 'missed', 'power', 'done'].includes(c.type)) { later.push(c); continue; }
    if (c.type === 'knock' || c.type === 'scratch') { A.play(c.type, pan('door')); if (VIEWS[view] === 'door') shake(); tip('tip_knock'); ringAt = t + 3500; }
    else if (c.type === 'ring') { A.play('ring', pan('desk')); tip('tip_ring'); ringAt = t + 3500; }
    else if (c.type === 'room') { if (c.turned) { A.play('groan'); view = 2; showView(); } else { A.play('voice', pan('tv')); tip('tip_room'); if (VIEWS[view] === 'tv') showView(); } }
    else if (c.type === 'guest') { if (VIEWS[view] === 'tv') showView(); }
    else if (c.type === 'fact') { toast(`${T('t_fact')}: ${L(FACTS[c.key])}`, 'note', 5200); A.play('pen'); }
    else if (c.type === 'noted') { toast(`${T('t_floor')} ${floorName(c.f)}`, 'note', 1500); A.play('pen'); }
    else if (c.type === 'missed') toast(T(c.at === 'door' ? 'missedDoor' : 'missedPhone'), 'bad');
    else if (c.type === 'power') { A.play('power'); toast(T('t_power'), 'bad', 5000); $('#room').classList.add('dark'); tip('tip_dark'); }
    else if (c.type === 'done' && c.action === 'reinforce') toast(T('t_braced'));
    else if (c.type === 'done' && c.action === 'news') { aired = { news: [...g.newsSeen].at(-1), until: performance.now() + AFTER }; hudKey = ''; }
    else if (c.type === 'bash' && t > bashAt) { bashAt = t + 1700; A.play('bash', pan('door')); if (VIEWS[view] === 'door') shake(); if (!tips.has('bash')) { tips.add('bash'); toast(T('t_bash'), 'bad', 6000); } }
  }
  g.cues.push(...later);
  if (t > ringAt && !g.talk) { ringAt = t + 3600; if (g.door) { A.play(g.door.ev?.sound ?? 'knock', pan('door')); if (VIEWS[view] === 'door') shake(); } if (g.phone) A.play('ring', pan('desk')); }
  const top = Math.max(0, ...g.mine.zombies.map((z) => z.f)), v = top / 8;
  A.tension(v); $('#shade').classList.toggle('danger', g.mine.playerDoor < 30 && top === 8);
  if (top >= 7 && t > heartAt) { heartAt = t + 1300 - v * 300; A.play('heart'); }
  if (t > groanAt) { groanAt = t + 9000 + Math.random() * 14000 - v * 5000; if (Math.random() < 0.3 + v) A.play('groan'); }
}
function shake() { const r = $('#room'); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
  if (mode === 'play' && !paused) {
    const rate = game.talk || book ? 0 : MIN_PER_SEC * speed; // the night waits while people talk
    game.advance(dt * rate);
    if (tower.binoculars && view === 0 && !book) { const { f, x } = tower.target(); if (f >= 0 && f < S.FLOORS && x > -1 && x < 10) game.gaze(f, x, dt * rate); }
    if (game.result) { endType = game.result.type; ending(endType); return; }
    cues(t);
  }
  if (mode === 'play') { hud(); layer(); }
  $('#lens').hidden = view !== 0 || !tower.binoculars && tower.zoom < 0.45;
  if (view === 0) {
    demo ??= demoTower();
    const live = mode === 'play' || (mode === 'end' && game);
    if (!live && !paused) demo.advance(dt * 0.35);
    const src = live ? game : demo;
    const watch = mode === 'story' && PROLOGUE[scene].zoom; if (watch) storyT += dt; // nobody is inside yet when it starts
    tower.draw(watch ? Object.assign(Object.create(src.other), { zombies: [] }) : src.other, paused ? 0 : dt, { power: src.power, story: watch ? storyT : null, speed: live && (game?.talk || book) ? 0 : speed, now: mode === 'end' && game ? S.END : src.now, friend: !!src.person('duy'), calling: live && game.talk?.src === 'phone' });
  }
  friendMark();
}
/** An arrow over Duy in the other tower. Outside the binoculars' view it waits at the rim and points the way. */
function friendMark() {
  const el = $('#mark'), p = mode === 'play' && view === 0 && !book ? tower.friend : null;
  el.hidden = !p; if (!p) return;
  let { x, y } = p, turn = 0;
  if (tower.zoom > 0.5) {
    const { r, off } = tower.lens(), cx = tower.vw / 2, cy = tower.vh / 2, dx = (x - cx) / (r * (0.84 + off)), dy = (y - cy) / (r * 0.84), d = Math.hypot(dx, dy);
    if (d > 1) { turn = Math.atan2(y - cy, x - cx) - Math.PI / 2; x = cx + (x - cx) / d; y = cy + (y - cy) / d; }
  }
  const d = game.person('duy'), what = p.act === 'zombie' ? 'zombie' : p.stairs ? 'stairs' : p.moving ? (p.v > 1.9 ? 'run' : 'walk') : d?.quarantined ? 'locked' : ['phone', 'wave', 'build', 'fight', 'cower', 'window', 'text', 'listen', 'nervous', 'think', 'chat'].includes(p.act) ? p.act : 'idle';
  const job = d?.work && game.other.jobs[0], told = job && !['zombie', 'fight', 'phone', 'run'].includes(p.act) && (p.act !== 'cower' || job.kind === 'hide'); // on an errand: say which, and with how many
  const mates = told ? Math.min(team(game.other).length, job.kind === 'rest' || job.kind === 'hide' ? 0 : 9) : 0;
  const doing = told ? `${T(`j_${job.kind}`)}, ${mates ? T('m_with').replace('{n}', mates) : T('m_alone')}` : T(`m_${what}`);
  const text = `<b>Duy, ${p.f ? `${T('m_floor')} ${p.f}` : T('ground')}</b><span>${doing}${d?.state === 'bitten' ? `, ${T('m_sick')}` : ''}</span>`;
  if (el.dataset.text !== text) { el.dataset.text = text; el.querySelector('p').innerHTML = text; }
  el.classList.toggle('bad', what === 'zombie'); el.classList.toggle('far', !!turn);
  el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.querySelector('svg').style.transform = `rotate(${turn.toFixed(3)}rad)`;
  const tag = el.querySelector('p'), w = tag.offsetWidth / 2 + 8; // keep the words on the screen
  tag.style.marginLeft = `${Math.max(w - x, Math.min(0, tower.vw - w - x)).toFixed(0)}px`; el.classList.toggle('under', y < 118);
}
function demoTower() { const d = new Game(4242); d.advance(16); return d; } // the scene behind the title

async function boot() {
  setLang(getLang()); document.title = T('title');
  setLayer(`<div class="center"><p>${T('loading')}</p></div>`, 'load');
  try {
    tower = await makeTower();
    await Promise.race([Promise.all(['window', 'desk', 'tv', 'door'].slice(1).map((r) => preload(`assets/rooms/${r}.jpg`)).concat(document.fonts.ready)), new Promise((r) => setTimeout(r, 6000))]);
    title(); requestAnimationFrame(frame);
    for (const c of CAST) preload(img(c.key)); preload(img('duy'));
    for (const k of ['anchor', ...NEWS.map((n) => n.pic)]) preload(`assets/news/${k}.jpg`);
    for (const k of Object.keys(SEATS)) { preload(`assets/rooms/guest-${k}.webp`); preload(img(k, 'room')); }
  } catch (err) { console.error(err); setLayer(`<div class="center"><p>${T('error')}</p></div>`, 'err'); }
}
/** 3D when the browser can do it, the flat drawing when it cannot. */
async function makeTower() {
  if (!new URLSearchParams(location.search).has('flat')) {
    try { const { Tower3D } = await import('./tower3d.js'); return await Tower3D.create(cv, $('#lens')); } catch (err) { console.warn('3D view unavailable', err); }
    const fresh = cv.cloneNode(); cv.replaceWith(fresh); cv = fresh; bindTower();
  }
  const { TowerView } = await import('./tower.js');
  return new TowerView(cv);
}
function preload(src) { return portraits[src] ??= new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = src; }); }
if (new URLSearchParams(location.search).has('debug')) window.tl = { get game() { return game; }, get tower() { return tower; }, run, begin, setView: (i) => { view = i; showView(); } };
boot();
