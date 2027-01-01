# python pack.py <en|vi> <raw folder> <out.bin> [Army Voice Pack folder]   Puts what the men shouted (shout.py, shout_vi.py) into one file for the game: assets/voice/en.bin or vi.bin.
# With the last argument the recorded soldiers of RECORDED in js/lines.js go in too (English only). That pack is by raketenfaust (raketenfaust.itch.io/army-voice-pack). Its licence allows a game
# to use and edit the clips but not to pass them on, so the folder itself never goes into this repository. Without it add.py keeps the recorded clips that are in the game already.
# The recorded clips are only trimmed and levelled. The made-up men get the colour of the recordings: the average spectrum of their shouts is measured and the difference to the recorded ones taken out.
# The file: 'VOX1', the length of the index, the index {line: [[wording, man, start, bytes], ...]} (lines on the radio start with r_, recorded wordings count from TAPE), then the clips one after another, MP3, 24 kHz.
import sys, os, json, struct, subprocess, glob, numpy as np
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); lang, raw, out = sys.argv[1:4]; pack = sys.argv[4] if len(sys.argv) > 4 and lang == 'en' else None; SR = 24000
# The men never say "I" or "me" (js/lines.js), so those words are cut away: [from, to] in seconds.
CUT = {'08_NeedAmmo02': (0.115, 9), '08_NeedAmmo03': (0.142, 9), '08_NeedAmmo04': (0.145, 9), '08_NeedAmmo05': (0.115, 9), '07_CallMedic02': (0.185, 9), '07_CallMedic04': (0.19, 9), '07_CallMedic05': (0.17, 9), '03_Friendly03': (0, 0.52)}
REC, TAPE = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{RECORDED, TAPE}} from '{HERE}/../../js/lines.js'; console.log(JSON.stringify([RECORDED, TAPE]))"]))
def read(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def frames(x, n=240): x = x[:len(x) // n * n].reshape(-1, n); return np.sqrt((x ** 2).mean(1)) + 1e-9
def trim(x, lead=0.015, tail=0.07): # the silence at both ends goes
    e = frames(x); on = np.where(e > e.max() * 0.02)[0]; a = max(0, on[0] * 240 - int(lead * SR)); b = min(len(x), (on[-1] + 1) * 240 + int(tail * SR)); x = x[a:b].copy(); n = 120; x[:n] *= np.linspace(0, 1, n); m = min(960, len(x)); x[-m:] *= np.linspace(1, 0, m); return x
def heard(x): e = frames(x); return np.sqrt((e[e > e.max() * 0.12] ** 2).mean())
def level(x, to=0.135): # evens out the loud and the soft a little, brings every clip to the same loudness and rounds off the peaks
    e = frames(x, 120); e = np.convolve(np.pad(e, 4, 'edge'), np.ones(9) / 9, 'valid'); g = np.minimum(1, (e / (0.5 * heard(x))) ** -0.35); g = np.interp(np.arange(len(x)), np.arange(len(g)) * 120 + 60, g); x = x * g; x = x * to / heard(x); return np.tanh(x * 0.9) / 0.9 if np.abs(x).max() > 0.5 else x
Q = np.geomspace(260, 10500, 28)
def colour(xs): # average spectrum in steps of a fifth of an octave, each clip counting the same
    r = []
    for x in xs: P = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); r.append([10 * np.log10(P[(f > q * 0.87) & (f < q * 1.15)].sum() / P[f > 220].sum() + 1e-9) for q in Q])
    return np.mean(r, 0)
def tint(x, db): f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) * 10 ** (np.interp(np.log(np.maximum(f, 1)), np.log(Q), db) / 20) / np.sqrt(1 + (95 / np.maximum(f, 1)) ** 6), len(x))
def mp3(x): p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True); assert p.stdout, p.stderr; return p.stdout
jobs = json.load(open(f'{raw}/jobs.json')); files = [f'{v}-{k}-{i}' for v, k, i, _ in jobs]; few = len(jobs) < 600
if not pack: REC = {}
if few: REC = {k: l for k, l in REC.items() if k in {j[1] for j in jobs}}
names = sorted({c for l in REC.values() for c in l}); men = {}
for c in names: a, b = CUT.get(c, (0, 9)); men[c] = trim(read(f'{pack}/{c}.wav')[int(a * SR):int(b * SR)])
with ThreadPoolExecutor(4) as ex: made = dict(zip(files, ex.map(lambda f: trim(read(f'{raw}/{f}.wav')), files)))
PACK = np.array([-14.5, -10.0, -8.1, -9.6, -14.6, -12.4, -7.6, -7.0, -9.8, -14.9, -12.9, -12.8, -12.6, -12.1, -13.4, -15.7, -15.7, -15.4, -15.8, -18.1, -25.5, -28.7, -27.0, -23.4, -20.9, -21.2, -23.3, -26.1]) # colour() of the shouts in the pack (03, 07, 08, 19, 22 to 25, 31 to 33, 42 to 45, 47)
# a handful of lines is no measure: those take what the whole set gave
if few: d = np.array({'en': [4.8, 5.4, 5.1, 3.6, 1.5, 0.7, 1.1, 1.3, 0.6, -0.8, -1.7, -2.7, -3.1, -3.3, -3.6, -4.2, -4.7, -4.7, -4.1, -2.7, -1.4, 0.8, 1.9, 2.9, 3.5, 3.7, 3.4, 2.8], 'vi': [7.0, 7.0, 7.0, 5.3, 3.2, 2.6, 2.5, 2.1, 1.3, -0.1, -1.1, -2.4, -3.1, -3.2, -3.0, -3.4, -4.6, -5.1, -4.5, -2.5, 0.4, 4.7, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0]}[lang])
else: d = PACK - colour([x for f, x in made.items() if f.split('-')[1] != 'watch']); d = np.clip(np.convolve(np.pad(d, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'), -7, 7); print('colour', d.round(1).tolist())
clips = {c: level(tint(x, 0 * d)) for c, x in men.items()} | {f: level(tint(x, d), 0.1 if '-watch-' in f else 0.135) for f, x in made.items()}
with ThreadPoolExecutor(4) as ex: data = dict(zip(clips, ex.map(mp3, clips.values())))
at, where, body = 0, {}, []
for c, b in data.items(): where[c] = (at, len(b)); body.append(b); at += len(b)
idx = {}
for (v, k, i, _), f in zip(jobs, files): idx.setdefault(k, []).append([i, v, *where[f]])
for k, l in REC.items(): idx.setdefault(k, []).extend([TAPE + n, v, *where[c]] for n, c in enumerate(l) for v in range(5)) # every man may shout the recorded words, whatever his own voice
j = json.dumps(idx, separators=(',', ':')).encode(); open(out, 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(body)); print(len(names), 'recorded,', len(files), 'made,', at // 1024, 'KB')
