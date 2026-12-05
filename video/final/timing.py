# Scene timing from the real voice-over lengths (audio/vo/<id>.mp3); falls back to an estimate.
import json, os, re, subprocess
D = os.path.dirname(os.path.abspath(__file__))
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
out, t = [], 0.0
for s in json.load(open(f'{D}/vo_script.json')):
    p = f'{D}/audio/vo/{s["id"]}.mp3'
    vo = dur(p) if os.path.exists(p) else len(re.sub(r'\[[^\]]*\]', '', s['text']).strip()) / 13.5
    d = max(s['min'], s['vo_start'] + vo + 0.45)
    out.append({'id': s['id'], 'start': round(t, 3), 'dur': round(d, 3), 'vo_start': s['vo_start'], 'vo_len': round(vo, 3), 'vo_real': os.path.exists(p)})
    t += d
json.dump(out, open(f'{D}/stage/timing.json', 'w'), ensure_ascii=False, indent=1)
print(f'total {t:.2f}s', [o['dur'] for o in out])
