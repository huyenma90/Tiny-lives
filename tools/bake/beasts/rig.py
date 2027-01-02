"""From clay to the game: a skeleton, skin weights, one picture baked for all parts, three levels of detail, and the file the game reads.
Blender works with z up and the creature looking to -y; the game with y up and the creature looking to +z. `G` turns one into the other."""
from where import *
from stage import *
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
import meshoptimizer as mo, numba, json, struct, time
import ctypes as _c; from meshoptimizer import simplifier as _s
for _f, _n in ((_s.lib.meshopt_simplifyWithAttributes, 15), (_s.lib.meshopt_simplifySloppy, 9)): # the binding leaves the kinds of the numbers out
    _p = _c.c_void_p; _f.restype = _c.c_size_t; _f.argtypes = [_p, _p, _c.c_size_t, _p, _c.c_size_t, _c.c_size_t, _p, _c.c_size_t, _p, _c.c_size_t, _p, _c.c_size_t, _c.c_float, _c.c_uint, _p] if _n == 15 else None
G = lambda V: np.stack([V[..., 0], V[..., 2], -V[..., 1]], -1)
def unit(v): v = np.asarray(v, float); return v/max(np.linalg.norm(v), 1e-9)
def R4(R, at=(0, 0, 0)):
    """A turn about a point."""
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = np.asarray(at, float)-R@np.asarray(at, float); return M
def T4(t): M = np.eye(4); M[:3, 3] = t; return M
def about(ax, deg): # in the game's axes: x to its left, y up, z ahead
    a = np.radians(deg); k = unit(ax); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def onto(a, b, pole0=None, pole1=None):
    """The turn that lays direction a on b; with poles also the side it bends to."""
    a = unit(a); b = unit(b)
    if pole0 is None:
        v = np.cross(a, b); c = a@b; s = np.linalg.norm(v)
        if s < 1e-7: return np.eye(3) if c > 0 else about(unit(np.cross(a, [.3, .9, .2])), 180)
        return about(v, np.degrees(np.arctan2(s, c)))
    F = lambda d, p: np.stack([d, unit(p-d*(p@d)), np.cross(d, unit(p-d*(p@d)))], 1); return F(b, np.asarray(pole1, float))@F(a, np.asarray(pole0, float)).T
