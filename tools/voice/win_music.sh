#!/bin/sh
# sh win_music.sh <"Night Vigil.mp3" from huggingface.co/datasets/Youmiel/FreePD-Data, music/Epic_Dramatic_mp3> <out.mp3>
# The music under the last film: the first 175 seconds of the piece as they are, so that its phrases fall where the film turns. It is silent for a moment
# while the bombs fall on the men (36 to 38 s), comes back over the smoking beach, draws breath when they stand surrounded (92 s) and when the flag comes
# down (110 s), and dies away with the picture (146 s). The rest is there for a machine that is slower than that.
# Only the distance between soft and loud is made smaller, so that the beginning is heard under a voice and the end does not drown it.
ffmpeg -v error -y -t 175 -i "$1" -map 0:a -af "acompressor=threshold=0.05:ratio=2:attack=300:release=2500:makeup=1.5,afade=t=out:st=168:d=7,alimiter=limit=0.9" -ar 44100 -ac 2 -c:a libmp3lame -b:a 96k -map_metadata -1 "$2"
