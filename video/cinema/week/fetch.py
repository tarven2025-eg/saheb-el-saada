"""usage: python3 week/fetch.py status.json — downloads every finished take listed in a creative_get_flow_run_status
result into public/<ep>/l<i>.mp3, matching sessions via week/sessions.txt"""
import json, sys, subprocess, os
raw = open(sys.argv[1]).read()
try: d = json.loads(raw)
except Exception: d = json.loads(json.loads(raw)[0]['text']) if raw.startswith('[') else {}
m = {}
for l in open('week/sessions.txt'):
    p = l.split()
    if len(p) == 3: m[p[2]] = (p[0], p[1])
for g in d.get('generation_links', []):
    u = g['download_url']; s = u.split('/content_generation/')[1].split('/')[0]
    if s not in m: continue
    ep, i = m[s]; out = f'public/{ep}/l{i}.mp3'
    if os.path.exists(out) and os.path.getsize(out) > 0: continue
    os.makedirs(f'public/{ep}', exist_ok=True)
    r = subprocess.run(['curl', '-sSfL', '-o', out, u]); print(ep, i, 'ok' if r.returncode == 0 else 'FAIL')
print('all_completed', d.get('all_completed'), 'failures', d.get('has_failures'))
