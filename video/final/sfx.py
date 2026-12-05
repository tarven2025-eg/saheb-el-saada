# Synthesises the sound-design kit (whoosh, swish, click, tick, impact) as 48k stereo WAVs.
import numpy as np, wave, os
SR = 48000; rng = np.random.default_rng(7); OUT = os.path.join(os.path.dirname(__file__), 'sfx')
def save(name, x):
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
    if x.ndim == 1: x = np.stack([x, x], 1)
    with wave.open(f'{OUT}/{name}.wav', 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
def lp(x, fc):  # time-varying one-pole lowpass, fc array or scalar
    fc = np.broadcast_to(fc, x.shape); a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a[i]) * x[i] + a[i] * s; y[i] = s
    return y
def sweep_noise(dur, f0, f1, attack):
    n = int(dur * SR); t = np.linspace(0, 1, n); noise = rng.standard_normal(n)
    fc = f0 * (f1 / f0) ** np.sin(np.pi * t / 2) ** 2
    band = lp(noise, fc * 1.6) - lp(noise, fc * 0.45)
    env = np.minimum(1, t / attack) ** 2 * np.exp(-((t - attack) / 0.5).clip(0) * 2.2)
    return band * env, t
x, t = sweep_noise(0.75, 300, 4200, 0.55); pan = t
save('whoosh', np.stack([x * (1 - 0.6 * pan), x * (0.4 + 0.6 * pan)], 1))
x, t = sweep_noise(0.35, 900, 7000, 0.4); save('swish', np.stack([x * (0.5 + 0.5 * t), x * (1 - 0.5 * t)], 1))
n = int(0.05 * SR); t = np.arange(n) / SR
save('click', (np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 160) + 0.35 * rng.standard_normal(n) * np.exp(-t * 600)) * 0.8)
n = int(0.03 * SR); t = np.arange(n) / SR; save('tick', np.sin(2 * np.pi * 3400 * t) * np.exp(-t * 220))
n = int(1.6 * SR); t = np.arange(n) / SR
f = 38 + 60 * np.exp(-t * 9); ph = 2 * np.pi * np.cumsum(f) / SR
body = np.sin(ph) * np.exp(-t * 2.6)
burst = lp(rng.standard_normal(n), 900) * np.exp(-t * 18) * 3
tail = lp(rng.standard_normal(n), 2500) * np.exp(-t * 3.5) * 0.25
save('impact', body + burst + tail)
print('sfx ok')
