"""Clay: rounded shapes that melt into one another, tubes along curves, and noise to roughen them."""
import numpy as np, math
from numba import njit, prange
from skimage.measure import marching_cubes

@njit(cache=True, fastmath=True)
def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
@njit(cache=True, fastmath=True)
def _vn(x, y, z, s):
    i = math.floor(x); j = math.floor(y); k = math.floor(z); f = x - i; g = y - j; h = z - k
    f = f*f*f*(f*(f*6-15)+10); g = g*g*g*(g*(g*6-15)+10); h = h*h*h*(h*(h*6-15)+10); i = int(i); j = int(j); k = int(k)
    a = _h(i,j,k,s)*(1-f)+_h(i+1,j,k,s)*f; b = _h(i,j+1,k,s)*(1-f)+_h(i+1,j+1,k,s)*f; c = _h(i,j,k+1,s)*(1-f)+_h(i+1,j,k+1,s)*f; d = _h(i,j+1,k+1,s)*(1-f)+_h(i+1,j+1,k+1,s)*f
    return (a*(1-g)+b*g)*(1-h)+(c*(1-g)+d*g)*h
@njit(parallel=True, cache=True, fastmath=True)
def fbm(P, freq, octs=4, seed=1):
    """-1..1"""
    o = np.empty(len(P), np.float32)
    for n in prange(len(P)):
        a = 1.; t = 0.; w = 0.; x = P[n,0]*freq; y = P[n,1]*freq; z = P[n,2]*freq
        for q in range(octs): t += a*(_vn(x,y,z,seed+q)*2-1); w += a; a *= .5; x = x*2.03+7.1; y = y*2.03+3.7; z = z*2.03+1.3
        o[n] = t/w
    return o
@njit(parallel=True, cache=True, fastmath=True)
def worley(P, freq, seed=1):
    """Distance to the nearest of scattered points, and the gap to the second nearest."""
    o = np.empty((len(P), 2), np.float32)
    for n in prange(len(P)):
        x = P[n,0]*freq; y = P[n,1]*freq; z = P[n,2]*freq; i0 = int(math.floor(x)); j0 = int(math.floor(y)); k0 = int(math.floor(z)); a = 9.; b = 9.
        for i in range(i0-1, i0+2):
            for j in range(j0-1, j0+2):
                for k in range(k0-1, k0+2):
                    d = math.sqrt((i+_h(i,j,k,seed)-x)**2+(j+_h(i,j,k,seed+7)-y)**2+(k+_h(i,j,k,seed+13)-z)**2)
                    if d < a: b = a; a = d
                    elif d < b: b = d
        o[n,0] = a; o[n,1] = b-a
    return o

@njit(parallel=True, cache=True, fastmath=True)
def _field(G, lo, h, nx, ny, nz):
    F = np.empty((nx, ny, nz), np.float32)
    for i in prange(nx):
        x = lo[0]+i*h
        for j in range(ny):
            y = lo[1]+j*h
            for l in range(nz):
                z = lo[2]+l*h; d = 1e3
                for g in range(len(G)):
                    q = G[g]; k = q[1]
                    if q[0] < 1.5: # round cone a->b
                        ax = q[2]; ay = q[3]; az = q[4]; bx = q[5]-ax; by = q[6]-ay; bz = q[7]-az; px = x-ax; py = y-ay; pz = z-az; bb = bx*bx+by*by+bz*bz; t = 0.
                        if bb > 1e-9: t = (px*bx+py*by+pz*bz)/bb; t = 0. if t < 0 else 1. if t > 1 else t
                        e = math.sqrt((px-bx*t)**2+(py-by*t)**2+(pz-bz*t)**2)-(q[8]+(q[9]-q[8])*t)
                    else: # ellipsoid with a frame
                        px = x-q[2]; py = y-q[3]; pz = z-q[4]; u = (px*q[8]+py*q[9]+pz*q[10])/q[5]; v = (px*q[11]+py*q[12]+pz*q[13])/q[6]; w = (px*q[14]+py*q[15]+pz*q[16])/q[7]
                        r = math.sqrt(u*u+v*v+w*w); r2 = math.sqrt((u/q[5])**2+(v/q[6])**2+(w/q[7])**2); e = r*(r-1)/r2 if r2 > 1e-6 else -min(q[5], q[6], q[7])
                    if q[17] > 0: # melt in
                        m = max(k-abs(d-e), 0.)/k if k > 1e-6 else 0.; d = min(d, e)-m*m*k*.25
                    else: # carve out
                        m = max(k-abs(-e-d), 0.)/k if k > 1e-6 else 0.; d = max(d, -e)+m*m*k*.25
                F[i,j,l] = d
    return F

