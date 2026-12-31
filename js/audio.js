// A quiet night: the surf, light rain when it rains, the guns, the shells, and the men calling to one another. Nothing else.
// Surf and rain are recorded (assets/sound), the voices are spoken ahead of time (assets/voice, tools/voice), the weapons are made here.
// Music belongs to the title screen alone. The films have a narrator, who speaks over the same surf and rain.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** How far a shout carries, in metres, and how much of it is left at a distance: all of it within a few steps, none beyond. */
export const EARSHOT = 65;
export const carry = (d) => { const k = clamp(1 - Math.max(0, d - 5) / (EARSHOT - 5)); return k * k; };
/** Loudness of the title music against the surf. */
const TUNE = 0.8;
/** How near the surf sounds behind the title. */
export const SHORE = 0.62;
/** From the lens itself, height and all, so drawing back for the whole beach leaves the men behind. */
const away = (at, cam) => Math.hypot(at.x - cam.x, at.z - cam.z, cam.y - (at.y ?? cam.gy ?? 0) - 1.6);
export class Sound {
  constructor() { this.vol = 0.8; this.ctx = null; this.busy = new Map(); this.packs = {}; this.lang = 'vi'; this.talk = []; this.title = false; }
  /** Tries for sound the moment the page is there. Most browsers refuse until the visitor has pressed something, so then the very first click, touch or key brings it in. */
  wake() {
    this.title = true; this.start(); const on = ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'], go = () => { this.start(); if (!this.ctx || this.ctx.state === 'running') off(); }, off = () => on.forEach((n) => removeEventListener(n, go, true)); on.forEach((n) => addEventListener(n, go, true)); if (this.ctx) this.ctx.onstatechange = () => { if (this.ctx.state === 'running') { off(); if (this.title) this.mood({ sea: SHORE }); this.music(this.title); } };
  }
  /** Soft music for the title screen, faded in and out. It streams, so it costs neither waiting nor memory. */
  music(on) {
    this.title = on; const c = this.ctx; if (!c || c.state !== 'running') return; let m = this.tune; if (!m) { if (!on) return; const el = new Audio(new URL('../assets/sound/title.mp3', import.meta.url).href); el.loop = true; m = this.tune = { el, g: c.createGain() }; m.g.gain.value = 0; c.createMediaElementSource(el).connect(m.g).connect(this.out); }
    const T = c.currentTime; clearTimeout(m.off); m.g.gain.cancelScheduledValues(T); m.g.gain.setTargetAtTime(on ? TUNE : 0, T, on ? 1.4 : 0.8); if (on) m.el.play().catch(() => {}); else m.off = setTimeout(() => { m.el.pause(); m.el.currentTime = 0; }, 4500);
  }
  /** Sets the sound going, if the browser allows it by now. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.vol; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 7; k.attack.value = 0.003; k.release.value = 0.2; this.out.connect(k).connect(c.destination); this.fx = c.createGain(); this.fx.connect(this.out); this.amb = c.createGain(); this.amb.connect(this.out);
    const n = c.sampleRate * 3, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const br = this.brown = c.createBuffer(1, n, c.sampleRate), e = br.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * d[i]) / 1.02; e[i] = l * 3.5; } for (let i = 0; i < 4000; i++) { const f = i / 4000; e[n - 4000 + i] = e[n - 4000 + i] * (1 - f) + e[i] * f; }
    // an echo rolling along the bluff
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2) * (i < 600 ? i / 600 : 1); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.22; this.rev.connect(rg).connect(this.out);
    this.sea = c.createGain(); this.sea.gain.value = 0; this.far = c.createBiquadFilter(); this.far.type = 'lowpass'; this.far.frequency.value = 6000; this.far.connect(this.sea).connect(this.amb); this.rain = c.createGain(); this.rain.gain.value = 0; this.rain.connect(this.amb); this.duck = c.createGain(); this.duck.connect(this.fx); this.mouths = c.createGain(); this.mouths.connect(this.out); this._loop('sea', this.far, 46); this._loop('rain', this.rain, 40);
  }
  setVolume(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  /** A recording that joins up without a seam: the surf, and rain put together from single drops. */
  async _loop(name, to, len) { try { const b = await this.ctx.decodeAudioData(await (await fetch(new URL(`../assets/sound/${name}.mp3`, import.meta.url))).arrayBuffer()), q = this.ctx.createBufferSource(); q.buffer = b; q.loop = true; q.loopStart = 0.5; q.loopEnd = len + 0.5; q.connect(to); q.start(0, 0.5 + Math.random() * (len - 1)); } catch (e) { console.warn(`no ${name}`, e); } }
  /** How near the water is and how hard it rains, a few times a second. */
  mood({ sea = 0.4, rain = 0 }) { if (!this.ctx) return; const T = this.ctx.currentTime; this.sea.gain.setTargetAtTime(0.3 + 0.7 * sea, T, 0.6); this.far.frequency.setTargetAtTime(900 + 9000 * sea * sea, T, 0.6); this.rain.gain.setTargetAtTime(0.55 * Math.min(1.2, rain), T, 1.5); }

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
  /** How a recorded part of a find is laid out: how long before the voice sets in, how long it speaks, how long it dies away. */
  part(lang, film, k, pack) { const l = this.packs[`${pack}!`]?.idx[film]?.[k]; return l && this.ctx?.state === 'running' ? { lead: l[3] || 0, spoken: l[4] || l[2], tail: Math.max(0, l[2] - (l[3] || 0) - (l[4] || l[2])) } : null; }
  /** Something low and uneasy under the telling: a few deep tones that never quite agree. No noise in it. */
  dread(on) {
    const c = this.ctx; if (!c) return; let d = this.low; if (!d) { if (!on) return; const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 420; f.connect(g).connect(this.out); g.connect(this.rev); d = this.low = { g }; for (const [hz, v, sway] of [[73.4, 0.5, 0.05], [73.9, 0.4, 0.07], [110, 0.26, 0.043], [146.8, 0.16, 0.031], [155.6, 0.085, 0.023]]) { const o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), m = c.createGain(); o.type = hz < 100 ? 'triangle' : 'sine'; o.frequency.value = hz; a.gain.value = v; l.frequency.value = sway; m.gain.value = v * 0.7; l.connect(m).connect(a.gain); o.connect(a).connect(f); o.start(); l.start(); } }
    const T = c.currentTime; d.g.gain.cancelScheduledValues(T); d.g.gain.setTargetAtTime(on ? 0.03 : 0, T, on ? 1.8 : 0.7);
  }
  /** Reads one line of a film. Everything else steps back while he speaks. */
  async tell(lang, film, i, wait = 0.6, pack = `story-${lang}`) {
    this.quiet(pack.startsWith('finds') ? 0.35 : 0.05); /* a find is told in a room that rings on into the next sentence */ const c = this.ctx, P = this.packs[`${pack}!`], l = P?.idx[film]?.[i]; if (!l || !c || c.state !== 'running') return; const me = this.teller = { g: c.createGain() }, from = c.currentTime; let buf; try { buf = await c.decodeAudioData(P.b.slice(P.at + l[0], P.at + l[0] + l[1])); } catch { return; } if (this.teller !== me) return;
    const t = Math.max(c.currentTime, from + wait), w = c.createGain(), end = t + buf.duration; me.q = c.createBufferSource(); me.q.buffer = buf; w.gain.value = 0.1; me.g.gain.value = 1.15; me.q.connect(me.g).connect(this.out); me.g.connect(w).connect(this.rev); me.q.start(t); me.end = end;
    for (const [g, low] of [[this.amb, 0.5], [this.duck, 0.42], [this.mouths, 0.3]]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(low, Math.max(0, t - 0.2), 0.18); g.gain.setTargetAtTime(1, end, 0.5); }
  }
  /** The narrator stops, at once but without a click. */
  quiet(fade = 0.05) { const m = this.teller; this.teller = null; if (!m?.q || !this.ctx || m.end < this.ctx.currentTime) return; const T = this.ctx.currentTime; m.g.gain.setTargetAtTime(0, T, fade); m.q.stop(T + fade * 6); for (const g of [this.amb, this.duck, this.mouths]) { g.gain.cancelScheduledValues(T); g.gain.setTargetAtTime(1, T, 0.3); } }
  /** Says it aloud where he stands, louder the nearer the camera is, and not at all from far off. Two men at most speak at once, and a warning cuts in before small talk. */
  async say(clip, at, cam, urgent) {
    if (!this.ctx || this.ctx.state !== 'running' || !clip) return; const d = away(at, cam), g = carry(d); if (g < 0.004) return; const P = this.packs[`${this.lang}!`], T = this.ctx.currentTime; this.talk = this.talk.filter((q) => q.end > T); const loud = this.talk.filter((q) => q.urgent).length; if (this.talk.length >= 2 && !(urgent && loud < 2)) return; if (T - (this.lastSay || -9) < (urgent ? 0.35 : 1.3)) return;
    this.lastSay = T; const me = { end: T + 3, urgent, at }; this.talk.push(me);
    let buf = P.made.get(clip[2]); if (!buf) { try { buf = await this.ctx.decodeAudioData(P.b.slice(P.at + clip[2], P.at + clip[2] + clip[3])); } catch { return; } P.made.set(clip[2], buf); if (P.made.size > 90) P.made.delete(P.made.keys().next().value); }
    const c = this.ctx, t = c.currentTime + Math.min(0.25, d / 900), q = c.createBufferSource(), f = c.createBiquadFilter(), s = c.createStereoPanner(), v = c.createGain(), w = c.createGain(); q.buffer = buf; q.playbackRate.value = 0.97 + ((at.id * 37) % 9) * 0.009; f.type = 'lowpass'; Object.assign(me, { f, s, v }); this._place(me, cam, 0); w.gain.value = 0.2 + 0.4 * (1 - g); q.connect(f).connect(v).connect(s).connect(this.mouths); s.connect(w).connect(this.rev); q.start(t); me.end = t + buf.duration;
    if (!(this.teller?.end > t)) { this.duck.gain.setTargetAtTime(1 - (urgent ? 0.5 : 0.3) * Math.min(1, g * 2), t, 0.05); this.duck.gain.setTargetAtTime(1, t + buf.duration, 0.25); } // the guns step back a little so the words are heard
  }
  /** Which recording of a radio message to play: line i in this voice, or in any other if he never said it. */
  net(k, i, v) { const l = this.packs[`${this.lang}!`]?.idx[`r_${k}`]?.filter((c) => c[0] === i); return l?.find((c) => c[1] === v) || l?.[0] || null; }
  /** A message on the radio: the same everywhere on the field, narrow like a small loudspeaker, with the click of the key before and after. Nothing hisses. */
  async radio(clip) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const P = this.packs[`${this.lang}!`]; let buf = null; if (clip && P) try { buf = await c.decodeAudioData(P.b.slice(P.at + clip[2], P.at + clip[2] + clip[3])); } catch { buf = null; }
    const t = c.currentTime + 0.04, len = buf ? buf.duration : 0.25, g = c.createGain(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), pk = c.createBiquadFilter(), key = (at, f) => { const o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.45, at + 0.03); e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(0.3, at + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.045); o.connect(e).connect(g); o.start(at); o.stop(at + 0.06); };
    hp.type = 'highpass'; hp.frequency.value = 420; lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.9; pk.type = 'peaking'; pk.frequency.value = 1500; pk.gain.value = 5; g.gain.value = 0.62; g.connect(this.out); key(t, 900); key(t + len + 0.2, 620); if (!buf) return;
    const q = c.createBufferSource(); q.buffer = buf; q.connect(hp).connect(pk).connect(lp).connect(g); q.start(t + 0.12); if (this.teller?.end > t) return; this.duck.gain.setTargetAtTime(0.72, t, 0.06); this.duck.gain.setTargetAtTime(1, t + len + 0.1, 0.25);
  }
  /** Where a voice comes from and how loud it is. It follows the camera while he is still speaking. */
  _place(q, cam, ease = 0.08) { const T = this.ctx.currentTime, d = away(q.at, cam), dx = q.at.x - cam.x, dz = q.at.z - cam.z, set = (p, v) => { if (ease) p.setTargetAtTime(v, T, ease); else p.value = v; }; set(q.v.gain, 1.7 * carry(d)); set(q.f.frequency, clamp(11000 * Math.exp(-d / 60), 2200, 11000)); set(q.s.pan, clamp((-dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw)) / (d + 14), -0.8, 0.8)); }
  listen(cam) { if (this.ctx) for (const q of this.talk) if (q.v && q.end > this.ctx.currentTime) this._place(q, cam); }
  /** Loudness, pan and dullness of something at x, z. Returns null when it cannot be heard or too much of it plays. */
  _at(x, z, cam, kind, gap, reach) { if (!this.ctx || this.ctx.state !== 'running') return null; const T = this.ctx.currentTime, dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz, cam.y * 0.8), g = reach / (reach + d * 1.6) - 0.05; if (g <= 0.012) return null; const last = this.busy.get(kind) || 0; if (T - last < gap * (0.5 + (1 - g))) return null; this.busy.set(kind, T); const r = Math.cos(cam.yaw), f = Math.sin(cam.yaw), side = -dx * r + dz * f; return { g, pan: clamp(side / (d + 8), -0.9, 0.9), dull: clamp(9000 * Math.exp(-d / 110) + 420, 400, 14000), late: d / 900 }; }
  _voice(p, t) { const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(), s = c.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = p.dull; s.pan.value = p.pan; g.gain.value = 0; g.connect(f).connect(s).connect(this.duck); const w = c.createGain(); w.gain.value = 0.5; s.connect(w).connect(this.rev); void t; return g; }
  _burst(dst, t, { buf = this.noise, type = 'lowpass', f0 = 4000, f1 = 300, q = 0.8, a = 1, dur = 0.2, att = 0.001 }) { const c = this.ctx, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f0, t); k.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(k).connect(g).connect(dst); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02); }
  _tone(dst, t, { type = 'sine', f0 = 120, f1 = 40, a = 0.8, dur = 0.2, att = 0.002 }) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(dst); o.start(t); o.stop(t + dur + 0.02); }
  shot(w, p) { const t = this.ctx.currentTime + p.late, v = this._voice(p), r = 0.92 + Math.random() * 0.16; v.gain.value = p.g * (w === 'mg42' ? 0.42 : w === 'mp40' ? 0.34 : w === 'flak38' ? 0.5 : w === 'kar98' ? 0.8 : 0.6); if (w === 'flak38') { this._burst(v, t, { f0: 3400 * r, f1: 260, a: 1, dur: 0.13 }); this._tone(v, t, { f0: 130 * r, f1: 42, a: 0.9, dur: 0.1 }); return; } if (w === 'kar98') { this._burst(v, t, { f0: 8200 * r, f1: 300, a: 1, dur: 0.24 }); this._burst(v, t + 0.05, { type: 'bandpass', f0: 1100, f1: 180, a: 0.6, dur: 0.75 }); this._tone(v, t, { f0: 150 * r, f1: 38, a: 1, dur: 0.16 }); return; } if (w === 'mg42') { this._burst(v, t, { f0: 5200 * r, f1: 500, a: 0.9, dur: 0.085 }); this._tone(v, t, { f0: 190 * r, f1: 60, a: 0.7, dur: 0.06 }); } else if (w === 'mp40') { this._burst(v, t, { f0: 3600 * r, f1: 420, a: 0.8, dur: 0.09 }); this._tone(v, t, { f0: 160 * r, f1: 70, a: 0.5, dur: 0.05 }); } else { this._burst(v, t, { f0: 7500 * r, f1: 380, a: 1, dur: 0.2 }); this._burst(v, t + 0.02, { type: 'bandpass', f0: 900, f1: 240, a: 0.5, dur: 0.42 }); this._tone(v, t, { f0: 170 * r, f1: 45, a: 0.9, dur: 0.12 }); } }
  boom(size, p) { const t = this.ctx.currentTime + p.late, v = this._voice({ ...p, dull: p.dull * 1.2 }), k = clamp(size / 7, 0.35, 2.2); v.gain.value = p.g * (0.75 + 0.45 * k); this._burst(v, t, { f0: 5200, f1: 120, a: 1, dur: 0.5 + 0.5 * k }); this._burst(v, t + 0.03, { buf: this.brown, f0: 900, f1: 60, a: 1, dur: 1.1 + 1.1 * k }); this._tone(v, t, { f0: 95, f1: 24, a: 1, dur: 0.5 + 0.4 * k }); this._burst(v, t + 0.35, { type: 'bandpass', f0: 2600, f1: 900, q: 0.4, a: 0.12, dur: 1.1, att: 0.25 }); }
  whistle(p, dur) { const t = this.ctx.currentTime, v = this._voice(p); v.gain.value = p.g * 0.16; this._tone(v, t, { f0: 1900, f1: 520, a: 0.7, dur, att: dur * 0.6 }); }
  siren(p) { const c = this.ctx, t = c.currentTime, v = this._voice(p), o = c.createOscillator(), g = c.createGain(); v.gain.value = 0.3; o.type = 'sawtooth'; o.frequency.setValueAtTime(240, t + 1.2); o.frequency.linearRampToValueAtTime(880, t + 4.4); o.frequency.linearRampToValueAtTime(420, t + 7); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 3.2); g.gain.setValueAtTime(0.7, t + 4.7); g.gain.exponentialRampToValueAtTime(0.001, t + 7.5); o.connect(g).connect(v); o.start(t); o.stop(t + 7.6); this._burst(v, t, { buf: this.brown, f0: 500, f1: 300, a: 0.9, dur: 9, att: 4 }); }
  /** Interface sounds. */
  ui(k) {
    if (!this.ctx) return; const t = this.ctx.currentTime, v = this.ctx.createGain(); v.gain.value = 0.12; v.connect(this.out);
    if (k === 'no') this._tone(v, t, { f0: 150, f1: 110, a: 0.7, dur: 0.12 }); else if (k === 'buy') { v.gain.value = 0.17; this._tone(v, t, { f0: 150, f1: 62, a: 1, dur: 0.12 }); for (const [w, f, a] of [[0.045, 1480, 0.34], [0.115, 1975, 0.4]]) this._tone(v, t + w, { type: 'triangle', f0: f, f1: f * 0.985, a, dur: 0.16 }); } /* a thump and two coins */ else if (k === 'place' || k === 'buy' || k === 'learn') { this._tone(v, t, { f0: 140, f1: 60, a: 1, dur: 0.12 }); this._burst(v, t, { f0: 1200, f1: 300, a: 0.4, dur: 0.1 }); } else if (k === 'click' || k === 'order') this._burst(v, t, { type: 'bandpass', f0: 2000, f1: 1100, q: 2, a: 0.6, dur: 0.045 });
  }
  /** Only weapons and what they do to things make a sound here. Creatures are silent: you hear the men who see them. */
  event(v, cam) {
    if (!this.ctx || this.ctx.state !== 'running') return; let p; const T = this.ctx.currentTime, at = (kind, gap, reach) => (p = this._at(v.x, v.z, cam, kind, gap, reach)), near = { g: 1, pan: 0.05, dull: 12000, late: 0 };
    switch (v.t) {
      case 'shot': if (v.hero) this.shot(v.w, near); else if (at(v.w, v.w === 'mg42' ? 0.055 : v.w === 'flak38' ? 0.07 : 0.075, v.w === 'flak38' || v.w === 'kar98' ? 85 : 46)) this.shot(v.w, p); break;
      case 'flame': if (at('flame', 0.16, 48)) { const t = this.ctx.currentTime + p.late, g = this._voice({ ...p, dull: Math.min(1500, p.dull) }); g.gain.value = p.g * 0.75; this._burst(g, t, { buf: this.brown, f0: 700, f1: 240, a: 0.9, dur: 0.5, att: 0.12 }); this._burst(g, t + 0.05, { buf: this.brown, type: 'bandpass', f0: 420, f1: 180, q: 0.6, a: 0.7, dur: 0.45, att: 0.1 }); } break; // a deep roar, nothing that hisses
      case 'fireball': if (at('blast', 0.07, 90)) this.boom(2, p); break;
      case 'cannon': if (at('cannon', 0.08, 110)) this.boom(v.w === 'mortar' ? 2.6 : 5, p); break;
      case 'stun': if (at('stun', 0.2, 130)) { const g = this._voice({ ...p, dull: p.dull * 1.6 }); g.gain.value = p.g * 1.1; this._burst(g, this.ctx.currentTime + p.late, { f0: 9000, f1: 1400, a: 1, dur: 0.16 }); this._tone(g, this.ctx.currentTime + p.late, { f0: 210, f1: 60, a: 0.8, dur: 0.14 }); this._tone(g, this.ctx.currentTime + p.late + 0.05, { f0: 3900, f1: 3850, a: 0.1, dur: 1.1 }); } break; // a crack, then the ringing in the ears
      case 'blast': if (!['spit', 'slam', 'erupt'].includes(v.k) && at('blast', 0.07, 130)) this.boom(v.k === 'gas' ? 2.5 : v.r, p); break;
      case 'incoming': if (['arty', 'mortar', 'bomb'].includes(v.k) && at('whistle', 0.4, 50)) this.whistle(p, Math.min(1.8, v.T)); break;
      case 'wreck': if (at('wreck', 0.15, 70)) { if (v.tip != null) { const t = T + p.late, g = this._voice({ ...p, dull: Math.min(1800, p.dull) }); g.gain.value = p.g * 0.8; for (const [d, f, a] of [[0, 190, 0.5], [0.42, 150, 0.45], [0.8, 210, 0.5], [1.1, 130, 0.6], [1.35, 170, 0.6]]) this._tone(g, t + d, { f0: f, f1: f * 0.45, a, dur: 0.22 }); p.late += 1.55; } this.boom(3, p); } break; // a tower groans first, and is on the ground a moment later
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
    for (let i = 0; i < 3 + many * 2; i++) { const o = c.createOscillator(), v = c.createGain(), h = (i % 3 === 2 ? 112 : 56) * (1 + ((i * 7) % 5 - 2) * 0.011); o.type = 'sawtooth'; o.frequency.setValueAtTime(h * 1.03, t); o.frequency.linearRampToValueAtTime(h * 0.96, end); v.gain.value = 0.34 / Math.sqrt(3 + many * 2); o.connect(v).connect(f); o.start(t); o.stop(end); } const n = c.createBufferSource(), k = c.createGain(); n.buffer = this.brown; n.loop = true; k.gain.value = 0.35; n.connect(k).connect(f); n.start(t); n.stop(end); return g;
  }
}
