"""Per-frame (30 fps) loudness envelope of a voice file, for lip-sync. Usage: python3 envelope.py in.mp3 out.json"""
import json, math, struct, subprocess, sys
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', '3000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
s = struct.unpack('<%dh' % (len(raw) // 2), raw)
env = [math.sqrt(sum(x * x for x in s[i:i + 100]) / max(1, len(s[i:i + 100]))) for i in range(0, len(s), 100)]
m = sorted(env)[int(len(env) * 0.97)] or 1
json.dump([round(min(1, e / m), 3) for e in env], open(sys.argv[2], 'w'))
print(sys.argv[2], len(env))
