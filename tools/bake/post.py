# python3 tools/bake/post.py <photos> <shape> : the pictures of the command post (assets/ground/post-*.webp).
# <photos> holds the CC0 photographs named below, as <name>-<map>-<size>.png (Poly Haven and ambientCG, by way of the MatSynth collection);
# <shape> is written by tools/bake/post.mjs. Needs numpy, scipy, opencv, pillow, fonttools, brotli, trimesh and embreex.
# Two pictures repeat on the walls (board-marked concrete) and roofs (rough concrete): they carry only grain and their mean is grey.
# The colour is on the sheets of stains, one for each building: sand-coloured concrete, sprayed camouflage worn thin by three winters,
# water trails, rust under every iron, earth splashed up from the ground, and the shade of every corner, cast by its real shape.
import sys, json, io
import numpy as np, cv2, trimesh
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
SRC, SHP = sys.argv[1], sys.argv[2]; ONLY = set(sys.argv[3:]); OUT = 'assets/ground/'; R = np.random.default_rng(1944)
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - 0.055)
def photo(n, m, s): return np.asarray(Image.open(f'{SRC}/{n}-{m}-{s}.png').convert('RGB')).astype(np.float32) / 255
def save(a, n, q, size=None):
    if size: a = cv2.resize(a.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT + n, quality=q, method=6)
want = lambda n: not ONLY or n in ONLY
blur = lambda a, s: ndi.gaussian_filter(a, (s, s) + (0,) * (a.ndim - 2), mode='wrap')

def bump(n, gain):  # our pictures are read from the top down, so the way up is turned round
    v = n * 2 - 1; v[..., :2] *= gain; v[..., 1] *= -1; v /= np.linalg.norm(v, axis=-1, keepdims=True); return v * 0.5 + 0.5
def grain(c, colour, keep=60):  # the tone of the picture as a whole goes, its grain stays; the mean in light is 0.5
    c = lin(c); g = c.mean(-1, keepdims=True); c = g + (c - g) * colour; m = blur(c.mean(-1, keepdims=True), keep); c = c / (m * 0.75 + m.mean() * 0.25); return c / c.mean((0, 1)) * 0.5

