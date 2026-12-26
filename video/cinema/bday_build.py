"""Builds the voice track of the birthday story (week/Bday.tsx): one new take of the manager telling the story
(ElevenLabs eleven_v4, voice Mamdoh, sad → soft) and one of the captain (voice Haytham), cut at its own pauses, then lines already recorded for the series.
The silences between the lines carry the feeling, so each one is set by hand. Usage: python3 bday_build.py"""
import json, os, subprocess
D = 'public/bday'; os.makedirs(f'{D}/f', exist_ok=True); R = f'{D}/story_raw.mp3'
P = lambda ep, i: f'public/{ep}/f/l{i}.wav'
# who, source, from, to, silence before, loudness, words (text, start, end) in source seconds
L = [
 ('M', R, .42, 3.50, .10, -16, [('شاب', .44, .60), ('طلب', .64, .98), ('برجر', 1.08, 1.40), ('في', 1.44, 1.56), ('عيد', 1.60, 1.72), ('ميلاده…', 1.76, 2.40), ('ومات.', 2.80, 3.45)]),
 ('C', f'{D}/how_raw.mp3', 0, 1.50, .85, -16, [('مات؟!', .02, .50), ('إزاي؟', .98, 1.47)]),
 ('M', R, 4.10, 6.42, .8, -16, [('قال', 4.12, 4.26), ('للكابتن:', 4.28, 4.92), ('عندي', 5.25, 5.55), ('حساسية', 5.62, 6.02), ('لبن…', 6.06, 6.40)]),
 ('M', R, 6.72, 9.45, .45, -16, [('والفراخ', 6.76, 7.25), ('متتبّلة', 7.32, 7.78), ('في', 7.82, 7.90), ('لبن،', 7.92, 8.25), ('ومحدش', 8.56, 9.05), ('قاله.', 9.10, 9.42)]),
 ('M', R, 9.90, 11.75, 1.0, -17, [('كان', 9.94, 10.12), ('عنده', 10.16, 10.45), ('18', 10.52, 11.28), ('سنة.', 11.32, 11.70)]),
 ('M', R, 12.08, 13.79, 1.7, -16, [('لو', 12.12, 12.28), ('سألك', 12.32, 12.68), ('إنت', 12.72, 12.92), ('يا', 12.96, 13.10), ('محمد؟', 13.14, 13.76)]),
 ('C', P('tue2', 1), 1.88, 4.10, .75, -16, [('أممم…', 1.93, 2.50), ('هسأل', 2.90, 3.17), ('المطبخ', 3.18, 3.55), ('وأرجعلك.', 3.56, 4.02)]),
 ('M', P('tue2', 4), 0, None, 1.0, -15, None), ('M', P('tue2', 5), 0, None, .18, -15, None),
 ('C', P('tue2', 6), 0, None, 1.35, -12.5, None),
 ('M', P('fri1', 5), 1.40, None, .75, -15, [('والحضور', 1.42, 2.00), ('يتحسب', 2.01, 2.45), ('لوحده.', 2.46, 2.90)]),
 ('M', P('sat2', 6), .58, None, .25, -15, [('من', .60, .78), ('النهارده،', .80, 1.24), ('مفيش', 1.55, 1.95), ('جزاء', 1.97, 2.33), ('من', 2.35, 2.57), ('غير', 2.59, 2.88), ('اسم', 2.90, 3.19), ('وسبب.', 3.21, 3.58)]),
 ('M', P('fri1', 6), 0, None, .25, -15, None),
 ('M', P('tue2', 7), 0, None, .55, -15, None)]
def known(src):
    ep, i = src.split('/')[1], int(src.split('/l')[-1][:-4])
    return next([(w['text'], w['start'], w['end']) for w in l['words']] for l in json.load(open(f'src/data/{ep}.json'))['lines'] if l['id'] == i)
dur = lambda f: float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
out, t, inp, filt = [], 0.0, [], []
# the captain's reaction came later: it is line 14, so the scenes keep their numbers
IDS = [1, 14, *range(2, 14)]
for i, (who, src, a, b, gap, lu, ws) in enumerate(L, 1):
    dst = f'{D}/f/l{i}.wav'; b = b or dur(src); ws = ws or known(src); d = b - a
    lvl = [l for l in subprocess.run(['ffmpeg', '-i', src, '-af', f'atrim={a}:{b},loudnorm=print_format=summary', '-f', 'null', '-'], capture_output=True, text=True).stderr.splitlines() if 'Input Integrated' in l][0]
    gain = lu - float(lvl.split(':')[1].split()[0])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', f'atrim={a}:{b},asetpts=PTS-STARTPTS,volume={gain}dB,alimiter=limit=0.89:level=0,afade=t=in:d=0.012,afade=t=out:st={d - .04}:d=0.04', '-ar', '44100', '-ac', '1', dst], check=True)
    subprocess.run(['python3', 'envelope.py', dst, f'{D}/f/l{i}.env.json'], check=True, capture_output=True)
    t += gap; inp += ['-i', dst]; ms = int(t * 1000); filt.append(f'[{i - 1}:a]adelay={ms}[a{i}]')
    out.append({'id': IDS[i - 1], 'who': who, 'start': round(t, 3), 'dur': round(d, 3), 'words': [{'text': w, 'start': round(max(0, x - a), 3), 'end': round(y - a, 3)} for w, x, y in ws], 'env': json.load(open(f'{D}/f/l{i}.env.json'))})
    t += d
end = round(t + .1, 3)
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(filt) + ';' + ''.join(f'[a{i + 1}]' for i in range(len(L))) + f'amix=inputs={len(L)}:normalize=0[o]', '-map', '[o]', '-b:a', '192k', f'{D}/voice.mp3'], check=True)
n = int((end + 1) * 30); E = {'M': [0.0] * n, 'C': [0.0] * n}
for x in out:
    for k, v in enumerate(x.pop('env')):
        s = round(x['start'] * 30) + k
        if s < n: E[x['who']][s] = v
json.dump({'lines': out, 'envM': E['M'], 'envC': E['C'], 'end': end}, open('src/data/bday.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['who'], x['start'], x['dur'], ' '.join(w['text'] for w in x['words']))
print('end', end)
