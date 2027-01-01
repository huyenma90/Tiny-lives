#!/bin/sh
# sh map_music.sh <uncatchable.mp3 from opengameart.org/content/uncatchable> <out.mp3>
# The music under the map of Europe: the first 110 seconds of the piece, without its silent opening. It begins very softly and ends very loud,
# so the quiet part is brought up until it is heard under a voice. The map takes 80 to 84 seconds; the rest is there for a machine that has to wait.
ffmpeg -v error -y -ss 6 -t 110 -i "$1" -af "acompressor=threshold=0.02:ratio=3:attack=300:release=2500:makeup=3,afade=t=out:st=104:d=6" -ar 44100 -ac 2 -c:a libmp3lame -b:a 96k -map_metadata -1 "$2"