if want('wall'):
    # 4.8 m of wall: two photographs side by side and two above each other, the upper row shifted, each with its own tone
    n = 'th_concrete_wall_007'; c, b = photo(n, 'basecolor', 2048), photo(n, 'normal', 2048); g = c.mean(-1); rows = g.mean(1); row = int(np.argmin(ndi.gaussian_filter1d(rows, 3, mode='wrap'))); c, b = np.roll(c, -row, 0), np.roll(b, -row, 0)
    c, b = (cv2.resize(x, (1024, 1024), interpolation=cv2.INTER_AREA) for x in (c, b)); C = np.concatenate([np.tile(c, (1, 2, 1)), np.roll(np.tile(c, (1, 2, 1)), 611, 1)]); B = np.concatenate([np.tile(b, (1, 2, 1)), np.roll(np.tile(b, (1, 2, 1)), 611, 1)]); C = grain(C, 0.6)
    q = photo('acg_concrete_028', 'basecolor', 2048).mean(-1); q = np.rot90(q); q = q / blur(q, 50) ; C *= (0.55 + 0.45 * q)[..., None]; w = photo('acg_concrete_028', 'normal', 2048); w = np.rot90(w) * 2 - 1; w = np.stack([-w[..., 1], w[..., 0], w[..., 2]], -1)
    # the shuttering itself: 24 rows of boards 20 cm wide, no two alike, their joints, their grain and the holes of the ties
    N = 2048; y, x = np.mgrid[0:N, 0:N].astype(np.float32); wob = ndi.gaussian_filter1d(R.standard_normal((24, N)), 90, axis=1, mode='wrap') * 22; T = np.ones((N, N), np.float32); H = np.zeros((N, N), np.float32); bh = N / 24
    for r in range(24):
        a, b = int(round(r * bh)), int(round((r + 1) * bh)); ends = np.sort(R.uniform(0, N, 2)); ends = ends if ends[1] - ends[0] > 500 else np.array([200, 1250]) + R.uniform(0, 500); one = (np.arange(N) >= ends[0]) & (np.arange(N) < ends[1]); ta, tb = R.normal(0, 0.085, 2); ha, hb = R.normal(0, 1.0, 2); tilt = R.normal(0, 0.9)
        s = np.arange(b - a)[:, None] / (b - a) - 0.5; T[a:b] += np.where(one, ta, tb)[None]; H[a:b] += np.where(one, ha, hb)[None] + s * tilt; g = ndi.gaussian_filter(R.standard_normal((b - a, N)), (0.9, 26), mode='wrap'); g /= g.std(); T[a:b] += 0.040 * g; H[a:b] += 0.28 * g; e = np.exp(-((np.arange(b - a)[:, None] - 1.5 - np.abs(wob[r])[None] * 0.12) / 2.0) ** 2) * (0.45 + 0.55 * (np.abs(wob[r]) > 0.7))[None]; T[a:b] -= 0.30 * e; H[a:b] -= 1.9 * e
        for q in ends: e = np.exp(-((np.arange(N) - q) / 1.8) ** 2)[None] * 0.7; T[a:b] -= 0.24 * e; H[a:b] -= 1.4 * e
    for i in range(4):
        for j in range(6): cx, cy = (i + 0.5 + 0.25 * (j % 2)) * N / 4, (j + 0.52) * N / 6; d = np.hypot((x - cx + N / 2) % N - N / 2, y - cy); T *= 1 - 0.62 * np.exp(-(d / 7.5) ** 4); H -= 5 * np.exp(-(d / 8.5) ** 4)
    C = C ** 1.35; C *= T[..., None]; C *= 0.5 / C.mean(); hx, hy = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 0.5, (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * 0.5
    v = B * 2 - 1; v[..., :2] = v[..., :2] * 2.6 + w[..., :2] * 0.45; v[..., 0] -= hx * 0.55; v[..., 1] += hy * 0.55; save(bump((v / np.linalg.norm(v, axis=-1, keepdims=True)) * 0.5 + 0.5, 1), 'post-wall-n.webp', 84, 1024); save(srgb(np.clip(C, 0, 1)), 'post-wall.webp', 80)
if want('slab'):
    n = 'acg_concrete_005'; save(srgb(np.clip(grain(photo(n, 'basecolor', 1024), 0.7), 0, 1)), 'post-slab.webp', 78); save(bump(photo(n, 'normal', 1024), 0.8), 'post-slab-n.webp', 78, 512)

if want('kit'):
    # the sheet of the fittings, laid out like kit.webp: a painted board | planks over steel | sacking
    from fontTools.ttLib import TTFont
    f = TTFont('assets/fonts/saira-extra-condensed-latin-600-normal.woff2'); f.flavor = None; o = io.BytesIO(); f.save(o); N = 1024
    sq = lambda a: cv2.resize(np.concatenate([np.concatenate([a, a[:, ::-1]], 1), np.concatenate([a[::-1], a[::-1, ::-1]], 1)])[:1024, :1024], (N, N), interpolation=cv2.INTER_AREA) if a.shape[0] != N else a
    steel, sn = photo('th_green_metal_rust', 'basecolor', 1024), photo('th_green_metal_rust', 'normal', 1024); wood, wn = photo('th_weathered_planks', 'basecolor', 1024), photo('th_weathered_planks', 'normal', 1024)
    im = Image.new('RGB', (2060, 400), (206, 198, 172)); d = ImageDraw.Draw(im); o.seek(0); T = ImageFont.truetype(o, 228); o.seek(0); t2 = ImageFont.truetype(o, 78); d.rectangle((26, 26, 2033, 373), outline=(26, 26, 24), width=12)
    def line(s, y, F, gap): w = sum(d.textlength(c, font=F) + gap for c in s) - gap; x = (2060 - w) / 2; [(d.text((x + sum(d.textlength(c, font=F) + gap for c in s[:i]), y), c, font=F, fill=(22, 22, 20))) for i, c in enumerate(s)]
    line('GEFECHTSSTAND', 6, T, 30); line('EINTRITT NUR MIT AUSWEIS', 276, t2, 16); s = np.asarray(im.resize((N, N), Image.LANCZOS)).astype(np.float32) / 255; w = np.rot90(wood).mean(-1); w = w / w.mean(); wear = ndi.gaussian_filter(R.random((N, N)), (2, 9)); wear = (wear - wear.min()) / np.ptp(wear); m = np.clip((wear - 0.66) * 9, 0, 1)[..., None]; s = s * (0.5 + 0.5 * w[..., None]) * (1 - m) + np.rot90(wood) * m
    y, x = np.mgrid[0:N, 0:N] / N; e = np.minimum(np.minimum(x * 5, (1 - x) * 5), np.minimum(y, 1 - y)); s = s * (0.72 + 0.28 * np.clip(e * 12, 0, 1))[..., None]; s = s[::-1]  # the board is read from the bottom up
    # sacking: a plain weave, sand-coloured and soiled
    u = np.arange(N)[None] / N; v = np.arange(N)[:, None] / N; k = 128; a = np.abs(np.sin(u * k * np.pi)); b = np.abs(np.sin(v * k * np.pi)); over = (np.floor(u * k) + np.floor(v * k)) % 2; h = np.where(over > 0, a ** 0.5 * (0.6 + 0.4 * b), b ** 0.5 * (0.6 + 0.4 * a)); soil = blur(R.random((N, N)), 40); soil = (soil - soil.mean()) / soil.std(); thread = ndi.gaussian_filter(R.random((N, N)), (0.6, 7), mode='wrap'); thread = (thread - thread.mean()) / thread.std()
    bag = np.array([0.56, 0.50, 0.39])[None, None] * (0.60 + 0.34 * h + 0.06 * thread + 0.10 * soil)[..., None]; gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); bn = np.stack([-gx * 0.5, gy * 0.5, np.ones_like(h)], -1); bn /= np.linalg.norm(bn, axis=-1, keepdims=True)
    # the paint of the steel, a little yellower, as it left the works in 1943
    st = lin(steel); g = st.mean(-1, keepdims=True); st = srgb(np.clip((g + (st - g) * 0.85) * np.array([1.12, 1.03, 0.8]) * 1.0, 0, 1)); flat = np.zeros((N, N, 3)) + [0.5, 0.5, 1.0]
    save(np.concatenate([np.concatenate([s, wood], 1), np.concatenate([st, bag], 1)]), 'post.webp', 82, 1024); save(np.concatenate([np.concatenate([flat, bump(wn, 1.0)], 1), np.concatenate([bump(sn, 5.0), bump(bn * 0.5 + 0.5, 1)], 1)]), 'post-n.webp', 80, 1024)

