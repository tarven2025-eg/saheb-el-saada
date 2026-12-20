"""Builds the Sunday #1 voice track: time-stretches each line (pitch kept), lays them on one timeline with short gaps,
and writes src/data/sun1.json (line timings, words, per-speaker lip-sync envelopes). Missing lines become silent
placeholders of an estimated length. Usage: python3 sun1_build.py"""
import json, os, subprocess
D = 'public/sun1'; TEMPO = 1.15; GAP = 0.14; LEAD = 0.25
LINES = [  # id, speaker, est. seconds if missing, text
    (1, 'M', 0, 'يا كابتن… الولاد كلهم وصلوا؟'), (2, 'C', 0, ''), (3, 'C', 0, ''), (4, 'M', 0, ''), (5, 'C', 0, ''),
    (6, 'C', 0, ''), (7, 'C', 0, ''), (8, 'M', 1.7, 'واللي معاه إذن؟'), (9, 'C', 0, ''),
    (10, 'C', 4.2, 'وأنا كمان بشوف حضوري يوم بيوم… وأعرف اتخصملي ليه.'), (11, 'M', 0, ''), (12, 'C', 1.5, 'بالظبط يا فندم.'), (13, 'M', 0, ''),
]
words = json.load(open(f'{D}/words.json'))
os.makedirs(f'{D}/f', exist_ok=True)
dur = lambda p: float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)
out, t, inputs, filt = [], LEAD, [], []
for i, who, est, text in LINES:
    src = f'{D}/l{i}.mp3'
    if os.path.exists(src):
        dst = f'{D}/f/l{i}.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', f'atempo={TEMPO},silenceremove=start_periods=1:start_threshold=-45dB', '-ar', '44100', '-ac', '1', dst], check=True)
        d = dur(dst)
        cut = 0  # silence removed at the start is small; word times are shifted by the original first-word start
        ws = [{'text': w, 'start': round(a / TEMPO, 3), 'end': round(b / TEMPO, 3)} for w, a, b in words.get(f'l{i}', [])]
        if ws: off = ws[0]['start'] - 0.02; ws = [{**w, 'start': round(max(0, w['start'] - off), 3), 'end': round(w['end'] - off, 3)} for w in ws]
        subprocess.run(['python3', 'envelope.py', dst, f'{D}/f/l{i}.env.json'], check=True, capture_output=True)
        env = json.load(open(f'{D}/f/l{i}.env.json'))
        inputs += ['-i', dst]; filt.append(f'[{len(inputs)//2 - 1}:a]adelay={int(t*1000)}|{int(t*1000)}[a{i}]')
        out.append({'id': i, 'who': who, 'start': round(t, 3), 'dur': round(d, 3), 'words': ws, 'env': env, 'missing': False})
    else:
        d = est
        tw = text.split(' '); step = d / max(1, len(tw))
        out.append({'id': i, 'who': who, 'start': round(t, 3), 'dur': d, 'words': [{'text': w, 'start': round(k*step, 3), 'end': round((k+0.8)*step, 3)} for k, w in enumerate(tw)], 'env': [], 'missing': True})
    t += d + GAP
end = round(t, 3)
mix = ';'.join(filt) + ';' + ''.join(f'[a{x["id"]}]' for x in out if not x['missing']) + f'amix=inputs={sum(1 for x in out if not x["missing"])}:normalize=0[o]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', mix, '-map', '[o]', '-ar', '44100', '-b:a', '192k', f'{D}/voice.mp3'], check=True)
# per-speaker envelopes on the global timeline (30 fps)
n = int((end + 1) * 30); E = {'M': [0.0] * n, 'C': [0.0] * n}
for x in out:
    s = int(round(x['start'] * 30))
    for k, v in enumerate(x['env']):
        if s + k < n: E[x['who']][s + k] = v
json.dump({'lines': [{k: v for k, v in x.items() if k != 'env'} for x in out], 'envM': E['M'], 'envC': E['C'], 'end': end}, open('src/data/sun1.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['who'], x['start'], x['dur'], 'MISSING' if x['missing'] else '')
print('end', end)
