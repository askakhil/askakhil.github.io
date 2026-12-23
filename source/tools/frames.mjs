// Contact sheet of a rendered video. Usage: node tools/frames.mjs renders/x.mp4 out.png [count]
import { readFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
const [file, out, count = '10'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, defaultViewport: { width: 1700, height: 900 } });
try {
  const p = await b.newPage(); const src = (await readFile(file)).toString('base64');
  await p.evaluate(async (src, n) => {
    const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(src), (c) => c.charCodeAt(0))], { type: 'video/mp4' }));
    await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('video failed')); });
    const cols = Math.ceil(n / 2), cw = 1700 / cols, ch = cw * v.videoHeight / v.videoWidth, c = document.createElement('canvas'); c.width = 1700; c.height = Math.ceil(n / cols) * ch; document.body.style.margin = '0'; document.body.append(c);
    for (let i = 0; i < n; i++) { v.currentTime = v.duration * (i + 0.5) / n; await new Promise((r) => { v.onseeked = r; }); c.getContext('2d').drawImage(v, (i % cols) * cw + 4, Math.floor(i / cols) * ch + 4, cw - 8, ch - 8); }
  }, src, Number(count));
  await (await p.$('canvas')).screenshot({ path: out });
} finally { await b.close(); }
