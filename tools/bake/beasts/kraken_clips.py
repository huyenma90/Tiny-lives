"""How the body of the octopus moves. Its arms are moved by the game itself."""
from kraken_rig import *
V3 = lambda *a: np.array(a, float); X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d)
def swell(k, wide=1.): return np.diag([k*wide, k, k])
def body(up=0, lean=0, turn=0, roll=0, head=(0, 0), mantle=(0, 0), sack=(0, 0), fill=1., flat=1.):
    base = T4((0, up, 0))@R4(Y(turn)@X(lean)@Z(roll), rig.at('base')); return rig.pose({'base': base, 'head': X(head[0])@Y(head[1]), 'mantle': X(mantle[0])@Y(mantle[1])@swell(fill)@np.diag([1, flat, 1]), 'sack': X(sack[0])@Y(sack[1])@swell(fill**.6)})
def loop(n, fps, f): return dict(frames=[f(2*np.pi*i/n) for i in range(n)], fps=fps, loop=True, speed=0)
def idle(): return loop(56, 14, lambda a: body(up=.10*np.sin(a), head=(2*np.sin(a+.6), 5*np.sin(a)), mantle=(3*np.sin(a-.5), 3*np.sin(a-.6)), sack=(5*np.sin(a-1.1), 5*np.sin(a-1.3)), fill=1+.055*np.sin(2*a)))
def walk():
    c = loop(26, 20, lambda a: body(up=-.75+.28*np.sin(a), lean=15+4*np.sin(a+.5), roll=4*np.sin(a*1.), head=(-9-4*np.sin(a), 3*np.sin(a)), mantle=(-24+7*np.sin(a-.7), 4*np.sin(a-.8)), sack=(-13+9*np.sin(a-1.4), 6*np.sin(a-1.6)), fill=1+.09*np.sin(a-.4), flat=.93)); c['speed'] = 7.; return c
def attack():
    n = 30; F = []
    for i in range(n): t = i/(n-1); b = keys([[0, 0], [.3, -1], [.52, 1], [.7, .7], [1, 0]], t); F.append(body(up=.25*max(-b, 0)-.5*max(b, 0), lean=-9*max(-b, 0)+20*max(b, 0), head=(-8*max(-b, 0)+12*max(b, 0), 0), mantle=(10*b, 0), sack=(14*b, 0), fill=1+.08*b))
    return dict(frames=F, fps=20)
def die(side):
    n = 52; F = []
    for i in range(n):
        t = i/16; s = smooth(t/2.1); w = np.exp(-max(0, t-1.1)*2.4)*np.sin(max(0, t-1.1)*9)*.5*(t > 1.1); j = keys([[0, 0], [.22, 1], [.6, .2], [1, 0]], t)
        F.append(body(up=-1.05*s+.05*w, lean=-7*j+4*s, roll=side*(9*s+2*w), head=(16*s-8*j, side*9*s), mantle=(-40*s+6*w, side*16*s), sack=(-26*s+8*w, side*12*s), fill=1-.20*s, flat=1-.30*s))
    return dict(frames=F, fps=16)
def all_clips(o): c = dict(idle=idle(), walk=walk(), attack=attack(), die=die(1), die2=die(-1)); [rest(o, c[k]) for k in ('die', 'die2')]; return c
