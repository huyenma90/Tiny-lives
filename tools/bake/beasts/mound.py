"""python tools/bake/beasts/mound.py [bake] [clip,frame,frame,... ...]   The heap of the dead: assets/models/mound.*. See coat.py for what it needs.
Some seventy of the game's own bodies, drowned and soldiers, in one mass that drags itself along on two arms plaited out of them. The colours come from their own pictures. A dozen of them
stick out to the waist and have a bone each, so that the heap is never still; round the gash in front, arms take the place of teeth."""
import sys, pickle; import game; from rig import *; from look import view; from PIL import Image
H = 5.2; g = lambda p: (p[0], p[2], -p[1]); V3 = lambda *a: np.array(a, float); parts = []
bones = {'base': (None, g((0, .5, .9)), g((0, .5, 1.7)), 2.5), 'hump': ('base', g((0, .5, 2.2)), g((0, .2, 3.9)), 2.2), 'head': ('base', g((0, -.8, 2.1)), g((0, -2.3, 2.0)), 1.45), 'tail': ('base', g((0, 2.0, 1.2)), g((0, 4.0, .6)), 1.5)}
for s, n in ((1, 'L'), (-1, 'R')): bones['arm'+n] = ('hump', g((s*1.9, -.9, 2.9)), g((s*3.15, -1.5, 2.55)), 1.0); bones['fore'+n] = ('arm'+n, g((s*3.15, -1.5, 2.55)), g((s*3.2, -2.85, .6)), .85); bones['hand'+n] = ('fore'+n, g((s*3.2, -2.85, .6)), g((s*3.2, -3.8, .2)), .9)
# who sticks out of it: where the waist is, which way the body points, and the bone it hangs on
OUT = [((1.35, -1.55, 3.55), (.35, -.75, .6), 'hump'), ((-.75, -1.25, 4.05), (-.3, -.7, .75), 'hump'), ((-2.0, .3, 3.3), (-.85, -.25, .6), 'hump'), ((2.15, 1.0, 2.9), (.9, .15, .55), 'hump'), ((.3, 1.2, 4.2), (.1, .45, 1.), 'hump'), ((-1.6, 2.2, 2.9), (-.55, .6, .65), 'hump'), ((2.35, -.2, 1.3), (1., -.45, .15), 'base'), ((-2.5, 1.2, 1.3), (-1., .1, .2), 'base'), ((1.6, 2.9, 1.5), (.7, .75, .3), 'tail'), ((-.5, 3.7, 1.0), (-.2, 1., .25), 'tail'), ((-3.2, -2.2, 1.9), (-.8, -.6, .25), 'foreR'), ((2.75, -1.1, 3.1), (.35, -.3, .95), 'armL')]
for i, (p, d, b) in enumerate(OUT): bones[f'out{i}'] = (b, g(p), g(V3(*p)+unit(d)*.9), 0)
rig = Rig(bones); MAIN = [b for b in bones if b[:3] != 'out']
_t = {}
def body(name, clip, u):
    """One of the game's bodies, standing on 0, with colours picked from its picture: corners, tris, and points all over it with their colours."""
    m = game.meta(name); c = m['clips'][clip]; p, uv, f, m = game.load(name, c['start']+int(round(u*(c['frames']-1))), lod=1 if name == 'soldier' else 0); V = np.c_[p[:, 0], -p[:, 2], p[:, 1]]; _, k, inv = np.unique(np.round(V, 4), axis=0, return_index=True, return_inverse=True); F = inv.ravel()[f]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    if name not in _t: _t[name] = (np.asarray(Image.open(game.ROOT+name+'.webp').convert('RGB'), float)/255)**2.2
    I = _t[name]; R = np.random.default_rng(1); n = 26000; A = np.linalg.norm(np.cross(V[f[:, 1]]-V[f[:, 0]], V[f[:, 2]]-V[f[:, 0]]), axis=1); t = R.choice(len(f), n, p=A/A.sum()); a, b = R.random((2, n)); q = a+b > 1; a[q] = 1-a[q]; b[q] = 1-b[q]; w = np.stack([1-a-b, a, b], 1); P = np.einsum('ni,nij->nj', w, V[f[t]]); q = np.einsum('ni,nij->nj', w, uv[f[t]]); C = I[np.clip((q[:, 1]*I.shape[0]).astype(int), 0, I.shape[0]-1), np.clip((q[:, 0]*I.shape[1]).astype(int), 0, I.shape[1]-1)]*(1.5 if name == 'soldier' else 3.2); l = m['lods'][1 if name == 'soldier' else 0]; bone = l['si'].reshape(-1, 4)[np.arange(len(p)), l['sw'].reshape(-1, 4).argmax(1)]; return V[k], F[ok], P, C, bone[k]
