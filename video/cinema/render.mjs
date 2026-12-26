import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import { rmSync } from 'node:fs';
const out = process.argv[2]; const fr = process.argv[3] ? process.argv[3].split('-').map(Number) : null;
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const opts = { serveUrl, browserExecutable: '/opt/pw-browsers/chromium', chromiumOptions: { gl: process.env.GL || 'swangle' } };
const composition = await selectComposition({ ...opts, id: process.env.COMP || 'Promo' });
let last = -1;
await renderMedia({
  ...opts, composition, codec: process.env.CODEC || 'h264', outputLocation: out, ...(process.env.CODEC ? {} : { crf: 14, x264Preset: 'slow', colorSpace: 'bt709' }), concurrency: Number(process.env.CONC || 4), imageFormat: 'png', audioBitrate: '320k', muted: process.env.MUTED === '1', ...(fr ? { frameRange: fr } : {}),
  onProgress: ({ progress }) => { const k = Math.floor(progress * 20); if (k !== last) { last = k; console.log(Math.round(progress * 100) + '%'); } },
});
console.log('done', out);
// the bundle is a full copy of public/ (800 MB): left behind, they fill the disk
if (path.basename(serveUrl).startsWith('remotion-webpack-bundle-')) rmSync(serveUrl, { recursive: true, force: true });
