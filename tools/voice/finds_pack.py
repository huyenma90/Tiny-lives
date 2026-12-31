# python -I finds_pack.py <folder with find-part-take.wav> <game>/assets/voice/finds <vi|en> [find,find]
# Turns the narrator's plain recordings of the commander's file into a ghost story told in the dark, one small file for each find: finds/<lang>-<find>.bin
# The voice comes down a little and slows, something an octave lower speaks very softly under it, a long dark room answers in the pauses, and a breath of that room rises before he begins.
# File: 'VOX1', uint32 length of the index, the index as JSON { find: { part: [start, bytes, seconds, lead, spoken] } }, then the MP3 clips. lead: seconds before the voice sets in. spoken: how long it speaks; what is left dies away.
import sys, os, json, struct, subprocess, glob
import numpy as np
src, out, L = sys.argv[1:4]; ONLY = sys.argv[4].split(',') if len(sys.argv) > 4 else None; R = 24000; LEAD, TAIL = 0.42, 1.5
DOWN = {'vi': 0.95, 'en': 0.94}[L]   # how far the voice comes down, and how much slower it gets with it
ORDER = {'t': 0, 'h': 1, 'f': 90, 'n': 91}
def ff(af, data=None, f=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *(['-i', f] if f else ['-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-']), '-af', af, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], input=None if data is None else data.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).astype(np.float64)
EDGE = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse'
VOICE = f'aresample=44100,{EDGE},asetrate={int(44100 * DOWN)},aresample=44100,highpass=f=62,bass=g=4:f=170:w=0.8,equalizer=f=3200:t=q:w=1.1:g=3,equalizer=f=8000:t=q:w=1.4:g=-3,acompressor=threshold=-24dB:ratio=2.6:attack=10:release=200:makeup=2'
UNDER = f'asetrate={R // 2},aresample={R},atempo=2.0,lowpass=f=700,highpass=f=45'
def room(secs=2.6, half=0.42):
    """An empty bunker: dense, dark, and darker the longer it rings."""
    n = int(secs * R); t = np.arange(n) / R; g = np.random.default_rng(1944); wet = np.zeros(n)
    for lo, hi, dec in ((90, 420, 1.0), (420, 1100, 0.72), (1100, 2600, 0.42)):
        F = np.fft.rfft(g.standard_normal(n)); q = np.fft.rfftfreq(n, 1 / R); F *= 1 / (1 + (lo / np.maximum(q, 1)) ** 6) / (1 + (q / hi) ** 6); b = np.fft.irfft(F, n); wet += b / b.std() * 10 ** (-3 * t / (secs * dec)) * (hi - lo) ** 0.35 / 10
    d = int(0.032 * R); wet *= np.minimum(1, t / 0.02); return np.concatenate([np.zeros(d), wet]) / np.sqrt((wet ** 2).sum())
def fold(a, b): n = len(a) + len(b); m = 1 << (n - 1).bit_length(); return np.fft.irfft(np.fft.rfft(a, m) * np.fft.rfft(b, m), m)[:n]
IR = room()
def tell(f):
    v = ff(VOICE, f=f); v = v / max(1e-9, np.sqrt((v[np.abs(v) > 0.02] ** 2).mean())) * 0.12; u = ff(UNDER, v)[:len(v)]; u = np.pad(u, (0, len(v) - len(u))); lead, tail = int(LEAD * R), int(TAIL * R); n = lead + len(v) + tail; dry, wet = np.zeros(n), np.zeros(n)
    dry[lead:lead + len(v)] = v + u * 10 ** (-17 / 20); r = fold(v + u * 0.5, IR); wet[lead:] = r[:n - lead] * 10 ** (-8.5 / 20)
    # the room holds back while he speaks and comes forward when he falls silent: every word stays clear, and the silences are never empty
    w = int(0.09 * R); e = np.sqrt(np.convolve(dry ** 2, np.ones(w) / w, 'same')); q = int(0.16 * R); e = np.convolve(e, np.hanning(q) / np.hanning(q).sum(), 'same'); wet *= 1 - 0.72 * np.minimum(1, e / 0.07)
    k = v[:int(0.5 * R)][::-1]; s = fold(k * np.linspace(0, 1, len(k)), IR)[::-1]; s = s[-(lead + len(k)):]; s = s[:lead + int(0.12 * R)] * np.linspace(0, 1, lead + int(0.12 * R)) ** 2; s[-int(0.12 * R):] *= np.linspace(1, 0, int(0.12 * R)); s = s / max(1e-9, np.abs(s).max()) * 0.05; wet[:len(s)] += s
    x = dry + wet; x[-int(1.1 * R):] *= np.linspace(1, 0, int(1.1 * R)) ** 1.5; x = np.tanh(x * 1.25) / 1.25; return x / max(1, np.abs(x).max() / 0.89), len(v) / R
def mp3(x): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
def write(name, idx, clips): j = json.dumps(idx, separators=(',', ':')).encode(); open(f'{out}/{L}-{name}.bin', 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(clips))
if __name__ == '__main__':
    os.makedirs(out, exist_ok=True); finds = {}
    for f in sorted(glob.glob(f'{src}/*.wav')): name, part = os.path.basename(f)[:-4].split('-')[:2]; finds.setdefault(name, {}).setdefault(part, f)
    for name, P in finds.items():
        if ONLY and name not in ONLY: continue
        idx, clips, at = {}, [], 0
        for part in sorted(P, key=lambda k: ORDER.get(k, 10 + int(k) if k.isdigit() else 99)): x, said = tell(P[part]); b = mp3(x); idx[part] = [at, len(b), round(len(x) / R, 2), LEAD, round(said, 2)]; clips.append(b); at += len(b)
        own = f'{src}/own-{name}.json'   # someone who speaks for himself: { part: [mp3 file, seconds] }, taken as it is
        if os.path.exists(own):
            for part, (m, secs) in json.load(open(own)).items(): b = open(m, 'rb').read(); idx[part] = [at, len(b), secs, 0, secs]; clips.append(b); at += len(b)
        write(name, {name: idx}, clips); print(L, name, len(clips), 'parts', at // 1024, 'KB', flush=True)
