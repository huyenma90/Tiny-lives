"""python tools/bake/beasts/eel.py [bake] [clip,frame,frame,... ...]   The electric eel: assets/models/eel.*. See coat.py for what it needs.
Seven metres of eel that drags itself up the beach on two fins turned to arms. Its whole body hangs on one line (`line`): a clip says where that line runs, and the bones follow.
Along its flanks lie the organs that hold the charge; what is drawn in blue there is what the game lights up (GLOW in js/view/battle.js)."""
import sys, pickle; from rig import *; from look import view
H = 1.9; ZA = .60; g = lambda p: (p[0], p[2], -p[1]); V3 = lambda *a: np.array(a, float)
FRONT = [.2, .9, 1.3, 1.7, 2.55]; BACK = [.2]+[.2-.6*(i+1) for i in range(8)] # the joints, metres ahead of the middle
bones = {'chest': (None, (0, ZA, .2), (0, ZA, .9), .55), 'neck0': ('chest', (0, ZA, .9), (0, ZA, 1.3), .44), 'neck1': ('neck0', (0, ZA, 1.3), (0, ZA, 1.7), .40), 'head': ('neck1', (0, ZA, 1.7), (0, ZA, 2.55), .36), 'jaw': ('head', (0, ZA-.10, 1.72), (0, ZA-.24, 2.45), 0)}
for i in range(8): bones[f't{i}'] = ('chest' if i == 0 else f't{i-1}', (0, ZA, BACK[i]), (0, ZA, BACK[i+1]), [.56, .54, .50, .46, .42, .38, .34, .30][i])
for s, n in ((1, 'L'), (-1, 'R')): bones['arm'+n] = ('chest', (s*.40, .62, .62), (s*.98, .80, .50), .20); bones['fore'+n] = ('arm'+n, (s*.98, .80, .50), (s*1.16, .16, .86), .16); bones['hand'+n] = ('fore'+n, (s*1.16, .16, .86), (s*1.26, .05, 1.36), .17)
rig = Rig(bones); parts = []; BODY = [b for b in bones if b != 'jaw']
def put(hi, lo, **k): parts.append(dict(hi=hi, lo=copy(hi, lo, 'low_'+hi.name) if isinstance(lo, int) else lo, **k))
WID = ([-2.35, -1.95, -1.7, -1.3, -.8, -.3, .4, 1.2, 2.2, 3.2, 4.0, 4.6], [.24, .33, .33, .35, .46, .50, .47, .41, .32, .20, .10, .03]); TAL = (WID[0], [.16, .24, .29, .37, .46, .50, .50, .47, .43, .36, .26, .10])
def body():
    c = Clay(); y = np.linspace(-1.75, 4.6, 260); w = np.interp(y, *WID); h = np.interp(y, *TAL); C = np.c_[0*y, y, 0*y+ZA]; a = np.linspace(0, 2*np.pi, 64, endpoint=False); x = np.cos(a); z = np.sin(a); z = np.where(z < 0, z*.9, z); V = np.stack([w[:, None]*np.sign(x)*np.abs(x)**.9, np.repeat(y[:, None], 64, 1), ZA+h[:, None]*z], -1).reshape(-1, 3); n = len(y); i = np.arange(n-1)[:, None]*64; j = np.arange(64)[None]; k = (j+1) % 64; F = np.r_[np.c_[(i+j).ravel(), (i+64+k).ravel(), (i+k).ravel()], np.c_[(i+j).ravel(), (i+64+j).ravel(), (i+64+k).ravel()]]; m = len(V); V = np.r_[V, [C[0], C[-1]]]; j = j.ravel(); k = k.ravel(); F = np.r_[F, np.c_[j, k, 0*j+m], np.c_[(n-1)*64+k, (n-1)*64+j, 0*j+m+1]]; loft = (V, F)
    c.ball((0, -1.86, ZA+.06), (.31, .46, .23), .15); c.cone((0, -1.9, ZA+.06), (0, -2.42, ZA-.02), .23, .13, .12); c.cone((.13, -2.05, ZA+.02), (.11, -2.46, ZA-.03), .12, .085, .08, mirror=True); c.cone((.17, -2.0, ZA+.17), (.13, -2.28, ZA+.09), .07, .05, .07, mirror=True); c.ball((.215, -2.10, ZA+.10), (.050, .058, .042), .03, cut=True, mirror=True); c.cone((.15, -1.98, ZA+.17), (.225, -2.16, ZA+.125), .05, .035, .04, mirror=True) # brow and socket
    c.ball((0, -2.16, ZA-.16), (.17, .44, .115), .05, cut=True); c.cone((.25, -1.72, ZA-.08), (.33, -1.35, ZA-.02), .16, .22, .18, mirror=True) # the roof of the mouth, and the cheeks
    for q in (1, -1):
        S, E, W = V3(q*.34, -.60, .62), V3(q*.98, -.50, .80), V3(q*1.16, -.86, .17); c.cone(S, E, .25, .165, .22); c.cone(E, W, .17, .105, .07); c.ball(E+V3(q*.03, .05, .04), (.16, .17, .17), .08); c.cone(S+V3(0, .25, .05), S+V3(q*.34, .05, .10), .22, .16, .2)
        for e, l in ((-52, .40), (-18, .54), (14, .58), (46, .46)): d = np.radians(e*1.); D_ = V3(q*np.sin(d), -np.cos(d), 0); K = W+D_*l*.5+V3(0, 0, .03); T = W+D_*l+V3(0, 0, -.10); c.cone(W, K, .085, .062, .10); c.cone(K, T, .062, .030, .07)
    V, F = melt([loft, c.mesh(.028)], .024, 3); n = normals(V, F); arm = np.clip((np.abs(V[:, 0])-.52)/.12, 0, 1)*(V[:, 1] < .1); ang = np.arctan2(V[:, 2]-ZA, np.abs(V[:, 0])+1e-6); Y = V[:, 1]
    cell = (Y+.55)/.285; f = np.abs(cell-np.round(cell)); ok = (np.round(cell) >= 0) & (np.round(cell) <= 16); slit = np.exp(-(f/.20)**4)*np.exp(-((ang-.08)/np.interp(Y, [-.6, 0, 3, 4.3], [.30, .52, .55, .35]))**4)*ok*(1-arm); pad = np.exp(-(f/.38)**4)*np.exp(-((ang-.08)/.72)**4)*ok*(1-arm) # the organs: a row of slits, each in a swollen pad
    size = np.interp(Y, [-2.4, -1.5, 0, 3, 4.6], [.45, .8, 1, .8, .3]); fold = (1-np.abs(fbm(V*[1, 2.6, 1], 1.5, 3, 9)))**5; w = worley(V, 9., 4)
    V = V+n*((.050*pad-.050*slit)*size+.022*fbm(V, 2.3, 4, 2)*size-.030*fold*size*(1-pad)+.010*np.clip(.5-w[:, 0], 0, 1)*(1-slit)+.005*fbm(V, 15, 3, 6))[:, None]; under = np.clip((-ang-.25)/.5, 0, 1)*(1-arm); throat = np.clip((-.5-Y)/.9, 0, 1)
    o = obj('body', V, F, skinmat(), attrs=dict(under=under, slit=slit, pad=pad, throat=throat, arm=arm)); put(o, 3300, rough=.22, ext=.07, w=hold)
