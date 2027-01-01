# python hear.py <raw folder> [name,name,...]   Listens to what shout.py recorded (Whisper small.en: pip install faster-whisper librosa) and names every clip whose words,
# length or pitch are off. Give those names back to shout.py as AGAIN=... with another SEED=..., into another folder, and keep the better one.
import sys, os, json, re, difflib, numpy as np, librosa
from concurrent.futures import ProcessPoolExecutor
raw = sys.argv[1]; only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None; FAIR = {'centre': 'center', 'armour': 'armor', 'defence': 'defense', 'til': 'till', 'okay': 'ok'}
def bare(s): return ' '.join(FAIR.get(w, w) for w in re.sub(r"[^a-z' ]", ' ', s.lower().replace('-', ' ')).replace("'", '').split())
def setup():
    global M; from faster_whisper import WhisperModel; M = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=2)
def hear(j):
    v, k, i, text = j; n = f'{v}-{k}-{i}'; y, _ = librosa.load(f'{raw}/{n}.wav', sr=16000); e = librosa.feature.rms(y=y, frame_length=1024, hop_length=160)[0]; on = np.where(e > e.max() * 0.03)[0]; sec = (on[-1] - on[0]) / 100
    s, _ = M.transcribe(np.pad(y, (4000, 8000)).astype(np.float32), beam_size=5, language='en', temperature=0, condition_on_previous_text=False); got = ' '.join(x.text.strip() for x in s)
    f = librosa.yin(y[on[0] * 160:on[-1] * 160 + 800], fmin=70, fmax=600, sr=16000); a, b = bare(text), bare(got); return n, text, got, round(difflib.SequenceMatcher(None, a.replace(' ', ''), b.replace(' ', '')).ratio(), 2), round(sec, 2), round(float(np.median(f)))
if __name__ == '__main__':
    jobs = [j for j in json.load(open(f'{raw}/jobs.json')) if os.path.exists(f'{raw}/{j[0]}-{j[1]}-{j[2]}.wav') and (not only or f'{j[0]}-{j[1]}-{j[2]}' in only)]
    with ProcessPoolExecutor(2, initializer=setup) as ex: r = list(ex.map(hear, jobs, chunksize=8))
    json.dump(r, open(f'{raw}/heard.json', 'w')); bad = [q for q in r if q[3] < 0.86 or q[4] > 1.2 + 0.095 * len(q[1]) or q[4] < 0.028 * len(q[1])]
    for q in bad: print(*q, sep=' | ')
    print(len(r), 'heard,', len(bad), 'to do again:', ','.join(q[0] for q in bad))