if want('works'):
    # the bunkers and towers further out (kit.webp) are cast from the same concrete: 2.86 m of the wall above, in the tone they had
    K = np.asarray(Image.open(OUT + 'kit.webp').convert('RGB')).astype(np.float32) / 255; n = K.shape[0] // 2; w = lin(np.asarray(Image.open(OUT + 'post-wall.webp').convert('RGB')).astype(np.float32) / 255)[300:1520, 420:1640]; w = cv2.resize(w, (n, n), interpolation=cv2.INTER_AREA); m = lin(K[:n, :n]).mean((0, 1)); big = blur(R.random((n, n)), 38); big = 1 + 0.10 * (big - big.mean()) / big.std(); w = w / w.mean((0, 1)); w = 1 + (w - 1) * 1.15
    K = K.copy(); K[:n, :n] = srgb(np.clip(w * m * big[..., None], 0, 1)); save(K, 'kit.webp', 88)

# --- the sheets of stains --------------------------------------------------------------------------------------------------------------
def noise3(p, seed, oct=4, lac=2.03):  # smooth noise in space, about -1..1
    r = np.random.default_rng(seed); G = r.random((32, 32, 32)).astype(np.float32) * 2 - 1; o = np.zeros(len(p), np.float32); a = 1.0; t = 0
    for i in range(oct): q = p * lac ** i + r.random(3) * 32; o += a * ndi.map_coordinates(G, (q % 32).T, order=1, mode='grid-wrap'); t += a; a *= 0.55
    return o / t * 1.7
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
load = lambda n, d=np.float32: np.fromfile(f'{SHP}/{n}.bin', d)
META = json.load(open(f'{SHP}/meta.json')); S = META['sheet']
def raster(k):
    P = np.zeros((S, S, 3), np.float32); N = np.zeros((S, S, 3), np.float32); K = np.zeros((S, S), np.uint8)
    for g, kind in (('wall', 1), ('top', 2)):
        p, n, w = load(f'{k}-{g}-p').reshape(-1, 3), load(f'{k}-{g}-n').reshape(-1, 3), load(f'{k}-{g}-w').reshape(-1, 2) * S - 0.5; I = load(f'{k}-{g}-i', np.uint32).reshape(-1, 3)
        for t in I:
            a, b, c = w[t]; lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); lo = np.maximum(lo, 0); hi = np.minimum(hi, S - 1); X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-9: continue
            l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; l2 = 1 - l0 - l1; e = 1e-3; m = (l0 >= -e) & (l1 >= -e) & (l2 >= -e)
            if not m.any(): continue
            L = np.stack([l0[m], l1[m], l2[m]], -1); P[Y[m], X[m]] = L @ p[t]; N[Y[m], X[m]] = L @ n[t]; K[Y[m], X[m]] = kind
    N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6); return P, N, K
