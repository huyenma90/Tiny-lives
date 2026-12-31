# python3 tools/bake/house.py : the stone, slate and plaster of the empty houses (assets/ground/house.webp), made from noise. No photograph is used.
# Every cell repeats without a seam. Four cells, laid out like kit.webp: stone | wood (taken from kit.webp) over slate | plaster. One cell covers 2.86 m of wall.
import numpy as np
from PIL import Image
N = 512; R = np.random.default_rng(1944); yy, xx = np.mgrid[0:N, 0:N]
def noise(f, seed, oct=4):
    r = np.random.default_rng(seed); out = np.zeros((N, N)); a = 1; t = 0
    for o in range(oct):
        k = f * 2 ** o; g = r.random((k + 1, k + 1)); g[-1] = g[0]; g[:, -1] = g[:, 0]; x = xx / N * k; y = yy / N * k; i = x.astype(int); j = y.astype(int); u = x - i; v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
        out += a * ((g[j, i] * (1 - u) + g[j, i + 1] * u) * (1 - v) + (g[j + 1, i] * (1 - u) + g[j + 1, i + 1] * u) * v); t += a; a *= 0.55
    return out / t
def stone():
    wx = xx + (noise(10, 1) - 0.5) * 16; wy = yy + (noise(8, 2) - 0.5) * 15; mortar = np.array([148, 137, 116.]); d = np.full((N, N), 1e9); hue = np.zeros((N, N, 3)); up = np.zeros((N, N))
    hs = R.integers(26, 48, 40).astype(float); hs = hs[:int(np.argmax(np.cumsum(hs) > N))]; hs *= N / hs.sum(); y0 = 0
    for h in hs:
        ws = h * R.uniform(1.0, 2.7, 40); ws = ws[:int(np.argmax(np.cumsum(ws) > N))]; ws *= N / ws.sum(); x0 = -R.uniform(0, 50)
        for w in ws:
            parts = [(x0, y0, w, h)]
            if h > 40 and R.random() < 0.3: parts = [(x0, y0, w, h / 2), (x0, y0 + h / 2, w, h / 2)]
            for (a, b, c, e) in parts:
                cx, cy = a + c / 2, b + e / 2; near = lambda v, m: (v - m + N * 1.5) % N - N / 2; qx = np.abs(near(wx, cx)) - c / 2 + 9; ny = near(wy, cy); qy = np.abs(ny) - e / 2 + 9; s = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - 9 + 2.6; m = s < d; d = np.where(m, s, d)
                base = [np.array([150, 139, 117.]), np.array([133, 126, 112.]), np.array([163, 148, 119.]), np.array([121, 118, 109.]), np.array([146, 127, 100.])][R.integers(0, 5)] * R.uniform(0.82, 1.1); hue[m] = base; up = np.where(m, -ny / e, up)
            x0 += w
        y0 += h
    face = np.clip(-d / 3.2, 0, 1); joint = np.clip((d + 1.2) / 3, 0, 1); grain = noise(48, 5, 3)[..., None]; big = noise(5, 6)[..., None]
    out = hue * (0.80 + 0.40 * grain) * (0.90 + 0.22 * up[..., None] * (1 - face[..., None] * 0.55) + 0.06); m = mortar * (0.62 + 0.34 * grain); k = joint[..., None]; out = out * (1 - k) + m * k; out *= 1 - 0.30 * np.exp(-((d - 0.2) / 1.9) ** 2)[..., None]
    out *= 0.82 + 0.34 * big; moss = np.clip((noise(6, 9) - 0.60) * 5, 0, 1)[..., None] * 0.35; return out * (1 - moss) + np.array([92, 98, 66.]) * (0.6 + 0.6 * grain) * moss
def slate():
    out = np.zeros((N, N, 3)); rows = 16; h = N / rows; g = noise(40, 11, 3); big = noise(5, 12)
    for r in range(rows):
        y = r * h; ws = R.uniform(24, 40, 30); ws = ws[:int(np.argmax(np.cumsum(ws) > N))]; ws *= N / ws.sum(); x = 0; off = R.uniform(0, 30)
        for w in ws:
            sx = (xx + off) % N; drop = R.uniform(-2.2, 2.6); m = (sx >= x) & (sx < x + w) & (yy >= y - 3) & (yy < y + h + drop); t = (yy - y) / h; c = np.array([82, 88, 98.]) * R.uniform(0.74, 1.18) + R.uniform(-7, 7) * np.array([1, 0.4, -0.8]); ed = np.minimum(sx - x, x + w - sx); s = (0.80 + 0.26 * t) * (1 - 0.42 * np.exp(-ed / 1.3)) * np.where(yy < y + 3.2, 0.52, 1) * np.where(yy > y + h + drop - 1.6, 1.28, 1); out[m] = (c * s[..., None])[m]; x += w
    out *= (0.72 + 0.56 * g)[..., None]; moss = np.clip((noise(7, 14) - 0.56) * 6, 0, 1)[..., None] * 0.6; return (out * (1 - moss) + np.array([98, 104, 62.]) * (0.55 + 0.7 * g[..., None]) * moss) * (0.86 + 0.28 * big[..., None])
def plaster():
    b = noise(4, 21); g = noise(60, 22, 3); out = np.array([186, 176, 152.]) * (0.80 + 0.26 * b + 0.10 * (g - 0.5))[..., None]; bare = noise(5, 31, 5) - 0.67; st = stone() * 0.86; k = np.clip(bare * 60, 0, 1)[..., None]; rim = np.exp(-(bare / 0.012) ** 2)[..., None]; out = out * (1 - k) + st * k; out *= 1 - 0.30 * rim
    cr = np.abs(noise(7, 25, 3) - 0.5); out *= 1 - 0.38 * np.exp(-(cr / 0.0035) ** 2)[..., None] * (noise(4, 26)[..., None] > 0.52); damp = np.clip((noise(3, 27) - 0.5) * 3, 0, 1)[..., None]; return out * (1 - 0.24 * damp)
kit = np.asarray(Image.open('assets/ground/kit.webp').convert('RGB')).astype(float); A = np.zeros((2 * N, 2 * N, 3)); A[:N, :N] = stone(); A[:N, N:] = kit[:N, N:] * 0.94; A[N:, :N] = slate(); A[N:, N:] = plaster()
Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).save('assets/ground/house.webp', quality=84, method=6)
