/**
 * Publishes the server functions and proves that every one of them is live.
 *   node scripts/deploy-functions.mjs                 all functions
 *   node scripts/deploy-functions.mjs name1 name2     only these
 *   node scripts/deploy-functions.mjs --check [ISO]   publishes nothing: is every function live, and published since then?
 *
 * They go out a few at a time, because the region's quotas refuse a full deploy. The names come from the source, never
 * from the printed `functions:list` table: it is cut short when piped, which once left 84 functions on an old version.
 */
import { execFileSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const PROJECT = 'saheb-el-saada', BATCH = 6, TRIES = 4;
const root = fileURLToPath(new URL('..', import.meta.url));
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

/** Every function the server exports. */
async function exported() {
  const r = await build({
    entryPoints: [join(root, 'functions/src/index.ts')], bundle: true, write: false, metafile: true, outfile: 'x.js', platform: 'node', format: 'esm', logLevel: 'error',
    external: ['firebase-admin', 'firebase-functions', '@anthropic-ai/sdk'],
  });
  return Object.values(r.metafile.outputs)[0].exports.sort();
}

/** What is live now. Written to a file: long output is lost when it goes through a pipe. */
function live() {
  const file = join(tmpdir(), `functions-${process.pid}.json`), fd = openSync(file, 'w');
  try {
    execFileSync('npx', ['firebase', 'functions:list', '--json', '--project', PROJECT], { cwd: root, stdio: ['ignore', fd, 'ignore'] });
    const j = JSON.parse(readFileSync(file, 'utf8'));
    return new Map((j.result ?? j).map((f) => [f.id, { active: !f.state || f.state === 'ACTIVE', at: Number(f.source?.storageSource?.generation ?? 0) / 1000 }]));
  } finally { closeSync(fd); rmSync(file, { force: true }); }
}

function check(names, since) {
  const now = live(), of = (p) => names.filter((n) => p(now.get(n)));
  const bad = { missing: of((f) => !f), 'not active': of((f) => f && !f.active), 'old version': of((f) => f && f.at < since) };
  console.log(`${names.length} functions checked`);
  for (const [k, v] of Object.entries(bad)) if (v.length) console.log(`✗ ${k} (${v.length}): ${v.join(', ')}`);
  const ok = Object.values(bad).every((v) => !v.length);
  if (ok) console.log(since ? `✓ all live, published since ${new Date(since).toISOString()}` : '✓ all live');
  return ok;
}

const args = process.argv.slice(2), all = await exported();
if (args[0] === '--check') process.exit(check(all, args[1] ? Date.parse(args[1]) : 0) ? 0 : 1);

const unknown = args.filter((a) => !all.includes(a));
if (unknown.length) { console.error(`not in the source: ${unknown.join(', ')}`); process.exit(1); }
const names = args.length ? args : all, since = Date.now();
for (let i = 0; i < names.length; i += BATCH) {
  const batch = names.slice(i, i + BATCH);
  let done = false, why = '';
  for (let t = 1; t <= TRIES && !done; t++) {
    try {
      execFileSync('npx', ['firebase', 'deploy', '--only', batch.map((n) => `functions:${n}`).join(','), '--project', PROJECT], { cwd: root, stdio: 'pipe', maxBuffer: 1e8 });
      done = true;
    } catch (e) {
      why = `${e.stdout ?? ''}${e.stderr ?? ''}`.trim().split('\n').slice(-8).join('\n');
      if (t < TRIES) await wait(60);
    }
  }
  console.log(`${done ? '✓' : '✗ FAILED'} ${Math.min(i + BATCH, names.length)}/${names.length} ${batch.join(', ')}${done ? '' : `\n${why}`}`);
  if (i + BATCH < names.length) await wait(15);
}
process.exit(check(names, since) ? 0 : 1);
