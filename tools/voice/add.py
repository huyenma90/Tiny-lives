# python -I add.py <assets/voice/xx.bin> <new.bin>   Puts the lines of a small pack into a large one. A line that is in both is taken from the new one.
import sys, json, struct
def read(f): b = open(f, 'rb').read(); assert b[:4] == b'VOX1', f; n = struct.unpack('<I', b[4:8])[0]; return json.loads(b[8:8 + n]), b[8 + n:]
(old, a), (new, b) = map(read, sys.argv[1:3]); idx, out, at = {}, [], 0
for src, data in ((old, a), (new, b)):
    for k, L in src.items():
        if src is old and k in new: continue
        idx[k] = []
        for i, v, s, n in L: idx[k].append([i, v, at, n]); out.append(data[s:s + n]); at += n
j = json.dumps(idx, separators=(',', ':')).encode(); open(sys.argv[1], 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(out)); print(len(new), 'lines added,', len(idx), 'in all,', at // 1024, 'KB')
