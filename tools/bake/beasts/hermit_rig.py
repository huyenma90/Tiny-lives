"""The hermit for the game: the crab and its tank from the design, with a skeleton. It looks ahead; the tank lies across behind and above it."""
from rig import *
import hermit_body as hm
H = 5.75; g = lambda p: (p[0], p[2], -p[1])
LEGS = [[(2.1, -.5, 2.3), (3.7, -1.2, 3.35), (5.1, -2.1, 1.9), (5.9, -2.9, .05)], [(2.1, .2, 2.3), (4.1, .2, 3.3), (5.7, .0, 1.8), (6.6, -.4, .05)], [(.4, -1.0, 2.2), (-1.1, -2.2, 3.0), (-2.2, -3.2, 1.7), (-2.7, -3.9, .05)], [(-.1, -.5, 2.1), (-2.3, -1.7, 2.7), (-3.8, -2.5, 1.5), (-4.5, -3.0, .05)], [(-1.3, .9, 2.2), (-3.0, 2.3, 2.5), (-3.9, 3.0, 1.4), (-4.4, 3.5, .05)], [(1.3, .9, 2.3), (2.4, 2.4, 2.9), (3.2, 3.4, 1.6), (3.5, 4.1, .05)], [(.2, 1.1, 2.1), (-.3, 2.5, 2.3), (-.5, 3.1, 1.2), (-.6, 3.5, .05)]]
bones = {'pelvis': (None, g((.9, .3, 2.6)), g((1.5, -1.6, 2.55)), 1.0), 'tank': ('pelvis', g((.4, .7, 3.3)), g((-4., 1.2, 3.7)), 0)}
for i, L in enumerate(LEGS): bones |= {f'hip{i}': ('pelvis', g(L[0]), g(L[1]), .40), f'shin{i}': (f'hip{i}', g(L[1]), g(L[2]), .33), f'toe{i}': (f'shin{i}', g(L[2]), g(L[3]), .22)}
# claws: two pieces of arm, the palm with its fixed finger, and the finger that moves
def frame(d, up): d = unit(d); up = np.array(up, float); up -= d*(up@d); up = unit(up); return d, up
def clawbones(n, base, d, up, L, W, gape, root, mid, rs): d, up = frame(d, up); q = lambda x, y: np.array(base)+d*y*L+up*x*W; h = q(.45, .58); a = np.radians(gape); tip = h+up*W*(-.22*np.cos(a)+.68*np.sin(a)*L/W*.62)+d*L*(.68*np.cos(a)+.22*np.sin(a)*W/L); return {f'arm{n}': ('pelvis', g(root), g(mid), rs[0]), f'fore{n}': (f'arm{n}', g(mid), g(base), rs[1]), f'palm{n}': (f'fore{n}', g(base), g(q(-.35, 1.05)), rs[2]), f'finger{n}': (f'palm{n}', g(h), g(tip), rs[3])}
bones |= clawbones('A', (-1.2, -3.8, 1.9), (-.58, -.62, -.16), (.1, -.1, 1), 2.7, .98, 34, (.7, -1.6, 2.3), (-.8, -2.9, 2.6), (.46, .44, .55, .30)) | clawbones('B', (2.9, -3.95, 1.5), (-.35, -.85, -.25), (.2, .1, 1), 1.55, .55, 22, (2.2, -1.6, 2.2), (3.1, -2.9, 2.3), (.34, .30, .32, .17))
for n, q in (('L', 1), ('R', -1)): bones |= {f'eye{n}': ('pelvis', g((1.55+q*.42, -1.9, 2.95)), g((1.63+q*.53, -2.6, 3.76)), .15)}
FE = {'R': [(1.3, -2.1, 2.9), (.6, -3.2, 3.9), (-.9, -4.2, 5.4), (-2.9, -4.6, 6.3)], 'L': [(1.9, -2.1, 2.9), (2.9, -3.1, 4.0), (4.4, -3.9, 5.2), (6.3, -4.2, 5.5)]}
for n, P in FE.items(): bones |= {f'feel{n}': ('pelvis', g(P[0]), g(P[2]), 0), f'whip{n}': (f'feel{n}', g(P[2]), g(P[3]), 0)}
rig = Rig(bones); parts = []
def add(hi, lo, **k): parts.append(dict(hi=hi, lo=copy(hi, lo, 'low_'+hi.name) if isinstance(lo, int) else lo, **k))
def feelw(n):
    a, b = rig.i[f'feel{n}'], rig.i[f'whip{n}']; J = rig.at(f'whip{n}')
    def w(P): d = (P-rig.at(f'feel{n}'))@unit(J-rig.at(f'feel{n}'))/np.linalg.norm(J-rig.at(f'feel{n}')); k = smooth((d-.72)/.56); o = np.zeros((len(P), 4), int); o[:, 0] = a; o[:, 1] = b; v = np.zeros((len(P), 4)); v[:, 0] = 1-k; v[:, 1] = k; return o, v
    return w