class Rig:
    """bones: name -> (parent, joint, end, thickness), all in the game's axes, in the pose the clay stands in."""
    def __init__(s, bones): s.n = list(bones); s.i = {b: k for k, b in enumerate(s.n)}; s.up = [s.i[bones[b][0]] if bones[b][0] else -1 for b in s.n]; s.a = np.array([bones[b][1] for b in s.n], float); s.b = np.array([bones[b][2] for b in s.n], float); s.r = np.array([bones[b][3] for b in s.n], float)
    def at(s, b): return s.a[s.i[b]]
    def end(s, b): return s.b[s.i[b]]
    def pose(s, turns, root=None):
        """turns: name -> 3x3 in the axes of the bone it hangs on, or 4x4 as the finished place of that bone. Returns one 4x4 for every bone."""
        M = [None]*len(s.n)
        for k, b in enumerate(s.n):
            P = M[s.up[k]] if s.up[k] >= 0 else (np.eye(4) if root is None else root); t = turns.get(b)
            M[k] = P if t is None else (t if t.shape == (4, 4) else P@R4(t, s.a[k]))
        return M
    def limb(s, M, a, b, goal, pole, c=None, flat=None):
        """Two stiff pieces a, b reach for a goal with the end of b; they bend towards `pole`. Writes their places into M and returns the end of the second. flat: how the third piece (a foot) lies, 3x3."""
        A, B = s.i[a], s.i[b]; P = M[s.up[A]]; h = (P@np.r_[s.a[A], 1])[:3]; l1 = np.linalg.norm(s.a[B]-s.a[A]); l2 = np.linalg.norm(s.b[B]-s.a[B]); g = np.asarray(goal, float); d = g-h; L = np.clip(np.linalg.norm(d), abs(l1-l2)+1e-3, (l1+l2)*.9995); d = unit(d); p = np.asarray(pole, float); p = unit(p-d*(p@d)); x = (l1*l1-l2*l2+L*L)/(2*L); y = np.sqrt(max(0, l1*l1-x*x)); k = h+d*x+p*y; e = h+d*L
        u0 = unit(s.a[B]-s.a[A]); w0 = unit(s.b[B]-s.a[B]); p0 = np.cross(np.cross(u0, w0), u0); p0 = (-p0 if np.linalg.norm(p0) > .02 else P[:3, :3].T@p); u = unit(k-h); w = unit(e-k); q = p if np.linalg.norm(np.cross(u, p)) > .05 else d
        RA = onto(u0, u, p0, q); RB = onto(w0, w, p0, q); M[A] = T4(h)@R4(RA)@T4(-s.a[A]); M[B] = T4(k)@R4(RB)@T4(-s.a[B])
        if c: C = s.i[c]; M[C] = T4(e)@R4(flat if flat is not None else RB)@T4(-s.a[C])
        return e
    def weights(s, V, only=None, soft=.35):
        """V in the game's axes. Each corner follows the bones it lies next to."""
        ids = [s.i[b] for b in (only or s.n) if s.r[s.i[b]] > 0]; D = np.empty((len(V), len(ids)))
        for j, k in enumerate(ids): a, b = s.a[k], s.b[k]; t = np.clip(((V-a)@(b-a))/max((b-a)@(b-a), 1e-9), 0, 1); D[:, j] = np.linalg.norm(V-a-t[:, None]*(b-a), axis=1)/s.r[k]
        m = D.min(1, keepdims=True); W = np.clip(1-(D-m)/(soft*(m+.6)), 0, 1)**2; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1)
        if w.shape[1] < 4: q = 4-w.shape[1]; w = np.c_[w, np.zeros((len(V), q))]; o = np.c_[o, np.zeros((len(V), q), int)]
        return np.array(ids)[o], w/w.sum(1, keepdims=True)
def copy(o, n, name):
    """A coarse copy of an object with about n triangles."""
    V, F = data(o); l = obj(name, V, F)
    if len(F) > n: q = l.modifiers.new('d', 'DECIMATE'); q.ratio = n/len(F); V, F = data(l); m = l.data; D.objects.remove(l); D.meshes.remove(m); l = obj(name, V, F)
    return l
