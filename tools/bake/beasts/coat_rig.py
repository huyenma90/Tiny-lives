"""The White Coat for the game: the same man-mosquito as in the design, standing, with a skeleton."""
from rig import *
from coat_body import skinmat, sac as sacmat, cloth
from fur import hair
H = 2.12; b = lambda p: (p[0], -p[2], p[1]); BB = lambda P: [b(p) for p in P]; mir = lambda p: (-p[0], p[1], p[2])
bones = {'pelvis': (None, (0, 1.06, -.03), (0, 1.20, -.07), .15), 'belly': ('pelvis', (0, 1.20, -.07), (0, 1.42, -.10), .14), 'chest': ('belly', (0, 1.42, -.10), (0, 1.66, 0), .17), 'neck': ('chest', (0, 1.70, .05), (0, 1.80, .17), .075), 'head': ('neck', (0, 1.82, .18), (0, 1.90, .30), .14), 'needle': ('head', (0, 1.83, .40), (0, 1.36, .86), .0),
  'sac1': ('pelvis', (0, 1.27, -.20), (0, 1.47, -.52), .15), 'sac2': ('sac1', (0, 1.47, -.52), (0, 1.42, -.98), .24), 'sac3': ('sac2', (0, 1.42, -.98), (0, .92, -1.42), .15)}
ARM = [(.215, 1.655, .0), (.43, 1.27, -.10), (.55, .88, .08), (.60, .62, .17)]; LEG = [(.115, 1.02, -.02), (.145, .56, .05), (.15, .10, -.05), (.17, .035, .17)]
for s, q in (('L', 1), ('R', -1)):
    m = (lambda p: p) if q > 0 else mir; A = [m(p) for p in ARM]; L = [m(p) for p in LEG]
    bones |= {'arm'+s: ('chest', A[0], A[1], .085), 'fore'+s: ('arm'+s, A[1], A[2], .065), 'hand'+s: ('fore'+s, A[2], A[3], .07), 'thigh'+s: ('pelvis', L[0], L[1], .12), 'shin'+s: ('thigh'+s, L[1], L[2], .085), 'foot'+s: ('shin'+s, L[2], L[3], .08)}
    bones |= {'skF'+s: ('pelvis', m((.16, 1.06, .12)), m((.20, .45, .22)), 0), 'skB'+s: ('pelvis', m((.18, 1.06, -.16)), m((.26, .45, -.34)), 0)}
