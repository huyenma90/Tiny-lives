# python shout.py <raw folder>   Speaks in English what no recorded soldier of the Army Voice Pack says: the lines of js/lines.js that unsaid() names, and the radio.
# pip install qwen-tts, with Qwen3-TTS-12Hz-1.7B-Base from Hugging Face (Apache 2.0). Processor only: about 2 seconds for each clip.
# LINES=... and AGAIN=... before it: see cast.py. PART=0/2 and PART=1/2 side by side are faster than one. What is already in the folder is skipped, so it can simply be started again.
# How a new line gets into the game: README.md in this folder.
import sys, os, glob, time, torch, soundfile as sf
from qwen_tts import Qwen3TTSModel
from cast import jobs, man, name
raw = sys.argv[1]; todo = sorted(jobs('en', raw), key=lambda j: len(j[3])); part, of = map(int, os.environ.get('PART', '0/1').split('/')); todo = todo[part::of]
torch.set_num_threads(max(1, os.cpu_count() // of)); P = os.environ.get('QWEN') or glob.glob(os.path.expanduser('~/.cache/huggingface/hub/models--Qwen--Qwen3-TTS-12Hz-1.7B-Base/snapshots/*'))[0]; tts = Qwen3TTSModel.from_pretrained(P, device_map='cpu', dtype=torch.bfloat16)
ear = {}; torch.manual_seed(int(os.environ.get('SEED', 7))); t0 = time.time(); B = int(os.environ.get('BATCH', 20)) # memory grows as it goes: two side by side ran out of 15 GB with 20
def who(j):
    f, said = man(j[0], j[1], 'en')
    if f not in ear: ear[f] = tts.create_voice_clone_prompt(ref_audio=f, ref_text=said)[0]
    return ear[f]
for a in range(0, len(todo), B):
    b = todo[a:a + B]; w, sr = tts.generate_voice_clone(text=[j[3] for j in b], language=['English'] * len(b), voice_clone_prompt=[who(j) for j in b], max_new_tokens=90) # 12 steps are a second: none of the lines needs more than 7
    for j, x in zip(b, w): sf.write(f'{raw}/{name(j)}.wav', x, sr)
    print(a + len(b), round(time.time() - t0), 's', flush=True)
