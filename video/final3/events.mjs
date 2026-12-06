// Dumps the stage's sound-design cue list (transitions, accents, UI clicks) to events.json.
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('http://127.0.0.1:8769/index.html'); await p.evaluate(() => window.ready);
const ev = await p.evaluate(() => window.EVENTS); fs.writeFileSync(new URL('./events.json', import.meta.url), JSON.stringify(ev, null, 1));
console.log(ev.length, 'events'); await b.close();
