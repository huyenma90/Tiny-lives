"""Sergeant Weber: an elderly head, a greatcoat and a field cap, on the legs, hands, collar and bones of the infantryman.
python tools/bake/weber.py   Needs numpy, scipy, Pillow, and in $SRC/glb (default /home/user/work) the two sources named below.
Writes assets/models/weber.bin, weber.webp, weber-n.webp. Everything is laid over the soldier as he is bound (1 is 0.98 cm, he faces +z, his left is +x),
so that whatever the soldier can do, he can do."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__)); MODELS = os.path.join(HERE, '../../assets/models'); SRC = os.environ.get('SRC', '/home/user/work')
HEAD_SRC, COAT_SRC = 'd56a7cdd', '7bc3cfcf'  # "Free Old Man Head" by dayinji, "WW2 Officer" by stardast132, both CC BY 4.0
A = 2048  # the picture: head, coat | skin, cloth over gear, things made here | wool
CELL = {'head': (0, 0, .5), 'coat': (.5, 0, .5), 'skin': (0, .5, .25), 'cloth': (.25, .5, .25), 'gear': (0, .75, .25), 'made': (.25, .75, .25), 'wool': (.5, .5, .5)}
HIPS, CHEST, NECK, SKULL = 0, 3, 4, 5
UP, FORE, HAND = np.array([17.66, 149.6, -9.77]), np.array([37.33, 126.47, -12.01]), np.array([56.6, 111.68, -.28])  # joints of the left arm
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
rng = np.random.default_rng(7)


# --- reading ---------------------------------------------------------------------------------------------------------
class Glb:
    CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

    def __init__(s, name):
        b = open(f'{SRC}/glb/{name}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.g = json.loads(b[20:20 + n]); s.b = b[28 + n:]

    def acc(s, i):
        a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; t = np.dtype(s.CT[a['componentType']]); c = s.NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); w = t.itemsize * c; st = v.get('byteStride') or w
        return np.ndarray((a['count'], c), t, s.b, o, (st, t.itemsize)).copy()

    def image(s, tex):
        v = s.g['bufferViews'][s.g['images'][s.g['textures'][tex]['source']]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(s.b[o:o + v['byteLength']])).convert('RGB')

    def meshes(s):
        out = {}
        def walk(i, M):
            d = s.g['nodes'][i]; M = M @ (np.array(d['matrix'], float).reshape(4, 4).T if 'matrix' in d else np.eye(4))
            for p in s.g['meshes'][d['mesh']]['primitives'] if 'mesh' in d else []:
                a = p['attributes']; out[d['name']] = dict(p=s.acc(a['POSITION']) @ M[:3, :3].T + M[:3, 3], n=unit(s.acc(a['NORMAL']) @ np.linalg.inv(M[:3, :3])), uv=s.acc(a['TEXCOORD_0']).astype(float), f=s.acc(p['indices']).reshape(-1, 3).astype(int))
            for c in d.get('children', []): walk(c, M)
        for i in s.g['scenes'][0]['nodes']: walk(i, np.eye(4))
        return out


class Soldier:
    def __init__(s):
        b = open(f'{MODELS}/soldier.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; s.m = m = json.loads(b[4:4 + n]); T = dict(Uint16Array=np.uint16, Int8Array=np.int8, Uint8Array=np.uint8); g = lambda v: np.frombuffer(b, T[v[2]], v[1], 4 + n + v[0]); l = m['lods'][0]; lo, hi = map(np.array, m['bbox'])
        s.p = lo + (hi - lo) * g(l['pos']).reshape(-1, 4)[:, :3] / 65535; s.n = unit(g(l['nor']).reshape(-1, 4)[:, :3] / 127); s.uv = g(l['uv']).reshape(-1, 2) / 65535; s.si = g(l['si']).reshape(-1, 4).astype(int); s.sw = g(l['sw']).reshape(-1, 4) / 255; s.mat = g(l['mat']).reshape(-1, 4)[:, :3] / 255; s.f = g(l['idx']).reshape(-1, 3).astype(int)
        s.W = np.zeros((len(s.p), m['bones'])); np.add.at(s.W, (np.arange(len(s.p))[:, None], s.si), s.sw); s.W /= s.W.sum(1, keepdims=True); s.dom = s.W.argmax(1); s.cell = (s.uv[:, 0] >= .5) + 2 * (s.uv[:, 1] >= .5); s.rows = g(m['anim']).view(np.float16).astype(float).reshape(-1, m['bones'], 3, 4)


SOL = Soldier(); BONES = SOL.m['bones']


class Body:
    """All his pieces in one mesh."""
    def __init__(s): s.P, s.N, s.U, s.W, s.M, s.F, s.n, s.tag = [], [], [], [], [], [], 0, {}

    def add(s, p, f, uv, W, cell, n=None, rough=.9, metal=0., tint=0., tag=None):
        """`W`: a bone, or a row of weights for every corner. `uv` within the cell."""
        p = np.asarray(p, float); f = np.asarray(f, int).reshape(-1, 3); k = len(p)
        if n is None: n = normals(p, f)
        if np.isscalar(W): w = np.zeros((k, BONES)); w[:, W] = 1
        else: w = W
        x, y, z = CELL[cell]; uv = np.clip(np.asarray(uv, float), .002, .998); one = lambda v: np.broadcast_to(np.asarray(v, float), (k,))
        s.P.append(p); s.N.append(n); s.U.append(uv * z + [x, y]); s.W.append(w); s.M.append(np.stack([one(rough), one(metal), one(tint)], 1)); s.F.append(f + s.n); s.tag.setdefault(tag or cell, []).append((s.n, s.n + k)); s.n += k

    def done(s): return [np.concatenate(q) for q in (s.P, s.N, s.U, s.W, s.M, s.F)]


def normals(p, f, weld=True):
    c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); i = np.unique(np.round(p * 200).astype(int), axis=0, return_inverse=True)[1].ravel() if weld else np.arange(len(p)); n = np.zeros((i.max() + 1, 3))
    for k in range(3): np.add.at(n, i[f[:, k]], c)
    return unit(n)[i]


def used(p, f, *more):
    """Only the corners that faces still need."""
    k = np.unique(f); m = np.full(len(p), -1); m[k] = np.arange(len(k)); return (p[k], m[f], *[q[k] for q in more])


def finer(p, n, uv, f, W, bulge=.6):
    """Every face into four, the new corners lifted onto the curve that the normals tell of."""
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, i = np.unique(e, axis=0, return_inverse=True); i = i.ravel().reshape(3, -1) + len(p); a, b = u.T; m = (p[a] + p[b]) / 2
    on = lambda c: m - ((m - p[c]) * n[c]).sum(1, keepdims=True) * n[c]; flat = np.clip(((n[a] * n[b]).sum(1, keepdims=True) - .3) / .5, 0, 1); q = m + ((on(a) + on(b)) / 2 - m) * bulge * flat; g = np.concatenate([np.stack([f[:, 0], i[0], i[2]], 1), np.stack([i[0], f[:, 1], i[1]], 1), np.stack([i[2], i[1], f[:, 2]], 1), np.stack([i[0], i[1], i[2]], 1)])
    return np.concatenate([p, q]), unit(np.concatenate([n, n[a] + n[b]])), np.concatenate([uv, (uv[a] + uv[b]) / 2]), g, np.concatenate([W, (W[a] + W[b]) / 2])


def parts(p, f):
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc
    return cc(sp.coo_matrix((np.ones(f.size), (f.ravel(), np.roll(f, 1, 1).ravel())), (len(p),) * 2), False)[1]


class Ray:
    """Where a line first meets a skin."""
    def __init__(s, p, f): s.a = p[f[:, 0]]; s.e, s.g = p[f[:, 1]] - s.a, p[f[:, 2]] - s.a; s.f = f

    def hit(s, o, d, far=1e9):
        h = np.cross(d, s.g); det = (s.e * h).sum(1); ok = abs(det) > 1e-9; inv = np.where(ok, 1 / np.where(ok, det, 1), 0); t = o - s.a; u = (t * h).sum(1) * inv; q = np.cross(t, s.e); v = (q @ d) * inv; r = (s.g * q).sum(1) * inv; ok &= (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (r > 1e-4) & (r < far)
        return np.where(ok, r, np.inf).min() if ok.any() else np.inf


def turn(axis, ang):
    """A turn about one axis by many angles."""
    k = axis / np.linalg.norm(axis); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); a = np.atleast_1d(ang)[:, None, None]; return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * (K @ K)


# --- the coat --------------------------------------------------------------------------------------------------------
# A trench coat made with its arms straight out. It becomes a greatcoat: longer and wider below the belt, without straps, shirt and tie, and its arms come down to those of the soldier.
SH, EL, CUFF = np.array([17., 135.5, -6.]), 47., 79.4  # where its own shoulder, elbow and cuffs are
Y = ([54, 106, 143.7, 150], [37, 107.8, 153.8, 162]); WIDE = ([54, 75, 100, 106, 128, 143, 147, 150], [1.34, 1.27, 1.19, 1.15, 1.14, 1.14, 1.24, 1.3]); DEEP = ([54, 75, 100, 106, 128, 143, 147, 150], [1.2, 1.18, 1.16, 1.14, 1.2, 1.2, 1.2, 1.2]); BACK = -2.6

def torso(p): y = p[:, 1]; return np.stack([p[:, 0] * np.interp(y, *WIDE), np.interp(y, *Y), (p[:, 2] + .5) * np.interp(y, *DEEP) + BACK + 3 * step(90, 58, y) * step(-4, 8, p[:, 2])], 1)

def fit(p):
    """From the coat as it was made to the coat on him."""
    s = np.where(p[:, 0] < 0, -1., 1.); q = p * np.stack([s, s * s, s * s], 1); x, y = q[:, 0], q[:, 1]; w = step(12, 25, x) * (step(112, 128, y) + (1 - step(112, 128, y)) * step(20, 26, x)) * (y > 112); u, v = unit(FORE - UP), unit(HAND - FORE); T, S0 = torso(q), torso(SH[None])[0]
    o0 = T - S0; o1 = (q - np.stack([0 * x + SH[0], np.interp(x, [17, 30, 50, 79], [135.5, 133.6, 132.9, 132.6]), np.interp(x, [17, 30, 50, 70, 79], [-6, -6.2, -6.6, -5.8, -4.8])], 1)) * [1.01, 1.04, 1.1]; o = o0 * (1 - w[:, None]) + o1 * w[:, None]; X = np.array([1., 0, 0]); R = turn(np.cross(X, u), w * np.arccos(u @ X)); r = S0 * (1 - w[:, None]) + UP * w[:, None] + np.einsum('nij,nj->ni', R, o); r = np.where((w > 0)[:, None], r, T)
    w2 = step(EL - 8, EL + 8, x); E = UP + u * (EL - SH[0]) * 1.01; along = np.maximum(0, x - EL) * (1 - 28.5 / ((CUFF - EL) * 1.01)) * 1.01; r -= u * along[:, None]; r = E + np.einsum('nij,nj->ni', turn(np.cross(u, v), w2 * np.arccos(np.clip(u @ v, -1, 1))), r - E); return r * np.stack([s, s * s, s * s], 1)


def follow(p, k=8):
    """Weights like those of the cloth that lies nearest."""
    c = (SOL.cell == 1) & (SOL.p[:, 1] > 100); d, i = cKDTree(SOL.p[c]).query(p, k); w = 1 / (d + .8) ** 2; w /= w.sum(1, keepdims=True); return np.einsum('nk,nkb->nb', w, SOL.W[c][i])

def one(k, b): w = np.zeros((k, BONES)); w[:, b] = 1; return w


def coat(body):
    c = Glb(COAT_SRC).meshes()['Object_5']; p, n, uv, f = c['p'] * 100, c['n'], c['uv'], c['f']; l = parts(p, f); near = lambda u, v: l[np.hypot(*(uv - [u, v]).T).argmin()]
    lapel = [near(.4, .14), near(.08, .2)]; main = near(.3, .7); arms = [near(.75, .55), near(.8, .85)]; belt = near(.5, .06); keep = np.isin(l, [*lapel, main, *arms]); g = f[keep[f[:, 0]]]
    n = normals(p, f); q, h, n1, uv1, l1, p0 = used(p, g, n, uv, l, p); W = np.zeros((len(q), BONES)); W[:, 0] = np.isin(l1, lapel); W[:, 1] = p0[:, 0]; W[:, 2] = p0[:, 1]  # what it was, carried along
    for b in (.7,): q, n1, uv1, h, W = finer(q, n1, uv1, h, W, b)
    col = W[:, 0] > .5; src = q.copy(); P = fit(q); w = follow(P); low = (step(112, 104, P[:, 1]) * (abs(P[:, 0]) < 34))[:, None]; w = w * (1 - low) + one(len(P), HIPS) * low
    chest = (np.maximum(col, step(146, 154, P[:, 1]) * (abs(P[:, 0]) < 13)))[:, None]; w = w * (1 - chest) + one(len(P), CHEST) * chest
    body.add(P, h, uv1, w, 'coat', tint=0, rough=.95, tag='coat'); COAT.update(p=P, f=h, w=w, uv=uv1, src=src, col=col, ray=Ray(P, h))
    b = f[l[f[:, 0]] == belt]; q, h, n1, uv1 = used(p, b, n, uv); W = np.zeros((len(q), BONES)); q, n1, uv1, h, W = finer(q, n1, uv1, h, W, .7); P = fit(q); mid = np.array([0, 0, -3.]); P += unit((P - mid) * [1, 0, 1]) * .7; body.add(P, h, uv1, HIPS, 'coat', rough=.42, tag='belt'); COAT['belt'] = Ray(P, h)
COAT = {}


# --- what he keeps of the soldier --------------------------------------------------------------------------------------
def kept(body):
    p, f = SOL.p.copy(), SOL.f; d, c = SOL.dom[f], SOL.cell[f[:, 0]]; y = p[f].mean(1)[:, 1]; x = abs(p[f].mean(1)[:, 0]); z = p[f].mean(1)[:, 2]; uv = SOL.uv
    hand = np.isin(SOL.dom, [*range(11, 27), *range(32, 48), 9, 10, 30, 31]); legs = (c == 1) & (y < 43) & (x < 30); hands = (c == 0) & hand[f].all(1) & (abs(p[f][:, :, 0]).min(1) > 53)
    gu = (uv[f][:, :, 0].mean(1) - .5) * 2; collar = (c == 3) & (gu > .754) & (gu < .83) & (y > 148); front = (c == 1) & (y > 124) & (y < 166) & (x < 11.5) & (z > -4)
    for cell, sel, name in ((1, legs, 'cloth'), (0, hands, 'skin'), (3, collar, 'gear'), (1, front, 'cloth')):
        g = f[sel]; q, h, n, u, w, m = used(p, g, SOL.n, uv, SOL.W, SOL.mat); q = q.copy()
        if sel is front: q[:, 2] -= 3.2 * step(158, 140, q[:, 1])
        if sel is front or sel is collar: w = one(len(q), CHEST)
        body.add(q, h, u * 2 - [cell % 2, cell // 2], w, name, n=n, rough=m[:, 0], metal=m[:, 1], tint=0, tag='legs' if sel is legs else 'hands' if sel is hands else 'collar' if sel is collar else 'tunic')


# --- the head --------------------------------------------------------------------------------------------------------
HS = 8.5; HEAD_AT = np.array([0, 168.2, -.4])  # its scale, and where its origin comes to lie
def head(body):
    m = Glb(HEAD_SRC).meshes(); s = m['Object_8']; p, f, uv = s['p'] * HS + HEAD_AT, s['f'], s['uv']; y = p[:, 1]
    # the neck goes into the collar
    k = step(160, 157, y); ax = np.array([0, 0, -3.6]); r = (p - ax) * [1, 0, 1]; R = np.linalg.norm(r, axis=1, keepdims=True); lim = np.interp(y, [150, 153, 158], [3.5, 4.2, 6.5])[:, None]; p = p - r * (k[:, None] * np.maximum(0, 1 - lim / np.maximum(R, 1e-6))); g = f[(p[f][:, :, 1] > 150).all(1)]; q, h, u = used(p, g, uv); t = step(163, 156, q[:, 1])[:, None] * step(8, 1, q[:, 2])[:, None]; t2 = step(157, 152, q[:, 1])[:, None]; w = one(len(q), SKULL) * (1 - t) + one(len(q), NECK) * t; w = w * (1 - t2) + one(len(q), CHEST) * t2
    body.add(q, h, u, w, 'head', rough=.62, tag='head'); HEAD.update(p=q, f=h, uv=u, ray=Ray(q, h))
    for e in ('Object_4', 'Object_6'): # what he sees with: laid out anew, the pupil in the middle
        s = m[e]; q = s['p'] * HS + HEAD_AT; c = (q.min(0) + q.max(0)) / 2; r = np.ptp(q[:, :2], axis=0).max() / 2; body.add(q, s['f'], tile('iris', .5 + (q[:, :2] - c[:2]) / r * .48), SKULL, 'made', rough=.12, tag='iris')
HEAD = {}


# --- what he has on him ------------------------------------------------------------------------------------------------
def grid(rows):
    """Rings or rows of points joined into a skin: points, faces, and where each lies (0 to 1, 0 to 1)."""
    R = np.asarray(rows, float); m, n = R.shape[:2]; i = np.arange(m * n).reshape(m, n); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); return R.reshape(-1, 3), np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)]), np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)), -1).reshape(-1, 2)

def box(w, h, d, r=.4):
    """A block with soft edges."""
    x, y, z = np.array([w, h, d]) / 2; F = []
    for ax in range(3):
        for s in (-1, 1):
            u, v = [k for k in range(3) if k != ax]; H = [x, y, z]; g = []
            for a in (-1, -1 + r / H[u], 1 - r / H[u], 1):
                for b in (-1, -1 + r / H[v], 1 - r / H[v], 1): q = np.zeros(3); q[u], q[v] = a * H[u], b * H[v]; e = int(abs(a) > .999) + int(abs(b) > .999); q[ax] = s * (H[ax] - (0, .3, .5)[e] * r * (1 if e else 0)); q[u] *= 1 - .12 * r / H[u] * (e > 1); g.append(q)
            F.append((np.array(g), s * (1 if ax != 1 else -1)))
    P, T, U = [], [], []
    for k, (g, s) in enumerate(F): i = np.arange(16).reshape(4, 4) + 16 * k; a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); t = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)]); P.append(g); T.append(t if s < 0 else t[:, ::-1]); U.append(np.stack(np.meshgrid([0, .1, .9, 1], [0, .1, .9, 1]), -1).reshape(-1, 2))
    return np.concatenate(P), np.concatenate(T), np.concatenate(U)

# The tile of things made here, in eighths across and down: [x, y, width, height]
TILE = {'strap': (0, 0, 2, 4), 'lace': (2, 0, 4, 1), 'iris': (6, 0, 1, 1), 'black': (0, 4, 2, 2), 'steel': (2, 1, 1, 1), 'hair': (4, 1, 2, 1), 'plate': (4, 4, 2, 2)}
def tile(name, uv, pad=.03): x, y, w, h = TILE[name]; uv = np.clip(uv, 0, 1) * (1 - 2 * pad) + pad; return np.stack([(x + uv[:, 0] * w) / 8, (y + uv[:, 1] * h) / 8], 1)

def like_coat(P): d, i = cKDTree(COAT['p']).query(P, 3); return COAT['w'][i].mean(1)

def on_coat(body, p, f, uv, **o):
    """Something laid on the coat as it was made; it goes wherever the coat goes."""
    P = fit(p); body.add(P, f, uv, like_coat(P), 'made', **o); return P

def outfit(body):
    R = Ray(COAT['src'], COAT['f'][~COAT['col'][COAT['f']].any(1)]); down = np.array([0, -1., 0])
    # two rings of lace round each cuff: he is the senior sergeant of the company
    for s in (1, -1):
        for x0 in (66.5, 69.8):
            rows = []
            for dx in (0, .35, 1.25, 1.6):
                ring = []; lift = .12 if dx in (0, 1.6) else .42
                for a in np.linspace(0, 2 * np.pi, 41): d = np.array([0, np.cos(a), np.sin(a)]); o = np.array([s * (x0 + dx), 132.9, -5.7]); ring.append(o + d * (R.hit(o, d) + lift))
                rows.append(ring)
            p, f, uv = grid(rows); on_coat(body, p, f if s < 0 else f[:, ::-1], tile('lace', np.stack([uv[:, 0], uv[:, 1]], 1)), rough=.55, metal=.35, tag='lace')
        # the shoulder strap: lace all round it, two stars on it, a button by the collar
        rows, far = [], 11.2
        for x in np.linspace(19.3, 9.4, 15):
            left = x - 9.4; hw = 2.15 if left > 2.15 else max(.25, np.sqrt(max(0, 2.15 ** 2 - (2.15 - left) ** 2))); row = []
            for k in (-1, -.93, -.45, 0, .45, .93, 1): o = np.array([s * x, 175., -6.2 + k * hw + (19.3 - x) * .02]); h = R.hit(o, down); row.append([o[0], 175 - h if h < 60 else np.nan, o[2]])
            rows.append(row)
        rows = np.array(rows); y = rows[:, :, 1]; top = np.nanmax(y, 1); top = np.where(np.isfinite(top), top, np.nanmean(top)); top = nd.gaussian_filter1d(top, 1.2, mode='nearest'); rows[:, :, 1] = top[:, None] + np.array([.1, .55, .62, .66, .62, .55, .1]) - .05 * abs(np.array([-3, -2, -1, 0, 1, 2, 3])) ** 1.5
        p, f, uv = grid(rows); on_coat(body, p, f if s > 0 else f[:, ::-1], tile('strap', np.stack([uv[:, 0], uv[:, 1]], 1), 0), rough=.6, metal=.25, tag='strap')
        knob(body, [s * 10.9, top[-2] + .75, -6.1], [0, 1, 0], .62)
        for x in (17, 14.2): i = np.abs(np.linspace(19.3, 9.4, 15) - x).argmin(); star(body, [s * x, top[i] + .72, -6.15])
    for u, v in ((228, 727.5), (231, 757.5), (234, 805.8), (237.5, 852.5), (236.5, 893.8), (197.5, 758), (199, 808), (202, 850)): i = np.hypot(*(COAT['uv'] * 1024 - [u, v]).T).argsort()[:4]; c = COAT['src'][i].mean(0); n = unit(normals(COAT['src'], COAT['f'])[i].mean(0)); knob(body, c + n * .1, n, .98)
    # the plate of the belt, plain; the pistol on his left
    B = COAT['belt']; side = lambda a, y: (lambda d: np.array([0, y, -2.5]) + d * B.hit(np.array([0, y, -2.5]), d))(np.array([np.sin(a), 0, np.cos(a)]))
    def put(size, a, y, out, name, tip=0, r=.4, **o): p, f, uv = box(*size, r); c, q = np.cos(a), np.sin(a); p = np.einsum('ij,nj->ni', turn(np.array([1., 0, 0]), tip)[0], p); p = p @ np.array([[c, 0, -q], [0, 1, 0], [q, 0, c]]); at = side(a, min(max(y, 105.5), 110.5)); at[1] = y; body.add(p + at + np.array([np.sin(a), 0, np.cos(a)]) * out, f, tile(name, uv), HIPS, 'made', tag=name, **o)
    put((6.4, 4.8, .8), -.02, 108, .35, 'plate', rough=.38, metal=.3)
    put((12, 17, 4.6), 1.12, 100.5, 2.2, 'black', .1, 1.2, rough=.38); put((12.8, 8.6, 5.2), 1.12, 105.6, 2.3, 'black', .1, 1.4, rough=.34); put((1.8, 5.4, .5), 1.12, 101.8, 5, 'black', .1, .2, rough=.4); put((1.3, 1.3, .6), 1.12, 101.2, 5.3, 'steel', .1, .3, rough=.4, metal=.6)

def frame(n): n = unit(np.asarray(n, float)); a = np.array([0, 1., 0]) if abs(n[1]) < .9 else np.array([0, 0, 1.]); x = unit(np.cross(a, n)); return np.stack([x, np.cross(n, x), n])
def knob(body, at, n, r):
    """A pebbled button."""
    rows = [[np.array([np.sin(a) * q, np.cos(a) * q, h]) * r for a in np.linspace(0, 2 * np.pi, 15)] for q, h in ((1, -.1), (1.02, .2), (.86, .36), (.5, .48), (.01, .52))]; p, f, uv = grid(rows); on_coat(body, p @ frame(n) + np.asarray(at), f, tile('steel', np.stack([.5 + .5 * np.sin(uv[:, 0] * 6.283) * (1 - uv[:, 1]), .5 + .5 * np.cos(uv[:, 0] * 6.283) * (1 - uv[:, 1])], 1)), rough=.5, metal=.45, tag='knob')
def star(body, at):
    """A four-cornered pip, standing on its corner."""
    p = np.array([[1, 0, 0], [.28, 0, .28], [0, 0, 1], [-.28, 0, .28], [-1, 0, 0], [-.28, 0, -.28], [0, 0, -1], [.28, 0, -.28], [0, .42, 0]]) * .92; f = np.array([[8, (i + 1) % 8, i] for i in range(8)]); q = p[f].reshape(-1, 3); on_coat(body, q + np.asarray(at), np.arange(24).reshape(-1, 3), tile('steel', np.full((24, 2), .3)), rough=.3, metal=.7, tag='star')
# The field cap of 1943, without a badge of any kind: a band that is folded up and buttoned in front, a soft crown, a peak of the same cloth.
def cap(body):
    R = HEAD['ray']; N = 64; an = np.linspace(0, 2 * np.pi, N + 1); mid = np.array([0, 0, -1.6]); tip = lambda a: 175.6 + 1.9 * np.cos(a)  # its lower edge: higher in front
    rad = np.zeros(N)
    for k, a in enumerate(an[:-1]):
        d = np.array([np.sin(a), 0, np.cos(a)]); rad[k] = max((h for h in (R.hit(mid + [0, y, 0], d) for y in tip(a) + np.array([0, 1.2, 2.5, 4])) if h < 20), default=8)
    c = np.fft.rfft(rad); c[6:] = 0; rad = np.fft.irfft(c, N) + .55; rad = np.append(rad, rad[0]); D = np.stack([np.sin(an), np.zeros(N + 1), np.cos(an)], 1)
    fr = .5 + .5 * np.cos(an); ring = lambda q, up, out=0: mid + D * (rad * q + out)[:, None] + np.stack([0 * an, tip(an) + up, 0 * an], 1); sag = .16 * np.sin(an * 5 + 1) + .12 * np.sin(an * 9)
    crown = [ring(.97, .2), ring(1, 0), ring(1.0, 3), ring(1.0, 6 + .3 * fr + sag, .1), ring(.985, 7.1 + .7 * fr + sag), ring(.95, 7.9 + .9 * fr + sag), *[ring(q, h + .45 * (1 + q * np.cos(an))) for q, h in ((.86, 8.2), (.6, 8.1), (.3, 7.95), (.01, 7.9))]]
    wool = lambda uv, x, y, w, h: np.stack([x + uv[:, 0] * w, y + uv[:, 1] * h], 1); p, f, uv = grid(crown); body.add(p, f, wool(uv, 0, 0, 1, .42), SKULL, 'wool', rough=.95, tag='cap')
    front = np.minimum(an, 2 * np.pi - an); dip = 2.5 * np.exp(-(front / .3) ** 2); edge = 6.1 - .4 * (1 - fr) - dip; flap = [ring(1.0, .15, .1), ring(1.0, -.05, .42), ring(1.0, edge * .5, .6), ring(1.0, edge - .25, .62), ring(1.0, edge, .45), ring(1.0, edge - .1, .1)]; p, f, uv = grid(flap); body.add(p, f, wool(uv, 0, .45, 1, .25), SKULL, 'wool', rough=.95, tag='cap')
    def peak(dy, r1, flip):
        rows = []
        for t in np.linspace(0, 1, 7):
            row = []
            for i in range(25): a = (i / 24 - .5) * 2.35; w = np.cos((i / 24 - .5) * np.pi) ** .55; r = np.interp(a % (2 * np.pi), an, rad); d = t * r1 * w; row.append(mid + np.array([np.sin(a) * (r + .2 + d * .55), tip(a) + dy - d * .5 - .0175 * d * d + .25 * abs(np.sin(a)), np.cos(a) * (r + .2 + d)]))
            rows.append(row)
        p, f, uv = grid(rows); body.add(p, f[:, ::-1] if flip else f, wool(uv, 0, .75, .5, .22), SKULL, 'wool', rough=.95, tag='cap')
    peak(.62, 7, 0); peak(.12, 6.9, 1); rows = [[], [], []]
    for i in range(25): # its edge
        a = (i / 24 - .5) * 2.35; w = np.cos((i / 24 - .5) * np.pi) ** .55; r = np.interp(a % (2 * np.pi), an, rad)
        for j, (dy, d) in enumerate(((.62, 7 * w), (.4, 7.15 * w), (.12, 6.9 * w))): rows[j].append(mid + np.array([np.sin(a) * (r + .2 + d * .55), tip(a) + dy - d * .5 - .0175 * d * d + .25 * abs(np.sin(a)), np.cos(a) * (r + .2 + d)]))
    p, f, uv = grid(rows); body.add(p, f, wool(uv, 0, .75, .5, .02), SKULL, 'wool', rough=.95, tag='cap')
    for y in (.9, 2.5): # the two small buttons that hold the band together
        q = mid + np.array([0, tip(0) + y, rad[0] + .62]); rows = [[q + np.array([np.sin(a) * r, np.cos(a) * r, h]) for a in np.linspace(0, 2 * np.pi, 13)] for r, h in ((.52, 0), (.5, .2), (.25, .32), (.01, .34))]; p, f, uv = grid(rows); body.add(p, f, tile('steel', uv * .5 + .2), SKULL, 'made', rough=.5, metal=.45, tag='knob')
    CAP.update(edge=lambda x, z: tip(np.arctan2(x, z - mid[2])))
CAP = {}

# Hair, every one of them a thin spike of three sides.
def hairs(body, root, n, way, long, thick, lift, shade):
    k = len(root); t = np.array([0, .33, .68, 1]); wide = np.array([.8, 1, .75, .06]); way = unit(way - (way * n).sum(1, keepdims=True) * n); side = np.cross(way, n); P = np.zeros((k, 4, 3, 3))
    for j in range(4):
        c = root + way * (long * t[j])[:, None] + n * (lift * np.sin(t[j] * np.pi * .8) - .05 - .1 * t[j] ** 2)[:, None]
        for i in range(3): a = i * 2.094 + 1.57; P[:, j, i] = c + (side * np.cos(a) + n * np.sin(a) * .7) * (thick * wide[j])[:, None]
    f = []
    for j in range(3):
        for i in range(3): a, b = j * 3 + i, j * 3 + (i + 1) % 3; f += [[a, b, a + 3], [b, b + 3, a + 3]]
    f = (np.array(f)[None] + np.arange(k)[:, None, None] * 12).reshape(-1, 3); uv = np.stack([np.repeat(shade, 12), np.tile(np.repeat(t, 3), k)], 1); body.add(P.reshape(-1, 3), f, tile('hair', uv), SKULL, 'made', rough=.7, tag='hair')

def shave(body):
    p, f = HEAD['p'], HEAD['f']; n = normals(p, f); R = HEAD['ray']; root, nn, way, L, T, H = [], [], [], [], [], []; tree = cKDTree(p)
    def grow(x, y, w, long, thick, lift):
        h = R.hit(np.array([x, y, 30.]), np.array([0, 0, -1.])); 
        if h > 40: return
        q = np.array([x, y, 30 - h]); root.append(q); nn.append(n[tree.query(q)[1]]); way.append(w); L.append(long); T.append(thick); H.append(lift)
    for _ in range(460): # the moustache
        x = rng.uniform(-1, 1); a = abs(x); u = rng.uniform(0, 1); grow(x * 3.5, 166.1 - 1.5 * u - .75 * a ** 2, np.array([np.sign(x) * (.25 + 1.0 * a) + rng.normal(0, .12), -1 + .25 * a, .1]), rng.uniform(.8, 1.25) * (1 - .25 * u) * (1 - .15 * a), .075, .3 * (1 - .5 * a))
    for s in (1, -1): # the brows
        for _ in range(150): u = rng.uniform(0, 1); grow(s * (1.35 + 4.1 * u), 172.75 + .9 * np.sin(u * 2.2) - .55 * u + rng.normal(0, .22) * (1 - .5 * u), np.array([s * (.45 + .9 * u), .75 - 1.0 * u + rng.normal(0, .15), .2]), rng.uniform(.6, 1.05), .055, .22)
    c = p[f].mean(1); area = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1); m = hairy(c) * area; cut = CAP['edge'](c[:, 0], c[:, 2]) + 1.2; m *= c[:, 1] < cut; m *= abs(c[:, 0]) < 8.3
    for i in rng.choice(len(f), 900, p=m / m.sum()): # what the cap leaves to be seen, short
        b = rng.dirichlet([1, 1, 1]); q = b @ p[f[i]]; root.append(q); nn.append(n[f[i, 0]]); way.append(np.array([rng.normal(0, .15), -1, -.55 + rng.normal(0, .15)])); L.append(rng.uniform(.7, 1.15)); T.append(.07); H.append(.12)
    k = len(root); hairs(body, np.array(root), np.array(nn), np.array(way), np.array(L), np.array(T), np.array(H), rng.uniform(0, 1, k))

def hairy(c):
    """How much hair grows at places of his head, 0 to 1."""
    x, y, z = abs(c[:, 0]), c[:, 1], c[:, 2]; front = 2.6 - .1 * np.maximum(0, y - 172) + .35 * np.sin(y * 2.1); low = np.where(z > -2, 168.6 - .5 * (z - 2), 162.5); ear = np.exp(-(((z + 1.2) / 1.9) ** 2 + ((y - 170) / 3.3) ** 2) * 1.2) * (x > 7.2); return step(.6, -.6, z - front) * step(-.8, .8, y - low) * (1 - np.clip(ear * 1.6, 0, 1))


# --- the picture --------------------------------------------------------------------------------------------------------
def spread(uv, f, val, size):
    """Draws values given at corners into a picture: what lies at every point of it, and where there is anything."""
    V = np.zeros((size, size, val.shape[1]), np.float32); M = np.zeros((size, size), bool); q = uv * size - .5
    for t in f:
        a, b, c = q[t]; x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int), size - 1); D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y_ = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y_ - a[1])) / D; v = ((b[0] - a[0]) * (Y_ - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; k = (u >= -.02) & (v >= -.02) & (u + v <= 1.02)
        if k.any(): V[Y_[k], X[k]] = val[t[0]] * (1 - u[k] - v[k])[:, None] + val[t[1]] * u[k][:, None] + val[t[2]] * v[k][:, None]; M[Y_[k], X[k]] = True
    i = nd.distance_transform_edt(~M, return_distances=False, return_indices=True); return V[i[0], i[1]], M

def cloud(size, s, seed, wrap=True): g = np.random.default_rng(seed).normal(size=(size, size)); g = nd.gaussian_filter(g, s, mode='wrap'); return g / g.std()
def hollow(n, s):
    """How deep a point of a normal map lies: folds below nought, ridges above."""
    d = np.gradient(n[:, :, 0] * 2 - 1, axis=1) - np.gradient(n[:, :, 1] * 2 - 1, axis=0) * 1.; d = nd.gaussian_filter(d, s); return np.clip(d / (d.std() * 2.2), -1, 1)
mix = lambda a, b, t: a + (np.asarray(b, float) - a) * np.clip(t, 0, 1)[..., None]
arr = lambda im, n=None: np.asarray(im if n is None else im.resize((n, n), Image.LANCZOS), np.float32) / 255
rgb = lambda *c: np.array(c, np.float32) / 255
WOOL, DEEP_GREEN, MUD, INK = rgb(74, 79, 70), rgb(30, 42, 36), rgb(92, 80, 60), rgb(27, 25, 24)

def paint():
    C = np.zeros((A, A, 3), np.float32) + .4; Nn = np.zeros((A, A, 3), np.float32) + [.5, .5, 1]; S = 1024
    at = lambda cell: (lambda x, y, z: (slice(int(y * A), int((y + z) * A)), slice(int(x * A), int((x + z) * A))))(*CELL[cell])
    # the coat
    g = Glb(COAT_SRC); c = g.meshes()['Object_5']; l = parts(c['p'], c['f']); near = lambda u, v: l[np.hypot(*(c['uv'] - [u, v]).T).argmin()]; n = arr(g.image(7), S); lap, belt = np.isin(l, [near(.4, .14), near(.08, .2)]), l == near(.5, .06); p = c['p'] * 100; V, M = spread(c['uv'], c['f'], np.concatenate([p, fit(p), lap[:, None], belt[:, None]], 1), S); src, pos, lap, belt = V[:, :, :3], V[:, :, 3:6], V[:, :, 6] > .5, V[:, :, 7] > .5
    fine, wide = hollow(n, .8), hollow(n, 5); felt = cloud(S, .7, 1) * .5 + nd.gaussian_filter(np.random.default_rng(2).normal(size=(S, S)), (2.2, .5), mode='wrap') * 1.2; big = cloud(S, 26, 3); col = WOOL * (1 + .035 * felt + .045 * big + .16 * fine + .16 * wide)[:, :, None]
    up = lap & (src[:, :, 1] > 138.6 + .42 * np.maximum(0, 9 - abs(src[:, :, 0]))); col = np.where(up[:, :, None], DEEP_GREEN * (1 + .05 * felt + .05 * big + .2 * fine)[:, :, None], col)
    y = pos[:, :, 1]; col = mix(col, MUD, np.clip((66 - y) / 32, 0, 1) ** 1.6 * np.clip(.55 + .5 * cloud(S, 7, 4) + .25 * cloud(S, 2, 5), 0, 1) * ~belt); cuff = abs(src[:, :, 0]) > 76.5; col *= np.where(cuff, .86 + .1 * np.clip(cloud(S, 3, 6), -1, 1), 1)[:, :, None]
    lea = INK * (1.1 + .12 * cloud(S, 1, 7) + .2 * cloud(S, 9, 8))[:, :, None]; lea = mix(lea, rgb(92, 78, 64), np.clip(fine, 0, 1) ** 2 * .7); col = np.where(belt[:, :, None], lea, col); C[at('coat')] = col
    nz = np.stack([np.gradient(felt, axis=1), np.gradient(felt, axis=0)], -1) * .022; m = n.copy(); m[:, :, :2] = np.clip((m[:, :, :2] - .5) * 1.15 + .5 + np.where(belt[:, :, None], 0, nz), 0, 1); Nn[at('coat')] = m
    # the head
    g = Glb(HEAD_SRC); s = g.meshes()['Object_8']; n = arr(g.image(2), S); im = arr(g.image(0), S); q = s['p'] * HS + HEAD_AT; V, M = spread(s['uv'], s['f'], np.concatenate([q, hairy(q)[:, None]], 1), S); x, y, z, hair = np.moveaxis(V, 2, 0); eye = np.linalg.norm(V[:, :, :3] - np.array([0, 171.6, 0]), axis=2)
    lum = im.mean(2); base = lum[M].mean(); red = im[:, :, 0] - im[:, :, 1]; red = (red - red[M].mean()); k = 1 + (lum - base) * 1.5; skin = rgb(176, 132, 107) * k[:, :, None] * (1 + np.stack([red * .3, -red * .35, -red * .3], -1)); skin *= (1 + .09 * hollow(n, .8) + .07 * hollow(n, 3) + .02 * cloud(S, .6, 11))[:, :, None]
    weather = np.exp(-((abs(x) - 4.6) / 2.4) ** 2 - ((y - 167.6) / 2.4) ** 2) + 1.0 * np.exp(-(x / 1.5) ** 2 - ((y - 167.6) / 1.9) ** 2) * (z > 8); skin = mix(skin, rgb(186, 108, 88), np.clip(weather, 0, 1) * .3 * (z > 0)) # cheeks and nose have seen wind
    speck = np.random.default_rng(12).normal(size=(S, S)); jaw = step(167.2, 164.6, y) * step(155.5, 159, y) * step(-2.5, 1.5, z) * (1 - np.exp(-(x / 2.0) ** 2 - ((y - 163.9) / .62) ** 2)); lip = np.exp(-(x / 3.4) ** 2 - ((y - 165.4) / 1.) ** 2) * (z > 6); beard = np.clip(jaw * .5 + lip * .5, 0, 1) * np.clip(.62 + .3 * speck, 0, 1); skin = mix(skin, rgb(126, 118, 110), beard * .62)
    mouth = np.exp(-(x / 2.9) ** 2 - ((y - 163.75) / .5) ** 2) * (z > 7); skin = mix(skin, rgb(150, 88, 76), mouth * .55); brow = np.exp(-((abs(x) - 3.3) / 1.9) ** 2 - ((y - 172.9) / .5) ** 2) * (z > 3); skin = mix(skin, rgb(104, 92, 82), brow * .55)
    h = hair * np.clip(.8 + .16 * speck + .1 * cloud(S, 2, 13), 0, 1); skin = mix(skin, rgb(112, 104, 95), h * .8); skin *= (1 - .3 * np.clip((y - CAPLINE(x, z)) / 1.5 + .5, 0, 1) * (z > 0))[:, :, None]
    ball = eyes(s, V, S); skin = np.where(ball[:, :, None], rgb(184, 172, 160) * (.9 + .1 * lum / base)[:, :, None], skin); C[at('head')] = skin; m = n.copy(); m[:, :, :2] = np.where(ball[:, :, None], .5, np.clip((m[:, :, :2] - .5) * 1.1 + .5, 0, 1)); Nn[at('head')] = m
    # what is still the soldier's
    a, b = Image.open(f'{MODELS}/soldier.webp').convert('RGB'), Image.open(f'{MODELS}/soldier-n.webp').convert('RGB'); part = lambda im, i, j: arr(im.crop((i * S, j * S, i * S + S, j * S + S)), 512)
    sk = part(a, 0, 0); lu = sk.mean(2); hand = rgb(168, 124, 100) * (lu / .58)[:, :, None] * (1 + .05 * cloud(512, 1.2, 14) + .05 * cloud(512, 8, 15))[:, :, None]; C[at('skin')] = np.clip(hand, 0, 1); C[at('cloth')] = part(a, 1, 0) * .92 * rgb(255, 244, 246); gear = part(a, 1, 1); gear[:, 384:432] *= .8
    u, v = np.meshgrid((np.arange(512) + .5) / 512, (np.arange(512) + .5) / 512); edge = ((u > .818) & (u < .832)) | (((v < .02) | (v > .98)) & (u > .754) & (u < .832)); gear[edge] = (rgb(150, 150, 140) * (.86 + .14 * np.sin(v * 512 * 1.6) * np.sin(u * 512 * 1.6))[:, :, None])[edge]; C[at('gear')] = gear; Nn[at('cloth')] = part(b, 1, 0); Nn[at('gear')] = part(b, 1, 1); Nn[at('skin')] = part(b, 0, 0)
    C[at('made')], Nn[at('made')] = made(); u = 1024; w = cloud(u, .7, 21) * .5 + nd.gaussian_filter(np.random.default_rng(22).normal(size=(u, u)), (.5, 2), mode='wrap') * 1.1; tone = 1 + .05 * w + .035 * cloud(u, 40, 23) + .015 * cloud(u, 10, 24); cloth = WOOL * .93 * tone[:, :, None]; yy, xx = np.mgrid[0:u, 0:u] / u
    for t in (.69, .735, .955): cloth *= (1 - .35 * np.exp(-((yy - t) / .0016) ** 2) * (np.sin(xx * 900) > -.2))[:, :, None] # its seams
    cloth = mix(cloth, WOOL * 1.25, .35 * np.exp(-((yy - .245) / .012) ** 2)); C[at('wool')] = cloth; N2 = np.zeros((u, u, 3)) + [.5, .5, 1]; N2[:, :, 0] += np.gradient(w, axis=1) * .035 + np.gradient(cloud(u, 14, 25), axis=1) * .45; N2[:, :, 1] += np.gradient(w, axis=0) * .035 + np.gradient(cloud(u, 14, 25), axis=0) * .45; Nn[at('wool')] = np.clip(N2, 0, 1)
    return [Image.fromarray((np.clip(q, 0, 1) * 255).astype(np.uint8)) for q in (C, Nn)]

CAPLINE = lambda x, z: 175.6 + 1.9 * np.cos(np.arctan2(x, z + 1.6))
def eyes(s, V, S):
    """The balls of his eyes in the picture: pieces of their own, and round."""
    l = parts(s['p'], s['f']); k = np.bincount(l); big = k.argmax(); m = np.zeros((S, S), bool)
    for i in np.where((k > 20) & (np.arange(len(k)) != big))[0]:
        v = np.where(l == i)[0]; e = np.ptp(s['p'][v], axis=0)
        if e.max() < .9 and abs(s['p'][v, 0].mean()) < .7 and abs(s['p'][v, 1].mean() * HS + HEAD_AT[1] - 171.6) < 1.5: im = Image.new('1', (S, S)); d = ImageDraw.Draw(im); [d.polygon([tuple(s['uv'][j] * S) for j in t], fill=1) for t in s['f'][l[s['f'][:, 0]] == i]]; m |= nd.binary_dilation(np.asarray(im), iterations=3)
    return m

def lace(x, y):
    """The silver lace of a sergeant: small lozenges."""
    a, b = np.abs(((x + y) / 7) % 1 - .5), np.abs(((x - y) / 7) % 1 - .5); return rgb(168, 168, 158) * (.72 + .55 * np.minimum(a, b) * 2)[..., None]

def made():
    n = 512; C = np.zeros((n, n, 3), np.float32) + .3; H = np.zeros((n, n), np.float32); e = n // 8
    def into(name, f): x, y, w, h = TILE[name]; v, u = np.mgrid[0:h * e, 0:w * e] + .5; c, z = f(u / (w * e), v / (h * e), u, v); s = np.s_[y * e:(y + h) * e, x * e:(x + w) * e]; C[s] = c; H[s] = z
    grain = lambda s, k: cloud(n, s, k)
    def strap(u, v, x, y): # v from the sleeve to the collar
        d = np.minimum(np.minimum(u, 1 - u) * 4.3, v * 10.5); d = np.minimum(d, np.where(v > .8, 2.15 - np.hypot((u - .5) * 4.3, np.maximum(0, v * 10.5 - 8.35)), 9)); c = np.broadcast_to(DEEP_GREEN, (*u.shape, 3)) * (1 + .06 * grain(.7, 31)[:u.shape[0], :u.shape[1]])[..., None]; c = np.where((d < 1.05)[..., None], lace(x, y), c); c = np.where((d < .2)[..., None], rgb(196, 196, 186), c); return c, np.where(d < 1.05, 1.2, 0)
    into('strap', strap); into('lace', lambda u, v, x, y: (np.where(((v < .1) | (v > .9))[..., None], rgb(128, 128, 120), lace(x, y * 1.)), 0 * u))
    def iris(u, v, x, y): r = np.hypot(u - .5, v - .5) * 2; a = np.arctan2(v - .5, u - .5); c = mix(np.broadcast_to(rgb(92, 106, 112), (*u.shape, 3)) * (1 + .25 * np.sin(a * 23 + 3 * np.sin(a * 7)) * .6)[..., None], rgb(40, 50, 58), step(.72, 1., r)); return mix(c, rgb(8, 8, 9), step(.42, .34, r)), 0 * u
    into('iris', iris); into('black', lambda u, v, x, y: (INK * (1.15 + .1 * grain(1, 32)[:len(u), :u.shape[1]] + .22 * grain(7, 33)[:len(u), :u.shape[1]])[..., None] + .16 * np.exp(-(np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) / .05) ** 2)[..., None] * rgb(200, 170, 140), grain(1.5, 34)[:len(u), :u.shape[1]] * .3)); into('plate', lambda u, v, x, y: (rgb(116, 117, 109) * (1.02 + .05 * grain(1.2, 38)[:len(u), :u.shape[1]])[..., None] * (.8 + .2 * step(.02, .1, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))))[..., None], 2 * step(.08, .14, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))))
    into('steel', lambda u, v, x, y: (rgb(104, 107, 98) * (1 + .07 * grain(.9, 36)[:len(u), :u.shape[1]])[..., None], grain(1.2, 37)[:len(u), :u.shape[1]] * .5))
    into('hair', lambda u, v, x, y: (mix(np.broadcast_to(rgb(70, 64, 58), (*u.shape, 3)), rgb(158, 152, 142), u ** 1.5) * (.72 + .36 * v)[..., None], 0 * u))
    N = np.zeros((n, n, 3)) + [.5, .5, 1]; N[:, :, 0] -= np.gradient(H, axis=1) * .16; N[:, :, 1] += np.gradient(H, axis=0) * .16; return C, np.clip(N, 0, 1)


# --- writing ----------------------------------------------------------------------------------------------------------
def write(body, img, nrm, out):
    P, N, U, W, M, F = body.done(); i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True); w = np.round(w * 255); w[:, 0] += 255 - w.sum(1); lo, hi = P.min(0), P.max(0); z = np.zeros((len(P), 1))
    lod = [('pos', np.concatenate([np.round((P - lo) / (hi - lo) * 65535), z], 1).astype(np.uint16)), ('nor', np.concatenate([np.round(N * 127), z], 1).astype(np.int8)), ('uv', np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16)), ('si', i.astype(np.uint8)), ('sw', w.astype(np.uint8)), ('mat', np.concatenate([np.round(M * 255), z], 1).astype(np.uint8)), ('idx', F.astype(np.uint16))]
    assert len(P) < 65536; buf = b''; l = dict(count=len(P), tris=len(F)); T = {np.dtype(np.uint16): 'Uint16Array', np.dtype(np.int8): 'Int8Array', np.dtype(np.uint8): 'Uint8Array'}
    for k, a in lod: l[k] = [len(buf), a.size, T[a.dtype]]; buf += a.tobytes(); buf += b'\0' * (-len(buf) % 4)
    meta = dict(name='weber', kind='skinned', bones=BONES, bbox=[lo.tolist(), hi.tolist()], height=1.8, lods=[l]); h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-(len(h)) % 4)
    open(f'{out}/weber.bin', 'wb').write(struct.pack('<I', len(h)) + h + buf); img.save(f'{out}/weber.webp', quality=88, method=6); nrm.save(f'{out}/weber-n.webp', quality=86, method=6); print('weber', len(P), 'corners', len(F), 'faces', [os.path.getsize(f'{out}/{n}') >> 10 for n in ('weber.bin', 'weber.webp', 'weber-n.webp')], 'KB')


def build():
    b = Body(); coat(b); kept(b); head(b); outfit(b); cap(b); shave(b); return b


if __name__ == '__main__':
    b = build(); write(b, *paint(), sys.argv[1] if len(sys.argv) > 1 else MODELS)
