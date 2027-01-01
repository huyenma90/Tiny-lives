"""The White Coat: what became of the men who did the injecting. It looks towards +x, kneeling over a fallen soldier."""
from stage import *
SAC = []; S = 1.22 # a head taller than a man
def skinmat():
    m = Mat('pale'); a = m.noise(3, 6, .6); c = m.ramp(a, [(.3, (.085, .085, .075)), (.55, (.20, .195, .165)), (.75, (.33, .31, .26))]); v = m.voro(5, feature='DISTANCE_TO_EDGE', vec=m.mix(.12, m.obj(), m.noise(4, 3, col=True))); c = m.mix(m.math('MULTIPLY', m.span(v, .045, .0), .28), c, (.13, .08, .11)); c = m.mix(.8, c, m.ramp(m.point(), [(.44, .15), (.5, .85), (.57, 1.5)]), 'MULTIPLY'); lg = m.math('GREATER_THAN', m.math('ADD', m.attr('leg'), m.math('MULTIPLY', m.math('SUBTRACT', m.noise(5, 5, .65), .5), .55)), .5); c = m.mix(lg, c, m.mix(m.noise(6, 6, .7), (.018, .018, .02), (.065, .062, .06))); m.set(color=c, rough=m.math('ADD', .5, m.math('MULTIPLY', lg, .4)), coat=.08, coatr=.3, normal=m.bump(m.math('ADD', m.noise(40, 3), m.math('MULTIPLY', m.voro(30), .5)), .25, .01)); m.sss(.2, (1, .35, .2), .03); return m.m
def sac():
    m = Mat('sac'); s = m.attr('ring'); c = m.mix(s, (.075, .060, .022), (.014, .010, .008)); f = m.new('LayerWeight'); f.inputs[0].default_value = .35; core = m.math('SUBTRACT', 1., f.outputs[1]); g = m.math('MULTIPLY', m.math('MULTIPLY', core, m.math('SUBTRACT', 1., m.math('MULTIPLY', s, .93))), m.ramp(m.noise(4, 5, .6), [(.40, .05), (.66, 1.5)])); m.set(color=c, rough=.24, coat=.8, coatr=.05, emit=(.55, .66, .06), power=m.math('MULTIPLY', g, .26), normal=m.bump(m.noise(14, 3), .2, .02)); m.sss(.3, (.6, 1, .2), .08); return m.m
def cloth(name='linen', dirt=1.):
    m = Mat(name); hem = m.attr('hem'); a = m.noise(2.2, 7, .65); b = m.noise(7, 6, .7); c = m.mix(a, (.60, .61, .60), (.84, .85, .84)); d = m.math('MULTIPLY', m.span(m.math('ADD', hem, m.math('MULTIPLY', a, .5)), .75, 1.25), .9*dirt); c = m.mix(d, c, (.11, .085, .06)); bl = m.math('MULTIPLY', m.span(m.math('ADD', m.noise(1.9, 6, .6), m.math('MULTIPLY', m.attr('blood'), .30)), .645, .74), .93); c = m.mix(bl, c, m.mix(b, (.055, .004, .004), (.16, .012, .010)))
    w = m.new('TexWave'); w.inputs['Scale'].default_value = 60; h = m.math('ADD', m.noise(90, 2), m.math('MULTIPLY', b, .8)); al = m.math('SUBTRACT', 1., m.span(m.math('ADD', m.math('MULTIPLY', hem, .55), m.math('MULTIPLY', m.noise(3.4, 5, .6), .62)), .80, .81)); m.set(color=c, rough=m.math('SUBTRACT', .9, m.math('MULTIPLY', bl, .45)), sheen=.15, alpha=al, normal=m.bump(h, .3, .01)); return m.m