def hold(P):
    i, w = rig.weights(P, BODY, .55)
    for s, n in ((1, 'L'), (-1, 'R')): k = (P[:, 0]*s > .78) & (P[:, 1] < .24); i[k] = rig.i['hand'+n]; w[k] = (1, 0, 0, 0) # the fingers keep to the hand
    return i, w
def skinmat():
    m = Mat('eel'); a = m.noise(1.1, 6, .6, dist=.4); b = m.noise(7, 5, .65); c = m.ramp(a, [(.3, (.012, .014, .013)), (.5, (.040, .040, .028)), (.68, (.095, .085, .048)), (.82, (.17, .145, .075))]); c = m.mix(.7, c, m.ramp(b, [(.3, .4), (.65, 1.35)]), 'MULTIPLY')
    bel = m.mix(m.attr('throat'), m.mix(b, (.20, .15, .08), (.40, .32, .18)), m.mix(b, (.48, .13, .022), (.78, .30, .055))); c = m.mix(m.math('MULTIPLY', m.attr('under'), .9), c, bel); c = m.mix(.85, c, m.ramp(m.point(), [(.44, .2), (.5, .85), (.56, 1.7)]), 'MULTIPLY'); c = m.mix(m.math('MULTIPLY', m.attr('pad'), .45), c, (.045, .060, .062)); c = m.mix(m.span(m.attr('slit'), .25, .8), c, (.03, .34, .62))
    h = m.math('ADD', m.math('MULTIPLY', m.voro(34), .5), m.math('MULTIPLY', m.noise(20, 4, .7), .6)); m.set(color=c, rough=.25, normal=m.bump(h, .35, .025)); return m.m
