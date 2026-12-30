# python -I rain.py <water drops.mp3> <rain-gutter-loop.mp3> <out.wav>
# Light rain put together drop by drop: several hundred recorded water drops, scattered in time and across the ears, over a very faint dripping roof.
# There is no steady hiss in it: the drops are dulled above a few kilohertz, and silence is left between them.
import sys, subprocess, numpy as np, soundfile as sf
drops, roof, out = sys.argv[1:4]; SR, L, PAD = 44100, 40, 1; R = np.random.default_rng(11); n = SR * L
def read(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(np.float64)
def band(x, lo, hi, soft=2): q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (q / hi) ** (2 * soft)) / np.sqrt(1 + (lo / np.maximum(q, 1e-3)) ** 6), len(x))
x = band(read(drops), 220, 9000); w = 220; e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)); one = []; last = -99
for i in range(4, len(e) - 30): # a clean drop: loud against what came before it, and quiet again soon after
    if i - last > 14 and e[i] > 4 * e[i - 4:i].mean() and e[i] > 0.006 and e[i + 12:i + 20].mean() < 0.25 * e[i:i + 3].max():
        s = x[i * w - 120:i * w + 4600].copy(); s[:80] *= np.linspace(0, 1, 80); s *= np.minimum(1, np.linspace(5, 0, len(s))); one.append(s / np.abs(s).max()); last = i
print('single drops', len(one)); mix = np.zeros((n, 2))
def lay(s, at, g, pan): i = (int(at * SR) + np.arange(len(s))) % n; a = (pan + 1) * np.pi / 4; np.add.at(mix, i, np.outer(s * g, [np.cos(a), np.sin(a)]))
def pitch(s, r): return np.interp(np.arange(0, len(s) - 1, r), np.arange(len(s)), s)
far = [band(np.pad(s, (0, 400)), 260, 1300) for s in one]; mid = [band(np.pad(s, (0, 400)), 240, 2300) for s in one]; near = [band(np.pad(s, (0, 400)), 220, 3400) for s in one]
gust = lambda t: 1 + 0.35 * np.sin(2 * np.pi * t / L) + 0.25 * np.sin(6 * np.pi * t / L + 1) # it comes and goes a little
for bank, rate, lo, hi, wide in ((far, 46, 0.03, 0.10, 0.9), (mid, 15, 0.05, 0.14, 0.8), (near, 3, 0.07, 0.17, 0.6)):
    for t in R.uniform(0, L, int(L * rate)):
        if R.uniform(0, 1.6) < gust(t): lay(pitch(bank[R.integers(len(bank))], R.uniform(0.7, 1.25)), t, np.exp(R.uniform(np.log(lo), np.log(hi))), R.uniform(-wide, wide))
bed = band(read(roof), 200, 900); bed = bed[SR:SR + n + SR]; f = np.linspace(0, 1, SR); bed[:SR] = bed[:SR] * f + bed[n:n + SR] * (1 - f); bed = bed[:n]; mix += np.outer(bed / np.sqrt((bed ** 2).mean()), [1, 1]) * 0.0035
mix *= 0.055 / np.sqrt((mix ** 2).mean()); mix = np.tanh(mix); print('peak', np.abs(mix).max(), 'rms', np.sqrt((mix ** 2).mean()))
sf.write(out, np.concatenate([mix[-SR * PAD:], mix, mix[:SR * PAD]]), SR)