rig = Rig(bones); parts = []
def add(hi, lo_n, **k): parts.append(dict(hi=hi, lo=copy(hi, lo_n, 'low_'+hi.name), **k))
def build():
    c = Clay(); k = .05; B = lambda n: (b(bones[n][1]), b(bones[n][2]))
    c.chain(BB([(0, 1.00, -.02), (0, 1.14, -.06), (0, 1.34, -.11), (0, 1.52, -.07), (0, 1.66, 0)]), [.135, .145, .115, .155, .15], k); c.ball(b((0, 1.53, -.02)), (.19, .17, .20), .08); c.cone(b((.05, 1.66, 0)), b((.21, 1.655, 0)), .11, .085, k, mirror=True); c.chain(BB([(0, 1.68, .03), (0, 1.76, .13), (0, 1.83, .20)]), [.085, .060, .065], k)
    for i in range(9): y = np.interp(i, [0, 4, 8], [1.16, 1.42, 1.74]); z = np.interp(i, [0, 4, 8], [-.17, -.235, -.02]); c.ball(b((0, y, z)), .034, .05)
    for q in (1, -1):
        m = (lambda p: p) if q > 0 else mir
        c.chain(BB([m(p) for p in LEG[:3]]), [.118, .072, .050], k); c.chain(BB([m((.15, .24, -.045)), m((.15, .11, -.06))]), [.064, .062], .02); c.chain(BB([m((.15, .10, -.06)), m((.155, .068, .03)), m((.175, .042, .17))]), [.060, .056, .046], .03); c.chain(BB([m(p) for p in ARM[:3]]), [.085, .055, .036], k)
        E, W_ = np.array(m(ARM[1])), np.array(m(ARM[2])); d = unit(np.array(m(ARM[3]))-W_); sd = unit(np.cross(d, [q, 0, 0])); nr = np.cross(d, sd); c.ball(b(W_+d*.05), (.030, .058, .055), .03)
        for f in range(5): a = np.radians(-40+f*20); w = d*np.cos(a)+sd*np.sin(a); p0 = W_+d*.06; p1 = p0+w*.13; p2 = p1+w*.10-nr*.03*0+np.array([-q*.02, 0, .01]); p3 = p2+w*.10+np.array([-q*.045, 0, .02]); c.chain(BB([p0, p1, p2, p3]), [.022, .018, .014, .004], .015)
    h = np.array([0, 1.915, .255]); R = rot(-14)  # the head, thrust forward
    hb = lambda v: tuple(np.array(b(h))+R@np.array(v)); c.ball(hb((0, 0, 0)), (.108, .145, .128), .03, R=R); c.ball(hb((0, -.08, -.06)), (.07, .078, .075), .04, R=R); c.cone(hb((0, -.10, -.055)), hb((0, -.20, -.095)), .045, .026, .03)
    for q in (-1, 1): c.ball(hb((q*.055, -.095, .01)), .04, .012, cut=True)
    V, F = c.mesh(.008, .05); n = normals(V, F); V = V+n*(.006*fbm(V, 7, 4, 3))[:, None]; y = V[:, 2]; z = -V[:, 1]; rib = np.clip((y-1.22)/.1, 0, 1)*np.clip((1.62-y)/.1, 0, 1)*(np.abs(V[:, 0]) < .2); V = V-n*(rib*.014*(.5+.5*np.sin((y*1.1-z*.3)*70)))[:, None]
    P = G(V); leg = np.zeros(len(V))
    for q in ('L', 'R'):
        for u in ('thigh', 'shin', 'foot'): a_, b_ = rig.at(u+q), rig.end(u+q); t = np.clip((P-a_)@(b_-a_)/((b_-a_)@(b_-a_)), 0, 1); leg = np.maximum(leg, np.clip(1.7-np.linalg.norm(P-a_-t[:, None]*(b_-a_), axis=1)/.11, 0, 1))
    leg = np.maximum(leg*(y < 1.15), (y < .22)*1.); leg = np.maximum(leg, np.clip((1.12-y)/.1, 0, 1)*(np.abs(V[:, 0]) < .32)); fold = np.exp(-((y-.56)/.10)**2)+np.exp(-((y-.33)/.09)**2)*1.2+.5*np.exp(-((y-.98)/.08)**2); wr = np.sin(y*88+6*fbm(V*[1, 1, .3], 3, 2, 2)+V[:, 0]*14)*fold; V = V+n*(leg*(y > .25)*(.012+.014*fbm(V*[1, 1, .6], 7, 3, 6)+.007*wr))[:, None]; body = obj('coatman', V, F, skinmat(), attrs=dict(leg=leg)); add(body, 3600, rough=.55, ext=.02, only=[x for x in rig.n if not x.startswith(('sac', 'sk', 'needle'))])
    # needle, feelers, goggles, strap
    st = Mat('needle'); st.set(color=st.mix(st.noise(20, 4), (.05, .045, .04), (.24, .22, .19)), rough=.25, metal=.0); a = np.array(b(bones['needle'][1])); tip = np.array(b(bones['needle'][2])); C = spline([a+[0, .05, .02], a*.5+tip*.5+[0, -.03, .035], tip], 40); V, F, _ = tube(C, np.interp(np.linspace(0, 1, 40), [0, .12, .5, 1], [.032, .022, .015, .004]), 12); P = [(V, F)]
    for q in (-1, 1): P.append(tube(spline([a+[q*.018, 0, 0], a*.5+tip*.5+[q*.05, -.05, .06], tip*.85+a*.15+[q*.035, -.03, .03]], 30), np.linspace(.011, .003, 30), 6)[:2])
    V, F = join(P); add(obj('needle_', V, F, st.m), 260, bone='needle', rough=.3, metal=.55, ext=.01, big=1.5); V0 = V
    fe = []
    for q in (-1, 1): # feathered feelers as two-sided ribbons: a plume cut out of a strip
        C = spline([hb((q*.05, -.06, .11)), hb((q*.14, -.16, .28)), hb((q*.22, -.34, .34)), hb((q*.27, -.52, .27))], 16); T = np.gradient(C, axis=0); S_ = np.cross(T, [0, 0, 1.]); S_ /= np.linalg.norm(S_, axis=1, keepdims=True); w = (.012+.055*np.sin(np.pi*np.linspace(.02, .98, 16))**.7)[:, None]; V = np.vstack([C-S_*w+[0, 0, .012], C, C+S_*w+[0, 0, .012]]); i = np.arange(15); F = np.r_[np.c_[i, i+1, i+17, i+16], np.c_[i+16, i+17, i+33, i+32]]; F = np.r_[F[:, :3], F[:, [0, 2, 3]]]; fe.append((V, F, np.r_[-np.ones(16), np.zeros(16), np.ones(16)], np.tile(np.linspace(0, 1, 16), 3)))
    fm = Mat('plume'); ac = fm.attr('ac'); al = fm.attr('al'); w_ = fm.math('ABSOLUTE', ac); comb = fm.math('GREATER_THAN', fm.math('SINE', fm.math('MULTIPLY', fm.math('SUBTRACT', al, fm.math('MULTIPLY', w_, .05)), 210.)), .1); keep = fm.math('MAXIMUM', comb, fm.math('LESS_THAN', w_, .16)); fm.set(color=(.055, .05, .042), rough=.5, alpha=keep); V, F = join(fe); add(obj('feelers', V, F, fm.m, attrs=dict(ac=np.r_[fe[0][2], fe[1][2]], al=np.r_[fe[0][3], fe[1][3]])), 999, bone='head', rough=.5, ext=.004, big=1.3)
    g = Mat('glass'); g.set(color=(.45, .95, .16), rough=.1); br = Mat('brass'); br.set(color=(.20, .13, .06), rough=.35)
    for q in (-1, 1):
        o = np.array(hb((q*.056, -.118, .012))); Z = R@rot(0, 0, q*24)@np.array([0, -1., 0]); X = np.cross([0, 0, 1], Z); X /= np.linalg.norm(X); Y = np.cross(Z, X)
        for prof, mt, nm, kw in (([(0, .020), (.030, .014), (.040, 0)], g.m, 'lens', dict(rough=.12)), ([(.039, -.03), (.052, -.03), (.054, .006), (.048, .014), (.040, .010), (.038, -.004)], br.m, 'rim', dict(rough=.35, metal=.6))): V, F = lathe(prof, 20); V, F = stamp(V, F, o[None], X[None], Y[None], Z[None], 1.); add(obj(nm, V, F, mt), 90 if nm == 'lens' else 130, bone='head', ext=.01, big=1.8, **kw)
    a = np.linspace(0, 2*np.pi, 48); C = np.array(b(h))+np.stack([np.sin(a)*.113, -np.cos(a)*.150, np.full(48, .014)], 1)@R.T; lt = Mat('strap'); lt.set(color=(.03, .018, .01), rough=.5); V, F, _ = tube(C, .012, 6); add(obj('strap_', V, F, lt.m), 120, bone='head', rough=.5, ext=.01)
    cl = cloth('capcloth', .6); hc = lambda v: hb(v)
    c2 = Clay(); c2.ball(hc((0, .012, .035)), (.122, .158, .118), .01, R=R); c2.ball(hc((0, -.03, -.10)), (.3, .30, .105), .02, cut=True, R=R); V, F = c2.mesh(.01); V = V+normals(V, F)*(.007*fbm(V, 14, 3, 8))[:, None]; add(obj('cap', V, F, cl, attrs=dict(hem=np.full(len(V), .62), blood=np.full(len(V), .25))), 300, bone='head', rough=.9, big=1.3)
    c3 = Clay(); c3.ball(hc((0, -.085, -.065)), (.088, .088, .082), .01, R=R); c3.ball(hc((0, .06, 0)), (.2, .11, .2), .01, cut=True, R=R); c3.ball(hc((0, -.2, .045)), (.2, .2, .065), .01, cut=True, R=R); V, F = c3.mesh(.008); V = V+normals(V, F)*(.006*fbm(V, 18, 3, 4))[:, None]; add(obj('mask', V, F, cl, attrs=dict(hem=np.zeros(len(V)), blood=np.full(len(V), .9))), 220, bone='head', rough=.85, big=1.3)
    # the sac
    C = spline(BB([(0, 1.25, -.14), (0, 1.47, -.50), (0, 1.50, -.90), (0, 1.22, -1.30), (0, .78, -1.50)]), 220); t = np.linspace(0, 1, 220); r = np.interp(t, [0, .10, .35, .65, .9, 1], [.06, .11, .23, .235, .11, .015]); ph = (t*8.5) % 1; ring = np.exp(-((ph-.5)/.16)**2); r = r*(1-.13*ring); V, F, at = tube(C, r, 64, squash=1.06); rg = np.interp(at[:, 0], t, ring); V = V+normals(V, F)*(.012*fbm(V, 5, 3, 5))[:, None]; sm = Mat('sacg'); s_ = sm.attr('ring'); n_ = sm.noise(4, 5, .6); cc = sm.mix(sm.span(n_, .36, .66), (.10, .085, .02), (.46, .50, .05)); cc = sm.mix(s_, cc, (.016, .011, .008)); sm.set(color=cc, rough=.24, normal=sm.bump(sm.noise(14, 3), .2, .02)); S_ = obj('sac_', V, F, sm.m, attrs=dict(ring=rg**.8)); add(S_, 900, rough=.28, ext=.02, only=['sac1', 'sac2', 'sac3'], soft=.6)
    coat(body, S_)
