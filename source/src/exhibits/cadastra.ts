import * as THREE from 'three';
import { C, box, clamp, damp, ease, mat, ownMat, panel, rr, seeded, text, type Exhibit, type Panel } from '../kit';

const PINK = '#e0247c', W = 11, H = 7.5, COLS = 6, ROWS = 4, TW = W / COLS, TH = H / ROWS, RES = 180, GAP = 0.3;
const READ = 0.38, FLIP = 0.55, START = 0.9, CLOSE = START + COLS * ROWS * READ + FLIP + 0.9;
const RIM = { idle: '#8d9a9b', reading: '#f27a12', done: '#1c9a5a', bent: '#e8b400', missing: '#d0342c' };

// ---- one made-up survey, drawn twice ---------------------------------------
type P2 = [number, number];
/** The street is an arc; every side line points at its centre, so the bearings are true to the drawing. */
const CX = 5.25, CY = -7.4, R = 11.5, HALF = 0.45, DEPTH = 2.1, STEP = 6.5, FEET = 60;
const ANGLES = [-3, -2, -1, 0, 1, 2, 3].map((k) => k * STEP);
const at = (r: number, deg: number): P2 => [CX + r * Math.sin((deg * Math.PI) / 180), CY + r * Math.cos((deg * Math.PI) / 180)];
const SIDES = [{ front: R + HALF, back: R + HALF + DEPTH, first: 1 }, { front: R - HALF, back: R - HALF - DEPTH, first: 7 }];
const bearing = (deg: number) => { const a = Math.abs(deg); return `N ${String(Math.floor(a)).padStart(2, '0')}°${a % 1 ? '30' : '00'}’ ${deg < 0 ? 'W' : 'E'}`; };

