"""The giant octopus."""
from stage import *
from scipy.spatial import cKDTree
CUP = lathe([(.0, .10), (.45, .12), (.62, .30), (.80, .42), (1.0, .36), (1.04, .15), (.9, -.25)], 14)
HS = 1.42; PIV = np.array([0, -.7, 2.5])
def big(p): return (np.asarray(p, float)-PIV)*HS+PIV
def helix(c, r, z0, z1, turns, a0=0, n=14): t = np.linspace(0, 1, n); a = np.radians(a0)+t*turns*2*np.pi; return [(c[0]+r*np.cos(q), c[1]+r*np.sin(q), z0+(z1-z0)*u) for q, u in zip(a, t)]
def build(arms, voxel=.055, fine=1, seed=3, head=True):
    """arms: dicts with pts, r (at the root), up, glow."""
    c = Clay()
    if head:
        c.ball((0, 1.7, 5.3), (1.75, 2.5, 2.0), .5, R=rot(38)); c.ball((0, 3.1, 6.1), (1.35, 1.5, 1.4), .8, R=rot(30)); c.ball((0, -.1, 3.9), (1.35, 1.35, 1.25), .7); c.ball((0, -.55, 2.7), (1.35, 1.15, 1.0), .6)
        c.cone((-.5, -1.0, 4.75), (-1.45, -.55, 4.62), .26, .3, .35, mirror=True); c.ball((-1.10, -.74, 4.18), (.58, .52, .54), .3, mirror=True); c.ball((-1.25, -1.28, 4.08), (.34, .36, .25), .1, cut=True, mirror=True); c.cone((-.72, -1.26, 4.42), (-1.5, -1.0, 4.34), .13, .12, .16, mirror=True); c.cone((-.86, -1.22, 3.88), (-1.5, -.98, 3.9), .08, .08, .12, mirror=True) # brows and eye sockets
        c.cone((0, -1.15, 4.9), (0, -.6, 5.9), .2, .35, .5); c.cone((-.75, -.95, 3.45), (-1.35, .0, 3.3), .3, .3, .35, mirror=True)
        c.ball((0, -1.5, 2.95), (.95, .5, .8), .4); c.ball((0, -2.05, 2.9), (.66, .85, .56), .25, cut=True); c.ball((0, -1.3, 2.8), (.45, .9, .4), .2, cut=True) # the maw
        c.cone((1.25, .2, 3.1), (1.75, -.5, 2.85), .36, .24, .3); c.cone((1.65, -.35, 2.9), (1.95, -.85, 2.8), .15, .17, .05, cut=True) # the siphon
        for q in c.g: # the head was drawn small: blow it up about the crown
            q[2:5] = list(big(np.array(q[2:5]))); q[1] *= HS
            if q[0] < 1.5: q[5:8] = list(big(np.array(q[5:8]))); q[8] *= HS; q[9] *= HS
            else: q[5] *= HS; q[6] *= HS; q[7] *= HS
    parts = []; T_ = []; info = []; S_ = []
    for i, a in enumerate(arms):
        C = spline(a['pts'], a.get('n', 150)); t = np.linspace(0, 1, len(C)); r = a['r']*(.93*(1-t)**.85+.07)*(1+.0*t); r *= 1+.06*fbm(C*1., .9, 2, 5+i); r[-4:] *= [.85, .7, .5, .25]; T, S, N = framed(C, a.get('up', (0, 0, 1))); V, F = skin(C, r, N, S); parts.append((V, F)); T_.append(C); info.append((t, r, N, np.full(len(C), a.get('glow', .15)), np.full(len(C), i)))
        if head and a.get('web', 1): c.cone(tuple(C[0]), tuple(C[14]), r[0]*1.1, r[14]*1.02, .55) # the skin between the arms
        L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum(); u = .085 if a.get('web', 1) else .0; pos = []
        while u < .985: R = np.interp(u, t, r); pos.append(u); u += max(R*.56, .05)/L
        for row in (-1, 1):
            u = np.array(pos)+(.22*np.interp(pos, t, r)/L if row > 0 else 0); u = u[u < .99]; q = lambda A: np.stack([np.interp(u, t, A[:, j]) for j in range(3)], 1); n = q(N); s = q(S); tt = q(T); R = np.interp(u, t, r); ang = np.radians(33)*row; d = -n*np.cos(ang)+s*np.sin(ang); d /= np.linalg.norm(d, axis=1, keepdims=True); x = tt; y = np.cross(d, x); S_.append(stamp(*CUP, q(C)+d*(R*.80)[:, None], x, y, d, R*.285))
    if head: parts.append(c.mesh(.06))
    V, F = melt(parts, voxel, 3); K = np.vstack(T_); I = [np.concatenate([q[j] for q in info]) for j in range(5)]; d, j = cKDTree(K).query(V); rel = V-K[j]; rr = I[1][j]; on = np.clip(1-(d-rr*1.05)/(rr*.35+.05), 0, 1) if head else np.ones(len(V)) # on: this is an arm and not the body
    side = (rel*I[2][j]).sum(1)/np.maximum(d, 1e-4); under = on*np.clip((-side+.05)/.5, 0, 1); glow = on*I[3][j]+(1-on)*.12
    n = normals(V, F); coarse = fbm(V, .8, 3, seed); w = worley(V, 3.1, seed)
    k = np.minimum(1, rr*on*2.2+(1-on)); lump = np.clip(.42-w[:, 0], 0, 1)*.2*(1-under)*k; fold = (1-np.abs(fbm(V*[1, 1, 1.9], 1.15, 3, 9)))**5*(1-on)*.12; V = V+n*(coarse*.07*k+lump-fold+.018*fbm(V, 7, 3, 4)*k)[:, None]
    o = obj('kraken', V, F, flesh(), attrs=dict(under=under, glow=glow, arm=on, along=I[0][j])); 
    if fine: q = o.modifiers.new('f', 'SUBSURF'); q.levels = q.render_levels = fine
    SV, SF = join(S_); obj('cups', SV, SF, cups()); 
    if head: eyes(); teeth()
    return o
