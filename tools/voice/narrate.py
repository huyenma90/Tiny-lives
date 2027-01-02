# python narrate.py vi|en <voice,voice...> [takes] [film or film:line,line]   Reads the story of the films (STORY in js/i18n.js) aloud; takes go to nar/<lang>/<voice>/.
# The films are read by one man (Đức Trí, bm_lewis), the map of Europe ('map') by the same man, by itself; the tutorial ('tut') and the question before it ('ask') by the sergeant (Thiện Minh, bm_daniel): record each by itself and add it with narrate_add.py.
# Dr Vogt on his tape (js/clues.js, `voice`) is recorded the same way, by itself, and packed by finds_pack.py. The rest of the commander's file is read by another man: finds.py
# pip install vieneu (VieNeu-TTS v3 Turbo) and, for English, kokoro-onnx, with Kokoro-82M's onnx/model.onnx and voices/ in kk/.
# Afterwards: python -I narrate_pack.py nar/<lang>/<voice> <game>/assets/voice/story-<lang>.bin
import sys, json, subprocess, os, soundfile as sf, numpy as np
L = sys.argv[1]; voices = sys.argv[2].split(','); takes = int(sys.argv[3]) if len(sys.argv) > 3 else 3
S = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "globalThis.document={documentElement:{}}; const {STORY} = await import('" + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../js/i18n.js')) + "'); const { CLUES } = await import('" + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../js/clues.js')) + "'); const own = CLUES.filter((c) => c.voice).map((c) => [c.id, c.lines]); console.log(JSON.stringify({ all: { ...STORY, ...Object.fromEntries(own) }, own: ['tut', 'ask', ...own.map((c) => c[0])] }))"])); OWN = ['map', *S['own']]; S = S['all']
# what a voice should say where the subtitle is written another way
SAID = {'Normandie, tháng 6 năm 1944.': 'Noóc-măng-đi, tháng sáu, năm một nghìn chín trăm bốn mươi bốn.', 'Berlin': 'Béc-lin', 'năm 1942': 'năm một nghìn chín trăm bốn mươi hai', 'Tháng 3,': 'Tháng ba,', 'Tháng 11 ': 'Tháng mười một ', 'Tên tôi là Anselm Vogt': 'Tên tôi là An-xem Phốc', 'đổi gen': 'đổi gien', 'winter of 1942': 'winter of nineteen forty-two', 'Normandy, June 1944.': 'Normandy. June, nineteen forty-four.'}
# names and years only the Vietnamese voice stumbles over, and a name only the English one does
SAID_VI = {'Weber': 'Vê-bơ', 'năm 1939': 'năm một nghìn chín trăm ba mươi chín', 'Năm 1941': 'Năm một nghìn chín trăm bốn mươi mốt', 'Năm 1944': 'Năm một nghìn chín trăm bốn mươi bốn', 'Ngày 1 tháng 9': 'Ngày một tháng chín', 'Hitler': 'Hít-le', 'Moskva': 'Mát-xơ-cơ-va', 'Mỹ và Canada tập trung': 'Mỹ và Ca-na-đa, tập trung', 'Canada': 'Ca-na-đa'} # without the comma he rests inside the name and runs its end into the next word: "Ca-na, đa tập trung"
SAID_EN = {'Weber': 'Vayber'}
jobs = []; FILM, _, ONE = sys.argv[4].partition(':') if len(sys.argv) > 4 else ('', '', '')
for film, ls in S.items():
    if FILM and film != FILM or not FILM and film in OWN: continue
    for i, l in enumerate(ls):
        t = l[0 if L == 'vi' else 1]
        if not t or ONE and str(i) not in ONE.split(','): continue
        for a, b in SAID.items(): t = t if a == 'Berlin' and L == 'en' else t.replace(a, b)
        for a, b in (SAID_VI if L == 'vi' else SAID_EN).items(): t = t.replace(a, b)
        jobs.append((film, i, t))
if L == 'vi':
    from vieneu import Vieneu; tts = Vieneu(); SR = 48000; say = lambda t, v, k: tts.infer(t, voice=v, temperature=[0.7, 0.85, 0.6, 0.95][k % 4], max_new_frames=600)
else:
    from kokoro_onnx import Kokoro; vs = {n: np.fromfile(f'kk/voices/{n}.bin', dtype=np.float32).reshape(-1, 1, 256) for n in voices}; np.savez('kk/nar.npz', **vs); K = Kokoro('kk/onnx/model.onnx', 'kk/nar.npz'); SR = 24000; say = lambda t, v, k: K.create(t, voice=v, speed=[0.86, 0.9, 0.82][k % 3], lang='en-gb' if v[0] == 'b' else 'en-us')[0]
for v in voices:
    d = f"nar/{L}/{v.replace(' ', '_')}"; os.makedirs(d, exist_ok=True); json.dump(jobs, open(f'{d}/jobs.json', 'w'), ensure_ascii=False)
    for film, i, t in jobs:
        for k in range(takes):
            f = f'{d}/{film}-{i}-{k}.wav'
            if not os.path.exists(f): sf.write(f, np.asarray(say(t, v, k), dtype=np.float32).reshape(-1), SR)
    print('done', v, flush=True)
