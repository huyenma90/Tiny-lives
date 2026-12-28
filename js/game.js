// The night itself: clock, visitors, phone calls, errands, what the player knows
// and how it ends. No DOM access, so tests and balance runs use the same code.
import { makeRng } from './rng.js';
import * as S from './sim.js';
import { CAST, DUY, byKey, hint } from './cast.js';
import * as C from './crew.js';
import { EVENTS, ORDERS, NEWS } from './events.js';

export const DOOR_PATIENCE = 17;
export const PHONE_PATIENCE = 13;
export const ROOM_PATIENCE = 45; // a guest is in no hurry
const PATIENCE = { door: DOOR_PATIENCE, phone: PHONE_PATIENCE, room: ROOM_PATIENCE };
const CAUTIOUS = new Set(['hanh_first', 'duy_first', 'luc_line', 'duy_line', 'guns']); // worth a second try

const fill = (pair, vars) => pair.map((s, i) => s.replace(/\{(\w)\}/g, (_, k) => [].concat(vars[k] ?? '')[i] ?? [].concat(vars[k] ?? '')[0]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor(seed) {
    this.rng = makeRng(seed);
    this.now = S.START;
    this.mine = S.makeTower(this.rng, 'mine', CAST, 26, 4);
    this.other = S.makeTower(this.rng, 'other', [DUY], 39, 6);
    this.facts = new Set();
    this.flags = new Set();
    this.done = new Map(); // event id -> time it last happened
    this.retry = new Map(); // event id -> earliest time it may come back
    this.tasks = [];
    this.pending = { door: [], phone: [], room: [] };
    this.door = null; // {ev, who, until} while somebody is waiting
    this.phone = null;
    this.room = null; // a guest inside the flat who wants to talk
    this.talk = null;
    this.action = null; // reinforcing the door, watching the news
    this.nextDoor = S.START + 4;
    this.nextPhone = S.START + 24;
    this.nextRoom = 0;
    this.notes = { mine: Array(S.FLOORS).fill(null), other: Array(S.FLOORS).fill(null) };
    this.gazeT = Array(S.FLOORS).fill(0);
    this.gazeAt = Array(S.FLOORS).fill(-99);
    this.met = new Set();
    this.log = [];
    this.newsSeen = new Set();
    this.reinforced = 0;
    this.powerCutAt = this.rng.range(26.4, 27.6) * 60;
    this.power = true;
    this.cues = []; // drained by the interface for sounds and hints
    this.result = null;
    this.acc = 0;
    this.lastCall = -99;
    this.lastOrder = -99;
  }

  // ------------------------------------------------------------ helpers
  has(k) { return this.flags.has(k); }
  set(k) { this.flags.add(k); }
  fact(k) {
    if (this.capture) { this.capture.facts.push(k); return; }
    if (!this.facts.has(k)) { this.facts.add(k); this.cues.push({ type: 'fact', key: k }); }
  }
  person(key) { return [...this.mine.people, ...this.other.people].find((p) => p.key === key && S.alive(p)); }
  friendBitten() { const d = this.person('duy'); return !!d && d.state === 'bitten' && !d.quarantined; }
  guests() { return this.mine.people.filter((p) => p.guest && S.alive(p)).map((p) => p.key); }
  /** Somebody steps inside. From now on they are met in the room, never at the door. */
  admit(key) {
    const p = this.person(key);
    if (!p || p.guest) return;
    Object.assign(p, { guest: true, busy: true, aware: true, f: 8, u: S.PLAYER_UNIT, x: S.UNIT_X[S.PLAYER_UNIT] });
    this.nextRoom = Math.max(this.nextRoom, this.now + this.rng.range(16, 24));
    this.cues.push({ type: 'guest', key });
  }
  leave(key, f = 8, u = 2) {
    const p = this.person(key);
    if (p) Object.assign(p, { guest: false, busy: false, f, u, x: S.UNIT_X[u] });
    if (this.room?.who === key) this.room = null;
    this.cues.push({ type: 'guest', key });
  }
  dropTask(evId) { this.tasks = this.tasks.filter((x) => x.evId !== evId); }
  phase() { return this.now < 24.5 * 60 ? 1 : this.now < 28 * 60 ? 2 : 3; }
  dawn() { return this.has('signal') ? S.END - 30 : S.END; }
  requeue(id, delay) { this.done.delete(id); this.retry.set(id, this.now + delay); }

  snapshot(t, f) {
    const b = t.barrier[f];
    return {
      at: this.now, people: S.peopleOn(t, f).length, zombies: S.zombiesOn(t, f).length,
      barrier: b <= 0 ? 0 : b < 35 ? 1 : b < 80 ? 2 : 3,
      mutant: S.zombiesOn(t, f).some((z) => z.type !== 'walker'),
    };
  }
  learn(t, floors) {
    const shots = floors.map((f) => [t.id, f, this.snapshot(t, f)]);
    if (this.capture) this.capture.shots.push(...shots);
    else this.writeNotes(shots);
  }
  writeNotes(shots) {
    for (const [id, f, s] of shots) if (!this.notes[id][f] || this.notes[id][f].at <= s.at) this.notes[id][f] = s;
  }

  /** The person who answers when the player calls down the corridor. */
  deputy() {
    const h = this.person('hanh');
    if (h && !h.quarantined && !h.busy) return 'hanh';
    const options = CAST.filter((c) => !c.child && c.key !== 'hanh' && this.met.has(c.key))
      .filter((c) => { const p = this.person(c.key); return p && !p.busy && !p.quarantined; })
      .sort((a, b) => b.stats.talk - a.stats.talk);
    return options[0]?.key ?? null;
  }
  /** Who picks up on the other side: Duy, whoever Duy taught, or nobody. */
  friend() {
    const d = this.person('duy');
    if (d && !d.quarantined) return 'duy';
    return this.has('successor') && S.living(this.other).length ? 'vy' : null;
  }

  // -------------------------------------------------------------- clock
  /** Advance by real game minutes, in fixed steps. */
  advance(minutes) {
    if (this.result) return;
    this.acc += minutes;
    while (this.acc >= S.STEP && !this.result) { this.acc -= S.STEP; this.step(S.STEP); }
  }

  step(dt) {
    this.now += dt;
    S.stepTower(this.mine, this.rng, this.now, dt);
    S.stepTower(this.other, this.rng, this.now, dt);
    C.stepJobs(this, dt);
    this.mine.intel = Math.max(5, this.mine.intel - 0.045 * dt);
    this.other.intel = Math.max(5, this.other.intel - 0.06 * dt);
    if (this.power && this.now >= this.powerCutAt) { this.power = false; this.cues.push({ type: 'power' }); }
    if (this.mine.zombies.some((z) => z.f === 8 && z.act === 'bash')) this.cues.push({ type: 'bash' });

    for (const task of this.tasks.filter((x) => x.end <= this.now)) this.resolve(task);
    this.tasks = this.tasks.filter((x) => x.end > this.now);

    if (this.action && this.now >= this.action.end) this.finishAction();
    if (this.door && this.now > this.door.until && this.talk?.src !== 'door') this.miss('door');
    if (this.phone && this.now > this.phone.until && this.talk?.src !== 'phone') this.miss('phone');
    if (this.room && this.now > this.room.until && this.talk?.src !== 'room') this.miss('room');
    if (!this.door && this.talk?.src !== 'door') this.schedule('door');
    if (!this.phone && this.talk?.src !== 'phone') this.schedule('phone');
    if (!this.room && !this.talk) this.schedule('room');

    if (this.mine.breached) this.finish('dead');
    else if (this.now >= this.dawn()) this.finish('dawn');
  }

  // ---------------------------------------------------------- visitors
  speaker(ev) {
    if (ev.who === null) return '';
    if (ev.at === 'phone') return this.friend() === 'duy' ? 'duy' : null;
    for (const key of [ev.who, ev.alt]) {
      const p = key && this.person(key);
      if (!p || p.quarantined) continue;
      if (ev.at === 'room' ? !p.guest : p.guest || p.busy) continue; // guests never knock
      if (ev.bitten ? p.state === 'bitten' : p.state === 'ok' || p.hidden) return key;
    }
    return null;
  }

  eligible(at) {
    const ph = this.phase();
    return EVENTS.filter((e) => e.at === at && e.ph.includes(ph) && !e.once
      && (!this.done.has(e.id) || (e.repeat && this.now - this.done.get(e.id) > e.repeat))
      && !(this.retry.get(e.id) > this.now) && !(e.after > this.now)
      && this.speaker(e) !== null && (!e.if || e.if(this)));
  }

  schedule(at) {
    const fixed = EVENTS.find((e) => e.at === at && e.once && !this.done.has(e.id)
      && this.now >= Math.max(S.START + e.minute, this.retry.get(e.id) ?? 0) && this.speaker(e) !== null);
    if (fixed) return this.arrive(at, fixed);
    const urgent = this.eligible(at).find((e) => (e.weight ?? 1) >= 6);
    if (urgent && this.now > (at === 'door' ? this.nextDoor - 6 : at === 'room' ? this.nextRoom - 8 : 0)) return this.arrive(at, urgent);
    if (this.pending[at].length && (at === 'room' || this.now - this.pending[at][0].at > 4)) return this.arrive(at, null);
    if (this.now < { door: this.nextDoor, phone: this.nextPhone, room: this.nextRoom }[at]) return undefined;
    const list = this.eligible(at);
    if (!list.length) return undefined;
    let roll = this.rng.range(0, list.reduce((s, e) => s + (e.weight ?? 1), 0));
    return this.arrive(at, list.find((e) => (roll -= e.weight ?? 1) <= 0) ?? list[0]);
  }

  arrive(at, ev) {
    if (at === 'phone' && !this.friend()) { this.pending.phone = []; return; }
    let who;
    if (ev) { who = this.speaker(ev); this.done.set(ev.id, this.now); } else {
      const r = this.pending[at][0];
      const p = this.person(r.who);
      if (at === 'room') { // the guest who said it, or nobody at all once they are gone
        who = p?.guest ? r.who : null;
      } else who = at === 'phone' ? this.friend() : p && !p.quarantined && !p.guest ? r.who : this.deputy();
      if (!who && at !== 'room') { this.pending[at] = []; return; }
    }
    // The thing scratching at the door is, when possible, somebody the player knew.
    const turned = ev?.who === null ? this.mine.zombies.find((z) => z.f >= 6 && z.from)?.from ?? null : at === 'room' && !ev ? this.pending.room[0].turned ?? null : null;
    this[at] = { ev, who, turned, until: this.now + PATIENCE[at] };
    this.setNext(at);
    this.cues.push({ type: at === 'door' ? (ev?.sound ?? 'knock') : at === 'phone' ? 'ring' : 'room', turned });
    if (at === 'room' && turned) this.start('room'); // nobody waits politely for this one
  }

  setNext(at) {
    if (at === 'door') this.nextDoor = this.now + this.rng.range(12, 19);
    else if (at === 'room') this.nextRoom = this.now + this.rng.range(20, 34);
    else this.nextPhone = this.now + this.rng.range(18, 28);
  }

  carriesNews(ev) { return !ev || ev.who !== null; }
  miss(at) {
    const { ev } = this[at];
    this[at] = null;
    if (at === 'room') { this.pending.room = []; this.setNext(at); return; } // they can always ask again later
    if (this.carriesNews(ev)) this.pending[at] = []; // the news they carried is lost
    const t = at === 'phone' ? this.other : this.mine;
    if (ev && this.carriesNews(ev)) {
      t.trust = Math.max(0, t.trust - 5);
      if (CAUTIOUS.has(ev.id) && !this.has('missed_' + ev.id)) { this.set('missed_' + ev.id); this.requeue(ev.id, 14); }
      this.log.push({ at: this.now, kind: 'missed', src: at, who: ev.who });
    }
    this.setNext(at);
    this.cues.push({ type: 'missed', at });
  }

  // ------------------------------------------------------ conversations
  start(at) {
    const w = this[at];
    if (!w || this.talk) return;
    this[at] = null;
    this.setNext(at);
    if (w.who) this.met.add(w.who);
    if (w.who === 'ngoc') this.fact('nurse');
    const reports = w.who ? this.pending[at].splice(0) : []; // the dead bring no news
    for (const r of reports) { this.writeNotes(r.shots); r.facts.forEach((k) => this.fact(k)); }
    this.talk = { src: at, ev: w.ev, who: w.who, turned: w.turned, reports, stage: reports.length ? 'report' : 'ask', choices: w.ev?.c ?? [] };
  }
  openDoor() { this.cancelAction(); this.start('door'); }
  answer() { this.start('phone'); }
  talkInside() { this.cancelAction(); this.start('room'); }

  nextStage() {
    const k = this.talk;
    if (!k) return;
    if (k.stage === 'report') {
      k.reports.shift();
      if (!k.reports.length) { if (k.ev || k.orders) k.stage = 'ask'; else this.talk = null; }
    } else if (k.stage === 'reply') this.talk = null;
  }

  canOrder() { return !this.talk && !this.door && this.deputy() && this.now - this.lastOrder > 6; }
  canCall() { return !this.talk && !this.phone && this.friend() && this.now - this.lastCall > 6; }
  callNeighbour() {
    if (!this.canOrder()) return;
    this.cancelAction();
    this.lastOrder = this.now;
    const who = this.deputy();
    this.talk = { src: 'door', orders: true, ev: null, who, reports: [], stage: 'ask', choices: ORDERS.mine };
  }
  callFriend() {
    if (!this.canCall()) return;
    this.lastCall = this.now;
    this.talk = { src: 'phone', orders: true, ev: null, who: this.friend(), reports: [], stage: 'ask', choices: ORDERS.other };
  }

  usable(choice) { return !choice.need || choice.need(this); }

  /** Up to four people who could do a job. The mix is fixed for one conversation. */
  candidates(choice) {
    const k = this.talk;
    k.pool ??= new Map();
    if (!k.pool.has(choice)) {
      const free = CAST.filter((c) => !c.child).filter((c) => {
        const p = this.person(c.key);
        return p && !p.busy && !p.guest && !p.quarantined && (p.state === 'ok' || p.hidden) && !(k.ev?.bitten && c.key === k.who);
      }).map((c) => ({ c, r: this.rng.next() + (this.met.has(c.key) ? 0.25 : 0) }))
        .sort((a, b) => b.r - a.r).slice(0, 4).map((x) => x.c.key);
      k.pool.set(choice, free);
    }
    return k.pool.get(choice);
  }
  hintFor(key, choice) { return hint(key, choice.pick); }
  gossipFor(key) { const h = this.person('hanh'); return h && !h.quarantined && key !== 'hanh' ? byKey[key].gossip : null; }

  choose(i, actorKey = null) {
    const k = this.talk;
    const ch = k?.choices[i];
    if (!ch || k.stage !== 'ask' && k.stage !== 'pick' || !this.usable(ch)) return false;
    if (ch.pick && !actorKey) {
      if (!this.candidates(ch).length) return false;
      k.stage = 'pick'; k.picking = i;
      return true;
    }
    const tower = k.src === 'phone' ? 'other' : 'mine';
    const who = ch.pick ? actorKey : k.who;
    if (ch.admit) this.admit(ch.admit);
    // What a guest brings back is told inside the room, not at the door.
    const src = this.person(k.who)?.guest && (!ch.pick || k.src === 'room' && !ch.out) ? 'room' : k.src === 'room' ? 'door' : k.src;
    const task = { ch, evId: k.ev?.id ?? ch.id, tower, who, src, by: k.who, start: this.now, end: this.now + this.duration(ch, who) };
    const p = ch.pick ? this.person(who) : null;
    if (p) p.busy = true;
    task.busy = !!p;
    this.log.push({ at: this.now, kind: 'choice', label: ch.l, who: ch.pick ? who : null, src: k.src, task });
    if (ch.now) {
      this.resolve(task);
      k.reports = this.pending[src].splice(0);
      for (const r of k.reports) { this.writeNotes(r.shots); r.facts.forEach((f) => this.fact(f)); }
      k.reply = k.reports.shift().text; k.reports = [];
    } else {
      this.tasks.push(task);
      k.reply = ch.r ?? (k.src === 'phone' ? ['Ok. Xong tao gọi lại.', 'Okay. I\'ll call you back when it\'s done.'] : ['Được, có gì sẽ lên báo lại.', 'All right. We\'ll come back with news.']);
      if (ch.job && !ch.r && k.who === 'duy') {
        const t = this.other;
        if (t.jobs.some((j) => !j.own)) k.reply = ['Ok, tao làm cái này trước rồi quay lại việc kia.', 'Okay, this first, then back to the other thing.'];
        else if (ch.job !== 'recruit' && !C.team(t).length) k.reply = ['Ok, mà có mình tao thôi, chắc lâu lắm đó. Có thêm người thì nhanh hơn.', 'Okay, but it\'s just me, so it will take ages. More people would be quicker.'];
      }
      if (ch.job && k.src === 'phone') C.assign(this, task);
      if (k.who === 'vy' && !ch.r) k.reply = ['Dạ, xong em gọi lại liền.', 'Okay. I\'ll call right back when it\'s done.'];
    }
    k.stage = 'reply';
    k.sent = ch.pick ? who : null;
    return true;
  }
  backToAsk() { if (this.talk?.stage === 'pick') { this.talk.stage = 'ask'; } }
  hangUp() { // walking away mid-conversation counts as ignoring them
    const k = this.talk;
    if (!k) return;
    if (k.stage !== 'reply' && k.ev && k.who && k.src !== 'room') { const t = k.src === 'phone' ? this.other : this.mine; t.trust = Math.max(0, t.trust - 4); }
    this.talk = null;
  }

  duration(ch, who) {
    const c = byKey[who];
    return ch.min * (ch.pick && c ? 1.45 - 0.7 * c.stats.spd : 1);
  }

  /** Hidden from the player: the actual odds. */
  chance(ch, tower, who) {
    if (ch.sure) return 1;
    const t = this[tower];
    const c = byKey[who];
    let p = ch.base;
    const skill = ch.pick ?? ch.sk;
    if (skill && c) p += (c.stats[skill] - 0.5) * 0.55;
    if (ch.pick && ch.out && c) p += (c.stats.nerve - 0.5) * 0.3;
    if (ch.info) p += ch.info * (this[ch.infoOf ?? tower].intel / 100 - 0.35);
    if (ch.tr) p += ch.tr * (t.trust / 100 - 0.4);
    if (ch.fact && this.facts.has(ch.fact)) p += 0.22;
    if (ch.out) p -= 0.06 * (S.hasMutant(t, 'screamer') + S.hasMutant(t, 'runner')) + (t.zombies.length > 16 ? 0.08 : 0);
    if (tower === 'other' && ch.job) p += C.handsBonus(t, ch.job);
    if (ch.brute && S.hasMutant(t, 'brute')) p -= 0.14;
    if (this.person(who)?.state === 'bitten') p -= 0.12;
    return clamp(p, 0.05, 0.95);
  }

  resolve(task) {
    const { ch, who } = task;
    const t = this[task.tower];
    const p = task.busy ? this.person(who) : null;
    const lost = task.busy && !p; // turned or died while away
    const ok = !lost && ch.done ? ch.done(task.job) : !lost && this.rng.chance(this.chance(ch, task.tower, who));
    const f = S.line(t);
    this.capture = { shots: [], facts: [] };
    if (p) p.busy = false;
    (ok ? ch.fx : ch.bad ?? (() => {}))(this, who);
    let tail = null;
    if (!ok && p && ch.risk && this.rng.chance(ch.risk)) {
      if (this.rng.chance(0.4)) {
        S.kill(this.mine, p);
        tail = ['{a} không trở về.', '{a} did not come back.'];
      } else {
        S.bite(this.mine, p, this.rng, this.now, { hidden: this.rng.chance(0.55) });
        tail = p.hidden ? ['{a} nói mình không sao, chỉ trầy tay một chút.', '{a} says it\'s nothing, just a scratch on the hand.'] : ['{a} đã bị cắn.', '{a} was bitten.'];
      }
    } else if (lost) tail = ['{a} không trở về.', '{a} did not come back.'];
    for (const q of this.mine.people) if (q.guest) q.busy = true;
    const vars = { a: byKey[who]?.name ?? '', f: f === 0 ? ['trệt', 'ground'] : String(f), n: String(task.job?.joined || task.job?.found || 0), m: String(C.team(this.other).length) };
    let text = fill(ch.tell?.(task.job) ?? (ok ? ch.ok : ch.no ?? ch.ok), vars);
    if (task.src === 'phone' && this.friend() === 'vy') {
      text = ok ? ['Dạ, tụi em làm xong rồi. Mọi người gửi lời cảm ơn.', 'It\'s done. Everyone says thank you.'] : ['Dạ... không được. Tụi em cố hết sức rồi.', 'It didn\'t work. We really tried.'];
      const by = task.evId === 'duy_last' ? fill(ch.ok, vars) : null;
      if (by) text = by;
    }
    if (tail) text = text.map((s, i) => s + ' ' + fill(tail, vars)[i]);
    const { shots, facts } = this.capture;
    this.capture = null;
    const back = this.person(who);
    this.pending[task.src].push({ at: this.now, text, ok, who: task.src === 'phone' ? null : back && !back.quarantined ? who : task.by, turned: ch.turns ?? null, shots, facts });
    const entry = this.log.find((e) => e.task === task);
    if (entry) { entry.ok = ok; entry.text = text; entry.doneAt = this.now; }
  }

  // ------------------------------------------------- things you do alone
  canReinforce() { return this.reinforced < 3 && !this.action && !this.talk; }
  reinforce() { if (this.canReinforce()) this.action = { type: 'reinforce', start: this.now, end: this.now + 14 }; }
  bulletin() { return this.power ? NEWS.find((n) => n.at <= this.now && !this.newsSeen.has(n)) ?? null : null; }
  watchNews() {
    const n = this.bulletin();
    if (n && !this.action && !this.talk) this.action = { type: 'news', news: n, start: this.now, end: this.now + 4 };
  }
  cancelAction() { this.action = null; }
  finishAction() {
    const a = this.action;
    this.action = null;
    if (a.type === 'reinforce') { this.reinforced++; this.mine.playerDoor += 18; } else {
      this.newsSeen.add(a.news);
      this.fact(a.news.fact);
      for (const t of [this.mine, this.other]) t.intel = Math.min(100, t.intel + 4);
    }
    this.cues.push({ type: 'done', action: a.type });
  }

  /** Called while the binoculars rest on a floor of the opposite tower. */
  gaze(f, x, minutes) {
    this.gazeT[f] += minutes;
    if (this.gazeT[f] < 0.8) return;
    this.gazeT[f] = 0;
    this.writeNotes([['other', f, this.snapshot(this.other, f)]]);
    if (this.now - this.gazeAt[f] > 9) {
      this.gazeAt[f] = this.now;
      this.other.intel = Math.min(100, this.other.intel + 5);
      this.cues.push({ type: 'noted', f });
    }
    if (f === 0) this.fact('gun_route');
    if (f === 6) this.fact('other_drone');
    if (S.peopleOn(this.other, f).some((p) => p.state === 'bitten' && Math.abs(p.x - x) < 1.6)) this.fact('saw_bite');
  }

  // ------------------------------------------------------------- ending
  finish(how) {
    const at = this.now;
    C.disband(this.other);
    if (how === 'dead') { // let the other tower live out the night with what it was given
      for (let n = this.now; n < S.END; n += S.STEP) S.stepTower(this.other, this.rng, n, S.STEP);
    }
    const count = (t) => S.healthy(t).length;
    const you = how === 'dawn' ? 1 : 0;
    const mine = how === 'dawn' ? count(this.mine) + 1 : 0;
    const other = count(this.other);
    const total = this.mine.initial + this.other.initial + 1;
    const pct = (mine + other) / total;
    const otherSafe = other / this.other.initial >= 0.25;
    const type = how === 'dead' ? (otherSafe ? 'light' : 'dark') : pct >= 0.6 ? 'best' : pct >= 0.25 ? 'good' : 'sad';
    this.talk = null;
    this.result = {
      type, how, at, you, mine, other, total, pct, otherSafe,
      mineTotal: this.mine.initial + 1, otherTotal: this.other.initial,
      duy: !!this.person('duy') && this.person('duy').state === 'ok', hanh: how === 'dawn' && this.person('hanh')?.state === 'ok',
      na: how === 'dawn' && this.person('na')?.state === 'ok',
      cast: CAST.map((c) => ({ key: c.key, ok: how === 'dawn' && this.person(c.key)?.state === 'ok', turned: this.mine.people.find((p) => p.key === c.key).state === 'zombie' })),
    };
  }
}