def jaw():
    c = Clay(); c.cone((.19, -1.74, ZA-.13), (.10, -2.36, ZA-.25), .10, .065, .06, mirror=True); c.cone((.10, -2.36, ZA-.25), (-.10, -2.36, ZA-.25), .065, .065, .05); c.ball((0, -2.02, ZA-.25), (.17, .40, .07), .08); c.ball((0, -1.72, ZA-.20), (.24, .24, .13), .12); c.ball((0, -2.10, ZA-.165), (.085, .30, .045), .03)
    V, F = c.mesh(.02); n = normals(V, F); up = (n[:, 2] > .3)*(np.abs(V[:, 0]) < .15)*1.; V = V+n*(.012*fbm(V, 7, 4, 3))[:, None]; m = Mat('jaw'); b = m.noise(7, 5); q = m.mix(b, (.34, .085, .018), (.66, .24, .05)); q = m.mix(m.attr('up'), q, m.mix(b, (.22, .03, .035), (.48, .12, .10))); q = m.mix(.7, q, m.ramp(m.point(), [(.43, .3), (.52, 1.2)]), 'MULTIPLY'); m.set(color=q, rough=.25, normal=m.bump(m.noise(20, 4), .3, .02)); put(obj('jaw', V, F, m.m, attrs=dict(up=up)), 420, bone='jaw', rough=.22, ext=.05)
    R = np.random.default_rng(3); t = Mat('needle'); t.set(color=t.ramp(t.attr('along'), [(0, (.42, .33, .20)), (1, (.90, .87, .76))]), rough=.2)
    for name, bone, z0, sg in (('up', 'head', ZA-.085, -1), ('low', 'jaw', ZA-.20, 1)):
        hi = []; lo = []; al = []
        for i in range(17):
            u = (i/16-.5)*2; x = .155*np.sign(u)*min(1, abs(u)*2.2)*(1-.35*max(0, 1-abs(u))); y = -2.44+.60*max(0, abs(u)-.12); y += .03 if sg > 0 else 0; l = R.uniform(.11, .24)*(1.25 if abs(u) < .55 else .8); p = V3(x, y, z0-(.035*(y+2.44)/.6 if sg > 0 else 0)+(.05*(y+2.44) if sg > 0 else 0)); d = unit(V3(x*.5, -.30, sg)+R.normal(0, .12, 3)); P = spline([p-d*.05, p+d*l*.5, p+d*l+V3(0, .03, 0)], 9); A, B, L = tube(P, np.linspace(.020, .002, 9), 8); hi.append((A, B)); al.append(L[:, 0]); A, B, _ = tube(P[[0, 4, 8]], V3(.021, .014, .002), 3); lo.append((A, B[:-3]))
        V, F = join(hi); q = obj('needles'+name, V, F, t.m, attrs=dict(along=np.concatenate(al))); V, F = join(lo); put(q, obj('lowneedles'+name, V, F), bone=bone, rough=.2, ext=.02)
    e = Mat('eye'); sx = e.new('SeparateXYZ'); e.put(sx.inputs[0], e.obj()); e.set(color=e.mix(e.span(e.math('ABSOLUTE', e.math('ADD', sx.outputs[1], 2.105)), .008, .015), (.01, .01, .01), (.20, .36, .36)), rough=.05)
    for q in (1, -1): A, B = lathe([(0, -.046), (.033, -.033), (.046, 0), (.033, .033), (0, .046)], 16); o = obj('eye', A+V3(q*.205, -2.105, ZA+.10), B[:, ::-1], e.m); A, B = lathe([(0, -.048), (.041, -.022), (.041, .022), (0, .048)], 6); put(o, obj('loweye', A+V3(q*.205, -2.105, ZA+.10), B[:, ::-1]), bone='head', rough=.05, ext=.03, big=1.5)
