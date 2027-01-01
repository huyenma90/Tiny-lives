# Furnishes the houses: cuts the pieces of the "WW2 Village Interiors HD" pack (Core Systems Asset Factory) into the game's own
# format, builds the walls, floors and ceilings of every plan in js/sim/homes.js, and lets Cycles work out how the lamps and
# the sky light them.   python rooms.py <pack.blend> <plans.json> <out dir> [kit] [plan ...]      (needs bpy, numpy, pillow)
import bpy, sys, json, math, os, time
import numpy as np
from mathutils import Matrix, Vector, kdtree
blend, plans, out, *want = sys.argv[1:]
D = json.load(open(plans)); HALL, VILLA, PLANS = D['hall'], D['villa'], D['plans']
for p in PLANS.values(): p['list'] = [[*q, *[0, 0, {}][len(q) - 3:]] if len(q) < 6 else q[:5] + [q[5] or {}] for q in p['list']]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=blend)
SIZE, GMAX, SMAX = 1024, 1.0, 0.5
name_of = lambda m: m.split('.')[0]

# --- the pieces --------------------------------------------------------------------------------------------------------
def tris(objs, inv, turn=None, long=0.34):
    """Triangles of some objects in the game's axes: (material, 3 points, 3 normals, 3 uvs)."""
    R = {}
    for o in objs:
        me = o.data.copy(); import bmesh; b = bmesh.new(); b.from_mesh(me)
        for _ in range(4): # long sides are cut, so that light can change along them
            e = [q for q in b.edges if q.calc_length() > long]
            if not e: break
            bmesh.ops.subdivide_edges(b, edges=e, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(me); b.free(); M = inv @ o.matrix_world
        if turn and o in turn[0]: M = turn[1] @ M
        N = M.to_3x3().inverted().transposed(); uv = me.uv_layers.active; n = len(me.loops)
        co = np.array([(M @ me.vertices[l.vertex_index].co)[:] for l in me.loops]); no = np.array([(N @ Vector(me.corner_normals[i].vector))[:] for i in range(n)]); no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-9
        t = np.zeros((n, 2)) if uv is None else np.array([d.uv[:] for d in uv.data]); G = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        co, no, t = G(co), G(no), np.stack([t[:, 0], 1 - t[:, 1]], 1)
        for m in range(max(1, len(me.materials))):
            ix = np.array([list(p.loop_indices) for p in me.polygons if p.material_index == m]).reshape(-1)
            if len(ix): R.setdefault(name_of(me.materials[m].name) if me.materials else 'glass', []).append(np.concatenate([co[ix], no[ix], t[ix]], 1))
        bpy.data.meshes.remove(me)
    return {k: np.concatenate(v) for k, v in R.items()}
def weld(R):
    """Corners that are the same become one vertex. Returns vertices, and for every material its triangles."""
    V, G, base = [], [], 0
    for m, c in sorted(R.items()):
        u, first, back = np.unique(np.round(np.concatenate([c[:, :3] * 4000, c[:, 3:6] * 60, c[:, 6:] * 4000], 1)).astype(np.int64), axis=0, return_index=True, return_inverse=True); V.append(c[first]); G.append((m, back.reshape(-1) + base)); base += len(first)
    return np.concatenate(V), G
def thin(R, k):
    """The same piece with a share k of its triangles, for telephones."""
    V, G = weld(R); mats = [m for m, _ in G]; n = sum(len(i) for _, i in G) // 3
    if n < 60: return R
    me = bpy.data.meshes.new('thin'); pts, back = np.unique(np.round(V[:, :3] * 4000).astype(np.int64), axis=0, return_inverse=True); back = back.reshape(-1); F = np.concatenate([i for _, i in G]).reshape(-1, 3); W = back[F]; ok = (W[:, 0] != W[:, 1]) & (W[:, 1] != W[:, 2]) & (W[:, 0] != W[:, 2]); F = F[ok]; mi = np.concatenate([np.full(len(i) // 3, j) for j, (_, i) in enumerate(G)])[ok]
    me.from_pydata((pts / 4000).tolist(), [], back[F].tolist()); [me.materials.append(bpy.data.materials.new(m)) for m in mats]; me.polygons.foreach_set('material_index', mi.astype(np.int32)); uv = me.uv_layers.new(name='u'); uv.data.foreach_set('uv', V[F.reshape(-1), 6:8].astype(np.float32).reshape(-1)); me.update(); me.validate()
    o = bpy.data.objects.new('thin', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(k, min(1, 60 / n)); e = o.modifiers.new('n', 'WEIGHTED_NORMAL'); e.keep_sharp = True
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=0.7); q = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); Q = {}; uv = q.uv_layers.active.data; q.calc_loop_triangles()
    for t in q.loop_triangles:
        for l in t.loops: Q.setdefault(mats[t.material_index], []).append((*q.vertices[q.loops[l].vertex_index].co, *q.corner_normals[l].vector, *uv[l].uv))
    bpy.data.objects.remove(o); return {m: np.array(v) for m, v in Q.items()}

used = sorted({q[0] for p in PLANS.values() for q in p['list'] if q[0] != 'map'} | {'window_casement', 'window_casement_blue', 'door_front_green', 'door_front_blue', 'door_cellar_oak'})
def piece(n, leaf=0, part='all'):
    o = bpy.data.objects[n]; L = [o] + list(o.children_recursive); inv = o.matrix_world.inverted(); lf = [c for c in L if 'leaf' in c.name and n.startswith('door_')]; kids = lf + [d for c in lf for d in c.children_recursive]; kids = list(dict.fromkeys(kids)); L = [c for c in L if c.type == 'MESH']
    if part == 'leaf': h = lf[0]; return tris([c for c in kids if c.type == 'MESH'], h.matrix_world.inverted())
    if part == 'frame': L = [c for c in L if c not in kids]
    turn = None
    if leaf: p = inv @ lf[0].matrix_world.translation; turn = (kids, Matrix.Translation(p) @ Matrix.Rotation(math.radians(leaf), 4, 'Z') @ Matrix.Translation(-p))
    return tris(L, inv, turn)
KIT = {}
for n in used:
    if n.startswith('door_front') or n == 'door_cellar_oak': KIT[n + '_frame'] = piece(n, part='frame'); KIT[n + '_leaf'] = piece(n, part='leaf')
    if n.startswith('door_interior') or n == 'door_cellar_oak': KIT[n] = piece(n, leaf=-172)
    elif not n.startswith('door_front'): KIT[n] = piece(n)
FULL = {n: weld(R) for n, R in KIT.items()}; print('pieces', len(FULL), 'vertices', sum(len(v) for v, _ in FULL.values()), 'triangles', sum(len(i) for _, g in FULL.values() for _, i in g) // 3)
i8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
def pack(path, head, *bufs):
    bufs = [np.ascontiguousarray(b) for b in bufs]; off, H = 0, []
    for b in bufs: H.append([off, b.size, b.dtype.str[1:]]); off += (b.nbytes + 3) & ~3
    j = json.dumps({**head, 'buf': H}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f:
        f.write(np.array([len(j)], np.uint32).tobytes() + j)
        for b in bufs: f.write(b.tobytes() + b'\0' * (-b.nbytes % 4))
    print(path, os.path.getsize(path) // 1000, 'kB')
def bail(V, G, r=0.0026):
    """The wire handle of the lantern came as eight upright blocks, a staircase from close by. Every block becomes a rod along the bow it stood for; corners keep their order, which the baked light counts on."""
    own = list(range(len(V))); find = lambda i: i if own[i] == i else find(own[i]); at = {}
    for i, q in enumerate(np.round(V[:, :3] * 2000).astype(int).tolist()): own[find(i)] = find(at.setdefault(tuple(q), i))
    for _, ix in G:
        for a, b, c in ix.reshape(-1, 3).tolist(): own[find(a)] = find(b); own[find(b)] = find(c)
    who = np.array([find(i) for i in range(len(V))]); V = V.copy()
    for k in np.unique(who):
        q = who == k; lo, hi = V[q, :3].min(0), V[q, :3].max(0)
        if lo[1] < 0.29: continue
        mid, half = (lo + hi)[:2] / 2, (hi - lo)[:2] / 2; d = (half - 0.003) * [1, -1 if mid[0] > 0 else 1]; n = np.hypot(*d); tall = half[1] > half[0]; d = d / n * (-1 if tall and d[1] < 0 else 1); p = np.array([d[1], -d[0]] if tall else [-d[1], d[0]])
        u = (V[q, :2] - mid) / half; N = V[q, 3:5].copy(); l, w = (1, 0) if tall else (0, 1); V[q, :2] = mid + u[:, l:l + 1] * (n + r * 0.3) * d + u[:, w:w + 1] * r * p; V[q, 2] = np.sign(V[q, 2]) * r; V[q, 3:5] = N[:, l:l + 1] * d + N[:, w:w + 1] * p
    return V
def kit(path, L):
    P, N, T, I, H, v, t = [], [], [], [], {}, 0, 0
    for n, (V, G) in L.items():
        if n == 'lantern': V = bail(V, G)
        s = float(np.abs(V[:, :3]).max()) / 32000; g = []
        for m, i in G: g.append([m, t, len(i)]); I.append(i.astype(np.uint32)); t += len(i)
        H[n] = {'v': [v, len(V)], 's': s, 'g': g}; P.append(np.round(V[:, :3] / s).astype(np.int16)); N.append(i8(V[:, 3:6])); T.append(np.round(V[:, 6:8] * 4096).clip(-32767, 32767).astype(np.int16)); v += len(V)
    I = np.concatenate(I); assert max(len(V) for V, _ in L.values()) < 65536; pack(path, {'pieces': H}, np.concatenate(P), np.concatenate(N), np.concatenate(T), I.astype(np.uint16))

# --- walls, floors and what is nailed to them ----------------------------------------------------------------------------
class Shell:
    def __init__(s): s.pan, s.box = [], []
    def panel(s, o, u, v, w, h, mat, uv, holes=(), room=0):
        """A flat sheet: corner o, directions u and v (the light side is u x v), w by h metres. uv(a, b) gives the place on the picture."""
        if w > 0.01 and h > 0.01: s.pan.append((np.array(o, float), np.array(u, float), np.array(v, float), w, h, mat, uv, [q for q in holes], room))
    def beam(s, x0, x1, y0, y1, z0, z1, mat, tilt=None, step=0.4):
        s.box.append((x0, x1, y0, y1, z0, z1, mat, tilt, step))
TILE = lambda a, b: (a / 2, -b / 2)
WALL = lambda off: (lambda a, b: ((a + off) / 2, 1 - b / 2.8))
sheet_of = lambda kind, n: n if n in ('ceiling_plaster', 'stone_smooth', 'brick_bare') else kind + n # most names mean a wall or a floor, a few are used as they are
PARTNER = {'limewash_shelled': 'limewash_a', 'plaster_shelled': 'plaster_b', 'stone_shelled': 'stone_a'}
pick = lambda mat, hit: mat if hit else PARTNER.get(mat, mat) # a shell struck one wall of a room, not all four
def wall(S, ax, at, face, a0, a1, y, h, mat, holes=(), room=0, skirt=True):
    """A wall of a room. ax: the way it runs ('x' or 'z'), at: where, face: +1 or -1, the side it is seen from. holes: [from, to, low, high] along it."""
    f = [(p - a0, q - a0, lo, hi) for p, q, lo, hi in holes]; off = a0 + (1.37 if ax == 'z' else 0) + (0.9 if face > 0 else 0)
    # seen from its light side the sheet must run to the right
    if ax == 'x': u, n = ((1, 0, 0), 1) if face > 0 else ((-1, 0, 0), -1); o = (a0 if face > 0 else a1, y, at)
    else: u, n = ((0, 0, -1), 1) if face > 0 else ((0, 0, 1), -1); o = (at, y, a1 if face > 0 else a0)
    w = a1 - a0; back = (ax == 'x' and face < 0) or (ax == 'z' and face > 0); H = [((w - q if back else p), (w - p if back else q), lo, hi) for p, q, lo, hi in f]
    plain = sheet_of('wall_', mat) == mat; S.panel(o, u, (0, 1, 0), w, h, sheet_of('wall_', mat), (lambda a, b: ((a + off) / 2, -b / 2)) if plain else WALL(off), H, room)
    if skirt and not plain and 'stone' not in mat:
        cuts = sorted([(p, q) for p, q, lo, _ in holes if lo <= 0.02]); x = a0
        for p, q in cuts + [(a1, a1)]:
            if p - x > 0.05: b = (x, p, y, y + 0.12, at, at + 0.022 * face) if ax == 'x' else (at, at + 0.022 * face, y, y + 0.12, x, p); S.beam(min(b[0], b[1]), max(b[0], b[1]), b[2], b[3], min(b[4], b[5]), max(b[4], b[5]), 'wood_beam')
            x = q
def reveal(S, ax, a0, a1, d0, d1, y0, y1, mat, room, floor=None):
    """The four sides of a hole that goes through a wall from depth d0 to d1."""
    lo, hi = min(d0, d1), max(d0, d1); T = lambda a, b: (a / 2 + 0.3, 0.55 - b / 2.8)
    if ax == 'x':
        S.panel((a0, y0, hi), (0, 0, -1), (0, 1, 0), hi - lo, y1 - y0, mat, T, (), room); S.panel((a1, y0, lo), (0, 0, 1), (0, 1, 0), hi - lo, y1 - y0, mat, T, (), room)
        S.panel((a0, y1, lo), (1, 0, 0), (0, 0, 1), a1 - a0, hi - lo, mat, T, (), room); S.panel((a0, y0, hi), (1, 0, 0), (0, 0, -1), a1 - a0, hi - lo, floor or mat, TILE if floor else T, (), room)
    else:
        S.panel((lo, y0, a0), (1, 0, 0), (0, 1, 0), hi - lo, y1 - y0, mat, T, (), room); S.panel((hi, y0, a1), (-1, 0, 0), (0, 1, 0), hi - lo, y1 - y0, mat, T, (), room)
        S.panel((lo, y1, a0), (1, 0, 0), (0, 0, 1), hi - lo, a1 - a0, mat, T, (), room); S.panel((lo, y0, a1), (1, 0, 0), (0, 0, -1), hi - lo, a1 - a0, floor or mat, TILE if floor else T, (), room)
def deck(S, x0, x1, z0, z1, y, mat, down=False, holes=(), room=0):
    """A floor, or with `down` a ceiling."""
    if down: S.panel((x0, y, z0), (1, 0, 0), (0, 0, 1), x1 - x0, z1 - z0, mat, lambda a, b: ((a + x0) / 2, (b + z0) / 2), [(a - x0, b - x0, c - z0, d - z0) for a, b, c, d in holes], room)
    else: S.panel((x0, y, z1), (1, 0, 0), (0, 0, -1), x1 - x0, z1 - z0, mat, lambda a, b: ((a + x0) / 2, (z1 - b) / 2), [(a - x0, b - x0, z1 - d, z1 - c) for a, b, c, d in holes], room)
def hall(S, p, extra):
    H = HALL[p['k']]; y, h, X = H['floor'], H['high'], H['x']; z1 = H['z']; z0 = H.get('back', -z1); hq = p['k'] == 'hq'; P = 0.15
    for r, (a, b, c, d, _) in enumerate(p['rooms']):
        d = min(d, z1); c0, mat, fl = c, p['wall'][r], sheet_of('floor_', p['floor'][r]); in_x = lambda v, e: abs(v - e) < 1e-6
        x0, x1 = a + (0 if in_x(a, -X) else P), b - (0 if in_x(b, X) else P); q0, q1 = c + (0 if in_x(c, z0) else P), d - (0 if in_x(d, z1) else P); off = []
        deck(S, x0, x1, q0, q1, y, fl, room=r); joists = (p['k'] == 'barn') or (p['k'] == 'cottage' and fl.endswith('flags')); deck(S, x0, x1, q0, q1, y + h, 'floor_planks' if joists else 'ceiling_plaster', True, room=r)
        holes = {'n': [], 's': [], 'w': [], 'e': []} # n: the back wall
        for w, side, zz in ((H['windows'].get('front', []), 's', z1), (H['windows'].get('back', []), 'n', z0)):
            if (side == 's' and not in_x(d, z1)) or (side == 'n' and not in_x(c, z0)): continue
            for m in w:
                if x0 < m < x1: W = H['win']; holes[side].append((m - W['w'], m + W['w'], W['sill'], W['head'])); reveal(S, 'x', m - W['w'], m + W['w'], zz, zz + (0.45 if side == 's' else -0.45), y + W['sill'], y + W['head'], sheet_of('wall_', pick(mat, 0)), r); extra.append(['window_casement' + ('_blue' if p['blue'] else ''), m, zz + (0.15 if side == 's' else -0.15), 180 if side == 's' else 0, 0, {}])
        D = H['door']
        if not hq and x0 < D['x'] < x1: holes['n'].append((D['x'] - D['w'], D['x'] + D['w'], 0, D['head'])); reveal(S, 'x', D['x'] - D['w'], D['x'] + D['w'], z0, z0 - 0.45, y, y + D['head'], sheet_of('wall_', pick(mat, 0)), r, 'floor_flags'); extra.append([('door_cellar_oak' if p['k'] == 'barn' else 'door_front_' + ('blue' if p['blue'] else 'green')) + '_frame', D['x'], z0 - P, 0, 0, {}])
        if hq and r == 0:
            hx0, hx1, hz0, hz1 = H['hall']; hz1 = D['at'] + 0.06; top = 2.5; holes['s'].append((hx0, hx1, 0, top)); wall(S, 'z', hx0, 1, hz0, hz1, y, top, mat, (), r); wall(S, 'z', hx1, -1, hz0, hz1, y, top, mat, (), r); deck(S, hx0, hx1, hz0, hz1, y, fl, room=r); deck(S, hx0, hx1, hz0, hz1, y + top, 'ceiling_plaster', True, room=r); wall(S, 'x', hz1, -1, hx0, hx1, y, top, mat, [(hx0 + 0.02, hx1 - 0.02, 0, D['head'] - y)], r)
        for way, at, f, t, *gaps in H['cross']:
            for g in gaps:
                hole = (g - 0.45, g + 0.45, 0, 2.1)
                if way == 'z' and q0 < g < q1:
                    if abs(x1 - (at - P)) < 1e-6: holes['e'].append(hole); reveal(S, 'z', g - 0.45, g + 0.45, at - P, at + P, y, y + 2.1, sheet_of('wall_', pick(mat, 0)), r, fl)
                    if abs(x0 - (at + P)) < 1e-6: holes['w'].append(hole)
                if way == 'x' and x0 < g < x1:
                    if abs(q1 - (at - P)) < 1e-6: holes['s'].append(hole); reveal(S, 'x', g - 0.45, g + 0.45, at - P, at + P, y, y + 2.1, sheet_of('wall_', pick(mat, 0)), r, fl)
                    if abs(q0 - (at + P)) < 1e-6: holes['n'].append(hole)
        wall(S, 'x', q0, 1, x0, x1, y, h, pick(mat, 0), holes['n'], r); wall(S, 'x', q1, -1, x0, x1, y, h, pick(mat, 0), holes['s'], r); wall(S, 'z', x0, 1, q0, q1, y, h, pick(mat, r == 1), holes['w'], r); wall(S, 'z', x1, -1, q0, q1, y, h, pick(mat, r != 1), holes['e'], r)
        t = y + h
        if joists:
            n = max(2, round((x1 - x0) / 0.62)); [S.beam(x0 + (i + 0.5) * (x1 - x0) / n - 0.055, x0 + (i + 0.5) * (x1 - x0) / n + 0.055, t - 0.17, t, q0, q1, 'wood_beam') for i in range(n)]; zs = [-1.3, 1.3] if p['k'] == 'barn' and r == 0 else [(q0 + q1) / 2]
            for z in zs: S.beam(x0, x1, t - 0.4, t - 0.17, z - 0.1, z + 0.1, 'wood_beam')
            if p['k'] == 'barn' and r == 0: [S.beam(-3.0, -2.8, y + 2.13, t - 0.4, z - 0.1, z + 0.1, 'wood_beam') for z in zs]
        elif hq:
            n = round((x1 - x0) / 1.15); # steel joists carry the concrete
            for i in range(n): x = x0 + (i + 0.5) * (x1 - x0) / n; S.beam(x - 0.07, x + 0.07, t - 0.17, t - 0.15, q0, q1, 'iron'); S.beam(x - 0.012, x + 0.012, t - 0.15, t, q0, q1, 'iron')
        else: S.beam(x0, x1, t - 0.2, t, (q0 + q1) / 2 - 0.1, (q0 + q1) / 2 + 0.1, 'wood_beam')
def villa(S, p, extra):
    V = VILLA; L, X, Z0, Z1, W, D, T = V['levels'], V['x'], V['back'], V['front'], V['win'], V['door'], V['stairs']; e = 0.016; X -= e; Z0 += e; Z1 -= e
    for f, y0 in enumerate(L):
        y = y0 + 0.012; top = (L[f + 1] - 0.116) if f < 2 else V['roof'] + 0.03; h = top - y; mat = p['wall'][f]; win = lambda q: [(a - W['w'], a + W['w'], y0 + W['sill'] - y, y0 + W['head'] - y) for a in q]; well = [(T['x0'], T['x1'], Z0, T['z'])]
        wall(S, 'x', Z1, -1, -X, X, y, h, pick(mat, 0), win(V['windows']['front']), f); wall(S, 'x', Z0, 1, -X, X, y, h, pick(mat, 0), win(V['windows']['back']) if f else [(D['x0'], D['x1'], 0, D['head'] - y)], f)
        for s in (-1, 1): wall(S, 'z', s * X, -s, Z0, Z1, y, h, pick(mat, s > 0), win(V['windows']['side']), f)
        deck(S, -X, X, Z0, Z1, y, 'floor_' + p['floor'][f], holes=well if f else (), room=f); deck(S, -X, X if f < 2 else 1.04, Z0, Z1, top, 'ceiling_plaster', True, holes=well if f < 2 else (), room=f)
        if f < 2:
            x = -3.3
            while x < 3.6: S.beam(x - 0.072, x + 0.072, top - 0.17, top, T['z'], Z1, 'wood_beam'); x += 0.94
            S.beam(-X, X, top - 0.21, top, T['z'] - 0.01, T['z'] + 0.21, 'wood_beam')
            n = 14; h1 = (L[f + 1] - y0) / n; r = (T['x1'] - T['x0']) / n
            for i in range(n): S.beam(T['x0'] + i * r - 0.01, T['x0'] + (i + 1) * r + 0.03, y0 + (i + 1) * h1 - 0.045, y0 + (i + 1) * h1 + 0.006, Z0, T['z'] - 0.005, 'floor_planks'); S.beam(T['x0'] + i * r + 0.004, T['x0'] + i * r + 0.034, y0 + i * h1, y0 + (i + 1) * h1 - 0.04, Z0, T['z'] - 0.005, 'wood_beam')
            a = math.atan2(L[f + 1] - y0, T['x1'] - T['x0']); l = math.hypot(L[f + 1] - y0, T['x1'] - T['x0']); S.beam(0, l, -0.17, 0.15, T['z'] - 0.07, T['z'] + 0.012, 'wood_beam', (T['x0'], y0, a)); S.beam(0.05, l + 0.1, 0.72, 0.79, T['z'] - 0.066, T['z'] + 0.006, 'wood_beam', (T['x0'], y0, a))
    for i in range(1, 13): # boarded in below the first flight
        x = T['x0'] + i * 0.285; k = ((x + 0.14 - T['x0']) / (T['x1'] - T['x0'])) * (L[1] - L[0]) - 0.16
        if k > 0.05: S.beam(x, x + 0.28, L[0] + 0.01, L[0] + k, T['z'] - 0.03, T['z'] + 0.018, 'floor_planks')
    S.beam(T['x1'] + 0.004, T['x1'] + 0.062, L[0], L[1] - 0.3, Z0, T['z'], 'floor_planks')

# --- baking ------------------------------------------------------------------------------------------------------------
TONE = {}
def tone(m):
    if m not in TONE:
        im = next((i for i in bpy.data.images if i.name.startswith(f'ww2v_{m}_basecolor')), None); c = (0.5, 0.45, 0.4)
        f = os.path.join(os.path.dirname(blend), '..', 'models', 'textures_1k', f'ww2v_{m}_basecolor.png')
        if os.path.exists(f):
            from PIL import Image
            a = np.asarray(Image.open(f).convert('RGB').resize((64, 64))).astype(float) / 255; c = tuple((np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)).mean((0, 1)))
        TONE[m] = c
    return TONE[m]
def material(m, img=None):
    M = bpy.data.materials.new('b_' + m); M.use_nodes = True; N = M.node_tree.nodes; b = N.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*tone(m), 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    if img: t = N.new('ShaderNodeTexImage'); t.image = img; N.active = t
    return M
def boxmesh(b):
    """A bar, cut along its length, as corners (point, normal, uv)."""
    x0, x1, y0, y1, z0, z1, m, tilt, step = b; C = []; lo, hi = np.array([x0, y0, z0]), np.array([x1, y1, z1]); L = int(np.argmax(hi - lo)) # the grain runs along it
    for ax in range(3):
        for s in (0, 1):
            u, v = [(1, 2), (2, 0), (0, 1)][ax]; n = np.zeros(3); n[ax] = 1 if s else -1
            if v == L: u, v = v, u; flip = True
            else: flip = False
            nu = max(1, int(math.ceil((hi[u] - lo[u]) / step))); nv = max(1, int(math.ceil((hi[v] - lo[v]) / step)))
            for i in range(nu):
                for j in range(nv):
                    q = []
                    for a, c in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): p = np.zeros(3); p[ax] = (hi if s else lo)[ax]; p[u] = lo[u] + (hi[u] - lo[u]) * a / nu; p[v] = lo[v] + (hi[v] - lo[v]) * c / nv; w = (p[u] / 2 + 0.13 * ax, p[v] / 2 + 0.37 * ax + 0.21 * s) if L == u or L != v else (p[v] / 2, p[u] / 2); q.append((*p, *n, *w))
                    for t in ((0, 1, 2), (0, 2, 3)):
                        t = t if (bool(s) != flip) else t[::-1]; C += [q[k] for k in t]
    C = np.array(C)
    if tilt: ox, oy, a = tilt; c, s = math.cos(a), math.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); C[:, :3] = C[:, :3] @ R.T + [ox, oy, 0]; C[:, 3:6] = C[:, 3:6] @ R.T
    return C
def chart(S):
    """Gives every panel its place on the light map."""
    lo, hi = 8, 140
    def fit(k):
        R = sorted([(max(3, math.ceil(p[4] * k) + 1), max(3, math.ceil(p[3] * k) + 1), i) for i, p in enumerate(S.pan)], reverse=True); x = y = row = 0; A = {}
        for h, w, i in R:
            if w + 4 > SIZE: return None
            if x + w + 4 > SIZE: x = 0; y += row; row = 0
            if y + h + 4 > SIZE: return None
            A[i] = (x + 2, y + 2, w, h); x += w + 4; row = max(row, h + 4)
        return A
    for _ in range(24):
        m = (lo + hi) / 2
        if fit(m): lo = m
        else: hi = m
    print('  light map: %.1f texels a metre' % lo); return fit(lo)
def panelmesh(p, at):
    o, u, v, w, h, m, uv, holes, room = p; n = np.cross(u, v); X = sorted({0, w, *[max(0, min(w, q)) for a in holes for q in a[:2]]}); Y = sorted({0, h, *[max(0, min(h, q)) for a in holes for q in a[2:]]}); C = []; lx, ly, lw, lh = at
    for x0, x1 in zip(X, X[1:]):
        for y0, y1 in zip(Y, Y[1:]):
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            if any(a < mx < b and c < my < d for a, b, c, d in holes): continue
            q = [(*(o + u * a + v * b), *n, *uv(a, b), (lx + 0.5 + a / w * (lw - 1)) / SIZE, (ly + 0.5 + b / h * (lh - 1)) / SIZE) for a, b in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; C += [q[k] for k in (0, 1, 2, 0, 2, 3)]
    return np.array(C)
def to_mesh(name, V, F, mats, mi, lm=None):
    me = bpy.data.meshes.new(name); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], F.tolist()); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', np.asarray(mi, np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update()
    if lm is not None: l = me.uv_layers.new(name='lm'); l.data.foreach_set('uv', lm[F.reshape(-1)].astype(np.float32).reshape(-1))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def read(img): a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)[:, :, :3].copy()
def soften(a, mask, n=1):
    """Evens out the grain left by the bake, inside every sheet."""
    for _ in range(n):
        s = np.zeros_like(a); w = np.zeros(a.shape[:2] + (1,))
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): k = [4, 2, 1][abs(dx) + abs(dy)]; q = np.roll(mask, (dy, dx), (0, 1)); same = (q == mask)[..., None] * k; s += np.roll(a, (dy, dx), (0, 1)) * same; w += same
        a = s / w
    return a
