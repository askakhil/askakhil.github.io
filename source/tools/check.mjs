// Walks the live page like a visitor: every stop, every button, in normal and reduced-motion mode, desktop and phone. Exits 1 on a problem.
import { open, ready } from './host.mjs';
const only = process.argv[2]; // desktop | phone | calm | page
const runs = { desktop: [1280, 800, false], phone: [390, 844, false], calm: [1280, 800, true] };
let bad = 0; const fail = (m) => { bad++; console.log('PROBLEM', m); };
if (only !== 'page') for (const name of only ? [only] : Object.keys(runs)) {
  const [w, h, calm] = runs[name], { page, url, errors, close } = await open(w, h);
  try {
    if (calm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await ready(page, url); await page.click('#start');
    await page.waitForFunction(() => document.body.dataset.mode === 'walk', { timeout: 15000 });
    let n = 0, buttons = 0, slow = [];
    for (;;) {
      const r = await page.evaluate(async () => {
        const wait = (ms) => new Promise((f) => setTimeout(f, ms)), card = document.getElementById('card'), id = location.hash, out = [];
        const ids = [...card.querySelectorAll('[data-control]')].map((b) => b.dataset.control);
        for (const c of ids) { card.querySelector(`[data-control="${c}"]`).click(); await wait(60); if (!card.querySelector(`[data-control="${c}"]`)) out.push(`button ${c} vanished`); }
        let f = 0; const t0 = performance.now(); await new Promise((d) => { const k = () => { f++; performance.now() - t0 < 250 ? requestAnimationFrame(k) : d(); }; k(); });
        const b = card.getBoundingClientRect(); if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) out.push('card leaves the screen');
        const at = window.site.info().at; if (at.some((v) => !Number.isFinite(v))) out.push('position is not a number');
        const next = card.querySelector('[data-nav="next"]'); if (next) next.click();
        return { id, out, n: ids.length, fps: f / 0.25, last: !next };
      });
      n++; buttons += r.n; r.out.forEach((m) => fail(`${name} ${r.id}: ${m}`)); if (r.fps < 40) slow.push(`${r.id} ${r.fps.toFixed(0)}`);
      if (r.last) break; if (n > 80) { fail(`${name}: never reached the end`); break; }
    }
    [...new Set(errors)].forEach((e) => fail(`${name}: ${e}`));
    console.log(`${name}: ${n} stops, ${buttons} buttons, ${slow.length ? `below 40 fps at ${slow.join(', ')}` : 'at least 40 fps everywhere'}`);
  } finally { await close(); }
}
if (!only || only === 'page') {
  const { page, url, errors, close } = await open(390, 844);
  try {
    await page.evaluateOnNewDocument(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
    await ready(page, url); const r = await page.evaluate(() => ({ mode: document.body.dataset.mode, sections: document.querySelectorAll('#page section').length, wide: document.documentElement.scrollWidth > innerWidth, visible: !document.getElementById('page').hidden }));
    if (r.mode !== 'page' || r.sections !== 12 || r.wide || !r.visible) fail(`page version without 3D: ${JSON.stringify(r)}`); else console.log('no 3D available: page version shows 12 apps'); void errors;
  } finally { await close(); }
}
process.exit(bad ? 1 : 0);
