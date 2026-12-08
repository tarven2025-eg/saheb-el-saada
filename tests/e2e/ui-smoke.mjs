#!/usr/bin/env node
/**
 * UI smoke test against the emulators + Vite dev server (VITE_USE_EMULATORS=true).
 * Visits every page as GM and as a demo waiter on desktop and phone viewports,
 * fails on uncaught page errors / failed callables, and saves screenshots.
 *
 *   APP_URL=http://127.0.0.1:5173 node tests/e2e/ui-smoke.mjs
 */
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright'); // pre-installed / global Playwright
import { mkdirSync } from 'node:fs';

const APP = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUT = process.env.SHOTS_DIR || 'test-results/screens';
mkdirSync(OUT, { recursive: true });

const GM_PAGES = ['/', '/menu', '/menu/flashcards', '/menu/captain', '/menu/rush', '/menu/traps', '/menu/pos', '/menu/reference', '/academy', '/academy/path_service/fifteen_steps', '/academy/path_guest/guest_scenarios', '/academy/jobs/captain',
  '/manager', '/evaluate', '/development/manage', '/exams', '/exams/review', '/exams/admin', '/questions', '/employees', '/kpi', '/attendance', '/reports', '/settings', '/ai', '/audit', '/profile'];
const STAFF_PAGES = ['/', '/menu/flashcards', '/academy/path_haccp/hazards', '/development', '/exams', '/profile'];
const STAFF_DENIED = ['/manager', '/employees', '/kpi', '/questions', '/settings'];

const problems = [];
async function run(label, email, name, pages, ctxOpts, denied = []) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...ctxOpts, locale: 'ar-EG' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`[${label}] pageerror ${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_CONNECTION|Failed to load resource/.test(m.text())) problems.push(`[${label}] console ${page.url()}: ${m.text().slice(0, 300)}`); });
  await page.goto(APP);
  await page.waitForFunction(() => '__saadaEmulatorSignIn' in window, null, { timeout: 30000 });
  await page.evaluate(([e, n]) => window.__saadaEmulatorSignIn(e, n), [email, name]);
  await page.waitForSelector('main', { timeout: 30000 });
  for (const p of pages) {
    await page.goto(APP + p);
    await page.waitForSelector('main h1, main h2', { timeout: 20000 }).catch(() => problems.push(`[${label}] no heading on ${p}`));
    await page.waitForTimeout(1200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - Math.min(window.innerWidth, screen.width));
    if (overflow > 2) problems.push(`[${label}] horizontal overflow ${overflow}px on ${p}`);
    const denied = await page.locator('text=ليست لديك صلاحية للوصول').count();
    if (denied) problems.push(`[${label}] permission error banner on ${p}`);
    await page.screenshot({ path: `${OUT}/${label}${p.replace(/\//g, '_') || '_home'}.png`, fullPage: false });
  }
  for (const p of denied) {
    await page.goto(APP + p);
    const ok = await page.locator('text=غير مصرح').first().waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
    if (!ok) problems.push(`[${label}] expected access-denied screen on ${p}`);
  }
  await browser.close();
}

await run('gm-desktop', 'tarven2050@gmail.com', 'المدير العام', GM_PAGES, { viewport: { width: 1440, height: 900 } });
await run('gm-phone', 'tarven2050@gmail.com', 'المدير العام', GM_PAGES, { ...devices['iPhone 13'] });
await run('waiter-phone', 'demo.waiter1@example.com', 'ويتر 1', STAFF_PAGES, { ...devices['Pixel 7'] }, STAFF_DENIED);
await run('waiter-tablet', 'demo.waiter2@example.com', 'ويتر 2', ['/', '/menu/pos', '/academy'], { ...devices['iPad (gen 7)'] });

if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('UI smoke passed. Screenshots in', OUT);
