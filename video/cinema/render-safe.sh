#!/bin/bash
# Like render-all.sh, but re-renders any part that came out missing (a browser can die silently) before muxing.
set -e
cd "$(dirname "$0")"
OUT=${1:?output path}
T=$(mktemp -d)
TOTAL=${TOTAL:?set TOTAL frames}
Q=$(( (TOTAL + 3) / 4 ))
range() { local a=$(( $1 * Q )) b=$(( ($1 + 1) * Q - 1 )); [ $b -ge $TOTAL ] && b=$(( TOTAL - 1 )); echo "$a-$b"; }
for i in 0 1 2 3; do MUTED=1 CONC=1 node render.mjs "$T/p$i.mp4" "$(range $i)" > "$T/log$i" 2>&1 & done
CODEC=aac node render.mjs "$T/audio.aac" > "$T/loga" 2>&1 &
wait
for i in 0 1 2 3; do
  for try in 1 2; do [ -s "$T/p$i.mp4" ] && break; echo "retry part $i"; MUTED=1 CONC=1 node render.mjs "$T/p$i.mp4" "$(range $i)" > "$T/log$i" 2>&1 || true; done
done
for try in 1 2; do [ -s "$T/audio.aac" ] && break; CODEC=aac node render.mjs "$T/audio.aac" > "$T/loga" 2>&1 || true; done
printf "file '%s'\n" "$T"/p0.mp4 "$T"/p1.mp4 "$T"/p2.mp4 "$T"/p3.mp4 > "$T/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$T/list.txt" -i "$T/audio.aac" -map 0:v -map 1:a -c copy -shortest "$OUT"
echo "done $OUT $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")"