CAST = [('drowned', 'attack', .3), ('drowned', 'walk', .2), ('drowned', 'die', .8), ('drowned', 'rise', .2), ('husk', 'attack', .5), ('husk', 'die', .7), ('soldier', 'cower', .5), ('soldier', 'die', .9), ('soldier', 'lie', .5), ('soldier', 'run', .3), ('drowned', 'attack2', .6), ('soldier', 'moan', .5)]
def frame(z, y): # the long way of the body along z, its front along -y
    z = unit(z); y = unit(V3(*y)-z*(V3(*y)@z)); return np.stack([np.cross(y, z), y, z], 1)
def core():
    c = Clay(); c.ball((0, .5, 2.05), (2.15, 2.5, 1.95), .5); c.ball((0, .1, 3.2), (1.7, 1.6, 1.15), .7); c.ball((0, -1.3, 2.1), (1.35, 1.2, 1.35), .5); c.ball((0, 2.7, 1.0), (1.5, 1.7, .95), .8)
    for s in (1, -1): c.cone((s*1.5, -.6, 3.0), (s*3.15, -1.5, 2.55), .85, .60, .5); c.cone((s*3.15, -1.5, 2.55), (s*3.2, -2.85, .62), .58, .42, .25); c.ball((s*3.2, -3.05, .42), (.58, .7, .36), .25)
    return c
def heap():
    """Where everybody lies: [name, pose, place, turn, size], and the arms that stick out by themselves [place, way, size]."""
    R = np.random.default_rng(12); V, F = core().mesh(.09); N = normals(V, F); L = []; A = []; maw = V3(0, -2.55, 2.05)
    for i in R.permutation(len(V)): # spread over it, closer together on the arms
        p = V[i]; far = abs(p[0]) > 2.3 and p[1] < -.6
        if p[2] < .45 or np.linalg.norm((p-maw)*[1, .8, .8]) < 1.05: continue
        if all(np.linalg.norm(p-q) > (.78 if far and ff else 1.0) for q, ff in L): L.append((p, far))
    out = []
    for n, (p, far) in enumerate(L):
        d = N[np.argmin(((V-p)**2).sum(1))]; down = unit(V3(0, 0, -1.)+d*d[2]+V3(1e-4, 0, 0)); side = np.cross(d, down); a = R.normal(0, .8)+(np.pi if R.random() < .45 else 0); z = down*np.cos(a)+side*np.sin(a)
        if far: z = (V3(np.sign(p[0])*3.2, -2.9, .5)-V3(np.sign(p[0])*2.2, -1., 2.9))*(1 if R.random() < .7 else -1)+R.normal(0, .7, 3)
        z = unit(z-d*(z@d)); out.append((CAST[(n*5+int(R.integers(3))) % len(CAST)], p-d*R.uniform(.02, .16), frame(z, d if R.random() < .7 else -d), R.uniform(.96, 1.12)))
    for ring, (n, rr, k) in enumerate(((13, 1.0, 1.05), (10, .74, .85))): # the gash: arms all round it, hands inwards and ahead
        for i in range(n): a = 2*np.pi*(i+.5*ring)/n+R.normal(0, .08); e = V3(np.cos(a)*.62, 0, np.sin(a)); A.append((maw+e*rr*1.12+V3(0, .10+.25*ring, 0), unit(-e*R.uniform(.35, .75)+V3(0, -1, 0)*R.uniform(.7, 1.)+R.normal(0, .15, 3)), k))
    for s in (1, -1): # the hands of the heap: arms for fingers
        for i in range(9): a = np.radians(-70+17*i); A.append((V3(s*3.2+np.sin(a)*.36, -3.25-np.cos(a)*.28, .42), unit(V3(np.sin(a), -np.cos(a)*1., -.30+.10*(i % 2))), 1.15))
    for i in R.permutation(len(V))[:34]:
        if V[i][2] > .6 and np.linalg.norm(V[i]-maw) > 1.3: A.append((V[i]+N[i]*.10, unit(N[i]+R.normal(0, .5, 3)), R.uniform(.9, 1.1)))
    print('bodies', len(out), 'arms', len(A)); return out, A, maw
