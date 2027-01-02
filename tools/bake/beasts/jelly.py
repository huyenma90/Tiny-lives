"""python tools/bake/beasts/jelly.py [bake] [clip,frame,frame,... ...]   The cloud jelly: assets/models/jelly.*. See coat.py for what it needs.
A bell as wide as a tank is long that drifts ten metres up, with those it has taken still lying in it. The bell is glass in the game (view/battle.js GLOW): its corners carry a tone of 0, everything
inside and below it a tone of .5, and it comes last in the file so that what is in it has been drawn before. The ground is ten metres under the rim; `die` falls as fast as `sink` in js/sim/data.js says."""
import sys, pickle; import game; from rig import *; from look import view
H = 2.6; RB = 3.0; ZT = 2.35; FLY = 10.; SINK = 3.6; LT = 8.4; LO = 5.4; NT = 8; g = lambda p: (p[0], p[2], -p[1]); V3 = lambda *a: np.array(a, float)
AT = [2*np.pi*(i+.5)/NT for i in range(NT)]; AO = [2*np.pi*(i+.5)/4+.2 for i in range(4)]; pol = lambda a, r, z: V3(np.cos(a)*r, np.sin(a)*r, z)
dome = lambda r: ZT*np.sqrt(np.clip(1-(np.asarray(r)/RB)**2, 0, 1))**.92; under = lambda r: .08+1.22*(1-(np.asarray(r)/2.86)**2)
bones = {'dome': (None, g((0, 0, 1.3)), g((0, 0, 2.2)), 1), 'gut': ('dome', g((0, 0, 1.2)), g((0, 0, 1.6)), 1)}
for i, a in enumerate(AT): bones[f'rim{i}'] = ('dome', g(pol(a, 1.45, 1.15)), g(pol(a, RB, 0)), 1)
for i, a in enumerate(AT):
    for j in range(5): bones[f'w{i}{j}'] = (f'rim{i}' if j == 0 else f'w{i}{j-1}', g(pol(a, 2.70, .10-LT*j/5)), g(pol(a, 2.70, .10-LT*(j+1)/5)), 1)
for i, a in enumerate(AO):
    for j in range(4): bones[f'o{i}{j}'] = ('gut' if j == 0 else f'o{i}{j-1}', g(pol(a, .42, 1.0-LO*j/4)), g(pol(a, .42, 1.0-LO*(j+1)/4)), 1)
rig = Rig(bones); parts = []
def put(hi, lo, **k): parts.append(dict(hi=hi, lo=copy(hi, lo, 'low_'+hi.name) if isinstance(lo, int) else lo, **k))
def chainw(names, top, L):
    n = len(names); ix = np.array([rig.i[b] for b in names])
    def f(P): u = np.clip((top-P[:, 1])/L, 0, .9999)*n-.5; i = np.clip(np.floor(u).astype(int), 0, n-2); w = np.clip(u-i, 0, 1); z = 0*i; return np.stack([ix[i], ix[i+1], z, z], 1), np.stack([1-w, w, 0*w, 0*w], 1)
    return f
def bellw(P):
    r = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(-P[:, 2], P[:, 0]); u = (a/(2*np.pi)*NT-.5) % NT; i = np.floor(u).astype(int) % NT; f = u-np.floor(u); f = f*f*(3-2*f); k = smooth((r-1.1)/1.35); ix = np.array([rig.i[f'rim{j}'] for j in range(NT)]); return np.stack([0*i+rig.i['dome'], ix[i], ix[(i+1) % NT], 0*i], 1), np.stack([1-k, k*(1-f), k*f, 0*k], 1)
