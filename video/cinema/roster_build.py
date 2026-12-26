"""Voice track of the 20-million story (week/Roster.tsx). The six story lines are new and still to be recorded: put
each take in public/roster/n<id>.mp3 (manager = Mamdoh 68MRVrnQAt8vLbu0FCzw, eleven_v4, the tag is in TODO) and run
this again; until then a line keeps an estimated length, moving lips and its caption, with no sound, and the video
carries a «مسودة» mark. The rest was already recorded for the series. Usage: python3 roster_build.py"""
import json, os, re, subprocess
D = 'public/roster'; os.makedirs(f'{D}/f', exist_ok=True)
P = lambda ep, i: f'public/{ep}/f/l{i}.wav'
TODO = {
    1: '[serious] ورقة زي دي… [pause] كلّفت سلسلة مطاعم لحد 20 مليون دولار.',
    2: '[softly] في نيويورك… الشيفت كان بيتغيّر، والموظف آخر واحد يعرف.',
    3: '[serious] واحد اشتكى… وبعده التاني… لحد ما بقوا 160.',
    4: '[deep voice] والحساب؟… فلوس رايحة لحوالي 13 ألف موظف.',
    5: '[curious] وإنت يا محمد… بتبلّغني بشيفتك إزاي؟',
    9: '[warmly] وجدول الإجازات… بيوصل لكل واحد على موبايله.'}
# id, who, already recorded source (None = still to record), silence before, loudness, estimated length
L = [(1, 'M', None, .10, -16, 3.9), (2, 'M', None, 1.5, -16, 4.0), (3, 'M', None, .55, -16, 3.9), (4, 'M', None, .8, -16, 3.7), (5, 'M', None, 1.2, -16, 2.9),
     (6, 'C', P('tue3', 1), .55, -15, 0), (7, 'M', P('tue3', 2), .3, -15, 0), (8, 'M', P('tue3', 4), .9, -15, 0), (9, 'M', None, .35, -15, 3.1), (10, 'C', P('tue3', 5), .7, -14, 0),
     (11, 'M', P('fri1', 5), .75, -15, 0), (12, 'M', P('fri1', 6), .25, -15, 0), (13, 'M', P('tue2', 7), .55, -15, 0)]
run = lambda *a: subprocess.run(a, capture_output=True, text=True)
dur = lambda f: float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout)
def spread(text, a, b):  # words over [a, b], by length, with a breath after punctuation
    ws = text.split(); k = [len(re.sub(r'\W', '', w)) + 1.6 + (3 if re.search(r'…$', w) else 1.5 if re.search(r'[،؟.:]$', w) else 0) for w in ws]; T = sum(k); c = a; out = []
    for w, x in zip(ws, k):
        e = c + (b - a) * x / T; out.append((w, c, e - (b - a) * (3 if w.endswith('…') else 0) / T)); c = e
    return out
def known(src):
    ep, i = src.split('/')[1], int(src.split('/l')[-1][:-4])
    return next([(w['text'], w['start'], w['end']) for w in l['words']] for l in json.load(open(f'src/data/{ep}.json'))['lines'] if l['id'] == i)
out, t, inp, filt = [], 0.0, [], []
for i, who, src, gap, lu, est in L:
    new = src is None; src = src or f'{D}/n{i}.mp3'; t += gap
    if new: text = re.sub(r'\[[^\]]*\]\s*', '', TODO[i])
    if new and not os.path.exists(src):
        ws = spread(text, 0, est); fr = int(est * 30)
        env = [round((.35 + .45 * abs((k * 7919 % 97) / 97)) if any(a <= k / 30 < b for _, a, b in ws) else 0, 2) for k in range(fr)]; d = est
    else:
        d = dur(src); m = run('ffmpeg', '-i', src, '-af', 'loudnorm=print_format=summary', '-f', 'null', '-').stderr
        gain = lu - float(re.search(r'Input Integrated:\s+(-?[\d.]+)', m).group(1)); dst = f'{D}/f/l{i}.wav'
        trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,' if new else ''
        run('ffmpeg', '-v', 'error', '-y', '-i', src, '-af', f'{trim}volume={gain}dB,alimiter=limit=0.89:level=0', '-ar', '44100', '-ac', '1', dst); d = dur(dst)
        run('python3', 'envelope.py', dst, f'{D}/f/l{i}.env.json'); env = json.load(open(f'{D}/f/l{i}.env.json')); ws = spread(text, 0, d) if new else known(src); new = False
        inp += ['-i', dst]; n = len(filt); filt.append(f'[{n}:a]adelay={int(t * 1000)}[a{n}]')
    out.append({'id': i, 'who': who, 'start': round(t, 3), 'dur': round(d, 3), 'missing': new, 'words': [{'text': w, 'start': round(a, 3), 'end': round(b, 3)} for w, a, b in ws], 'env': env}); t += d
end = round(t + .1, 3); n = len(filt)
run('ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(filt) + ';' + ''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,apad=whole_dur={end}[o]', '-map', '[o]', '-b:a', '192k', f'{D}/voice.mp3')
N = int((end + 1) * 30); E = {'M': [0.0] * N, 'C': [0.0] * N}
for x in out:
    for k, v in enumerate(x.pop('env')):
        s = round(x['start'] * 30) + k
        if s < N: E[x['who']][s] = v
json.dump({'lines': out, 'envM': E['M'], 'envC': E['C'], 'end': end}, open('src/data/roster.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['who'], x['start'], x['dur'], 'TO RECORD' if x['missing'] else '', ' '.join(w['text'] for w in x['words']))
print('end', end, '| to record:', sum(len(TODO[x['id']]) for x in out if x['missing']), 'characters')
