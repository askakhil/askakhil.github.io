// Screenshots of any stop, several per run.
// node tools/shot.mjs [--size=1280x720] [--wait=2.5] out.png=<lot|map|street|end|page>[/step][:control,control][@x,y,z,lookx,looky,lookz] ...
import { open, ready } from './host.mjs';
const args = process.argv.slice(2), jobs = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [w, h] = (opt.size ?? '1280x720').split('x').map(Number), wait = Number(opt.wait ?? 2.5);
const { page, url, errors, close } = await open(w, h);
try {
  await ready(page, `${url}?capture`);
  for (const job of jobs) {
    const [, out, id, step, controls, pose] = job.match(/^(.+?)=([\w-]+)(?:\/(\d+))?(?::([^@]*))?(?:@(.*))?$/);
    const info = await page.evaluate((id, step, controls, pose, wait) => {
      const s = window.site; if (!s) return 'no 3D';
      if (id === 'map' || id === 'page') { s.frame(0.03); s.frame(0.03); if (id === 'page') document.getElementById('read').click(); return s.info(); }
      s.goto(id, step); s.jump(); s.settle(wait);
      for (const c of controls) { s.use(c); s.settle(wait); }
      if (pose) { s.pose(...pose, id); s.settle(0.1); }
      return s.info();
    }, id, Number(step ?? 1), (controls ?? '').split(',').filter(Boolean), pose ? pose.split(',').map(Number) : null, wait);
    await page.screenshot({ path: out, fullPage: id === 'page' });
    console.log(out.split('/').pop(), JSON.stringify(info));
  }
  if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].join('\n'));
} finally { await close(); }