def polar(nu, nv, top, fine):
    """One side of the bell as a round net: outside (top) or the ceiling under it."""
    a = np.linspace(0, 2*np.pi, nu, endpoint=False); v = np.linspace(0, 1, nv)[1:]; A, W = np.meshgrid(a, v); lob = np.abs(np.cos(A*8)); edge = smooth((W-.80)/.20); R = (RB if top else 2.97)*W*(1-edge*.055*(1-lob)**2); z = (dome(R/(1-edge*.055*(1-lob)**2)) if top else under(R)) - edge*(.20*lob**.7); z = np.where(W > .985, (-.20*lob**.7)+(.02 if top else 0), z); P = np.stack([np.cos(A)*R, np.sin(A)*R, z], -1).reshape(-1, 3); P = np.vstack([[0, 0, ZT if top else under(0)], P]); n = len(v); q = np.r_[0, W.ravel()]; an = np.r_[0, A.ravel()]
    if fine:
        rib = np.cos(an*32)*smooth((q-.3)/.4); N_ = unit3(P*[1, 1, 1.6]+[0, 0, .2]) if top else V3(0, 0, -1)[None]; d = (.018*rib*(1-smooth((q-.92)/.08))+.03*fbm(P, 1.3, 3, 2)+(.045*np.clip(.34-worley(P, 2.6, 3)[:, 0], 0, 1)*3*(1-q) if top else .05*np.cos(an*16)*q*(1-q)*4)); P = P+N_*d[:, None]
    i = 1+np.arange((n-1)*nu).reshape(n-1, nu); j = np.roll(i, -1, 1); F = np.r_[np.c_[i.ravel(), (i+nu).ravel(), (j+nu).ravel()], np.c_[i.ravel(), (j+nu).ravel(), j.ravel()], np.c_[np.zeros(nu, int), i[0], j[0]]]; return P, (F if top else F[:, ::-1]), q, an
unit3 = lambda v: v/np.linalg.norm(v, axis=1, keepdims=True)
def bell():
    m = Mat('bell'); q = m.attr('q'); rib = m.attr('rib'); b = m.noise(1.6, 5); c = m.ramp(q, [(0, (.050, .135, .185)), (.45, (.070, .200, .260)), (.8, (.085, .250, .330)), (.94, (.16, .44, .54)), (1, (.42, .72, .74))]); c = m.mix(m.math('MULTIPLY', rib, .55), c, (.20, .52, .62)); c = m.mix(.6, c, m.ramp(b, [(.3, .5), (.7, 1.3)]), 'MULTIPLY'); sp = m.voro(2.6, out='Distance'); c = m.mix(m.math('MULTIPLY', m.span(sp, .22, .10), m.math('SUBTRACT', 1., q)), c, (.42, .24, .50)); m.set(color=c, rough=.12, normal=m.bump(m.noise(9, 4), .15, .03))
    f = Mat('ceiling'); w = f.attr('fold'); c = f.mix(w, (.035, .070, .100), (.13, .24, .30)); c = f.mix(f.span(f.attr('q'), .35, .08), c, (.30, .11, .20)); c = f.mix(.6, c, f.ramp(f.noise(3, 5), [(.3, .5), (.7, 1.3)]), 'MULTIPLY'); f.set(color=c, rough=.25, normal=f.bump(f.noise(8, 5), .35, .04))
    P, F, q, a = polar(384, 130, False, True); o = obj('ceiling', P, F, f.m, attrs=dict(q=q, fold=.5+.5*np.cos(a*16))); L, K, *_ = polar(32, 8, False, False); put(o, obj('lowceiling', L, K), w=bellw, rough=.25, tone=.5, ext=.10)
    P, F, q, a = polar(384, 130, True, True); o = obj('bell', P, F, m.m, attrs=dict(q=q, rib=np.clip(np.cos(a*32), 0, 1)**3*smooth((q-.3)/.4))); L, K, *_ = polar(32, 10, True, False); return o, obj('lowbell', L, K)
