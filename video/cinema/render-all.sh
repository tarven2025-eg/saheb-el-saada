#!/bin/bash
# Parallel render: 4 independent browsers (concurrency 1 each) avoids GPU tile corruption, then mux audio.
set -e
cd "$(dirname "$0")"
OUT=${1:-../../video-output/servio-cinematic-raw.mp4}
T=$(mktemp -d)
TOTAL=${TOTAL:?set TOTAL frames}
Q=$(( (TOTAL + 3) / 4 ))
for i in 0 1 2 3; do
  a=$(( i * Q )); b=$(( (i + 1) * Q - 1 )); [ $b -ge $TOTAL ] && b=$(( TOTAL - 1 ))
  MUTED=1 CONC=1 node render.mjs "$T/p$i.mp4" "$a-$b" > "$T/log$i" 2>&1 &
done
CODEC=aac node render.mjs "$T/audio.aac" > "$T/loga" 2>&1 &
wait
printf "file '%s'\n" "$T"/p0.mp4 "$T"/p1.mp4 "$T"/p2.mp4 "$T"/p3.mp4 > "$T/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$T/list.txt" -i "$T/audio.aac" -map 0:v -map 1:a -c copy -shortest "$OUT"
echo "done $OUT"