def shade(k, P, N, K, rays=72):  # how much of the sky each point sees, worked out at half size
    V, F, o = [], [], 0
    for n in (f'{k}-wall', f'{k}-top', f'{k}-fit') + (('hq-wall', 'hq-top') if k == 'hq2' else ()): v = load(f'{n}-p').reshape(-1, 3); V.append(v); F.append(load(f'{n}-i', np.uint32).reshape(-1, 3).astype(np.int64) + o); o += len(v)
    V.append(np.array([[-60, 0, -60], [60, 0, -60], [60, 0, 60], [-60, 0, 60]], np.float32)); F.append(np.array([[0, 2, 1], [0, 3, 2]]) + o); mesh = trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False); from trimesh.ray.ray_pyembree import RayMeshIntersector; E = RayMeshIntersector(mesh)
    m = K[::2, ::2] > 0; p, n = P[::2, ::2][m], N[::2, ::2][m]; t = np.cross(n, np.where(np.abs(n[:, 1:2]) > 0.9, [[1, 0, 0]], [[0, 1, 0]])); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.cross(n, t); s = np.zeros(len(p), np.float32)
    for i in range(rays):
        u = (i + R.random(len(p))) / rays; a = (i * 0.618034 + R.random(len(p)) * 0.25) * 2 * np.pi; r = np.sqrt(u); d = t * (r * np.cos(a))[:, None] + b * (r * np.sin(a))[:, None] + n * np.sqrt(1 - u)[:, None]; o = p + n * 0.02; hit = np.full(len(p), 1e9); _, ir, loc = (lambda q: (q[1], q[1], q[0]))(E.intersects_location(o, d, multiple_hits=False)); hit[ir] = np.linalg.norm(loc - o[ir], axis=1); s += np.clip(hit / 4.5, 0, 1) ** 0.6
    A = np.zeros(m.shape, np.float32); A[m] = s / rays; W = ndi.gaussian_filter(m.astype(np.float32), 0.8); A = np.where(m, ndi.gaussian_filter(A, 0.8) / np.maximum(W, 1e-3), 0); i = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True); return cv2.resize(A[tuple(i)], (S, S), interpolation=cv2.INTER_LINEAR)
