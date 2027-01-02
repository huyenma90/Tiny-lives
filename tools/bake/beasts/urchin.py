"""python tools/bake/beasts/urchin.py [bake] [clip,frame,frame,... ...]   The urchin: assets/models/urchin.*. See coat.py for what it needs.
A ball of spines as high as a shed that rolls. Its shell is five wedges that hang together at the bottom; in the pose it is made in, the mouth looks up. To bite it tips the mouth
forward and opens like a flower; shot to pieces it falls open flat."""
import sys, pickle; from rig import *; from look import view
H = 3.; RT = .92; C0 = np.array([0, 0, 1.25]); g = lambda p: (p[0], p[2], -p[1]); ANG = [np.radians(90+72*i) for i in range(5)]
def out(a, r, z=0.): return np.array([np.cos(a)*r, np.sin(a)*r, 0])+C0+[0, 0, z]
bones = {'core': (None, g(C0+[0, 0, -.5]), g(C0+[0, 0, .2]), .5)}
for i, a in enumerate(ANG): bones[f'leaf{i}'] = ('core', g(out(a, .30, -RT*.93)), g(out(a, RT*.95, .1)), .5); bones[f'tooth{i}'] = ('core', g(out(a, .36, .30)), g(out(a, .05, .95)), .15)
rig = Rig(bones); parts = []
def put(hi, lo, **k): parts.append(dict(hi=hi, lo=copy(hi, lo, 'low_'+hi.name) if isinstance(lo, int) else lo, **k))
TH = (.20, np.pi-.60) # from the hinge to the rim of the mouth, measured from the bottom
def wedge(i, nu, nv, fine):
    """One fifth of the shell: outside, inside and the broken edge."""
    u = np.linspace(-1, 1, nu); v = np.linspace(0, 1, nv); U, W = np.meshgrid(u, v); a = ANG[i]+U*np.radians(35.4); th = TH[0]+(TH[1]-TH[0])*W; d = np.stack([np.sin(th)*np.cos(a), np.sin(th)*np.sin(a), -np.cos(th)], -1); sq = np.array([1, 1, .93])
    rows = np.abs(np.abs(U)-.5); ro = RT*(1+.035*np.cos(U*np.pi)*np.sin(th)); P = d.reshape(-1, 3)
    if fine: # knobs the spines sit on, in rows, and the double lines of pores between them
        q = worley(P*[1, 1, 1], 7.5, 3+i); ro = ro+(np.clip(.36-q[:, 0], 0, 1)*.16).reshape(ro.shape)+.007*fbm(P, 16, 3, 8).reshape(ro.shape)-.030*np.exp(-((rows-.14)/.045)**2)*(1+.6*np.sin(W*150))*np.sin(th)
    O = d*ro[..., None]*sq; ri = RT*.86-(.26*np.exp(-((np.abs(U)-.42)/.26)**2)*np.exp(-((W-.5)/.25)**2)+.05*np.exp(-(U/.12)**2)) # the lobes of roe hang on the inside
    if fine: ri = ri+.022*fbm(P, 9, 4, 20+i).reshape(ri.shape)-.03*(np.clip(.4-worley(P, 11, 5)[:, 0], 0, 1)).reshape(ri.shape)
    I = d*ri[..., None]*sq; edge = .012*fbm(P, 12, 3, 31).reshape(ri.shape) if fine else 0*ri; V = np.r_[O.reshape(-1, 3), I.reshape(-1, 3)]+C0; n = nu*nv; idx = np.arange(n).reshape(nv, nu); A, B, D_, E = (idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel()); F = np.r_[np.c_[A, B, E], np.c_[A, E, D_]]; F = np.r_[F, F[:, ::-1]+n]
    rim = np.r_[idx[0, :], idx[1:, -1], idx[-1, -2::-1], idx[-2:0:-1, 0]]; nx = np.roll(rim, -1); F = np.r_[F, np.c_[rim, rim+n, nx+n], np.c_[rim, nx+n, nx]]; ins = np.r_[np.zeros(n), np.ones(n)]; roe = np.r_[np.zeros(n), (np.exp(-((np.abs(U)-.42)/.24)**2)*np.exp(-((W-.5)/.24)**2)).ravel()]; return V, F, ins, roe
