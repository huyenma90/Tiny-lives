// All sound is synthesised, so there is nothing to download.
let ac = null, master = null, muted = false, hum = null;
try { muted = localStorage.getItem('tl-mute') === '1'; } catch { /* private mode */ }
export const isMuted = () => muted;
export function setMuted(m) { muted = m; try { localStorage.setItem('tl-mute', m ? '1' : '0'); } catch { /* private mode */ } if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.05); }

export function unlock() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
    ambience();
  }
  if (ac.state === 'suspended') ac.resume();
}
function noise(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function ambience() {
  const n = ac.createBufferSource(); n.buffer = noise(4); n.loop = true;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170;
  hum = ac.createGain(); hum.gain.value = 0.14;
  n.connect(lp).connect(hum).connect(master); n.start();
  const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 49; g.gain.value = 0.035; o.connect(g).connect(master); o.start();
}
/** 0 = quiet night, 1 = they are at the door. */
export function tension(v) { if (hum) hum.gain.setTargetAtTime(0.12 + v * 0.35, ac.currentTime, 1.5); }
function env(g, at, a, peak, d) { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + d); }
function tone(f, at, d, peak, type = 'sine', to = f, pan = 0) {
  const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = type; p.pan.value = pan;
  o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(to, at + d); env(g, at, 0.006, peak, d); o.connect(g).connect(p).connect(master); o.start(at); o.stop(at + d + 0.1);
}
function burst(at, d, peak, freq, q = 1, pan = 0) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); n.buffer = noise(d + 0.05); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; p.pan.value = pan;
  env(g, at, 0.004, peak, d); n.connect(f).connect(g).connect(p).connect(master); n.start(at);
}
const S = {
  knock(pan) { [0, .19, .38].forEach((o) => { tone(150, ac.currentTime + o, 0.12, 0.6, 'sine', 70, pan); burst(ac.currentTime + o, 0.05, 0.35, 900, 1, pan); }); },
  scratch(pan) { for (let i = 0; i < 7; i++) burst(ac.currentTime + i * 0.23 + Math.random() * 0.08, 0.18, 0.28, 2300 + Math.random() * 1500, 4, pan); },
  ring(pan) { for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) { const at = ac.currentTime + r * 0.75 + i * 0.038; tone(1250, at, 0.05, 0.1, 'triangle', 1250, pan); tone(1580, at + 0.018, 0.05, 0.08, 'triangle', 1580, pan); } },
  bash(pan) { tone(80, ac.currentTime, 0.35, 0.9, 'sine', 36, pan); burst(ac.currentTime, 0.2, 0.6, 320, 1, pan); },
  groan() { const at = ac.currentTime, o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(74, at); o.frequency.linearRampToValueAtTime(58, at + 1.8); l.frequency.value = 17; lg.gain.value = 9; l.connect(lg).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 2; env(g, at, 0.5, 0.1, 1.5); o.connect(f).connect(g).connect(master); o.start(at); l.start(at); o.stop(at + 2.2); l.stop(at + 2.2); },
  door() { burst(ac.currentTime, 0.09, 0.3, 1800, 3); tone(300, ac.currentTime + 0.1, 0.5, 0.05, 'sawtooth', 190); },
  voice(pan) { [[310, 0], [260, .17]].forEach(([f, o]) => tone(f, ac.currentTime + o, 0.14, 0.13, 'triangle', f * 0.82, pan)); }, // somebody in the room clears their throat
  tick() { burst(ac.currentTime, 0.025, 0.14, 2600, 3); },
  pen() { burst(ac.currentTime, 0.12, 0.09, 4200, 1); burst(ac.currentTime + 0.14, 0.09, 0.07, 3800, 1); },
  power() { tone(190, ac.currentTime, 1.3, 0.3, 'sawtooth', 28); },
  heart() { tone(58, ac.currentTime, 0.16, 0.6, 'sine', 40); tone(52, ac.currentTime + 0.24, 0.2, 0.42, 'sine', 36); },
};
export function play(name, pan = 0) { if (ac && !muted && ac.state === 'running') S[name]?.(pan); }
