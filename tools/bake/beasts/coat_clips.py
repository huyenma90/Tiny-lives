"""How the White Coat moves."""
from coat_rig import *
V3 = lambda *a: np.array(a, float)
X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d)  # X: bows ahead, Y: turns to its left, Z: leans to its right... signs as in the game's axes
AN = {'L': rig.at('footL'), 'R': rig.at('footR')}; WR = {'L': rig.at('handL'), 'R': rig.at('handR')}
def body(hips=(0, 0, 0), lean=0, yaw=0, roll=0, spine=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), sac=(0, 0, 0), swell=1., needle=0, pel=0, twist=0, feet=None, hands=None, palm=None, knee=None, elbow=None, skirt=(0, 0, 0, 0), aim=None):
    """hips: how far the pelvis is moved; lean etc. in degrees; feet/hands: where ankles and wrists go (None: hang)."""
    R0 = T4(hips)@R4(Y(yaw)@X(pel)@Z(roll), rig.at('pelvis')); t = {'belly': Y(twist*.4)@X(lean*.45+spine[0]), 'chest': Y(twist*.6)@X(lean*.55+spine[1]), 'neck': X(neck[0])@Y(neck[1]), 'head': X(head[0])@Y(head[1])@Z(head[2]), 'needle': X(needle)}
    for i, n in enumerate(('sac1', 'sac2', 'sac3')): w = swell if np.isscalar(swell) else swell[i]; t[n] = X(-sac[0]*(1, .7, .6)[i])@Y(sac[1])@(np.diag([w, w, 1+(w-1)*.3]) if w != 1 else np.eye(3))
    for n, a in zip(('skFL', 'skFR', 'skBL', 'skBR'), skirt): t[n] = X(a)
    M = rig.pose(t, R0)
    for s, q in (('L', 1), ('R', -1)):
        f = (feet or {}).get(s); g, pitch, out = f if f else (AN[s], 0, 0); rig.limb(M, 'thigh'+s, 'shin'+s, g, (knee or {}).get(s, V3(q*.25, 0, 1)), 'foot'+s, Y(q*out)@X(pitch))
        h = (hands or {}).get(s)
        if h is not None: P = M[rig.i['chest']]; e = rig.limb(M, 'arm'+s, 'fore'+s, h, (elbow or {}).get(s, V3(q*.8, -.2, -1)), 'hand'+s, (palm or {}).get(s))
    if aim is not None and aim[1] > 0:
        k = rig.i['needle']; a = (M[k]@np.r_[rig.a[k], 1])[:3]; u0 = rig.b[k]-rig.a[k]; w = M[k][:3, :3]@unit(u0); d = unit(unit(aim[0]-a)*aim[1]+w*(1-aim[1])); M[k] = T4(a)@R4(onto(w, d)@M[k][:3, :3])@T4(-rig.a[k])
    return M
def step(u, v, T, st=.52, lift=.16, x=.12, z0=-.02):
    """Where an ankle is at phase u of its stride: it stays on the ground while the body goes on."""
    L = v*T*st; u %= 1
    if u < st: k = u/st; return V3(x, .10+.075*smooth((k-.62)/.38), z0+L/2-L*k+.02*smooth((k-.7)/.3)), 42*smooth((k-.62)/.38)-14*(1-smooth(k/.14)), 6
    k = (u-st)/(1-st); e = smooth(k); return V3(x, .10+.075*(1-k)**2+lift*np.sin(np.pi*k)**1.2, z0-L/2+L*e), 42*(1-smooth(k/.55))-14*smooth((k-.6)/.4), 6
def walk(v=2.7, T=.74, fps=24):
    n = round(T*fps); T = n/fps; F = []
    for i in range(n):
        u = i/n; a = 2*np.pi*u; fl, fr = step(u, v, T), step(u+.5, v, T); fr = (fr[0]*[-1, 1, 1], fr[1], fr[2]); w = np.sin(a+.9)
        hands = {'L': V3(.27+.02*w, 1.17+.02*np.sin(2*a), .40-.10*np.cos(a)), 'R': V3(-.27+.02*w, 1.17+.02*np.sin(2*a+1), .40+.10*np.cos(a))} # held up before the chest, like the forelegs of a fly
        F.append(body(hips=(.018*np.sin(a), -.155+.028*np.cos(2*a+.3), .0), pel=10, lean=20, yaw=6*np.cos(a), twist=-11*np.cos(a), roll=2.5*np.sin(a), neck=(-16+2*np.sin(2*a), 5*np.cos(a)), head=(-16+3*np.sin(2*a+.8), 3*np.cos(a), 3*np.sin(a)), sac=(4+4*np.sin(2*a+.6), 5*np.sin(a+.4)), needle=-6+3*np.sin(2*a), feet={'L': fl, 'R': fr}, hands=hands, palm={'L': Y(-25)@X(-88), 'R': Y(25)@X(-88)}, skirt=(-18-14*np.cos(a-.5), -18+14*np.cos(a-.5), 14-12*np.cos(a-.9), 14+12*np.cos(a-.9))))
    return dict(frames=F, fps=fps, loop=1, speed=v)
