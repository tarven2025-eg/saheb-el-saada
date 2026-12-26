"""The birthday story's own sound: a cold low pad with a lonely music-box line, and one heartbeat. Writes public/bday/*.mp3"""
import numpy as np, subprocess, wave
R = 44100
def save(x, name):
    x = np.tanh(x); x = (x / np.abs(x).max() * .8 * 32767).astype('<i2')
    with wave.open('/tmp/_b.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes(x.tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/_b.wav', '-b:a', '192k', f'public/bday/{name}.mp3'], check=True)
n = 23 * R; t = np.arange(n) / R; pad = np.zeros(n)
for f, a in ((55, .5), (82.4, .32), (110, .22), (130.8, .16), (164.8, .08)):
    for d in (-.12, .12): pad += a * np.sin(2 * np.pi * (f + d) * t + a * 9)
pad *= (.75 + .25 * np.sin(2 * np.pi * .07 * t)) * np.clip((t - 2.6) / 1.2, .12, 1)  # opens after the flame dies
bell = np.zeros(n)
for at, f in ((.1, 659.3), (.75, 784), (1.4, 659.3), (2.05, 523.3), (5.2, 440), (8.3, 392), (11.6, 440), (12.6, 329.6), (14.0, 293.7), (17.2, 329.6)):
    i = int(at * R); m = min(n - i, 3 * R); u = np.arange(m) / R
    bell[i:i + m] += np.exp(-u * 2.2) * (np.sin(2 * np.pi * f * u) + .35 * np.sin(2 * np.pi * f * 2.76 * u) * np.exp(-u * 5))
for d, g in ((.19, .35), (.41, .22), (.67, .12)): k = int(d * R); bell[k:] += g * bell[:-k]
save(pad * .28 + bell * .13, 'story_bed')
u = np.arange(int(.7 * R)) / R; h = np.zeros_like(u)
for at, a in ((0, 1), (.24, .7)):
    v = np.clip(u - at, 0, None); h += a * (u >= at) * np.sin(2 * np.pi * (46 * v + 30 * (1 - np.exp(-v * 30)) / 30)) * np.exp(-v * 13)
save(h, 'heart')