def flesh():
    m = Mat('flesh'); a, b = m.noise(1.3, 6, .6), m.noise(5.5, 5, .65); c = m.ramp(a, [(.30, (.014, .009, .013)), (.48, (.055, .022, .026)), (.62, (.13, .055, .042)), (.80, (.25, .15, .10))]); c = m.mix(.75, c, m.ramp(b, [(.3, .35), (.65, 1.35)]), 'MULTIPLY'); p = m.point(); c = m.mix(.8, c, m.ramp(p, [(.44, .12), (.5, .8), (.56, 1.7)]), 'MULTIPLY')
    un = m.attr('under'); c = m.mix(m.span(un, .25, .8), c, m.mix(m.noise(4, 4), (.26, .12, .10), (.50, .33, .26)))
    d = m.voro(1.75, rand=.85); ring = m.math('MULTIPLY', m.span(d, .17, .205), m.math('SUBTRACT', 1., m.span(d, .215, .255))); cell = m.voro(1.75, out='Color', rand=.85); s = m.new('SeparateColor'); m.put(s.inputs[0], cell); ring = m.math('MULTIPLY', ring, m.math('GREATER_THAN', s.outputs[0], .5)); ring = m.math('MULTIPLY', ring, m.math('SUBTRACT', 1., m.span(un, .1, .4))); inner = m.math('MULTIPLY', m.math('SUBTRACT', 1., m.span(d, .15, .2)), m.math('SUBTRACT', 1., un)); c = m.mix(m.math('MULTIPLY', inner, .7), c, (.012, .012, .02))
    c = m.mix(ring, c, (.02, .22, .42)); h = m.math('ADD', m.math('MULTIPLY', m.voro(16), .6), m.math('MULTIPLY', m.noise(26, 4, .7), .55))
    m.set(color=c, rough=m.math('ADD', .26, m.math('MULTIPLY', b, .3)), coat=.55, coatr=.12, emit=(.01, .24, 1.), power=m.math('MULTIPLY', ring, m.math('MULTIPLY', m.attr('glow'), 4.)), normal=m.bump(h, .45, .05)); m.sss(.12, (1, .3, .15), .12); return m.m
def cups():
    m = Mat('cups'); c = m.mix(m.noise(3, 4), (.50, .27, .21), (.72, .52, .42)); c = m.mix(.7, c, m.ramp(m.point(), [(.42, .25), (.52, 1.15)]), 'MULTIPLY'); m.set(color=c, rough=.3, coat=.5, coatr=.1); m.sss(.2, (1, .4, .25), .08); return m.m
def eyes():
    m = Mat('eye'); s = m.new('SeparateXYZ'); m.put(s.inputs[0], m.obj()); x, z = s.outputs[0], s.outputs[2]; slit = m.math('ADD', m.math('POWER', m.math('DIVIDE', x, .25), 2.), m.math('POWER', m.math('DIVIDE', m.math('ADD', z, m.math('MULTIPLY', m.math('MULTIPLY', x, x), -1.6)), .062), 2.)); iris = m.math('ADD', m.math('MULTIPLY', x, x), m.math('MULTIPLY', z, z)); k = m.span(slit, .8, 1.3); c = m.mix(k, (.002, .002, .002), m.ramp(m.math('ADD', m.math('MULTIPLY', iris, 9.), m.math('MULTIPLY', m.math('SUBTRACT', m.noise(14, 4), .5), .9)), [(.05, (.85, .50, .07)), (.45, (.50, .17, .015)), (.85, (.05, .012, .008))])); m.set(color=c, rough=.05, coat=1., coatr=.02, emit=c, power=m.math('MULTIPLY', k, .9))
    for q in (-1, 1): bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.37); o = bpy.context.object; o.location = big((q*1.2, -.93, 4.16)); o.scale = (HS,)*3; o.rotation_euler = (math.radians(-6), 0, math.radians(q*34)); o.data.materials.append(m.m); bpy.ops.object.shade_smooth()
def teeth():
    m = Mat('teeth'); m.set(color=m.ramp(m.noise(6, 4), [(.3, (.34, .25, .15)), (.7, (.72, .63, .46))]), rough=.3, coat=.4); R = np.random.default_rng(4); P = []
    for ring, (n, rx, rz, y, L) in enumerate([(22, .70, .60, -1.80, .36), (18, .56, .48, -1.55, .30), (14, .42, .36, -1.25, .24)]):
        for i in range(n):
            a = 2*np.pi*(i+.5*ring)/n+R.normal(0, .04); c = np.array([np.cos(a)*rx, y+R.normal(0, .03), 2.9+np.sin(a)*rz]); e = np.array([np.cos(a)*rx*.32, y-.22, 2.9+np.sin(a)*rz*.32]); l = L*R.uniform(.75, 1.2); d = (e-c)/np.linalg.norm(e-c); C = np.array([c-d*.1, c+d*l*.5+[0, -.05, 0], c+d*l]); C = spline(C, 7); P.append(tube(C, np.linspace(.058, .004, 7), 7)[:2])
    V, F = join(P); obj('teeth', big(V), F, m.m)
def shackle(C, i, r, N):
    pass
