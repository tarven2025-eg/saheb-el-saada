"""Builds a weekly episode's voice track and timing data. Each line is time-stretched (pitch kept), laid on one
timeline, and its word times are estimated locally: the words are spread over the voiced parts of the line
(silences found with ffmpeg) in proportion to their length. The fixed ending reuses public/mon1/l11.mp3.
Writes public/<ep>/voice.mp3 and src/data/<ep>.json. Usage: python3 week_build.py sat2"""
import json, os, re, subprocess, sys
EP = sys.argv[1]; D = f'public/{EP}'; TEMPO = 1.12; GAP = 0.16; LEAD = 0.45
L = json.load(open('week/lines.json'))[EP]
END_TEXT = 'جرّب 14 يوم ببلاش… ivra.web.app'
os.makedirs(f'{D}/f', exist_ok=True)
dur = lambda p: float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)

def voiced(path, d):
    err = subprocess.run(['ffmpeg', '-i', path, '-af', 'silencedetect=n=-34dB:d=0.09', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    sil = list(zip(st, en + [d] * (len(st) - len(en))))
    segs, cur = [], 0.0
    for a, b in sil:
        if a - cur > 0.04: segs.append((cur, a))
        cur = b
    if d - cur > 0.04: segs.append((cur, d))
    return segs or [(0, d)]

def align(text, segs):
    ws = text.split()
    w8 = [len(re.sub(r'[^\w]', '', w)) + 1.5 for w in ws]
    tot = sum(b - a for a, b in segs); T = sum(w8)
    def at(x):  # x in voiced-seconds → real time
        for a, b in segs:
            if x <= b - a: return a + x
            x -= b - a
        return segs[-1][1]
    out, c = [], 0.0
    for w, k in zip(ws, w8):
        s = at(c / T * tot); c += k; e = at(c / T * tot - 0.001)
        out.append({'text': w, 'start': round(s, 3), 'end': round(e, 3)})
    return out

out, t, inputs, filt = [], LEAD, [], []
items = [(i + 1, who, txt, f'{D}/l{i + 1}.mp3') for i, (who, txt) in enumerate(L[:-1])] + [(len(L), 'M', END_TEXT, 'public/mon1/l11.mp3')]
for i, who, text, src in items:
    dst = f'{D}/f/l{i}.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', f'atempo={TEMPO},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-ar', '44100', '-ac', '1', dst], check=True)
    d = dur(dst)
    if src.endswith('mon1/l11.mp3'):
        w0 = json.load(open('public/mon1/words.json'))['l11']
        ws = [{'text': w, 'start': round(a / TEMPO, 3), 'end': round(b / TEMPO, 3)} for w, a, b in w0]
        off = ws[0]['start'] - 0.02; ws = [{**w, 'start': round(max(0, w['start'] - off), 3), 'end': round(w['end'] - off, 3)} for w in ws]
    else:
        ws = align(text.replace('إيفرا', 'IVRA').replace('أربعتاشر', '14'), voiced(dst, d))
    subprocess.run(['python3', 'envelope.py', dst, f'{D}/f/l{i}.env.json'], check=True, capture_output=True)
    env = json.load(open(f'{D}/f/l{i}.env.json'))
    inputs += ['-i', dst]; filt.append(f'[{len(inputs)//2 - 1}:a]adelay={int(t*1000)}|{int(t*1000)}[a{i}]')
    out.append({'id': i, 'who': who, 'start': round(t, 3), 'dur': round(d, 3), 'words': ws, 'env': env, 'missing': False})
    t += d + GAP
end = round(t, 3)
mix = ';'.join(filt) + ';' + ''.join(f'[a{x["id"]}]' for x in out) + f'amix=inputs={len(out)}:normalize=0[o]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', mix, '-map', '[o]', '-ar', '44100', '-b:a', '192k', f'{D}/voice.mp3'], check=True)
n = int((end + 1) * 30); E = {'M': [0.0] * n, 'C': [0.0] * n}
for x in out:
    s = int(round(x['start'] * 30))
    for k, v in enumerate(x['env']):
        if s + k < n: E[x['who']][s + k] = v
json.dump({'lines': [{k: v for k, v in x.items() if k != 'env'} for x in out], 'envM': E['M'], 'envC': E['C'], 'end': end}, open(f'src/data/{EP}.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['who'], x['start'], x['dur'], ' '.join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(x['words'])))
print('end', end)
