# python3 -I tools/bake/ground.py <dir with the source textures> <out dir>
# Ground layers as one tall strip (sand, grass, shingle, mud, road, cobbles) and a small atlas for built things.
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; N = 512
def load(n, size=N): return np.asarray(Image.open(f'{src}/{n}.png').convert('RGB').resize((size, size), Image.LANCZOS)).astype(float)
lum = lambda a: (a @ [0.3, 0.59, 0.11])[..., None]
rng = np.random.default_rng(7)
def fbm(n, base=4, octaves=6, gain=0.55):
    o = np.zeros((n, n)); amp = 1; tot = 0
    for k in range(octaves):
        c = base * 2 ** k
        if c > n: break
        g = rng.random((c, c)); g = np.pad(g, ((0, 1), (0, 1)), mode='wrap'); t = np.arange(n) * c / n; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
        a = g[i][:, i] * (1 - f)[None] + g[i][:, i + 1] * f[None]; b = g[i + 1][:, i] * (1 - f)[None] + g[i + 1][:, i + 1] * f[None]; o += amp * (a * (1 - f)[:, None] + b * f[:, None]); tot += amp; amp *= gain
    return o / tot
def tint(a, rgb, keep=0.25): l = lum(a); l = l / l.mean(); return np.clip((a / a.mean((0, 1)) * keep + l * (1 - keep)) * np.array(rgb), 0, 255)
def bumps(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.stack([-dx, -dy, np.ones_like(h)], -1); return (n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5) * 255
S = load('5c08ab06-0'); L = lum(S); S = np.where(np.abs(L - L.mean()) > 16, S.mean((0, 1)), S)  # the source repeats a few bright shells
sand = tint(S, [168, 150, 120], 0.2) * (0.9 + 0.2 * fbm(N, 8)[..., None]) + rng.normal(0, 5, (N, N, 1))
g = load('73e45cf1-0'); t = fbm(N, 6)[..., None]; grass = tint(g, [84, 92, 50], 0.35) * (1 - t * .5) + tint(g, [112, 108, 64], 0.4) * t * .5
layers = [(sand, None), (grass, '73e45cf1-2'), (tint(load('14c4b1ed-0'), [132, 126, 116], .3), '14c4b1ed-2'), (tint(load('8f6c45d1-0'), [86, 70, 50], .5), '8f6c45d1-2'), (tint(load('269cff4e-0'), [112, 102, 86], .5), '269cff4e-2'), (tint(load('43cef40a-0'), [104, 102, 92], .7), '43cef40a-2')]
yy, xx = np.mgrid[0:N, 0:N] / N; w = fbm(N, 4, 4); rip = np.sin((xx * 9 + w * 1.6) * 2 * np.pi) ; sandn = bumps(rip * .5 * (0.5 + fbm(N, 4, 3)) + fbm(N, 32, 4) * .8, 2.2)
Image.fromarray(np.clip(np.concatenate([a for a, _ in layers]), 0, 255).astype('uint8')).save(f'{out}/albedo.webp', quality=82)
Image.fromarray(np.clip(np.concatenate([sandn if n is None else load(n) for _, n in layers]), 0, 255).astype('uint8')).save(f'{out}/normal.webp', quality=82)
# kit: concrete | planks / steel | burlap
f = fbm(N, 4, 7); board = (yy * 10) % 1; line = np.exp(-((board - .02) / .02) ** 2); streak = np.repeat(fbm(N, 16, 5)[:1], N, 0) * np.linspace(.2, 1, N)[:, None]
con = (112 + 60 * (f - .5) - 22 * line - 26 * (streak - .4) + 10 * (np.floor(yy * 10) % 3 - 1))[..., None] * np.array([1, .98, .93])
con[..., 1] += 8 * (f > .56) * f; b = np.floor(xx * 7); gap = np.exp(-(((xx * 7) % 1) / .035) ** 2); grain = np.repeat(fbm(N, 64, 3)[:1], N, 0) * .6 + fbm(N, 8, 5) * .4
wood = ((96 + 26 * np.sin(b * 12.9) + 70 * (grain - .5)) * (1 - .75 * gap))[..., None] * np.array([1, .82, .6])
r = fbm(N, 6, 7); steel = np.where((r > .5)[..., None], np.array([92, 62, 44]) * (0.7 + .8 * (r[..., None] - .3)), np.array([78, 76, 72]) * (0.7 + .7 * fbm(N, 16, 5)[..., None]))
bag = np.asarray(Image.open(f'{src}/6ab8f2c7-0.png').convert('RGB')).astype(float)[60:380, 40:360]; bag = np.asarray(Image.fromarray(bag.astype('uint8')).resize((N, N))).astype(float); bag = tint(bag, [126, 112, 82], .3) * (.8 + .4 * fbm(N, 6)[..., None])
Image.fromarray(np.clip(np.concatenate([np.concatenate([con, wood], 1), np.concatenate([steel, bag], 1)]), 0, 255).astype('uint8')).save(f'{out}/kit.webp', quality=86)
