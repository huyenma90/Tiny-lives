"""The hermit: a crab as big as a house that wears one of the steel tanks it was kept in."""
from stage import *
def shellmat():
    m = Mat('crab'); a = m.noise(1.6, 6, .6); b = m.noise(9, 5, .7); c = m.ramp(a, [(.3, (.022, .008, .010)), (.48, (.095, .024, .020)), (.62, (.20, .055, .032)), (.8, (.38, .22, .14))]); c = m.mix(.7, c, m.ramp(b, [(.32, .3), (.65, 1.3)]), 'MULTIPLY'); c = m.mix(.9, c, m.ramp(m.point(), [(.45, .12), (.5, .8), (.55, 2.1)]), 'MULTIPLY'); tip = m.attr('tip'); c = m.mix(m.span(tip, .55, 1.), c, (.035, .022, .02))
    h = m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', .5, m.voro(7)), .9), m.math('MULTIPLY', m.noise(22, 4, .7), .35)); m.set(color=c, rough=m.math('ADD', .28, m.math('MULTIPLY', b, .35)), coat=.35, coatr=.15, normal=m.bump(h, .7, .06)); return m.m
def steel():
    m = Mat('tank'); a = m.noise(.7, 8, .62); b = m.noise(4, 8, .7); s = m.new('SeparateXYZ'); m.put(s.inputs[0], m.pos()); low = m.math('MULTIPLY', m.math('SUBTRACT', 3.4, s.outputs[2]), .10); k = m.math('ADD', m.math('ADD', m.math('MULTIPLY', a, .62), m.math('MULTIPLY', b, .42)), low); r = m.span(k, .44, .57); rust = m.ramp(b, [(.3, (.040, .012, .006)), (.5, (.16, .05, .018)), (.7, (.33, .13, .045))]); paint = m.mix(m.noise(2.5, 5), (.10, .125, .115), (.17, .20, .185)); c = m.mix(r, paint, rust)
    st = m.attr('mark'); c = m.mix(m.math('MULTIPLY', st, m.math('SUBTRACT', 1., m.math('MULTIPLY', r, .45))), c, (.62, .60, .52)); weed = m.math('MULTIPLY', m.span(m.noise(1.1, 6, .65), .52, .62), m.span(s.outputs[2], 4.6, 2.2)); c = m.mix(weed, c, m.mix(b, (.012, .03, .010), (.05, .09, .03)))
    m.set(color=c, rough=m.math('ADD', .42, m.math('MULTIPLY', r, .4)), metal=m.math('MULTIPLY', m.math('SUBTRACT', 1., r), .35), coat=.25, coatr=.25, normal=m.bump(m.math('ADD', m.math('MULTIPLY', r, .5), m.math('MULTIPLY', b, .8)), .6, .05)); return m.m
def limb(c, P, R, k=.05):
    """A leg or a claw arm in stiff pieces: each thick in the middle and pinched at the joints."""
    for i in range(len(P)-1):
        a, b = np.array(P[i], float), np.array(P[i+1], float); ra, rb = R[i], R[i+1]; m = a*.62+b*.38; c.cone(tuple(a), tuple(m), ra*.72, ra*1.08, k); c.cone(tuple(m), tuple(b), ra*1.08, rb*.78, k); c.ball(tuple(b), rb*.80, k)
def claw(c, base, d, up, L, W, gape=24, k=.08):
    """A pincer: palm, fixed finger and the one that moves. d: the way it points, up: the side of the moving finger."""
    d = np.array(d, float); d /= np.linalg.norm(d); up = np.array(up, float); up -= d*(up@d); up /= np.linalg.norm(up); s = np.cross(d, up); b = np.array(base, float); R = np.stack([s, d, up], 1); q = lambda x, y, z=0: tuple(b+d*y*L+up*x*W+s*z*W)
    c.ball(q(0, .30), (W*.62, L*.36, W*.95), k, R=R); c.ball(q(-.28, .52), (W*.48, L*.26, W*.52), k, R=R)
    A = [q(-.42, .55), q(-.62, .82), q(-.55, 1.05), q(-.20, 1.25)]; c.chain(A, [W*.44, W*.34, W*.22, W*.05], k)
    g = np.radians(gape); h = np.array([.45, .58]); t = lambda x, y: q(h[0]+x*np.cos(g)+y*np.sin(g)*L/W*.62, h[1]+y*np.cos(g)-x*np.sin(g)*W/L); c.chain([t(0, 0), t(.18, .26), t(.08, .50), t(-.22, .68)], [W*.36, W*.30, W*.19, W*.045], k)
    T = []
    for i in range(7): u = .66+i*.075; T.append((q(-.30+.02*i-(.10 if i < 4 else .02*(i-3)), u), q(-.10+.03*i*.3, u+.01), W*.085))
    for i in range(6): u = .10+i*.09; T.append((t(-.10-.01*i, u), t(-.30, u+.01), W*.08))
    for a, e, r in T: c.cone(a, e, r, r*.25, .03)
