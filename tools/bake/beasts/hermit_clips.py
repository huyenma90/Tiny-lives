"""How the hermit moves."""
from hermit_rig import *
V3 = lambda *a: np.array(a, float); X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d)
FOOT = [rig.end(f'toe{i}') for i in range(7)]; HIP = [rig.at(f'hip{i}') for i in range(7)]
CLOSE = {n: unit(np.cross(rig.end(f'finger{n}')-rig.at(f'finger{n}'), rig.end(f'palm{n}')-rig.at(f'palm{n}'))) for n in 'AB'}
def body(move=(0, 0, 0), R=np.eye(3), tank=np.eye(3), feet=None, armA=None, foreA=None, palmA=None, shutA=0, armB=None, foreB=None, palmB=None, shutB=0, eyes=(0, 0), feel=((0, 0), (0, 0)), slack=0, tankdrop=0):
    I = np.eye(3); c = V3(.6, 2.6, .2); M0 = T4(move)@R4(R, c); t = {'tank': tank if tankdrop == 0 else None, 'armA': armA, 'foreA': foreA, 'palmA': palmA, 'fingerA': about(CLOSE['A'], shutA), 'armB': armB, 'foreB': foreB, 'palmB': palmB, 'fingerB': about(CLOSE['B'], shutB), 'eyeL': Y(eyes[0])@X(eyes[1]), 'eyeR': Y(eyes[0])@X(eyes[1])}
    for n, (a, b), q in zip('LR', feel, (1, -1)): t[f'feel{n}'] = Y(a)@X(b); t[f'whip{n}'] = Y(a*.9)@X(b*1.1)
    M = rig.pose({k: v for k, v in t.items() if v is not None}, M0); ix = rig.i
    if tankdrop: M[ix['tank']] = T4((0, -tankdrop, 0))@R4(tank, (-2.1, 3.75, -.9))
    for i in range(7):
        f = V3(*(feet[i] if feet is not None else FOOT[i])); r = rig.at(f'toe{i}')-FOOT[i]; b = FOOT[i]-V3(.3, 0, 0); d = f-FOOT[i]; lean = unit(r+V3(-d[0]*.35, 0, -d[2]*.35)-V3(0, slack*r[1]*.55, 0))*np.linalg.norm(r); j = f+lean
        A, B, C = f'hip{i}', f'shin{i}', f'toe{i}'; h = (M0@np.r_[rig.at(A), 1])[:3]; l = np.linalg.norm(rig.a[ix[B]]-rig.a[ix[A]])+np.linalg.norm(rig.b[ix[B]]-rig.a[ix[B]]); v = j-h
        if np.linalg.norm(v) > l*.985: j = h+v*(l*.985/np.linalg.norm(v))
        e = rig.limb(M, A, B, j, V3(0, 1, 0)+.25*unit((f-h)*[1, 0, 1])); u0 = unit(rig.b[ix[C]]-rig.a[ix[C]]); u = unit(f-e); M[ix[C]] = T4(e)@R4(onto(u0, u))@T4(-rig.a[ix[C]])
    return M
PH = [0, .5, .55, .05, .62, .14, .34]
def step(i, u, v, T, st=.66, lift=.75):
    L = v*T*st; u = (u+PH[i]) % 1; f = FOOT[i].copy()
    if u < st: f[2] += L/2-L*u/st; return f
    k = (u-st)/(1-st); e = smooth(k); f[2] += -L/2+L*e; f[1] += lift*np.sin(np.pi*k)**1.1; return f
def walk(v=1.7, T=2.1, fps=16):
    n = round(T*fps); T = n/fps; F = []
    for q in range(n):
        u = q/n; a = 2*np.pi*u
        F.append(body(move=(.05*np.sin(a), -.06+.07*np.cos(2*a), .05*np.sin(2*a)), R=Z(1.6*np.sin(a))@X(1.4*np.sin(2*a+.5))@Y(1.5*np.cos(a)), tank=Z(2.0*np.sin(a-.9))@X(1.6*np.sin(2*a-.6)), feet=[step(i, u, v, T) for i in range(7)], armA=X(2*np.sin(2*a+1))@Y(2.5*np.sin(a)), foreA=X(2*np.sin(2*a+.3)), shutA=8+8*np.sin(a), armB=X(5*np.sin(a+2))@Y(5*np.cos(a)), foreB=X(6*np.sin(a+1.4)), shutB=10+10*np.sin(2*a), eyes=(7*np.sin(a), 3*np.sin(2*a)), feel=((5*np.sin(a), 4*np.sin(2*a+.5)), (5*np.sin(a+1.3), 4*np.sin(2*a+1.5)))))
    return dict(frames=F, fps=fps, loop=1, speed=v)
