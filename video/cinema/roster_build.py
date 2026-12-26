"""Voice track of the 20-million story (week/Roster.tsx). Lines 1-5 are one take of the manager (Mamdoh, eleven_v4,
serious > soft > serious > deep > curious) cut at its own pauses; the rest was already recorded for the series, line 9
being the captain (Haytham) from the penalty episode. Usage: python3 roster_build.py"""
import json, os, re, subprocess
D = 'public/roster'; os.makedirs(f'{D}/f', exist_ok=True)
P = lambda ep, i: f'public/{ep}/f/l{i}.wav'
R = f'{D}/story_raw.mp3'
# id, who, source, from, to, silence before, loudness, words in source seconds (None = the ones the series already has)
L = [(1, 'M', R, .05, 4.86, .10, -16, [('ورقة', .08, .42), ('زي', .52, .68), ('دي…', .80, 1.24), ('كلّفت', 1.60, 2.02), ('سلسلة', 2.08, 2.42), ('مطاعم', 2.48, 2.90), ('لحد', 2.96, 3.30), ('20', 3.36, 3.86), ('مليون', 3.92, 4.26), ('دولار.', 4.32, 4.82)]),
     (2, 'M', R, 5.86, 10.46, 1.5, -16, [('في', 5.89, 5.95), ('نيويورك…', 5.96, 6.72), ('الشيفت', 6.96, 7.38), ('كان', 7.44, 7.56), ('بيتغيّر،', 7.60, 8.40), ('والموظف', 8.52, 9.10), ('آخر', 9.28, 9.62), ('واحد', 9.68, 9.94), ('يعرف.', 9.96, 10.42)]),
     (3, 'M', R, 11.30, 15.42, .5, -16, [('واحد', 11.33, 11.48), ('اشتكى…', 11.52, 12.24), ('وبعده', 12.36, 12.70), ('التاني…', 12.76, 13.44), ('لحد', 13.52, 13.88), ('ما', 13.92, 14.06), ('بقوا', 14.12, 14.36), ('160.', 14.40, 15.36)]),
     (4, 'M', R, 16.11, 20.16, .8, -16, [('والحساب؟…', 16.14, 16.96), ('فلوس', 17.12, 17.46), ('رايحة', 17.48, 17.78), ('لحوالي', 17.80, 18.30), ('13', 18.44, 19.00), ('ألف', 19.12, 19.40), ('موظف.', 19.44, 20.08)]),
     (5, 'M', R, 20.60, None, 1.2, -16, [('وإنت', 20.63, 20.84), ('يا', 20.88, 21.10), ('محمد…', 21.25, 21.68), ('بتبلّغني', 21.76, 22.20), ('بشيفتك', 22.24, 22.60), ('إزاي؟', 22.64, 23.26)]),
     (6, 'C', P('tue3', 1), 0, None, .55, -15, None), (7, 'M', P('tue3', 2), 0, None, .3, -15, None), (8, 'M', P('tue3', 4), 0, None, .9, -15, None),
     (9, 'C', P('sat2', 8), 0, 1.60, .5, -14, [('وأنا', 0, .30), ('بيوصلني', .31, .79), ('إشعار', .80, 1.12), ('على', 1.13, 1.25), ('طول.', 1.26, 1.50)]),
     (10, 'C', P('tue3', 5), 0, None, 1.3, -14, None),
     (11, 'M', P('fri1', 5), 0, None, .75, -15, None), (12, 'M', P('fri1', 6), 0, None, .25, -15, None), (13, 'M', P('tue2', 7), 0, None, .55, -15, None)]
run = lambda *a: subprocess.run(a, capture_output=True, text=True)
dur = lambda f: float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout)
def known(src):
    ep, i = src.split('/')[1], int(src.split('/l')[-1][:-4])
    return next([(w['text'], w['start'], w['end']) for w in l['words']] for l in json.load(open(f'src/data/{ep}.json'))['lines'] if l['id'] == i)
out, t, inp, filt = [], 0.0, [], []
for i, who, src, a, b, gap, lu, ws in L:
    b = b or dur(src); ws = ws or known(src); d = b - a; t += gap; dst = f'{D}/f/l{i}.wav'
    m = run('ffmpeg', '-i', src, '-af', f'atrim={a}:{b},loudnorm=print_format=summary', '-f', 'null', '-').stderr
    gain = lu - float(re.search(r'Input Integrated:\s+(-?[\d.]+)', m).group(1))
    run('ffmpeg', '-v', 'error', '-y', '-i', src, '-af', f'atrim={a}:{b},asetpts=PTS-STARTPTS,volume={gain}dB,alimiter=limit=0.89:level=0,afade=t=in:d=0.012,afade=t=out:st={d - .04}:d=0.04', '-ar', '44100', '-ac', '1', dst)
    run('python3', 'envelope.py', dst, f'{D}/f/l{i}.env.json'); inp += ['-i', dst]; n = len(filt); filt.append(f'[{n}:a]adelay={int(t * 1000)}[a{n}]')
    out.append({'id': i, 'who': who, 'start': round(t, 3), 'dur': round(d, 3), 'missing': False, 'words': [{'text': w, 'start': round(max(0, x - a), 3), 'end': round(y - a, 3)} for w, x, y in ws], 'env': json.load(open(f'{D}/f/l{i}.env.json'))}); t += d
end = round(t + .1, 3); n = len(filt)
run('ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(filt) + ';' + ''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,apad=whole_dur={end}[o]', '-map', '[o]', '-b:a', '192k', f'{D}/voice.mp3')
N = int((end + 1) * 30); E = {'M': [0.0] * N, 'C': [0.0] * N}
for x in out:
    for k, v in enumerate(x.pop('env')):
        s = round(x['start'] * 30) + k
        if s < N: E[x['who']][s] = v
json.dump({'lines': out, 'envM': E['M'], 'envC': E['C'], 'end': end}, open('src/data/roster.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['who'], x['start'], x['dur'], ' '.join(w['text'] for w in x['words']))
print('end', end)
