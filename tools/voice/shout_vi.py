# python shout_vi.py <raw folder>   Speaks every line of js/lines.js and the radio in Vietnamese, with the same men as in English.
# pip install voxcpm, with openbmb/VoxCPM2 from Hugging Face (Apache 2.0). Processor only: about 4 seconds for each clip with four cores and 15 GB.
# LINES=... and AGAIN=... before it: see cast.py. SEED=...: another try. What is already in the folder is skipped, so it can simply be started again.
# How a new line gets into the game: README.md in this folder.
import torch; torch.jit.script = getattr(torch.jit, 'script', lambda f, *a, **k: f) # newer torch has lost it, voxcpm still asks for it
import sys, os, glob, time, zlib, soundfile as sf
from voxcpm import VoxCPM
from cast import jobs, man, name
raw = sys.argv[1]; todo = jobs('vi', raw); n = min(int(os.environ.get('WORKERS', os.cpu_count())), max(1, len(todo))); seed = int(os.environ.get('SEED', 7)); torch.set_num_threads(1)
P = os.environ.get('VOXCPM') or glob.glob(os.path.expanduser('~/.cache/huggingface/hub/models--openbmb--VoxCPM2/snapshots/*'))[0]; tts = VoxCPM(P, enable_denoiser=False, optimize=False); SR = tts.tts_model.sample_rate
part, kids = 0, [] # the model is read once (11 GB for a moment) and shared by all workers, each of which speaks a line at a time
for p in range(1, n):
    kid = os.fork()
    if not kid: part, kids = p, []; break
    kids.append(kid)
torch.set_num_threads(max(1, os.cpu_count() // n)); t0 = time.time()
for i, j in enumerate(todo[part::n]):
    f, said = man(j[0], j[1], 'vi'); torch.manual_seed(seed * 100003 + zlib.crc32(name(j).encode()) % 99991); w = tts.generate(text=j[3], prompt_wav_path=f, prompt_text=said, reference_wav_path=f, cfg_value=3.0, inference_timesteps=10, max_len=40) # 6 steps are a second. At 2.0 the tones were less clear
    sf.write(f'{raw}/{name(j)}.wav', w, SR)
    if not part and i % 10 == 0: print('\n>>', (i + 1) * n, round(time.time() - t0), 's', flush=True)
for kid in kids: os.waitpid(kid, 0)