def fin():
    """The crest along its back, and its keel under the tail."""
    def strip(ny, nz, fine):
        y = np.linspace(-.9, 4.62, ny); v = np.linspace(0, 1, nz); Y, Q = np.meshgrid(y, v, indexing='ij'); h = np.interp(Y, [-.9, -.3, .8, 2.6, 4.0, 4.62], [.0, .22, .38, .42, .34, .05]); top = np.interp(Y, *TAL)*.97; ray = np.abs(np.sin(Y*13.5)) if fine else 0*Y; z = ZA+top-.04+(h+.04)*Q*(1-.16*(1-ray)*Q if fine else 1); X = .035*np.sin(Y*2.1)*Q+(.012*np.sin(Y*13.5*2)*Q if fine else 0); th = .022*(1-Q)+.005; W = Y+.22*Q*h*2; A = np.stack([X+th, W, z], -1).reshape(-1, 3); B = np.stack([X-th, W, z], -1).reshape(-1, 3); n = ny*nz; i = np.arange(n).reshape(ny, nz); a, b, c, d = (i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel()); F = np.r_[np.c_[a, b, d], np.c_[a, d, c]]; r = i[:, -1]; F = np.r_[F, F[:, ::-1]+n, np.c_[r[:-1], r[1:], r[1:]+n], np.c_[r[:-1], r[1:]+n, r[:-1]+n]]; return np.r_[A, B], F, np.r_[Q.ravel(), Q.ravel()], np.r_[ray.ravel(), ray.ravel()] if fine else None
    V, F, q, r = strip(420, 14, True); m = Mat('fin'); c = m.mix(m.attr('ray'), m.mix(m.attr('edge'), (.030, .030, .020), (.18, .060, .016)), m.mix(m.attr('edge'), (.10, .085, .045), (.46, .19, .05))); m.set(color=m.mix(.6, c, m.ramp(m.noise(6, 4), [(.3, .5), (.7, 1.3)]), 'MULTIPLY'), rough=.35); o = obj('fin', V, F, m.m, attrs=dict(edge=q, ray=r)); V, F, *_ = strip(26, 2, False); put(o, obj('lowfin', V, F), rough=.3, ext=.05, only=[b for b in bones if b[0] == 't' or b == 'chest'], soft=.55)
def build(): body(); jaw(); fin()
X = lambda d: about((1, 0, 0), d); Y = lambda d: about((0, 1, 0), d); Z = lambda d: about((0, 0, 1), d)
def along(P, L):
    """Places at the lengths L along a curve through P; past its end it goes straight on."""
    C = spline(P, 160); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; e = unit(C[-1]-C[-4]); return [np.array([np.interp(l, s, C[:, i]) for i in range(3)])+e*max(0, l-s[-1]) for l in L]
def line(front, back, roll=lambda s: 0., jaw=8, hands=None, nod=0, flat=None):
    """front, back: points from the shoulders to the snout and to the tail. roll: how far it lies on its side, along its length (-1 tail .. 1 head). hands: where the two wrists are."""
    F = along(front, [f-FRONT[0] for f in FRONT]); B = along(back, [BACK[0]-b for b in BACK]); M = {}
    def bone(b, p, q, d0, s): d = unit(q-p); u = about(d*(1 if d0 > 0 else -1), roll(s))@unit(V3(0, 1, 0)-d*d[1]+1e-6) if abs(d[1]) < .97 else about(d, roll(s))@unit(np.cross(V3(1, 0, 0), d)*(1 if d0 > 0 else -1)); R = onto((0, 0, d0), d, V3(0, 1, 0), u); M[b] = T4(p)@R4(R)@T4(-rig.at(b))
    for i, b in enumerate(('chest', 'neck0', 'neck1', 'head')): bone(b, F[i], F[i+1], 1, i/3)
    for i in range(8): bone(f't{i}', B[i], B[i+1], -1, -(i+1)/8)
    M['head'] = M['head']@R4(X(nod), rig.at('head')); t = dict(M); P = rig.pose(t); P[rig.i['jaw']] = P[rig.i['head']]@R4(X(jaw), rig.at('jaw'))
    for s, n, h in zip((1, -1), 'LR', hands or (None, None)):
        h = V3(s*1.12, .15, .55) if h is None else h; R = Y(s*8) if flat is None else flat; rig.limb(P, 'arm'+n, 'fore'+n, h, V3(s*.8, 1., -.35), 'hand'+n, flat=R)
    return P
def tail(a, amp=1., low=.34, y0=.70, lift=0., x0=0.):
    """It lies on the ground behind the shoulders, and waves run down it."""
    s = np.linspace(0, 1, 15); A = amp*(.05+.62*s**1.2); return [V3(x0*(1-q)+k*np.sin(a-q*6.6), low*(.74+.26*(1-q))+(y0-low)*max(0, 1-q*3.2)**1.5+lift*max(0, q-.45)**1.5*3, .2-q*4.5) for q, k in zip(s, A)]
