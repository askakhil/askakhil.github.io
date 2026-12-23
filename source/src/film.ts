import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH } from 'mediabunny';
import { LOTS, PERSON } from './content';
import { C, ease, rr, text } from './kit';
import { wrap } from './world';

interface Rig { canvas: HTMLCanvasElement; frame: (dt: number) => void; use: (id: string, lot: number) => void; enter: (i: number) => void; show: (i: number) => void; stops: { lot: number; step: number; title: string }[]; lot: number; w: number; h: number; jump: () => void; dolly: (metres: number) => void }
const FPS = 30;
/** Stops that need more time than the usual rhythm: seconds on screen, and how fast the scene runs. */
const HOLD: Record<string, { sec: number; speed: number }> = { 'cadastra/3': { sec: 8.6, speed: 2.4 } };

/** The whole street, for the post that introduces the site. */
const STREET = { id: 'street', name: 'Walk through my apps', line: 'Twelve lots, one app on each.', colour: C.ink, on: '#fbfdfc', status: 'Each stop on a lot shows the next step of using that app.', links: ['github'], steps: [] as (typeof LOTS)[number]['steps'] };

/** The stop that shows each app best, and the button to press there. */
const BEST: [string, number, string?][] = [['openshelf', 3], ['wallwake', 2], ['better-xr', 2], ['whereabouts', 3, 'find-keys'], ['spar', 2], ['slingshot', 2, 'p100'], ['cadastra', 3], ['signal', 4], ['soc', 4, 'snap-b'], ['msonic', 1], ['goals', 3], ['airpods', 2, 'left']];

/** Films one lot, or the whole street when lot is -1, from the live scene: the map rises, then every stop with its controls. Returns the MP4 as base64. */
export async function film(r: Rig): Promise<{ base64: string; seconds: number }> {
  const { w, h, lot } = r; let L = lot < 0 ? STREET : LOTS[lot]; const k = w / 1080, tall = h > w;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(out, { codec: 'avc', bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS }); await output.start();
  let n = 0, caption = '', since = 0, last = 0;

  const draw = () => {
    g.drawImage(r.canvas, 0, 0, w, h);
    const m = 44 * k;
    // Name plate
    const pw = tall ? w - m * 2 : 860 * k, tw = pw - 68 * k;
    g.font = `550 ${33 * k}px 'Overpass Variable'`; const two = g.measureText(L.line).width > tw, ph = (two ? 216 : 176) * k;
    g.fillStyle = L.colour; g.beginPath(); g.roundRect(m, m, pw, ph, 14 * k); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3 * k; g.stroke();
    text(g, L.name, m + 34 * k, m + 84 * k, 70 * k, L.on, 800); wrap(g, L.line, m + 34 * k, m + 138 * k, tw, 40 * k, 33 * k, L.on, 550);
    if (caption) {
      const cw = tall ? w - m * 2 : 860 * k, a = ease(since / 0.35);
      g.font = `750 ${50 * k}px 'Overpass Variable'`; const lines = g.measureText(caption).width > cw - 68 * k ? 2 : 1, ch = (62 + lines * 60) * k;
      g.globalAlpha = a; rr(g, m, h - m - ch, cw, ch, 14 * k, '#fbfdfc', C.ink, 3 * k); wrap(g, caption, m + 34 * k, h - m - ch + 78 * k, cw - 68 * k, 60 * k, 50 * k, C.ink, 750); g.globalAlpha = 1;
    }
    if (last > 0) {
      g.globalAlpha = ease(last / 0.5); g.fillStyle = '#fbfdfc'; g.fillRect(0, 0, w, h); g.fillStyle = L.colour; g.fillRect(0, 0, w, h * 0.42); g.fillStyle = C.ink; g.fillRect(0, h * 0.42, w, 4 * k);
      const x = 80 * k, big = tall ? 112 * k : 100 * k; wrap(g, L.name, x, h * 0.26, w - x * 2, big, big, L.on, 800);
      const y = wrap(g, L.status, x, h * 0.42 + 96 * k, w - x * 2, 56 * k, 42 * k, C.ink, 550);
      text(g, PERSON.name, x, h - 96 * k - (L.links[0] ? 54 * k : 0), 44 * k, C.ink, 800); if (L.links[0]) text(g, 'github.com/askakhil', x, h - 88 * k, 36 * k, '#51607a', 550); void y; g.globalAlpha = 1;
    }
  };
  const run = async (sec: number, speed = 1) => { for (let i = 0; i < Math.round(sec * FPS); i++) { r.frame(speed / FPS); since += 1 / FPS; if (last > 0) last += 1 / FPS; draw(); await source.add(n / FPS, 1 / FPS); n++; } };
  r.frame(0.02); r.frame(0.02); await run(0.7);
  const first = lot < 0 ? 0 : r.stops.findIndex((s) => s.lot === lot); r.enter(first); await run(3.4);
  for (let i = 0; i < L.steps.length; i++) {
    if (i) r.show(first + i);
    caption = L.steps[i].title; since = 0; const hold = HOLD[`${L.id}/${i + 1}`]; if (hold) { await run(1.6); await run(hold.sec, hold.speed); continue; }
    const list = (L.steps[i].controls ?? []).slice(0, 3);
    await run(list.length ? 1.9 : 3.8); for (const c of list) { r.use(c.id, lot); await run(list.length > 2 ? 1.6 : 2.1); }
  }
  if (lot < 0) {
    for (const [id, step, press] of BEST) {
      const n = LOTS.findIndex((l) => l.id === id); L = LOTS[n]; r.show(r.stops.findIndex((q) => q.lot === n && q.step === step - 1)); r.jump(); if (press) r.use(press, n);
      const ahead = id === 'cadastra' ? 5 : 0.7; for (let t = 0; t < ahead; t += 1 / FPS) r.frame(1 / FPS);
      for (let i = 0; i < 2 * FPS; i++) { r.dolly(0.35 / (2 * FPS)); await run(1 / FPS); }
    }
    L = STREET;
  }
  last = 0.01; await run(3);
  await output.finalize();
  const bytes = new Uint8Array((output.target as BufferTarget).buffer!); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { base64: btoa(s), seconds: n / FPS };
}
