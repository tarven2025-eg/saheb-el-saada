#!/bin/bash
# Two render lanes in parallel: overlaps the single-threaded scene sync/denoise of one with the other's sampling.
cd "$(dirname "$0")"
nb=$(ls out/B 2>/dev/null | wc -l)
( python3 shots.py B $((nb+1)) 135 >/dev/null 2>&1; python3 shots.py D >/dev/null 2>&1 ) &
( python3 shots.py C >/dev/null 2>&1; python3 shots.py E >/dev/null 2>&1 ) &
wait
echo ALLDONE >> out/render_E.log