def analytic(P, N, lamp): d = lamp - P; r2 = (d * d).sum(1); r = np.sqrt(r2); return np.clip((N * d).sum(1) / r, 0, 1) / np.maximum(r2, 0.02)
def bake(name):
    t0 = time.time(); p = PLANS[name]; p['blue'] = any('blue' in q[0] for q in p['list']); S = Shell(); extra = []; (villa if p['k'] == 'villa' else hall)(S, p, extra)
    for n, x, z, r, y, o in p['list']: # sheets of paper on the wall
        if n == 'map': w, h = o['w'], o['h']; a = math.radians(r); c, s = math.cos(a), math.sin(a); f = p['levels'][o.get('f', 0)] + y; O = np.array([x - w / 2 * c + 0.012 * s, f, z + w / 2 * s + 0.012 * c]); S.panel(O, (c, 0, -s), (0, 1, 0), w, h, 'paper_map', (lambda w, h: lambda a, b: (a / w * min(1, w / h), 1 - b / h))(w, h), (), 0)
    rooms = p['rooms']; room_at = lambda x, y, z: next((i for i, (a, b, c, d, f) in enumerate(rooms) if a <= x <= b and c <= z <= d and p['levels'][f] - 0.3 <= y < (p['levels'] + [99])[f + 1] - 0.3), 0)
    place = [(q[0], q[1], p['levels'][q[5].get('f', 0)] + q[4], q[2], q[3]) for q in p['list'] + extra if q[0] != 'map']
    at = chart(S); pm = [panelmesh(q, at[i]) for i, q in enumerate(S.pan)]
    # the sheets
    PV, PG = [], {}; n = 0; proom = []
    for q, c in zip(S.pan, pm):
        u, first, back = np.unique(np.round(c * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); PV.append(c[first]); PG.setdefault(q[5], []).append(back.reshape(-1) + n); n += len(first); m = (c[:, :3].min(0) + c[:, :3].max(0)) / 2 + np.cross(q[1], q[2]) * 0.1; proom += [room_at(*m)] * len(first)
    PV = np.concatenate(PV); proom = np.array(proom)
    # bars, then the pieces
    BV, BG = weld({m: np.concatenate([boxmesh(b) for b in S.box if b[6] == m]) for m in {b[6] for b in S.box}}) if S.box else (np.zeros((0, 8)), []); parts = [(BV, BG)]; span = []
    for nme, x, y, z, r in place:
        V, G = FULL[nme]; V = V.copy(); a = math.radians(r); c, s = math.cos(a), math.sin(a); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); V[:, :3] = V[:, :3] @ R.T + [x, y, z]; V[:, 3:6] = V[:, 3:6] @ R.T; parts.append((V, G))
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    img = bpy.data.images.new('lm', SIZE, SIZE, float_buffer=True, is_data=True); mats, F, mi, V, n = {}, [], [], [], 0
    for v, G in parts:
        span.append((n, len(v)))
        for m, i in G:
            if not m.startswith('glass'): F.append(i.reshape(-1, 3) + n); mi += [list(mats).index(m) if m in mats else (mats.setdefault(m, material(m)), len(mats) - 1)[1]] * (len(i) // 3)
        V.append(v); n += len(v)
    V = np.concatenate(V); stuff = to_mesh('stuff', V, np.concatenate(F), list(mats.values()), mi); col = stuff.data.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); stuff.data.color_attributes.active_color = col
    pmats = {m: material(m, img) for m in PG}; pi = np.concatenate([np.full(sum(len(i) for i in g) // 3, k) for k, g in enumerate(PG.values())]); sheet = to_mesh('sheet', PV, np.concatenate([np.concatenate(g) for g in PG.values()]).reshape(-1, 3), list(pmats.values()), pi, PV[:, 8:10])
    g = bpy.data.meshes.new('ground'); g.from_pydata([(-60, -60, -0.02), (60, -60, -0.02), (60, 60, -0.02), (-60, 60, -0.02)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('ground', g); m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.1, 0.1, 0.07, 1); g.materials.append(m); bpy.context.scene.collection.objects.link(go)
    if p['k'] == 'villa': # the roof over the top floor, open where it fell in
        rf = bpy.data.meshes.new('roof'); y = VILLA['roof']; q = []; fc = []
        for a, b, c, d in ((-4.4, 4.4, 0, 1), (-4.4, 0.9, 1, 2), (0.9, 4.4, 1, 1.25), (2.9, 4.4, 1.25, 2)):
            pt = lambda x, t: (x, (1 - t) * 3.9, y + 4 * (1 - abs(1 - t)) - 0.3); k = len(q); q += [pt(a, c), pt(b, c), pt(b, d), pt(a, d)]; fc.append((k, k + 1, k + 2, k + 3))
        rf.from_pydata(q, [], fc); bpy.context.scene.collection.objects.link(bpy.data.objects.new('roof', rf))
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.use_adaptive_sampling = False; cy.max_bounces = 6; cy.diffuse_bounces = 5; cy.sample_clamp_indirect = 3; sc.render.bake.margin = 3; sc.render.bake.margin_type = 'EXTEND'; sc.render.bake.use_clear = True; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('sky'); w.use_nodes = True; sc.world = w; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); lamps = []
    for l in p['lamps']['all']: d = bpy.data.lights.new('l', 'POINT'); d.energy = 4 * math.pi ** 2; d.shadow_soft_size = 0.05 if l['n'] == 'pendant_bulb' else 0.03; o = bpy.data.objects.new('l', d); o.location = (l['x'], -l['z'], l['y']); sc.collection.objects.link(o); lamps.append(o)
    def run(kind, spp, sky, lit):
        bg.inputs[1].default_value = sky; cy.samples = spp; R = []
        for o in lamps: o.hide_render = not lit
        for o, tg in ((sheet, 'IMAGE_TEXTURES'), (stuff, 'VERTEX_COLORS')):
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE', pass_filter=kind, target=tg, use_clear=True)
            if tg[0] == 'I': R.append(read(img))
            else: a = np.empty(len(V) * 4, np.float32); col.data.foreach_get('color', a); R.append(a.reshape(-1, 4)[:, :3].copy())
        return R
    Q = float(os.environ.get('Q', 1)); N = lambda s: max(4, int(s * Q)); D1 = run({'DIRECT'}, N(24), 0, True) if lamps else None; D2 = run({'INDIRECT'}, N(220), 0, True) if lamps else None; D3 = run({'DIRECT', 'INDIRECT'}, N(260), 1, False)
    # where every texel lies, to know what its lamp would give without shadows
    mask = np.zeros((SIZE, SIZE), np.int32); TP, TN, TR = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE), np.int32); first = 0
    for i, q in enumerate(S.pan): x, y, lw, lh = at[i]; a = (np.arange(-2, lw + 2)).clip(0, lw - 1) / (lw - 1) * q[3]; b = (np.arange(-2, lh + 2)).clip(0, lh - 1) / (lh - 1) * q[4]; sl = (slice(y - 2, y + lh + 2), slice(x - 2, x + lw + 2)); TP[sl] = q[0] + a[None, :, None] * q[1] + b[:, None, None] * q[2]; TN[sl] = np.cross(q[1], q[2]); mask[sl] = i + 1; cen = q[0] + q[1] * q[3] / 2 + q[2] * q[4] / 2 + np.cross(q[1], q[2]) * 0.1; TR[sl] = room_at(*cen)
    LP = np.array([[l['x'], l['y'], l['z']] for l in p['lamps']['all']] or [[0, 0, 0]]); main = np.array(p['lamps']['main'])
    def split(P, Nn, R, d, ind, sky):
        k = main[R]; own = np.where(k >= 0, analytic(P, Nn, LP[np.maximum(k, 0)]), 0); d, ind = (d.mean(1), ind.mean(1)) if d is not None else (own * 0, own * 0); vis = np.where(own > 1e-3, np.clip(d / np.maximum(own, 1e-3), 0, 1), np.where(own > 0, 1, 0)); rest = np.maximum(0, d - vis * own) + ind; return np.stack([vis, np.sqrt(np.clip(rest / GMAX, 0, 1)), np.sqrt(np.clip(sky.mean(1) / SMAX, 0, 1))], 1)
    f = lambda a: a.reshape(-1, a.shape[-1]); im2 = soften(D2[0], mask, 3) if D2 else None; im3 = soften(D3[0], mask, 3); im1 = soften(D1[0], mask, 1) if D1 else None
    if os.environ.get('CAL') and D1: own = analytic(f(TP), f(TN), LP[np.maximum(main[TR.reshape(-1)], 0)]); r = f(im1).mean(1) / np.maximum(own, 1e-3); ok = own > 0.1; print('  calibration', np.percentile(r[ok], [10, 50, 75, 90, 99]))
    I = split(f(TP), f(TN), TR.reshape(-1), f(im1) if D1 else None, f(im2) if D2 else None, f(im3)).reshape(SIZE, SIZE, 3); I[mask == 0] = 0
    from PIL import Image
    Image.fromarray(np.round(I * 255).astype(np.uint8)).save(f'{out}/{name}-light.png')
    # every piece is lit by the lamp of the room it stands in
    sroom = np.zeros(len(V), np.int32); prm = [0] * len(place)
    for k, (a, c) in enumerate(span):
        if k: nme, x, y, z, r = place[k - 1]; fwd = (math.sin(math.radians(r)) * 0.25, math.cos(math.radians(r)) * 0.25); prm[k - 1] = room_at(max(-99, x + fwd[0]), y, z + fwd[1]); sroom[a:a + c] = prm[k - 1]
        else: sroom[a:a + c] = [room_at(*(q[:3] + q[3:6] * 0.06)) for q in V[a:a + c]]
    LV = np.round(split(V[:, :3], V[:, 3:6], sroom, D1[1] if D1 else None, D2[1] if D2 else None, D3[1]) * 255).astype(np.uint8)
    # write it: sheets and bars belong to this house, of the pieces only the light
    nb = span[0][1]; OV = np.concatenate([np.concatenate([PV, np.zeros((0, 10))]), np.concatenate([BV, np.zeros((nb, 2))], 1)]); G = {}
    for m, g_ in PG.items(): G.setdefault(m, []).append(np.concatenate(g_))
    for m, i in BG: G.setdefault(m, []).append(i + len(PV))
    idx, gs, t = [], [], 0
    for m, q in G.items(): q = np.concatenate(q); idx.append(q); gs.append([m, t, len(q)]); t += len(q)
    OL = np.concatenate([np.zeros((len(PV), 3), np.uint8), LV[:nb]]); OR = np.concatenate([proom, sroom[:nb]]).astype(np.uint8); pos = np.round(OV[:, :3] * 2048).clip(-32767, 32767).astype(np.int16); own = (pos, i8(OV[:, 3:6]), np.round(OV[:, 6:8] * 4096).clip(-32767, 32767).astype(np.int16), np.round(OV[:, 8:10] * 65535).astype(np.uint16), OL, OR, np.concatenate(idx).astype(np.uint32)); head = {'own': {'v': len(OV), 'sheets': len(PV), 'g': gs}, 'put': [[a, round(x, 3), round(y, 3), round(z, 3), r, k] for (a, x, y, z, r), k in zip(place, prm)]}
    pack(f'{out}/{name}.bin', head, *own, LV[nb:])
    if os.path.exists(f'{out}/thin.npy'):
        T = np.load(f'{out}/thin.npy', allow_pickle=True).item(); Ls = []
        for (a, c), (nme, *_rest) in zip(span[1:], place):
            V0 = FULL[nme][0]; K = kdtree.KDTree(len(V0)); [K.insert((*v[:3], *()), j) for j, v in enumerate(V0)]; K.balance(); L0 = LV[a:a + c].astype(float); R = np.zeros((len(T[nme][0]), 3))
            for j, v in enumerate(T[nme][0]):
                s = 0
                for co, q, d in K.find_n(v[:3], 6): k = max(0, float(np.dot(V0[q][3:6], v[3:6]))) ** 2 / (d * d + 1e-4) + 1e-9; R[j] += L0[q] * k; s += k
                R[j] /= s
            Ls.append(np.round(R).astype(np.uint8))
        pack(f'{out}/{name}-s.bin', head, *own, np.concatenate(Ls) if Ls else np.zeros((0, 3), np.uint8))
    print(name, 'pieces', len(place), 'triangles', sum(len(i) for _, g_ in parts for _, i in g_) // 3 + len(np.concatenate([np.concatenate(g_) for g_ in PG.values()])) // 3, '%.0f s' % (time.time() - t0), flush=True)

if 'kit' in want: kit(f'{out}/kit.bin', FULL); THIN = {n: weld(thin(R, 0.3)) for n, R in KIT.items()}; print('thin', sum(len(i) for _, g in THIN.values() for _, i in g) // 3); kit(f'{out}/kit-s.bin', THIN); np.save(f'{out}/thin.npy', THIN, allow_pickle=True)
for n in [q for q in want if q != 'kit'] or []: bake(n)
