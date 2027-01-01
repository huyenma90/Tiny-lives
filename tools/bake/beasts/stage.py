"""The place where the creatures have their picture taken: the beach at night, in Blender, without a window."""
import bpy, numpy as np, math, sys, os
from mathutils import Vector, Matrix
import game
from sculpt import *
D = bpy.data
def reset(samples=64, w=1600, h=900, exposure=0.):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
    c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 12; c.volume_bounces = 0; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.film_transparent = False; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = exposure; s.render.threads_mode = 'AUTO'; return s
def obj(name, V, F, mat=None, smooth=True, attrs=None, uv=None):
    m = D.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); k = F.shape[1]; m.vertices.add(len(V)); m.vertices.foreach_set('co', V.ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32)); m.update(calc_edges=True)
    if smooth: m.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    for n, a in (attrs or {}).items():
        a = np.asarray(a, np.float32)
        if a.ndim == 1: m.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', a)
        else: m.attributes.new(n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[a[:, :3], np.ones(len(a), np.float32)].ravel().astype(np.float32))
    if uv is not None: m.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, np.float32)[F.ravel()].ravel())
    m.validate(); o = D.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    return o
def data(o):
    """Verts and tris of an object, with its modifiers."""
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles(); V = np.empty(len(m.vertices)*3, np.float32); m.vertices.foreach_get('co', V); F = np.empty(len(m.loop_triangles)*3, np.int32); m.loop_triangles.foreach_get('vertices', F); e.to_mesh_clear(); return V.reshape(-1, 3).astype(float), F.reshape(-1, 3)
def melt(parts, voxel, smooth=4):
    """Joins overlapping shapes into one skin."""
    V, F = join(parts); o = obj('melt', V, F); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    if smooth: q = o.modifiers.new('s', 'SMOOTH'); q.iterations = smooth; q.factor = .5
    V, F = data(o); m = o.data; D.objects.remove(o); D.meshes.remove(m); return V, F

