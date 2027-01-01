"""python tools/bake/beasts/kraken.py [body] [arm] [look]   The giant octopus: assets/models/kraken.* (its body) and krakenarm.* (one arm, straight; js/view/kraken.js bends it along a line).
See coat.py for what it needs. body, arm: shape and pictures of that part anew. look: a picture of the clips, in the work folder."""
import sys, pickle; from kraken_clips import *; from look import view
keep = lambda n: f'{WORK}/{n}.pkl'
if 'body' in sys.argv or not os.path.exists(keep('kraken')):
    reset(8, 64, 64); body(); pickle.dump(skinned(bake(parts, 1536, 'kraken', ao=.55), parts, rig), open(keep('kraken'), 'wb'))
if 'arm' in sys.argv or not os.path.exists(keep('krakenarm')):
    reset(8, 64, 64); limb(); pickle.dump(skinned(bake(armparts, 1536, 'krakenarm', ao=.5, chart=8.), armparts, arm), open(keep('krakenarm'), 'wb'))
o, a = (pickle.load(open(keep(n), 'rb')) for n in ('kraken', 'krakenarm')); o['mat'][:, 2] = a['mat'][:, 2] = 0 # no tint of its own: for the arm the game keeps the light of its rings in that number
C = all_clips(o); write('kraken', o, rig, C, [None, 3600, 1000], H); write('krakenarm', a, arm, dict(idle=dict(frames=[arm.pose({})], fps=1, loop=True, speed=0)), [None, 1500, 1500], 1.3)
if 'look' in sys.argv: reset(8, 64, 64); view(o, 'kraken', [C['walk']['frames'][0], C['walk']['frames'][13], C['attack']['frames'][15], C['die']['frames'][51], C['die2']['frames'][51]], f'{WORK}/kraken.jpg', turn=[60]*5, size=(1700, 480), step=10.5, fov=46, eye=(0, -46, 12), aim=(0, 0, 3.6), samples=8)