def fleshmat(name):
    m = Mat(name); c = m.attr('col', True); b = m.noise(2.2, 6, .6); s = m.noise(9, 5, .7); c = m.mix(.28, c, m.ramp(b, [(.3, (.045, .055, .045)), (.55, (.15, .16, .125)), (.75, (.22, .15, .125))])); c = m.mix(.7, c, m.ramp(s, [(.3, .45), (.65, 1.35)]), 'MULTIPLY'); c = m.mix(.9, c, m.ramp(m.point(), [(.42, .10), (.5, .85), (.57, 1.75)]), 'MULTIPLY'); c = m.mix(m.math('MULTIPLY', m.attr('deep'), .92), c, m.mix(s, (.022, .004, .005), (.115, .016, .013))); m.set(color=c, rough=m.ramp(s, [(.3, .28), (.7, .6)]), normal=m.bump(m.math('ADD', m.noise(26, 4, .7), m.math('MULTIPLY', m.voro(14), .5)), .4, .03)); return m.m
def coarse(V, F, n): o = obj('q', V, F); l = copy(o, n, 'ql'); r = data(l); [D.objects.remove(q) for q in (o, l)]; return r
def build():
    from scipy.spatial import cKDTree; L, A, maw = heap(); fm = fleshmat('dead'); B = {q: body(*q) for q in set(q[0] for q in L)}; K = {}; low = {}
    for q, (v, f, P, C, b) in B.items(): _, j = cKDTree(P).query(v, k=3); K[q] = C[j].mean(1); low[q] = coarse(v, f, 250)
    def lay(hi, lo, mid, name, lv, **k): # many bodies in one: each goes with the heap as a whole and is not stretched
        V, F = join(hi[0]); o = obj(name, V, F, fm, attrs=dict(col=np.vstack(hi[1]), deep=np.clip((.30-V[:, 2])/.3, 0, 1)*.5)); 
        if lv: q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = lv
        V, F = join(lo); G_ = G(V); ids = np.concatenate([np.full(len(v), i) for i, (v, _) in enumerate(lo)]); mi, mw = rig.weights(G(np.array(mid)), MAIN, .5); T = cKDTree(G_); w = lambda P: (lambda j: (mi[ids[j]], mw[ids[j]]))(T.query(P)[1]); parts.append(dict(hi=o, lo=obj('low'+name, V, F), w=w, rough=.45, ext=.035, **k))
    for c in range(4): # neighbours are baked apart
        hi = ([], []); lo = []; mid = []
        for q, p, M, k in L[c::4]:
            v, f = B[q][:2]; m = (v.min(0)+v.max(0))/2; T = lambda a: (lambda w: np.c_[w[:, :2], np.maximum(w[:, 2], .02)])((a-m)@M.T*k+p); hi[0].append((T(v), f)); hi[1].append(K[q]); lo.append((T(low[q][0]), low[q][1])); mid.append(p)
        lay(hi, lo, mid, f'dead{c}', 0)
    v, f, P, C, b = body('drowned', 'attack', .35); arm = np.isin(b, range(12, 30)); fa = f[arm[f].all(1)]; u, inv = np.unique(fa, return_inverse=True); av = v[u]; af = inv.reshape(-1, 3); sh = av[np.argsort(np.linalg.norm(av-V3(0, 0, 1.45), axis=1))[:30]].mean(0); ax = unit(av.mean(0)-sh); ac = C[cKDTree(P).query(av, k=3)[1]].mean(1); lv, lf = coarse(av, af, 64)
    for c in range(2):
        hi = ([], []); lo = []; mid = []
        for p, d, k in A[c::2]: M = onto(ax, d); T = lambda a: (lambda w: np.c_[w[:, :2], np.maximum(w[:, 2], .02)])((a-sh)@M.T*k+p); hi[0].append((T(av), af)); hi[1].append(ac); lo.append((T(lv), lf)); mid.append(p)
        lay(hi, lo, mid, f'arms{c}', 0)
    V, F = core().mesh(.05); n = normals(V, F); V = V-n*(.20+.16*fbm(V, 1.6, 3, 6)[:, None]-.05*fbm(V, 6, 3, 2)[:, None]); V[:, 2] = np.maximum(V[:, 2], .02); q = (V-maw)/V3(.66, 1.5, .95); rr = np.linalg.norm(q, axis=1); V = V+V3(0, 1, 0)*(1.5*smooth((1.05-rr)/.5))[:, None]; o = obj('core', V, F, fm, attrs=dict(col=np.full((len(V), 3), .03), deep=np.clip(.45+.55*smooth((1.3-rr)*2), 0, 1))); parts.append(dict(hi=o, lo=copy(o, 1500, 'lowcore'), rough=.3, ext=.12, soft=.5, only=MAIN))
    for i, (p, d, b) in enumerate(OUT):
        name, clip, u = (('drowned', 'attack', .35), ('soldier', 'cheer', .4), ('drowned', 'attack2', .5), ('drowned', 'walk', .4), ('soldier', 'melee', .5), ('husk', 'attack', .4))[i % 6]; v, f, Q, K, _ = body(name, clip, u); M = frame(d, unit(V3(0, -1, -.3)) if abs(d[1]) < .9 else V3(0, 0, 1.)); T = lambda q: (q-V3(0, 0, .95))@M.T*1.08+V3(*p); keep = (v[f][:, :, 2] > .62).all(1); uq, inv = np.unique(f[keep], return_inverse=True); W = T(v[uq]); dd, j = cKDTree(T(Q)).query(W, k=3); o = obj(f'out{i}', W, inv.reshape(-1, 3), fm, attrs=dict(col=K[j].mean(1), deep=np.clip((.95-v[uq][:, 2])/.25, 0, 1)*.8)); q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = 1; parts.append(dict(hi=o, lo=copy(o, 330, f'lowout{i}'), bone=f'out{i}', rough=.45, ext=.04, big=1.25))
