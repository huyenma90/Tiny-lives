"""Shows the game's own copy of a creature: low parts, baked picture, in any pose."""
from rig import *
def mat_(name, glow):
    m = D.materials.new('look'); m.use_nodes = True; t = m.node_tree; N = t.nodes; L = t.links; pb = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); i = N.new('ShaderNodeTexImage'); i.image = D.images.load(OUT+name+'.webp', check_existing=False); n = N.new('ShaderNodeTexImage'); n.image = D.images.load(OUT+name+'-n.webp', check_existing=False); n.image.colorspace_settings.name = 'Non-Color'
    s = N.new('ShaderNodeSeparateColor'); iv = N.new('ShaderNodeMath'); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1; c = N.new('ShaderNodeCombineColor'); L.new(n.outputs[0], s.inputs[0]); L.new(s.outputs[0], c.inputs[0]); L.new(s.outputs[1], iv.inputs[1]); L.new(iv.outputs[0], c.inputs[1]); L.new(s.outputs[2], c.inputs[2]); q = N.new('ShaderNodeNormalMap'); L.new(c.outputs[0], q.inputs['Color']); L.new(q.outputs[0], pb.inputs['Normal']); L.new(i.outputs[0], pb.inputs['Base Color']); pb.inputs['Roughness'].default_value = .55
    if i.image.depth == 32 or i.image.channels == 4: g = N.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .4; L.new(i.outputs[1], g.inputs[0]); L.new(g.outputs[0], pb.inputs['Alpha'])
    return m
def view(o, name, poses, out, size=(1000, 620), step=1.5, eye=(1.6, -5.2, 1.7), aim=(0, 0, 1.0), fov=32, tris=None, turn=None, samples=24, glass=False):
    """poses: lists of bone places; they stand side by side."""
    sc = bpy.context.scene
    for q in list(D.objects): D.objects.remove(q)
    m = mat_(name, 0); mg = mat_(name, 0) if glass else None
    if glass: t = mg.node_tree; pb = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED'); pb.inputs['Alpha'].default_value = .45; t.links.new(pb.inputs['Base Color'].links[0].from_socket, pb.inputs['Emission Color']); pb.inputs['Emission Strength'].default_value = .5 # what has a tone of 0 lets the light through
    k = o if tris is None else lod(o, tris); k["idx"] = np.asarray(k["idx"]).reshape(-1, 3); n = len(poses)
    for j, M in enumerate(poses):
        P = posed(k, M); V = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); a = np.radians((turn[j] if turn else 0)); c, s = np.cos(a), np.sin(a); V = np.stack([V[:, 0]*c-V[:, 1]*s, V[:, 0]*s+V[:, 1]*c, V[:, 2]], 1); V[:, 0] += (j-(n-1)/2)*step; b = obj('v', V, k['idx'], m);
        if glass: b.data.materials.append(mg); b.data.polygons.foreach_set('material_index', (k['mat'][k['idx'][:, 0], 2] < .25).astype(np.int32))
        uv = k['uv'][k['idx'].ravel()].copy(); uv[:, 1] = 1-uv[:, 1]; b.data.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(np.float32).ravel())
    g = D.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.16, .145, .12, 1); obj('floor', np.array([[-30, -30, 0], [30, -30, 0], [30, 30, 0], [-30, 30, 0.]]), np.array([[0, 1, 2], [0, 2, 3]]), g)
    from mathutils import Vector
    for at, e, r, c in (((3, -5, 5), 420, 1.5, (1, .93, .82)), ((-5, 3, 4), 380, 2, (.6, .75, 1))): l = D.lights.new('l', 'AREA'); l.energy = e; l.size = r; l.color = c; lo = D.objects.new('l', l); lo.location = at; lo.rotation_euler = (Vector(aim)-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(lo)
    w = sc.world or D.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .42, .5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    c = D.cameras.new('c'); c.angle = math.radians(fov); co = D.objects.new('c', c); co.location = eye; co.rotation_euler = (Vector(aim)-Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
