import * as THREE from 'three';
import { minimalArc, predictSignal } from '../exhibits-lib/predictor';
import { C, box, clamp, cyl, damp, ease, mat, paint, panel, rod, rr, strip, text, type Exhibit } from '../kit';

const YELLOW = '#f0b400', RED = '#d8352b', AMBER = '#f5a100', GREEN = '#1fa35c';
/** The real cycle of the light you can see, on the page clock: green 35 s, amber 4 s, red 51 s. */
const CYCLE = 90, GREEN_S = 35, AMBER_S = 4, OFFSET = 41, FAST = 6;
const mod = (x: number, m: number) => ((x % m) + m) % m;
/** Sample stops: how many cycles ago, and how many seconds after green the car moved off. */
const STOPS: [number, number][] = [[4803, 0.4], [3891, 1.9], [3020, 2.8], [2066, 0.9], [1129, 2.3], [954, 1.4], [37, 0.2]];
const greens = STOPS.map(([ago, late]) => OFFSET - ago * CYCLE + late);
const signal = { observations: greens.map((s) => ({ resumedAt: s * 1000 })) };
const TRY = [60, 75, 90, 110];
const spreadOf = (cycle: number) => minimalArc(greens, cycle);

const ROAD_Z = -19.3, LINE_X = 2.9, WAIT_X = 0.05, PORT = 9.5, END = 11.3;

