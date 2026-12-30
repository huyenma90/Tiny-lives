# python -I pack.py <raw folder> <out.bin> [tempo]   Cleans every spoken clip and packs them into one file.
# File: 'VOX1', uint32 length of the index, the index as JSON { line: [[variant, voice, start, bytes], ...] }, then the MP3 clips.
import sys, os, json, struct, subprocess, glob
from concurrent.futures import ThreadPoolExecutor
raw, out = sys.argv[1:3]; TEMPO = sys.argv[3] if len(sys.argv) > 3 else '1.08'; # 1.0 for Vietnamese, which is already read quickly
EDGE = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse'
# a little higher, quicker and harder than reading aloud: men calling over the surf
VO = f'aresample=24000,{EDGE},asetrate=24960,aresample=24000,atempo={TEMPO},highpass=f=170,equalizer=f=2600:t=q:w=1:g=5,equalizer=f=350:t=q:w=1:g=-2,acompressor=threshold=-24dB:ratio=5:attack=3:release=90:makeup=6,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=24000'
def one(f): p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', VO, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True); assert p.stdout, (f, p.stderr); return p.stdout
files = sorted(glob.glob(f'{raw}/*-*-*-0.wav')); jobs = {f'{v}-{c}-{i}' for v, c, i, _ in json.load(open(f'{raw}/jobs.json'))}; files = [f for f in files if os.path.basename(f).rsplit('-', 1)[0] in jobs]
with ThreadPoolExecutor(4) as ex: clips = list(ex.map(one, files))
idx, at = {}, 0
for f, b in zip(files, clips): v, c, i, _ = os.path.basename(f)[:-4].split('-'); idx.setdefault(c, []).append([int(i), int(v), at, len(b)]); at += len(b)
j = json.dumps(idx, separators=(',', ':')).encode(); open(out, 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(clips)); print(len(files), 'clips', at // 1024, 'KB')