def inside():
    """Four rings that glow, and four men who went into the water long ago."""
    m = Mat('ring'); m.set(color=m.mix(m.noise(5, 4), (.42, .09, .40), (.86, .34, .66)), rough=.3); H_ = []; L_ = []
    for i in range(4):
        a = np.pi/2*i; c = pol(a, .84, 1.74); t = np.linspace(.55, 2*np.pi-.55, 60)+a; C = np.c_[c[0]+.44*np.cos(t), c[1]+.44*np.sin(t), 0*t+c[2]+.05*np.sin(t*5)]; C[:, 2] -= .10*(np.hypot(C[:, 0], C[:, 1])-.84); r = .085*(1+.25*np.sin(t*9)); H_.append(tube(C, r, 14)[:2]); k = np.linspace(0, 59, 10).astype(int); L_.append(tube(C[k], .088, 4)[:2])
    V, F = join(H_); o = obj('rings', V, F, m.m); V, F = join(L_); put(o, obj('lowrings', V, F), bone='gut', rough=.3, tone=.5, ext=.06)
    mm = game.meta('drowned'); d = Mat('man'); c = d.ramp(d.noise(4, 5), [(.3, (.045, .065, .060)), (.7, (.20, .24, .21))]); d.set(color=d.mix(.8, c, d.ramp(d.point(), [(.43, .25), (.52, 1.3)]), 'MULTIPLY'), rough=.5, normal=d.bump(d.noise(18, 4), .3, .02)); R = np.random.default_rng(5)
    for i, (clip, f, yaw, a, r, z) in enumerate((('die', 1., 20, .5, 1.28, 1.16), ('rise', .0, 110, 2.2, 1.34, 1.12), ('die', 1., 205, 3.8, 1.30, 1.16), ('rise', .25, 300, 5.3, 1.32, 1.12))):
        c = mm['clips'][clip]; p, uv, fa, _ = game.load('drowned', c['start']+int(f*(c['frames']-1))); V = np.c_[p[:, 0], -p[:, 2], p[:, 1]]; V = V-np.r_[(V[:, :2].min(0)+V[:, :2].max(0))/2, V[:, 2].min()]; V = V*[.92, .92, .92]@rot(0, 0, yaw+90).T; V[:, 2] += z-.0; V = V+[np.cos(a)*r*.86, np.sin(a)*r*.86, 0]; top = dome(np.hypot(V[:, 0], V[:, 1]))-.16; V[:, 2] = np.minimum(V[:, 2], top)
        _, k, inv = np.unique(np.round(V, 4), axis=0, return_index=True, return_inverse=True); o = obj(f'man{i}', V[k], inv.ravel()[fa], d.m); put(o, 260, bone='gut', rough=.45, tone=.5, ext=.07)
def tails():
    m = Mat('whip'); u = m.attr('along'); c = m.ramp(u, [(0, (.24, .44, .52)), (.5, (.30, .36, .58)), (1, (.60, .34, .66))]); c = m.mix(m.math('MULTIPLY', m.attr('bead'), .8), c, (.10, .72, .92)); m.set(color=c, rough=.2)
    for i, a in enumerate(AT):
        z = np.linspace(.10, .10-LT, 460); t = np.linspace(0, 1, 460); bead = np.clip(np.sin(t*240), 0, 1)**2; C = np.c_[0*z, 0*z, z]+pol(a, 2.70, 0); V, F, A = tube(C, np.interp(t, [0, .1, .8, 1], [.085, .055, .032, .012])*(1+.55*bead), 10, up=(1, 0, 0)); o = obj(f'whip{i}', V, F, m.m, attrs=dict(along=A[:, 0], bead=np.r_[np.repeat(bead, 10), 0, 0])); k = np.linspace(0, 459, 13).astype(int); V, F, _ = tube(C[k], np.interp(t[k], [0, .1, .8, 1], [.10, .070, .045, .02]), 3, up=(1, 0, 0)); put(o, obj(f'lowwhip{i}', V, F[:-3]), w=chainw([f'w{i}{j}' for j in range(5)], .10, LT), rough=.2, tone=.5, ext=.05)
    m = Mat('arm'); q = m.attr('edge'); c = m.mix(q, (.20, .075, .15), (.66, .42, .60)); c = m.mix(.6, c, m.ramp(m.noise(6, 5), [(.3, .5), (.7, 1.3)]), 'MULTIPLY'); m.set(color=c, rough=.25, normal=m.bump(m.noise(20, 4), .2, .02))
    for i, a in enumerate(AO):
        def frill(nz, nw, amp, th):
            t = np.linspace(0, 1, nz); v = np.linspace(-1, 1, nw); T_, W = np.meshgrid(t, v, indexing='ij'); wd = np.interp(T_, [0, .12, .6, 1], [.14, .42, .30, .05]); z = 1.0-LO*T_; ruff = amp*np.sin(T_*34+W*1.2)*np.abs(W)**1.3*wd; X_ = W*wd*np.cos(T_*5); Y_ = W*wd*np.sin(T_*5); nx = -np.sin(T_*5); ny = np.cos(T_*5); P = np.stack([X_+nx*ruff, Y_+ny*ruff, z+.12*amp*np.cos(T_*34)*np.abs(W)], -1); N_ = np.stack([nx, ny, 0*nx], -1)*(th*(1-.8*np.abs(W)))[..., None]; n = nz*nw; A = (P+N_).reshape(-1, 3); B = (P-N_).reshape(-1, 3); k = np.arange(n).reshape(nz, nw); p, r, s, u = (k[:-1, :-1].ravel(), k[:-1, 1:].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel()); F = np.r_[np.c_[p, s, u], np.c_[p, u, r]]; return np.r_[A, B]+pol(a, .42, 0), np.r_[F[:, ::-1], F+n], np.abs(np.r_[W.ravel(), W.ravel()])
        V, F, e = frill(260, 21, .55, .05); o = obj(f'arm{i}', V, F, m.m, attrs=dict(edge=e)); V, F, _ = frill(23, 3, .55, .05); put(o, obj(f'lowarm{i}', V, F), w=chainw([f'o{i}{j}' for j in range(4)], 1.0, LO), rough=.25, tone=.5, ext=.14)
