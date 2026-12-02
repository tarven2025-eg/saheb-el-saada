"""Mix voice-over, music (ducked under the voice) and synthesized SFX for the promo."""
import subprocess, numpy as np, sys
SR = 48000
DUR = 158.5
N = int(DUR * SR)
rng = np.random.default_rng(7)

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()

def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    m = ((f >= lo) & (f <= hi)).astype(float)
    # soft edges
    m = np.convolve(m, np.hanning(64) / np.hanning(64).sum(), 'same')
    return np.fft.irfft(X * m, len(x))

def env(n, a, r, shape=2.0):
    t = np.linspace(0, 1, n)
    k = int(n * a)
    e = np.ones(n)
    if k > 0: e[:k] = (np.arange(k) / k) ** shape
    e[k:] = (1 - (np.arange(n - k) / max(1, n - k))) ** (shape * r)
    return e

def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1
    return x / m * peak

# ---------- SFX library ----------
def whoosh(d=0.7, lo=250, hi=5000, peak_at=0.6):
    n = int(d * SR); x = rng.standard_normal(n)
    low = band(x, lo, 1200); high = band(x, 1200, hi)
    t = np.linspace(0, 1, n)
    mix = low * (1 - t) + high * t
    e = np.where(t < peak_at, (t / peak_at) ** 2.2, (1 - (t - peak_at) / (1 - peak_at)) ** 1.6)
    return norm(mix * e, 0.8)

def riser(d=1.6):
    n = int(d * SR); t = np.arange(n) / SR
    x = band(rng.standard_normal(n), 800, 9000) * (t / d) ** 2.5
    f = 180 + 900 * (t / d) ** 2
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 * (t / d) ** 2
    return norm(x + s, 0.7)

def boom(d=1.6, f0=62, f1=34):
    n = int(d * SR); t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 6)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    click = band(rng.standard_normal(n), 100, 3000) * np.exp(-t * 60) * 0.6
    sub = np.sin(2 * np.pi * 45 * t) * np.exp(-t * 2.2) * 0.5
    return norm(s + click + sub, 1.0)

def pop(f=700, d=0.12):
    n = int(d * SR); t = np.arange(n) / SR
    fr = f * (1 + 0.6 * np.exp(-t * 40))
    s = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 38)
    return norm(s, 0.6)

def tick(d=0.03):
    n = int(d * SR); t = np.arange(n) / SR
    s = band(rng.standard_normal(n), 2000, 8000) * np.exp(-t * 300) + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 200) * 0.5
    return norm(s, 0.45)

def click():
    n = int(0.09 * SR); t = np.arange(n) / SR
    s = band(rng.standard_normal(n), 1500, 7000) * (np.exp(-t * 400) + 0.7 * np.exp(-np.maximum(0, t - 0.045) * 400) * (t > 0.045))
    return norm(s, 0.55)

def key():
    n = int(0.05 * SR); t = np.arange(n) / SR
    s = band(rng.standard_normal(n), 900 + rng.random() * 600, 6000) * np.exp(-t * 180)
    return norm(s, 0.3 + rng.random() * 0.15)

def ding(f=1318.5, d=1.4):
    n = int(d * SR); t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 3) + 0.3 * np.sin(2 * np.pi * f * 1.5 * t)) * np.exp(-t * 3.5)
    s2 = np.zeros(n); k = int(0.09 * SR)
    s2[k:] = np.sin(2 * np.pi * f * 1.26 * t[: n - k]) * np.exp(-t[: n - k] * 3.5)
    return norm(s + s2 * 0.8, 0.5)

def shimmer(d=1.6):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    notes = [1568, 1760, 2093, 2349, 2637, 3136, 3520]
    for i, f in enumerate(notes):
        k = int(i * 0.07 * SR); tt = t[: n - k]
        s[k:] += np.sin(2 * np.pi * f * tt) * np.exp(-tt * 4) * 0.5
    return norm(s, 0.4)

def thud(d=0.45):
    n = int(d * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (90 * np.exp(-t * 8) + 45) * t) * np.exp(-t * 11) + band(rng.standard_normal(n), 80, 1500) * np.exp(-t * 40) * 0.5
    return norm(s, 0.8)

def rewind(d=0.55):
    n = int(d * SR); t = np.arange(n) / SR
    f = 1600 * np.exp(-t * 3.2) + 200
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.15, 1)
    s += band(rng.standard_normal(n), 1500, 6000) * env(n, 0.1, 1) * 0.25
    return norm(s, 0.4)