def build(hi=True, sim=True):
    c = Clay(); k = .05
    c.chain([(-.36, 0, .86), (-.38, 0, 1.18), (-.16, 0, 1.55), (.16, 0, 1.74)], [.145, .115, .155, .165], k); c.ball((.06, 0, 1.58), (.24, .19, .17), .08, R=rot(0, 38)); c.chain([(.24, 0, 1.78), (.46, 0, 1.74), (.66, 0, 1.64)], [.085, .062, .07], k)
    for i in range(9): x = np.interp(i, [0, 3, 6, 8], [-.44, -.42, -.18, .22]); z = np.interp(i, [0, 3, 6, 8], [.95, 1.22, 1.70, 1.92]); c.ball((x-.05, 0, z), .035, .05) # the knuckles of its spine
    c.chain([(-.34, -.10, .86), (.06, -.20, .17)], [.115, .075], k); c.chain([(.06, -.20, .15), (-.30, -.21, .09), (-.62, -.22, .08)], [.07, .06, .04], k); c.chain([(-.34, .10, .86), (.34, .22, 1.02)], [.12, .08], k); c.chain([(.34, .22, 1.02), (.27, .23, .55), (.22, .23, .09)], [.075, .065, .045], k); c.chain([(.2, .23, .06), (.44, .25, .035)], [.05, .03], k)
    for q, E, H in ((-1, (.56, -.40, 1.26), (1.02, -.17, .47)), (1, (.60, .40, 1.34), (1.30, .16, .40))):
        E, H = np.array(E), np.array(H); c.chain([(.16, q*.20, 1.74), E], [.085, .05], k); c.chain([E, E*.5+H*.5, H], [.052, .045, .033], .03); d = (H-E)/np.linalg.norm(H-E); n = np.cross(d, [0, 1, 0]); c.ball(tuple(H+d*.05), (.055, .06, .035), .03)
        for f in range(5): a = np.radians(-38+f*19); b = H+d*.06; w = d*np.cos(a)+np.array([0, 1, 0])*np.sin(a); p1 = b+w*.13; p2 = p1+w*.09+np.array([0, 0, -.06]); p3 = p2+w*.04+np.array([0, 0, -.09]); c.chain([b, p1, p2, p3], [.020, .017, .014, .005], .015)
    # the head, bent down over the man
    h = np.array([.76, 0, 1.575]); R = rot(0, 42); c.ball(tuple(h), (.145, .108, .125), .03, R=R); c.ball(tuple(h+R@[.08, 0, -.06]), (.075, .07, .075), .04, R=R); c.cone(tuple(h+R@[.10, 0, -.055]), tuple(h+R@[.20, 0, -.085]), .045, .026, .03)
    for q in (-1, 1): c.ball(tuple(h+R@[.095, q*.055, .01]), .04, .012, cut=True)
    V, F = c.mesh(.008 if hi else .014, .05); n = normals(V, F); V = V+n*(.006*fbm(V, 7, 4, 3))[:, None]; rib = np.clip(1-np.abs(V[:, 0]+.02)/.3, 0, 1)*np.clip((V[:, 2]-1.1)/.2, 0, 1); V = V-n*(rib*.014*(.5+.5*np.sin((V[:, 0]*.5+V[:, 2])*70)))[:, None]; leg = np.zeros(len(V))
    for a, b in (((-.36, -.02, .95), (-.34, -.10, .86)), ((-.34, -.10, .86), (.06, -.20, .17)), ((.06, -.20, .15), (-.30, -.21, .09)), ((-.34, .10, .86), (.34, .22, 1.02)), ((.34, .22, 1.02), (.27, .23, .45)), ((.17, .23, .05), (.48, .25, .03)), ((-.48, -.22, .08), (-.68, -.22, .08))):
        a, b = np.array(a), np.array(b); u = np.clip((V-a)@(b-a)/((b-a)@(b-a)), 0, 1); leg = np.maximum(leg, np.clip(1.6-np.linalg.norm(V-a-u[:, None]*(b-a), axis=1)/.11, 0, 1))
    V = V+n*(leg*(.012+.012*fbm(V*[1, 1, .6], 9, 3, 6)))[:, None]; body = obj('coatman', V*S, F, skinmat(), attrs=dict(leg=leg))
    # the needle it was given instead of a mouth, and two thin feelers
    st = Mat('needle'); st.set(color=st.mix(st.noise(20, 4), (.05, .045, .04), (.22, .20, .18)), rough=.25, metal=.7, coat=.4); a = h+R@[.19, 0, -.08]; tip = np.array([1.40, 0, .345]); C = spline([a, a*.55+tip*.45+[.03, 0, .05], tip], 40); V, F, _ = tube(C, np.interp(np.linspace(0, 1, 40), [0, .12, .5, 1], [.027, .019, .013, .004]), 12); P = [(V, F)]
    for q in (-1, 1): C2 = spline([a+[0, q*.018, 0], a*.5+tip*.5+[.0, q*.05, .09], tip*.85+a*.15+[0, q*.035, .03]], 30); P.append(tube(C2, np.linspace(.010, .002, 30), 6)[:2])
    V, F = join(P); obj('needle', V*S, F, st.m)
    for q in (-1, 1):
        C = spline([h+R@[.06, q*.05, .11], h+R@[.16, q*.14, .26], h+R@[.34, q*.22, .30], h+R@[.50, q*.26, .22]], 40); P = [tube(C, np.linspace(.007, .002, 40), 5)[:2]]
        for i in range(4, 39): 
            for s in (-1, 1): l = .09*np.sin(np.pi*i/42)**.7; P.append(tube([C[i], C[i]+np.array([.35*l, s*l*.75, .5*l*s])], [.0022, .0008], 3)[:2])
        V, F = join(P); obj('feeler', V*S, F, st.m)
    # goggles
    g = Mat('glass'); g.set(color=(.02, .03, .015), rough=.04, coat=1, emit=(.5, 1., .18), power=1.6); b = Mat('brass'); b.set(color=(.20, .13, .06), rough=.35, metal=.9)
    for q in (-1, 1):
        o = h+R@np.array([.118, q*.056, .012]); Z = R@rot(0, 90)@rot(q*-24, 0)@np.array([0, 0, 1.]); X = np.cross([0, 1, 0], Z); X /= np.linalg.norm(X); Y = np.cross(Z, X); V, F = lathe([(0, .020), (.030, .014), (.040, 0)], 28); V, F = stamp(V, F, o[None], X[None], Y[None], Z[None], 1.); obj('lens', V*S, F, g.m); V, F = lathe([(.039, -.03), (.052, -.03), (.054, .006), (.048, .014), (.040, .010), (.038, -.004)], 28); V, F = stamp(V, F, o[None], X[None], Y[None], Z[None], 1.); obj('rim', V*S, F, b.m)
    lt = Mat('strap'); lt.set(color=(.03, .018, .01), rough=.5); a = np.linspace(0, 2*np.pi, 60); C = h+np.stack([np.cos(a)*.150, np.sin(a)*.113, np.full(60, .014)], 1)@R.T; T = np.gradient(C, axis=0); V, F, _ = tube(C, .011, 6); obj('strap', V*S, F, lt.m)
    # cap and mouth cloth
    cl = cloth('capcloth', .6); c2 = Clay(); c2.ball(tuple(h+R@[-.012, 0, .035]), (.158, .122, .118), .01, R=R); c2.ball(tuple(h+R@[.03, 0, -.10]), (.30, .3, .105), .02, cut=True, R=R); V, F = c2.mesh(.01); V = V+normals(V, F)*(.007*fbm(V, 14, 3, 8))[:, None]; obj('cap', V*S, F, cl, attrs=dict(hem=np.full(len(V), .0), blood=np.full(len(V), .12)))
    c3 = Clay(); c3.ball(tuple(h+R@[.085, 0, -.065]), (.088, .088, .082), .01, R=R); c3.ball(tuple(h+R@[-.06, 0, .0]), (.11, .2, .2), .01, cut=True, R=R); c3.ball(tuple(h+R@[.2, 0, .045]), (.2, .2, .065), .01, cut=True, R=R); V, F = c3.mesh(.008); V = V+normals(V, F)*(.006*fbm(V, 18, 3, 4))[:, None]; obj('mask', V*S, F, cl, attrs=dict(hem=np.full(len(V), .0), blood=np.full(len(V), .9)))
    # what it carries behind it: a mosquito's belly, full
    C = spline([(-.40, 0, 1.12), (-.72, 0, 1.34), (-1.15, 0, 1.36), (-1.62, 0, 1.08), (-1.92, 0, .62)], 220); t = np.linspace(0, 1, 220); r = np.interp(t, [0, .10, .35, .65, .9, 1], [.05, .10, .21, .22, .10, .015]); ph = (t*8.5) % 1; ring = np.exp(-((ph-.5)/.16)**2); r = r*(1-.13*ring); V, F, at = tube(C, r, 64, squash=1.06); rg = np.interp(at[:, 0], t, ring); V = V+normals(V, F)*(.012*fbm(V, 5, 3, 5))[:, None]; SAC.append(obj('sac', V*S, F, sac(), attrs=dict(ring=rg**.8)))
    from fur import hair, fur; hair(V*S, F, 9000 if hi else 3000, lambda P: .075+0*P[:, 0], (-.5, 0, -.3), fur('bristle', (.01, .008, .006), (.10, .08, .05)), .0035, 3)
    lamp('POINT', tuple(np.array([-1.2, -.55, .9])*S), (0, 0, 0), 5, (.5, 1., .2), .25)
    coat(body, hi, sim); return body