def shell():
    m = Mat('shell'); n = m.noise(3.2, 5, .6); c = m.ramp(n, [(.3, (.030, .012, .030)), (.55, (.075, .030, .062)), (.8, (.16, .085, .12))]); k = m.voro(9.); c = m.mix(.6, c, m.ramp(k, [(.1, 1.7), (.45, .55)]), 'MULTIPLY'); c = m.mix(.8, c, m.ramp(m.point(), [(.43, .2), (.5, .85), (.57, 1.8)]), 'MULTIPLY')
    fl = m.ramp(m.noise(4, 5), [(.3, (.20, .030, .022)), (.7, (.42, .12, .075))]); ro = m.ramp(m.noise(8, 4), [(.3, (.62, .20, .018)), (.7, (.86, .40, .07))]); fl = m.mix(m.attr('roe'), fl, ro); fl = m.mix(.7, fl, m.ramp(m.point(), [(.42, .3), (.52, 1.2)]), 'MULTIPLY'); c = m.mix(m.attr('inside'), c, fl)
    m.set(color=c, rough=m.mix(m.attr('inside'), m.ramp(n, [(.3, .35), (.7, .6)]), (.25,)*3), normal=m.bump(m.math('ADD', m.noise(40, 4, .7), m.math('MULTIPLY', m.voro(26), .5)), .35, .02)); return m.m
def spinemat():
    m = Mat('spine'); u = m.attr('along'); w = m.math('ADD', u, m.math('MULTIPLY', m.math('SUBTRACT', m.noise(2.2, 3), .5), .35)); c = m.ramp(w, [(0, (.035, .014, .034)), (.3, (.085, .030, .075)), (.5, (.17, .070, .125)), (.62, (.10, .035, .075)), (.8, (.33, .20, .20)), (1., (.62, .50, .42))]); c = m.mix(.5, c, m.ramp(m.noise(30, 3, .7), [(.3, .5), (.7, 1.3)]), 'MULTIPLY'); m.set(color=c, rough=.32, normal=m.bump(m.noise(60, 3, .6), .3, .01)); return m.m
def spines(mat):
    R = np.random.default_rng(7); q = np.arange(600)+.5; ph = np.arccos(1-2*q/600); ga = np.pi*(1+5**.5)*q; L = np.c_[np.sin(ph)*np.cos(ga), np.sin(ph)*np.sin(ga), -np.cos(ph)]; big = []; kept = []
    for p in L[R.permutation(600)]: # big ones well apart, small ones in between
        th = np.arccos(-p[2])
        if th < .24 or th > TH[1]-.06: continue
        a = (np.arctan2(p[1], p[0])-ANG[0]) % np.radians(72); a = min(a, np.radians(72)-a) if False else abs(((np.arctan2(p[1], p[0])-ANG[0]+np.radians(36)) % np.radians(72))-np.radians(36))
        if a > np.radians(34.2): continue
        l = 1. if all(p@b < np.cos(.36) for b in big) else .5 if all(p@b < np.cos(.175) for b in kept) else 0
        if l == 1: big.append(p)
        if l: kept.append(p)
    hi = [[] for _ in ANG]; lo = [[] for _ in ANG]; al = [[] for _ in ANG]
    for p in kept:
        b = any(p is q for q in big); ln = (R.uniform(.82, 1.12) if b else R.uniform(.34, .58)); r = .056 if b else .032; i = int(np.round(((np.arctan2(p[1], p[0])-ANG[0]) % (2*np.pi))/np.radians(72))) % 5; d = unit(p+R.normal(0, .10, 3)); bend = unit(np.cross(d, R.normal(0, 1, 3)))*ln*.06; s = C0+p*[1, 1, .93]*RT*.98
        C = spline([s-d*.05, s+d*ln*.35+bend, s+d*ln*.7+bend, s+d*ln], 14); t = np.linspace(0, 1, 14); V, F, A = tube(C, r*np.interp(t, [0, .06, .12, .2, 1], [1.5, 1.7, 1.0, 1.05, .12]), 10); hi[i].append((V, F)); al[i].append(A[:, 0]); k = 4 if b else 3; Cl = C[[0, 5, 13]]; V, F, _ = tube(Cl, r*np.array([1.25, 1.0, .10]), k); lo[i].append((V, F[:-2*k] if False else F[:-k]))
    print('spines', len(big), len(kept)); return hi, lo, al
