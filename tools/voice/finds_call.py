# python -I finds_call.py <report-0-take.wav> <game>/assets/voice/finds <vi|en>   Gives every report another call at its beginning ("Báo cáo thiếu úy!", finds.py), without the recordings of the reports themselves.
# The call lies before the words of the first part and a silence of 0.32 s behind it (finds_pack.py): it is cut off there, and the new one is put in its place. All the other clips stay as they are.
import sys, os, glob, json, struct, subprocess
wav, out, L = sys.argv[1:4]; sys.argv[1:] = ['', out, L]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, finds_pack as P
from finds_pack import R
LATE = 1105   # samples by which an MP3 comes out of the decoder later than it went in
new = np.concatenate([P.voice('report', '0', wav), np.zeros(int(0.32 * R))]); new = np.tanh(new * 1.4) / 1.4
for f in sorted(glob.glob(f'{out}/{L}-*.bin')):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; (name, idx), = json.loads(b[8:8 + n]).items(); d = b[8 + n:]; clips = {k: d[c[0]:c[0] + c[1]] for k, c in idx.items()}; s, size, secs, lead, said = idx['t']
    if name == 'last': continue   # his own page: nobody reports it
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', '-', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], input=clips['t'], capture_output=True, check=True).stdout, np.float32); cut = int(lead * R) + LATE
    x = np.concatenate([new, x[cut:cut + int((secs - lead) * R)]]); clips['t'] = P.mp3(x / max(1, np.abs(x).max() / 0.89)); at = 0
    for k, c in idx.items():
        if k == 't': c[1:] = [len(clips[k]), round(len(x) / R, 2), round(len(new) / R, 2), said]
        c[0] = at; c[1] = len(clips[k]); at += c[1]
    P.write(name, {name: idx}, clips.values()); print(name, idx['t'], flush=True)
