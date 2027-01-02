# python -I alarm.py <folder with the recordings, named <freesound number>.flac> <out folder>
# The alarm on the roof of the command post: pieces of one recorded siren, joined where its pitch is the same, so that it winds up, wails and runs down
# within half a minute. What is not the siren (traffic, birds, the hiss of the tape) is taken out.
#   for f in out/*.wav; do ffmpeg -i $f -ar 44100 -ac 1 -b:a 96k ${f%.wav}.mp3; done
import sys, os, numpy as np, soundfile as sf
from scipy.signal import stft, istft, butter, sosfiltfilt, resample_poly
from scipy.ndimage import uniform_filter
SRC, OUT = sys.argv[1:3]; SR = 48000
# name: recording, [from, to] in seconds, the lowest and the highest note worth keeping
CUTS = {
    'duc': (184323, [[0.3, 19.0], [48.0, 58.9]], 250, 5200),      # Cologne, a minute of up and down: the German alarm
    'cham': (157463, [[0.2, 14.6], [119.6, 135.2]], 180, 5200),   # slow and long
    'anh': (336640, [[0.6, 11.2], [35.2, 39.2], [53.6, 72.0]], 180, 5200),  # Devonport, England
    'phim': (438696, [[1.95, 26.6]], 180, 5600),                  # off the sound track of an old film: two notes a third apart
    'tay': (239498, [[3.7, 29.0]], 180, 6200),                    # turned by hand
}
def clean(x, most=10):
    """Takes `most` dB off whatever is no louder than the noise between the notes."""
    f, t, Z = stft(x, SR, nperseg=4096, noverlap=3072); P = np.abs(Z) ** 2; w = 31  # the noise: what lies between the harmonics, in each moment
    pad = np.pad(P, ((w, w), (0, 0)), mode='reflect'); floor = np.stack([np.percentile(pad[i:i + 2 * w + 1], 30, axis=0) for i in range(0, P.shape[0], 8)]); floor = np.repeat(floor, 8, 0)[:P.shape[0]]; floor = uniform_filter(floor, (17, 9))
    g = np.clip(1 - 2.5 * floor / (uniform_filter(P, (1, 3)) + 1e-16), 0, 1); g = 10 ** (-most / 20) + (1 - 10 ** (-most / 20)) * uniform_filter(g, (3, 3)); return istft(Z * g, SR, nperseg=4096, noverlap=3072)[1][:len(x)]
def join(parts, s=0.35):
    """Lays the pieces over one another for `s` seconds."""
    y = parts[0]; n = int(s * SR); up = np.sin(np.linspace(0, np.pi / 2, n))
    for p in parts[1:]: y = np.concatenate([y[:-n], y[-n:] * up[::-1] + p[:n] * up, p[n:]])
    return y
def even(x, top=0.55):
    """A siren heard across a town comes and goes with the wind. Here it stands on the roof, so the gusts are smoothed out, but not its own rise and fall."""
    n = int(0.4 * SR); e = np.sqrt(np.maximum(1e-12, np.convolve(x * x, np.hanning(n) / np.hanning(n).sum(), 'same'))); ref = np.percentile(e, 80); return x * np.clip((ref / e) ** top, 0.5, 2.2)
os.makedirs(OUT, exist_ok=True)
for name, (n, cuts, lo, hi) in CUTS.items():
    x, sr = sf.read(f'{SRC}/{n}.flac'); assert sr == SR; x = x if x.ndim == 1 else x.mean(1); x = sosfiltfilt(butter(4, [lo, hi], 'band', fs=SR, output='sos'), x); x = clean(x)
    y = even(join([x[int(a * SR):int(b * SR)] for a, b in cuts])); a, b = int(0.25 * SR), int(2.2 * SR); y[:a] *= np.linspace(0, 1, a) ** 2; y[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    y *= 0.17 / np.sqrt(np.mean(y[int(3 * SR):int(20 * SR)] ** 2)); y = np.tanh(y * 1.15) / 1.15; sf.write(f'{OUT}/{name}.wav', y / max(1, abs(y).max() / 0.89), SR, subtype='PCM_16'); print(name, round(len(y) / SR, 1), 's, peak', round(abs(y).max(), 2))
