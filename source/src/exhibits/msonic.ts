import * as THREE from 'three';
import { C, ball, box, clamp, cyl, damp, ease, mat, panel, rod, rr, seeded, text, type Exhibit, type Panel } from '../kit';

const ORANGE = '#e8690b', N = 98, SPAN = 16, X0 = -7.6, Y = 3.6, Z = -17.4, TARGET = 0.95;
const NAMES = ['Cleanup', 'Rumble cut', 'Clarity', 'Soften S', 'Even out', 'Warmth', 'Space', 'Finish'];
/** The app's own preset amounts, 0 to 100, in the order above. */
const PRESETS: Record<string, number[]> = {
  original: [0, 0, 0, 0, 0, 0, 0, 0],
  clean: [55, 45, 50, 40, 55, 30, 15, 60],
  spy: [60, 55, 58, 45, 65, 42, 18, 70],
  night: [65, 65, 55, 40, 60, 35, 28, 65],
};
/** Sample sentence: word, first bar, bars, recorded loudness, bars that are a sharp S. */
const WORDS: [string, number, number, number, number][] = [['She', 3, 11, 0.95, 4], ['said', 19, 13, 0.34, 4], ['leave', 37, 16, 1.55, 0], ['before', 58, 16, 0.4, 0], ['sunrise', 78, 18, 1.2, 4]];

const show = (o: THREE.Object3D, v: boolean) => { if (o.visible !== v) o.traverse((c) => { c.visible = v; }); };
/** Bars that grow from their own middle. */
function bars(n: number, w: number, d: number, m: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(w, 1, d), m, n); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}

