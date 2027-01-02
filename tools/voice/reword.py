# When only the words of some lines change: the clips whose words stay the same are kept as they are, and only the others are recorded.
# python reword.py <en|vi> <commit before the change>                          Names the clips to record, ready for AGAIN=... (shout.py, shout_vi.py), and writes them to <tmp>/jobs-<lang>.json
# python reword.py <en|vi> <commit before the change> <new.bin> <assets bin>   Puts the new clips (pack.py) into the file of the game and takes out what nobody says any more.
import sys, os, json, struct, subprocess, tempfile
from cast import HERE, JS, name
lang, base = sys.argv[1:3]; ROOT = f'{HERE}/../..'; TMP = tempfile.gettempdir(); run = lambda c: subprocess.check_output(c, cwd=ROOT)
old = f'{TMP}/lines-before.mjs'; open(old, 'wb').write(run(['git', 'show', f'{base}:js/lines.js']))
was = json.loads(run(['node', '--input-type=module', '-e', f"import {{LINES, RADIO}} from '{old}'; console.log(JSON.stringify({{...LINES, ...Object.fromEntries(Object.entries(RADIO).map(([k, l]) => ['r_' + k, l]))}}))"]))
jobs = json.loads(run(['node', '--input-type=module', '-e', JS % (HERE, lang)])); x = 0 if lang == 'vi' else 1
def read(f): b = open(f, 'rb').read(); assert b[:4] == b'VOX1', f; n = struct.unpack('<I', b[4:8])[0]; return json.loads(b[8:8 + n]), b[8 + n:]
game = sys.argv[4] if len(sys.argv) > 4 else f'{ROOT}/assets/voice/{lang}.bin'; idx, data = read(game); have = {(k, i, v): (s, n) for k, L in idx.items() for i, v, s, n in L}
def kept(j): # the same man has said the same words before
    v, k, i, t = j; w = [p[x] for p in was.get(k, [])]; return have.get((k, w.index(t), v)) if t in w else None
todo = [j for j in jobs if not kept(j)]
if len(sys.argv) < 5: json.dump(todo, open(f'{TMP}/jobs-{lang}.json', 'w'), ensure_ascii=False); print(','.join(map(name, todo))); sys.exit()
new, more = read(sys.argv[3]); fresh = {(k, i, v): (s, n) for k, L in new.items() for i, v, s, n in L}; lack = [name(j) for j in todo if (j[1], j[2], j[0]) not in fresh]; assert not lack, lack
out, put, body, at = {}, {}, [], 0
def add(k, i, v, src, c): # one clip may serve several men: it is kept once
    global at
    if (id(src), c[0]) not in put: put[id(src), c[0]] = at; body.append(src[c[0]:c[0] + c[1]]); at += c[1]
    out.setdefault(k, []).append([i, v, put[id(src), c[0]], c[1]])
for j in jobs: v, k, i, _ = j; c = kept(j); add(k, i, v, data if c else more, c or fresh[k, i, v])
for k, L in idx.items():
    for i, v, s, n in L:
        if i >= 100: add(k, i, v, data, (s, n)) # the recorded soldiers (TAPE in js/lines.js)
j = json.dumps(out, separators=(',', ':')).encode(); open(game, 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(body)); print(len(todo), 'clips new,', len(jobs) - len(todo), 'kept,', at // 1024, 'KB')
