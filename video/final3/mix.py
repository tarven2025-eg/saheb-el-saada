# Audio mix: voice-over per scene + order sample + ducked music (quiet start, gradual rise) + SFX.
# Also writes stage/env.json (VO loudness per frame) so the on-screen sound wave follows the voice.
# Usage: python3 mix.py env|mix
import json, os, subprocess, sys, numpy as np, wave
D = os.path.dirname(os.path.abspath(__file__)); SR = 48000
T = json.load(open(f'{D}/stage/timing.json')); TOTAL = T[-1]['start'] + T[-1]['dur']
N = int((TOTAL + 0.5) * SR)
def load(p):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
def put(buf, x, t, g=1.0):
    i = int(t * SR); j = min(len(buf), i + len(x));
    if j > i >= 0: buf[i:j] += x[: j - i] * g
vo = np.zeros((N, 2), np.float32)
for s in T:
    p = f'{D}/audio/vo/{s["id"]}.mp3'
    if os.path.exists(p): put(vo, load(p), s['start'] + s['vo_start'])
voice = vo
if sys.argv[1] == 'env':
    hop = SR // 30; m = np.abs(voice).mean(1); fr = len(m) // hop
    rms = np.sqrt(np.convolve((m[: fr * hop].reshape(fr, hop) ** 2).mean(1), np.ones(3) / 3, 'same'))
    env = np.clip(rms / (np.percentile(rms[rms > 1e-4], 95) if (rms > 1e-4).any() else 1), 0, 1.2)
    json.dump([round(float(x), 3) for x in env], open(f'{D}/stage/env.json', 'w')); print('env', len(env)); sys.exit()
# music: gentle start, gradual build, ducked under speech, fade out on the end card
# music: the track's intro under the hook, then jump to its breakdown so the drop lands on the surprise
M = load(f'{D}/audio/music.mp3'); cut = next(s for s in T if s['id'] == 's09')['start']; j0 = 66.0; xf = int(0.6 * SR)
A = M[: int(cut * SR) + xf].copy(); B = M[int((j0 - 0.0) * SR) - 0:].copy()
r = np.linspace(0, 1, xf)[:, None]; A[-xf:] *= 1 - r; B[:xf] *= r
mus = np.zeros((N, 2), np.float32); put(mus, A, 0); put(mus, B, cut)
t = np.arange(N) / SR
base = np.full(N, 0.40)
hop = 480; m = np.abs(voice).mean(1); fr = N // hop
act = (m[: fr * hop].reshape(fr, hop).max(1) > 0.02).astype(float)
duck = np.ones(fr); g = 1.0
for i in range(fr):
    tgt = 0.30 if act[i] else 1.0; k = 1 - np.exp(-hop / SR / (0.06 if tgt < g else 0.45)); g += (tgt - g) * k; duck[i] = g
duck = np.repeat(duck, hop); duck = np.pad(duck, (0, N - len(duck)), constant_values=1)
fade = np.clip((TOTAL + 0.3 - t) / 2.5, 0, 1); fin = np.clip(t / 0.3, 0, 1)
music = mus * (base * duck * fade * fin)[:, None]
fx = np.zeros((N, 2), np.float32); kit = {k: load(f'{D}/sfx/{k}.wav') for k in ['whoosh', 'swish', 'click', 'tick', 'impact']}
G = {'whoosh': 0.22, 'swish': 0.16, 'click': 0.22, 'tick': 0.10, 'impact': 0.38}
for e in json.load(open(f'{D}/events.json')):
    put(fx, kit[e['type']], e['t'] - (0.35 if e['type'] == 'whoosh' else 0), G[e['type']] * e['gain'])
mix = voice * 1.0 + music + fx
def wr(p, x):
    x = np.clip(x, -1, 1)
    with wave.open(p, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
os.makedirs(f'{D}/out', exist_ok=True)
wr(f'{D}/out/mix_raw.wav', mix * 0.8); wr(f'{D}/out/voiceover_raw.wav', vo)
print('mixed', round(TOTAL, 2), 's')