def build(): inside(); tails(); b = bell(); put(*b, w=bellw, rough=.10, tone=0, ext=.12)
X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d); IN = [V3(-np.cos(a), 0, np.sin(a)) for a in AT] # towards the middle, in the game's axes
def chain(M, names, pts):
    for b, p, q in zip(names, pts, pts[1:]): M[b] = T4(p)@R4(onto((0, -1, 0), q-p))@T4(-rig.at(b))
def pose(close=0., tilt=np.eye(3), whip=None, oral=None, squash=(1, 1), down=0., gut=0., up=0.):
    """close: how far the rim is drawn in, in degrees, one for all or each its own; whip(i, j), oral(i, j): which way piece j of a tentacle hangs; squash: the dome, across and in height."""
    R = T4((0, up, 0))@R4(tilt, (0, 1.3, 0)); D0 = R@T4((0, -down, 0))@np.diag([squash[0], squash[1], squash[0], 1.]); t = {'dome': D0, 'gut': R@T4((0, -gut, 0))}; c = np.broadcast_to(close, NT); E = {}
    for i, d in enumerate(IN): ax = np.cross(d, V3(0, 1, 0)); E[i] = D0@R4(about(ax, float(c[i])), rig.at(f'rim{i}')); t[f'rim{i}'] = E[i]
    for i in range(NT):
        p = (E[i]@np.r_[rig.at(f'w{i}0'), 1])[:3]; L = [p]
        for j in range(5): p = p+whip(i, j, p)*LT/5; L.append(p)
        chain(t, [f'w{i}{j}' for j in range(5)], L)
    for i in range(4):
        p = (t['gut']@np.r_[rig.at(f'o{i}0'), 1])[:3]; L = [p]
        for j in range(4): p = p+oral(i, j, p)*LO/4; L.append(p)
        chain(t, [f'o{i}{j}' for j in range(4)], L)
    return rig.pose(t)