def idle(fps=16, sec=3.):
    n = int(fps*sec); F = []
    for i in range(n): # it rubs its hands, as flies do, and its head ticks from man to man
        u = i/n; a = 2*np.pi*u; r = np.sin(a*6)*smooth(np.sin(a)*3+1.2); look = keys([[0, 0], [.18, 0], [.24, 22], [.48, 22], [.54, -18], [.84, -18], [.92, 0], [1, 0]], u); tilt = keys([[0, 0], [.3, 0], [.35, 13], [.5, 13], [.56, -9], [.8, -9], [.9, 0], [1, 0]], u)
        F.append(body(hips=(.01*np.sin(a), -.05+.008*np.sin(2*a), 0), pel=6, lean=16+1.5*np.sin(a), neck=(-12, look*.4), head=(-10+2*np.sin(3*a), look*.6, tilt), sac=(3*np.sin(a), 3*np.cos(a)), swell=(1, 1+.03*np.sin(2*a), 1+.03*np.sin(2*a+1)), needle=-4+5*np.sin(2*a), feet={'L': (V3(.17, .10, .06), 0, 10), 'R': (V3(-.16, .10, -.10), 0, 12)}, hands={'L': V3(.035, 1.16+.045*r, .44), 'R': V3(-.035, 1.16-.045*r, .44)}, palm={'L': Y(-18)@X(-72+r*10), 'R': Y(18)@X(-72-r*10)}, skirt=(-4, -4, 4, 4)))
    return dict(frames=F, fps=fps, loop=1)
def attack(fps=24):
    n = 24; F = [] # the right hand comes down from above, then the needle darts
    for i in range(n):
        t = i/fps; h = keys([[0, [-.27, 1.15, .40]], [.22, [-.52, 1.95, .05]], [.34, [-.40, 1.85, .42]], [.46, [.12, 1.02, .72]], [.60, [.22, .85, .42]], [1., [-.27, 1.15, .40]]], t); tw = keys([[0, 0], [.24, -28], [.46, 30], [.62, 26], [1, 0]], t); ln = keys([[0, 18], [.24, 4], [.46, 34], [.64, 28], [1, 18]], t); zf = keys([[0, 0], [.2, 0], [.44, .22], [.7, .2], [1, 0]], t)
        F.append(body(hips=(0, -.10-zf*.25, zf*.7), pel=8, lean=ln, twist=tw, neck=(-14, -tw*.3), head=(-12, -tw*.3, 0), sac=(tw*.15, -tw*.3), needle=keys([[0, -5], [.3, -30], [.5, 14], [.8, 0], [1, -5]], t), feet={'L': (V3(.16, .10, .06+zf*1.6), 0, 8), 'R': (V3(-.17, .10+.05*smooth(zf*4), -.16), 24*smooth(zf*4), 14)}, hands={'L': keys([[0, [.27, 1.15, .40]], [.3, [.34, 1.2, .5]], [.5, [.5, 1.25, .05]], [1, [.27, 1.15, .40]]], t), 'R': h}, palm={'L': Y(-25)@X(-80), 'R': Y(float(tw))@X(float(keys([[0, -85], [.24, -170], [.46, -60], [.62, -30], [1, -85]], t)))}, skirt=(-zf*120, 8, 14, 14)))
    return dict(frames=F, fps=fps)
def inject(fps=18, sec=4.6):
    """Beside the nape of a man who lies 1 m ahead: down on its knees, hands on his shoulders, the needle in, the belly emptied into him."""
    n = int(fps*sec); F = []; d = lambda t, *k: keys(k, t)
    for i in range(n):
        t = i/fps; k = d(t, [0, 0], [.75, 1], [3.85, 1], [4.6, 0]); s = d(t, [.75, 0], [.95, -.45], [1.08, 1], [3.45, 1], [3.75, 0]); p = smooth((t-1.1)/.25)*(1-smooth((t-3.3)/.3)); b = 2*np.pi*(t-1.1)/.52; sw = [1+p*(.10*np.sin(b+q)-.05) for q in (-1.9, -.9, 0)]; mix = lambda a, c: np.asarray(a, float)*(1-k)+np.asarray(c, float)*k
        F.append(body(hips=mix((0, -.08, 0), (0, -.56, .05)), pel=float(mix(8, 30)), lean=float(mix(18, 30))+7*s+p*1.5*np.sin(b), neck=(float(mix(-14, -10))+6*s, 0), head=(float(mix(-12, -14))+8*s+p*2*np.sin(b*2), 0, 0), needle=float(mix(-5, -12))+10*min(s, 0), aim=(V3(0, .13, 1.0), float(max(s, 0)*k)), sac=(float(mix(3, 20))+p*4*np.sin(b), 0), swell=sw, feet={'L': (mix((.15, .10, .08), (.20, .10, .42)), 0, 12), 'R': (mix((-.15, .10, -.06), (-.17, .17, -.52)), float(mix(0, 62)), 6)}, knee={'L': V3(.45, .2, 1), 'R': V3(-.25, -.45*k, 1)}, hands={'L': mix((.27, 1.15, .40), (.25, .30+.02*p*np.sin(b), .92)), 'R': mix((-.27, 1.15, .40), (-.25, .30+.02*p*np.sin(b), .92))}, palm={'L': Y(-20)@X(float(mix(-85, -42))), 'R': Y(20)@X(float(mix(-85, -42)))}, skirt=(-40*k, -14*k, 2+14*k, 2+10*k)))
    return dict(frames=F, fps=fps)
def all_clips(o):
    c = dict(idle=idle(), walk=walk(), attack=attack(), inject=inject()); feet = np.where((o['part'] == 0) & (o['pos'][:, 1] < .16))[0]; grounded(o, c, feet, H)
    L = limp(o, rig, c['walk']['frames'][5], H, dict(die=dict(dir=[.25, -1], lean=1.5, secs=2.9, trunks='pelvis|belly|chest|neck|sac', limb=70), die2=dict(dir=[-.5, .9], lean=1.3, spin=-.8, secs=2.9, trunks='pelvis|belly|chest|neck|sac', limb=70))); [rest(o, v) for v in L.values()]; return c | L
