"""The giant octopus for the game: its body with a small skeleton, and one arm by itself, straight, which the game bends along a line."""
from rig import *
import kraken_body as kr
H = 9.2; LONG = 14.; g = lambda p: (p[0], p[2], -p[1])
# where the ten arms leave the body, and which way (Blender's axes, it looks to -y). js/sim/kraken.js holds the same numbers in the game's axes.
ROOTS = [((1.45, -1.05, 2.95), (.86, -.40, .22)), ((1.2, -1.5, 2.3), (.62, -.76, .10)), ((.5, -1.7, 1.85), (.34, -.92, -.10)), ((1.5, -.55, 2.3), (.97, -.10, .05)), ((1.2, .45, 2.2), (.80, .60, .0))]
ROOTS = ROOTS+[((-p[0], *p[1:]), (-d[0], *d[1:])) for p, d in ROOTS]
bones = {'base': (None, g((0, 0, 1.2)), g((0, 0, 2.6)), 1.5), 'head': ('base', g((0, -.2, 2.9)), g((0, -.5, 4.9)), 1.75), 'mantle': ('head', g((0, .8, 5.2)), g((0, 2.9, 6.6)), 2.1), 'sack': ('mantle', g((0, 3.4, 6.9)), g((0, 5.0, 7.9)), 1.9)}
rig = Rig(bones); parts = []; arm = Rig({'arm': (None, (0, 0, 7), (0, 0, -7), 1)}); armparts = []
def put(L, hi, lo, **k): L.append(dict(hi=hi, lo=copy(hi, lo, 'low_'+hi.name) if isinstance(lo, int) else lo, **k))
def body():
    st = []
    for p, d in ROOTS: p = np.array(p, float); d = unit(d); st.append(dict(pts=[tuple(p), tuple(p+d*.9), tuple(p+d*1.7+np.array([0, 0, -.12])), tuple(p+d*2.3+np.array([0, 0, -.3]))], r=.62, n=40))
    o = kr.build(st, .055, 0); D.objects.remove(D.objects['cups']); put(parts, o, 9000, ext=.10, rough=.3, soft=.55)
    for e in [q for q in D.objects if q.name.startswith('Sphere')]: bpy.context.view_layer.update(); l = copy(e, 180, 'low_eye'); l.data.transform(e.matrix_world); put(parts, e, l, bone='head', ext=.03, rough=.06, big=1.6)
    put(parts, D.objects['teeth'], 1500, bone='head', ext=.03, rough=.3, big=1.2)
def limb():
    o = kr.build([dict(pts=[(0, -LONG/2, 0), (0, -2, 0), (0, 2, 0), (0, LONG/2, 0)], r=.62, n=300, web=0)], .035, 0, head=False); c = D.objects['cups']
    t = np.linspace(0, 1, 40)**.9; C = np.c_[0*t, -LONG/2+LONG*t, 0*t]; r = .62*(.93*(1-t)**.85+.07); s = 11; a = np.linspace(0, 2*np.pi, s, endpoint=False)+np.pi/2; y = np.sin(a); y = np.where(y < 0, y*.78, y); V = np.array([np.c_[np.cos(a)*q*1.03, 0*a+p[1], y*q*1.03] for p, q in zip(C, r)]).reshape(-1, 3); i = np.arange(39)[:, None]*s; j = np.arange(s)[None]; k = (j+1) % s; F = np.r_[np.c_[(i+j).ravel(), (i+s+k).ravel(), (i+k).ravel()], np.c_[(i+j).ravel(), (i+s+j).ravel(), (i+s+k).ravel()]]
    V = np.r_[V, [[0, LONG/2+.03, 0], [0, -LONG/2, 0]]]; j = j.ravel(); k = k.ravel(); F = np.r_[F, np.c_[39*s+j, np.full(s, 40*s), 39*s+k], np.c_[j, k, np.full(s, 40*s+1)]]
    n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); m = V[F].mean(1); F = F if (n*(m*[1, 0, 1])).sum() > 0 else F[:, ::-1]
    put(armparts, o, obj('lowarm', V, F), ext=.11, rough=.3, bone='arm')
    # the cups that are big enough to be seen are shapes, the rest stays in the picture
    L = LONG; tt = np.linspace(0, 1, 300); R_ = .62*(.93*(1-tt)**.85+.07); pos = []; u = .0
    while u < .985: q = np.interp(u, tt, R_); pos.append(u); u += max(q*.56, .05)/L
    low = lathe([(.0, .12), (.55, .22), (1.02, .38), (.95, -.2)], 7); P = []
    for row in (-1, 1):
        w = np.array(pos)+(.22*np.interp(pos, tt, R_)/L if row > 0 else 0); w = w[w < .8]; q = np.interp(w, tt, R_); an = np.radians(33)*row; d = np.tile([np.sin(an), 0, -np.cos(an)], (len(w), 1)); d *= [1., 1, 1]; x = np.tile([0., 1, 0], (len(w), 1)); P.append(stamp(*low, np.c_[0*w, -L/2+w*L, 0*w]+d*(q*.80)[:, None], x, np.cross(d, x), d, q*.285))
    V, F = join(P); put(armparts, c, obj('lowcups', V, F), ext=.05, rough=.35, bone='arm', big=.8)
