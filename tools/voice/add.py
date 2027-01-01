# python -I add.py <assets/voice/xx.bin> <new.bin>   Puts the lines of a small pack into a large one. A line that is in both is taken from the new one,
# but the recorded wordings (numbered from 100 on, TAPE in js/lines.js) stay if the new one has none for that line.
import sys, json, struct
def read(f): b = open(f, 'rb').read(); assert b[:4] == b'VOX1', f; n = struct.unpack('<I', b[4:8])[0]; return json.loads(b[8:8 + n]), b[8 + n:]
(old, a), (new, b) = map(read, sys.argv[1:3]); idx, out, at = {}, [], 0
for src, data in ((old, a), (new, b)):
    put = {} # one clip may serve several men: it is kept once
    for k, L in src.items():
        if src is old and k in new: L = [] if any(e[0] >= 100 for e in new[k]) else [e for e in L if e[0] >= 100]
        idx.setdefault(k, [])
        for i, v, s, n in L:
            if s not in put: put[s] = at; out.append(data[s:s + n]); at += n
            idx[k].append([i, v, put[s], n])
j = json.dumps(idx, separators=(',', ':')).encode(); open(sys.argv[1], 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(out)); print(len(new), 'lines added,', len(idx), 'in all,', at // 1024, 'KB')
