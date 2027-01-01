# Packs the light of the rooms for the game.   python rooms_light.py <dir with *-light.png> <out dir>
# The three parts (lamp, glow of the walls, sky) have nothing to do with each other, so they lie below one another in one grey picture: as colours they would bleed.
import sys, os, glob, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(f'{src}/*-light.png')):
    a = np.asarray(Image.open(f).convert('RGB')); n = os.path.basename(f)[:-4]; g = Image.fromarray(np.concatenate([a[..., 0], a[..., 1], a[..., 2]], 0)); p = f'{out}/{n}.webp'; g.convert('RGB').save(p, quality=93, method=5); print(n, os.path.getsize(p) // 1000, 'kB')