X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d); WR = {s: V3(s*3.2, .6, 2.85) for s in (1, -1)}
def pose(move=(0, 0, 0), base=np.eye(3), hump=np.eye(3), head=np.eye(3), tail=np.eye(3), hands=None, t=0., wild=1., flat=(1, 1), sink=0., pole=(1., .9, -.35), palm=(0, 0)):
    """flat: the heap, across and in height; t, wild: how those who stick out of it writhe."""
    R = T4(move)@R4(base, (0, .5, 0))@np.diag([flat[0], flat[1], flat[0], 1.]); M = {'base': R, 'hump': hump, 'head': head, 'tail': tail}
    for i in range(len(OUT)): a = t*(1+.13*(i % 5))*2*np.pi+i*2.1; M[f'out{i}'] = X(wild*13*np.sin(a))@Z(wild*11*np.sin(a*2+i))@Y(wild*14*np.sin(a+1+i))
    P = rig.pose(M)
    for s, n, k in ((1, 'L', 0), (-1, 'R', 1)):
        h = WR[s] if hands is None else V3(*hands[k]); rig.limb(P, 'arm'+n, 'fore'+n, h, V3(s*pole[0], pole[1], pole[2]), 'hand'+n, flat=X(palm[k]))
    ix = [rig.i[f'out{i}'] for i, q in enumerate(OUT) if q[2] in ('foreR', 'armL')]
    for i, q in enumerate(OUT):
        if q[2] in ('foreR', 'armL'): a = t*2*np.pi+i*2.1; P[rig.i[f'out{i}']] = P[rig.i[q[2]]]@R4(X(wild*13*np.sin(a))@Z(wild*11*np.sin(2*a)), rig.at(f'out{i}'))
    return P
