# Joins the short-version scenes with animated transitions and ducked background music.
import subprocess, sys
V = sys.argv[1]; OUT = sys.argv[2]
order = ['s01', 's02', 's04', 's05', 's08', 's10', 's17', 's16']
trans = ['circleopen', 'smoothleft', 'slideleft', 'smoothleft', 'fadeblack', 'smoothleft', 'circleclose']
X = 0.6
dur = [float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{V}/clips_fx/{s}.mp4'])) for s in order]
total = sum(dur) - X * (len(order) - 1)
args = ['ffmpeg', '-y', '-loglevel', 'error']
for s in order: args += ['-i', f'{V}/clips_fx/{s}.mp4']
args += ['-i', f'{V}/audio/music.mp3']
f = []
prev_v, prev_a, off = '[0:v]', '[0:a]', 0.0
for k in range(1, len(order)):
    off += dur[k - 1] - X
    f.append(f'{prev_v}[{k}:v]xfade=transition={trans[k-1]}:duration={X}:offset={off:.3f}[v{k}]')
    f.append(f'{prev_a}[{k}:a]acrossfade=d={X}:c1=tri:c2=tri[a{k}]')
    prev_v, prev_a = f'[v{k}]', f'[a{k}]'
    # next offset counts from the start of the merged stream
    off = off  # (offset already absolute)
n = len(order)
f.append(f'{prev_v}fade=t=in:st=0:d=0.6,fade=t=out:st={total-1.2:.2f}:d=1.2,format=yuv420p[vout]')
f.append(f'{prev_a}asplit=2[voice][sc]')
f.append(f'[{n}:a]atrim=0:{total:.2f},asetpts=PTS-STARTPTS,volume=0.22,afade=t=in:st=0:d=2,afade=t=out:st={total-3.5:.2f}:d=3.5[mus]')
f.append('[mus][sc]sidechaincompress=threshold=0.02:ratio=7:attack=20:release=450[duck]')
f.append(f'[voice][duck]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11[aout]')
args += ['-filter_complex', ';'.join(f), '-map', '[vout]', '-map', '[aout]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-movflags', '+faststart', OUT]
subprocess.run(args, check=True)
print('total', round(total, 1))
