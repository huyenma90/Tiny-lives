"""Reads the game's own models, posed in any frame, so a picture can show them beside the new creatures."""
import json, struct, numpy as np, os
from PIL import Image
from where import OUT as ROOT, WORK
T = {'Uint16Array': '<u2', 'Int8Array': 'i1', 'Uint8Array': 'u1', 'Uint32Array': '<u4'}
def meta(name):
    b = open(ROOT + name + '.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; m = json.loads(b[4:4+n]); base = 4 + n
    def view(v): at, ln, t = v; return np.frombuffer(b, T[t], ln, base + at)
    m['lods'] = [{k: (view(v) if isinstance(v, list) else v) for k, v in l.items()} for l in m['lods']]
    if 'anim' in m: m['anim'] = view(m['anim']).view('<f2').astype(np.float32).reshape(-1, m['bones'], 3, 4)
    return m
def load(name, row=None, bone=None, bones=None, lod=0):
    """Returns verts (x right, y up, z forward, metres), uvs, tris. bone/bones: a stiff thing carried by that bone of another model."""
    m = meta(name); l = m['lods'][lod]; lo, hi = map(np.array, m['bbox']); p = l['pos'].reshape(-1, 4)[:, :3] / 65535 * (hi - lo) + lo
    uv = l['uv'].reshape(-1, 2) / 65535; f = l['idx'].reshape(-1, 3).astype(np.int64); h = np.c_[p, np.ones(len(p))]
    if bone is not None: p = np.einsum('ij,nj->ni', bones[bone], h)
    elif row is not None:
        M = m['anim'][row]; si = l['si'].reshape(-1, 4); sw = l['sw'].reshape(-1, 4) / 255.; sw = sw / sw.sum(1, keepdims=True); p = np.einsum('nkij,nj,nk->ni', M[si], h, sw)
    return p, uv, f, m
def tex(name, out=WORK):
    r = []
    for s in ('', '-n'):
        src = ROOT + name + s + '.webp'; dst = f'{out}/{name}{s}.png'
        if os.path.exists(src):
            if not os.path.exists(dst): Image.open(src).convert('RGB').save(dst)
            r.append(dst)
        else: r.append(None)
    return r