function car(): THREE.Group {
  const g = new THREE.Group(), side = (pts: [number, number][], depth: number, m: THREE.Material) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3 }), m); mesh.position.z = -depth / 2; mesh.castShadow = true; return mesh;
  };
  g.add(side([[-2.25, 0.42], [-2.3, 0.9], [-2.1, 1.08], [-1.3, 1.14], [1.15, 1.08], [1.95, 0.92], [2.3, 0.72], [2.3, 0.42]], 1.78, mat('#ffffff', { roughness: 0.5 })));
  g.add(side([[-1.75, 1.12], [-0.85, 1.6], [0.25, 1.62], [1.2, 1.1]], 1.42, mat('#27324f', { roughness: 0.35 })));
  g.add(box(1.25, 0.07, 1.4, mat('#ffffff', { roughness: 0.5 }), [-0.28, 1.7, 0], 0.03));
  for (const x of [-1.4, 1.42]) for (const z of [-0.92, 0.92]) { const w = cyl(0.42, 0.42, 0.24, mat('#2a3040'), [x, 0.42, z]); w.rotation.x = Math.PI / 2; const hub = cyl(0.24, 0.24, 0.26, mat('#c9d2d4'), [x, 0.42, z]); hub.rotation.x = Math.PI / 2; g.add(w, hub); }
  g.add(box(0.08, 0.14, 1.6, mat(RED), [-2.37, 0.86, 0]), box(0.08, 0.12, 1.5, mat('#fff3c4'), [2.34, 0.76, 0]));
  return g;
}

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, clock = 0, demo = 0, cycle = 90, auto = true, now = 0, still = false, shownArc = '';

  // Junction
  const tar = mat('#93a3a4', { roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), white = paint('#ffffff');
  const slab = (w: number, d: number, x: number, z: number, m: THREE.Material, y: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; group.add(p); };
  slab(22.8, 4.4, 0, ROAD_Z, tar, 0.014); slab(4.2, 5.4, 6.2, -24.2, tar, 0.013);
  slab(0.4, 3.9, LINE_X, ROAD_Z, white, 0.03);
  for (const x of [-8.4, -6, -3.6, -1.2]) group.add(strip([x, ROAD_Z], [x + 1.1, ROAD_Z], 0.12, white, 0.03));
  // The road ends in two small tunnels, so the car can come and go without leaving the lot.
  for (const s of [-1, 1]) {
    const x = s * (PORT + 0.95), m = mat(C.model);
    group.add(box(1.9, 0.3, 4.6, m, [x, 2.55, ROAD_Z], 0.05), box(1.9, 2.5, 0.3, m, [x, 1.25, ROAD_Z - 2.15], 0.05), box(1.9, 2.5, 0.3, m, [x, 1.25, ROAD_Z + 2.15], 0.05), box(0.1, 2.4, 4.1, mat('#333c52'), [s * (END + 0.02), 1.2, ROAD_Z]));
  }
  const auto1 = car(); auto1.position.set(WAIT_X, 0, ROAD_Z); group.add(auto1);

  // Traffic light, turned so both the driver and the visitor can see its face
  const light = new THREE.Group(); light.position.set(3.7, 0, -22.4); light.rotation.y = -0.42; group.add(light);
  light.add(cyl(0.16, 0.2, 2.4, mat(C.ink), [0, 1.2, 0]), box(1.7, 4.3, 0.9, mat(C.ink), [0, 4.4, 0], 0.2));
  const lamps = [RED, AMBER, GREEN].map((colour, i) => {
    const m = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false }), y = 5.7 - i * 1.3;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.52, 40), m); lens.position.set(0, y, 0.47); light.add(lens);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 28, 1, true, Math.PI / 2, Math.PI), mat('#2c375a', { side: THREE.DoubleSide })); hood.rotation.x = Math.PI / 2; hood.position.set(0, y, 0.68); light.add(hood);
    return { m, on: new THREE.Color(colour), off: new THREE.Color(colour).lerp(new THREE.Color('#1b2440'), 0.8) };
  });

  // What the page in the car is doing
  let note = '', noteDot = RED;
  const bubble = panel(3.7, 1.15, 150, (g, w, h) => { rr(g, 4, 4, w - 8, h - 8, 30, '#ffffff', C.ink, 6); g.fillStyle = noteDot; g.beginPath(); g.arc(72, h / 2, 26, 0, 7); g.fill(); text(g, note, 122, h * 0.64, 62, C.ink, 700); }, { transparent: true });
  group.add(bubble);
  const say = (s: string, dot: string) => { if (s !== note || dot !== noteDot) { note = s; noteDot = dot; bubble.redraw(); } };

  // The ring: one full cycle, 0 at the top, read clockwise
  const ring = new THREE.Group(); ring.position.set(5.6, 1.75, -14.5); ring.rotation.order = 'YXZ'; ring.rotation.set(0.62, -0.27, 0); group.add(ring);
  const base = new THREE.Group(); base.position.set(5.6, 0, -14.5); base.add(cyl(0.35, 1.1, 1.35, mat(C.model), [0, 0.675, 0], 40)); group.add(base);
  ring.add(cyl(2.75, 2.75, 0.24, mat('#ffffff'), [0, -0.13, 0], 72));
  const face = panel(5.4, 5.4, 170, (g, w) => {
    const c = w / 2, m = 170, dir = (s: number) => (s / cycle) * Math.PI * 2 - Math.PI / 2;
    g.lineWidth = 0.62 * m; g.strokeStyle = '#d9e2df'; g.beginPath(); g.arc(c, c, 1.8 * m, 0, 7); g.stroke();
    const every = cycle > 90 ? 20 : cycle === 60 ? 10 : 15;
    for (let s = 0; s < cycle; s += 5) { const a = dir(s), big = s % every === 0; g.strokeStyle = C.ink; g.lineWidth = big ? 9 : 4; g.beginPath(); g.moveTo(c + Math.cos(a) * 2.12 * m, c + Math.sin(a) * 2.12 * m); g.lineTo(c + Math.cos(a) * (big ? 2.26 : 2.2) * m, c + Math.sin(a) * (big ? 2.26 : 2.2) * m); g.stroke(); if (big && cycle - s > every * 0.6) text(g, String(s), c + Math.cos(a) * 2.44 * m, c + Math.sin(a) * 2.44 * m + 17, 48, C.ink, 700, 'center'); }
    text(g, `${cycle} s`, c, c + 12, 150, C.ink, 800, 'center'); text(g, 'one full cycle', c, c + 72, 46, C.ink, 600, 'center');
  }, { transparent: true });
  face.rotation.x = -Math.PI / 2; face.position.y = 0.004; ring.add(face);
  const arcMat = mat(YELLOW, { side: THREE.DoubleSide }), arc = new THREE.Mesh(new THREE.BufferGeometry(), arcMat); arc.rotation.x = -Math.PI / 2; arc.position.y = 0.02; ring.add(arc);
  const drawArc = () => {
    const key = String(cycle); if (key === shownArc) return; shownArc = key; const { spread, phase } = spreadOf(cycle), k = (Math.PI * 2) / cycle, extra = 0.03;
    arc.geometry.dispose(); arc.geometry = new THREE.RingGeometry(1.49, 2.11, 72, 1, Math.PI / 2 - (phase + spread) * k - extra, spread * k + extra * 2);
  };
  const pegMat = mat(C.ink), headMat = mat('#e0531f');
  const pegs = greens.map((s, i) => {
    const g = new THREE.Group(); g.add(cyl(0.035, 0.035, 0.5, pegMat, [0, 0.25, 0], 10), cyl(0.12, 0.12, 0.16, headMat, [0, 0.52, 0], 18)); ring.add(g);
    return { g, s, r: 1.6 + (i % 3) * 0.2, a: 0, drop: 0 };
  });
  const angle = (s: number) => (mod(s, cycle) / cycle) * Math.PI * 2;
  const setCycle = (c: number) => { if (c === cycle) return; cycle = c; face.redraw(); shownArc = ''; settle = 0; };
  let settle = 9;

  // The countdown sign
  let later = false, count = '', small = '', signColour = C.ink;
  const sign = new THREE.Group(); sign.position.set(-1.1, 0, -22.6); group.add(sign);
  const board = panel(6, 3.3, 150, (g, w, h) => {
    rr(g, 0, 0, w, h, 34, signColour); text(g, count === '0' ? 'Predicted green' : later ? 'Next green in' : 'Green in', w / 2, h * 0.2, 66, '#fff', 700, 'center');
    text(g, count === '0' ? 'Now' : count, w / 2, h * 0.7, 270, signColour === C.ink ? YELLOW : '#fff', 800, 'center'); text(g, small, w / 2, h * 0.9, 40, '#fff', 600, 'center');
  }, { transparent: true });
  board.position.set(0, 4.45, 0.12); sign.add(board, box(6.1, 3.4, 0.2, mat(C.ink), [0, 4.45, 0], 0.09), rod([-2.2, 0, 0], [-2.2, 2.9, 0], 0.1, mat(C.ink)), rod([2.2, 0, 0], [2.2, 2.9, 0], 0.1, mat(C.ink)));

  const colourAt = (phase: number) => (phase < GREEN_S ? 2 : phase < GREEN_S + AMBER_S ? 1 : 0);
  /** Where the car is, from screen seconds since the light went green in a loop of `loop` seconds. */
  const RED_AT = GREEN_S + AMBER_S;
  const carAt = (s: number, loop: number, arrive: number): number => {
    const away = WAIT_X + 1.7 * s * s; if (away < 14) return away;
    return s < arrive ? -14 : WAIT_X + (-14 - WAIT_X) * Math.pow(1 - clamp((s - arrive) / Math.min(2.6, loop), 0, 1), 2.2);
  };
  const solid: Exhibit['solid'] = [[5.6, -14.5, 2.9], [WAIT_X, ROAD_Z, 1.8], [3.7, -22.4, 0.8], [-1.1, -22.6, 2.2]];
  let up = 0, rise = 0, fit = 1;
  const nice = (n: number) => n.toFixed(1);
  return {
    group, solid,
    step(i) {
      step = i; clock = 0; if (i === 0) demo = RED_AT + 2;
      if (i === 1) { setCycle(CYCLE); pegs.forEach((p) => { p.drop = 0; p.a = angle(p.s); }); }
      if (i === 2) { auto = true; setCycle(60); pegs.forEach((p) => { p.drop = 1; }); }
    },
    control(id) { const c = Number(id); if (TRY.includes(c)) { step = 2; auto = false; setCycle(c); } },
    on: () => (step === 2 ? [String(cycle)] : []),
    status() {
      if (step === 0) { return `Demo light, sped up ${FAST} times. ${note}`; }
      if (step === 1) { const n = pegs.filter((p) => p.drop > 0.9).length; return `Sample data: ${n} of ${pegs.length} stops`; }
      if (step === 2) { const s = spreadOf(cycle).spread, best = TRY.every((c) => spreadOf(c).spread >= s); return `${cycle} s: spread of ${nice(s)} s${best ? ', tightest of the four' : ''}`; }
      const p = predictSignal(signal, now * 1000); return p ? `Found a ${p.cycleSec} s cycle from ${p.observationCount} sample stops` : '';
    },
    update({ dt, t, camera, still: calm }) {
      const tall = camera.aspect < 0.8; still = calm; now = t; clock += dt; demo += dt * FAST;
      const p = step === 0 ? (still ? 80 : mod(demo, CYCLE)) : mod(t - OFFSET, CYCLE), rate = step === 0 ? FAST : 1, lit = colourAt(p);
      lamps.forEach((l, i) => l.m.color.copy(i === lit ? l.on : l.off));

      // The car drives into a tunnel at each end; inside, only the part still outside is drawn.
      const arrive = (RED_AT + (rate > 1 ? 3 : 6)) / rate, x = still ? (lit === 0 ? WAIT_X : 14) : carAt(p / rate, CYCLE / rate, arrive), half = 2.45;
      const lo = clamp(x - half, -END + 0.1, END - 0.1), hi = clamp(x + half, -END + 0.1, END - 0.1);
      auto1.visible = hi - lo > 0.2; auto1.scale.x = Math.max(0.01, (hi - lo) / (half * 2)); auto1.position.x = (lo + hi) / 2;
      const waited = p - (arrive + 2.2) * rate;
      if (step === 0) say(p < GREEN_S ? 'Stop logged' : waited < 0 ? 'Driving' : `Waiting ${Math.floor(waited / 2) * 2} s`, p < GREEN_S ? GREEN : waited < 0 ? '#9aa8b0' : RED);
      const by = p < GREEN_S ? WAIT_X : auto1.position.x; bubble.visible = step === 0 && lit !== 1 && Math.abs(by) < 8.5; bubble.position.set(by - 0.55, 2.85, ROAD_Z + 0.4);

      // Ring: only out while its two stops need it
      fit = damp(fit, tall ? (step === 2 ? 0.62 : 0.8) : 1, 5, dt); rise = damp(rise, step === 1 || step === 2 ? 1 : 0, 5, dt); ring.visible = base.visible = rise > 0.02;
      const size = Math.max(0.01, rise) * fit; ring.scale.setScalar(size); base.scale.setScalar(size); ring.position.y = 1.75 * size;
      solid[0][2] = rise > 0.5 ? 2.9 : 0;
      if (step === 2 && auto) { const turn = Math.floor(clock / 2.4); setCycle(still ? 90 : ([60, 75, 110][turn] ?? 90)); }
      settle += dt; if (settle > 0.7) drawArc(); arc.visible = step === 2 && settle > 0.7;
      pegs.forEach((q, i) => {
        if (step === 1) q.drop = ease((clock - 1.1 - i * 0.45) / 0.4);
        const want = angle(q.s); q.a = damp(q.a, want, 7, dt);
        q.g.visible = q.drop > 0.01; q.g.position.set(Math.sin(q.a) * q.r, (1 - q.drop) * 2.4, -Math.cos(q.a) * q.r);
      });

      up = damp(up, step === 3 ? 1 : 0, 5, dt); sign.visible = up > 0.02; sign.scale.y = Math.max(0.01, up);
      if (step === 3) {
        const r = predictSignal(signal, t * 1000); if (!r) return;
        later = lit === 2; const n = String(r.secondsToGreen), bg = r.secondsToGreen === 0 ? '#15804a' : C.ink, s = `${r.observationCount} stops, confidence ${Math.round(r.confidence * 100)}%`;
        if (n !== count || s !== small || bg !== signColour) { count = n; small = s; signColour = bg; board.redraw(); }
      }
    },
  };
}
