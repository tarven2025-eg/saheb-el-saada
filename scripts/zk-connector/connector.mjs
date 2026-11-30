#!/usr/bin/env node
/**
 * Saheb El Saada – local attendance connector (runs INSIDE the restaurant network).
 *
 * It reads attendance logs and pushes them to the `zkConnectorIngest` Cloud Function,
 * signing each request with HMAC-SHA256 (secret issued once by the GM in the app).
 * The device password / connector secret never reach the browser or the frontend code.
 *
 * SOURCES
 *   SOURCE=csv-folder  Watches a folder for CSV exports from the attendance software (works with any model).
 *   SOURCE=zklib       Pulls logs over the ZKTeco TCP/IP protocol (port 4370) using the community
 *                      library `node-zklib`. ⚠ UNVERIFIED: support depends on the exact model/firmware.
 *                      Install it only after confirming compatibility: `npm i node-zklib`.
 *
 * Fingerprint templates are never requested or transmitted — only attendance logs.
 *
 * ENV (.env next to this file or real environment variables):
 *   INGEST_URL   https://europe-west1-<project>.cloudfunctions.net/zkConnectorIngest
 *   DEVICE_ID    The SN registered in the app (Attendance → Devices)
 *   SECRET       HMAC secret shown once when the device was registered
 *   SOURCE       csv-folder | zklib
 *   CSV_DIR      folder to watch (csv-folder)          DEVICE_IP / DEVICE_PORT (zklib)
 *   INTERVAL_SEC polling interval (default 300)
 */
import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

try { for (const l of readFileSync(new URL('./.env', import.meta.url), 'utf8').split('\n')) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); } } catch { /* no .env */ }
const { INGEST_URL, DEVICE_ID, SECRET, SOURCE = 'csv-folder', CSV_DIR = './inbox', DEVICE_IP, DEVICE_PORT = '4370' } = process.env;
const INTERVAL = Number(process.env.INTERVAL_SEC || 300) * 1000;
if (!INGEST_URL || !DEVICE_ID || !SECRET) { console.error('INGEST_URL, DEVICE_ID and SECRET are required'); process.exit(1); }

const pad = (n) => String(n).padStart(2, '0');
const localTs = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

async function push(punches) {
  if (!punches.length) return;
  for (let i = 0; i < punches.length; i += 2000) {
    const body = JSON.stringify({ punches: punches.slice(i, i + 2000) });
    const ts = String(Date.now());
    const sig = createHmac('sha256', SECRET).update(`${ts}.${body}`).digest('hex');
    const r = await fetch(INGEST_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-id': DEVICE_ID, 'x-timestamp': ts, 'x-signature': sig }, body });
    console.log(new Date().toISOString(), r.status, await r.text());
    if (!r.ok) throw new Error(`ingest failed ${r.status}`);
  }
}

function parseCsv(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(/[,;\t]/).map((h) => h.trim().toLowerCase());
  const idc = head.findIndex((h) => ['ac-no.', 'no.', 'pin', 'user id', 'userid', 'emp no'].includes(h));
  const tc = head.findIndex((h) => ['time', 'datetime', 'checktime'].includes(h));
  const sc = head.findIndex((h) => ['state', 'status', 'checktype'].includes(h));
  return lines.slice(1).map((l) => l.split(/[,;\t]/)).filter((f) => f[idc] && f[tc]).map((f) => {
    const d = new Date(f[tc].trim().replace(/\//g, '-').replace(' ', 'T'));
    const st = (f[sc] ?? '').toLowerCase();
    return { deviceUserId: f[idc].trim(), ts: localTs(d), type: /in|^0$/.test(st) ? 'in' : /out|^1$/.test(st) ? 'out' : 'unknown' };
  }).filter((p) => !p.ts.includes('NaN'));
}

async function tickCsv() {
  if (!existsSync(CSV_DIR)) mkdirSync(CSV_DIR, { recursive: true });
  const done = join(CSV_DIR, 'sent'); mkdirSync(done, { recursive: true });
  for (const f of readdirSync(CSV_DIR).filter((x) => /\.(csv|txt)$/i.test(x))) {
    await push(parseCsv(readFileSync(join(CSV_DIR, f), 'utf8')));
    renameSync(join(CSV_DIR, f), join(done, `${Date.now()}-${f}`));
  }
}

async function tickZklib() {
  // eslint-disable-next-line import/no-unresolved
  const ZKLib = (await import('node-zklib')).default; // optional dependency — verify model support first
  const zk = new ZKLib(DEVICE_IP, Number(DEVICE_PORT), 10000, 4000);
  await zk.createSocket();
  const { data } = await zk.getAttendances();
  await zk.disconnect();
  // Duplicate punches are harmless: the server uses deterministic ids.
  await push(data.map((r) => ({ deviceUserId: String(r.deviceUserId), ts: localTs(new Date(r.recordTime)), type: 'unknown' })));
}

const tick = SOURCE === 'zklib' ? tickZklib : tickCsv;
console.log(`Connector started: source=${SOURCE} device=${DEVICE_ID} every ${INTERVAL / 1000}s`);
for (;;) {
  try { await tick(); } catch (e) { console.error(new Date().toISOString(), e.message); }
  await new Promise((r) => setTimeout(r, INTERVAL));
}
