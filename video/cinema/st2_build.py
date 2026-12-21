"""Builds the Danny Meyer story ad's voice track and word timing (same local alignment as week_build.py).
Writes public/st2/voice.mp3 and src/data/st2.json. Usage: python3 st2_build.py"""
import json, os, subprocess, importlib.util, sys
D = 'public/st2'; TEMPO = 1.1; LEAD = 0.3
GAPS = {1: 0.75, 7: 0.7}  # black beats after the hook and after the fall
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
os.makedirs(f'{D}/f', exist_ok=True)
out, t, inputs, filt = [], LEAD, [], []
for i, text in enumerate(TXT, 1):
    dst = f'{D}/f/l{i}.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{D}/l{i}.mp3', '-af', f'atempo={TEMPO},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-ar', '44100', '-ac', '1', dst], check=True)
    d = g['dur'](dst)
    ws = g['align'](text, g['voiced'](dst, d))
    inputs += ['-i', dst]; filt.append(f'[{i-1}:a]adelay={int(t*1000)}|{int(t*1000)}[a{i}]')
    out.append({'id': i, 'who': 'M', 'start': round(t, 3), 'dur': round(d, 3), 'words': ws})
    t += d + GAPS.get(i, 0.28)
end = round(t - GAPS.get(len(TXT), 0.28), 3)
mix = ';'.join(filt) + ';' + ''.join(f'[a{x["id"]}]' for x in out) + f'amix=inputs={len(out)}:normalize=0[o]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', mix, '-map', '[o]', '-ar', '44100', '-b:a', '192k', f'{D}/voice.mp3'], check=True)
json.dump({'lines': out, 'envM': [], 'envC': [], 'end': end}, open('src/data/st2.json', 'w'), ensure_ascii=False)
for x in out: print(x['id'], x['start'], x['dur'], ' '.join(f"{k}:{w['text']}@{w['start']}" for k, w in enumerate(x['words'])))
print('end', end)