@numba.njit(cache=True)
def _raster(U, nF, size, fi, ba):
    for f in range(nF):
        x0, y0 = U[f, 0, 0]*size-.5, U[f, 0, 1]*size-.5; x1, y1 = U[f, 1, 0]*size-.5, U[f, 1, 1]*size-.5; x2, y2 = U[f, 2, 0]*size-.5, U[f, 2, 1]*size-.5; d = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2))-1), min(size, int(max(y0, y1, y2))+3)):
            for x in range(max(0, int(min(x0, x1, x2))-1), min(size, int(max(x0, x1, x2))+3)):
                b = ((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/d; c = ((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/d; a = 1-b-c; m = min(a, b, c)
                if m > ba[y, x, 3]: ba[y, x, 0] = a; ba[y, x, 1] = b; ba[y, x, 2] = c; ba[y, x, 3] = m; fi[y, x] = f
def leaning(n, V, F, U, at, size):
    """Turns baked directions into the lean the game's shader expects: it builds its frame per pixel from the picture's own slope (three.js getTangentFrame), with v counted downwards."""
    nv = np.zeros_like(V)
    for a, b in at: f = F[(F[:, 0] >= a) & (F[:, 0] < b)]; nv[a:b] = normals(V[a:b], f-a)
    fi = np.full((size, size), -1, np.int64); ba = np.full((size, size, 4), -.75); _raster(U.astype(float), len(F), size, fi, ba); out = np.zeros((size, size, 3)); out[...] = (0, 0, 1); k = fi >= 0; f = fi[k]; w = np.clip(ba[k][:, :3], 0, 1); w /= w.sum(1, keepdims=True); N = np.einsum('ni,nij->nj', w, nv[F[f]]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); P = V[F[f]]; e1 = P[:, 1]-P[:, 0]; e2 = P[:, 2]-P[:, 0]; u = U[f]; u = np.stack([u[..., 0], 1-u[..., 1]], -1); d1 = u[:, 1]-u[:, 0]; d2 = u[:, 2]-u[:, 0]; p = np.cross(e2, N); q = np.cross(N, e1); T = p*d1[:, :1]+q*d2[:, :1]; B = p*d1[:, 1:]+q*d2[:, 1:]; s = 1/np.sqrt(np.maximum(np.maximum((T*T).sum(1), (B*B).sum(1)), 1e-30)); T *= s[:, None]; B *= s[:, None]
    m = n[k]; m = m/np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6); m = np.where(((m*N).sum(1) < 0)[:, None], -m, m); z = np.maximum((m*N).sum(1), .25); tt = (T*T).sum(1); bb = (B*B).sum(1); tb = (T*B).sum(1); a = (m*T).sum(1); b = (m*B).sum(1); D_ = np.maximum(tt*bb-tb*tb, 1e-6); x = (a*bb-b*tb)/D_; y = (b*tt-a*tb)/D_; r = np.stack([x, y, z], 1); r = r/np.linalg.norm(r, axis=1, keepdims=True); out[k] = r; return out*.5+.5
def bake(parts, size, name, ao=.55, angle=62, grow=None, chart=0): # chart: a long thin thing, its picture is pulled to fill the square
    """parts: dicts with `hi` (object), `lo` (object), `bone` (name or None for by nearness), `rough`, `metal`, `only`. Returns the corner data of them all in the game's axes and writes the pictures."""
    sc = bpy.context.scene; t0 = time.time(); vl = bpy.context.view_layer
    lows = [p['lo'] for p in parts]; 
    for o in D.objects: o.select_set(False)
    at = []; n = 0; V = []; F = []; pid = []
    for i, p in enumerate(parts): v, f = data(p['lo']); k = p.get('big', 1.); V.append(v); F.append(f+n); pid.append(np.full(len(f), i)); at.append((n, n+len(v))); n += len(v)
    V = np.vstack(V); F = np.vstack(F); pid = np.concatenate(pid); W = V.copy()
    for (a, b), p in zip(at, parts): W[a:b] = (V[a:b]-V[a:b].mean(0))*p.get('big', 1.)+V[a:b].mean(0) # more of the picture for what is looked at
    U = np.empty((len(F), 3, 2)); import xatlas; X = xatlas.Atlas(); X.add_mesh(W.astype(np.float32), F.astype(np.uint32)); co = xatlas.ChartOptions(); co.max_cost = 6.; co.normal_deviation_weight = 1.2; co.roundness_weight = .02; co.straightness_weight = 3.; po = xatlas.PackOptions(); po.padding = 3; po.resolution = size; po.bilinear = True; po.rotate_charts = True; X.generate(co, po)
    _, xi, xu = X[0]; xu = xu if chart else xu*np.array([X.width, X.height])/max(X.width, X.height); U[:] = xu[xi]; print('charts', X.chart_count, 'pages', X.atlas_count, 'use', round(float(X.utilization), 2), X.width, X.height)
    col = np.zeros((size, size, 4), np.float32); nor = np.zeros_like(col); alp = np.ones((size, size), np.float32); occ = np.ones((size, size), np.float32); got = np.zeros((size, size), bool)
    def target(o, img):
        m = D.materials.new('target'); m.use_nodes = True; q = m.node_tree.nodes.new('ShaderNodeTexImage'); q.image = img; m.node_tree.nodes.active = q; o.data.materials.clear(); o.data.materials.append(m)
    def shoot_(kind, lo, hi=None, samples=1, ext=.02):
        img = D.images.new('b', size, size, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; img.generated_color = (0, 0, 0, 0); target(lo, img); sc.cycles.samples = samples; b = sc.render.bake; b.margin = 0; b.use_clear = True; b.use_selected_to_active = hi is not None; b.cage_extrusion = ext; b.max_ray_distance = ext*2.2
        for o in D.objects: o.select_set(False)
        if hi: hi.select_set(True); hi.hide_render = False
        lo.select_set(True); vl.objects.active = lo; bpy.ops.object.bake(type=kind); A = np.empty(size*size*4, np.float32); img.pixels.foreach_get(A); D.images.remove(img); return A.reshape(size, size, 4)
    solo = [o for o in D.objects if o.type == 'MESH']
    for o in solo: o.hide_render = True
    made = []
    for i, p in enumerate(parts): # each part sees only the clay it was made from
        a, b = at[i]; f = F[pid == i]; lo = obj(f'lo{i}', V[a:b], f-a); lo.data.uv_layers.new(name='UVMap').data.foreach_set('uv', U[pid == i].ravel()); made.append(lo); hi = p['hi']; ext = p.get('ext', .02); m = hi.data.materials[0]; t = m.node_tree; pb = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED'); outn = next(q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'); was = outn.inputs['Surface'].links[0].from_socket
        def flat(sock):
            e = t.nodes.new('ShaderNodeEmission'); s = pb.inputs[sock]
            if sock == 'Normal': v = t.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (.5,)*3; v.inputs[2].default_value = (.5,)*3; t.links.new(s.links[0].from_socket if s.is_linked else t.nodes.new('ShaderNodeNewGeometry').outputs['Normal'], v.inputs[0]); t.links.new(v.outputs[0], e.inputs[0])
            elif s.is_linked: t.links.new(s.links[0].from_socket, e.inputs[0])
            else: v = s.default_value; e.inputs[0].default_value = tuple(v) if hasattr(v, '__len__') else (v, v, v, 1)
            t.links.new(e.outputs[0], outn.inputs['Surface']); B = shoot_('EMIT', lo, hi, 4, ext); t.links.new(was, outn.inputs['Surface']); return B
        A = flat('Base Color'); k = A[..., 3] > .5; col[k] = A[k]*np.array([*p.get('tint', (1, 1, 1)), 1]); got |= k
        if pb.inputs['Alpha'].is_linked: A = flat('Alpha'); alp[k] = A[k, 0]
        A = flat('Normal'); k = A[..., 3] > .5; nor[k] = A[k]
        hi.hide_render = True
    for o in made: o.hide_render = False
    for i, lo in enumerate(made): A = shoot_('AO', lo, None, 48); a = A[..., 3] > .5; occ[a] = A[a, 0]
    for o in made: D.objects.remove(o)
    ix = distance_transform_edt(~got, return_distances=False, return_indices=True); fill = lambda A: A[ix[0], ix[1]]
    rgb = np.clip(fill(col)[..., :3]*(1-ao+ao*fill(occ)[..., None]**1.1), 0, 1); srgb = np.where(rgb < .0031308, rgb*12.92, 1.055*rgb**(1/2.4)-.055); N = leaning(fill(nor)[..., :3]*2-1, V, F, U, at, size)
    from PIL import Image; I = np.flipud((srgb*255+.5).astype(np.uint8))
    if (alp < .5).any(): I = np.dstack([I, np.flipud((fill(alp)*255).astype(np.uint8))])
    Image.fromarray(I).save(OUT+name+'.webp', quality=86, method=6, exact=True); Image.fromarray(np.flipud((np.clip(N, 0, 1)*255+.5).astype(np.uint8))).save(OUT+name+'-n.webp', quality=82, method=6); print('baked', name, f'{time.time()-t0:.0f} s', 'tris', len(F))
    # one corner for every pair of place and picture
    nv = np.zeros_like(V)
    for (a, b), p in zip(at, parts): f = F[(F[:, 0] >= a) & (F[:, 0] < b)]; nv[a:b] = normals(V[a:b], f-a)
    keys = np.c_[F.ravel(), np.round(U.reshape(-1, 2)*65535).astype(np.int64)]; u, first, inv = np.unique(keys, axis=0, return_index=True, return_inverse=True); vi = u[:, 0]; uv = U.reshape(-1, 2)[first]; o = dict(pos=G(V[vi]), nor=G(nv[vi]), uv=np.c_[uv[:, 0], 1-uv[:, 1]], idx=inv.reshape(-1, 3)); part = np.empty(len(V), int)
    for i, (a, b) in enumerate(at): part[a:b] = i
    o['part'] = part[vi]; o['mat'] = np.array([[p.get('rough', .6), p.get('metal', 0), p.get('tone', 1), 0] for p in parts])[o['part']]; return o
def skinned(o, parts, rig):
    si = np.zeros((len(o['pos']), 4), int); sw = np.zeros((len(o['pos']), 4)); sw[:, 0] = 1
    for i, p in enumerate(parts):
        k = o['part'] == i
        if p.get('bone'): si[k, 0] = rig.i[p['bone']]
        elif p.get('w'): si[k], sw[k] = p['w'](o['pos'][k])
        else: si[k], sw[k] = rig.weights(o['pos'][k], p.get('only'), p.get('soft', .35))
    o['si'] = si; o['sw'] = sw; return o
def lod(o, n):
    """n triangles of it. o['shape']: where its corners are for this, if what is straight as it was made will bend later."""
    P = o.get('shape', o['pos']).astype(np.float32).copy(order='C'); I = o['idx'].astype(np.uint32).ravel()
    if n and len(I)//3 > n*1.05:
        A = np.c_[o['nor'], o['uv']].astype(np.float32).copy(order='C'); dst = np.zeros_like(I)
        for w, err in ((np.array([.25]*3+[.6, .6], np.float32), .05), (np.array([.05]*3+[.1, .1], np.float32), 1.)):
            k = mo.simplify_with_attributes(dst, I, P, A, w, target_index_count=n*3, target_error=err, options=mo.SIMPLIFY_PRUNE); k = k if np.isscalar(k) else k[0]
            if k < n*3*1.5: break
        if k > n*3*1.6: k = mo.simplify_sloppy(dst, I, P, target_index_count=n*3, target_error=1.); k = k if np.isscalar(k) else k[0]
        I = dst[:k]
    u, inv = np.unique(I, return_inverse=True); return {k: (v[u] if k != 'idx' else inv) for k, v in o.items()} | dict(idx=inv)
def write(name, o, rig, clips, lods, height, extra=None):
    """clips: name -> dict(frames=[[4x4 per bone]...], fps, loop, speed, rest)"""
    lo = o['pos'].min(0); hi = o['pos'].max(0); sp = np.maximum(hi-lo, 1e-6); blob = b''; anim = []; C = {}; row = 0
    def put(a, t): nonlocal blob; r = [len(blob), int(a.size), t]; blob += a.tobytes(); blob += b'\0'*(-len(blob) & 3); return r
    L = []
    for n in lods:
        l = lod(o, n); c = len(l['pos']); pos = np.zeros((c, 4), '<u2'); pos[:, :3] = np.round((l['pos']-lo)/sp*65535); nor = np.zeros((c, 4), 'i1'); nor[:, :3] = np.round(l['nor']*127); sw = np.round(l['sw']*255).astype(int); b = sw.argmax(1); sw[np.arange(c), b] += 255-sw.sum(1); I = l['idx']
        L.append(dict(count=c, tris=len(I)//3, pos=put(pos, 'Uint16Array'), nor=put(nor, 'Int8Array'), uv=put(np.round(np.clip(l['uv'], 0, 1)*65535).astype('<u2'), 'Uint16Array'), si=put(l['si'].astype('u1'), 'Uint8Array'), sw=put(sw.astype('u1'), 'Uint8Array'), mat=put(np.round(l['mat']*[255, 255, 255, 1]).astype('u1'), 'Uint8Array'), idx=put(I.astype('<u2' if c < 65536 else '<u4'), 'Uint16Array' if c < 65536 else 'Uint32Array')))
    for k, c in clips.items():
        Fm = np.array([[np.asarray(m)[:3] for m in f] for f in c['frames']]); anim.append(Fm.reshape(len(Fm), -1)); C[k] = dict(start=row, frames=len(Fm), fps=c.get('fps', 20), loop=bool(c.get('loop')), speed=round(float(c.get('speed', 0)), 3), **({'rest': [round(float(x), 2) for x in c['rest']]} if 'rest' in c else {}), **({'limp': 1} if c.get('limp') else {})); row += len(Fm)
    an = put(np.vstack(anim).astype('<f2').view('<u2'), 'Uint16Array'); first = np.array([m[:3] for m in clips[next(iter(clips))]['frames'][0]]); p = posed(o, first); meta = dict(name=name, kind='skinned', bones=len(rig.n), bbox=[lo.tolist(), hi.tolist()], height=height, size=[round(float(x), 2) for x in p.max(0)-p.min(0)], clips=C, lods=L, anim=an, planted=1, **(extra or {})); h = json.dumps(meta, separators=(',', ':')).encode(); h += b' '*(-(len(h)+4) & 3)
    open(OUT+name+'.bin', 'wb').write(struct.pack('<I', len(h))+h+blob); print('wrote', name, (len(h)+len(blob))//1024, 'KB', len(rig.n), 'bones', [l['tris'] for l in L], {k: (c['frames'], c['speed'], c.get('rest')) for k, c in C.items()})
def posed(o, M): h = np.c_[o['pos'], np.ones(len(o['pos']))]; M = np.asarray([np.asarray(m)[:3] for m in M]); return np.einsum('nkij,nj,nk->ni', M[o['si']], h, o['sw'])
def grounded(o, clips, feet, H, free=()):
    """Every frame stands with its lowest foot on the ground. feet: which corners count."""
    for k, c in clips.items():
        if k in free: continue
        for f in range(len(c['frames'])): y = np.percentile(posed(o, c['frames'][f])[feet, 1], 4); c['frames'][f] = [T4((0, -y-.004*H, 0))@m for m in c['frames'][f]]
def rest(o, c):
    p = posed(o, c['frames'][-1]); m = p.mean(0); w = np.percentile(np.abs(p-m), 80, axis=0); c['rest'] = [m[0], m[2], w[0], w[2]]
smooth = lambda x: (lambda t: t*t*(3-2*t))(np.clip(x, 0, 1))
def keys(K, t):
    """[[t, value], ...] eased; values may be numbers or lists."""
    for (a, x), (b, y) in zip(K, K[1:]):
        if t <= b: return np.asarray(x, float)+(np.asarray(y, float)-np.asarray(x, float))*smooth((t-a)/max(b-a, 1e-6))
    return np.asarray(K[-1][1], float)
def limp(o, rig, M0, H, runs, where=WORK):
    """Lets go of the body (tools/bake/limp.js), from the pose M0. runs: name -> options."""
    import subprocess, os, glob; at = [(M0[k]@np.r_[rig.a[k], 1])[:3].tolist() for k in range(len(rig.n))]; n = len(o['pos']); q = np.random.default_rng(1).permutation(n)[:9000]
    json.dump(dict(pos=o['pos'][q].ravel().tolist(), si=o['si'][q].ravel().tolist(), sw=o['sw'][q].ravel().tolist(), bones=[[b, rig.up[i]] for i, b in enumerate(rig.n)], M0=[np.asarray(m).ravel().tolist() for m in M0], at=at, H=H, runs=runs), open(where+'/in.json', 'w'))
    subprocess.run(['node', HERE+'/limp_run.mjs', where+'/in.json', where+'/out.json'], check=True, env={**os.environ, 'THREE_URL': THREE_URL}); R = json.load(open(where+'/out.json')); out = {}
    for k, r in R.items(): out[k] = dict(frames=[[np.array(m).reshape(3, 4) for m in f] for f in r['frames']], fps=r['fps'], limp=1)
    return out
