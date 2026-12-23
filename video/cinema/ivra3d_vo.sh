#!/bin/bash
# Builds public/ivra3d_audio/vo.wav (45 s) from the single ElevenLabs take (Mamdoh, eleven_multilingual_v2: steadier than v4, no tremble), placing each line on the timeline.
# Clean 15 ms fades on every cut (no clicks); the one sped-up line uses rubberband (formant-preserving), not atempo.
set -e; cd "$(dirname "$0")/public/ivra3d_audio"
SEG=( "0:5.3:4.5:1" "5.75:6.75:11.6:1" "7.15:8.3:14.25:1" "8.75:9.88:16.9:1" "9.88:22.91:19.0:1.1" "22.91:26.62:31.0:1" "26.62:33.85:37.5:1" )
FC=""; MIX=""; i=0
for s in "${SEG[@]}"; do IFS=: read a b at tp <<<"$s"; d=$(python3 -c "print(($b-$a)/$tp)")
  st=""; [ "$tp" != "1" ] && st=",rubberband=tempo=$tp:pitchq=quality:formant=preserved:transients=smooth"
  FC+="[0:a]atrim=$a:$b,asetpts=N/SR/TB$st,afade=t=in:d=0.015,afade=t=out:st=$(python3 -c "print(max(0,$d-0.03))"):d=0.03,adelay=$(python3 -c "print(int($at*1000))")[s$i];"
  MIX+="[s$i]"; i=$((i+1)); done
ffmpeg -y -v error -i vo_raw_v2.mp3 -filter_complex "${FC}${MIX}amix=inputs=$i:normalize=0,apad=whole_dur=45,atrim=0:45" -ar 44100 -ac 1 vo.wav
