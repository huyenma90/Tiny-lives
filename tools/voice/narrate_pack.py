# python -I narrate_pack.py <folder with film-line.wav> <out.bin> [tempo]   Cleans the narrator's lines and packs them like the soldiers' voices (pack.py).
# File: 'VOX1', uint32 length of the index, the index as JSON { film: { line: [start, bytes, seconds] } }, then the MP3 clips.
import sys, os, json, struct, subprocess, glob
src, out = sys.argv[1:3]; TEMPO = sys.argv[3] if len(sys.argv) > 3 else '1.0'
EDGE = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse'
# close, low and dry: a man remembering, not a man shouting
VO = f'aresample=44100,{EDGE},atempo={TEMPO},highpass=f=75,equalizer=f=180:t=q:w=1:g=1.5,equalizer=f=6500:t=q:w=1.4:g=-3,acompressor=threshold=-22dB:ratio=2.5:attack=12:release=180:makeup=2,loudnorm=I=-17:TP=-2:LRA=9,aresample=24000'
# Dr Vogt's voice comes off a tape: no bottom, no top, and the reels do not turn quite evenly
TAPE = VO.replace('loudnorm', 'highpass=f=260:p=2,lowpass=f=3600:p=2,vibrato=f=0.7:d=0.05,acrusher=bits=11:mix=0.25,loudnorm')
# Madame Auvray is seventy-nine: the voice a little lower and slower than it was recorded
OLD = VO.replace('aresample=44100,', 'aresample=44100,asetrate=41450,aresample=44100,', 1)
VOICE = {'tape': TAPE, 'widow': OLD}
idx, at, clips = {}, 0, []
for f in sorted(glob.glob(f'{src}/*.wav')):
    film, line = os.path.basename(f)[:-4].split('-')[:2]
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', VOICE.get(film, VO), '-ac', '1', '-ar', '24000', '-f', 's16le', '-'], capture_output=True).stdout
    b = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=pcm, capture_output=True).stdout; assert b, f
    idx.setdefault(film, {})[line] = [at, len(b), round(len(pcm) / 48000, 2)]; at += len(b); clips.append(b)
j = json.dumps(idx, separators=(',', ':')).encode(); open(out, 'wb').write(b'VOX1' + struct.pack('<I', len(j)) + j + b''.join(clips)); print(len(clips), 'lines', at // 1024, 'KB', json.dumps(idx))
