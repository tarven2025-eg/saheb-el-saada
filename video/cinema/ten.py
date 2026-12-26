"""The ten acted stories (video/series/ten-stories.md): each one's sound. Usage: python3 ten.py guest [years …]"""
import sys
import numpy as np
from acted import *
CTA = ('../../leave/m3', 9.80, 13.2, [('جرّب', 9.87, 10.04), ('14', 10.08, 10.56), ('يوم', 10.64, 10.72), ('ببلاش…', 10.8, 11.44), ('ivra.web.app', 11.6, 13.18)])
def words(s): out = [w.split('|') for w in s.split()]; return [(w, float(a), float(b)) for w, a, b in out]
def piano(fx, at, notes, gap=1.45, g=.075):
    for k, f in enumerate(notes): put(fx, room(key(f), 1.6, .5), at + k * gap, g); put(fx, key(f / 2), at + k * gap, g * .65)
def ticks(fx, a, b, g=.045):
    for s in np.arange(a, b, 1.0): put(fx, tick(int(s) % 2), s, g)
def hearts(fx, a, b, g=.28):
    for s in np.arange(a, b, .98): put(fx, heart(), s, g)
def steps(fx, a, n=4, gap=.42, g=.34):
    for k in range(n): put(fx, room(thud(70, 34, .25, 120), .5, .3), a + k * gap, g * (1 - .16 * k))
def music(fx, a, end, g=.13): m = load('public/music.mp3', 84, 84 + end + 3.2 - a); k = len(m); put(fx, m * np.minimum(1, np.arange(k) / (1.2 * R)) * np.minimum(1, (k - np.arange(k)) / R), a, g)
def slam(): t = u(.5); x = np.exp(-t * 16) * np.sin(2 * np.pi * (70 * t + 14 * np.exp(-t * 20))) + .8 * rng.standard_normal(len(t)) * np.exp(-t * 55); x[int(.05 * R):] += .5 * x[:-int(.05 * R)]; return x
def story(name, lines, cta_at, effects):
    """lines: who, take, from, to, start, dB, phone, words"""
    os.makedirs(f'public/ten/{name}', exist_ok=True); n = len(lines) + 1; cta = (n, 'M', CTA[0], CTA[1], CTA[2], cta_at, -15.5, 0)
    L = [(i + 1, w, '../' + tk, a, b, at, db, ph) for i, (w, tk, a, b, at, db, ph, _) in enumerate(lines)] + [cta]; end = round(cta_at + CTA[2] - CTA[1] + .25, 2)
    build(f'public/ten/{name}/', name, L, {**{i + 1: words(l[7]) for i, l in enumerate(lines)}, n: CTA[3]}, end, 3.25, lambda fx: effects(fx, end))

def guest():
    def fx_(fx, end):
        put(fx, room(thud(), .4, .2), 0, .75); put(fx, load('public/sfx/papers.mp3', 0, 1.0), .5, .35)
        put(fx, room(thud(190, 40, .2, 200), .5, .3), 3.75, .22)   # the door opens a crack
        ticks(fx, 3.4, 16.8); piano(fx, 7.0, (220, 261.6, 246.9, 207.7, 174.6, 220, 207.7)); hearts(fx, 13.0, 16.2, .24)
        music(fx, 16.7, end)
        for k, f in enumerate((523.3, 659.3, 784, 1046.5)): put(fx, room(key(f, 2.2), 1.2, .4), 26.3 + k * .13, .06)
    story('guest', [
        ('M', 'm7', .10, 3.32, .05, -11.5, 0, 'الساعة|.15|.40 3|.48|.72 الفجر!|.88|1.40 وأنا|1.60|1.84 لسه|1.92|2.08 بحسب|2.20|2.40 مرتبات!|2.52|3.24'),
        ('C', 'c78', .06, 2.44, 4.1, -18, 0, 'يا|.08|.24 فندم…|.32|1.04 إنت|1.36|1.60 مروّحتش؟|1.64|2.36'),
        ('M', 'm7', 4.20, 9.20, 7.0, -15.5, 0, 'أروّح|5.30|5.52 لمين؟|5.60|6.40 بنتي|6.72|6.96 سألت|7.04|7.36 أمها:|7.48|8.0 هو|8.24|8.40 بابا|8.48|8.68 ضيف؟|8.72|9.14'),
        ('M', 'm7', 10.36, 12.72, 13.1, -20, 0, 'سمعتها…|10.44|11.20 وأنا|11.44|11.60 واقف|11.72|11.92 ورا|11.96|12.08 الباب.|12.16|12.60'),
        ('M', 'm7', 13.62, 19.76, 17.0, -16.5, 0, 'الشهر|13.76|14.08 ده|14.16|14.24 المرتبات|14.28|14.80 على|14.88|14.96 IVRA.|15.04|15.52 الحضور،|15.68|16.44 والسلف،|16.56|17.24 والخصومات…|17.28|18.20 في|18.40|18.48 صفحة|18.56|18.80 واحدة.|18.84|19.64'),
        ('M', 'm7', 20.86, 24.40, 24.1, -15, 0, 'رجعت|20.96|21.28 البيت|21.32|21.56 بدري…|21.60|22.20 جريت|22.40|22.68 عليّا|22.72|23.01 وقالت:|23.04|23.60 بابا|23.76|23.96 جه!|24.0|24.38')],
        28.5, fx_)

if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
