import { createRequire } from 'module';
import { spawn } from 'child_process';
const require = createRequire('/home/user/saheb-el-saada/package.json');
const { chromium } = require('playwright');
const [out, a, b] = [process.argv[2], +process.argv[3], +process.argv[4]];
const FPS = 30;
const PAGE = process.env.PAGE || 'index.html'; const [VW, VH] = (process.env.SIZE || '1920x1080').split('x').map(Number);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
const br = await chromium.launch({ args: ['--disable-gpu-vsync', '--force-color-profile=srgb'] });
const p = await br.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto('http://127.0.0.1:8769/' + PAGE);
await p.evaluate(() => window.ready);
const t0 = Date.now();
for (let f = a; f < b; f++) {
  await p.evaluate((t) => window.render(t), f / FPS);
  const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if ((f - a) % 300 === 0) console.log(out, f, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await br.close();
console.log('done', out, ((Date.now() - t0) / 1000).toFixed(0) + 's');