def text(s, at, size, normal_yaw=0, tilt=0):
    f = D.curves.new('t', 'FONT'); f.body = s; f.size = size; f.extrude = .004; f.align_x = 'CENTER'; o = D.objects.new('t', f); bpy.context.scene.collection.objects.link(o); return o
def build(hi=True, TANK=None):
    """Looks towards -y. The tank lies crosswise behind and above it, its mouth to the right (+x)."""
    c = Clay(); h = .035 if hi else .06; tip = []
    # front of the body, leaning out of the mouth of the tank
    c.ball((1.1, -.2, 2.5), (1.15, 1.5, .95), .3, R=rot(8, 0, 20)); c.ball((1.5, -1.3, 2.55), (.95, .95, .62), .25, R=rot(14, 0, 20)); c.ball((.2, .3, 2.7), (1.3, 1.2, 1.0), .4)
    c.chain([(1.45, -.9, 2.6), (2.0, .1, 3.0), (1.3, .75, 3.35), (-.2, .9, 3.6)], [.9, 1.0, 1.15, 1.2], .3)
    c.ball((1.55, -1.75, 2.62), (.62, .5, .5), .2); c.ball((1.55, -2.22, 2.5), (.42, .22, .26), .08, cut=True)
    for q in (-1, 1): c.cone((1.55+q*.42, -1.9, 2.95), (1.62+q*.52, -2.45, 3.62), .13, .10, .08); c.ball((1.63+q*.53, -2.52, 3.72), (.17, .19, .2), .03); c.cone((1.5+q*.7, -1.7, 2.9), (1.5+q*.95, -2.3, 3.0), .2, .03, .05) # eye stalks, and the spines beside them
    for i in range(5): c.cone((1.1+i*.22, -1.95+.03*abs(i-2), 2.98), (1.12+i*.22, -2.32, 3.16), .09, .02, .05)
    # walking legs, two and two
    L = [[(2.1, -.5, 2.3), (3.7, -1.2, 3.35), (5.1, -2.1, 1.9), (5.9, -2.9, .05)], [(2.1, .2, 2.3), (4.1, .2, 3.3), (5.7, .0, 1.8), (6.6, -.4, .05)], [(.4, -1.0, 2.2), (-1.1, -2.2, 3.0), (-2.2, -3.2, 1.7), (-2.7, -3.9, .05)], [(-.1, -.5, 2.1), (-2.3, -1.7, 2.7), (-3.8, -2.5, 1.5), (-4.5, -3.0, .05)]]
    L += [[(-1.3, .9, 2.2), (-3.0, 2.3, 2.5), (-3.9, 3.0, 1.4), (-4.4, 3.5, .05)], [(1.3, .9, 2.3), (2.4, 2.4, 2.9), (3.2, 3.4, 1.6), (3.5, 4.1, .05)], [(.2, 1.1, 2.1), (-.3, 2.5, 2.3), (-.5, 3.1, 1.2), (-.6, 3.5, .05)]]
    for P in L: limb(c, P[:3], [.42, .36, .27], .05); a, b = np.array(P[2]), np.array(P[3]); m = a*.5+b*.5+np.array([0, 0, .18]); c.chain([a, m, b], [.25, .17, .025], .04)
    # the great claw held out in front like a door, and the small one
    limb(c, [(.7, -1.6, 2.3), (-.8, -2.9, 2.6), (-1.2, -3.8, 1.85)], [.5, .46, .44], .06); claw(c, (-1.2, -3.8, 1.9), (-.58, -.62, -.16), (.1, -.1, 1), 2.7, .98, 34)
    limb(c, [(2.2, -1.6, 2.2), (3.1, -2.9, 2.3), (2.9, -3.9, 1.5)], [.36, .32, .28], .05); claw(c, (2.9, -3.95, 1.5), (-.35, -.85, -.25), (.2, .1, 1), 1.55, .55, 22, .05)
    V, F = c.mesh(h); n = normals(V, F); w = worley(V, 2.6, 5); w2 = worley(V, 5.5, 9); V = V+n*(.045*fbm(V, 1.6, 4, 2)+np.clip(.26-w[:, 0], 0, 1)*.24+np.clip(.25-w2[:, 0], 0, 1)*.1+.015*fbm(V, 9, 3, 8))[:, None]
    ends = np.array([P[3] for P in L]); d = np.min([np.linalg.norm(V-e, axis=1) for e in ends], 0); obj('crab', V, F, shellmat(), attrs=dict(tip=np.clip(1.1-d/1.0, 0, 1)))
    # feelers
    fm = Mat('feel'); fm.set(color=(.25, .07, .03), rough=.4)
    for q, P in ((-1, [(1.3, -2.1, 2.9), (.6, -3.2, 3.9), (-.9, -4.2, 5.4), (-2.9, -4.6, 6.3)]), (1, [(1.9, -2.1, 2.9), (2.9, -3.1, 4.0), (4.4, -3.9, 5.2), (6.3, -4.2, 5.5)])): C = spline(P, 60); V, F, _ = tube(C, np.linspace(.065, .012, 60)*(1+.18*np.sin(np.arange(60)*1.9)), 8); obj('feeler', V, F, fm.m)
    em = Mat('eyeb'); em.set(color=(.005, .006, .008), rough=.04, coat=1, emit=(1., .35, .06), power=.05)
    for q in (-1, 1): bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=.185); o = bpy.context.object; o.location = (1.63+q*.53, -2.60, 3.76); o.data.materials.append(em.m); bpy.ops.object.shade_smooth()
    hands(c); tank(hi)
