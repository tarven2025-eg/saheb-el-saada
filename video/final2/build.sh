#!/bin/bash
# Full re-export: timing from VO -> wave envelope -> render 1080p30 frames (4 workers) -> cues -> mix -> master.
# Needs: demo stage served on :8768 (cd stage && python3 -m http.server 8768), ffmpeg, node playwright, numpy.
set -e; cd "$(dirname "$0")"; R=${1:-out/render}; mkdir -p "$R" out
python3 timing.py; python3 mix.py env
TOTAL=$(python3 -c "import json;t=json.load(open('stage/timing.json'));print(int((t[-1]['start']+t[-1]['dur'])*30))")
Q=$(( (TOTAL + 3) / 4 ))
for i in 0 1 2 3; do a=$((i*Q)); b=$(( (i+1)*Q < TOTAL ? (i+1)*Q : TOTAL )); node render.mjs "$R/seg$i.mp4" $a $b & done; wait
printf "file '%s'\n" "$PWD/$R"/seg0.mp4 "$PWD/$R"/seg1.mp4 "$PWD/$R"/seg2.mp4 "$PWD/$R"/seg3.mp4 > "$R/list.txt"
ffmpeg -y -v error -f concat -safe 0 -i "$R/list.txt" -c copy "$R/video.mp4"
node events.mjs; python3 mix.py mix
ffmpeg -y -v error -i out/mix_raw.wav -af loudnorm=I=-14:TP=-1.0:LRA=9 -ar 48000 out/mix.wav
ffmpeg -y -v error -i "$R/video.mp4" -i out/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart out/Final_Presentation.mp4
ffmpeg -y -v error -i out/voiceover_raw.wav -af loudnorm=I=-16:TP=-1.0 -ar 48000 out/Voiceover.wav
echo "done $TOTAL frames"