OUTW = [-d for d in IN]; OO = [V3(np.cos(a), 0, -np.sin(a)) for a in AO]
def all_clips(o):
    C = {}; beat = lambda a: .5-.5*np.cos(2*np.pi*((a % 1)**.62)) # it closes fast and opens slowly
    def hang(a, back=.16, k=1.): return (lambda i, j, p: unit(V3(.20*k*np.sin(2*np.pi*a-j*.85+i*1.9), -1, .20*k*np.cos(2*np.pi*a-j*.85+i*2.3)-back*(.4+j*.3))+OUTW[i]*(.22-.34*beat(a-.10*j-.08)))), (lambda i, j, p: unit(V3(.16*k*np.sin(2*np.pi*a-j*.9+i*1.4), -1, .16*k*np.cos(2*np.pi*a-j*.9+i)-back*(.4+j*.3))))
    def swim(a): w, m = hang(a); b = beat(a); return pose(close=[24*b-7+2*np.sin(i*2.4+2*np.pi*a) for i in range(NT)], tilt=X(7+3*np.sin(2*np.pi*a))@Z(3*np.cos(2*np.pi*a)), whip=w, oral=m, squash=(1-.06*b, 1+.07*b), up=.30*np.sin(2*np.pi*(a-.35)))
    n = 44; C['fly'] = dict(frames=[swim(i/n) for i in range(n)], fps=14, loop=True, speed=0); C['idle'] = dict(C['fly'])
    def lash(t): # the tentacles are drawn up and thrown down
        k = keys([[0, 0], [.34, 1], [.52, -1], [.7, -.6], [1, 0]], t); w, m = hang(t*.45); return pose(close=-7+18*k, tilt=X(7-8*k), whip=lambda i, j, p: unit(w(i, j, p)+(OUTW[i]*.9+V3(0, 1.25, -.5))*max(k, 0)*(.25+j*.24)+V3(0, -.6, .9)*max(-k, 0)*(j*.3)), oral=m, squash=(1-.05*k, 1+.06*k))
    C['attack'] = dict(frames=[lash(i/29) for i in range(30)], fps=20)
    def die(t, s): # the air goes out of it, it comes down like a wet cloth, and its tentacles lie where they touch the ground
        gy = -max(0., FLY-SINK*t); d = smooth((t-.2)/2.3); e = smooth((t-FLY/SINK+.5)/1.0); fl = .10*np.sin(t*7)*(1-e); tl = s*26*np.sin(min(t, 2.8)*1.9)*(1-e)
        def lay(out, i, j, p, L, spin): # hanging, and where the ground is, along it
            low = gy+.10; a = spin+.34*j*(1 if i % 2 else -1); o_ = V3(out[0]*np.cos(a)+out[2]*np.sin(a), 0, out[2]*np.cos(a)-out[0]*np.sin(a)); h = max(0., p[1]-low)/L; free = V3(.25*np.sin(t*3-j+i), -1+.9*(1-e)*min(1, t)*(j > 2), .25*np.cos(t*3-j+i*2)); 
            if h >= 1: return unit(free)
            return unit(o_*np.sqrt(max(0, 1-h*h))+V3(0, -h, 0))
        flat = pose(close=[(-26+5*np.sin(i*2.1+s))*e+(10*np.sin(t*9+i*1.7)*(1-e)-4) for i in range(NT)], tilt=X(tl*.6)@Z(tl), whip=lambda i, j, p: lay(OUTW[i], i, j, p, LT/5, .5*s), oral=lambda i, j, p: lay(OO[i], i, j, p, LO/4, -.6*s), squash=(1+.08*e+fl*.3, 1-.20*d-.40*e+fl), down=.10*e, gut=1.06*e+.15*d*(1-e)); return flat
    for k, s in (('die', 1), ('die2', -1)): C[k] = dict(frames=[die(i/15, s) for i in range(56)], fps=15); rest(o, C[k])
    return C
if __name__ == '__main__':
    kept = WORK+'/jelly.pkl'
    if 'bake' in sys.argv or not os.path.exists(kept): reset(8, 64, 64); build(); pickle.dump(skinned(bake(parts, 1280, 'jelly', ao=.35), parts, rig), open(kept, 'wb'))
    o = pickle.load(open(kept, 'rb')); C = all_clips(o); q = np.isin(o['si'][:, 0], [i for n, i in rig.i.items() if n[0] in 'wo']); o['shape'] = o['pos'].copy(); o['shape'][q] += .4*np.c_[np.sin(o['pos'][q, 1]*2.4), 0*o['pos'][q, 1], np.cos(o['pos'][q, 1]*2.4)]; write('jelly', o, rig, C, [None, 2400, 900], H)
    for a in sys.argv[1:]:
        if a == 'bake': continue
        k, *fr = a.split(','); reset(8, 64, 64); dy = [T4((0, 10 if k[:3] != 'die' else max(0., FLY-SINK*int(f)/15), 0)) for f in fr]; view(o, 'jelly', [[y@m for m in C[k]['frames'][int(f)]] for y, f in zip(dy, fr)], f'{WORK}/j-{k}.jpg', turn=[20]*len(fr), size=(1500, 620), step=9.5, fov=44, eye=(0, -34, 11), aim=(0, 0, 5.6), samples=10, glass=True)