def hands(c):
    """What works the mouth: not mandibles but the hands of men."""
    p, uv, f, m = game.load('drowned', 24); M = m['anim'][24]; mt = texmat('drowned', .35, wet=.6)
    V = np.c_[p[:, 0], -p[:, 2], p[:, 1]]; sel = V[:, 0] > .20 # the left arm below the elbow
    sh = V[:, 2] < 1.18; keep = sel & sh; idx = -np.ones(len(V), int); idx[keep] = np.arange(keep.sum()); g = f[keep[f].all(1)]; W = V[keep]; W = W-[W[:, 0].mean(), W[:, 1].mean(), W[:, 2].max()]; U = np.c_[uv[keep, 0], 1-uv[keep, 1]]
    for x, y, z, rx, ry, rz, s in [(1.28, -2.05, 2.62, -52, 16, 10, 1.5), (1.78, -2.02, 2.60, -50, -18, -16, 1.5), (1.40, -2.1, 2.38, -28, 10, 60, 1.35), (1.68, -2.1, 2.36, -30, -12, -70, 1.35)]: o = obj('hand', W*s, idx[g], mt, uv=U); o.location = (x, y, z); o.rotation_euler = [math.radians(a) for a in (rx, ry, rz)]
def tank(hi):
    L, R = 7.4, 1.95; A = np.array([-2.1, .9, 3.75]); ax = rot(0, 9, -6)@np.array([1., 0, 0]); n = 400 if hi else 160; seg = 260 if hi else 120; x = np.r_[-L/2+.75*np.linspace(0, 1, n//6, endpoint=False)**2, np.linspace(-L/2+.75, L/2, n-n//6)]; r = np.full(n, R)
    cap = np.clip((-x-(L/2-.75))/.75, 0, 1); r = R*np.sqrt(np.clip(1-cap**2.2, 0, 1)) # the closed end is domed
    for q in (-2.1, -.35, 1.4): r += .07*np.exp(-np.abs((x-q)/.10)**8)*(cap < .5)
    r += .12*np.exp(-np.abs((x-L/2+.14)/.14)**8); r = np.maximum(r, .002); a = np.linspace(0, 2*np.pi, seg, endpoint=False); X, T = np.meshgrid(x, a, indexing='ij'); P = np.stack([X, np.cos(T)*r[:, None], np.sin(T)*r[:, None]], -1).reshape(-1, 3); i = np.arange(n-1)[:, None]*seg; j = np.arange(seg)[None]; k = (j+1) % seg; F = np.r_[np.c_[(i+j).ravel(), (i+k).ravel(), (i+seg+k).ravel()], np.c_[(i+j).ravel(), (i+seg+k).ravel(), (i+seg+j).ravel()]]
    dent = np.zeros(len(P)); G = np.random.default_rng(3)
    for _ in range(9): q = P[G.integers(len(P))]; d = np.linalg.norm(P-q, axis=1); dent += G.uniform(.05, .16)*np.exp(-(d/G.uniform(.35, .8))**2)
    rad = np.c_[np.zeros(len(P)), P[:, 1:]]; rad /= np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-3); P = P-rad*(dent+.02*fbm(P, 1.2, 3, 4))[:, None]
    # the number painted on its side
    from PIL import Image, ImageDraw, ImageFont; I = Image.new('L', (1400, 1300), 0); d = ImageDraw.Draw(I); ft = lambda s: ImageFont.load_default(s); d.text((90, 0), 'Nr.', fill=255, font=ft(330)); d.text((60, 260), '18', fill=255, font=ft(1050)); I = np.asarray(I)/255.
    th = np.arctan2(P[:, 2], -P[:, 1]); u = (P[:, 0]+.14)/1.36; v = (.66-th)/.66; ok = (P[:, 1] < 0) & (u >= 0) & (u < 1) & (v >= 0) & (v < 1); mk = np.zeros(len(P)); mk[ok] = I[(v[ok]*1299).astype(int), (u[ok]*1399).astype(int)]
    Rm = rot(0, 9, -6); W = P@Rm.T+A; st = steel(); o = obj('tank', W, F, st, attrs=dict(mark=mk)); q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = .10; q.offset = -1
    B = lathe([(0, .045), (.03, .04), (.05, .018), (.056, -.02)], 8); at = []; out = [] # rivets
    for q in (-2.24, -1.96, -.49, -.21, 1.26, 1.54, 3.36):
        for t in np.linspace(0, 2*np.pi, 44, endpoint=False): at.append((q, np.cos(t)*(R+.06), np.sin(t)*(R+.06))); out.append((0, np.cos(t), np.sin(t)))
    at = np.array(at); Z = np.array(out); X = np.tile([1., 0, 0], (len(at), 1)); V, f = stamp(*B, at@Rm.T+A, X@Rm.T, np.cross(Z, X)@Rm.T, Z@Rm.T, 1.); obj('rivets', V, f, st, attrs=dict(mark=np.zeros(len(V))))
    C = lathe([(.0, .55), (.28, .6), (.42, .55), (.62, .25), (1., 0), (1.05, -.1)], 9); at = []; Z = [] # barnacles
    for _ in range(26): 
        t0 = G.uniform(-2.6, .2); x0 = G.uniform(-3, 3.3)
        for _ in range(G.integers(4, 15)): t = t0+G.normal(0, .12); at.append((x0+G.normal(0, .22), np.cos(t)*(R+.0), np.sin(t)*(R+.0))); Z.append((0, np.cos(t), np.sin(t)))
    at = np.array(at); Z = np.array(Z); X = np.tile([1., 0, 0], (len(at), 1)); V, f = stamp(*C, at@Rm.T+A, X@Rm.T, np.cross(Z, X)@Rm.T, Z@Rm.T, G.uniform(.05, .13, len(at))); b = Mat('barn'); b.set(color=b.mix(b.noise(8, 4), (.25, .22, .17), (.62, .58, .48)), rough=.8); obj('barnacles', V, f, b.m)
    wm = Mat('weed'); wm.set(color=(.018, .035, .010), rough=.35, coat=.4); W = [] # weed hanging from it
    for _ in range(70 if hi else 40):
        x0 = G.uniform(-3.2, 3.3); t = G.uniform(-2.3, -.7); p0 = np.array([x0, np.cos(t)*R, np.sin(t)*R])@Rm.T+A; l = G.uniform(.5, 1.7); Cc = spline([p0, p0+[G.normal(0, .08), -.05, -l*.4], p0+[G.normal(0, .15), G.normal(0, .12), -l]], 14); v, f, _ = tube(Cc, np.linspace(.05, .01, 14)*G.uniform(.5, 1.4), 5); W.append((v, f))
    V, f = join(W); obj('weeds', V, f, wm.m)