interface Look { line: string; faint: string; words: string; corner: string; crisp: boolean; skipSides?: boolean }
function survey(g: CanvasRenderingContext2D, k: Look): void {
  const px = ([x, y]: P2): P2 => [x * RES, (H - y) * RES];
  const line = (a: P2, b: P2, w: number, c = k.line) => { g.strokeStyle = c; g.lineWidth = w * RES; g.beginPath(); g.moveTo(...px(a)); g.lineTo(...px(b)); g.stroke(); };
  const arc = (r: number, a: number, b: number, w: number, c = k.line) => { g.strokeStyle = c; g.lineWidth = w * RES; g.beginPath(); const [x, y] = px([CX, CY]); g.arc(x, y, r * RES, ((a - 90) * Math.PI) / 180, ((b - 90) * Math.PI) / 180); g.stroke(); };
  const word = (s: string, p: P2, turn: number, size: number, weight = 600, c = k.words) => { g.save(); g.translate(...px(p)); g.rotate((turn * Math.PI) / 180); text(g, s, 0, size * RES * 0.35, size * RES, c, weight, 'center'); g.restore(); };
  g.lineCap = 'round';
  const lo = ANGLES[0], hi = ANGLES[6];
  g.setLineDash([26, 14]); arc(R, lo, hi, 0.016, k.faint); g.setLineDash([]);
  for (const s of SIDES) {
    arc(s.front, lo, hi, 0.04);
    for (let i = 0; i < 6; i++) {
      const mid = (ANGLES[i] + ANGLES[i + 1]) / 2, out = s.back > s.front ? 1 : -1;
      line(at(s.back, ANGLES[i]), at(s.back, ANGLES[i + 1]), 0.04);
      word(String(s.first + i), at((s.front + s.back) / 2, mid + 0.35), mid, 0.5, 800);
      const chord = 2 * s.back * Math.sin((STEP * Math.PI) / 360) * FEET;
      word(`${chord.toFixed(2)}’`, at(s.back + out * 0.2, mid), mid, 0.21);
    }
    if (!k.skipSides) for (const a of ANGLES) {
      line(at(s.front, a), at(s.back, a), 0.04);
      word(bearing(a), at((s.front + s.back) / 2, a + (0.16 / s.front) * 57.3), a - 90, 0.19);
    }
    for (const a of ANGLES) for (const r of [s.front, s.back]) {
      if (k.skipSides) continue;
      g.beginPath(); g.arc(...px(at(r, a)), 0.075 * RES, 0, 7);
      if (k.crisp) { g.fillStyle = k.corner; g.fill(); } else { g.fillStyle = '#cfcfca'; g.fill(); g.strokeStyle = k.corner; g.lineWidth = 4; g.stroke(); }
    }
  }
  [...'EXAMPLE LANE'].forEach((ch, i) => { const a = (i - 5.5) * 1.45; word(ch, at(R + 0.2, a), a, 0.3, 700); });
  // Title and north arrow
  g.strokeStyle = k.line; g.lineWidth = 0.02 * RES; g.strokeRect(0.12 * RES, 0.12 * RES, (W - 0.24) * RES, (H - 0.24) * RES);
  g.save(); g.translate(0.34 * RES, (H - 0.72) * RES);
  text(g, 'SAMPLE PLAT', 0, 0, 0.25 * RES, k.words, 800); text(g, 'Made-up example', 0, 0.28 * RES, 0.2 * RES, k.words, 500); g.restore();
  word('N', [10.45, 6.95], 0, 0.34, 800); line([10.45, 5.7], [10.45, 6.65], 0.035); line([10.45, 6.68], [10.3, 6.35], 0.035); line([10.45, 6.68], [10.6, 6.35], 0.035);
  line([8.9, 0.5], [10.6, 0.5], 0.03); for (const x of [8.9, 9.75, 10.6]) line([x, 0.42], [x, 0.58], 0.03); word('0        50       100 ft', [9.82, 0.8], 0, 0.2);
}
function scan(g: CanvasRenderingContext2D): void {
  const w = W * RES, h = H * RES, rnd = seeded(11);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.fillStyle = '#a7a8a5'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2); g.rotate(-0.021); g.translate(-w / 2, -h / 2);
  g.fillStyle = '#cfcfca'; g.fillRect(16, 16, w - 32, h - 32);
  g.filter = 'blur(1.1px)'; survey(g, { line: '#7b7d7e', faint: '#a2a3a2', words: '#808283', corner: '#7b7d7e', crisp: false }); g.filter = 'none';
  for (const [x, y, r, c] of [[0.24, 0.3, 0.3, '224,224,218'], [0.7, 0.62, 0.34, '222,222,217'], [0.9, 0.15, 0.22, '170,170,166'], [0.45, 0.95, 0.24, '176,176,172']] as const) {
    const f = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r); f.addColorStop(0, `rgba(${c},.55)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 2600; i++) { const s = 1 + rnd() * rnd() * 5; g.fillStyle = rnd() < 0.62 ? `rgba(70,72,74,${0.2 + rnd() * 0.45})` : 'rgba(240,240,236,.7)'; g.fillRect(rnd() * w, rnd() * h, s, s); }
  g.fillStyle = 'rgba(80,82,84,.16)'; for (const x of [0.17, 0.58, 0.81]) g.fillRect(w * x, 0, 3, h);
  g.restore();
}
/** Tiles the simulated model gets wrong: col, row, what happens. */
const FAULTS: Record<number, { kind: 'bent' | 'missing'; note: string; y: number }> = {
  [3 + 1 * COLS]: { kind: 'missing', note: 'line missing', y: 0.42 }, [4 + 2 * COLS]: { kind: 'bent', note: 'lines do not meet', y: 1.7 }, [1 + 0 * COLS]: { kind: 'bent', note: 'lines do not meet', y: 1.62 },
};
function clean(g: CanvasRenderingContext2D): void {
  const look: Look = { line: C.ink, faint: '#9aa5b8', words: C.ink, corner: PINK, crisp: true };
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * TW * RES, y = Math.floor(i / COLS) * TH * RES, f = FAULTS[i];
    g.save(); g.beginPath(); g.rect(x, y, TW * RES, TH * RES); g.clip();
    g.fillStyle = !f ? '#ffffff' : f.kind === 'missing' ? '#fbdcd8' : '#ffeeb3'; g.fillRect(x, y, TW * RES + 1, TH * RES + 1);
    if (f?.kind === 'bent') { g.translate(x, y); g.rotate(0.07); g.translate(-x - 0.02 * RES, -y + 0.16 * RES); }
    survey(g, { ...look, skipSides: f?.kind === 'missing' }); g.restore();
    if (f) { const w = f.note.length * 0.107 * RES; rr(g, x + (TW * RES - w) / 2, y + (f.y - 0.17) * RES, w, 0.32 * RES, 10, f.kind === 'missing' ? RIM.missing : C.ink); text(g, f.note, x + (TW * RES) / 2, y + (f.y + 0.06) * RES, 0.2 * RES, '#fff', 700, 'center'); }
  }
}

// ---- the exhibit -----------------------------------------------------------
export default function build(): Exhibit {
  const group = new THREE.Group(), sheet = new THREE.Group(); group.add(sheet);
  let step = 0, clock = 0, spread = 0, grow = 0, first = true;

  // Both drawings share one picture: scan on top, clean version below.
  const pad = 0.1, full = H * 2 + pad;
  const art = panel(W, full, RES, (g) => { scan(g); g.save(); g.translate(0, (H + pad) * RES); clean(g); g.restore(); });
  const faceMat = art.material as THREE.Material;
  const tiles = Array.from({ length: COLS * ROWS }, (_, i) => {
    const c = i % COLS, r = Math.floor(i / COLS), u0 = c / COLS, u1 = (c + 1) / COLS, x = TW / 2, y = TH / 2, z = 0.045;
    const v = (top: number) => 1 - top / full, a = r * TH, b = (r + 1) * TH, o = H + pad;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-x, y, z, -x, -y, z, x, -y, z, x, y, z, x, y, -z, x, -y, -z, -x, -y, -z, -x, y, -z], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v(a), u0, v(b), u1, v(b), u1, v(a), u0, v(o + a), u0, v(o + b), u1, v(o + b), u1, v(o + a)], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const m = ownMat(RIM.idle), rim = box(TW, TH, 0.07, m), hold = new THREE.Group(); hold.add(rim, new THREE.Mesh(geo, faceMat)); sheet.add(hold);
    return { hold, rim, m, c, r, turn: 0, pop: 0 };
  });
  const posts = [-1, 1].map((s) => { const p = box(0.24, 1, 0.24, mat(C.ink), [s * 3.6, 0, -20.05]); group.add(p); return p; });
  const foot = box(W + 0.6, 0.3, 1.5, mat(C.model), [0, 0.15, -20], 0.06); group.add(foot);

  // Measured scores
  const bars = new THREE.Group(); bars.position.set(9.3, 0, -17.5); bars.rotation.y = -0.34; group.add(bars);
  const SCALE = 6.4, BASE = 1.05;
  const scores: [string, string, number, string, string][] = [['Original', 'model', 0.669, '#5d6a86', '#fff'], ['Fine-tuned', 'by me', 0.267, '#f2a5c8', C.ink], ['Both', 'combined', 0.722, PINK, '#fff']];
  bars.add(box(4.3, BASE, 1.5, mat('#ffffff'), [0, BASE / 2, 0], 0.05));
  const cols = scores.map(([a, b, v, colour], i) => {
    const x = (i - 1) * 1.36, bar = box(1.02, 1, 1.02, mat(colour), [x, 0, 0]); bars.add(bar);
    const name = panel(1.34, 0.72, 180, (g, w, h) => { text(g, a, w / 2, h * 0.43, 41, C.ink, 700, 'center'); text(g, b, w / 2, h * 0.83, 41, C.ink, 700, 'center'); }, { transparent: true }); name.position.set(x, 0.5, 0.76);
    const score = panel(1.34, 0.6, 180, (g, w, h) => text(g, v.toFixed(3), w / 2, h * 0.8, 84, C.ink, 800, 'center'), { transparent: true }); score.position.set(x, 0, 0.52);
    bars.add(name, score); return { bar, score, v };
  });
  const level = box(4.1, 0.035, 0.035, mat(C.ink), [0, BASE + 0.669 * SCALE, 0.56]); bars.add(level);
  const zero = panel(0.5, 0.34, 180, (g, w, h) => text(g, '0', w * 0.5, h * 0.86, 56, C.ink, 700, 'center'), { transparent: true }); zero.position.set(-2.4, BASE + 0.05, 0.5);
  bars.add(zero, box(4.3, 0.05, 0.05, mat(C.ink), [0, BASE + 0.01, 0.74]));
  const head: Panel = panel(4.3, 0.95, 160, (g, w, h) => { text(g, 'Line score', w / 2, h * 0.4, 62, C.ink, 800, 'center'); text(g, '119 unseen tiles, higher is better', w / 2, h * 0.84, 40, C.ink, 600, 'center'); }, { transparent: true });
  head.position.set(0, BASE + 0.722 * SCALE + 1.35, 0.2); bars.add(head);

  const reading = () => clamp(Math.floor((clock - START) / READ), -1, COLS * ROWS);
  const solid: Exhibit['solid'] = [[9.3, -17.5, 2.2], ...[-2, -1, 0, 1, 2].map((i): [number, number, number] => [0.9 + i * 2.4, -20, 1.3])];
  return {
    group,
    solid,
    step(i) { step = i; if (i === 2) clock = 0; },
    control(id) { if (id === 'replay') { step = 2; clock = 0; } },
    on: () => [],
    status() {
      if (step === 1) return '6 across, 4 down: 24 tiles';
      if (step !== 2) return '';
      const n = reading(); return n < 0 ? 'Getting ready' : n < 24 ? `Tile ${n + 1} of 24` : '24 tiles read: 21 right, 3 with mistakes';
    },
    update({ dt, camera }) {
      const tall = camera.aspect < 0.8; clock += dt;
      const apart = step === 1 || (step === 2 && clock < CLOSE);
      spread = damp(spread, apart ? 1 : 0, 4, dt);
      // Narrow screens get a smaller sheet, held higher so the card does not cover it.
      const size = tall ? [0.8, 0.62, 0.53, 0.53][step] : 1, k = first ? 1 : 1 - Math.exp(-5 * dt); first = false;
      const s = THREE.MathUtils.lerp(sheet.scale.x, size, k), low = tall ? [1.6, 2.1, 2.3, 2.3][step] : 0.42;
      const bottom = THREE.MathUtils.lerp(sheet.userData.low ?? low, low, k); sheet.userData.low = bottom;
      sheet.scale.setScalar(s); sheet.position.set(THREE.MathUtils.lerp(sheet.position.x, tall ? [0, -0.5, 0.5, -3][step] : step === 3 ? -4.6 : 0.9, k), bottom + (H / 2 + spread * GAP * 1.6) * s, -20);
      for (let i = 1; i < 6; i++) solid[i][0] = sheet.position.x + (i - 3) * 2.4 * s;
      foot.position.x = sheet.position.x; foot.scale.x = s;
      posts.forEach((p, i) => { p.scale.y = bottom + 0.1; p.position.set(sheet.position.x + (i ? 3.6 : -3.6) * s, (bottom + 0.1) / 2, -20.1); });

      const now = reading();
      tiles.forEach((t, i) => {
        const begin = START + i * READ, busy = step === 2 && i === now;
        const want = step === 3 ? 1 : step === 2 ? ease((clock - begin - READ) / FLIP) : 0;
        t.turn = step === 2 && clock > 0.5 ? want : damp(t.turn, want, 7, dt); t.pop = damp(t.pop, busy ? 1 : 0, 12, dt);
        const lift = t.pop * 0.5 + Math.sin(t.turn * Math.PI) * 0.7;
        t.hold.position.set((t.c - (COLS - 1) / 2) * (TW + GAP * spread), ((ROWS - 1) / 2 - t.r) * (TH + GAP * spread), lift);
        t.hold.rotation.y = t.turn * Math.PI;
        const edge = spread * (busy ? 0.22 : t.turn > 0.5 ? 0.16 : 0.05); t.rim.scale.set((TW + edge - 0.01) / TW, (TH + edge - 0.01) / TH, 1);
        t.m.color.set(busy ? RIM.reading : t.turn > 0.5 ? RIM[FAULTS[i]?.kind ?? 'done'] : t.turn > 0.02 ? RIM.reading : RIM.idle);
      });

      grow = damp(grow, step === 3 ? 1 : 0, 3.2, dt); bars.visible = grow > 0.02; bars.scale.setScalar(tall ? 0.76 : 1);
      cols.forEach(({ bar, score, v }) => { const h = Math.max(0.01, v * SCALE * grow); bar.scale.y = h; bar.position.y = BASE + h / 2; score.position.y = BASE + h + 0.32; });
      level.visible = head.visible = grow > 0.9;
    },
  };
}
