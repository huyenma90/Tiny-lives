# python -I sea.py <folder with the CC0 wave recordings a01..a04, b01..b04 .flac> <out.wav>
# Lays single breaking waves over one another into a loop of calm surf: a slow far bed and nearer waves that come and go.
import sys, numpy as np, soundfile as sf
src, out = sys.argv[1:3]; SR, L, PAD = 44100, 46, 1; R = np.random.default_rng(7); n = SR * L; mix = np.zeros((n, 2))
W = [sf.read(f'{src}/{k}.flac')[0] for k in ('a01', 'a02', 'a03', 'a04', 'b01', 'b02', 'b03', 'b04')]
def slow(w, r): x = np.arange(0, len(w) - 1, r); i = x.astype(int); f = (x - i)[:, None]; return w[i] * (1 - f) + w[i + 1] * f
def low(w, hz): # one pole, twice
    k = 1 - np.exp(-2 * np.pi * hz / SR); y = np.zeros_like(w)
    for _ in range(2):
        s = np.zeros(2)
        for i in range(len(w)): s = s + k * (w[i] - s); y[i] = s
        w = y.copy()
    return y
def lay(w, at, g, pan, att, rel):
    m = len(w); e = np.minimum(1, np.arange(m) / (att * SR)) * np.minimum(1, (m - np.arange(m)) / (rel * SR)); e = np.sin(e * np.pi / 2) ** 2; w = w * e[:, None] * g * np.array([min(1, 1 - pan), min(1, 1 + pan)]); i = (int(at * SR) + np.arange(m)) % n; np.add.at(mix, i, w)
t = 0
while t < L: w = slow(W[R.integers(0, 4)], R.uniform(0.34, 0.5)); lay(low(w, R.uniform(700, 1500)), t, R.uniform(0.16, 0.26), R.uniform(-0.5, 0.5), 2.4, 2.8); t += R.uniform(1.3, 2.1)
t = 1.5 # each breaker: the fall, then a softer wash running up the sand, then almost nothing
while t < L - 5: p = R.uniform(-0.5, 0.5); g = R.uniform(0.7, 1.2); lay(low(slow(W[R.integers(0, 8)], R.uniform(0.5, 0.7)), R.uniform(2200, 4200)), t, g, p, 0.9, 2.2); lay(low(slow(W[R.integers(0, 4)], R.uniform(0.42, 0.55)), R.uniform(3200, 6000)), t + R.uniform(1.4, 2.0), g * 0.5, -p, 1.6, 3.2); t += R.uniform(6.2, 8.6)
mix *= 0.5 / np.sqrt((mix ** 2).mean()) * 0.16; mix = np.tanh(mix * 1.1) / 1.1; print('peak', abs(mix).max(), 'rms', np.sqrt((mix ** 2).mean()))
sf.write(out, np.concatenate([mix[-SR * PAD:], mix, mix[:SR * PAD]]), SR) # a second of overlap at each end, so the loop points can sit inside
