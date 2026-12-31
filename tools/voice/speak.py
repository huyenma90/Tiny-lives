# python speak.py vi|en [takes]   Speaks every line of js/lines.js in five voices and keeps the takes in raw/<lang>/.
# Vietnamese: pip install vieneu (VieNeu-TTS v3 Turbo). English: pip install kokoro-onnx, with Kokoro-82M's onnx/model.onnx and voices/ in kk/.
# LINES=gather,stun before it: only these lines. Pack them into a file of their own and put that into the game's with add.py.
# Run it in a scratch folder outside the game, then: python -I pack.py raw/vi <game>/assets/voice/vi.bin 1.0
import sys, json, subprocess, os, soundfile as sf, numpy as np
L = sys.argv[1]; lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {LINES} from '" + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../js/lines.js')) + "'; console.log(JSON.stringify(LINES))"]))
if os.environ.get('LINES'): lines = {k: v for k, v in lines.items() if k in os.environ['LINES'].split(',')}
VO = {'vi': ['Phạm Tuyên', 'Xuân Vĩnh', 'Quang Sơn', 'Adam', 'Minh Triết'], 'en': ['am_fenrir', 'am_michael', 'am_onyx', 'bm_george', 'am_puck']}[L]
jobs = []
for v in range(5):
    for ci, (c, vs) in enumerate(lines.items()):
        n = len(vs); pick = range(n) if n < 3 else [(v + ci) % n, (v + ci + 1) % n]
        for i in pick: jobs.append((v, c, i, vs[i][0 if L == 'vi' else 1]))
os.makedirs(f'raw/{L}', exist_ok=True); json.dump(jobs, open(f'raw/{L}/jobs.json', 'w'), ensure_ascii=False); only = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None; takes = int(sys.argv[2]) if len(sys.argv) > 2 else 2
if L == 'vi':
    from vieneu import Vieneu; tts = Vieneu(); say = lambda t, v, k: tts.infer(t, voice=VO[v], temperature=[0.8, 1.0, 0.9, 1.1, 0.7][k % 5]); SR = 48000
else:
    import onnxruntime as ort; from kokoro_onnx import Kokoro; vs = {n: np.fromfile(f'kk/voices/{n}.bin', dtype=np.float32).reshape(-1, 1, 256) for n in VO}; np.savez('kk/voices.npz', **vs); K = Kokoro('kk/onnx/model.onnx', 'kk/voices.npz'); say = lambda t, v, k: K.create(t, voice=VO[v], speed=[1.12, 1.2, 1.05][k % 3], lang='en-gb' if VO[v][0] == 'b' else 'en-us')[0]; SR = 24000
print(len(jobs), 'lines', flush=True)
for j, (v, c, i, t) in enumerate(jobs):
    for k in range(takes):
        f = f'raw/{L}/{v}-{c}-{i}-{k}.wav'
        if os.path.exists(f) and not (only and f'{v}-{c}-{i}' in only): continue
        a = np.asarray(say(t, v, k), dtype=np.float32).reshape(-1); sf.write(f, a, SR)
    if j % 40 == 0: print(j, flush=True)
print('done', flush=True)
