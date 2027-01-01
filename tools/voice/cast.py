# Who says what, and how. Used by shout.py (English) and shout_vi.py (Vietnamese).
# The six men in men/ are made up: five soldiers (0 to 4) and the officer on the radio (5). Qwen3-TTS-12Hz-1.7B-VoiceDesign invented them from a description in
# words ("Male soldier, thirty-five, rough gravelly baritone with grit in the throat. He yells at the top of his lungs across a deafening battlefield ...").
# Out of six tries each, those were kept whose pitch and colour lie closest to how the recorded soldiers of the Army Voice Pack deliver a line. No voice of a real
# person is copied: the pack's licence says nothing about that. Each man has up to three ways of speaking: yell, call (to men working near him) and low.
# men/<man>-<way>.mp3 is the man speaking English, men/<man>-<way>-vi.mp3 the same man speaking Vietnamese: VoxCPM2 let him
# say one Vietnamese sentence from his English sample, the clearest try let him say a few more, and the clearest two of those are the sample now. Each round lost some of the foreign accent.
import os, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
SAID = {'en': {'yell': 'Get down! They are on the left! Keep firing! Keep firing!', 'call': 'Over here! Bring the timber up! Get it done before dark!', 'low': 'Keep your eyes open. Something is moving out there.'},
        'vi': {'yell': 'Giữ vững phòng tuyến! Không ai được lùi!', 'call': 'Mang bao cát lại đây! Làm cho xong trước khi trời tối!', 'low': 'Mở mắt cho kỹ. Ngoài kia có gì đó đang động đậy.'}}
SAID_VI = {'0-call': 'Chỗ này hỏng rồi, sửa ngay! Xong rồi! Vào vị trí!', '0-yell': 'Cánh phải cần người, sang ngay! Có đạn rồi! Trở lại ngay!', '1-call': 'Chỗ này hỏng rồi, sửa ngay! Xong rồi! Vào vị trí!', '1-yell': 'Giữ ở đây! Không lùi nữa! Có đạn rồi! Trở lại ngay!', '2-call': 'Xong rồi! Vào vị trí! Dựng trạm cứu thương!', '2-yell': 'Cánh phải cần người, sang ngay! Giữ ở đây! Không lùi nữa!', '3-call': 'Chỗ này hỏng rồi, sửa ngay! Xong rồi! Vào vị trí!', '3-yell': 'Không giữ nổi đâu! Lùi lại mau! Cánh trái cần người, sang ngay!', '4-call': 'Chỗ này hỏng rồi, sửa ngay! Xong rồi! Vào vị trí!', '4-yell': 'Chúng tràn lên rồi! Rút về phía sau! Cánh trái cần người, sang ngay!'} # these men had two clear lines of the game joined for their Vietnamese sample
LOW = {'watch'} # every line that is in neither of these two is yelled
CALL = set('bags wire hedgehog teeth mines foxhole trench nest casemate mortarpit cannon tower searchlight lamp dump aid workshop hangar flak repair built fixed rebuild runs fixcar high bunker gun crew cover mount ready sniper ammo crewup wheel board depart alight fetchmore litter aidrun home mended dressed medin gather formup lead loader nocrew handless lift tofront medup r_start r_held r_dawn r_recruit r_medics r_armour r_works r_fix r_fixcar r_fixsoon r_yes'.split())
JS = """import {LINES, RADIO, VOICE, unsaid} from '%s/../../js/lines.js'; const out = [], en = '%s' === 'en';
Object.keys(LINES).forEach((k, n) => { const w = en ? unsaid(k) : LINES[k].map((_, i) => i); for (let v = 0; v < 5; v++) for (const i of w.length < 3 ? w : [w[(v + n) %% w.length], w[(v + n + 1) %% w.length]]) out.push([v, k, i, LINES[k][i][en ? 1 : 0]]); });
for (const k in RADIO) RADIO[k].forEach((p, i) => { for (const v of k === 'yes' ? [0, 1, 2, 3] : [VOICE[k] ? VOICE[k](i) : 5]) out.push([v, `r_${k}`, i, p[en ? 1 : 0]]); }); console.log(JSON.stringify(out));"""
def name(j): return f'{j[0]}-{j[1]}-{j[2]}'
def man(v, k, lang): # the sample of this man for this line, and what he says in it
    t = 'low' if k in LOW else 'call' if k in CALL else 'yell'; return f"{HERE}/men/{v}-{t}{'-vi' if lang == 'vi' else ''}.mp3", (lang == 'vi' and SAID_VI.get(f'{v}-{t}')) or SAID[lang][t]
def jobs(lang, raw):
    """What is to be spoken: [man, line, wording, words]. The whole list goes to <raw>/jobs.json, what is still missing in the folder comes back.
    LINES=gather,r_call in the environment: only these. AGAIN=3-gather-0,...: these clips once more, whether they are there or not."""
    os.makedirs(raw, exist_ok=True); J = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', JS % (HERE, lang)])); only = os.environ.get('LINES'); again = set(filter(None, os.environ.get('AGAIN', '').split(',')))
    if only: J = [j for j in J if j[1] in only.split(',')]
    json.dump(J, open(f'{raw}/jobs.json', 'w'), ensure_ascii=False); todo = [j for j in J if (name(j) in again if again else not os.path.exists(f'{raw}/{name(j)}.wav'))]; print(len(J), 'clips,', len(todo), 'to speak', flush=True); return todo
