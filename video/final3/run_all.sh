#!/bin/bash
set -e; cd "$(dirname "$0")"
./build.sh
R=out/render_v; mkdir -p $R
TOTAL=$(python3 -c "import json;t=json.load(open('stage/timing.json'));print(int((t[-1]['start']+t[-1]['dur'])*30))"); Q=$(( (TOTAL + 3) / 4 ))
for i in 0 1 2 3; do a=$((i*Q)); b=$(( (i+1)*Q < TOTAL ? (i+1)*Q : TOTAL )); SIZE=1080x1920 node render.mjs "$R/seg$i.mp4" $a $b & done; wait
printf "file '%s'\n" "$PWD/$R"/seg{0,1,2,3}.mp4 > "$R/list.txt"
ffmpeg -y -v error -f concat -safe 0 -i "$R/list.txt" -c copy "$R/video.mp4"
ffmpeg -y -v error -i "$R/video.mp4" -i out/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart out/Servio_9x16.mp4
echo ALLDONE