def all_clips(o):
    C = {}; C['idle'] = dict(frames=[pose(move=(0, .08*np.sin(a), 0), base=Z(1.5*np.sin(a)), hump=X(2*np.sin(a+.5))@Z(2*np.sin(a)), head=X(4*np.sin(a*2)), t=a/2/np.pi*2) for a in np.arange(60)/60*2*np.pi], fps=15, loop=True, speed=0)
    n = 44; stride = 2.5; duty = .62
    def hand(u, s): u = u % 1; q = (u-duty)/(1-duty); return V3(s*3.2, .6, 3.45-stride*u/duty) if u < duty else V3(s*(3.2+.35*np.sin(q*np.pi)), .6+1.25*np.sin(q*np.pi)**.8, 3.45-stride+stride*smooth(q))
    def step(u): a = 2*np.pi*u; return pose(move=(.16*np.sin(a), .10+.16*np.sin(2*a+.6), .10*np.sin(2*a)), base=Y(6*np.sin(a+.4))@Z(-5*np.sin(a))@X(2.5*np.sin(2*a)), hump=Z(-5*np.sin(a+.2))@X(4+3*np.sin(2*a+.3)), head=X(3*np.sin(2*a))@Y(5*np.sin(a)), tail=Y(-7*np.sin(a-.6)), hands=(hand(u, 1), hand(u+.5, -1)), t=2*u, palm=tuple(28*np.sin(np.clip(((u+k) % 1-duty)/(1-duty), 0, 1)*np.pi) for k in (0, .5)))
    C['walk'] = dict(frames=[step(i/n) for i in range(n)], fps=20, loop=True, speed=stride/duty/(n/20))
    def slam(t, s): # both arms high, and down
        k = keys([[0, 0], [.34, 1], [.5, -1], [.68, -.9], [1, 0]], t); up = max(k, 0); on = max(-k, 0); h = [WR[q]*[1, 1, 1]+V3(-q*(.5*up+.9*on), 3.6*up-.15*on, -.5*up+.85*on+(s == q)*.25) for q in (1, -1)]; return pose(move=(0, .22*up-.20*on, -.2*up+.3*on), base=X(-11*up+10*on)@Z(s*4*up), hump=X(-10*up+14*on), head=X(-12*up+10*on), hands=h, t=t*1.3, palm=(-30*up,)*2)
    C['attack'] = dict(frames=[slam(i/35, 1) for i in range(36)], fps=20); C['attack2'] = dict(frames=[slam(i/35, -1) for i in range(36)], fps=20)
    def eat(t): # it leans over the dead, rakes them in with one arm after the other, and is thicker for it
        d = keys([[0, 0], [.35, 1], [1.5, 1], [2., 0]], t); a = keys([[0, 0], [.3, 0], [.55, 1], [.9, -1], [1.1, 0], [2, 0]], t); b = keys([[0, 0], [.75, 0], [1., 1], [1.35, -1], [1.6, 0], [2, 0]], t); rk = lambda q, s: V3(s*(3.2-1.9*max(-q, 0)), .6+.55*max(q, 0)+.9*max(-q, 0), 2.85+.95*max(q, 0)-.35*max(-q, 0)); gu = .03*np.sin(t*16)*d; return pose(move=(0, -.25*d, .35*d), base=X(13*d), hump=X(9*d+3*np.sin(t*8)*d), head=X(20*d+6*np.sin(t*12)*d), hands=(rk(a, 1), rk(b, -1)), t=t, flat=(1+gu, 1-gu))
    C['cast'] = dict(frames=[eat(i/20) for i in range(41)], fps=20)
    def die(t, s): # the arms give way, then all of it runs apart
        a = smooth(t/.9); b = smooth((t-.55)/1.5); w = np.exp(-max(0, t-1.2)*2.5)*np.sin(max(0, t-1.2)*9)*.05; return pose(move=(s*.4*b, -.15*b, .5*b), base=Z(-s*(9*a-4*b))@X(6*a*(1-b)), hump=Z(-s*12*b)@X(16*b), head=X(18*a), tail=X(-4*b), hands=(WR[1]+V3(.9*b-.3*(s > 0)*a, -.25*b, .5*b), WR[-1]+V3(-.9*b+.3*(s < 0)*a, -.25*b, .5*b)), pole=(1., .9-1.1*b, -.35), t=t*.5*(1-.5*b), wild=1.5*(1-b)+.05, flat=(1+.24*b+w, 1-.56*b-w))
    C['die'] = dict(frames=[die(i/16, 1) for i in range(46)], fps=16); C['die2'] = dict(frames=[die(i/16, -1) for i in range(46)], fps=16)
    for k in ('die', 'die2'): rest(o, C[k])
    return C
if __name__ == '__main__':
    kept = WORK+'/mound.pkl'
    if 'bake' in sys.argv or not os.path.exists(kept): reset(8, 64, 64); build(); pickle.dump(skinned(bake(parts, 1536, 'mound', ao=.65), parts, rig), open(kept, 'wb'))
    o = pickle.load(open(kept, 'rb')); C = all_clips(o); write('mound', o, rig, C, [None, 9000, 3000], H)
    for a in sys.argv[1:]:
        if a == 'bake': continue
        k, *fr = a.split(','); reset(8, 64, 64); view(o, 'mound', [C[k]['frames'][int(f)] for f in fr], f'{WORK}/m-{k}.jpg', turn=[35]*len(fr), size=(1500, 560), step=11.5, fov=46, eye=(0, -32, 10), aim=(0, 0, 2.1), samples=10)
