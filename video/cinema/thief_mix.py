"""«إنت حرامي!»: the whole scene as sound. The voices keep their own loudness (a shout is a shout, a whisper is a
whisper); silence, a slammed door, a clock, a paper and a phone carry the rest. Writes public/thief/mix.mp3 (preview),
voice.wav, and src/data/thief.json (words, lips) for the picture. Usage: python3 thief_mix.py"""
import json, subprocess, wave
import numpy as np
R = 44100; D = 'public/thief/'
def load(f, a=0, b=None):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True).stdout, '<i2') / 32768
    return x[int(a * R):int(b * R) if b else None].copy()
def fade(x, i=.012, o=.05):
    n, m = int(i * R), int(o * R); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def phone(x):  # as heard in the handset
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); X *= 1 / (1 + (420 / np.maximum(f, 1)) ** 6) / (1 + (f / 2900) ** 6); y = np.fft.irfft(X, len(x)); return np.tanh(y * 2.4) * .55
rms = lambda x: np.sqrt(np.mean(x[np.abs(x) > .01] ** 2))
# id, who, take, from, to, start, level in dB, on the phone
L = [(1, 'M', 'm1', .18, 1.78, .06, -11.5, 0), (2, 'C', 'c1', .20, 2.98, 1.86, -14.5, 0), (3, 'C', 'c1', 3.66, 6.60, 4.85, -15.5, 0),
     (4, 'M', 'm1', 3.98, 7.60, 10.4, -19, 0), (5, 'M', 'm1', 8.88, 13.15, 15.1, -20, 0), (6, 'M', 'm1', 14.50, 17.42, 20.5, -18, 0), (7, 'M', 'm1', 18.48, 19.36, 24.35, -19, 0),
     (8, 'M', 'm2', .08, 4.10, 28.9, -17, 0), (9, 'C', 'c1', 7.66, 10.95, 33.9, -18, 1), (10, 'M', 'm2', 4.95, 8.80, 39.4, -17.5, 0),
     (11, 'M', 'm2', 9.52, 16.92, 44.6, -16, 0), (12, 'M', 'm2', 16.94, 22.10, 52.4, -15.5, 0)]
END = 61.2; N = int(END * R); voice = np.zeros(N); fx = np.zeros(N); rng = np.random.default_rng(3)
def put(bus, x, at, g=1.0): i = int(at * R); m = min(len(x), N - i); bus[i:i + m] += x[:m] * g
for i, who, take, a, b, at, lvl, ph in L:
    x = fade(load(f'{D}{take}.mp3', a, b)); x = phone(x) if ph else x; put(voice, x, at, 10 ** (lvl / 20) / rms(x))
