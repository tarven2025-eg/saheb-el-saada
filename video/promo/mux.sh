#!/bin/bash
# Join rendered segments, add the mixed audio, and export 1080p + a lighter 720p copy.
set -e
R="$1"; OUT="$2"
printf "file '%s'\n" "$R/seg0.mp4" "$R/seg1.mp4" "$R/seg2.mp4" "$R/seg3.mp4" > "$R/list.txt"
ffmpeg -y -v error -f concat -safe 0 -i "$R/list.txt" -c copy "$R/video.mp4"
ffmpeg -y -v error -i "$R/video.mp4" -i "$R/mix.wav" -map 0:v -map 1:a -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest "$OUT/فيديو-بيع-صاحب-السعادة.mp4"
ffmpeg -y -v error -i "$OUT/فيديو-بيع-صاحب-السعادة.mp4" -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$OUT/فيديو-بيع-صاحب-السعادة-موبايل.mp4"
ls -la "$OUT"
