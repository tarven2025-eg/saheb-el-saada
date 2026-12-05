#!/bin/bash
# Render the video in 4 parallel parts from the stage, then join and lay music under it.
set -e
cd "$(dirname "$0")"; R="$1"; mkdir -p "$R"
TOTAL=$(python3 -c "import json;t=json.load(open('stage/timing.json'));print(int((t[-1]['start']+t[-1]['dur']+t[-1]['gap'])*30))")
Q=$(( (TOTAL + 3) / 4 ))
for i in 0 1 2 3; do a=$((i*Q)); b=$(( (i+1)*Q < TOTAL ? (i+1)*Q : TOTAL )); node render.mjs "$R/seg$i.mp4" $a $b & done; wait
printf "file '%s'\n" "$R"/seg0.mp4 "$R"/seg1.mp4 "$R"/seg2.mp4 "$R"/seg3.mp4 > "$R/list.txt"
ffmpeg -y -v error -f concat -safe 0 -i "$R/list.txt" -c copy "$R/video.mp4"
echo "$TOTAL frames"
