"""Copy Blender frames to Remotion as JPG. Missing frames fall back to the nearest rendered (or test) frame
so the edit can be previewed while the render runs; re-run once the render is done."""
import os, glob, shutil
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__))
DST = os.path.join(H, '..', 'cinema', 'public', 'bz3d')
N = {'A': 135, 'B': 135, 'C': 120, 'D': 150, 'E': 150}
for s, n in N.items():
    os.makedirs(os.path.join(DST, s), exist_ok=True)
    have = {int(os.path.basename(p)[:4]): p for p in glob.glob(os.path.join(H, 'out', s, '*.png'))}
    test = {int(os.path.basename(p)[:4]): p for p in glob.glob(os.path.join(H, 'out', s + '_test', '*.png'))}
    real = 0
    for i in range(1, n + 1):
        dst = os.path.join(DST, s, f'{i:04d}.jpg')
        mark = dst + '.real'
        if i in have:
            if not os.path.exists(mark) or os.path.getmtime(mark) < os.path.getmtime(have[i]):
                Image.open(have[i]).convert('RGB').save(dst, quality=92)
                open(mark, 'w').close()
            real += 1
            continue
        if os.path.exists(mark):
            os.remove(mark)
        pool = have or test
        if not pool:
            continue
        k = min(pool, key=lambda j: abs(j - i))
        Image.open(pool[k]).convert('RGB').save(dst, quality=80)
    print(s, 'real', real, '/', n)
