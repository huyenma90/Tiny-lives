# python -I finds_pack.py <folder with find-part-take.wav> <game>/assets/voice/finds <vi|en> [find,find]
# Cleans the sergeant's reports and the commander's notes (finds.py) and packs them, one small file for each find: finds/<lang>-<find>.bin
# Both are close and dry, with no room around them. The sergeant stands to attention: firm, bright, every word pushed forward. The commander is alone with his pencil.
# File: 'VOX1', uint32 length of the index, the index as JSON { find: { part: [start, bytes, seconds, lead, spoken] } }, then the MP3 clips. lead: seconds before the words on the page begin; in the first part he calls "Reporting, sir!" there.
import sys, os, json, struct, subprocess, glob
import numpy as np
src, out, L = sys.argv[1:4]; ONLY = sys.argv[4].split(',') if len(sys.argv) > 4 else None; R = 24000; ORDER = {'t': 0, 'h': 1, 'f': 90, 'n': 91}
def ff(af, f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', af, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
EDGE = 'aresample=44100,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse'
SGT = f'{EDGE},{ {"vi": "asetrate=42336,aresample=44100,atempo=1.07,", "en": ""}[L] }highpass=f=95,equalizer=f=300:t=q:w=1:g=-2.5,equalizer=f=1700:t=q:w=1:g=3.5,equalizer=f=3100:t=q:w=1:g={ {"vi": 8, "en": 5}[L] },equalizer=f=7500:t=q:w=1.4:g=-2,acompressor=threshold=-26dB:ratio=4:attack=4:release=110:makeup=4,alimiter=limit=0.9'
CDR = f'{EDGE},highpass=f=70,equalizer=f=180:t=q:w=1:g=1.5,equalizer=f=3000:t=q:w=1.2:g=2,equalizer=f=7000:t=q:w=1.4:g=-3,acompressor=threshold=-23dB:ratio=2.5:attack=12:release=180:makeup=2'
def level(v, to): return v / max(1e-9, np.sqrt((v[np.abs(v) > 0.02] ** 2).mean())) * to
def voice(name, part, f): own = part == 'n' or name == 'last'; return level(ff(CDR if own else SGT, f), {'vi': 0.16, 'en': 0.14}[L] if own else {'vi': 0.215, 'en': 0.185}[L])
def mp3(x): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
def write(name, idx, clips): j = json.dumps(idx, separators=(',', ':')).encode(); open(f'{out}/{L}-{name}.bin', 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(clips))
if __name__ == '__main__':
    os.makedirs(out, exist_ok=True); finds = {}
    for f in sorted(glob.glob(f'{src}/*.wav')): name, part = os.path.basename(f)[:-4].split('-')[:2]; finds.setdefault(name, {}).setdefault(part, f)
    call = np.concatenate([voice('report', '0', finds.pop('report')['0']), np.zeros(int(0.32 * R))])
    for name, P in finds.items():
        if ONLY and name not in ONLY: continue
        idx, clips, at = {}, [], 0
        for part in sorted(P, key=lambda k: ORDER.get(k, 10 + int(k) if k.isdigit() else 99)):
            v = voice(name, part, P[part]); lead = call if part == 't' and name != 'last' else np.zeros(int(0.03 * R)); x = np.concatenate([lead, v, np.zeros(int(0.1 * R))]); x = np.tanh(x * 1.4) / 1.4; x = x / max(1, np.abs(x).max() / 0.89); b = mp3(x)
            idx[part] = [at, len(b), round(len(x) / R, 2), round(len(lead) / R, 2), round(len(v) / R, 2)]; clips.append(b); at += len(b)
        own = f'{src}/own-{name}.json'   # someone who speaks for himself: { part: [mp3 file, seconds] }, taken as it is
        if os.path.exists(own):
            for part, (m, secs) in json.load(open(own)).items(): b = open(m, 'rb').read(); idx[part] = [at, len(b), secs, 0, secs]; clips.append(b); at += len(b)
        write(name, {name: idx}, clips); print(L, name, len(clips), 'parts', at // 1024, 'KB', flush=True)