def lantern():
    m = Mat('teeth'); u = m.attr('along'); c = m.ramp(u, [(0, (.30, .20, .13)), (.5, (.62, .52, .38)), (1., (.86, .82, .70))]); c = m.mix(.7, c, m.ramp(m.noise(5, 5, .6), [(.3, .45), (.7, 1.25)]), 'MULTIPLY'); m.set(color=c, rough=.28, normal=m.bump(m.noise(18, 4), .3, .02))
    for i, a in enumerate(ANG):
        e = np.array([np.cos(a), np.sin(a), 0]); P = spline([C0+e*.40+[0, 0, -.10], C0+e*.46+[0, 0, .25], C0+e*.33+[0, 0, .62], C0+e*.05+[0, 0, .96]], 30); t = np.linspace(0, 1, 30); r = np.interp(t, [0, .3, .7, 1], [.15, .17, .12, .015]); V, F, A = tube(P, r, 18, up=tuple(e), squash=.75); V2, F2, _ = tube(P[[0, 8, 16, 24, 29]], r[[0, 8, 16, 24, 29]]*1.03, 6, up=tuple(e), squash=.75); o = obj(f'tooth{i}', V, F, m.m, attrs=dict(along=A[:, 0])); put(o, obj(f'lowtooth{i}', V2, F2), bone=f'tooth{i}', rough=.3, ext=.05, big=1.3)
    c = Clay(); c.ball(C0+[0, 0, -.15], (.42, .42, .50), .2)
    for i, a in enumerate(ANG): e = np.array([np.cos(a+.63), np.sin(a+.63), 0]); c.cone(C0+e*.25+[0, 0, -.4], C0+e*.30+[0, 0, .42], .17, .10, .12); c.cone(C0+e*.30+[0, 0, -.5], C0+e*.62+[0, 0, -.62], .09, .07, .1)
    V, F = c.mesh(.03); n = normals(V, F); V = V+n*(.03*fbm(V, 6, 4, 2))[:, None]; f = Mat('gut'); q = f.ramp(f.noise(5, 5), [(.3, (.16, .018, .018)), (.7, (.40, .095, .065))]); q = f.mix(.8, q, f.ramp(f.point(), [(.42, .25), (.53, 1.3)]), 'MULTIPLY'); f.set(color=q, rough=.22, normal=f.bump(f.noise(16, 4), .4, .03)); put(obj('gut', V, F, f.m), 420, bone='core', rough=.25, ext=.06)
def build():
    sh = shell(); sm = spinemat(); hi, lo, al = spines(sm)
    for i in range(5):
        V, F, ins, roe = wedge(i, 110, 190, True); a = obj(f'leaf{i}', V, F, sh, attrs=dict(inside=ins, roe=roe)); V, F, *_ = wedge(i, 7, 11, False); put(a, obj(f'lowleaf{i}', V, F), bone=f'leaf{i}', rough=.45, ext=.05)
        V, F = join(hi[i]); a = obj(f'spines{i}', V, F, sm, attrs=dict(along=np.concatenate(al[i]))); V, F = join(lo[i]); put(a, obj(f'lowspines{i}', V, F), bone=f'leaf{i}', rough=.35, ext=.03)
    lantern()
X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d); MID = np.array(g(C0))
OUTW = [np.array(g((np.cos(a), np.sin(a), 0))) for a in ANG]
def pose(turn=0, up=0, roll=0, leaf=0, bite=0, push=0, yaw=0, sag=0, topple=0):
    """turn: how far it has tipped or rolled ahead; leaf: how far each wedge has opened; bite: the teeth apart (+) or shut (-); push: how far they stand out; sag, topple: what is inside sinks down and falls over."""
    R = T4((0, up, 0))@R4(Y(yaw)@Z(roll)@X(turn), MID); L = np.broadcast_to(leaf, 5); t = {'core': R@T4((0, push-sag, 0))@R4(Z(topple)@X(topple*.6), np.array(g(C0+[0, 0, -.55])))}; M = rig.pose(t, None)
    for i, d in enumerate(OUTW): ax = np.cross((0, 1, 0), d); k = rig.i[f'leaf{i}']; M[k] = R@R4(about(ax, float(L[i])), rig.a[k]); k = rig.i[f'tooth{i}']; M[k] = M[0]@R4(about(ax, float(bite)), rig.a[k])
    return M
