# python -I rain.py <folder with the CC0 recordings, named <freesound number>.wav> <out folder>
# Four loops of rain, each put together drop by drop from single recorded drops, so that none of them is a steady hiss:
#   rain-sky   the whole sky of it from far off: dull, even, soft
#   rain-sea   drops into water: every one rings like a small bubble
#   rain-sand  drops into wet sand: short dull pats, nothing rings
#   rain-soil  drops on grass and earth: crisp ticks on the blades, pats on the soil, here and there a puddle
# They differ in length, so they never fall into step. Each has a second of overlap at both ends; js/audio.js puts the loop points inside it.
#   for f in rain-sky rain-sea rain-sand rain-soil; do ffmpeg -i out/$f.wav -ar 44100 -b:a 96k ../../assets/sound/$f.mp3; done
import sys, numpy as np, soundfile as sf
src, out = sys.argv[1:3]; SR, PAD = 44100, 1
WATER = (162208, 68330, 119938, 257349); PAPER = (336407, 336409, 336410, 336412, 336413, 336414, 336415, 336417, 336419, 336420); BLADES = (398739, 79866, 395415)
def band(x, lo, hi, soft=2): q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (q / hi) ** (2 * soft)) / np.sqrt(1 + (lo / np.maximum(q, 1e-3)) ** 8), len(x))
def read(i): x, sr = sf.read(f'{src}/{i}.wav'); assert sr == SR; return x if x.ndim == 1 else x.mean(1)
def drops(ids, lo, hi, tail, rise, clean=0.5):
    """Single drops: loud against what came just before, and quieter again soon after. `tail`: how many seconds of each are kept."""
    w, got, m = 110, [], int(tail * SR)
    for i in ids:
        x = band(np.pad(read(i), (0, m)), lo, hi); e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)) + 1e-9; floor = np.median(e); last = -99
        for k in range(4, len(e) - m // w - 2):
            if k - last > 0.03 * SR / w and e[k] > rise * e[k - 4:k].mean() and e[k] > 3 * floor and e[k + m // w - 4:k + m // w].mean() < clean * e[k:k + 4].max():
                a = max(0, k * w - 90); s = x[a:a + m].copy(); s[:60] *= np.linspace(0, 1, 60); s *= np.minimum(1, np.linspace(3, 0, len(s))); got.append(s / np.sqrt((s ** 2).sum())); last = k
    return got
def pitch(s, r): return np.interp(np.arange(0, len(s) - 1, r), np.arange(len(s)), s)
class Loop:
    def __init__(me, secs, seed): me.L = secs; me.n = SR * secs; me.R = np.random.default_rng(seed); me.mix = np.zeros((me.n, 2)); me.ph = me.R.uniform(0, 6.28, 2)
    def gust(me, t): return 1 + 0.25 * np.sin(2 * np.pi * t / me.L + me.ph[0]) + 0.2 * np.sin(6 * np.pi * t / me.L + me.ph[1]) # it comes and goes a little
    def rain(me, bank, rate, lo, hi, wide, slow=(0.8, 1.25), dull=None):
        """`rate` drops a second, each as loud as something between `lo` and `hi`, more of them soft than loud."""
        if dull: bank = [band(np.pad(s, (0, 400)), 40, dull) for s in bank]
        for t in me.R.uniform(0, me.L, int(me.L * rate)):
            if me.R.uniform(0, 1.45) > me.gust(t): continue
            s = pitch(bank[me.R.integers(len(bank))], me.R.uniform(*slow)) * np.exp(me.R.uniform(np.log(lo), np.log(hi))); a = (me.R.uniform(-wide, wide) + 1) * np.pi / 4; np.add.at(me.mix, (int(t * SR) + np.arange(len(s))) % me.n, np.outer(s, [np.cos(a), np.sin(a)]))
    def bed(me, i, lo, hi, level, skip=0.4):
        """A recorded rain underneath, `level` against the drops, laid over itself in pieces so that it neither ends nor begins."""
        x = band(read(i), lo, hi)[int(skip * SR):-int(0.2 * SR)]; x /= np.sqrt((x ** 2).mean()); m = min(len(x), 5 * SR); e = np.sin(np.linspace(0, np.pi, m)); b = np.zeros((me.n, 2)); k = int(np.ceil(me.n / (m / 2)))
        for j in range(k):
            for ch in (0, 1): a = me.R.integers(0, len(x) - m + 1); np.add.at(b[:, ch], (int(j * me.n / k) + np.arange(m)) % me.n, x[a:a + m] * e)
        me.mix += b * level * np.sqrt((me.mix ** 2).mean()) / np.sqrt((b ** 2).mean())
    def save(me, name, loud=0.06):
        # all four equally loud to the ear, which hears little below 200 Hz and most at 3 kHz
        q = np.fft.rfftfreq(me.n, 1 / SR); ear = (q ** 2 / (q ** 2 + 180 ** 2)) * (1 + 0.6 * q ** 2 / (q ** 2 + 1700 ** 2)); heard = np.sqrt(np.mean([(np.fft.irfft(np.fft.rfft(me.mix[:, c]) * ear, me.n) ** 2).mean() for c in (0, 1)])); x = np.tanh(me.mix * loud / heard * 1.6) / 1.6; sf.write(f'{out}/{name}.wav', np.concatenate([x[-SR * PAD:], x, x[:SR * PAD]]), SR); print(name, 'peak %.2f rms %.3f' % (np.abs(x).max(), np.sqrt((x ** 2).mean())))

plink = drops(WATER, 500, 9000, 0.14, 4); pat = drops(PAPER, 240, 2600, 0.06, 2.5, 0.6); tick = drops(BLADES, 700, 7000, 0.035, 2.2); print('drops', len(plink), len(pat), len(tick))
sea = Loop(29, 3)
sea.rain(plink, 260, 0.05, 0.14, 0.95, (0.55, 1.1), 2600); sea.rain(plink, 50, 0.07, 0.24, 0.85, (0.5, 1.05), 4200); sea.rain(plink, 8, 0.18, 0.45, 0.6, (0.42, 0.9), 6500); sea.bed(50056, 450, 4200, 0.9); sea.save('rain-sea')
sand = Loop(27, 5)
sand.rain(pat, 380, 0.05, 0.13, 0.95, (1, 2.2), 1100); sand.rain(pat, 80, 0.08, 0.24, 0.85, (0.9, 1.9), 1600); sand.rain(pat, 9, 0.18, 0.4, 0.6, (0.9, 1.6), 2200); sand.bed(398739, 260, 1500, 0.9); sand.bed(50057, 700, 2400, 0.3); sand.save('rain-sand')
soil = Loop(31, 7)
soil.rain(tick, 260, 0.04, 0.12, 0.95, (0.6, 1.1), 2600); soil.rain(tick, 45, 0.06, 0.2, 0.85, (0.6, 1.1), 4000); soil.rain(tick, 6, 0.15, 0.36, 0.6, (0.6, 1.0), 5000); soil.rain(pat, 90, 0.08, 0.22, 0.8, (0.9, 1.6), 1300); soil.rain(plink, 1.6, 0.12, 0.26, 0.7, (0.5, 0.8), 3000); soil.bed(328995, 300, 4200, 1); soil.save('rain-soil')
sky = Loop(34, 9)
sky.rain(pat, 260, 0.06, 0.14, 1, (0.9, 1.9), 900); sky.rain(tick, 260, 0.05, 0.12, 1, (0.5, 0.9), 1500); sky.bed(323427, 260, 1600, 1.2); sky.save('rain-sky')
