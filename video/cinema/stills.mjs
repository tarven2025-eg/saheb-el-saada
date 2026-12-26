import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import { rmSync } from 'node:fs';
const out = process.argv[2]; const frames = process.argv.slice(3).map(Number);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const opts = { serveUrl, browserExecutable: '/opt/pw-browsers/chromium', chromiumOptions: { gl: 'swangle' } };
const composition = await selectComposition({ ...opts, id: process.env.COMP || 'Promo' });
for (const f of frames) {
  await renderStill({ ...opts, composition, frame: f, output: `${out}/f${f}.jpg`, imageFormat: 'jpeg', scale: Number(process.env.SCALE || 0.5) });
  console.log('ok', f);
}
// the bundle is a full copy of public/ (800 MB): left behind, they fill the disk
if (path.basename(serveUrl).startsWith('remotion-webpack-bundle-')) rmSync(serveUrl, { recursive: true, force: true });