def coat(body, S_):
    nu, nv = (88, 96); v = np.linspace(0, 1, nv); a = np.pi+np.linspace(-np.pi*.95, np.pi*.95, nu); ks = [0, .10, .26, .46, 1] # open down the front
    cz = np.interp(v, ks, [.045, .0, -.06, -.06, -.10]); cy = np.interp(v, ks, [1.79, 1.72, 1.46, 1.10, .28]); rb = np.interp(v, ks, [.10, .17, .235, .24, .42]); rs = np.interp(v, ks, [.105, .26, .28, .27, .46]); rf = np.interp(v, ks, [.11, .17, .22, .22, .34]); tilt = np.radians(np.interp(v, [0, .2, .4], [38, 24, 0])); A, W = np.meshgrid(a, np.arange(nv)); x = np.cos(A); y = np.sin(A); lz = np.where(x > 0, rf[W], rb[W])*x; lx = rs[W]*y; f = .05*v[W]*np.sin(A*9+2*np.sin(A*2)); lz *= 1+f; lx *= 1+f
    P = np.stack([lx, cy[W]-lz*np.sin(tilt[W]), cz[W]+lz*np.cos(tilt[W])], -1).reshape(-1, 3); i = np.arange((nv-1)*nu).reshape(nv-1, nu)[:, :-1].ravel(); Q = np.c_[i, i+1, i+nu+1, i+nu]; hem = np.repeat(v, nu).copy(); back = np.exp(-(((A-np.pi)/.30)**2).ravel())*(hem > .30); hem = np.maximum(hem, back*1.25) # torn open where the sac comes out
    L = [(np.array(BB(P)), Q, hem, 0, None)]
    for s, q in (('L', 1), ('R', -1)):
        m = (lambda p: p) if q > 0 else mir; C = spline([np.array(b(m(p))) for p in [(.09, 1.70, .01), (.20, 1.665, 0), ARM[1], tuple(np.array(ARM[1])*.3+np.array(ARM[2])*.7)]], 60); r = np.interp(np.linspace(0, 1, 60), [0, .2, .5, 1], [.13, .118, .095, .11]); T, Sd, N = frames(C); aa = np.linspace(0, 2*np.pi, 40, endpoint=False); V = (C[:, None]+r[:, None, None]*(Sd[:, None]*np.cos(aa)[None, :, None]+N[:, None]*np.sin(aa)[None, :, None])).reshape(-1, 3); i = np.arange(59)[:, None]*40; j = np.arange(40)[None]; kk = (j+1) % 40; L.append((V, np.c_[(i+j).ravel(), (i+kk).ravel(), (i+40+kk).ravel(), (i+40+j).ravel()], np.repeat(np.linspace(0, .97, 60)**2, 40), 1, s))
    m = cloth('linen', 1.25); C_ = []; sc = bpy.context.scene
    for V, F, hm, sl, s in L:
        y = V[:, 2]; bl = np.clip(1-np.abs(y-(1.20 if not sl else .95))/.55, 0, 1)*np.clip(.75-V[:, 1]*1.6, 0, 1)*1.25; o = obj('cloth'+(s or '0'), V, F, m, attrs=dict(hem=hm, blood=bl)); pin = (V[:, 2] > 1.70) if not sl else (hm < .06); g = o.vertex_groups.new(name='pin'); g.add([int(i) for i in np.where(pin)[0]], 1., 'REPLACE'); c = o.modifiers.new('cloth', 'CLOTH'); t = c.settings; t.quality = 6; t.mass = .25; t.tension_stiffness = 12; t.compression_stiffness = 12; t.bending_stiffness = .35; t.vertex_group_mass = 'pin'; c.collision_settings.distance_min = .008; c.collision_settings.use_self_collision = False; c.point_cache.frame_end = 34; C_.append((o, sl, s))
    col = []
    for src, n in ((body, 6000), (S_, 1500)): d = copy(src, n, 'col_'+src.name); d.modifiers.new('col', 'COLLISION'); d.collision.thickness_outer = .02; d.hide_render = True; col.append(d)
    sc.frame_start = 1; sc.frame_end = 34
    for f in range(1, 27): sc.frame_set(f)
    for o, sl, s in C_: e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); nm = D.meshes.new_from_object(e); o.modifiers.clear(); o.data = nm; nm.polygons.foreach_set('use_smooth', np.ones(len(nm.polygons), bool)); q = o.modifiers.new('s', 'SMOOTH'); q.iterations = 2
    for d in col: D.objects.remove(d)
    sc.frame_set(1)
    for o, sl, s in C_: add(o, 1500 if not sl else 420, rough=.9, ext=.012, w=skirt if not sl else None, only=None if not sl else ['chest', 'arm'+s, 'fore'+s], soft=.4)
def skirt(P):
    """Above the belt the coat goes with the back, below it with the four corners of its hem."""
    si, sw = rig.weights(P, ['pelvis', 'belly', 'chest', 'armL', 'armR'], .5); n = len(P); W = np.zeros((n, len(rig.n))); np.add.at(W, (np.arange(n)[:, None], si), sw); k = smooth((1.10-P[:, 1])/.35)[:, None]; x = smooth(P[:, 0]/.24+.5); z = smooth((P[:, 2]+.04)/.26+.5); W *= 1-k
    for nm, w in (('skFL', x*z), ('skFR', (1-x)*z), ('skBL', x*(1-z)), ('skBR', (1-x)*(1-z))): W[:, rig.i[nm]] += k[:, 0]*w
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); return o, w/w.sum(1, keepdims=True)
