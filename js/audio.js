// A quiet night: the surf, rain when it rains, the guns, the shells, and the men calling to one another. Nothing else.
// Surf and rain are recorded (assets/sound), the voices are spoken ahead of time (assets/voice, tools/voice), the weapons are made here.
// Music belongs to the title screen, to the map of Europe and to the film after the last night. The other films have a narrator, who speaks over the same surf and rain, and a night has no music at all.
import { GROUNDS } from './rainfall.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** How far a shout carries, in metres, and how much of it is left at a distance: all of it within a few steps, none beyond. */
export const EARSHOT = 65;
export const carry = (d) => { const k = clamp(1 - Math.max(0, d - 5) / (EARSHOT - 5)); return k * k; };
/** The pieces of music (assets/sound): how loud against everything else, how slowly each comes in, and whether it begins again. Those with a `film` lie under the narrator and step back to LOW while he speaks. */
const LOW = 0.48, TUNES = { title: { v: 0.8, slow: 1.4, loop: true }, map: { v: 0.28, slow: 0.6, film: true }, win: { v: 0.62, slow: 0.6, film: true } };
/** How many kept sounds may be heard at once, and the sizes of explosion that are kept. */
const VOICES = 48, BOOMS = [0.35, 0.65, 1, 1.5, 2.2];
/** How near the surf sounds behind the title. */
export const SHORE = 0.62;
/** How loud the rain is: all of it from far off, and the drops right in front of the lens. The surf lies over those that fall into the sea, so they are a little louder. Under a roof they all come through the wall, dull and softer. */
export const RAIN = { sky: 0.2, sea: 1.2, sand: 0.95, soil: 0.95, open: 14000, roof: 650, indoors: 0.5 };
/** How many seconds each recording of rain goes on before it begins again (tools/voice/rain.py). */
const WET = { sky: 34, sea: 29, sand: 27, soil: 31 };
/** The alarm on the roof of the command post: how loud it is beside it, how much of that is left however far away, and at how many metres half of the rest is gone. It carries for miles, so nobody on the field misses it. Behind a wall it is dull, and while the game stands still it steps back. */
export const ALARM = { near: 0.62, far: 0.2, half: 120, roof: 520, still: 0.3 };
export const blare = (d) => ALARM.far + (ALARM.near - ALARM.far) / (1 + (d / ALARM.half) ** 2);
/** From the lens itself, height and all, so drawing back for the whole beach leaves the men behind. */
const away = (at, cam) => Math.hypot(at.x - cam.x, at.z - cam.z, cam.y - (at.y ?? cam.gy ?? 0) - 1.6);
export class Sound {
  constructor() { this.vol = 0.8; this.ctx = null; this.busy = new Map(); this.packs = {}; this.lang = 'vi'; this.talk = []; this.song = null; this.tunes = {}; this.live = []; this.lib = null; this.now = null; }
  /** Tries for sound the moment the page is there. Most browsers refuse until the visitor has pressed something, so then the very first click, touch or key brings it in. */
  wake() {
    this.song = 'title'; this.start(); const on = ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'], go = () => { this.start(); if (!this.ctx || this.ctx.state === 'running') off(); }, off = () => on.forEach((n) => removeEventListener(n, go, true)); on.forEach((n) => addEventListener(n, go, true)); if (this.ctx) this.ctx.onstatechange = () => { if (this.ctx.state === 'running') { off(); if (this.song === 'title') this.mood({ sea: SHORE }); this.music(this.song); } };
  }
  /** One piece of music at a time, or none: the new one fades in while the old one fades out (`out`: how slowly). If the browser does not allow sound yet, the piece begins as soon as it does. */
  music(name, out = name ? 0.45 : 0.8) {
    this.song = name; const c = this.ctx; if (!c || c.state !== 'running') return; const T = c.currentTime, to = (m, v, s) => { clearTimeout(m.off); m.g.gain.cancelScheduledValues(T); m.g.gain.setTargetAtTime(v, T, s); };
    for (const [k, m] of Object.entries(this.tunes)) if (k !== name && m.g) { to(m, 0, out); m.off = setTimeout(() => { m.off = 0; m.el.pause(); m.el.currentTime = 0; }, out * 5600); }
    if (!name) return; const d = TUNES[name], m = this.fetchTune(name); if (!m.g) { m.g = c.createGain(); m.g.gain.value = 0; c.createMediaElementSource(m.el).connect(m.g).connect(d.film ? this.under : this.out); } if (m.off && !d.loop) m.el.currentTime = 0; to(m, d.v, d.slow); m.off = 0; m.el.play().catch(() => {});
  }
  /** Music streams, so it costs neither waiting nor memory. Asked for a little ahead, it is there at the moment it is needed. */
  fetchTune(name) { return this.tunes[name] ||= (() => { const el = new Audio(new URL(`../assets/sound/${name}.mp3`, import.meta.url).href); el.loop = !!TUNES[name].loop; el.preload = 'auto'; return { el }; })(); }
  /** Nobody is looking: a film stands still then, and its music waits with it. */
  rest(on) { const m = TUNES[this.song]?.film && this.tunes[this.song]; if (!m?.g) return; if (on) m.el.pause(); else m.el.play().catch(() => {}); }
  /** Sets the sound going, if the browser allows it by now. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A({ latencyHint: 0.045 }); /* a little slack: a busy machine must not leave holes in the sound */ c.onerror = () => this._again(); this.live = []; this.busy.clear(); this.beat = null; this.out = c.createGain(); this.out.gain.value = this.vol; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 7; k.attack.value = 0.003; k.release.value = 0.2; this.out.connect(k).connect(c.destination); this.fx = c.createGain(); this.fx.connect(this.out); this.amb = c.createGain(); this.amb.connect(this.out);
    const n = c.sampleRate * 3, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const br = this.brown = c.createBuffer(1, n, c.sampleRate), e = br.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * d[i]) / 1.02; e[i] = l * 3.5; } for (let i = 0; i < 4000; i++) { const f = i / 4000; e[n - 4000 + i] = e[n - 4000 + i] * (1 - f) + e[i] * f; }
    // an echo rolling along the bluff
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2) * (i < 600 ? i / 600 : 1); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.22; this.rev.connect(rg).connect(this.out); this.send = c.createGain(); this.send.gain.value = 0.5; this.send.connect(this.rev); this.ear = c.createAnalyser(); this.ear.fftSize = 256; this.out.connect(this.ear);
    this.sea = c.createGain(); this.sea.gain.value = 0; this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 6000; this.far.connect(this.sea).connect(this.amb); this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = RAIN.open; this.wall.connect(this.amb); this.rain = {}; for (const k of ['sky', ...GROUNDS]) { const g = this.rain[k] = c.createGain(); g.gain.value = 0; g.connect(k === 'sky' ? this.amb : this.wall); this._loop(`rain-${k}`, g, WET[k]); } this.duck = c.createGain(); this.duck.connect(this.fx); this.mouths = c.createGain(); this.mouths.connect(this.out); this.under = c.createGain(); this.under.connect(this.out); this.roof = c.createGain(); this.roof.connect(this.out); this._loop('sea', this.far, 46); if (!this.lib) this._bake();
  }
  /** Sound is lost for good if the browser's own sound output breaks down, or if a number that is none gets into it. Once a second this is looked at, and if need be everything is set up anew. */
  _pulse() {
    const c = this.ctx, w = performance.now(), b = this.beat; if (!c || (b && w - b.w < 1000)) return; const T = c.currentTime, seen = document.visibilityState === 'visible', stuck = !!b && seen && w - b.w < 3000 && T - b.T < 0.05; let bad = b?.bad || 0;
    if (c.state === 'closed') bad = 9; else if (c.state === 'running') { const q = this.heard ||= new Float32Array(256); this.ear.getFloatTimeDomainData(q); bad = q.some((x) => !Number.isFinite(x)) ? 9 : stuck ? bad + 1 : 0; } else if (b?.ran && seen) { c.resume().catch(() => {}); bad = stuck ? bad + 1 : 0; } this.beat = { w, T, bad, ran: b?.ran || c.state === 'running' }; if (bad > 3) this._again();
  }
  /** A new context in place of a broken one. What was playing on and on starts again. */
  _again() { const o = this.ctx; if (!o || performance.now() - (this.againT || -1e5) < 8000) return; this.againT = performance.now(); o.onerror = o.onstatechange = null; const film = TUNES[this.song]?.film, at = this.tunes[this.song]?.el.currentTime || 0; for (const m of Object.values(this.tunes)) { clearTimeout(m.off); m.el.pause(); } this.tunes = {}; this.ctx = this.teller = this.wail = null; this.talk = []; o.close().catch(() => {}); this.start(); if (film) this.fetchTune(this.song).el.currentTime = at; this.ctx?.resume().then(() => this.music(this.song)).catch(() => {}); if (this.now) this.mood(this.now); }
  /** The sounds of the guns are put together once and kept. In a battle hundreds are heard every second, and building each from its parts was more than the machine could do in time. */
  async _bake() {
    const lib = {}, sr = this.ctx.sampleRate, O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; this.lib = {}; const make = async (name, n, len, fn) => { const L = []; for (let i = 0; i < n; i++) { const o = new O(1, Math.ceil(sr * len), sr), me = Object.create(this); me.ctx = o; const g = o.createGain(); g.connect(o.destination); fn(me, g, n > 1 ? 0.92 + (i / (n - 1)) * 0.16 : 1); L.push(await o.startRendering()); } lib[name] = L; };
    try { for (const w of ['mg42', 'mp40', 'flak38', 'kar98', 'gewehr']) await make(w, 4, w === 'kar98' ? 0.85 : w === 'gewehr' ? 0.5 : 0.2, (S, v, r) => S._crack(w, v, 0, r)); for (const k of BOOMS) await make(`boom${k}`, 2, 1.6 + 1.1 * k, (S, v) => S._roar(k, v, 0)); await make('flame', 3, 0.7, (S, v) => S._whoosh(v, 0)); this.lib = lib; } catch (e) { console.warn('no kept sounds', e); }
  }
  /** One of the kept sounds. Returns false if it is not there yet. The quietest steps back when too many are heard at once. */
  _kept(name, p, loud, dull = p.dull) {
    const L = this.lib?.[name]; if (!L) return false; const c = this.ctx, T = c.currentTime; this.live = this.live.filter((q) => q.end > T); if (this.live.length >= VOICES) { let low = this.live[0]; for (const q of this.live) if (q.loud < low.loud) low = q; if (low.loud >= loud) return true; low.g.gain.setTargetAtTime(0, T, 0.012); low.q.stop(T + 0.06); low.end = 0; }
    const q = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), s = c.createStereoPanner(), t = T + p.late; q.buffer = L[Math.floor(Math.random() * L.length)]; q.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = loud; f.type = 'lowpass'; f.frequency.value = dull; s.pan.value = p.pan; q.connect(g).connect(f).connect(s); s.connect(this.duck); s.connect(this.send); q.onended = () => { for (const n of [q, g, f, s]) n.disconnect(); }; q.start(t); this.live.push({ q, g, loud, end: t + q.buffer.duration }); return true;
  }
  setVolume(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  /** A recording that joins up without a seam: the surf, and the rains put together from single drops. */
  async _loop(name, to, len) { try { const b = await this.ctx.decodeAudioData(await (await fetch(new URL(`../assets/sound/${name}.mp3`, import.meta.url))).arrayBuffer()), q = this.ctx.createBufferSource(); q.buffer = b; q.loop = true; q.loopStart = 0.5; q.loopEnd = len + 0.5; q.connect(to); q.start(0, 0.5 + Math.random() * (len - 1)); } catch (e) { console.warn(`no ${name}`, e); } }
  /** A few times a second: how near the water is, how hard it rains, what the rain falls on and how near that is (`on`, from js/rainfall.js), and whether the listener has a roof over him. Without `on` only the sky is heard. */
  mood({ sea = 0.4, rain = 0, on = null, roof = false }) {
    this.now = { sea, rain, on, roof }; if (!this.ctx) return; const T = this.ctx.currentTime, hard = Math.min(1.2, rain), near = on?.near || 0; this.sea.gain.setTargetAtTime(0.3 + 0.7 * sea, T, 0.6); this.far.frequency.setTargetAtTime(900 + 9000 * sea * sea, T, 0.6);
    this.rain.sky.gain.setTargetAtTime(RAIN.sky * hard * (1 - 0.5 * near), T, 0.6); for (const k of GROUNDS) this.rain[k].gain.setTargetAtTime(RAIN[k] * hard * near * Math.sqrt(on?.[k] || 0) * (roof ? RAIN.indoors : 1), T, 0.35); this.wall.frequency.setTargetAtTime(roof ? RAIN.roof : RAIN.open, T, 0.15);
  }

  // --- voices -----------------------------------------------------------------------------------------------------------
  /** Fetches the spoken lines of one language. Without them the men's words are only written. */
  voices(lang) { this.lang = lang; return this._pack(lang); }
  /** The narrator of the films. */
  story(lang) { return this._pack(`story-${lang}`); }
  /** A find of the commander's file, a recording of its own. */
  find(name) { return this._pack(name); }
  _pack(lang) {
    return this.packs[lang] ||= (async () => { try { const r = await fetch(new URL(`../assets/voice/${lang}.bin`, import.meta.url)); if (!r.ok) throw new Error(r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(4, true), idx = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))); return this.packs[`${lang}!`] = { idx, b, at: 8 + n, made: new Map() }; } catch (e) { console.warn('no voices', e); return null; } })();
  }
  /** Which wording this man can speak: [variant, voice, start, bytes], or null. */
  line(k, who) { const p = this.packs[`${this.lang}!`], l = p?.idx[k]; if (!l) return null; const v = who % 5, mine = l.filter((c) => c[1] === v); return (mine.length ? mine : l)[Math.floor(Math.random() * (mine.length || l.length))]; }
  /** How many seconds the narrator needs for a line, or 0 if there is no recording at hand. */
  length(lang, film, i) { return this.packs[`story-${lang}!`]?.idx[film]?.[i]?.[2] || 0; }
  canTell(lang, film, i) { return this.ctx?.state === 'running' && this.length(lang, film, i) > 0; }
  /** How a recorded part of a find is laid out: how long before the words on the page begin, how long they last, how long until the clip is over. */
  part(lang, film, k, pack) { const l = this.packs[`${pack}!`]?.idx[film]?.[k]; return l && this.ctx?.state === 'running' ? { lead: l[3] || 0, spoken: l[4] || l[2], tail: Math.max(0, l[2] - (l[3] || 0) - (l[4] || l[2])) } : null; }
  /** Reads one line of a film. Everything else steps back while he speaks. */
  async tell(lang, film, i, wait = 0.6, pack = `story-${lang}`) {
    this.quiet(); const c = this.ctx, P = this.packs[`${pack}!`], l = P?.idx[film]?.[i]; if (!l || !c || c.state !== 'running') return; const me = this.teller = { g: c.createGain() }, from = c.currentTime; let buf; try { buf = await c.decodeAudioData(P.b.slice(P.at + l[0], P.at + l[0] + l[1])); } catch { return; } if (this.teller !== me) return;
    const t = Math.max(c.currentTime, from + wait), w = c.createGain(), end = t + buf.duration; me.q = c.createBufferSource(); me.q.buffer = buf; w.gain.value = pack.startsWith('finds') ? 0 : 0.1; /* a report is made close by, with no echo */ me.g.gain.value = 1.15; me.q.connect(me.g).connect(this.out); me.g.connect(w).connect(this.rev); me.q.start(t); me.end = end;
    for (const [g, low] of [[this.amb, 0.5], [this.duck, 0.42], [this.mouths, 0.3], [this.under, LOW], [this.roof, 0.3]]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(low, Math.max(0, t - 0.2), 0.18); g.gain.setTargetAtTime(1, end, 0.5); }
  }
  /** The narrator stops, at once but without a click. */
  quiet() { const m = this.teller; this.teller = null; if (!m?.q || !this.ctx || m.end < this.ctx.currentTime) return; const T = this.ctx.currentTime; m.g.gain.setTargetAtTime(0, T, 0.05); m.q.stop(T + 0.4); for (const g of [this.amb, this.duck, this.mouths, this.under, this.roof]) { g.gain.cancelScheduledValues(T); g.gain.setTargetAtTime(1, T, 0.3); } }
  /** Says it aloud where he stands, louder the nearer the camera is, and not at all from far off. Two men at most speak at once, and a warning cuts in before small talk. */
  async say(clip, at, cam, urgent) {
    if (!this.ctx || this.ctx.state !== 'running' || !clip) return; const d = away(at, cam), g = carry(d); if (g < 0.004) return; const P = this.packs[`${this.lang}!`], T = this.ctx.currentTime; this.talk = this.talk.filter((q) => q.end > T); const loud = this.talk.filter((q) => q.urgent).length; if (this.talk.length >= 2 && !(urgent && loud < 2)) return; if (T - (this.lastSay || -9) < (urgent ? 0.35 : 1.3)) return;
    this.lastSay = T; const me = { end: T + 3, urgent, at }; this.talk.push(me);
    let buf = P.made.get(clip[2]); if (!buf) { try { buf = await this.ctx.decodeAudioData(P.b.slice(P.at + clip[2], P.at + clip[2] + clip[3])); } catch { return; } P.made.set(clip[2], buf); if (P.made.size > 90) P.made.delete(P.made.keys().next().value); }
    const c = this.ctx, t = c.currentTime + Math.min(0.25, d / 900), q = c.createBufferSource(), f = c.createBiquadFilter(), s = c.createStereoPanner(), v = c.createGain(), w = c.createGain(); q.buffer = buf; q.playbackRate.value = 0.97 + ((at.id * 37) % 9) * 0.009; f.type = 'lowpass'; Object.assign(me, { f, s, v }); this._place(me, cam, 0); w.gain.value = 0.2 + 0.4 * (1 - g); q.connect(f).connect(v).connect(s).connect(this.mouths); s.connect(w).connect(this.rev); q.onended = () => { for (const n of [q, f, v, s, w]) n.disconnect(); }; q.start(t); me.end = t + buf.duration;
    if (!(this.teller?.end > t)) { this.duck.gain.setTargetAtTime(1 - (urgent ? 0.5 : 0.3) * Math.min(1, g * 2), t, 0.05); this.duck.gain.setTargetAtTime(1, t + buf.duration, 0.25); } // the guns step back a little so the words are heard
  }
  /** Which recording of a radio message to play: line i in this voice, or in any other if he never said it. */
  net(k, i, v) { const l = this.packs[`${this.lang}!`]?.idx[`r_${k}`]?.filter((c) => c[0] === i); return l?.find((c) => c[1] === v) || l?.[0] || null; }
  /** A message on the radio: the same everywhere on the field, narrow like a small loudspeaker, with the click of the key before and after. Nothing hisses. */
  async radio(clip) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const P = this.packs[`${this.lang}!`]; let buf = null; if (clip && P) try { buf = await c.decodeAudioData(P.b.slice(P.at + clip[2], P.at + clip[2] + clip[3])); } catch { buf = null; }
    const t = c.currentTime + 0.04, len = buf ? buf.duration : 0.25, g = c.createGain(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), pk = c.createBiquadFilter(), key = (at, f) => { const o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.45, at + 0.03); e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(0.3, at + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.045); o.connect(e).connect(g); o.start(at); o.stop(at + 0.06); };
    hp.type = 'highpass'; hp.frequency.value = 420; lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.9; pk.type = 'peaking'; pk.frequency.value = 1500; pk.gain.value = 5; g.gain.value = 0.62; g.connect(this.out); setTimeout(() => { for (const n of [g, lp, pk, hp]) n.disconnect(); }, (len + 1.5) * 1000); key(t, 900); key(t + len + 0.2, 620); if (!buf) return;
    const q = c.createBufferSource(); q.buffer = buf; q.connect(hp).connect(pk).connect(lp).connect(g); q.start(t + 0.12); if (this.teller?.end > t) return; for (const [g, low] of [[this.duck, 0.72], [this.roof, 0.45]]) { g.gain.setTargetAtTime(low, t, 0.06); g.gain.setTargetAtTime(1, t + len + 0.1, 0.25); }
  }
  // --- the alarm --------------------------------------------------------------------------------------------------------
  /** Fetched while the page before the night is open, so that it is there when the minute is up. */
  fetchAlarm() { return this.horn ||= (async () => { try { const r = await fetch(new URL('../assets/sound/alarm.mp3', import.meta.url)); if (!r.ok) throw new Error(r.status); return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('no alarm', e); this.horn = null; return null; } })(); }
  /** The siren on the command post winds up, wails and runs down again, once. `at`: where it stands. */
  async alarm(at, cam) {
    this.allClear(); if (this.ctx?.state !== 'running') return; const me = this.wail = { at, still: false }, b = await this.fetchAlarm(), c = this.ctx; if (!b || this.wail !== me || c?.state !== 'running') return;
    const t = c.currentTime + Math.min(0.4, away(at, cam) / 900), q = me.q = c.createBufferSource(), f = me.f = c.createBiquadFilter(), v = me.v = c.createGain(), s = me.s = c.createStereoPanner(), w = me.w = c.createGain(); q.buffer = b; f.type = 'lowpass'; this._placeAlarm(me, cam, 0); q.connect(f).connect(v).connect(s).connect(this.roof); v.connect(w).connect(this.rev); q.onended = () => { for (const n of [q, f, v, s, w]) n.disconnect(); if (this.wail === me) this.wail = null; }; q.start(t);
  }
  /** It is cut off: the command post has fallen, or the player has left the field. */
  allClear() { const m = this.wail; this.wail = null; if (!m?.q || !this.ctx) return; const T = this.ctx.currentTime; m.v.gain.cancelScheduledValues(T); m.v.gain.setTargetAtTime(0, T, 0.2); m.q.stop(T + 1.2); }
  /** The farther off, the softer and the duller, and the more of it comes back from the hills. */
  _placeAlarm(m, cam, ease = 0.15) { const T = this.ctx.currentTime, d = away(m.at, cam), dx = m.at.x - cam.x, dz = m.at.z - cam.z, set = (p, v) => { if (ease) p.setTargetAtTime(v, T, ease); else p.value = v; }; set(m.v.gain, blare(d) * (m.still ? ALARM.still : 1)); set(m.f.frequency, this.now?.roof ? ALARM.roof : clamp(9000 * Math.exp(-d / 170), 1700, 9000)); set(m.s.pan, clamp((-dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw)) / (d + 30), -0.6, 0.6)); set(m.w.gain, 0.25 + 0.55 * clamp(d / 300)); }
  /** Where a voice comes from and how loud it is. It follows the camera while he is still speaking. */
  _place(q, cam, ease = 0.08) { const T = this.ctx.currentTime, d = away(q.at, cam), dx = q.at.x - cam.x, dz = q.at.z - cam.z, set = (p, v) => { if (ease) p.setTargetAtTime(v, T, ease); else p.value = v; }; set(q.v.gain, 1.7 * carry(d)); set(q.f.frequency, clamp(11000 * Math.exp(-d / 60), 2200, 11000)); set(q.s.pan, clamp((-dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw)) / (d + 14), -0.8, 0.8)); }
  listen(cam, still = false) { this._pulse(); if (this.wail?.q && this.ctx) { this.wail.still = still; this._placeAlarm(this.wail, cam); } if (this.ctx) for (const q of this.talk) if (q.v && q.end > this.ctx.currentTime) this._place(q, cam); }
  /** Loudness, pan and dullness of something at x, z. Returns null when it cannot be heard or too much of it plays. */
  _at(x, z, cam, kind, gap, reach) { if (!this.ctx || this.ctx.state !== 'running') return null; const T = this.ctx.currentTime, dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz, cam.y * 0.8), g = reach / (reach + d * 1.6) - 0.05; if (!(g > 0.012)) return null; const band = `${kind}${g > 0.5 ? 2 : g > 0.2 ? 1 : 0}`, last = this.busy.get(band) || 0; if (T - last < gap * (0.5 + (1 - g))) return null; this.busy.set(band, T); /* near, farther and far away each have their own turn: the din at the far end must not swallow the gun beside you */ const r = Math.cos(cam.yaw), f = Math.sin(cam.yaw), side = -dx * r + dz * f; return { g, pan: clamp(side / (d + 8), -0.9, 0.9), dull: clamp(9000 * Math.exp(-d / 110) + 420, 400, 14000), late: d / 900 }; }
  _voice(p, t) { const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(), s = c.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = p.dull; s.pan.value = p.pan; g.gain.value = 0; g.connect(f).connect(s).connect(this.duck); const w = c.createGain(); w.gain.value = 0.5; s.connect(w).connect(this.rev); void t; g.off = () => { for (const n of [g, f, s, w]) n.disconnect(); }; return g; }
  /** What has been heard is taken apart at once. Left to the browser, thousands of silent leftovers pile up in a long fight, until the sound breaks off. */
  _gone(src, dst, ...rest) { dst.parts = (dst.parts || 0) + 1; src.onended = () => { for (const n of [src, ...rest]) n.disconnect(); if (--dst.parts <= 0) dst.off?.(); }; }
  _burst(dst, t, { buf = this.noise, type = 'lowpass', f0 = 4000, f1 = 300, q = 0.8, a = 1, dur = 0.2, att = 0.001 }) { const c = this.ctx, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f0, t); k.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(k).connect(g).connect(dst); this._gone(s, dst, k, g); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02); }
  _tone(dst, t, { type = 'sine', f0 = 120, f1 = 40, a = 0.8, dur = 0.2, att = 0.002 }) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(dst); this._gone(o, dst, g); o.start(t); o.stop(t + dur + 0.02); }
  shot(w, p) { const loud = p.g * (w === 'mg42' ? 0.42 : w === 'mp40' ? 0.34 : w === 'flak38' ? 0.5 : w === 'kar98' ? 0.8 : 0.6); if (this._kept(['mg42', 'mp40', 'flak38', 'kar98'].includes(w) ? w : 'gewehr', p, loud)) return; const v = this._voice(p); v.gain.value = loud; this._crack(w, v, this.ctx.currentTime + p.late, 0.92 + Math.random() * 0.16); }
  /** The report of one weapon, put together from noise and a thump. */
  _crack(w, v, t, r) {
    if (w === 'flak38') { this._burst(v, t, { f0: 3400 * r, f1: 260, a: 1, dur: 0.13 }); this._tone(v, t, { f0: 130 * r, f1: 42, a: 0.9, dur: 0.1 }); } else if (w === 'kar98') { this._burst(v, t, { f0: 8200 * r, f1: 300, a: 1, dur: 0.24 }); this._burst(v, t + 0.05, { type: 'bandpass', f0: 1100, f1: 180, a: 0.6, dur: 0.75 }); this._tone(v, t, { f0: 150 * r, f1: 38, a: 1, dur: 0.16 }); } else if (w === 'mg42') { this._burst(v, t, { f0: 5200 * r, f1: 500, a: 0.9, dur: 0.085 }); this._tone(v, t, { f0: 190 * r, f1: 60, a: 0.7, dur: 0.06 }); } else if (w === 'mp40') { this._burst(v, t, { f0: 3600 * r, f1: 420, a: 0.8, dur: 0.09 }); this._tone(v, t, { f0: 160 * r, f1: 70, a: 0.5, dur: 0.05 }); } else { this._burst(v, t, { f0: 7500 * r, f1: 380, a: 1, dur: 0.2 }); this._burst(v, t + 0.02, { type: 'bandpass', f0: 900, f1: 240, a: 0.5, dur: 0.42 }); this._tone(v, t, { f0: 170 * r, f1: 45, a: 0.9, dur: 0.12 }); }
  }
  boom(size, p) { const k = clamp(size / 7, 0.35, 2.2), loud = p.g * (0.75 + 0.45 * k), near = BOOMS.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a)); if (this._kept(`boom${near}`, p, loud, Math.min(20000, p.dull * 1.2))) return; const v = this._voice({ ...p, dull: p.dull * 1.2 }); v.gain.value = loud; this._roar(k, v, this.ctx.currentTime + p.late); }
  /** Gunfire from beyond the horizon, while an army moves on the map of Europe. */
  rumble(size) { if (this.ctx?.state !== 'running') return; for (const [w, k] of [[0, 1], [0.34, 0.6], [0.9, 0.75]]) this.boom(size * k, { g: 0.2 * k, pan: (Math.random() - 0.5) * 0.7, dull: 240, late: w + Math.random() * 0.2 }); }
  _roar(k, v, t) { this._burst(v, t, { f0: 5200, f1: 120, a: 1, dur: 0.5 + 0.5 * k }); this._burst(v, t + 0.03, { buf: this.brown, f0: 900, f1: 60, a: 1, dur: 1.1 + 1.1 * k }); this._tone(v, t, { f0: 95, f1: 24, a: 1, dur: 0.5 + 0.4 * k }); this._burst(v, t + 0.35, { type: 'bandpass', f0: 2600, f1: 900, q: 0.4, a: 0.12, dur: 1.1, att: 0.25 }); }
  /** A deep roar, nothing that hisses. */
  _whoosh(v, t) { this._burst(v, t, { buf: this.brown, f0: 700, f1: 240, a: 0.9, dur: 0.5, att: 0.12 }); this._burst(v, t + 0.05, { buf: this.brown, type: 'bandpass', f0: 420, f1: 180, q: 0.6, a: 0.7, dur: 0.45, att: 0.1 }); }
  whistle(p, dur) { const t = this.ctx.currentTime, v = this._voice(p); v.gain.value = p.g * 0.16; this._tone(v, t, { f0: 1900, f1: 520, a: 0.7, dur, att: dur * 0.6 }); }
  siren(p) { const c = this.ctx, t = c.currentTime, v = this._voice(p), o = c.createOscillator(), g = c.createGain(); v.gain.value = 0.3; o.type = 'sawtooth'; o.frequency.setValueAtTime(240, t + 1.2); o.frequency.linearRampToValueAtTime(880, t + 4.4); o.frequency.linearRampToValueAtTime(420, t + 7); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 3.2); g.gain.setValueAtTime(0.7, t + 4.7); g.gain.exponentialRampToValueAtTime(0.001, t + 7.5); o.connect(g).connect(v); this._gone(o, v, g); o.start(t); o.stop(t + 7.6); this._burst(v, t, { buf: this.brown, f0: 500, f1: 300, a: 0.9, dur: 9, att: 4 }); }
  /** Interface sounds. */
  ui(k) {
    if (!this.ctx) return; const t = this.ctx.currentTime, v = this.ctx.createGain(); v.gain.value = 0.12; v.connect(this.out); v.off = () => v.disconnect();
    if (k === 'no') this._tone(v, t, { f0: 150, f1: 110, a: 0.7, dur: 0.12 }); else if (k === 'buy') { v.gain.value = 0.17; this._tone(v, t, { f0: 150, f1: 62, a: 1, dur: 0.12 }); for (const [w, f, a] of [[0.045, 1480, 0.34], [0.115, 1975, 0.4]]) this._tone(v, t + w, { type: 'triangle', f0: f, f1: f * 0.985, a, dur: 0.16 }); } /* a thump and two coins */ else if (k === 'medal') { v.gain.value = 0.2; this._burst(v, t, { f0: 900, f1: 240, a: 0.5, dur: 0.06 }); for (const [w, f, a, d] of [[0, 1180, 0.3, 0.5], [0.004, 2790, 0.2, 0.34], [0.006, 4420, 0.1, 0.2], [0.09, 1245, 0.13, 0.4], [0.094, 2940, 0.08, 0.26]]) this._tone(v, t + w, { type: 'sine', f0: f, f1: f * 0.996, a, dur: d }); } /* metal laid on wood, and it settles */ else if (k === 'place' || k === 'buy' || k === 'learn') { this._tone(v, t, { f0: 140, f1: 60, a: 1, dur: 0.12 }); this._burst(v, t, { f0: 1200, f1: 300, a: 0.4, dur: 0.1 }); } else if (k === 'click' || k === 'order') this._burst(v, t, { type: 'bandpass', f0: 2000, f1: 1100, q: 2, a: 0.6, dur: 0.045 });
  }
  /** The player's round on something of ours: a short dull knock, lower on sandbags than on steel. Nothing rings on. */
  _struck(v, cam) { const K = { steel: [620, 300, 0.5, 0.09], wood: [330, 150, 0.5, 0.07], stone: [420, 190, 0.35, 0.06], bags: [150, 70, 0.5, 0.08] }[v.surf], p = K && this._at(v.tx, v.tz, cam, 'struck', 0.05, 60); if (!p) return; const g = this._voice({ ...p, dull: Math.min(3200, p.dull) }), T = this.ctx.currentTime + 0.05 + p.late; g.gain.value = 0.55 * p.g; this._tone(g, T, { type: 'triangle', f0: K[0], f1: K[1], a: K[2], dur: K[3] }); this._burst(g, T, { type: 'bandpass', f0: K[0] * 2.4, f1: K[0], q: 1.5, a: 0.6, dur: 0.03 }); }
  /** Only weapons and what they do to things make a sound here. Creatures are silent: you hear the men who see them. */
  event(v, cam) {
    if (!this.ctx || this.ctx.state !== 'running') return; let p; const T = this.ctx.currentTime, at = (kind, gap, reach) => (p = this._at(v.x, v.z, cam, kind, gap, reach)), near = { g: 1, pan: 0.05, dull: 12000, late: 0 };
    switch (v.t) {
      case 'shot': if (v.hero) { this.shot(v.w, near); this._struck(v, cam); } else if (at(v.w, v.w === 'mg42' ? 0.055 : v.w === 'flak38' ? 0.07 : 0.075, v.w === 'flak38' || v.w === 'kar98' ? 85 : 46)) this.shot(v.w, p); break;
      case 'flame': if (at('flame', 0.16, 48) && !this._kept('flame', p, p.g * 0.75, Math.min(1500, p.dull))) { const g = this._voice({ ...p, dull: Math.min(1500, p.dull) }); g.gain.value = p.g * 0.75; this._whoosh(g, T + p.late); } break;
      case 'fireball': if (at('blast', 0.07, 90)) this.boom(2, p); break;
      case 'cannon': if (at('cannon', 0.08, 110)) this.boom(v.w === 'mortar' ? 2.6 : 5, p); break;
      case 'stun': if (at('stun', 0.2, 130)) { const g = this._voice({ ...p, dull: p.dull * 1.6 }); g.gain.value = p.g * 1.1; this._burst(g, this.ctx.currentTime + p.late, { f0: 9000, f1: 1400, a: 1, dur: 0.16 }); this._tone(g, this.ctx.currentTime + p.late, { f0: 210, f1: 60, a: 0.8, dur: 0.14 }); this._tone(g, this.ctx.currentTime + p.late + 0.05, { f0: 3900, f1: 3850, a: 0.1, dur: 1.1 }); } break; // a crack, then the ringing in the ears
      case 'blast': if (!['spit', 'slam', 'erupt'].includes(v.k) && at('blast', 0.07, 130)) this.boom(v.k === 'gas' ? 2.5 : v.r, p); break;
      case 'clang': if (at('clang', v.big ? 0.05 : 0.14, v.big ? 95 : 42)) { const g = this._voice({ ...p, dull: Math.min(v.big ? 2600 : 3200, p.dull) }), t = T + p.late, k = v.big ? 0.55 : 1; g.gain.value = p.g * (v.big ? 0.9 : 0.3); for (const [f, a, d] of [[410, 0.5, 0.16], [655, 0.3, 0.11], [1040, 0.16, 0.07]]) this._tone(g, t, { type: 'triangle', f0: f * k * (0.94 + Math.random() * 0.12), f1: f * k * 0.9, a, dur: d * (v.big ? 3.2 : 1) }); this._burst(g, t, { type: 'bandpass', f0: 1500 * k, f1: 500, q: 1.2, a: 0.7, dur: 0.04 }); } break; // steel as thick as a hand, hollow inside
      case 'slap': case 'lash': if (at('slap', 0.12, 60)) { const g = this._voice({ ...p, dull: Math.min(1500, p.dull) }), t = T + p.late; g.gain.value = p.g * 0.9; this._tone(g, t, { f0: 105, f1: 42, a: 1, dur: 0.2 }); this._burst(g, t, { f0: 900, f1: 180, a: 0.7, dur: 0.14 }); } break; // as heavy as a tree trunk on sand
      case 'coil': case 'squeeze': case 'slam': if (at('crush', v.t === 'squeeze' ? 0.45 : 0.1, 90)) { const g = this._voice({ ...p, dull: Math.min(2200, p.dull) }), t = T + p.late, big = v.t === 'slam', w = Math.random(); g.gain.value = p.g * (big ? 1 : 0.55); for (const [f, a, d] of [[92, 0.5, 0.5], [147, 0.34, 0.42], [263, 0.2, 0.3]]) this._tone(g, t + w * 0.05, { type: 'sawtooth', f0: f * (0.9 + 0.25 * w), f1: f * (0.62 + 0.2 * w), a: a * 0.5, dur: d * (big ? 1.3 : 1) }); this._burst(g, t, { type: 'bandpass', f0: 700, f1: 240, q: 1.5, a: big ? 1 : 0.45, dur: big ? 0.35 : 0.22 }); if (big) this._tone(g, t, { f0: 80, f1: 34, a: 1, dur: 0.35 }); } break; // steel that is being bent
      case 'incoming': if (['arty', 'mortar', 'bomb'].includes(v.k) && at('whistle', 0.4, 50)) this.whistle(p, Math.min(1.8, v.T)); break;
      case 'wreck': if (at('wreck', 0.15, 70)) { if (v.tip != null) { const t = T + p.late, g = this._voice({ ...p, dull: Math.min(1800, p.dull) }); g.gain.value = p.g * 0.8; for (const [d, f, a] of [[0, 190, 0.5], [0.42, 150, 0.45], [0.8, 210, 0.5], [1.1, 130, 0.6], [1.35, 170, 0.6]]) this._tone(g, t + d, { f0: f, f1: f * 0.45, a, dur: 0.22 }); p.late += 1.55; } if (v.blown) { this.boom(11, p); const t = T + p.late + 2, g = this._voice({ ...p, dull: Math.min(4200, p.dull) }); g.gain.value = p.g * 0.7; for (const [d, f, a] of [[0, 96, 0.9], [0.01, 233, 0.5], [0.02, 417, 0.3], [0.46, 110, 0.4], [0.47, 262, 0.25]]) this._tone(g, t + d, { f0: f, f1: f * 0.92, a, dur: 0.5 }); /* and the turret comes down on the hull */ } else this.boom(3, p); } break; // a tower groans first, and is on the ground a moment later
      case 'reload': if (v.hero || at('reload', 0.3, 9)) { const g = this._voice(v.hero ? near : p); g.gain.value = v.hero ? 0.5 : p.g * 0.4; for (const [d, f] of [[0.15, 1800], [0.7, 1300], [1.7, 2400], [1.95, 1700]]) this._burst(g, T + d, { type: 'bandpass', f0: f, f1: f * 0.6, q: 3, a: 0.9, dur: 0.06 }); } break;
      case 'bolt': { const g = this._voice(near); g.gain.value = 0.42; for (const [d, f] of [[0.36, 2300], [0.5, 1300], [0.86, 1500], [1.02, 2500]]) this._burst(g, T + d, { type: 'bandpass', f0: f, f1: f * 0.6, q: 3, a: 0.9, dur: 0.05 }); break; }
      case 'click': { const g = this._voice(near); g.gain.value = 0.35; this._burst(g, T, { type: 'bandpass', f0: 3200, f1: 2200, q: 4, a: 0.9, dur: 0.03 }); break; }
      case 'flareup': if (at('flare', 0.3, 90)) this.whistle(p, 1.6); break;
      case 'stuka': this.siren({ g: 1, pan: 0, dull: 5000, late: 0 }); break;
      case 'scramble': if (at('engine', 1, 200)) { this.engines(17, 0.1 + 0.45 * p.g, 0); } break;
      case 'ju52': this.engines(9, 0.55, 1); break;
      case 'fall': for (let i = 0; i < 5; i++) setTimeout(() => this.boom(12, { ...near, pan: (Math.random() - 0.5) * 0.6, dull: 9000 }), i * 280); break;
      default:
    }
  }
  /** Propellers coming over: one plane, or a sky full of them. */
  /** Lets a running sound die away. */
  hush(g, s = 2) { if (!g || !this.ctx) return; const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, s / 3); }
  engines(dur, loud, many) {
    if (!this.ctx) return null; const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), end = t + dur; f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(900, t + dur * 0.5); f.frequency.linearRampToValueAtTime(260, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + dur * 0.45); g.gain.setValueAtTime(loud, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, end); f.connect(g).connect(this.duck);
    for (let i = 0; i < 3 + many * 2; i++) { const o = c.createOscillator(), v = c.createGain(), h = (i % 3 === 2 ? 112 : 56) * (1 + ((i * 7) % 5 - 2) * 0.011); o.type = 'sawtooth'; o.frequency.setValueAtTime(h * 1.03, t); o.frequency.linearRampToValueAtTime(h * 0.96, end); v.gain.value = 0.34 / Math.sqrt(3 + many * 2); o.connect(v).connect(f); o.start(t); o.stop(end); } const n = c.createBufferSource(), k = c.createGain(); n.buffer = this.brown; n.loop = true; k.gain.value = 0.35; n.connect(k).connect(f); n.onended = () => { n.disconnect(); k.disconnect(); f.disconnect(); g.disconnect(); }; n.start(t); n.stop(end); return g;
  }
}
