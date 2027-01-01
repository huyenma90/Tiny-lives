# python shout.py <raw folder>   Speaks in English what no recorded soldier of the Army Voice Pack says: the lines of js/lines.js that unsaid() names, and the radio.
# pip install qwen-tts, with Qwen3-TTS-12Hz-1.7B-Base from Hugging Face (Apache 2.0). Processor only: about 2 seconds for each clip.
# The six men in men/ are made up. Qwen3-TTS-12Hz-1.7B-VoiceDesign invented them from a description in words ("Male soldier, thirty-five, rough gravelly baritone
# with grit in the throat. He yells at the top of his lungs across a deafening battlefield ..."). Out of six tries each, those were kept whose pitch and colour lie
# closest to how the recorded soldiers deliver a line. No voice of a real person is copied: the pack's licence says nothing about that.
# Each man has up to three ways of speaking: yell, call (to men working near him) and low. LINES=gather,r_call before it: only these. AGAIN=3-gather-0,...: these clips once more. PART=0/2 and PART=1/2 side by side are faster than one.
import sys, os, json, subprocess, glob, time, torch, soundfile as sf
from qwen_tts import Qwen3TTSModel
HERE = os.path.dirname(os.path.abspath(__file__)); raw = sys.argv[1]; os.makedirs(raw, exist_ok=True)
SAID = {'yell': 'Get down! They are on the left! Keep firing! Keep firing!', 'call': 'Over here! Bring the timber up! Get it done before dark!', 'low': 'Keep your eyes open. Something is moving out there.'}
LOW = {'watch'}; CALL = set('bags wire hedgehog teeth mines foxhole trench nest casemate mortarpit cannon tower searchlight lamp dump aid workshop hangar flak repair built fixed rebuild runs fixcar high bunker gun crew cover mount ready sniper ammo crewup wheel board depart alight fetchmore litter aidrun home mended dressed medin gather formup lead loader nocrew handless lift tofront medup r_start r_held r_dawn r_recruit r_medics r_armour r_works r_fix r_fixcar r_fixsoon r_yes'.split())
js = "import {LINES, RADIO, VOICE, unsaid} from '" + os.path.join(HERE, '../../js/lines.js') + """'; const out = [];
Object.keys(LINES).forEach((k, n) => { const w = unsaid(k); for (let v = 0; v < 5; v++) for (const i of w.length < 3 ? w : [w[(v + n) % w.length], w[(v + n + 1) % w.length]]) out.push([v, k, i, LINES[k][i][1]]); });
for (const k in RADIO) RADIO[k].forEach((p, i) => { for (const v of k === 'yes' ? [0, 1, 2, 3] : [VOICE[k] ? VOICE[k](i) : 5]) out.push([v, `r_${k}`, i, p[1]]); }); console.log(JSON.stringify(out));"""
jobs = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js])); only = os.environ.get('LINES')
if only: jobs = [j for j in jobs if j[1] in only.split(',')]
json.dump(jobs, open(f'{raw}/jobs.json', 'w')); again = set(filter(None, os.environ.get('AGAIN', '').split(','))); name = lambda j: f'{j[0]}-{j[1]}-{j[2]}'
todo = [j for j in jobs if (name(j) in again if again else not os.path.exists(f'{raw}/{name(j)}.wav'))]; todo.sort(key=lambda j: len(j[3])); part, of = map(int, os.environ.get('PART', '0/1').split('/')); todo = todo[part::of]; print(len(jobs), 'clips,', len(todo), 'to speak', flush=True)
torch.set_num_threads(max(1, os.cpu_count() // of)); P = os.environ.get('QWEN') or glob.glob(os.path.expanduser('~/.cache/huggingface/hub/models--Qwen--Qwen3-TTS-12Hz-1.7B-Base/snapshots/*'))[0]; tts = Qwen3TTSModel.from_pretrained(P, device_map='cpu', dtype=torch.bfloat16)
man = {}; torch.manual_seed(int(os.environ.get('SEED', 7))); t0 = time.time(); B = int(os.environ.get('BATCH', 20)) # memory grows as it goes: two side by side ran out of 15 GB with 20. What is already spoken is skipped, so it can simply be started again
def who(v, k):
    t = 'low' if k in LOW else 'call' if k in CALL else 'yell'
    if (v, t) not in man: man[v, t] = tts.create_voice_clone_prompt(ref_audio=f'{HERE}/men/{v}-{t}.mp3', ref_text=SAID[t])[0]
    return man[v, t]
for a in range(0, len(todo), B):
    b = todo[a:a + B]; w, sr = tts.generate_voice_clone(text=[j[3] for j in b], language=['English'] * len(b), voice_clone_prompt=[who(j[0], j[1]) for j in b], max_new_tokens=90) # 12 steps are a second: none of the lines needs more than 7
    for j, x in zip(b, w): sf.write(f'{raw}/{name(j)}.wav', x, sr)
    print(a + len(b), round(time.time() - t0), 's', flush=True)