def rot(rx=0, ry=0, rz=0):
    """Degrees, about x, then y, then z."""
    a, b, c = np.radians([rx, ry, rz]); X = np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]); Y = np.array([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]); Z = np.array([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]); return Z@Y@X
class Clay:
    def __init__(s): s.g = []
    def cone(s, a, b, ra, rb=None, k=.1, cut=False, mirror=False):
        rb = ra if rb is None else rb; s.g.append([1, k, *a, *b, ra, rb, *[0]*7, -1 if cut else 1])
        if mirror: s.cone((-a[0], *a[1:]), (-b[0], *b[1:]), ra, rb, k, cut)
        return s
    def ball(s, c, r, k=.1, cut=False, mirror=False, R=None):
        r = (r, r, r) if np.isscalar(r) else r; R = np.eye(3) if R is None else R; s.g.append([2, k, *c, *r, *R[:,0], *R[:,1], *R[:,2], -1 if cut else 1])
        if mirror: M = np.diag([-1,1,1]); s.ball((-c[0], *c[1:]), r, k, cut, False, M@R@M)
        return s
    def chain(s, P, r, k=.1, cut=False, mirror=False):
        for i in range(len(P)-1): s.cone(tuple(P[i]), tuple(P[i+1]), r[i], r[i+1], k, cut, mirror)
        return s
    def mesh(s, h, pad=.15):
        G = np.array(s.g, np.float64); lo = np.full(3, 1e9); hi = -lo
        for q in G:
            if q[17] < 0: continue
            if q[0] < 1.5: p = np.array([q[2:5], q[5:8]]); r = max(q[8], q[9])
            else: p = q[2:5][None]; r = max(q[5:8])
            lo = np.minimum(lo, p.min(0)-r); hi = np.maximum(hi, p.max(0)+r)
        lo -= pad; hi += pad; n = np.ceil((hi-lo)/h).astype(int)+1; F = _field(G, lo, h, *n); v, f, _, _ = marching_cubes(F, 0., spacing=(h,)*3); return v+lo, f[:, ::-1] if False else f

