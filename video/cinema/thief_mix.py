"""«إنت حرامي!»: the whole scene as sound. The voices keep their own loudness (a shout is a shout, a whisper is a
whisper); silence, a slammed door, a clock, a paper and a phone carry the rest. Writes public/thief/mix.mp3 (preview),
voice.wav and cues.json for the picture. Usage: python3 thief_mix.py"""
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
END = 58.2; N = int(END * R); voice = np.zeros(N); fx = np.zeros(N); rng = np.random.default_rng(3)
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
json.dump([{'id': i, 'who': w, 'start': at, 'dur': round(b - a, 3)} for i, w, _, a, b, at, _, _ in L], open(D + 'cues.json', 'w'))
db = lambda x: round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
for i, w, _, a, b, at, *_ in L: s, e = int(at * R), int((at + b - a) * R); print(i, w, at, 'mix', db(mix[s:e]), 'fx under it', db(fx[s:e]))
print('peak', round(float(np.abs(mix).max()), 2))