def all_clips(o):
    n = 26; C = {}; C['idle'] = dict(frames=[pose(turn=12+5*np.sin(a), roll=3*np.sin(a+1), leaf=[2+2*np.sin(a+i*1.25) for i in range(5)], bite=6+6*np.sin(a*2), up=.03*np.sin(a)) for a in np.arange(40)/40*2*np.pi], fps=14, loop=True, speed=0)
    C['walk'] = dict(frames=[pose(turn=360*i/n, up=.05*np.sin(4*np.pi*i/n)+.20) for i in range(n)], fps=20, loop=True, speed=2*np.pi*1.45/(n/20))
    def bite(t, s): a = keys([[0, 0], [.22, 1], [.85, 1], [1, 0]], t); b = keys([[0, 0], [.3, 42], [.5, -14], [.66, 34], [.8, -12], [1, 0]], t); return pose(turn=12+66*a, roll=s*10*a, leaf=[2+(30+8*np.sin(t*20+i*2))*keys([[0, 0], [.3, 1], [.52, .55], [.66, .9], [.82, .5], [1, 0]], t) for i in range(5)], bite=b, push=.42*keys([[0, 0], [.3, 0], [.5, 1], [.62, .3], [.8, 1], [1, 0]], t), up=.16*a)
    C['attack'] = dict(frames=[bite(i/29, 1) for i in range(30)], fps=20); C['attack2'] = dict(frames=[bite(i/29, -1) for i in range(30)], fps=20)
    def die(t, s, lag): # it bursts: the mouth comes up, the wedges fly open and slap down one after the other
        f = [keys([[0, 2], [.10+lag[i], 16], [.34+lag[i], 92], [.42+lag[i], 80], [.52+lag[i], 98], [1, 101]], t) for i in range(5)]; return pose(turn=s*14*(1-smooth(t*3)), yaw=s*18*smooth(t*1.6), leaf=f, bite=50*smooth((t-.1)*3)-26*smooth((t-.5)*3), sag=.34*smooth((t-.3)*2.4), topple=s*64*smooth((t-.38)*2.2), up=.34*np.sin(np.pi*np.clip(t/.3, 0, 1)), roll=s*4*smooth(t*2))
    C['die'] = dict(frames=[die(i/33, 1, [0, .04, .10, .02, .07]) for i in range(34)], fps=20); C['die2'] = dict(frames=[die(i/33, -1, [.06, .0, .03, .11, .05]) for i in range(34)], fps=20); C['climb'] = dict(frames=[pose(turn=-60+300*i/15) for i in range(16)], fps=20)
    grounded(o, {k: C[k] for k in ('idle', 'attack', 'attack2', 'die', 'die2')}, np.ones(len(o['pos']), bool), H, free=())
    for k in ('die', 'die2'): C[k]['frames'] = [[T4((0, -.42*smooth(i/20), 0))@m for m in f] for i, f in enumerate(C[k]['frames'])]; rest(o, C[k]) # its spines sink into the sand
    return C
if __name__ == '__main__':
    kept = WORK+'/urchin.pkl'
    if 'bake' in sys.argv or not os.path.exists(kept): reset(8, 64, 64); build(); pickle.dump(skinned(bake(parts, 1280, 'urchin', ao=.6), parts, rig), open(kept, 'wb'))
    o = pickle.load(open(kept, 'rb')); C = all_clips(o); write('urchin', o, rig, C, [None, 2400, 800], H)
    for a in sys.argv[1:]:
        if a == 'bake': continue
        k, *fr = a.split(','); reset(8, 64, 64); view(o, 'urchin', [C[k]['frames'][int(f)] for f in fr], f'{WORK}/u-{k}.jpg', turn=[30]*len(fr), size=(1400, 420), step=4.4, fov=40, eye=(0, -19, 6), aim=(0, 0, 1.1), samples=12)