def spline(P, n):
    """A smooth curve through the points, evenly spaced."""
    P = np.asarray(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); o = []
    for i in range(1, len(Q)-2):
        t = np.linspace(0, 1, 40, endpoint=False)[:, None]; a, b, c, d = Q[i-1:i+3]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o = np.vstack([*o, P[-1:]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]; u = np.linspace(0, s[-1], n); return np.stack([np.interp(u, s, o[:, i]) for i in range(o.shape[1])], 1)
def frames(C, up=(0, 0, 1)):
    """Tangent, side and top along a curve, carried along without twisting."""
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.empty_like(C); n = np.asarray(up, float); n = n-T[0]*(n@T[0])
    if np.linalg.norm(n) < 1e-3: n = np.array([1., 0, 0])-T[0]*T[0][0]
    for i in range(len(C)): n = n-T[i]*(n@T[i]); n /= np.linalg.norm(n); N[i] = n
    return T, np.cross(T, N), N
def tube(C, r, seg=20, up=(0, 0, 1), flat=0., squash=1.):
    """Skin round a curve. flat: how much the underside is pressed flat. Returns verts, tris, (along 0..1, angle; the top is pi/2)."""
    C = np.asarray(C); r = np.broadcast_to(r, len(C)); T, S, N = frames(C, up); a = np.linspace(0, 2*np.pi, seg, endpoint=False); x = np.cos(a); y = np.sin(a)*squash; y = np.where(y < 0, y*(1-flat), y)
    V = (C[:, None]+r[:, None, None]*(S[:, None]*x[None, :, None]+N[:, None]*y[None, :, None])).reshape(-1, 3); n = len(C); i = np.arange(n-1)[:, None]*seg; j = np.arange(seg)[None]; k = (j+1) % seg
    A, B, D, E = (i+j).ravel(), (i+k).ravel(), (i+seg+j).ravel(), (i+seg+k).ravel(); F = np.r_[np.c_[A, B, E], np.c_[A, E, D]]; m = len(V); V = np.vstack([V, C[:1], C[-1:]]); j = j.ravel(); k = k.ravel(); F = np.r_[F, np.c_[k, j, np.full(seg, m)], np.c_[(n-1)*seg+j, (n-1)*seg+k, np.full(seg, m+1)]]
    at = np.r_[np.repeat(np.linspace(0, 1, n), seg), 0, 1]; an = np.r_[np.tile(a, n), np.pi/2, np.pi/2]; return V, F, np.c_[at, an]
def join(parts):
    """[(verts, tris), ...] as one"""
    V = []; F = []; n = 0
    for v, f, *_ in parts: V.append(v); F.append(np.asarray(f)+n); n += len(v)
    return np.vstack(V), np.vstack(F)
def normals(V, F):
    n = np.zeros_like(V); c = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], c)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def framed(C, up):
    """Like frames, but the top looks the given way all along (one direction, or one for every point)."""
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.broadcast_to(np.asarray(up, float), C.shape).copy(); N -= T*(N*T).sum(1, keepdims=True); L = np.linalg.norm(N, axis=1, keepdims=True)
    for i in range(1, len(C)):
        if L[i] < .25 or N[i]@N[i-1] < 0: n = N[i-1]-T[i]*(N[i-1]@T[i]); N[i] = n; L[i] = np.linalg.norm(n)
        N[i] /= np.linalg.norm(N[i]) or 1
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    for _ in range(6): N[1:-1] = (N[:-2]+2*N[1:-1]+N[2:])/4; N -= T*(N*T).sum(1, keepdims=True); N /= np.linalg.norm(N, axis=1, keepdims=True)
    return T, np.cross(T, N), N
def skin(C, r, N, S, seg=24, flat=.25):
    a = np.linspace(0, 2*np.pi, seg, endpoint=False); x = np.cos(a); y = np.sin(a); y = np.where(y < 0, y*(1-flat), y); V = (C[:, None]+r[:, None, None]*(S[:, None]*x[None, :, None]+N[:, None]*y[None, :, None])).reshape(-1, 3); n = len(C); i = np.arange(n-1)[:, None]*seg; j = np.arange(seg)[None]; k = (j+1) % seg
    A, B, D, E = (i+j).ravel(), (i+k).ravel(), (i+seg+j).ravel(), (i+seg+k).ravel(); F = np.r_[np.c_[A, B, E], np.c_[A, E, D]]; m = len(V); V = np.vstack([V, C[:1], C[-1:]]); j = j.ravel(); k = k.ravel(); return V, np.r_[F, np.c_[k, j, np.full(seg, m)], np.c_[(n-1)*seg+j, (n-1)*seg+k, np.full(seg, m+1)]]
def stamp(V, F, at, X, Y, Z, size):
    """Copies of one small shape: placed at `at`, its axes along X, Y, Z, each `size` big."""
    n = len(at); s = np.broadcast_to(size, n)[:, None, None]; W = (V[None, :, :1]*X[:, None]+V[None, :, 1:2]*Y[:, None]+V[None, :, 2:]*Z[:, None])*s+at[:, None]; return W.reshape(-1, 3), (F[None]+np.arange(n)[:, None, None]*len(V)).reshape(-1, F.shape[1])
def lathe(P, seg=16):
    """A profile [(radius, height)] turned about z."""
    P = np.asarray(P, float); a = np.linspace(0, 2*np.pi, seg, endpoint=False); V = np.stack([P[:, None, 0]*np.cos(a), P[:, None, 0]*np.sin(a), np.repeat(P[:, None, 1], seg, 1)], -1).reshape(-1, 3); i = np.arange(len(P)-1)[:, None]*seg; j = np.arange(seg)[None]; k = (j+1) % seg; A, B, D, E = (i+j).ravel(), (i+k).ravel(), (i+seg+j).ravel(), (i+seg+k).ravel(); return V, np.r_[np.c_[A, B, E], np.c_[A, E, D]]
