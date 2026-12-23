import * as THREE from 'three';
import { C, ball, box, clamp, cyl, damp, ease, mat, ownMat, panel, rr, text, type Exhibit } from '../kit';

const WHITE = '#ffffff', DEG = Math.PI / 180, BW = 7, BH = 4.3;
type P3 = [number, number, number];
type Act = 'left' | 'right' | 'up' | 'slow' | '';

const show = (o: THREE.Object3D, v: boolean) => { if (o.visible !== v) o.traverse((c) => { c.visible = v; }); };
/** A dashed line through points, as one mesh. */
function dashed(pts: P3[], w: number, m: THREE.Material, dash = 0.34, gap = 0.22): THREE.InstancedMesh {
  const o = new THREE.Object3D(), list: THREE.Matrix4[] = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 1; i < pts.length; i++) {
    a.set(...pts[i - 1]); b.set(...pts[i]); const len = a.distanceTo(b), n = Math.max(1, Math.round((len + gap) / (dash + gap))), pitch = (len + gap) / n;
    for (let k = 0; k < n; k++) { o.position.copy(a).lerp(b, (k * pitch + (pitch - gap) / 2) / len); o.lookAt(b); o.scale.set(w, w, pitch - gap); o.updateMatrix(); list.push(o.matrix.clone()); }
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, list.length); list.forEach((x, i) => mesh.setMatrixAt(i, x)); return mesh;
}
/** A see-through surface drawn as a grid of lines, with the far side fainter. */
function wire(f: (u: number, v: number) => THREE.Vector3, nu: number, nv: number): THREE.Group {
  const pos: number[] = [], idx: number[] = [], lines: number[] = [], put = (p: THREE.Vector3) => lines.push(p.x, p.y, p.z);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = f(i / nu, j / nv); pos.push(p.x, p.y, p.z);
    if (i < nu) { put(p); put(f((i + 1) / nu, j / nv)); } if (j < nv) { put(p); put(f(i / nu, (j + 1) / nv)); }
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const back = new THREE.LineSegments(l, new THREE.LineBasicMaterial({ color: WHITE, transparent: true })), front = back.clone(); back.renderOrder = 1; front.renderOrder = 3;
  const skin = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#41527a', transparent: true, opacity: 0.72, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })); skin.renderOrder = 2;
  return new THREE.Group().add(back, skin, front);
}
/** An arc with an arrow head, turning round the vertical axis. Angle 0 faces into the lot, positive is left. */
function arc(r: number, a0: number, a1: number, m: THREE.Material): THREE.Group {
  const at = (a: number) => new THREE.Vector3(-Math.sin(a) * r, 0, -Math.cos(a) * r), pts = Array.from({ length: 13 }, (_, i) => at(a0 + ((a1 - a0) * i) / 12));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.075, 8), m), tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 14), m);
  const d = at(a1 + Math.sign(a1 - a0) * 0.01).sub(at(a1)).normalize(); tip.position.copy(at(a1)).addScaledVector(d, 0.12); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  return new THREE.Group().add(tube, tip);
}

