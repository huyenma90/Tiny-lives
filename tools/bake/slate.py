# python slate.py <out dir> : the slates on the roofs of the village, made from noise, 2 m by 2 m without a seam. No photograph is used.
import sys, os, numpy as np
from PIL import Image
out = sys.argv[1]; N = 2048; R = np.random.default_rng(7); y, x = np.mgrid[0:N, 0:N] / N
def noise(f, oct=5, sx=1, sy=1, seed=0):
    r = np.random.default_rng(seed); a = np.zeros((N, N)); w = 1; t = 0
    for o in range(oct):
        nx, ny = int(f * sx * 2 ** o), int(f * sy * 2 ** o)
        if max(nx, ny) > N // 2: break
        g = r.random((ny, nx)); X, Y = x * nx, y * ny; i, j = X.astype(int), Y.astype(int); u, v = X - i, Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); i1, j1 = (i + 1) % nx, (j + 1) % ny
        a += w * ((g[j, i] * (1 - u) + g[j, i1] * u) * (1 - v) + (g[j1, i] * (1 - u) + g[j1, i1] * u) * v); t += w; w *= 0.5
    return a / t
ROWS, COLS = 16, 10; row = np.minimum((y * ROWS).astype(int), ROWS - 1); fy = y * ROWS - row # fy 0: upper edge of what shows, 1: the lower lip
H = np.zeros((N, N)); T = np.zeros((N, N)); ID = np.zeros((N, N), int); edge = np.ones((N, N)); wob = (noise(24, 3, seed=3) - 0.5) * 0.10; lip = np.zeros((N, N))
for r in range(ROWS):
    m = row == r; cuts = (np.arange(COLS) + (0.5 if r % 2 else 0) + R.uniform(-0.16, 0.16, COLS)) / COLS; cuts = np.sort(cuts % 1); X = (x[m] + wob[m] / COLS) % 1; k = np.searchsorted(cuts, X) % COLS; lo = cuts[k - 1]; hi = cuts[k]; w = (hi - lo) % 1; d = (X - lo) % 1; ID[m] = r * COLS + k; edge[m] = np.minimum(d, w - d) * N; T[m] = d / w
rnd = lambda s: np.random.default_rng(s).random(ROWS * COLS)[ID]
drop = (rnd(1) - 0.5) * 0.10 + (rnd(2) > 0.95) * 0.12; chip = (noise(60, 3, seed=5) - 0.5) * 0.16 * (rnd(4) > 0.55); low = np.clip((1 - fy) + drop * 0 + chip * (fy > 0.75), 0, 1) # distance to the lower lip
H = fy * 1.0 + (rnd(6) - 0.5) * 0.35 + (rnd(7) - 0.5) * 0.5 * (T - 0.5) + 0.10 * noise(40, 5, 1, 2.2, 8) + 0.05 * noise(220, 2, seed=9)
gap = np.clip(1 - edge / 7, 0, 1); H -= gap * 0.9; lip = np.clip(1 - (1 - fy + chip * 0.5) * N / ROWS / 6, 0, 1); H -= lip * 0.55
gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 2.6; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * 2.6; nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); nrm = np.stack([-gx * nz, gy * nz], 2)
shade = 0.82 + 0.36 * rnd(10); c = np.array([0.255, 0.268, 0.30])[None, None] * shade[..., None]; warm = rnd(11)[..., None]; c = np.where(warm > 0.86, c * [1.16, 1.0, 0.86], c); c = np.where(warm < 0.12, c * [0.92, 1.03, 1.06], c)
c *= (0.78 + 0.44 * noise(30, 5, 1, 0.5, 12))[..., None]; c *= (1 - 0.72 * np.clip(1 - fy * 7, 0, 1) * 1)[..., None] # the shadow of the slate above
c *= (1 - 0.75 * gap)[..., None]; c += (lip * 0.10 * (rnd(13) > 0.4))[..., None]
li = noise(14, 5, seed=14) * 0.6 + noise(70, 3, seed=15) * 0.4; lich = np.clip((li - 0.585) * 14, 0, 1) * (0.35 + 0.65 * noise(160, 2, seed=16)); c = c * (1 - 0.62 * lich[..., None]) + np.array([0.50, 0.49, 0.38]) * 0.62 * lich[..., None]
mo = noise(6, 4, seed=17) * 0.7 + 0.3 * noise(90, 3, seed=18); moss = np.clip((mo - 0.56) * 9, 0, 1) * np.clip(gap * 1.4 + np.clip(1 - fy * 3.2, 0, 1), 0, 1); c = c * (1 - 0.8 * moss[..., None]) + np.array([0.20, 0.24, 0.10]) * 0.8 * moss[..., None]
rough = np.clip(0.60 + 0.22 * noise(50, 4, seed=19) + 0.25 * moss + 0.16 * lich - 0.1 * (rnd(20) > 0.7), 0, 1)
b = (np.clip(c, 0, 1) * 255).round().astype(np.uint8); n = np.concatenate([(nrm * 0.5 + 0.5), rough[..., None]], 2); n = (np.clip(n, 0, 1) * 255).round().astype(np.uint8)
for a, k in ((b, ''), (n, 'n')):
    im = Image.fromarray(a)
    for size, ext, kw in ((2048, 'avif', dict(quality=90, subsampling='4:4:4', speed=6)), (1024, 'webp', dict(quality=90, method=5)), (512, 'webp', dict(quality=84, method=6))): (im if size == N else im.resize((size, size), Image.BOX)).save(f'{out}/slate-{size // 512}{k}.{ext}', **kw)
Image.fromarray(np.concatenate([b[:1024, :1024], n[:1024, :1024]], 1)).save(sys.argv[2], quality=90) if len(sys.argv) > 2 else None
