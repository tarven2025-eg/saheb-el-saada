import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';
const out = process.argv[2]; const fr = process.argv[3] ? process.argv[3].split('-').map(Number) : null;
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const opts = { serveUrl, browserExecutable: '/opt/pw-browsers/chromium', chromiumOptions: { gl: 'swangle' } };
const composition = await selectComposition({ ...opts, id: 'Promo' });
let last = -1;
await renderMedia({
  ...opts, composition, codec: 'h264', outputLocation: out, crf: 14, x264Preset: 'slow', concurrency: 4, imageFormat: 'png', colorSpace: 'bt709', audioBitrate: '320k', ...(fr ? { frameRange: fr } : {}),
  onProgress: ({ progress }) => { const k = Math.floor(progress * 20); if (k !== last) { last = k; console.log(Math.round(progress * 100) + '%'); } },
});
console.log('done', out);
