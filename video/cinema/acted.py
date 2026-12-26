"""Shared pieces for the acted stories: voices keep their own loudness, silence and real sounds carry the rest.
A story file (leave_mix.py) gives its lines, words and effects, and calls build()."""
import json, os, subprocess, wave
import numpy as np
R = 44100
def load(f, a=0, b=None):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True).stdout, '<i2') / 32768
    return x[int(a * R):int(b * R) if b else None].copy()
def fade(x, i=.012, o=.05):
    n, m = int(i * R), int(o * R); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def phone(x):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); X *= 1 / (1 + (420 / np.maximum(f, 1)) ** 6) / (1 + (f / 2900) ** 6); y = np.fft.irfft(X, len(x)); return np.tanh(y * 2.4) * .55
rng = np.random.default_rng(3)
u = lambda d: np.arange(int(d * R)) / R
rms = lambda x: np.sqrt(np.mean(x[np.abs(x) > .01] ** 2)) if (np.abs(x) > .01).any() else 1.0
def room(x, d=.9, g=.35):
    n = int(d * R); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / R * 6); k = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, 2 * k) * np.fft.rfft(ir, 2 * k))[:k]; return np.concatenate([x, np.zeros(n)]) + g * y / (np.abs(y).max() + 1e-9) * np.abs(x).max()
def key(f, d=3.2): q = u(d); return sum(a * np.exp(-q * (1.3 + h * .9)) * np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) * q) for h, a in ((1, 1), (2, .45), (3, .2), (4, .08)))
def thud(f=95, dec=26, snap=.5, sd=90): t = u(.5); return np.exp(-t * dec) * np.sin(2 * np.pi * f * t) + snap * rng.standard_normal(len(t)) * np.exp(-t * sd)
def tick(hi): q = u(.09); return np.exp(-q * 90) * np.sin(2 * np.pi * (1900 if hi else 1500) * q)
def heart(): q = u(.6); return np.exp(-q * 13) * np.sin(2 * np.pi * 47 * q) + np.concatenate([np.zeros(int(.22 * R)), .7 * np.exp(-q * 14) * np.sin(2 * np.pi * 44 * q)])[:len(q)]
def beep(f, d): return fade(np.sin(2 * np.pi * f * u(d)), .01, .03)
def put(bus, x, at, g=1.0): i = int(at * R); m = min(len(x), len(bus) - i); bus[i:i + m] += x[:m] * g

def build(D, name, L, W, end, tail, effects, lift=3.2):
    """L: id, who, take, from, to, start, level in dB, on the phone. W: words with take times. A take that is not
    recorded yet stays silent, so the picture can be drawn first."""
    N = int((end + tail) * R); voice = np.zeros(N); fx = np.zeros(N)
    for i, who, take, a, b, at, lvl, ph in L:
        if not os.path.exists(f'{D}{take}.mp3'): print('missing take', take, 'line', i); continue
        x = fade(load(f'{D}{take}.mp3', a, b)); x = phone(x) if ph else x; put(voice, x, at, 10 ** (lvl / 20) / rms(x))
    effects(fx)
    def save(x, f):
        with wave.open(f, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    mix = np.tanh((voice + fx) * 1.05); save(mix * .94, D + 'mix.wav'); save(voice, D + 'voice.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', D + 'mix.wav', '-af', f'volume={lift}dB,alimiter=limit=0.8:attack=2:release=60:level=0', '-b:a', '192k', D + 'mix.mp3'], check=True)
    FR = int((end + tail + 1) * 30); E = {'M': [0.0] * FR, 'C': [0.0] * FR}; lines = []
    db = lambda x: round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
    for i, w, _, a, b, at, *_ in L:
        s0 = int(round(at * 30)); e = [float(np.sqrt(np.mean(voice[int((s0 + k) * R / 30):int((s0 + k + 1) * R / 30)] ** 2) + 1e-12)) for k in range(int((b - a) * 30))]; top = max(sorted(e)[int(len(e) * .96)], 1e-3)
        for k, v in enumerate(e): E[w][s0 + k] = round(min(1, v / top), 3)
        lines.append({'id': i, 'who': w, 'start': at, 'dur': round(b - a, 3), 'words': [{'text': x, 'start': round(p - a, 3), 'end': round(q - a, 3)} for x, p, q in W[i]]})
        s, z = int(at * R), int((at + b - a) * R); print(i, w, at, '->', round(at + b - a, 2), 'mix', db(mix[s:z]), 'fx under it', db(fx[s:z]))
    json.dump({'lines': lines, 'envM': E['M'], 'envC': E['C'], 'end': end}, open(f'src/data/{name}.json', 'w'), ensure_ascii=False)
    print('peak', round(float(np.abs(mix).max()), 2))