def swell(d=1.4):
    n = int(d * SR); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t) for f in (220, 330, 440)) * env(n, 0.6, 0.6)
    return norm(s, 0.25)

def down(d=2.2):
    n = int(d * SR); t = np.arange(n) / SR
    f = 330 * np.exp(-t * 0.5)
    s = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)) * env(n, 0.1, 0.8)
    return norm(s, 0.22)

def buzz(d=0.22):
    n = int(d * SR); t = np.arange(n) / SR
    s = np.sign(np.sin(2 * np.pi * 120 * t)) * 0.5 * env(n, 0.05, 1)
    return norm(band(s, 80, 2500), 0.35)

# ---------- timeline ----------
fx = np.zeros(N)
def put(sig, at, gain=1.0):
    i = int(at * SR)
    if i >= N: return
    j = min(N, i + len(sig)); fx[i:j] += sig[: j - i] * gain

def wh(t, g=0.55, d=0.7): put(whoosh(d), t - d * 0.6, g)
# cuts
for t in (13.5, 40.0, 56.0, 67.0, 79.5, 100.5, 114.0, 143.0): wh(t, 0.55, 0.8)
put(riser(1.6), 28.0 - 1.6, 0.5); put(boom(), 28.95, 0.75); put(shimmer(), 29.7, 0.45)
put(riser(0.9), 134.0 - 0.9, 0.35); put(boom(1.0, 80, 40), 134.1, 0.5)
# S0 hook
put(swell(1.6), 0.2, 0.8); put(pop(650), 2.9, 0.6); put(pop(520), 4.9, 0.5); put(pop(800), 5.15, 0.35); put(thud(), 6.0, 0.6)
for i in range(7): put(tick(), 7.9 + i * 0.1, 0.8)
put(boom(1.0, 90, 50), 8.7, 0.45); put(down(), 9.9, 1.0); put(boom(1.3), 10.9, 0.6)
for i, t in enumerate((10.25, 10.55, 10.85)): put(pop(500 - i * 60), 10.0 + t - 10.0, 0.35)
# S1 problem
s = 13.5
for k in range(14): put(tick(), s + 1.74 + k * 0.068, 0.55)
for k in range(9): put(tick(), s + 2.82 + k * 0.078, 0.55)
for t in (4.6, 6.8, 7.95): put(pop(600), s + t, 0.5)
for t in (11.75, 11.9, 12.05): put(whoosh(0.3, 1500, 8000), s + t - 0.15, 0.35)
put(boom(1.2, 80, 40), s + 12.15, 0.65)
# S2 reveal
s = 28.0
for t in (5.0, 5.7, 6.25): put(pop(700), s + t, 0.5)
put(whoosh(0.9, 2000, 9000), s + 7.3 - 0.4, 0.3); put(pop(900), s + 7.65, 0.5); wh(s + 8.55 + 0.4, 0.45)
# S3 daily
s = 40.0
put(whoosh(0.6, 1500, 7000), s + 2.6 - 0.2, 0.25)
for t in (4.5, 5.3, 5.8, 6.5): put(pop(720), s + t, 0.45)
put(whoosh(0.45), s + 4.3 - 0.2, 0.35); put(click(), s + 8.6, 0.9); put(ding(), s + 9.0, 0.7)
for t in (8.4, 10.3): put(pop(560), s + t, 0.35)
# S4 helper
s = 56.0
put(click(), s + 2.95, 0.9); put(click(), s + 3.9, 0.9); put(ding(1568, 0.8), s + 4.1, 0.4)
for t in (2.5, 4.0, 5.3): put(pop(600), s + t, 0.3)
put(thud(), s + 6.75, 0.9); put(shimmer(1.0), s + 6.9, 0.3)
# S5 attendance
s = 67.0
put(pop(640), s + 0.8, 0.5); put(whoosh(0.9), s + 1.35, 0.45); put(thud(0.3), s + 2.2, 0.5)
for t in (4.7, 5.3, 6.0): put(pop(700), s + t, 0.45)
put(ding(), s + 6.8, 0.55); put(buzz(), s + 7.85, 0.8); put(buzz(), s + 9.05, 0.8)
# S6 manager AI
s = 79.5
put(boom(1.2, 80, 40), s + 0.95, 0.65)
for t in (2.2, 2.35, 2.5, 2.65): put(pop(620 + 40 * (t - 2.2) * 10), s + t, 0.35)
put(whoosh(0.6), s + 3.75 - 0.1, 0.45); put(whoosh(0.7, 300, 4000), s + 3.95 - 0.2, 0.4)
tt = s + 7.3
while tt < s + 9.6:
    put(key(), tt, 0.9); tt += 0.07 + rng.random() * 0.09
