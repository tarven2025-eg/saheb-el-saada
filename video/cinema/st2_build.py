"""Builds the Danny Meyer story ad's voice track and word timing. The narration is ONE continuous take (voice
«Mamdoh», ElevenLabs eleven_v4) so it flows without cuts; line bounds below were read from its pauses, and words
are spread over the voiced parts of each line (same local alignment as week_build.py).
Writes public/st2/voice.mp3 and src/data/st2.json. Usage: python3 st2_build.py"""
import json, os, re, subprocess, importlib.util, sys
D = 'public/st2'; LEAD = 0.3
SRC = f'{D}/full_mamdoh.mp3'
B = [(0, 5.27), (6.84, 10.01), (10.87, 16.29), (16.79, 21.86), (22.33, 28.66), (28.88, 32.10), (32.46, 40.75), (41.15, 46.26), (46.69, 50.02), (50.36, 55.17), (55.43, 64.95)]
TXT = [
    'لحظة لحظة… واحد قرر يعدل في المرتبات… فمشي منه أحسن ناسه؟',
    'نيويورك… أكتوبر، 2015.',
    'راجل عنده مطاعم من أشهر مطاعم المدينة… والويترز عنده بياخدوا بقشيش يقلب الشهر.',
    'بس جوه المطبخ… الطباخ اللي واقف على النار نفس الساعات… مرتبه ثابت.',
    'فقرر قرار جريء… مفيش بقشيش خالص. الأسعار تعلى… والكل ياخد مرتب.',
    'الجرايد كلها اتكلمت عنه… وقالوا: ده العدل.',
    'بس الويترز الشاطرين… اللي اتعودوا على بقشيش كبير… واحد مشي… والتاني… لحد 40% من ناس الصالة القدام.',
    'فضل يحاول خمس سنين… وفي 2020… رجّع البقشيش تاني.',
    'الراجل ده اسمه داني ماير… صاحب شيك شاك.',
    'الدرس؟ الموظف مش بيحكم على نيتك… بيحكم على اللي بيوصل في إيده.',
    'عشان كده في IVRA… كل موظف شايف مرتبه بند بند، وكل خصم بسببه… قبل القبض. جرّب 14 يوم ببلاش… ivra.web.app',
]
sys.argv = ['x', 'mon1']
spec = importlib.util.spec_from_file_location('wb', 'week_build.py')
src = open('week_build.py').read().split('out, t, inputs, filt')[0]
src = src.replace("L = json.load(open('week/lines.json'))[EP]", 'L = []').replace("os.makedirs(f'{D}/f', exist_ok=True)", '')
g = {}; exec(src, g)
SPK = {'2015.': 'ألفين وخمستاشر', '40%': 'أربعين في المية', '2020…': 'ألفين وعشرين', 'IVRA…': 'إيفرا', '14': 'أربعتاشر', 'ivra.web.app': 'إيفرا دوت ويب دوت آب'}
def align(text, segs):  # like week_build.align, but each word weighs what is actually spoken
    ws = text.split()
    w8 = [len(re.sub(r'[^\w]', '', SPK.get(w, w))) + 1.5 * len(SPK.get(w, w).split()) + (2.5 if re.search(r'[…؟.،:]$', w) else 0) for w in ws]
    tot = sum(b - a for a, b in segs); T = sum(w8)
    def at(x):
        for a, b in segs:
            if x <= b - a: return a + x
            x -= b - a
        return segs[-1][1]
    out, c = [], 0.0
    for w, k in zip(ws, w8):
        s0 = at(c / T * tot); c += k; e = at(c / T * tot - 0.001)
        out.append({'text': w, 'start': round(s0, 3), 'end': round(e, 3)})
    return out
os.makedirs(f'{D}/f', exist_ok=True)
out = []
for i, (text, (a, b)) in enumerate(zip(TXT, B), 1):
    dst = f'{D}/f/l{i}.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-to', str(b), '-i', SRC, '-ar', '44100', '-ac', '1', dst], check=True)
    d = b - a
    out.append({'id': i, 'who': 'M', 'start': round(LEAD + a, 3), 'dur': round(d, 3), 'words': align(text, g['voiced'](dst, d))})
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-af', f'adelay={int(LEAD*1000)}|{int(LEAD*1000)},loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-b:a', '192k', f'{D}/voice.mp3'], check=True)
end = round(LEAD + B[-1][1], 3)
json.dump({'lines': out, 'envM': [], 'envC': [], 'end': end}, open('src/data/st2.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['start'], x['dur'], ' '.join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(x['words'])))
print('end', end)
