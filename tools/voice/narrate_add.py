# python -I narrate_add.py <pack.bin> <more.bin>   Puts the films of a second pack (narrate_pack.py) into the first one, replacing those of the same name.
import sys, json, struct
def read(p): b = open(p, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; return json.loads(b[8:8 + n]), b[8 + n:]
(a, da), (b, db) = map(read, sys.argv[1:3]); idx, at, out = {}, 0, []
for film, (lines, d) in {**{k: (v, da) for k, v in a.items()}, **{k: (v, db) for k, v in b.items()}}.items():
    for i, (s, n, t) in lines.items(): idx.setdefault(film, {})[i] = [at, n, t]; out.append(d[s:s + n]); at += n
j = json.dumps(idx, separators=(',', ':')).encode(); open(sys.argv[1], 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(out)); print({k: len(v) for k, v in idx.items()}, at // 1024, 'KB')
