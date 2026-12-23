// Opens every direct link (#lot/stop) in a fresh page, as someone following a shared link would. Exits 1 on an error. Usage: node tools/links.mjs [width height] [base url]
import { open } from './host.mjs';
const [w = 1280, h = 800, base] = process.argv.slice(2); const { page, url, close } = await open(+w, +h), root = base ?? url; let bad = 0, n = 0;
await page.goto(`${root}?page`, { waitUntil: 'load' }); const ids = await page.evaluate(() => [...document.querySelectorAll('#page section')].map((s) => s.id.slice(2)));
const browser = page.browser(), jobs = ids.flatMap((id) => [1, 3].map((s) => `${id}/${s}`));
const visit = async () => { for (let j; (j = jobs.shift());) { const p = await browser.newPage(); await p.setViewport({ width: +w, height: +h }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`${root}#${j}`, { waitUntil: 'load' }); await p.waitForFunction(() => document.body.dataset.mode === 'walk', { timeout: 20000 }).catch(() => errs.push('never arrived')); await new Promise((r) => setTimeout(r, 500)); n++; if (errs.length) { bad++; console.log('PROBLEM', j, errs[0]); } await p.close(); } };
await visit(); console.log(`${w}x${h}: ${n} direct links, ${bad} with problems`); await Promise.race([close(), new Promise((r) => setTimeout(r, 4000))]); process.exit(bad ? 1 : 0);