def paint(k, name, size):
    P, N, K = raster(k); A = shade(k, P, N, K); m = K > 0; p, n, kd, ao = P[m], N[m], K[m], A[m]; print(k, 'covered', m.mean().round(3), 'shade', np.percentile(ao, [5, 50, 95]).round(2)); side = 1 - np.abs(n[:, 1]); x, y, z = p.T
    along = np.where(np.abs(n[:, 0]) > np.abs(n[:, 2]), z, x); q = np.stack([x, y, z], -1); big = noise3(q * 0.3, 1); mid = noise3(q * 1.1, 2); fine = noise3(q * 5.5, 3, 3)
    c = np.array([0.232, 0.212, 0.170])[None] * (1 + 0.13 * big + 0.1 * mid + 0.05 * fine)[:, None]; lift = noise3(np.stack([np.zeros_like(y), np.floor((y + 0.12 * big) / 0.62) * 0.77, along * 0.02], -1), 4, 1); c *= (1 + 0.09 * lift * side)[:, None]  # each day's pour has its own tone
    c *= np.stack([1 + 0.04 * mid, np.ones_like(mid), 1 - 0.05 * mid], -1)
    # camouflage, sprayed on in broad soft shapes and since worn off wherever rain runs
    wear = np.clip(0.80 - 0.34 * np.clip(noise3(q * np.array([2.6, 0.7, 2.6]), 5), -1, 1) - 0.25 * np.clip(fine, 0, 1), 0.12, 0.92); f1 = noise3(q * np.array([0.42, 0.5, 0.42]) + 3.3, 6, 3) + 0.10 * fine; f2 = noise3(q * np.array([0.42, 0.5, 0.42]) + 17.7, 7, 3) + 0.10 * fine
    for f, col, lo in ((f1, [0.080, 0.098, 0.050], 0.16), (f2, [0.125, 0.074, 0.045], 0.34)): a = (step(lo, lo + 0.16, f) * wear * np.where(kd == 2, 0.75, 1))[:, None]; c = c * (1 - a) + np.array(col)[None] * (1 + 0.12 * mid + 0.08 * fine)[:, None] * a
    # water: dark trails from every edge above, a few of them white with lime
    top = np.full(len(p), 4.05) if k == 'hq' else np.full(len(p), 2.5)
    if k == 'hq': top = np.where((y > 7.05), 7.82, np.where(y > 4.45, 6.35, np.where((z > 5.35) & (x < 3.2), 4.4, np.where((z > 5.42) & (x >= 3.2), 3.6, 4.05))))
    d = np.maximum(0, top - y) if k != 'hqr' else np.full(len(p), 2.5); run = noise3(np.stack([along * 2.1, y * 0.10, np.zeros_like(y)], -1), 8, 5); r2 = noise3(np.stack([along * 6.5, y * 0.16, np.zeros_like(y) + 5], -1), 9, 3); w = step(0.05, 0.75, run + 0.45 * r2) * np.exp(-d / (0.55 + 1.6 * np.clip(noise3(np.stack([along * 1.3, np.zeros_like(y), np.zeros_like(y)], -1), 10, 3) + 0.4, 0, 1.2))) * step(0.3, 0.8, side); c *= (1 - 0.66 * w)[:, None]
    lime = step(0.62, 0.95, noise3(np.stack([along * 3.4, y * 0.08, np.zeros_like(y) + 9], -1), 11, 3)) * np.exp(-d / 0.9) * step(0.5, 0.9, side) * 0.4; c = c * (1 - lime[:, None]) + np.array([0.40, 0.385, 0.34])[None] * lime[:, None]
    # under the slits the rain gathers and drips
    if k == 'hq': s = step(5.2, 5.6, z) * (x < 1.7) * np.clip((2.0 - y) / 1.7, 0, 1) * (y < 2.0) * step(0.1, 0.8, noise3(np.stack([along * 3.1, y * 0.12, np.zeros_like(y) + 21], -1), 12, 4)) * np.exp(-(2.0 - np.minimum(y, 2)) / 0.8); c *= (1 - 0.5 * s)[:, None]
    # rust under every iron
    for rx, ry, rz in load(f'{k}-rust').reshape(-1, 3):
        g = np.abs(x - rx) + 0; far = (np.abs(x - rx) < 0.45) & (np.abs(z - rz) < 0.45) & (y < ry + 0.05) & (y > ry - 1.7)
        if not far.any(): continue
        i = np.nonzero(far)[0]; dx, dz = x[i] - rx, z[i] - rz; out = np.abs(dx * n[i, 0] + dz * n[i, 2]); lat = np.abs(dx * n[i, 2] - dz * n[i, 0]); flat = np.abs(n[i, 1]) > 0.7; dy = ry - y[i]; L = 0.35 + 0.75 * R.random(); a = np.where(flat, np.exp(-((dx ** 2 + dz ** 2) / 0.22 ** 2)) * (np.abs(dy) < 0.12), np.exp(-(lat / (0.035 + 0.03 * np.clip(dy, 0, 1))) ** 2) * np.exp(-np.clip(dy, 0, 9) / L) * (out < 0.32)) * (0.55 + 0.35 * R.random()); a = np.clip(a * (0.8 + 0.4 * fine[i]), 0, 0.85)[:, None]; c[i] = c[i] * (1 - a) + np.array([0.20, 0.085, 0.032])[None] * a
    # earth thrown up by rain at the foot, damp rising in it, green where it never dries
    e = noise3(np.stack([along * 1.2, np.zeros_like(y), z * 0.2], -1), 13, 5); foot = (1 - step(0.10, 0.62 + 0.3 * e, y)) * step(0.3, 0.7, side); c = c * (1 - 0.62 * foot[:, None]) + np.array([0.150, 0.112, 0.066])[None] * 0.62 * foot[:, None]; damp = (1 - step(0.4, 1.5 + 0.7 * e, y)) * side * 0.26; c *= (1 - damp)[:, None]
    north = step(0.1, 0.9, noise3(q * 1.7, 14, 5) + 0.35 * (z < -5) + 0.5 * (1 - ao) - 0.05) * np.where(kd == 2, 0.55, 0.38 * (1 - step(0.2, 1.6, y)) + 0.10); c = c * (1 - north[:, None]) + np.array([0.082, 0.094, 0.040])[None] * north[:, None]
    # on the roofs: sand blown up from the beach, black lichen, the outline of puddles
    t = (kd == 2) * step(0.6, 0.95, n[:, 1]); sand = t * step(-0.1, 0.75, noise3(q * np.array([0.7, 1, 0.7]), 15, 5) + 0.5 * (0.9 - ao)) * 0.62; c = c * (1 - sand[:, None]) + np.array([0.255, 0.213, 0.148])[None] * sand[:, None]; ring = noise3(q * np.array([0.8, 0, 0.8]) + 31, 16, 3); c *= (1 - t * 0.28 * np.exp(-((ring - 0.25) / 0.05) ** 2) - t * 0.16 * step(0.25, 0.4, ring))[:, None]
    # chips: the stone shows pale where something struck
    for _ in range(46 if k == 'hq' else 18): i = R.integers(len(p)); r = R.uniform(0.03, 0.12) * (1.8 if R.random() < 0.12 else 1); b = np.abs(p - p[i]).max(1) < r * 1.6; j = np.nonzero(b & (side > 0.6))[0]; dd = np.linalg.norm(p[j] - p[i], axis=1) * (1 + 0.45 * noise3(p[j] * 14, 17, 2)); a = (step(r * 1.15, r * 0.75, -dd) if False else 1 - step(r * 0.7, r * 1.1, dd))[:, None]; u = np.clip((y[j] - y[i]) / r, -1, 1)[:, None]; c[j] = c[j] * (1 - a) + np.array([0.262, 0.244, 0.205])[None] * (1 - 0.5 * u) * a
    if k == 'hqr':  # burnt out: soot where the fire drew upwards, pale dust on whatever broke last
        d = np.hypot(x - 1.5, z - 1.0); soot = np.clip(step(-0.5, 0.7, noise3(q * 0.55, 18, 5) + 0.72 - d / 15) + 0.5 * step(0.2, 0.9, 1 - ao), 0, 1); dust = step(0.0, 0.8, noise3(q * 1.3, 19, 4) + 0.4 * n[:, 1]) * (kd == 2) * 0.5; c = c * (1 - dust[:, None]) + np.array([0.27, 0.255, 0.22])[None] * dust[:, None]; c = c * (1 - 0.86 * soot[:, None]) + np.array([0.012, 0.011, 0.010])[None] * 0.86 * soot[:, None]
    c *= (0.20 + 0.80 * np.clip(ao * 1.18, 0, 1) ** 1.25)[:, None]
    O = np.zeros((S, S, 3), np.float32); O[m] = c; i = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True); O = O[tuple(i)]; save(srgb(np.clip(O, 0, 1)), name, 86, size)
if want('hq'): paint('hq', 'post-a.webp', 1536)
if want('hq2'): paint('hq2', 'post-b.webp', 1024)
if want('hqr'): paint('hqr', 'post-c.webp', 1024)
