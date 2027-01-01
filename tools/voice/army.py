# python army.py <Army Voice Pack folder> <raw folder of shout.py> <out.bin>   Puts the recorded soldiers and the made-up ones into one file for the game.
# The pack is by raketenfaust (raketenfaust.itch.io/army-voice-pack). Its licence allows a game to use and edit the clips but not to pass them on, so the folder itself never goes into this repository.
# The recorded clips are only trimmed and levelled. The made-up men get the colour of the recordings: the average spectrum of the shouts on either side is measured and the difference taken out.
# Lines added later: shout.py with LINES=... into an empty folder, this tool into a small file, then add.py. The pack is only needed if one of those lines has recorded clips. File layout: see pack.py.
import sys, os, json, struct, subprocess, glob, numpy as np
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); pack, raw, out = sys.argv[1:4]; SR = 24000
# The men never say "I" or "me" (js/lines.js), so those words are cut away: [from, to] in seconds.
CUT = {'08_NeedAmmo02': (0.115, 9), '08_NeedAmmo03': (0.142, 9), '08_NeedAmmo04': (0.145, 9), '08_NeedAmmo05': (0.115, 9), '07_CallMedic02': (0.185, 9), '07_CallMedic04': (0.19, 9), '07_CallMedic05': (0.17, 9), '03_Friendly03': (0, 0.52)}
S = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{LINES, RECORDED}} from '{HERE}/../../js/lines.js'; console.log(JSON.stringify([Object.fromEntries(Object.entries(LINES).map(([k, l]) => [k, l.length])), RECORDED]))"])); LEN, REC = S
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
jobs = json.load(open(f'{raw}/jobs.json')); files = [f'{v}-{k}-{i}' for v, k, i, _ in jobs]; few = len(jobs) < 800
if few: REC = {k: l for k, l in REC.items() if k in {j[1] for j in jobs}}
names = sorted({c for l in REC.values() for c in l}); men = {}
for c in names: a, b = CUT.get(c, (0, 9)); men[c] = trim(read(f'{pack}/{c}.wav')[int(a * SR):int(b * SR)])
with ThreadPoolExecutor(4) as ex: made = dict(zip(files, ex.map(lambda f: trim(read(f'{raw}/{f}.wav')), files)))
LOUD = [c for c in names if c[:2] in ('03', '07', '08', '19', '22', '23', '24', '25', '31', '32', '33', '42', '43', '44', '45', '47')]
# a handful of lines is no measure: those take what the whole set gave
if few: d = np.array([4.8, 5.4, 5.1, 3.6, 1.5, 0.7, 1.1, 1.3, 0.6, -0.8, -1.7, -2.7, -3.1, -3.3, -3.6, -4.2, -4.7, -4.7, -4.1, -2.7, -1.4, 0.8, 1.9, 2.9, 3.5, 3.7, 3.4, 2.8])
else: d = colour([men[c] for c in LOUD]) - colour([x for f, x in made.items() if f.split('-')[1] != 'watch']); d = np.clip(np.convolve(np.pad(d, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'), -7, 7); print('colour', d.round(1).tolist())
clips = {c: level(tint(x, 0 * d)) for c, x in men.items()} | {f: level(tint(x, d), 0.1 if '-watch-' in f else 0.135) for f, x in made.items()}
with ThreadPoolExecutor(4) as ex: data = dict(zip(clips, ex.map(mp3, clips.values())))
at, where, body = 0, {}, []
for c, b in data.items(): where[c] = (at, len(b)); body.append(b); at += len(b)
idx = {}
for (v, k, i, _), f in zip(jobs, files): idx.setdefault(k, []).append([i, v, *where[f]])
for k, l in REC.items(): idx.setdefault(k, []).extend([LEN[k] + n, v, *where[c]] for n, c in enumerate(l) for v in range(5)) # every man may shout the recorded words, whatever his own voice
j = json.dumps(idx, separators=(',', ':')).encode(); open(out, 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(body)); print(len(names), 'recorded,', len(files), 'made,', at // 1024, 'KB')