put(whoosh(0.4, 1500, 8000), s + 9.75 - 0.2, 0.4)
put(pop(820), s + 10.6, 0.45); put(pop(700), s + 11.0, 0.4); put(pop(760), s + 11.3, 0.4); put(pop(840), s + 11.6, 0.4)
put(whoosh(0.6, 300, 3000), s + 11.25, 0.3)
put(click(), s + 12.95, 1.0); put(ding(), s + 13.2, 0.7)
put(whoosh(0.6, 300, 3000), s + 14.9, 0.3)
put(click(), s + 16.35, 1.0); put(rewind(), s + 16.55, 0.9)
for t in (17.7, 17.95, 18.2, 18.45): put(pop(760), s + t, 0.4)
# S7 KPI
s = 100.5
put(whoosh(0.8, 300, 3000), s + 1.8, 0.3)
for k in range(16): put(tick(), s + 2.3 + k * 0.066, 0.5)
put(whoosh(0.9, 400, 5000), s + 3.4, 0.35); put(whoosh(0.9, 400, 5000), s + 5.05, 0.35)
for t in (3.6, 4.2, 5.15, 5.8): put(pop(680), s + t, 0.35)
put(pop(700), s + 6.7, 0.4); put(ding(1174.7, 1.0), s + 8.6, 0.4); put(ding(1568, 1.0), s + 9.9, 0.45)
# S8 results
s = 114.0
put(boom(1.0, 80, 45), s + 0.4, 0.5)
for t in (1.3, 4.2, 7.3, 10.85, 12.85): put(pop(640), s + t, 0.45)
for i, t in enumerate((2.95, 5.65, 9.4, 11.6, 14.55)): put(ding(1046.5 * (1.122 ** i), 0.7), s + t, 0.3)
put(riser(1.2), s + 15.9 - 1.2, 0.35); put(boom(1.3), s + 15.9, 0.6); put(shimmer(), s + 17.45, 0.4)
# S9 montage
s = 134.0
for t in (0.9, 2.5, 4.1, 5.7, 7.3): put(whoosh(0.45, 600, 9000), s + t - 0.25, 0.6)
put(whoosh(0.4, 600, 9000), s + 8.7 - 0.1, 0.4)
# S10 CTA
s = 143.0
put(boom(1.4), s + 0.35, 0.6); put(shimmer(), s + 1.1, 0.45); put(ding(), s + 6.4, 0.55)

# ---------- voice ----------
voice = np.zeros((N, 2))
offs = [1.6, 14.0, 29.6, 40.6, 56.5, 67.6, 80.1, 101.1, 114.6, 144.2]
for i, o in enumerate(offs):
    v = load(f'audio/p{i + 1:02d}.mp3'); k = int(o * SR); j = min(N, k + len(v)); voice[k:j] += v[: j - k]
voice *= 0.95 / np.max(np.abs(voice))

# ---------- music with ducking ----------
m = load('/home/user/saheb-el-saada/video/source/audio/music.mp3')[:N]
if len(m) < N: m = np.vstack([m, np.zeros((N - len(m), 2))])
hop = SR // 100
va = np.abs(voice).mean(1)
frames = va[: len(va) // hop * hop].reshape(-1, hop).max(1)
active = (frames > 0.02).astype(float)
g = np.zeros_like(active); cur = 0.0
for i, a in enumerate(active):  # fast attack, slow release
    cur = cur + (a - cur) * (0.35 if a > cur else 0.025); g[i] = cur
duck = 1.0 - 0.62 * g
tline = np.arange(len(duck)) / 100
base = np.interp(tline, [0, 27.6, 28.9, 154.5, DUR], [0.42, 0.42, 1.0, 1.0, 0.0])
mg = np.interp(np.arange(N) / SR, tline, duck * base)
m = m * mg[:, None] * 0.5

fx2 = np.stack([fx, fx], 1) * 0.55
mix = voice + m + fx2
mix = np.tanh(mix * 1.1) / 1.1  # soft clip safety
pathout = sys.argv[1]
mix.astype(np.float32).tofile(pathout + '.f32')
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', pathout + '.f32',
                '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.85:level=disabled', '-ar', str(SR), '-c:a', 'pcm_s16le', pathout], check=True)
print('ok', pathout)
