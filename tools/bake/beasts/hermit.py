"""python tools/bake/beasts/hermit.py [bake] [clip,frame,frame,... ...]   The hermit: assets/models/hermit.bin, hermit.webp, hermit-n.webp. See coat.py for what it needs."""
import sys, pickle; from hermit_clips import *; from look import view
kept = WORK+'/hermit.pkl'
if 'bake' in sys.argv or not os.path.exists(kept):
    reset(8, 64, 64); build(); o = bake(parts, 1536, 'hermit', ao=.6); pickle.dump(skinned(o, parts, rig), open(kept, 'wb'))
o = pickle.load(open(kept, 'rb')); C = all_clips(o); write('hermit', o, rig, C, [None, 4200, 1300], H)
for a in sys.argv[1:]:
    if a == 'bake': continue
    k, *fr = a.split(','); reset(8, 64, 64); view(o, 'hermit', [C[k]['frames'][int(f)] for f in fr], f'{WORK}/{k}.jpg', turn=[35]*len(fr), size=(1500, 430), step=14.5, fov=50, eye=(0, -46, 10), aim=(0, 0, 2.6), samples=10, tris=4200)