class Mat:
    """Short hand for shader nodes."""
    def __init__(s, name):
        s.m = D.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.n = s.t.nodes; s.b = next(n for n in s.n if n.type == 'BSDF_PRINCIPLED'); s.out = next(n for n in s.n if n.type == 'OUTPUT_MATERIAL')
    def new(s, k, **kw):
        n = s.n.new('ShaderNode'+k)
        for a, v in kw.items(): setattr(n, a, v)
        return n
    def put(s, sock, v):
        if hasattr(v, 'is_output') or hasattr(v, 'links'): s.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA': sock.default_value = (*v, 1)
        else: sock.default_value = v
    def set(s, **kw):
        names = dict(color='Base Color', rough='Roughness', metal='Metallic', sss='Subsurface Weight', coat='Coat Weight', coatr='Coat Roughness', emit='Emission Color', power='Emission Strength', normal='Normal', alpha='Alpha', spec='Specular IOR Level', trans='Transmission Weight', ior='IOR', sheen='Sheen Weight')
        for k, v in kw.items(): s.put(s.b.inputs[names[k]], v)
        return s
    def sss(s, w, rgb, scale): s.b.inputs['Subsurface Weight'].default_value = w; s.b.inputs['Subsurface Radius'].default_value = rgb; s.b.inputs['Subsurface Scale'].default_value = scale; return s
    def attr(s, n, col=False): a = s.new('Attribute', attribute_name=n); return a.outputs['Color' if col else 'Fac']
    def pos(s): return s.new('NewGeometry').outputs['Position']
    def point(s): return s.new('NewGeometry').outputs['Pointiness']
    def noise(s, scale, detail=6, rough=.55, vec=None, col=False, dist=0.): n = s.new('TexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist; s.put(n.inputs['Vector'], vec if vec is not None else s.obj()); return n.outputs['Color' if col else 0]
    def voro(s, scale, vec=None, feature='F1', out='Distance', rand=1.): n = s.new('TexVoronoi', feature=feature); n.inputs['Scale'].default_value = scale; n.inputs['Randomness'].default_value = rand; s.put(n.inputs['Vector'], vec if vec is not None else s.obj()); return n.outputs[out]
    def obj(s):
        if not hasattr(s, '_o'): s._o = s.new('TexCoord').outputs['Object']
        return s._o
    def ramp(s, f, stops, ease='LINEAR'):
        n = s.new('ValToRGB'); e = n.color_ramp; e.interpolation = ease; s.put(n.inputs[0], f)
        while len(e.elements) < len(stops): e.elements.new(.5)
        for q, (p, c) in zip(e.elements, stops): q.position = p; q.color = (*c, 1) if isinstance(c, (tuple, list)) else (c, c, c, 1)
        return n.outputs[0]
    def mix(s, f, a, b, mode='MIX'): n = s.new('Mix', data_type='RGBA', blend_type=mode); s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def math(s, op, a, b=0., c=None):
        n = s.new('Math', operation=op); s.put(n.inputs[0], a); s.put(n.inputs[1], b)
        if c is not None: s.put(n.inputs[2], c)
        return n.outputs[0]
    def span(s, v, a, b, c=0., d=1.): n = s.new('MapRange', interpolation_type='SMOOTHSTEP'); [s.put(n.inputs[i], q) for i, q in enumerate((v, a, b, c, d))]; return n.outputs[0]
    def bump(s, h, strength=.5, dist=.02, normal=None):
        n = s.new('Bump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist; s.put(n.inputs['Height'], h)
        if normal is not None: s.put(n.inputs['Normal'], normal)
        return n.outputs[0]
    def image(s, path, srgb=True, vec=None, scale=None):
        n = s.new('TexImage'); n.image = D.images.load(path, check_existing=True); n.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        if vec is not None: s.put(n.inputs[0], vec)
        return n.outputs[0]
def texmat(name, rough=.8, metal=0., tint=(1, 1, 1), wet=0.):
    a, n = game.tex(name); m = Mat('g:'+name); c = m.image(a); m.set(color=m.mix(1., c, tint, 'MULTIPLY'), rough=rough, metal=metal, coat=wet, coatr=.15)
    if n: k = m.new('NormalMap'); m.put(k.inputs['Color'], m.image(n, False)); m.set(normal=k.outputs[0])
    return m.m
_m = {}
def thing(name, at=(0, 0, 0), yaw=0, row=None, scale=1., tilt=None, **mk):
    """One of the game's own models. yaw in degrees: 0 looks towards -y (the camera)."""
    p, uv, f, m = game.load(name, row); V = np.c_[p[:, 0], -p[:, 2], p[:, 1]]*scale; key = (name, tuple(sorted(mk.items())))
    if key not in _m or _m[key].name not in D.materials: _m[key] = texmat(name, **mk)
    o = obj(name, V, f, _m[key], uv=np.c_[uv[:, 0], 1-uv[:, 1]]); o.location = at; R = Matrix.Rotation(math.radians(yaw), 4, 'Z')
    if tilt is not None: R = Matrix([list(r)+[0] for r in np.asarray(tilt)]+[[0, 0, 0, 1]]) @ R if False else R @ Matrix([list(r)+[0] for r in np.asarray(tilt)]+[[0, 0, 0, 1]])
    o.matrix_world = Matrix.Translation(at) @ R; return o
def man(at, yaw=0, clip='aim', f=0, gun='gewehr', tilt=None):
    m = game.meta('soldier'); name = clip if gun in (None, 'gewehr') else f'{clip}.{gun}'; c = m['clips'].get(name) or m['clips'][clip]; row = c['start']+min(f, c['frames']-1); o = thing('soldier', at, yaw, row, tilt=tilt); r = [o]
    if gun:
        p, uv, fa, _ = game.load(gun, bone=m['weapon'], bones=m['anim'][row]); k = ('gun', gun)
        if k not in _m or _m[k].name not in D.materials: _m[k] = texmat(gun, .45, .6)
        g = obj(gun, np.c_[p[:, 0], -p[:, 2], p[:, 1]], fa, _m[k], uv=np.c_[uv[:, 0], 1-uv[:, 1]]); g.matrix_world = o.matrix_world; r.append(g)
    return r
def look(cam, at, lens=35, dof=None, stop=2.8):
    c = D.cameras.new('cam'); c.lens = lens; o = D.objects.new('cam', c); bpy.context.scene.collection.objects.link(o); o.location = cam; o.rotation_euler = (Vector(at)-Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); c.clip_end = 900
    if dof: c.dof.use_dof = True; c.dof.focus_distance = dof; c.dof.aperture_fstop = stop
    bpy.context.scene.camera = o; return o
def lamp(kind, at, to, power, color=(1, 1, 1), size=1., cone=40, blend=.5):
    l = D.lights.new(kind, kind); l.energy = power; l.color = color
    if kind == 'SUN': l.angle = size
    elif kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    if kind == 'SPOT': l.spot_size = math.radians(cone); l.spot_blend = blend
    o = D.objects.new('lamp', l); o.location = at; o.rotation_euler = (Vector(to)-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def sky(low=(.045, .07, .1), high=(.006, .01, .018), power=1.):
    w = D.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; b = next(n for n in t.nodes if n.type == 'BACKGROUND'); b.inputs[1].default_value = power; g = t.nodes.new('ShaderNodeTexCoord'); s = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(g.outputs['Generated'], s.inputs[0]); t.links.new(s.outputs[2], r.inputs[0]); e = r.color_ramp.elements; e[0].position = .0; e[0].color = (*low, 1); e[1].position = .45; e[1].color = (*high, 1)
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.2; n.inputs['Detail'].default_value = 7; t.links.new(g.outputs['Generated'], n.inputs[0]); x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = .8; t.links.new(r.outputs[0], x.inputs[6]); q = t.nodes.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = .3; q.color_ramp.elements[0].color = (.45, .45, .45, 1); q.color_ramp.elements[1].position = .7; q.color_ramp.elements[1].color = (1.5, 1.5, 1.5, 1); t.links.new(n.outputs[0], q.inputs[0]); t.links.new(q.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], b.inputs[0]); return w
def ground(height, size=(60, 60), step=.12, center=(0, 0), mat=None, name='ground'):
    """height(P) with P an n x 3 array."""
    nx, ny = int(size[0]/step)+1, int(size[1]/step)+1; x = np.linspace(-size[0]/2, size[0]/2, nx)+center[0]; y = np.linspace(-size[1]/2, size[1]/2, ny)+center[1]; X, Y = np.meshgrid(x, y); P = np.c_[X.ravel(), Y.ravel(), np.zeros(X.size)]; P[:, 2] = height(P); i = np.arange((ny-1)*nx).reshape(ny-1, nx)[:, :-1].ravel(); return obj(name, P, np.c_[i, i+1, i+nx+1, i+nx], mat or sand())
def sand(wet=None):
    """wet: y beyond which it is dark and shining (towards the sea)."""
    m = Mat('sand'); n = m.noise(.35, 5); g = m.noise(60, 4, .7); c = m.ramp(n, [(.3, (.20, .155, .105)), (.7, (.34, .275, .195))]); c = m.mix(.5, c, m.ramp(g, [(.3, .45), (.7, 1.25)]), 'MULTIPLY'); r = .95
    if wet is not None:
        s = m.new('SeparateXYZ'); m.put(s.inputs[0], m.pos()); w = m.span(m.math('ADD', s.outputs[1], m.math('MULTIPLY', m.noise(.25, 3), 10.)), wet, wet+9); c = m.mix(w, c, (.045, .038, .032)); r = m.math('SUBTRACT', .95, m.math('MULTIPLY', w, .78))
    m.set(color=c, rough=r, normal=m.bump(m.math('ADD', m.math('MULTIPLY', g, .35), m.noise(7, 5)), .55, .06)); return m.m
def sea(y0, z=0., far=500):
    m = Mat('sea'); m.set(color=(.008, .016, .022), rough=.3, spec=.35, normal=m.bump(m.math('ADD', m.noise(.5, 6, .6), m.math('MULTIPLY', m.noise(2.5, 4), .25)), .7, .5)); return obj('sea', [(-far, y0, z), (far, y0, z), (far, far, z), (-far, far, z)], [(0, 1, 2, 3)], m.m, False)
def haze(near, thick, color):
    """Lays haze over whatever is far from the camera, as the game does."""
    for m in D.materials:
        if not m.use_nodes or m.get('hazed'): continue
        t = m.node_tree; o = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if o is None or not o.inputs[0].links: continue
        f = o.inputs[0].links[0].from_socket; c = t.nodes.new('ShaderNodeCameraData'); a = t.nodes.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[1].default_value = near; a.use_clamp = False; b = t.nodes.new('ShaderNodeMath'); b.operation = 'MULTIPLY'; b.inputs[1].default_value = -1/thick; e = t.nodes.new('ShaderNodeMath'); e.operation = 'EXPONENT'; g = t.nodes.new('ShaderNodeMath'); g.operation = 'SUBTRACT'; g.inputs[0].default_value = 1; g.use_clamp = True
        t.links.new(c.outputs['View Distance'], a.inputs[0]); t.links.new(a.outputs[0], b.inputs[0]); t.links.new(b.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], g.inputs[1]); x = t.nodes.new('ShaderNodeMixShader'); q = t.nodes.new('ShaderNodeEmission'); q.inputs[0].default_value = (*color, 1); q.inputs[1].default_value = 1; t.links.new(g.outputs[0], x.inputs[0]); t.links.new(f, x.inputs[1]); t.links.new(q.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); m['hazed'] = 1
def shoot(path, near=18, thick=60, fog=(.035, .055, .08)):
    import time; t = time.time(); s = bpy.context.scene; haze(near, thick, fog); s.render.image_settings.file_format = 'PNG'; s.render.filepath = path; bpy.ops.render.render(write_still=True); print('render', path, round(time.time()-t, 1), 's', flush=True)
def searchlight(at, target, power=5000, cone=16, strength=.05, far=None, color=(1, .95, .84)):
    """The game's searchlight turned to a target, its lamp burning, and the beam to be seen in the haze."""
    p, uv, f, m = game.load('searchlight'); part = m['lods'][0]['mat'].reshape(-1, 4)[:, 3]; V = np.c_[p[:, 0], -p[:, 2], p[:, 1]]; at = np.array(at, float); pv = np.array([0, .75, 1.95]); d = np.array(target, float)-(at+[0, 0, 1.95]); yaw = math.atan2(d[0], -d[1]); pitch = math.atan2(d[2], math.hypot(d[0], d[1])); a = -pitch; c, s = math.cos(a), math.sin(a); q = part == 2; W = V[q]-pv; V[q] = np.c_[W[:, 0], W[:, 1]*c-W[:, 2]*s, W[:, 1]*s+W[:, 2]*c]+pv
    o = obj('searchlight', V, f, texmat('searchlight', .5, .4), uv=np.c_[uv[:, 0], 1-uv[:, 1]]); o.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Z'); R = np.array(Matrix.Rotation(yaw, 3, 'Z')); eye = at+R@pv; d = np.array(target, float)-eye; L = np.linalg.norm(d); d /= L; L = far or L*1.5; mouth = eye+d*.72
    lamp('SPOT', tuple(mouth+d*.15), tuple(np.array(target, float)), power, color, .5, cone*1.15, .35); t = np.linspace(0, 1, 30); r = .78+t*L*math.tan(math.radians(cone/2)); B, F, A = tube(mouth+d*L*t[:, None], r, 64); F = F[:-128]
    b = Mat('beam'); w = b.new('LayerWeight'); w.inputs[0].default_value = .5; k = b.math('POWER', b.math('SUBTRACT', 1., w.outputs[1]), 2.2); k = b.math('MULTIPLY', k, b.attr('fade')); e = b.new('Emission'); e.inputs[0].default_value = (*color, 1); b.put(e.inputs[1], b.math('MULTIPLY', k, strength)); tr = b.new('BsdfTransparent'); ad = b.new('AddShader'); b.put(ad.inputs[0], e.outputs[0]); b.put(ad.inputs[1], tr.outputs[0]); b.t.links.new(ad.outputs[0], b.out.inputs[0]); b.m['hazed'] = 1
    o = obj('beam', B, F, b.m, attrs=dict(fade=(1-A[:, 0])**1.3)); o.visible_shadow = False; o.visible_diffuse = o.visible_glossy = False
    g = Mat('lens'); g.set(color=color, emit=color, power=9.); u = np.cross(d, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(u, d); V, F = stamp(*lathe([(0, .0), (.4, 0), (.74, 0)], 40), (mouth-d*.04)[None], u[None], v[None], d[None], 1.); o = obj('lensglow', V, F, g.m); o.visible_shadow = False; g.m['hazed'] = 1
def tracer(a, b, r=.014, color=(1, .62, .25), power=9., part=(0., 1.)):
    a, b = np.array(a, float), np.array(b, float); C = a+(b-a)*np.linspace(*part, 8)[:, None]; V, F, _ = tube(C, r, 6); m = D.materials.get('tracer')
    if m is None: q = Mat('tracer'); q.set(color=(0, 0, 0), emit=color, power=power); m = q.m; m['hazed'] = 1
    o = obj('tracer', V, F, m); o.visible_shadow = False; return o
