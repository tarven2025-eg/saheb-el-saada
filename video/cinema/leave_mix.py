"""«أبويا مات!»: the acted sound. Script: video/series/story-06-leave.md. Usage: python3 leave_mix.py"""
import numpy as np
from acted import *
def ev(s, a, b):  # words spread evenly, until the real take gives its own times
    ws = s.split(); d = (b - a) / len(ws); return [(w, round(a + k * d, 2), round(a + (k + .9) * d, 2)) for k, w in enumerate(ws)]
L = [(1, 'C', 'c1', .12, 3.36, .05, -11.5, 0), (2, 'M', 'm1', .04, 1.30, 3.35, -12, 0), (3, 'C', 'c1', 4.36, 8.0, 4.95, -16.5, 0),
     (4, 'M', 'm1', 2.40, 4.24, 11.3, -20, 0), (5, 'M', 'm1', 5.22, 10.56, 14.0, -18, 0),
     (6, 'C', 'c2', 0, 4.4, 20.4, -17, 1), (7, 'C', 'c2', 6, 8.4, 26.0, -17, 1), (8, 'C', 'c2', 10, 12.4, 29.8, -18.5, 1),
     (9, 'M', 'm2', 0, 2.8, 33.6, -19, 0), (10, 'M', 'm2', 4, 5.8, 37.4, -18.5, 0), (11, 'M', 'm2', 7, 11.2, 41.0, -17.5, 0),
     (12, 'M', 'm3', 0, 9.6, 46.6, -16, 0), (13, 'M', 'm3', 10, 15, 57.0, -15.5, 0)]
W = {1: [('أبويا', .16, .56), ('مات!', .80, 1.24), ('وأنا', 1.44, 1.68), ('واقف', 1.76, 2.0), ('هنا', 2.08, 2.24), ('بخدم', 2.32, 2.64), ('الناس!', 2.72, 3.32)],
     2: [('إنت', .08, .16), ('مقلتليش', .24, .68), ('حاجة!', .72, 1.24)], 3: [('قلتلك…', 4.6, 5.4), ('قلتلك', 6.24, 6.64), ('تلات', 6.72, 6.96), ('مرات', 7.04, 7.36), ('يا', 7.4, 7.44), ('فندم.', 7.52, 7.98)],
     4: [('قالّي؟…', 2.56, 3.39), ('إمتى؟', 3.6, 4.2)], 5: [('فتحت', 5.36, 5.76), ('جروب', 5.84, 6.08), ('الشغل…', 6.16, 7.0), ('300', 7.28, 7.92), ('رسالة…', 8.0, 8.88), ('ما', 9.28, 9.36), ('قريتش', 9.4, 9.68), ('منهم', 9.76, 10.0), ('حاجة.', 10.08, 10.54)],
     6: ev('يا فندم… أبويا دخل العناية. ممكن أجازة بكرة؟', 0, 4.4), 7: ev('يا فندم… بيسأل عليا.', 6, 8.4), 8: ev('يا فندم… أرجوك.', 10, 12.4),
     9: ev('وأنا رديت عليه… بلايك.', 0, 2.8), 10: ev('من غير ما أسمع.', 4, 5.8), 11: ev('كان محتاج مني كلمة واحدة… موافق.', 7, 11.2),
     12: ev('من يومها… الأجازة مش رسالة تضيع في جروب. على IVRA بتوصلّي طلب: مين، وإمتى، وليه. ويفضل مستني… لحد ما أرد.', 0, 9.6), 13: ev('جرّب 14 يوم ببلاش… ivra.web.app', 10, 15)}
S = {n: next(l[5] for l in L if l[0] == n) for n in W}; E = {l[0]: l[5] + l[4] - l[3] for l in L}
END = round(E[13] + .25, 2)
def effects(fx):
    put(fx, room(thud(), .4, .2), 0, .8)                                             # his tray hits the counter
    for k, s in enumerate((9.0, 9.42, 9.84, 10.26)): put(fx, room(thud(70, 34, .25, 120), .5, .3), s, .34 - .06 * k)   # he walks away
    put(fx, room(thud(620, 60, .3, 200), .4, .3), E[3] + .15, .30)                      # the badge on the wood
    for s in np.arange(10.7, S[6] - .4, 1.0): put(fx, tick(int(s) % 2), s, .045)
    q = u(.35); pop = np.exp(-q * 22) * (np.sin(2 * np.pi * 660 * q) + .6 * np.sin(2 * np.pi * 990 * q))
    for k in range(9): put(fx, pop, 15.5 + k * (.30 - .015 * k), .07 + .008 * k)       # the messages pile up
    for n in (6, 7, 8):                                                              # one voice note after the other
        put(fx, beep(880, .09), S[n] - .28, .10); put(fx, beep(660, .09), E[n] + .06, .07)
        a = np.convolve(rng.standard_normal(int((E[n] - S[n]) * R)), np.ones(60) / 60, 'same'); put(fx, fade(a, .1, .1), S[n], .035)
        for s in np.arange(S[n] + .1, E[n], 1.05 - .12 * (n - 6)): put(fx, beep(1040, .10), s, .032)   # the ward behind him
    for s in np.arange(S[8] + .5, E[10] + .4, .98): put(fx, heart(), s, .26 + .22 * max(0, min(1, (s - S[8]) / 8)))
    put(fx, pop, S[9] + .4 * (E[9] - S[9]) + 1.0, .16); put(fx, load('public/sfx/boom.wav'), E[10] + .12, .5)
    for k, f in enumerate((220, 261.6, 329.6, 311.1, 220, 261.6, 246.9, 207.7)): put(fx, room(key(f), 1.6, .5), 10.8 + k * 1.5, .07); put(fx, key(f / 2), 10.8 + k * 1.5, .05)
    for k, f in enumerate((174.6, 220, 261.6, 246.9)): put(fx, room(key(f), 1.6, .5), S[11] - .5 + k * 1.35, .08); put(fx, key(f / 2), S[11] - .5 + k * 1.35, .05)
    m = load('public/music.mp3', 84, 84 + END + 3.2 - S[12] + .3); k = len(m); put(fx, m * np.minimum(1, np.arange(k) / (1.2 * R)) * np.minimum(1, (k - np.arange(k)) / R), S[12] - .3, .13)
build('public/leave/', 'leave', L, W, END, 3.25, effects)
