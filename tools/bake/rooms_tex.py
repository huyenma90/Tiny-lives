# Packs the textures of the "WW2 Village Interiors HD" pack for the game.   python rooms_tex.py <models/textures> <out dir>     (needs pillow with AVIF, numpy)
# Every surface becomes two pictures: its colour (with a little of the soot in the joints), and its relief with the roughness in the third channel.
# Three sizes: 2048 as it came, without thinning out the colours, for computers; 1024 for computers that cannot hold that; 512 for telephones.
import sys, os, glob, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
def one(f):
    s = os.path.basename(f)[5:-14]; b, n, o = [np.asarray(Image.open(f.replace('basecolor', k)).convert('RGB')).astype(np.float32) for k in ('basecolor', 'normal', 'orm')]
    b = b * (0.45 + 0.55 * o[..., :1] / 255) ** 0.8; n = np.stack([n[..., 0], n[..., 1], o[..., 1]], 2); t = 0
    for a, k in ((b, ''), (n, 'n')):
        im = Image.fromarray(np.round(a).clip(0, 255).astype(np.uint8))
        for size, ext, kw in ((2048, 'avif', dict(quality=90, subsampling='4:4:4', speed=6)), (1024, 'webp', dict(quality=90, method=5)), (512, 'webp', dict(quality=84, method=6))):
            p = f'{out}/{s}-{size // 512}{k}.{ext}'; (im if size == 2048 else im.resize((size, size), Image.BOX)).save(p, **kw); t += os.path.getsize(p)
    return s, t
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as x:
        for s, t in x.map(one, sorted(glob.glob(f'{src}/ww2v_*_basecolor.png'))): print(s, t // 1000, 'kB', flush=True)
