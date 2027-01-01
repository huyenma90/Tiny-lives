# python speak.py [takes]   Speaks every line of js/lines.js in Vietnamese in five voices and keeps the takes in raw/vi/. English is spoken by shout.py and army.py.
# pip install vieneu (VieNeu-TTS v3 Turbo). narrate.py and finds.py also need, for English: pip install kokoro-onnx, with Kokoro-82M's onnx/model.onnx and voices/ in kk/.
# LINES=gather,stun before it: only these lines. Pack them into a file of their own and put that into the game's with add.py.
# Run it in a scratch folder outside the game, then: python -I pack.py raw/vi <game>/assets/voice/vi.bin 1.0
import sys, json, subprocess, os, soundfile as sf, numpy as np
from vieneu import Vieneu
lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {LINES} from '" + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../js/lines.js')) + "'; console.log(JSON.stringify(LINES))"]))
if os.environ.get('LINES'): lines = {k: v for k, v in lines.items() if k in os.environ['LINES'].split(',')}
VO = ['Phạm Tuyên', 'Xuân Vĩnh', 'Quang Sơn', 'Adam', 'Minh Triết']; jobs = []
for v in range(5):
    for ci, (c, vs) in enumerate(lines.items()):
        n = len(vs); pick = range(n) if n < 3 else [(v + ci) % n, (v + ci + 1) % n]
        for i in pick: jobs.append((v, c, i, vs[i][0]))
os.makedirs('raw/vi', exist_ok=True); json.dump(jobs, open('raw/vi/jobs.json', 'w'), ensure_ascii=False); takes = int(sys.argv[1]) if len(sys.argv) > 1 else 2; only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None; tts = Vieneu(); print(len(jobs), 'lines', flush=True)
for j, (v, c, i, t) in enumerate(jobs):
    for k in range(takes):
        f = f'raw/vi/{v}-{c}-{i}-{k}.wav'
        if os.path.exists(f) and not (only and f'{v}-{c}-{i}' in only): continue
        a = np.asarray(tts.infer(t, voice=VO[v], temperature=[0.8, 1.0, 0.9, 1.1, 0.7][k % 5]), dtype=np.float32).reshape(-1); sf.write(f, a, 48000)
    if j % 40 == 0: print(j, flush=True)
print('done', flush=True)
