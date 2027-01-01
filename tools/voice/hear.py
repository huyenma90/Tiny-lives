# python hear.py <en|vi> <raw folder> [name,name,...]   Listens to what shout.py or shout_vi.py recorded and names every clip whose words or length are off.
# pip install faster-whisper librosa. English is heard by Whisper small.en. Vietnamese is heard by PhoWhisper small, which knows the tones well and writes down exactly what it hears
# (mad1999/pho-whisper-small-ct2), and where that is too far from the line, by Whisper large-v3-turbo as well (deepdml/faster-whisper-large-v3-turbo-ct2): the mark is the mean of both.
# What they heard is kept in <raw>/heard.json: [name, words, heard, mark from 0 to 1, seconds, pitch]. retake.py records the bad ones again and keeps the better take.
import sys, os, json, re, difflib, numpy as np, librosa
from concurrent.futures import ProcessPoolExecutor
FAIR = {'centre': 'center', 'armour': 'armor', 'defence': 'defense', 'til': 'till', 'okay': 'ok'}; EARS = {'en': ['small.en'], 'vi': ['mad1999/pho-whisper-small-ct2', 'deepdml/faster-whisper-large-v3-turbo-ct2']}; M = {}; GOOD = {'en': 0.86, 'vi': 0.9}
def bare(s, lang):
    if lang == 'en': return ''.join(FAIR.get(w, w) for w in re.sub(r"[^a-z' ]", ' ', s.lower().replace('-', ' ')).replace("'", '').split())
    return ' '.join(re.sub(r'[^\w ]', ' ', s.lower()).split()).replace('xung phong', 'sung phong') # the north says x like s
def listen(lang, ear, y):
    from faster_whisper import WhisperModel
    if ear not in M: M[ear] = WhisperModel(EARS[lang][ear], device='cpu', compute_type='int8', cpu_threads=1)
    s, _ = M[ear].transcribe(np.pad(y, (4000, 8000)).astype(np.float32), beam_size=5, language=lang, temperature=0, condition_on_previous_text=False, without_timestamps=True); return ' '.join(x.text.strip() for x in s)
def hear(a):
    lang, f, n, text = a; y, _ = librosa.load(f, sr=16000); e = librosa.feature.rms(y=y, frame_length=1024, hop_length=160)[0]; on = np.where(e > e.max() * 0.03)[0]; sec = (on[-1] - on[0]) / 100; got, mark = [], []
    for ear in range(len(EARS[lang])):
        got.append(listen(lang, ear, y)); mark.append(difflib.SequenceMatcher(None, bare(text, lang), bare(got[-1], lang)).ratio())
        if mark[-1] >= 0.93: mark = mark[-1:]; break
    f0 = librosa.yin(y[on[0] * 160:on[-1] * 160 + 800], fmin=70, fmax=600, sr=16000); return n, text, ' / '.join(got), round(float(np.mean(mark)), 3), round(sec, 2), round(float(np.median(f0)))
def off(q, lang): n = len(q[1]); return q[3] < GOOD[lang] or q[4] > 1.2 + 0.095 * n or q[4] < 0.028 * n
def hear_all(lang, todo, workers=os.cpu_count()): # todo: [file, name, words]
    with ProcessPoolExecutor(workers) as ex: return list(ex.map(hear, [(lang, *t) for t in todo], chunksize=4))
if __name__ == '__main__':
    lang, raw = sys.argv[1:3]; only = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None; names = [(f'{v}-{k}-{i}', t) for v, k, i, t in json.load(open(f'{raw}/jobs.json'))]
    r = hear_all(lang, [(f'{raw}/{n}.wav', n, t) for n, t in names if os.path.exists(f'{raw}/{n}.wav') and (not only or n in only)]); json.dump(r, open(f'{raw}/heard.json', 'w'), ensure_ascii=False); bad = [q for q in r if off(q, lang)]
    for q in bad: print(*q, sep=' | ')
    print(len(r), 'heard,', len(bad), 'to do again:', ','.join(q[0] for q in bad))