export default function build(): Exhibit {
  const group = new THREE.Group(), white = mat(WHITE, { roughness: 0.6 }), ink = mat(C.ink), bright = new THREE.MeshBasicMaterial({ color: WHITE });
  let step = 0, act: Act = '', time = 9, auto = 0, place: 'mid' | 'left' | 'right' | 'up' = 'mid', peak = 0;

  // Survey stakes with white flags round the lot
  const spots = [[-11, -12], [-5.4, -12], [8.4, -12], [11, -19], [11, -26.4], [4, -26.4], [-4, -26.4], [-11, -26.4], [-11, -19]], o = new THREE.Object3D();
  const stakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.9, 0.1), mat('#c9a878'), spots.length), cloth = new THREE.PlaneGeometry(0.95, 0.6); cloth.translate(0.5, 0, 0);
  const flags = new THREE.InstancedMesh(cloth, mat(WHITE, { side: THREE.DoubleSide, emissive: WHITE, emissiveIntensity: 0.25 }), spots.length); stakes.castShadow = flags.castShadow = true;
  spots.forEach(([x, z], i) => { o.position.set(x, 0.95, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); stakes.setMatrixAt(i, o.matrix); o.position.y = 1.58; o.rotation.y = -0.25 + (i % 3) * 0.2; o.updateMatrix(); flags.setMatrixAt(i, o.matrix); });
  group.add(stakes, flags);
  const notice = new THREE.Group(); 
  const board = panel(2.6, 1.25, 170, (g, w, h) => { rr(g, 0, 0, w, h, 16, WHITE); g.setLineDash([26, 16]); rr(g, 14, 14, w - 28, h - 28, 8, undefined, C.ink, 6); g.setLineDash([]); text(g, 'Proposed', w / 2, 104, 76, C.ink, 800, 'center'); text(g, 'Nothing built yet', w / 2, 164, 42, C.ink, 600, 'center'); }, { transparent: true });
  board.position.z = 0.07; notice.add(box(2.6, 1.25, 0.08, white, [0, 0, 0.02], 0.04), board);

  // The head: front faces into the lot
  const bust = new THREE.Group(), neck = new THREE.Group(); group.add(bust); bust.add(neck); neck.position.y = 2.15;
  const skull = (u: number, v: number) => {
    const a = u * Math.PI * 2, b = v * Math.PI, y = Math.cos(b), r = Math.sin(b), jaw = y < 0 ? 1 + y * 0.32 : 1, f = Math.cos(a);
    return new THREE.Vector3(Math.sin(a) * r * 0.8 * jaw, 1.18 + y * 1.18, -f * r * (f > 0 ? 0.92 + (y < 0 ? -y * 0.12 : 0) : 1.02) * (y < 0 && f < 0 ? 1 + y * 0.45 : 1));
  };
  neck.add(wire(skull, 18, 12)); neck.children[0].position.y = 0.1;
  const nose = wire((u, v) => { const a = (u - 0.5) * Math.PI, k = v; return new THREE.Vector3(Math.sin(a) * 0.17 * (0.35 + k), 1.5 - k * 0.55, -0.88 - Math.cos(a) * 0.3 * k); }, 4, 4); neck.add(nose);
  const torso = [[2.5, 0.42, 0.42], [2.02, 0.42, 0.45], [1.84, 0.62, 0.5], [1.66, 1.2, 0.58], [1.42, 1.62, 0.66], [1.05, 1.8, 0.7], [0.5, 1.74, 0.67], [0.02, 1.62, 0.62]];
  bust.add(wire((u, v) => { const p = torso[Math.round(v * 7)], a = u * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * p[1], p[0], -Math.cos(a) * p[2]); }, 20, 7));
  const pod = mat(WHITE, { roughness: 0.35, emissive: WHITE, emissiveIntensity: 0.35 });
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.84, 1.3, 0.02); const ear = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.06, 8, 20), mat('#41527a')); ear.rotation.y = Math.PI / 2 - s * 0.35; ear.scale.y = 1.35; const stem = cyl(0.075, 0.065, 0.62, pod, [s * 0.1, -0.36, -0.05], 14); stem.rotation.x = 0.12; e.add(ear, ball(0.17, pod, [s * 0.07, -0.05, 0]), stem); neck.add(e); }
  neck.add(dashed([[0, 1.45, -1.35], [0, 1.45, -3.3]], 0.05, ink, 0.24, 0.18));

  // Arrows that show the last movement
  const slowGrey = mat('#7c8a99'), arrows: Record<string, THREE.Group> = {};
  const hub = new THREE.Group(); hub.position.set(0, 4.35, 0); hub.rotation.set(44 * DEG, 24 * DEG, 0, 'YXZ'); bust.add(hub);
  for (const s of [1, -1]) { const g = new THREE.Group(), backArc = arc(1.3, s * 52 * DEG, s * 8 * DEG, ink); g.add(arc(1.85, s * 4 * DEG, s * 58 * DEG, ink), backArc); arrows[s > 0 ? 'left' : 'right'] = g; hub.add(g); }
  const upG = new THREE.Group(), u1 = arc(1.75, -4 * DEG, 38 * DEG, ink), u2 = arc(1.4, 38 * DEG, 0, ink); for (const u of [u1, u2]) u.rotation.z = -Math.PI / 2; upG.position.set(1.25, 3.35, 0); upG.add(u1, u2); arrows.up = upG; bust.add(upG);
  arrows.slow = arc(1.85, 0, -64 * DEG, slowGrey); hub.add(arrows.slow);

  // The Mac desktop, only an outline
  const desk = new THREE.Group(); group.add(desk);
  notice.position.set(0, BH / 2 + 1.12, 0); notice.scale.setScalar(1.55); desk.add(notice);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ color: '#41527a', transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  const a = BW / 2, b = BH / 2; desk.add(glass, dashed([[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0], [-a, -b, 0]], 0.1, bright));
  const bar = panel(BW - 0.3, 0.34, 150, (g, w, h) => { text(g, 'Mac desktop (proposed)', 14, h * 0.72, 34, WHITE, 650); }, { transparent: true }); bar.position.set(0, b - 0.3, 0.03); bar.renderOrder = 4; glass.renderOrder = -1; desk.add(bar);
  const mid = dashed([[0, -b + 0.2, 0.02], [0, b - 0.6, 0.02]], 0.04, bright, 0.2, 0.2); desk.add(mid);
  const legs = [-2, 2].map((x) => { const l = box(0.09, 1, 0.09, mat('#c9a878'), [x, 0, -0.08]); desk.add(l); return l; });

  // The window
  const win = new THREE.Group(); win.position.z = 0.08; desk.add(win);
  const flat = (c: string, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: c })); m.position.z = z; win.add(m); return m; };
  const edge = flat(C.ink, 0), sheet = flat('#ffffff', 0.012), head = flat('#dfe5ec', 0.02);
  const title = panel(2.7, 0.4, 170, (g, _w, h) => { ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(24 + i * 30, h / 2, 10, 0, 7); g.fill(); }); text(g, place === 'up' ? 'System Settings' : 'Notes', 118, h * 0.68, 38, C.ink, 700); }, { transparent: true }); title.position.z = 0.03; win.add(title);
  const inside = panel(2.7, 1.5, 170, (g) => {
    if (place === 'up') ['Wi-Fi', 'Bluetooth', 'Sound'].forEach((s, i) => { rr(g, 14, 12 + i * 80, 54, 54, 14, ['#3b82d6', '#5568c9', '#d6577f'][i]); text(g, s, 88, 54 + i * 80, 42, C.ink, 650); });
    else { text(g, 'Shopping list', 16, 50, 46, C.ink, 750); [320, 250, 290].forEach((w, i) => rr(g, 16, 86 + i * 50, w, 20, 10, '#c3ccd6')); }
  }, { transparent: true }); inside.position.z = 0.03; win.add(inside);
  const LAY = { mid: [0, -0.2, 3.3, 2.5], left: [-1.7, -0.2, 3.2, 3.5], right: [1.7, -0.2, 3.2, 3.5], up: [0, -0.2, 4.2, 3.1] }, now = [...LAY.mid];

  // Speed gauge for the last stop
  const gauge = new THREE.Group(); group.add(gauge);
  const note = () => (act === 'slow' ? 'Too slow: ignored' : act ? 'Fast enough: counts' : 'Waiting for a move');
  const dial = panel(5, 1.15, 160, (g, w, h) => { rr(g, 0, 0, w, h, 22, WHITE); text(g, 'Head speed', 32, 58, 42, C.ink, 750); text(g, note(), w - 32, 58, 38, act === 'slow' ? '#5d6b7a' : C.ink, 650, 'right'); rr(g, 32, 112, w - 64, 44, 10, '#dbe2e8'); g.setLineDash([12, 8]); g.strokeStyle = C.ink; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.62, 78); g.lineTo(w * 0.62, 168); g.stroke(); g.setLineDash([]); text(g, 'flick line', w * 0.62 + 16, 102, 30, C.ink, 600); }, { transparent: true });
  const fillMat = ownMat(C.ink), fill = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 0.05), fillMat); gauge.add(box(5.04, 1.19, 0.08, white, [0, 0, -0.05], 0.03), dial, fill, box(0.1, 0.7, 0.08, mat('#c9a878'), [-1.6, -0.85, -0.06]), box(0.1, 0.7, 0.08, mat('#c9a878'), [1.6, -0.85, -0.06]));

  // Ground outlines
  const ring: P3[] = Array.from({ length: 25 }, (_, i) => [Math.sin((i / 24) * Math.PI * 2) * 2.4, 0.03, Math.cos((i / 24) * Math.PI * 2) * 2.4]);
  const floor = dashed(ring, 0.08, bright, 0.36, 0.24); floor.receiveShadow = false; bust.add(floor);

  const run = (id: Act) => { act = id; time = 0; peak = 0; auto = 0; };
  const redraw = () => { title.redraw(); inside.redraw(); dial.redraw(); };
  return {
    group,
    solid: [[-1.8, -16, 2], [1.9, -18, 0.6], [5.9, -18, 0.6], [-5.4, -12, 0.2], [8.4, -12, 0.2]],
    step(i) { step = i; act = ''; time = 9; peak = 0; place = 'mid'; auto = i === 0 ? 0 : 1.8; redraw(); },
    control(id) { run(id as Act); redraw(); },
    on: () => (act ? [act] : []),
    status() {
      if (step === 0 || !act) return '';
      if (act === 'slow') return 'Slow turn: ignored. A flick is fast and comes straight back.';
      return act === 'up' ? 'Flick up: System Settings opens' : `Flick ${act}: window fills the ${act} half`;
    },
    update({ dt, camera }) {
      const narrow = camera.aspect < 1;
      if (auto > 0) { auto -= dt; if (auto <= 0) { run(step === 2 ? 'slow' : 'right'); redraw(); } }
      time += dt;
      // Out and straight back for a flick; slow out, hold, slow back otherwise
      const swing = act === 'slow' ? (time < 2.4 ? ease(time / 2.4) : 1 - ease((time - 3.2) / 2.4)) : act ? (time < 0.13 ? ease(time / 0.13) : 1 - ease((time - 0.13) / 0.22)) : 0;
      const turn = act === 'left' ? 38 : act === 'right' ? -38 : act === 'slow' ? -60 : 0;
      neck.rotation.set((act === 'up' ? 26 : 0) * DEG * swing, turn * DEG * swing, 0, 'YXZ');
      if (act && act !== 'slow' && time > 0.1 && place !== act) { place = act; title.redraw(); inside.redraw(); }
      const goal = act === 'slow' ? 0.22 : act ? 0.92 : 0; peak = damp(peak, goal, act === 'slow' ? 3 : 22, dt);
      fill.scale.x = Math.max(0.001, 4.6 * peak); fill.position.set(-2.3 + 2.3 * peak, -0.262, 0.03); fillMat.color.set(act === 'slow' ? '#7c8a99' : C.ink);

      LAY[place].forEach((g, i) => { now[i] = damp(now[i], g, 14, dt); }); const [x, y, w, h] = now;
      win.position.x = x; win.position.y = y; edge.scale.set(w + 0.07, h + 0.07, 1); sheet.scale.set(w, h, 1); head.scale.set(w, 0.44, 1); head.position.y = h / 2 - 0.22; title.position.set(-w / 2 + 1.4, h / 2 - 0.22, 0.03); inside.position.set(-w / 2 + 1.5, h / 2 - 1.35, 0.03);
      Object.entries(arrows).forEach(([k, g]) => { show(g, step > 0 && k === act); g.scale.setScalar(clamp(time * 7, 0.01, 1)); });

      // A phone is too narrow for side by side, so the desktop moves above the head
      const last = step === 2, k = narrow ? 0.85 : 1, top = narrow ? 4.35 : 3.75;
      bust.position.set(narrow ? (last ? 0.85 : 0.2) : -1.8, 0, narrow ? -14.4 : -16); bust.scale.setScalar(narrow ? 0.52 : 1); bust.rotation.y = narrow ? 0 : -34 * DEG;
      desk.position.set(narrow ? (last ? 0.5 : 0.7) : 3.9, top, -18); desk.scale.setScalar(k); legs.forEach((l) => { l.scale.y = top / k - b; l.position.y = -b - l.scale.y / 2; });
      hub.rotation.y = narrow ? 0 : 40 * DEG; show(notice, step === 0); show(gauge, last); gauge.position.set(narrow ? 1 : 3.3, narrow ? 0.88 : 0.95, narrow ? -13.3 : -15.4); gauge.scale.setScalar(narrow ? 0.52 : 1);
    },
  };
}