def idle(fps=12, sec=4.):
    n = int(fps*sec); F = []
    for q in range(n):
        u = q/n; a = 2*np.pi*u; pick = keys([[0, 0], [.25, 0], [.4, 1], [.62, 1], [.78, 0], [1, 0]], u)
        F.append(body(move=(0, -.05+.05*np.sin(2*a), 0), R=Z(.8*np.sin(a))@X(.8*np.sin(2*a)), tank=X(.8*np.sin(2*a-.7)), armA=X(1.5*np.sin(a)), shutA=12+10*np.sin(a), armB=Y(-16*pick)@X(-10*pick+2*np.sin(2*a)), foreB=Y(-38*pick)@X(-34*pick), palmB=Y(-20*pick), shutB=12+12*np.sin(6*a)*pick, eyes=(14*np.sin(a+.7), 5*np.sin(2*a)), feel=((8*np.sin(a), 6*np.sin(a+1)), (7*np.sin(a+2), 6*np.sin(2*a)))))
    return dict(frames=F, fps=fps, loop=1)
def attack(fps=18):
    n = 30; F = []; d = lambda t, *k: keys(k, t) # the great claw goes up and comes down shut on what stands there
    for q in range(n):
        t = q/(n-1); up = d(t, [0, 0], [.34, 1], [.5, -.55], [.72, -.5], [1, 0]); sh = d(t, [0, 8], [.34, -14], [.49, -10], [.56, 33], [.74, 30], [1, 8]); fw = d(t, [0, 0], [.34, -.25], [.52, .55], [.72, .5], [1, 0])
        F.append(body(move=(0, .12*up, fw), R=X(-7*up)@Y(4*up), tank=X(2.5*up), armA=X(-34*up)@Y(-14*max(up, 0)+16*max(-up, 0)), foreA=X(-30*up)@Y(18*max(-up, 0)), palmA=X(-12*up), shutA=sh, armB=X(-12*up), shutB=12+14*up, eyes=(0, -8*up), feel=((-6*up, -10*up), (6*up, -10*up))))
    return dict(frames=F, fps=fps)
def die(side=1, fps=16, sec=3.2):
    n = int(fps*sec); F = []; d = lambda t, *k: keys(k, t) # the legs give, the tank comes down and rolls, the claw falls open
    for q in range(n):
        t = q/fps; drop = min(1, max(0, (t-.35)/.55))**2; b = d(t, [.9, 0], [1.05, .14], [1.3, 0]); k = smooth((t-.1)/1.); s = smooth((t-.2)/1.3); roll = d(t, [.75, 0], [1.6, side*17], [2.2, side*12], [2.7, side*13]); tw = .05*np.sin(t*17)*np.exp(-t*1.1)*(t > 1.1)
        feet = []
        for i in range(7): f = FOOT[i].copy(); o = unit((f-V3(.6, 0, .2))*[1, 0, 1]); f += o*(.55*s)*(1 if i % 2 else .6)+V3(.12*np.sin(i*2.3), 0, .2*np.cos(i*3.1))*s; f[1] += (.5*np.sin(np.pi*min(1, max(0, (t-.25-.05*i)/.6))))+tw*(i % 3 == 0)*3; feet.append(f)
        F.append(body(move=(0, -1.72*drop+b*.7, .1*s), R=X(3*s)@Z(side*-1.5*s), tankdrop=1e-6+1.58*drop-b, tank=about((1, 0, -.1), roll)@Z(-3.5*s), feet=feet, slack=s, armA=X(d(t, [0, 0], [.35, -16], [1.1, -1])), foreA=X(d(t, [.2, 0], [.5, -10], [1.15, 1]))@Y(8*s), palmA=X(-6*s), shutA=8-26*s, armB=X(d(t, [0, 0], [.35, -20], [1.1, 2])), foreB=X(8*s), shutB=-10*s, eyes=(side*22*s, 48*s), feel=((18*s, 30*s), (-22*s, 34*s))))
    return dict(frames=F, fps=fps, limp=1)
def all_clips(o): c = dict(idle=idle(), walk=walk(), attack=attack(), die=die(1), die2=die(-1)); [rest(o, c[k]) for k in ('die', 'die2')]; return c