u = lambda d: np.arange(int(d * R)) / R
def room(x, d=.9, g=.35): n = int(d * R); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / R * 6); L2 = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, 2 * L2) * np.fft.rfft(ir, 2 * L2))[:L2]; return np.concatenate([x, np.zeros(n)]) + g * y / (np.abs(y).max() + 1e-9) * np.abs(x).max()
t = u(.5); slam = np.exp(-t * 16) * np.sin(2 * np.pi * (70 * t + 14 * np.exp(-t * 20))) + .8 * rng.standard_normal(len(t)) * np.exp(-t * 55); slam[int(.05 * R):] += .5 * slam[:-int(.05 * R)]
fist = np.exp(-t * 26) * np.sin(2 * np.pi * 95 * t) + .5 * rng.standard_normal(len(t)) * np.exp(-t * 90)
put(fx, room(fist, .4, .2), 0, .75); put(fx, room(slam), 8.15, .95)
for s in np.arange(9.4, 24.2, 1.0): q = u(.09); put(fx, np.exp(-q * 90) * np.sin(2 * np.pi * (1900 if int(s) % 2 else 1500) * q), s, .045)
put(fx, load('public/sfx/papers.mp3', 0, 1.0), 19.75, .5)
for s in np.arange(17.6, 26.4, .98): q = u(.6); put(fx, np.exp(-q * 13) * np.sin(2 * np.pi * 47 * q) + np.concatenate([np.zeros(int(.22 * R)), .7 * np.exp(-q * 14) * np.sin(2 * np.pi * 44 * q)])[:len(q)], s, .22 + .3 * max(0, (s - 17.6) / 8.8))
put(fx, load('public/sfx/boom.wav'), 25.25, .5)
for s in (26.7,): q = u(1.25); put(fx, fade((np.sin(2 * np.pi * 425 * q)) * .9, .02, .05), s, .09)
for k in range(3): q = u(.32); put(fx, fade(np.sin(2 * np.pi * 425 * q), .01, .02), 37.55 + k * .56, .10)
# a lonely piano: it stops dead on «بخطي أنا», and comes back at the end of the call
def key(f, d=3.2): q = u(d); return sum(a * np.exp(-q * (1.3 + h * .9)) * np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) * q) for h, a in ((1, 1), (2, .45), (3, .2), (4, .08)))
for s, f in ((9.9, 220), (11.4, 261.6), (12.9, 329.6), (14.4, 311.1), (15.9, 220), (17.4, 261.6), (18.9, 246.9), (20.4, 207.7), (21.9, 220), (23.2, 174.6), (39.0, 174.6), (40.4, 220), (41.8, 261.6), (43.2, 246.9)): put(fx, room(key(f), 1.6, .5), s, .075); put(fx, key(f / 2), s, .05)
m = load('public/music.mp3', 84, 84 + END - 44.3); k = len(m); g = np.minimum(1, np.arange(k) / (1.2 * R)) * np.minimum(1, (k - np.arange(k)) / (1.0 * R)); put(fx, m * g, 44.3, .13)
def save(x, f):
    with wave.open(f, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
mix = np.tanh((voice + fx) * 1.05); save(mix * .94, D + 'mix.wav'); save(voice, D + 'voice.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', D + 'mix.wav', '-af', 'volume=3.2dB,alimiter=limit=0.8:attack=2:release=60:level=0', '-b:a', '192k', D + 'mix.mp3'], check=True)
W = {1: [('اطلع', .20, .36), ('بره!', .40, .86), ('إنت', .96, 1.22), ('حرامي!', 1.28, 1.78)],
     2: [('والله', .88, 1.30), ('العظيم', 1.36, 1.72), ('ما', 1.76, 1.88), ('أخدت', 1.92, 2.18), ('حاجة', 2.20, 2.46), ('يا', 2.48, 2.60), ('فندم!', 2.64, 2.96)],
     3: [('أنا', 3.68, 3.86), ('أبيع', 3.88, 4.12), ('خمس', 4.16, 4.44), ('سنين…', 4.48, 5.10), ('بـ600', 5.36, 6.10), ('جنيه؟!', 6.16, 6.58)],
     4: [('خمس', 4.02, 4.42), ('سنين', 4.48, 4.76), ('شغال', 4.80, 5.16), ('معايا…', 5.20, 5.70), ('وطردته', 6.44, 6.98), ('في', 7.00, 7.10), ('دقيقة.', 7.12, 7.56)],
     5: [('بالليل…', 8.92, 9.86), ('وأنا', 10.16, 10.36), ('بقفل', 10.40, 10.70), ('المطعم…', 10.76, 11.24), ('حطيت', 12.00, 12.42), ('إيدي', 12.44, 12.66), ('في', 12.68, 12.78), ('جيبي.', 12.80, 13.10)],
     6: [('ورقة…', 14.54, 15.04), ('سلفة', 15.70, 16.12), ('600', 16.24, 16.60), ('جنيه', 16.64, 16.86), ('لكريم.', 16.88, 17.36)], 7: [('بخطي', 18.52, 18.98), ('أنا.', 19.04, 19.30)],
     8: [('ألو…', .16, .76), ('محمد؟', .96, 1.48), ('أنا', 2.30, 2.48), ('غلطان.', 2.52, 3.20), ('ارجع.', 3.44, 4.02)],
     9: [('خلاص', 7.70, 8.08), ('يا', 8.10, 8.20), ('فندم…', 8.24, 8.78), ('أنا', 9.52, 9.70), ('اشتغلت', 9.72, 10.10), ('في', 10.12, 10.28), ('مكان', 10.32, 10.50), ('تاني.', 10.52, 10.85)],
     10: [('خسرت', 5.01, 5.40), ('أحسن', 5.44, 5.80), ('كابتن', 5.84, 6.20), ('عندي…', 6.24, 7.00), ('بسبب', 7.12, 7.56), ('ورقة', 7.60, 7.80), ('نسيتها', 7.84, 8.18), ('في', 8.20, 8.30), ('جيبي.', 8.32, 8.70)],
     11: [('من', 9.60, 9.72), ('يومها…', 9.76, 10.45), ('مفيش', 10.50, 10.78), ('ورق.', 10.80, 11.30), ('أي', 11.36, 11.56), ('سلفة', 11.60, 11.96), ('أو', 12.00, 12.12), ('خصم', 12.16, 12.44), ('على', 12.48, 12.60), ('IVRA:', 12.64, 13.20), ('مين،', 13.40, 13.64), ('وكام،', 13.68, 14.24), ('وإمتى.', 14.32, 14.96), ('والموظف', 15.10, 15.56), ('بيشوفها', 15.60, 15.94), ('في', 15.96, 16.02), ('ساعتها.', 16.04, 16.86)],
     12: [('جرّب', 16.96, 17.22), ('14', 17.24, 17.62), ('يوم', 17.65, 18.02), ('ببلاش…', 18.04, 18.80), ('ivra.web.app', 18.88, 22.05)]}
FR = int((END + 1) * 30); E = {'M': [0.0] * FR, 'C': [0.0] * FR}; lines = []
for i, w, _, a, b, at, *_ in L:
    s0 = int(round(at * 30)); e = [float(np.sqrt(np.mean(voice[int((s0 + k) * R / 30):int((s0 + k + 1) * R / 30)] ** 2) + 1e-12)) for k in range(int((b - a) * 30))]; top = sorted(e)[int(len(e) * .96)] or 1
    for k, v in enumerate(e): E[w][s0 + k] = round(min(1, v / top), 3)
    lines.append({'id': i, 'who': w, 'start': at, 'dur': round(b - a, 3), 'words': [{'text': x, 'start': round(p - a, 3), 'end': round(q - a, 3)} for x, p, q in W[i]]})
json.dump({'lines': lines, 'envM': E['M'], 'envC': E['C'], 'end': 57.95}, open('src/data/thief.json', 'w'), ensure_ascii=False)
db = lambda x: round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
for i, w, _, a, b, at, *_ in L: s, e = int(at * R), int((at + b - a) * R); print(i, w, at, 'mix', db(mix[s:e]), 'fx under it', db(fx[s:e]))
print('peak', round(float(np.abs(mix).max()), 2))
