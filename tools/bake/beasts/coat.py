"""python tools/bake/beasts/coat.py [bake] [clip,frame,frame,... ...]   The White Coat: assets/models/coat.bin, coat.webp, coat-n.webp.
Needs: pip install bpy numba scipy scikit-image xatlas meshoptimizer pillow (bpy is Blender as a Python module), and node for the falls.
bake: shape and pictures anew (about two minutes); without it only the clips are written again. clip,frame,...: a picture of those frames, in the work folder."""
import sys, pickle; from coat_clips import *; from look import view
kept = WORK+'/coat.pkl'
if 'bake' in sys.argv or not os.path.exists(kept):
    reset(8, 64, 64); build(); o = bake(parts, 1024, 'coat', ao=.6); pickle.dump(skinned(o, parts, rig), open(kept, 'wb'))
o = pickle.load(open(kept, 'rb')); C = all_clips(o); write('coat', o, rig, C, [None, 2400, 620], H)
for a in sys.argv[1:]:
    if a == 'bake': continue
    k, *fr = a.split(','); reset(8, 64, 64); view(o, 'coat', [C[k]['frames'][int(f)] for f in fr], f'{WORK}/{k}.jpg', turn=[70]*len(fr), size=(1300, 480), fov=50, eye=(0, -8, 1.7), step=1.75, samples=12)
