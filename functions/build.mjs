// Bundles functions + ../shared into lib/index.js (firebase SDKs stay external).
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
await build({
  entryPoints: [here + 'src/index.ts'],
  outfile: here + 'lib/index.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: true,
  external: ['firebase-admin', 'firebase-functions', '@anthropic-ai/sdk'],
  logLevel: 'info',
});
