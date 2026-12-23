#!/bin/bash
cd "$(dirname "$0")"
for s in L P1 P2 P3 L2 R R2; do python3 ivra3d.py $s 2>&1 | grep -E "FRAME|Error|Traceback" >> out/ivra3d_$s.log; done
echo ALLDONE >> out/ivra3d_R2.log
