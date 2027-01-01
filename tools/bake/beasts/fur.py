"""Fur: many thin hairs on a skin, drawn while baking."""
from stage import *
def fur(name, root, tip):
    m = Mat(name); h = m.new('HairInfo'); m.set(color=m.mix(h.outputs['Intercept'], root, tip), rough=.75, sheen=.4, spec=.2); return m.m
def hair(V, F, n, length, lean, mat, rad=.006, seed=1, droop=.25, mask=None, jitter=.35):
    """Fur: n hairs on the skin, each as long as length says there, leaning along `lean`."""
    G = np.random.default_rng(seed); A, B, C = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; nn = np.cross(B-A, C-A); ar = np.linalg.norm(nn, axis=1); w = ar*(mask((A+B+C)/3) if mask else 1); i = G.choice(len(F), n, p=w/w.sum()); u, v = G.random((2, n)); q = u+v > 1; u[q] = 1-u[q]; v[q] = 1-v[q]; P = A[i]+(B-A)[i]*u[:, None]+(C-A)[i]*v[:, None]; N = nn[i]/ar[i][:, None]
    L = length(P)*G.uniform(.55, 1.15, n); d = N+np.asarray(lean)+G.normal(0, jitter, (n, 3))+.6*np.stack([fbm(P, 3, 2, s) for s in (5, 6, 7)], 1); d /= np.linalg.norm(d, axis=1, keepdims=True); k = 5; t = np.linspace(0, 1, k); S = P[:, None]+d[:, None]*(L[:, None]*t)[:, :, None]; S[:, :, 2] -= droop*L[:, None]*t**2
    c = D.hair_curves.new('fur'); c.add_curves([k]*n); c.attributes['position'].data.foreach_set('vector', S.reshape(-1, 3).astype(np.float32).ravel()); r = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT'); r.data.foreach_set('value', np.tile(rad*(1-.85*t), n).astype(np.float32)); c.materials.append(mat); o = D.objects.new('fur', c); bpy.context.scene.collection.objects.link(o); return o