def build():
    made = []; real = hm.obj
    def spy(name, V, F, *a, **k): o = real(name, V, F, *a, **k); made.append((name, o)); return o
    hm.obj = spy; hm.build(True); D_ = {}; [D_.setdefault(n, []).append(o) for n, o in made]; eyes = [o for o in D.objects if o.name.startswith('Sphere')]
    add(D_['crab'][0], 9500, ext=.09, rough=.42, soft=.5, only=[b for b in rig.n if rig.r[rig.i[b]] > 0 and not b.startswith('feel')])
    for o, n in zip(D_['feeler'], ('R', 'L')): C = spline(FE[n], 14); V, F, _ = tube(C, np.linspace(.07, .02, 14), 4); add(o, obj('lowfeel', V, F), ext=.05, rough=.4, w=feelw(n), big=.7)
    for o, n in zip(eyes, ('R', 'L')): o.data.transform(o.matrix_world); o.matrix_world.identity(); add(o, 120, bone=f'eye{n}', ext=.02, rough=.08, big=1.3)
    for o in D_['hand']: bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world.identity(); add(o, 170, bone='pelvis', ext=.03, rough=.4, big=.8)
    # the tank: steel, rivets and hoops go into the picture, what stands off stays as shape
    tk, rv = D_['tank'][0], D_['rivets'][0]; V, F = data(tk); v2, f2 = data(rv); n0 = len(tk.data.vertices); mk = np.empty(n0, np.float32); tk.data.attributes['mark'].data.foreach_get('value', mk); mark = np.r_[mk, np.zeros(len(V)-n0+len(v2))] # the number is painted on the outside only
    hi = real('tankhi', np.r_[V, v2], np.r_[F, f2+len(V)], tk.data.materials[0], attrs=dict(mark=mark)); L, R = 7.4, 1.95; A = np.array([-2.1, .9, 3.75]); Rm = rot(0, 9, -6); E = .75
    prof = [(-L/2, .03), (-L/2+.03, .62), (-L/2+.17, 1.25), (-L/2+.40, 1.68), (-L/2+.75, R), (-.35, R), (1.4, R), (L/2-.3, R), (L/2-.29, R+.12), (L/2, R+.12), (L/2, R-.06)]; inner = [(L/2, R-.06), (L/2-.6, R-.2), (L/2-2.6, R-.3), (-L/2+1.05, R-.3), (-L/2+.64, 1.32), (-L/2+.36, .8), (-L/2+.24, .03)]; s = 30; a = np.linspace(0, 2*np.pi, s, endpoint=False)
    def turned(prof): P = np.array([[(x, np.cos(t)*r, np.sin(t)*r) for t in a] for x, r in prof]).reshape(-1, 3); i = np.arange(len(prof)-1)[:, None]*s; j = np.arange(s)[None]; k = (j+1) % s; return P@Rm.T+A, np.r_[np.c_[(i+j).ravel(), (i+k).ravel(), (i+s+k).ravel()], np.c_[(i+j).ravel(), (i+s+k).ravel(), (i+s+j).ravel()]]
    add(hi, real('tanklow', *turned(prof)), ext=.24, rough=.62, metal=.35, bone='tank', big=.9)
    # the game draws only the front of a face: without a lining down to the closed end, one looks in at the mouth and out through the wall
    add(hi, real('tankin', *turned(inner)), ext=.24, rough=.8, metal=.2, bone='tank', big=.5, tint=(.5, .5, .5))
    bm = D_['barnacles'][0].data.materials[0]; G_ = np.random.default_rng(8); C = lathe([(.0, .5), (.35, .6), (.62, .25), (1., 0)], 6); at = []; Z = []
    for _ in range(14):
        t0 = G_.uniform(-2.6, .2); x0 = G_.uniform(-3, 3.2)
        for _ in range(5): t = t0+G_.normal(0, .12); at.append((x0+G_.normal(0, .22), np.cos(t)*R, np.sin(t)*R)); Z.append((0, np.cos(t), np.sin(t)))
    at = np.array(at); Z = np.array(Z); Xa = np.tile([1., 0, 0], (len(at), 1)); V, f = stamp(*C, at@Rm.T+A, Xa@Rm.T, np.cross(Z, Xa)@Rm.T, Z@Rm.T, G_.uniform(.08, .16, len(at))); b_ = real('barn2', V, f[:, ::-1], bm); add(b_, 9999, bone='tank', ext=.01, rough=.85, big=.6)
    wm = D_['weeds'][0].data.materials[0]; W = []
    for _ in range(46):
        x0 = G_.uniform(-3.2, 3.3); t = G_.uniform(-2.3, -.7); p0 = np.array([x0, np.cos(t)*R, np.sin(t)*R])@Rm.T+A; l = G_.uniform(.6, 1.7); Cc = spline([p0, p0+[G_.normal(0, .08), -.05, -l*.4], p0+[G_.normal(0, .15), G_.normal(0, .12), -l]], 5); w = np.linspace(.07, .012, 5)*G_.uniform(.7, 1.4); d = unit([G_.normal(), G_.normal(), 0]); v = np.r_[Cc-d*w[:, None], Cc+d*w[:, None]]; q = np.arange(4); W.append((v, np.r_[np.c_[q, q+1, q+6], np.c_[q, q+6, q+5]]))
    V, f = join(W); w_ = real('weed2', V, f, wm); add(w_, 9999, bone='tank', ext=.01, rough=.5, big=.5)
