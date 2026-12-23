// Films lots to renders/<lot>.mp4. Usage: node tools/render.mjs [lot ...] [--size=1080x1350]
import { mkdir, writeFile } from 'node:fs/promises';
import { open, ready } from './host.mjs';
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [w, h] = (opt.size ?? '1080x1350').split('x').map(Number), dir = new URL('../renders/', import.meta.url).pathname;
await mkdir(dir, { recursive: true });
const { page, url, errors, close } = await open(w, h);
try {
  await ready(page, `${url}?capture`);
  const all = await page.evaluate(() => [...document.querySelectorAll('#page section')].map((s) => s.id.slice(2)));
  const want = args.filter((a) => !a.startsWith('--')); let i = 0; const list = want.length ? want : all;
  for (const id of list) {
    const t = Date.now(); await ready(page, `${url}?capture`);
    const r = await page.evaluate((id, w, h) => window.site.film(id, w, h), id, w, h);
    const buf = Buffer.from(r.base64, 'base64'); await writeFile(`${dir}${id}.mp4`, buf);
    console.log(`${++i}/${list.length} ${id}: ${r.seconds.toFixed(1)} s of video, ${(buf.length / 1e6).toFixed(1)} MB, took ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
  if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].join('\n'));
} finally { await close(); }