def coat(body, hi, sim):
    """Hung on the body and left to fall."""
    nu, nv = (84, 92); v = np.linspace(0, 1, nv); a = np.pi+np.linspace(-np.pi*.95, np.pi*.95, nu) # open down the front
    cx = np.interp(v, [0, .12, .32, .55, 1], [.33, .13, -.20, -.36, -.42]); cz = np.interp(v, [0, .12, .32, .55, 1], [1.84, 1.76, 1.50, 1.10, .22]); rb = np.interp(v, [0, .12, .32, .55, 1], [.105, .20, .24, .24, .50]); rs = np.interp(v, [0, .12, .32, .55, 1], [.11, .27, .30, .36, .74]); rf = np.interp(v, [0, .12, .32, .55, 1], [.11, .18, .26, .46, .86]); tilt = np.radians(np.interp(v, [0, .2, .45, .7], [58, 50, 22, 0]))
    A, W = np.meshgrid(a, np.arange(nv)); x = np.cos(A); y = np.sin(A); lx = np.where(x > 0, rf[W], rb[W])*x; ly = rs[W]*y; f = .05*v[W]*np.sin(A*9+2*np.sin(A*2)); lx *= 1+f; ly *= 1+f; P = np.stack([cx[W]+lx*np.cos(tilt[W]), ly, cz[W]-lx*np.sin(tilt[W])], -1).reshape(-1, 3); i = np.arange((nv-1)*nu).reshape(nv-1, nu)[:, :-1].ravel(); Q = np.c_[i, i+1, i+nu+1, i+nu]; hem = np.repeat(v, nu); P[:, 2] = np.maximum(P[:, 2], .05)
    parts = [(P, Q, hem)]
    for q, E, H in ((-1, (.56, -.40, 1.26), (1.02, -.17, .47)), (1, (.60, .40, 1.34), (1.30, .16, .40))):
        E, H = np.array(E), np.array(H); C = spline([(.08, q*.17, 1.75), (.16, q*.23, 1.74), E, E*.35+H*.65], 60); r = np.interp(np.linspace(0, 1, 60), [0, .2, .5, 1], [.14, .125, .10, .115]); T, Sd, N = frames(C); aa = np.linspace(0, 2*np.pi, 40, endpoint=False); V = (C[:, None]+r[:, None, None]*(Sd[:, None]*np.cos(aa)[None, :, None]+N[:, None]*np.sin(aa)[None, :, None])).reshape(-1, 3); i = np.arange(59)[:, None]*40; j = np.arange(40)[None]; kk = (j+1) % 40; parts.append((V, np.c_[(i+j).ravel(), (i+kk).ravel(), (i+40+kk).ravel(), (i+40+j).ravel()], np.repeat(np.linspace(0, .97, 60)**2, 40)))
    m = cloth()
    for n, (V, F, hm) in enumerate(parts):
        bl = np.clip(1-np.abs(V[:, 0]-(.35 if n == 0 else .8))/.5, 0, 1); o = obj(f'coat{n}', V*S, F, m, attrs=dict(hem=hm, blood=bl))
        if sim:
            pin = (hm < .10) if n == 0 else (hm < .05); g = o.vertex_groups.new(name='pin'); g.add([int(i) for i in np.where(pin)[0]], 1., 'REPLACE'); c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 6; s.mass = .25; s.tension_stiffness = 12; s.compression_stiffness = 12; s.bending_stiffness = .35; s.vertex_group_mass = 'pin'; c.collision_settings.distance_min = .008; c.collision_settings.use_self_collision = False; c.point_cache.frame_end = 40
    if sim:
        lo = body.modifiers.new('dec', 'DECIMATE'); lo.ratio = .12 if True else 1; col = body.modifiers.new('col', 'COLLISION'); body.collision.thickness_outer = .02; q = SAC[0].modifiers.new('d', 'DECIMATE'); q.ratio = .1; SAC[0].modifiers.new('col', 'COLLISION'); SAC[0].collision.thickness_outer = .02; fl = ground(lambda P: P[:, 0]*0+.01, (8, 8), 1.); fl.hide_render = True; fl.modifiers.new('c', 'COLLISION'); sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = 40
        for f in range(1, 31): sc.frame_set(f)
        for o in [o for o in D.objects if o.name.startswith('coat') and o.name != 'coatman']: e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); nm = D.meshes.new_from_object(e); o.modifiers.clear(); o.data = nm; nm.polygons.foreach_set('use_smooth', np.ones(len(nm.polygons), bool)); q = o.modifiers.new('s', 'SMOOTH'); q.iterations = 2
        body.modifiers.clear(); SAC[0].modifiers.clear(); D.objects.remove(fl)
