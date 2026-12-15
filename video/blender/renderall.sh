#!/bin/bash
cd "$(dirname "$0")"
for s in A B C D E; do python3 shots.py $s 2>&1 | grep -E "FRAME|Error|Traceback" >> out/render_$s.log; done
echo ALLDONE >> out/render_E.log