export default function build(): Exhibit {
  const group = new THREE.Group(), rnd = seeded(41), barX = (i: number) => X0 + (i * SPAN) / (N - 1);
  let step = 0, preset = 'original', goal = PRESETS.original.slice();
  const amount = goal.slice(), shown = goal.slice();

  // Voice shape for every bar
  const shape = new Float32Array(N), gain = new Float32Array(N), sharp = new Uint8Array(N), tail = new Float32Array(N), wobble = Array.from({ length: N }, () => 0.55 + rnd() * 0.75), detail = Array.from({ length: N }, () => rnd()), hissy = Array.from({ length: N }, () => 0.45 + rnd() * 0.55);
  for (const [, first, count, loud, s] of WORDS) for (let k = 0; k < count + 7; k++) {
    const i = first + k; if (i >= N) break;
    if (k < count) { shape[i] = 0.3 + 0.7 * Math.sin(((k + 0.8) / (count + 0.6)) * Math.PI) ** 0.7; gain[i] = loud; sharp[i] = k < s ? 1 : 0; } else if (!shape[i]) tail[i] = loud * Math.exp(-(k - count) * 0.45);
  }

  const speech = bars(N, 0.115, 0.34, mat(ORANGE)), ghost = bars(N, 0.115, 0.1, new THREE.MeshBasicMaterial({ color: '#f0a873', transparent: true, opacity: 0.42, depthWrite: false })); ghost.castShadow = false;
  const hiss = bars(N * 2, 0.045, 0.12, mat('#7f8c94')), rumble = bars(33, 0.44, 0.5, mat('#96a3a9'));
  const pale = new THREE.MeshBasicMaterial({ color: '#7f8c94', transparent: true, opacity: 0.3, depthWrite: false }), hissWas = bars(N, 0.06, 0.05, pale), rumbleWas = bars(33, 0.44, 0.1, pale); hissWas.castShadow = rumbleWas.castShadow = false;
  group.add(speech, ghost, hiss, rumble, hissWas, rumbleWas);
  group.add(rod([X0 - 0.5, Y, Z], [X0 + SPAN + 0.5, Y, Z], 0.035, mat(C.ink)), box(17.6, 0.3, 2, mat(C.model), [0.4, 0.15, Z - 0.1], 0.05));
  for (const x of [X0 - 0.5, X0 + SPAN + 0.5]) group.add(cyl(0.07, 0.07, Y - 0.2, mat(C.ink), [x, Y / 2 + 0.05, Z]), ball(0.13, mat(C.ink), [x, Y, Z]));

  // Words under the wave
  const words = panel(SPAN, 0.56, 120, (g, _w, h) => WORDS.forEach(([s, first, count]) => text(g, s, (((first + (count - 1) / 2) * SPAN) / (N - 1)) * 120, h * 0.74, 56, C.ink, 700, 'center')), { transparent: true });
  words.position.set(X0 + SPAN / 2, 1.58, Z + 1.05); group.add(words);

  // Labels
  const tag = (s: string, bg: string, fg: string, w: number): Panel => { const p = panel(w, 0.5, 150, (g, W, H) => { rr(g, 0, 0, W, H, 14, bg); text(g, s, W / 2, H * 0.7, 46, fg, 700, 'center'); }, { transparent: true }); group.add(p); return p; };
  const speechTag = tag('Speech', ORANGE, C.ink, 1.7), hissTag = tag('Hiss and wind', '#6d7a82', '#ffffff', 2.9), rumbleTag = tag('Low rumble', '#6d7a82', '#ffffff', 2.4), level = tag('Same loudness', C.ink, '#ffffff', 3);
  const esses = WORDS.filter((w) => w[4]).map((w) => ({ p: tag('S', C.ink, '#ffffff', 0.5), i: w[1] + 1 }));
  const guides = [1, -1].map(() => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), mat(C.ink), 32), o = new THREE.Object3D(); for (let i = 0; i < 32; i++) { o.position.set(X0 + (i * SPAN) / 31, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } group.add(m); return m; });

  // The recording the wave comes from
  const phone = new THREE.Group(); phone.position.set(-9.7, 0, -16.6); phone.rotation.y = 0.35; group.add(phone);
  const memo = panel(1.42, 2.82, 150, (g, w, h) => {
    rr(g, 0, 0, w, h, 26, C.ink); text(g, 'Recording', w / 2, 74, 36, '#ffffff', 700, 'center'); g.fillStyle = '#e5484d'; g.beginPath(); g.arc(w / 2, 318, 40, 0, 7); g.fill(); text(g, 'Sample', w / 2, 398, 30, '#c9d2dc', 600, 'center');
    for (let i = 0; i < 17; i++) { const b = 14 + Math.abs(Math.sin(i * 1.9) * 66); rr(g, 22 + i * 10.2, 178 - b / 2, 6, b, 3, i % 3 ? ORANGE : '#9aa7ad'); }
  }, { transparent: true });
  memo.position.set(0, 2.4, 0.095); phone.add(box(1.56, 2.96, 0.16, mat('#2b3650', { roughness: 0.4 }), [0, 2.4, 0], 0.08), memo, box(1.9, 0.92, 0.8, mat(C.model), [0, 0.46, 0], 0.06));

  // Eight sliders
  const CW = 1.86, CH = 0.66, TRACK = 1.56, desk = new THREE.Group(); group.add(desk);
  const back = box(1, 1, 0.12, mat('#ffffff')), feet = [box(0.12, 1, 0.12, mat(C.ink)), box(0.12, 1, 0.12, mat(C.ink))]; desk.add(back, ...feet);
  const slots = NAMES.map((name, i) => {
    const g = new THREE.Group(); desk.add(g);
    const face = panel(CW, CH, 170, (c, w, h) => { text(c, name, 26, 46, 35, C.ink, 650); text(c, String(Math.round(goal[i])), w - 26, 46, 38, goal[i] ? '#a34400' : '#5d6b7a', 800, 'right'); rr(c, 25, h - 40, w - 50, 14, 7, '#d3dbe0'); }, { transparent: true });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 0.085, 0.03), mat(ORANGE)), knob = cyl(0.11, 0.11, 0.12, mat(C.ink), [0, 0, 0.09], 24); knob.rotation.x = Math.PI / 2; fill.position.set(0, -0.135, 0.015); knob.position.y = -0.135; g.add(face, fill, knob);
    return { g, face, fill, knob };
  });
  const setGoal = (next: number[]) => { goal = next.slice(); slots.forEach((s) => s.face.redraw()); };
  const STEPS = [[], [0, 1], [3, 4], [0, 1, 2, 3, 4, 5, 6, 7]];

  const o = new THREE.Object3D(); let deskIn = 0, before = 0;
  const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, h: number, w = 1) => { o.position.set(x, y, z); o.scale.set(w, Math.max(0.001, h), 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  return {
    group,
    solid: [[-9.7, -16.6, 1.1], [-6, -17.4, 1.3], [-3.6, -17.4, 1.3], [-1.2, -17.4, 1.3], [1.2, -17.4, 1.3], [3.6, -17.4, 1.3], [6, -17.4, 1.3], [8.2, -17.4, 1.3]],
    step(i) {
      step = i; const c = PRESETS.clean; preset = i === 3 ? 'clean' : 'original'; deskIn = 0;
      setGoal(i === 3 ? c : c.map((v, k) => ((i >= 1 && k < 2) || (i >= 2 && (k === 3 || k === 4)) ? v : 0)));
    },
    control(id) { if (!PRESETS[id]) return; preset = id; setGoal(PRESETS[id]); },
    on: () => (step === 3 ? [preset] : []),
    status: () => (step === 1 ? 'Cleanup 55, Rumble cut 45' : step === 2 ? 'Even out 55, Soften S 40' : step === 3 ? (preset === 'original' ? 'Original: nothing changed' : 'Faint bars show the original') : ''),
    update({ dt, t, camera, still }) {
      const narrow = camera.aspect < 1, time = still ? 0 : t;
      goal.forEach((v, i) => { amount[i] = damp(amount[i], v, 4, dt); shown[i] = damp(shown[i], v, 8, dt); });
      // A curve that makes small differences between presets visible in the drawing
      const [clean, cut, clarity, soft, even, warm, space, finish] = amount.map((v) => (v / 70) ** 1.6);
      before = damp(before, step === 2 || (step === 3 && preset !== 'original') ? 1 : 0, 6, dt);

      const top = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const x = barX(i), live = 1 + Math.sin(time * 2.2 + i * 0.7) * 0.035;
        const raw = shape[i] * gain[i] * (sharp[i] ? 0.8 + detail[i] * 0.9 : wobble[i]);
        const g = THREE.MathUtils.lerp(gain[i], TARGET, clamp(even * 1.12, 0, 1)), fine = sharp[i] ? (0.8 + detail[i] * 0.9) * (1 - 0.72 * clamp(soft * 1.5, 0, 1)) : THREE.MathUtils.lerp(wobble[i], 0.62 + detail[i] * 0.62, clamp(clarity, 0, 1) * 0.5);
        let h = shape[i] * g * fine * (1 + finish * 0.16), low = h * (1 + warm * 0.42);
        if (tail[i]) { h = tail[i] * space * 1.5; low = h; }
        h *= live; low *= live; top[i] = h;
        put(speech, i, x, Y + (h - low) / 2, Z, Math.max(0.05, h + low), 1 + warm * 0.18);
        put(ghost, i, x, Y, Z + (raw * 2 > h + low ? -0.24 : 0.2), raw * 2 * before);
      }
      const noise = 1 - 0.93 * clamp(clean * 1.35, 0, 1), boom = 1 - 0.9 * clamp(cut * 1.7, 0, 1);
      for (let i = 0; i < N * 2; i++) { const x = barX(i / 2) + 0.04, k = Math.floor(i / 2), h = (0.5 + hissy[(k * 7 + (i % 2) * 31) % N] * 0.95) * (0.85 + 0.25 * Math.sin(i * 0.21 + time * 1.3)); put(hiss, i, x, Y, Z - 0.42, h * 1.75 * noise); }
      for (let i = 0; i < 33; i++) { const h = (0.58 + 0.34 * Math.sin(i * 0.62 + time * 0.9)) * boom + 0.03; put(rumble, i, X0 + (i * SPAN) / 32, 0.3 + h / 2, Z + 0.55, h); }
      const was = step === 1; show(hissWas, was); show(rumbleWas, was);
      if (was) { for (let i = 0; i < N; i++) put(hissWas, i, barX(i) + 0.04, Y, Z - 0.5, (0.5 + hissy[(i * 7) % N] * 0.95) * 1.75); for (let i = 0; i < 33; i++) { const h = 0.61 + 0.34 * Math.sin(i * 0.62); put(rumbleWas, i, X0 + (i * SPAN) / 32, 0.3 + h / 2, Z + 0.25, h); } }
      for (const m of [speech, ghost, hiss, rumble, hissWas, rumbleWas]) m.instanceMatrix.needsUpdate = true;

      // Labels sit where the visitor is looking
      show(phone, step === 0); phone.position.set(narrow ? 0.95 : -9.7, narrow ? -0.32 : 0, narrow ? -10.2 : -16.6); phone.scale.setScalar(narrow ? 0.36 : 1); phone.rotation.y = narrow ? -0.2 : 0.35;
      const cx = step === 1 ? (narrow ? -2.2 : -1.4) : narrow ? 0 : 1.2; show(speechTag, step === 0); show(hissTag, step < 2); show(rumbleTag, step < 2);
      speechTag.position.set(narrow ? -1.6 : -0.6, Y + 2.35, Z + 0.5); hissTag.position.set(narrow ? (step === 1 ? -1.95 : 1.7) : cx + 3, Y + (step === 1 ? 1.75 : 2.35), Z + 0.5); rumbleTag.position.set(narrow ? cx : cx + 3, narrow && step === 1 ? 0.95 : 0.55, Z + 1.35);
      show(level, step === 2); level.position.set(narrow ? 1.05 : 2.95, Y + (narrow ? 1.6 : 1.45), Z + 0.5);
      guides.forEach((g, k) => { show(g, step === 2); g.position.set(0, Y + (k ? -1.06 : 1.06), Z + 0.32); });
      esses.forEach(({ p, i }) => { show(p, step === 2); p.position.set(barX(i) + 0.08, Y + Math.max(1.35, top[i] + 0.4), Z + 0.45); });

      // Slider board: a row in front of the wave, or above it on a phone
      const list = STEPS[step], cols = list.length < 3 ? 2 : narrow ? 3 : 4, rows = Math.ceil(list.length / cols); deskIn = damp(deskIn, list.length ? 1 : 0, 6, dt); show(desk, deskIn > 0.03 && list.length > 0);
      if (list.length) {
        const w = cols * CW, h = rows * CH; back.scale.set(w + 0.16, h + 0.16, 1); back.position.z = -0.08;
        slots.forEach((s, i) => { const k = list.indexOf(i); show(s.g, k >= 0 && deskIn > 0.03); if (k < 0) return; s.g.position.set((k % cols + 0.5) * CW - w / 2, h / 2 - (Math.floor(k / cols) + 0.5) * CH, 0); const u = shown[i] / 100; s.fill.scale.x = Math.max(0.001, TRACK * u); s.fill.position.x = -TRACK / 2 + (TRACK * u) / 2; s.knob.position.x = -TRACK / 2 + TRACK * u; });
        const k = narrow ? (step === 3 ? 0.58 : 0.86) : step === 3 ? 0.93 : 1.12;
        desk.position.set(narrow ? (step === 1 ? -2.8 : step === 2 ? 0 : 2.43) : step === 1 ? 0.6 : step === 2 ? 2.2 : 3.45, narrow ? (step === 3 ? 0.8 : 0.42) : step === 3 ? 0.74 : h / 2 + 0.28, narrow ? -14 : -15.3); desk.scale.setScalar(ease(deskIn) * k);
        feet.forEach((f, i) => { f.position.set((i ? 1 : -1) * (w / 2 - 0.4), -h / 2 - 0.1, -0.12); f.scale.y = 0.5; });
      }
    },
  };
}
