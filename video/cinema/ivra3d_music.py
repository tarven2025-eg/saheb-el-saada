"""Original electronic corporate soundtrack for the IVRA 3D commercial (45 s), synthesised from scratch with numpy.
Writes public/ivra3d_audio/music.wav. 112 BPM, A minor -> C major lift at the solution."""
import numpy as np, wave
SR = 44100; DUR = 45.0; N = int(SR * DUR); BPM = 112; BEAT = 60 / BPM
rng = np.random.default_rng(3)
L = np.zeros(N); R = np.zeros(N)
def add(sig, t, pan=0.0, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N: return
    s = sig[:j - i] * g
    L[i:j] += s * (1 - pan) * 0.7071 * 1.4142 / 2 * 1.0 + s * 0.0
    R[i:j] += s * (1 + pan) * 0.5
    L[i:j] += s * (1 - pan) * 0.5 - s * (1 - pan) * 0.5  # keep equal-power-ish (left handled above)
def env(n, a, d):
    t = np.arange(n) / SR; e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d); return e
def note(m): return 440 * 2 ** ((m - 69) / 12)
def kick():
    n = int(0.45 * SR); t = np.arange(n) / SR; f = 45 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 0.9
def hat(o=False):
    n = int((0.25 if o else 0.06) * SR); x = rng.standard_normal(n); x = np.diff(np.r_[0, x])
    return x * np.exp(-np.arange(n) / SR * (12 if o else 60)) * 0.12
def clap():
    n = int(0.25 * SR); x = rng.standard_normal(n); x = np.convolve(x, np.ones(6) / 6, 'same') - np.convolve(x, np.ones(40) / 40, 'same')
    return x * np.exp(-np.arange(n) / SR * 18) * 0.35
def pad(ms, dur):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for dt in (0.0,):  # single voice: detuned copies beat and sound like a tremble
            f = note(m) * 2 ** (dt / 12); s += (2 * ((t * f) % 1) - 1) * 0.5 + np.sin(2 * np.pi * f * t)
    k = np.exp(-np.linspace(0, 1, 200) * 6); k /= k.sum(); s = np.convolve(s, k, 'same')  # soft low-pass
    a = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.8)
    return s * a / (len(ms) * 2) * 0.5
def pluck(m, dur=0.35):
    n = int(dur * SR); t = np.arange(n) / SR; f = note(m)
    s = np.sin(2 * np.pi * f * t + 0.8 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 18))
    return s * env(n, 0.003, 0.12) * 0.22
def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = note(m)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * env(n, 0.005, dur * 0.7) * 0.45
def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
    k = np.ones(30) / 30; x = x - np.convolve(x, k, 'same'); return x * (t / dur) ** 2 * 0.12
def mono(sig, t, g=1.0, pan=0.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N or j <= i: return
    s = sig[:j - i] * g; L[i:j] += s * (1 - pan) ; R[i:j] += s * (1 + pan)
# chord progression per bar (4 beats)
AM = [57, 60, 64]; F = [53, 57, 60]; C = [55, 60, 64]; G = [55, 59, 62]; EM = [52, 55, 59]
bar = 4 * BEAT
def chord_at(t):
    if t < 19: prog = [AM, F, AM, EM]
    else: prog = [F, C, G, AM]
    return prog[int(t / bar) % 4]
t = 0.0
# pads all the way
while t < DUR:
    ch = chord_at(t); mono(pad([m - 12 for m in ch] + [ch[0]], bar + 0.6), t, 0.9 if t > 4 else 0.6); t += bar
# arp from 4 s, bass from 11 s, drums from 19 s (hats from 11), break at 37
b = 0
while b * BEAT / 2 < DUR:
    tt = b * BEAT / 2; ch = chord_at(tt)
    if 4 <= tt < 44:
        seq = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24]
        g = 0.7 if tt < 11 else 1.0
        if 37 <= tt < 38.5: g = 0.0
        mono(pluck(seq[b % 4]), tt, g, pan=(-0.35 if b % 2 else 0.35))
    if 11 <= tt < 37 and b % 2 == 0:
        mono(bass(ch[0] - 24, BEAT * 0.9), tt, 1.0)
    if 11 <= tt < 37 and b % 2 == 1: mono(hat(), tt, 0.8 if tt < 19 else 1.0, pan=0.25)
    if 19 <= tt < 37:
        if b % 2 == 0: mono(kick(), tt, 1.0)
        if b % 4 == 2: mono(clap(), tt, 0.8)
        if b % 8 == 7: mono(hat(True), tt, 0.7, pan=-0.2)
    b += 1
mono(riser(2.4), 16.6, 1.0); mono(riser(1.6), 35.4, 0.9)
# final: resolve on C major with a big low hit
mono(kick(), 37.0, 1.3); mono(bass(36, 3.0), 37.0, 1.1)
mono(pad([48, 55, 60, 64, 67], 8.0), 37.0, 1.1)
fade = np.ones(N); fs = int(42.5 * SR); fade[fs:] = np.linspace(1, 0, N - fs)
L *= fade; R *= fade
# simple stereo reverb-ish: add delayed, filtered copies
for d, g in ((0.031, 0.25), (0.047, 0.2), (0.083, 0.15)):
    k = int(d * SR); L[k:] += R[:-k] * g; R[k:] += L[:-k] * g
m = max(np.abs(L).max(), np.abs(R).max()); L /= m / 0.85; R /= m / 0.85
out = (np.stack([L, R], 1) * 32767).astype(np.int16)
w = wave.open('public/ivra3d_audio/music.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('ok')
