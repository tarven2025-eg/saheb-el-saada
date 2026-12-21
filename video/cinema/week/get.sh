#!/bin/bash
# usage: get.sh "ep i session gen sig" ... — downloads finished ElevenLabs takes into public/<ep>/l<i>.mp3
B=https://elevenlabsusercontent.com/database/workspace/30d36395fc404c7b920e926c87c0e4e5/content_generation
while read -r ep i s g sig; do
  [ -z "$ep" ] && continue
  out=../public/$ep/l$i.mp3; mkdir -p ../public/$ep; [ -s "$out" ] && continue
  curl -sSfL -o "$out" "$B/$s/$g/content.mp3?Expires=1798059600&KeyName=assets-cdn-key-1&Signature=$sig" && echo "$ep $i ok" || echo "$ep $i FAIL"
done
