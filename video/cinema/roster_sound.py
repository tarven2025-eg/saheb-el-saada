"""The 20-million story's bed: a low ticking pulse under a dark pad, like a clock running out. Writes public/roster/bed.mp3"""
import numpy as np, subprocess, wave
R = 44100; n = 40 * R; t = np.arange(n) / R; x = np.zeros(n)
for f, a in ((49, .5), (73.5, .35), (98, .25), (116.5, .15), (146.8, .08)): x += a * np.sin(2 * np.pi * f * t + a * 7) * (.8 + .2 * np.sin(2 * np.pi * .11 * t + f))
x *= .30; rng = np.random.default_rng(4)
for k, at in enumerate(np.arange(.4, 39, .5)):
    i = int(at * R); m = min(n - i, int(.3 * R)); u = np.arange(m) / R
    x[i:i + m] += (.34 if k % 4 == 0 else .16) * np.exp(-u * 60) * np.sin(2 * np.pi * (1500 if k % 2 else 1150) * u) + (.5 * np.exp(-u * 14) * np.sin(2 * np.pi * 55 * u) if k % 4 == 0 else 0)
x = np.tanh(x); x = (x / np.abs(x).max() * .8 * 32767).astype('<i2')
with wave.open('/tmp/_r.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes(x.tobytes())
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/_r.wav', '-b:a', '192k', 'public/roster/bed.mp3'], check=True)