def all_clips(o):
    C = {}; neck = lambda x=0, y=0, z=0, k=1: [V3(0, .70, .2), V3(x*.25, .90+.1*y, .78), V3(x*.6, 1.28+.5*y, 1.14+.4*z), V3(x*.9, 1.52+.8*y, 1.56+.8*z), V3(x, 1.46+y, 2.20+z)]
    C['idle'] = dict(frames=[line(neck(.14*np.sin(a), .05*np.sin(2*a), .04*np.sin(2*a+1)), tail(a, .55), jaw=6+5*np.sin(2*a)) for a in np.arange(48)/48*2*np.pi], fps=16, loop=True, speed=0)
    n = 20; stride = 1.55; duty = .6
    def hand(u, s): u = u % 1; x = s*(1.14+.04*np.sin(u*6.28)); return V3(x, .15, 1.22-stride*u/duty) if u < duty else V3(x+s*.10*np.sin((u-duty)/(1-duty)*np.pi), .15+.42*np.sin((u-duty)/(1-duty)*np.pi), 1.22-stride+stride*smooth((u-duty)/(1-duty)))
    def step(u): a = 2*np.pi*u; f = neck(-.16*np.sin(a+.5), .07*np.sin(2*a+.4), .05*np.sin(2*a)); return line([p+V3(.07*np.sin(a), .05*np.sin(2*a+1), 0)*(1-i/5) for i, p in enumerate(f)], tail(-a+1.2, 1., x0=.07*np.sin(a), y0=.70+.05*np.sin(2*a+1)), roll=lambda s: 7*np.sin(a)*(1-abs(s)), jaw=7+4*np.sin(a), hands=(hand(u, 1), hand(u+.5, -1)))
    C['walk'] = dict(frames=[step(i/n) for i in range(n)], fps=20, loop=True, speed=stride/duty/(n/20))
    def cast(t): # it draws itself together, the charge climbs up its flanks, and it throws its head forward
        k = keys([[0, 0], [.9, 1], [1.24, 1.06], [1.36, -.9], [1.6, -.7], [2., 0]], t); q = .020*np.sin(t*57)*smooth(t/.9)*(t < 1.3); up = max(k, 0); on = max(-k, 0); f = [V3(0, .70+.18*up-.05*on, .2), V3(q, .94+.26*up-.04*on, .74-.06*up+.10*on), V3(2*q, 1.32+.42*up-.08*on, 1.08-.22*up+.26*on), V3(q, 1.56+.52*up-.14*on, 1.50-.30*up+.36*on), V3(-q, 1.48+.40*up-.20*on, 2.16-.28*up+.50*on)]; return line(f, tail(.6+t*1.5, .55+.35*up, y0=.70+.18*up-.05*on, lift=.30*up), jaw=6+10*up+44*on, nod=-6*up-12*on, hands=(V3(1.16, .15, .82), V3(-1.16, .15, .60)))
    C['cast'] = dict(frames=[cast(i/20) for i in range(41)], fps=20)
    def bite(t, s): k = keys([[0, 0], [.28, 1], [.5, -1], [.66, -.8], [1, 0]], t); up = max(k, 0); on = max(-k, 0); return line([V3(0, .70, .2), V3(s*.12*up, .94+.16*up-.10*on, .74-.06*up+.10*on), V3(s*.30*up, 1.30+.26*up-.30*on, 1.08-.24*up+.28*on), V3(s*.36*up-s*.1*on, 1.52+.26*up-.46*on, 1.5-.34*up+.50*on), V3(s*.3*up-s*.2*on, 1.44+.26*up-.62*on, 2.14-.34*up+.72*on)], tail(1+t*2, .6), jaw=keys([[0, 6], [.3, 30], [.46, 46], [.54, 0], [.7, 2], [1, 6]], t), hands=(V3(1.14, .15, .9), V3(-1.14, .15, .7)), nod=-12*up+6*on)
    C['attack'] = dict(frames=[bite(i/23, 1) for i in range(24)], fps=20); C['attack2'] = dict(frames=[bite(i/23, -1) for i in range(24)], fps=20)
    def die(t, s): # it rears up once more, and the cramps let go of it slowly
        up = keys([[0, 0], [.34, 1], [.95, -.1], [3, 0]], t); d = smooth((t-.35)/.75); w = np.exp(-max(0, t-.9)*1.5)*(t > .5)*np.sin(t*21); b = np.exp(-max(0, t-.95)*5)*np.sin(max(0, t-.95)*16)*.10; lie = lambda y, l: y*(1-d)+l*d+.55*up*(y > .8)
        f = [V3(0, lie(.70, .44)+.1*up, .2), V3(s*.20*d+.05*w, lie(.92, .40)+max(0, b), .82), V3(s*.52*d+.10*w, lie(1.32, .33)+max(0, b), 1.14), V3(s*.86*d+.13*w, lie(1.54, .28)+max(0, b)*.6, 1.52-.12*d), V3(s*1.34*d+.10*w, lie(1.46, .22), 2.1-.34*d)]
        bk = [V3(p[0]*(1-.3*d)+s*.9*d*np.sin(q*4.2)*q+.16*w*q*np.sin(q*9), p[1]*(1-.18*d), p[2]*(1-.05*d)) for q, p in zip(np.linspace(0, 1, 15), tail(.8+min(t, 1)*2, .7+.5*up, y0=lie(.70, .44)))]
        return line(f, bk, roll=lambda q: s*d*(72+14*q)+3*w, jaw=8+30*max(up, 0)+17*d+4*w, hands=(V3(.95-.25*d*(s < 0), .15+.35*max(up, 0)+(.55*d if s < 0 else -.03*d), .7+.25*d), V3(-.95+.25*d*(s > 0), .15+.35*max(up, 0)+(.55*d if s > 0 else -.03*d), .7+.25*d)), flat=about((0, 0, 1), s*-30*d)@X(20*d))
    C['die'] = dict(frames=[die(i/20, 1) for i in range(52)], fps=20); C['die2'] = dict(frames=[die(i/20, -1) for i in range(52)], fps=20)
    grounded(o, {k: C[k] for k in ('die', 'die2')}, np.ones(len(o['pos']), bool), H)
    for k in ('die', 'die2'): rest(o, C[k])
    # over the sea wall: the line lies over it, and the wall is where js/sim/wall.js says it is while the body goes its way there
    PATH = [[0, -1.3, 0], [.18, -.98, .14], [.38, -.82, .74], [.52, -.46, 1.2], [.6, 0, 1.27], [.68, .46, 1.2], [.82, .82, .66], [.94, 1.04, .1], [1, 1.35, 0]]; N = 28
    def climb(p):
        u = np.interp(p, [q[0] for q in PATH], [q[1] for q in PATH]); h = np.interp(p, [q[0] for q in PATH], [q[2] for q in PATH]); hump = lambda z, r: (1.22+r)*smooth((1.25-abs(u+z))/.75); f = neck(0, -.25*np.sin(p*np.pi), .1); k = np.sin(p*np.pi); fy = [max(q[1]+h*.0, hump(q[2], .42)) for q in f]; F = [V3(q[0], y-h, q[2]) for q, y in zip(f, fy)]; B = [V3(q[0], max(q[1], hump(q[2], .36+.1*(i < 3)))-h, q[2]) for i, q in enumerate(tail(p*5, .5))]; B[0] = F[0]
        hz = lambda a: V3(0, hump(a, .10)+.10*(hump(a, .1) < .3)-h, a); L = hz(keys([[0, .95], [.3, .9], [.55, .0], [.8, .9], [1, 1.1]], p)); R_ = hz(keys([[0, .6], [.2, .9], [.45, .2], [.7, .7], [1, .6]], p)); return line(F, B, jaw=10+8*k, hands=(L+V3(1.05, 0, 0), R_+V3(-1.05, 0, 0)))
    C['climb'] = dict(frames=[climb(i/(N-1)) for i in range(N)], fps=20); return C
if __name__ == '__main__':
    kept = WORK+'/eel.pkl'
    if 'bake' in sys.argv or not os.path.exists(kept): reset(8, 64, 64); build(); pickle.dump(skinned(bake(parts, 1280, 'eel', ao=.55), parts, rig), open(kept, 'wb'))
    o = pickle.load(open(kept, 'rb')); o['mat'][:, 2] = 0; C = all_clips(o); write('eel', o, rig, C, [None, 2400, 760], H) # no tint of its own: the game keeps the charge in that number
    for a in sys.argv[1:]:
        if a == 'bake': continue
        k, *fr = a.split(','); reset(8, 64, 64); view(o, 'eel', [C[k]['frames'][int(f)] for f in fr], f'{WORK}/e-{k}.jpg', turn=[50]*len(fr), size=(1500, 400), step=5.6, fov=44, eye=(0, -19, 5), aim=(0, 0, .9), samples=10)
