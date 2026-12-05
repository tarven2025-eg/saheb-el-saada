# Builds the spoken order sample for the "listen to the order" scene from the site's own voice clips.
import numpy as np, subprocess, wave, os
D = os.path.dirname(os.path.abspath(__file__)); V = f'{D}/../../public/voice'; SR = 48000
def load(p): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']), np.float32).reshape(-1, 2)
parts = []
for k in ['w006', 'w001', 'i047', 'w003', 'i013']:
    x = load(f'{V}/{k}.mp3'); a = np.abs(x).max(1); idx = np.where(a > 0.012)[0]
    x = x[max(0, idx[0] - 600): idx[-1] + 1800]; parts += [x, np.zeros((int(0.06 * SR), 2), np.float32)]
y = np.concatenate(parts); y = y / np.abs(y).max() * 0.85
y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'atempo=1.1', '-f', 'f32le', '-'], input=y.astype(np.float32).tobytes(), capture_output=True).stdout, np.float32).reshape(-1, 2)
with wave.open(f'{D}/audio/order.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype(np.int16).tobytes())
print(round(len(y) / SR, 2))
