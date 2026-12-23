import * as THREE from 'three';
import { C, box, clickable, cyl, damp, ease, mat, ownMat, panel, rr, text, type Exhibit, type Panel } from '../kit';

const WHEELS: Record<string, string[]> = {
  convert: ['PNG', 'JPG', 'HEIC', 'WEBP', 'PDF', 'AVIF', 'TIFF', 'GIF'],
  tools: ['Crop', 'Resize', 'Annotate', 'Redact', 'Compress', 'Metadata', 'OCR', 'Read QR'],
  actions: ['Shelf', 'Add', 'Share', 'Copy', 'Move', 'Copy Path', 'Terminal'],
};
const PURPLE = '#6c3fc4';

function lake(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const sky = g.createLinearGradient(0, y, 0, y + h * 0.6); sky.addColorStop(0, '#6fa5cf'); sky.addColorStop(1, '#f3d9b8'); g.fillStyle = sky; g.fillRect(x, y, w, h);
  const ridge = (pts: number[], c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + h * 0.62); pts.forEach((p, i) => g.lineTo(x + (w * i) / (pts.length - 1), y + h * p)); g.lineTo(x + w, y + h * 0.62); g.fill(); };
  ridge([0.4, 0.22, 0.34, 0.12, 0.36, 0.26, 0.42], '#5b7796'); ridge([0.5, 0.42, 0.5, 0.36, 0.46, 0.5, 0.38], '#35536a');
  g.fillStyle = '#4f8aa3'; g.fillRect(x, y + h * 0.6, w, h * 0.4); g.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 9; i++) g.fillRect(x + w * ((i * 0.37) % 0.8), y + h * (0.66 + i * 0.035), w * 0.22, 3);
  g.restore();
}
function fileCard(name: () => string, tag: () => string): { group: THREE.Group; face: Panel } {
  const group = new THREE.Group();
  const face = panel(2.6, 3, 170, (g, w, h) => {
    rr(g, 0, 0, w, h, 24, '#ffffff'); lake(g, 22, 22, w - 44, h * 0.66);
    text(g, name(), w / 2, h * 0.84, 42, C.ink, 700, 'center');
    rr(g, w / 2 - 62, h * 0.875, 124, 42, 10, PURPLE); text(g, tag(), w / 2, h * 0.875 + 31, 28, '#fff', 700, 'center');
  }, { transparent: true });
  face.position.z = 0.09; face.castShadow = false;
  group.add(box(2.66, 3.06, 0.14, mat('#ffffff'), [0, 0, 0], 0.07), face);
  return { group, face };
}

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, wheel = 'convert', format = 'PNG', open = 0, land = 0, press = 0, menu = 0;

  const original = fileCard(() => 'Mountain Lake.heic', () => 'HEIC');
  const home = new THREE.Vector3(-3.6, 2.3, -18.6); original.group.position.copy(home); group.add(original.group);
  const ghost = fileCard(() => 'Mountain Lake.heic', () => 'HEIC'); ghost.group.scale.setScalar(0.55); group.add(ghost.group);
  const result = fileCard(() => `Mountain Lake.${format.toLowerCase()}`, () => format); group.add(result.group);
  group.add(box(9.6, 0.5, 2.6, mat(C.model), [-0.6, 0.25, -18.6], 0.08));

  // Pointer
  const shape = new THREE.Shape([[0, 0], [0, -1.5], [0.36, -1.18], [0.62, -1.78], [0.88, -1.66], [0.62, -1.08], [1.08, -1.04]].map(([x, y]) => new THREE.Vector2(x, y)));
  const pointer = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), mat(C.ink)); pointer.castShadow = true; group.add(pointer);

  // Wheel
  const ring = new THREE.Group(); ring.position.set(0.9, 3.5, -17.6); group.add(ring);
  let wedges: { mesh: THREE.Mesh; m: THREE.MeshStandardMaterial; id: string; a: number; holder: THREE.Group }[] = [];
  const makeWheel = () => {
    ring.clear(); wedges = [];
    const names = WHEELS[wheel], n = names.length, gap = 0.05;
    names.forEach((id, i) => {
      const a0 = Math.PI / 2 - ((i + 0.5) / n) * Math.PI * 2 + gap / 2, a1 = a0 + (Math.PI * 2) / n - gap, a = (a0 + a1) / 2;
      const s = new THREE.Shape(); s.absarc(0, 0, 2.7, a0, a1, false); s.absarc(0, 0, 1.15, a1, a0, true);
      const m = ownMat('#ffffff'), holder = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 20 }), m); mesh.castShadow = true;
      const label = panel(1.4, 0.5, 190, (g, w, h) => text(g, id, w / 2, h * 0.68, id.length > 7 ? 46 : 56, id === format && wheel === 'convert' && step >= 2 ? '#fff' : C.ink, 700, 'center'), { transparent: true });
      label.position.set(Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0.28); holder.add(mesh, label); holder.userData.label = label;
      if (wheel === 'convert') clickable(holder, id);
      ring.add(holder); wedges.push({ mesh, m, id, a, holder });
    });
  };
  makeWheel();

  // Keys
  const keys = [['shift', 'Shift', -1.4], ['option', 'Option', 0.9], ['control', 'Control', 3.2]] as const;
  const caps = keys.map(([id, label, x]) => {
    const k = new THREE.Group(); k.position.set(x, 0.3, -14.4); k.rotation.x = 0.28;
    const top = panel(1.9, 0.9, 150, (g, w, h) => text(g, label, w / 2, h * 0.62, 54, C.ink, 700, 'center'), { transparent: true }); top.rotation.x = -Math.PI / 2; top.position.y = 0.265;
    k.add(box(2, 0.5, 1, mat('#ffffff'), [0, 0, 0], 0.12), top); clickable(k, id === 'shift' ? 'convert' : id === 'option' ? 'tools' : 'actions'); group.add(k); return { id, k };
  });

  // Finder menu added by the fork
  const finder = new THREE.Group(); finder.position.set(9.6, 2.7, -17.6); finder.rotation.y = -0.18; group.add(finder);
  const win = panel(4.6, 3.6, 150, (g, w, h) => {
    rr(g, 0, 0, w, h, 26, '#fbfcfc'); g.fillStyle = '#e4eae8'; g.beginPath(); g.roundRect(0, 0, w, 66, [26, 26, 0, 0]); g.fill();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(38 + i * 32, 33, 10, 0, 7); g.fill(); });
    text(g, 'Projects', w / 2, 44, 30, C.ink, 700, 'center');
    for (let i = 0; i < 3; i++) { rr(g, 44 + i * 150, 104, 100, 76, 12, '#7fb2df'); }
    if (menu > 0.5) {
      rr(g, 120, 220, 210, 250, 14, '#ffffff', '#c3cfcc', 3); ['New', 'Get Info', 'View', 'Sort By'].forEach((s, i) => { if (i === 0) rr(g, 130, 232, 190, 50, 8, PURPLE); text(g, s, 150, 268 + i * 56, 30, i === 0 ? '#fff' : C.ink, 600); });
      rr(g, 340, 220, 270, 304, 14, '#ffffff', '#c3cfcc', 3); ['Text', 'Markdown', 'JSON', 'HTML', 'Other…'].forEach((s, i) => text(g, s, 364, 268 + i * 54, 30, C.ink, 600));
    }
  }, { transparent: true });
  win.position.z = 0.09; finder.add(box(4.66, 3.66, 0.14, mat('#ffffff'), [0, 0, 0], 0.07), win, cyl(0.07, 0.07, 1.6, mat(C.ink), [-1.6, -2.2, -0.05]), cyl(0.07, 0.07, 1.6, mat(C.ink), [1.6, -2.2, -0.05]));

  const target = new THREE.Vector3(), relabel = () => { ring.children.forEach((h) => (h.userData.label as Panel).redraw()); result.face.redraw(); };
  return {
    group,
    solid: [[-3.6, -18.6, 1.8], [0.9, -18, 2], [9.6, -17.6, 2.3]],
    step(i) { step = i; press = i === 1 ? 1 : 0; menu = i === 4 ? 1 : 0; win.redraw(); if (i !== 1 && wheel !== 'convert') { wheel = 'convert'; makeWheel(); } if (i === 0) land = 0; relabel(); },
    control(id) {
      if (WHEELS[id]) { wheel = id; press = 1; makeWheel(); open = 0.25; if (step === 0) step = 1; }
      else if (WHEELS.convert.includes(id)) { format = id; land = 0; if (step < 2) step = 2; }
      relabel();
    },
    on: () => (step === 1 ? [wheel] : [format]),
    status: () => (step === 2 || step === 3 ? `Mountain Lake.heic becomes Mountain Lake.${format.toLowerCase()}` : ''),
    update({ dt, t, still }) {
      const bob = still ? 0 : Math.sin(t * 1.7) * 0.08;
      open = damp(open, step === 1 || step === 2 ? 1 : 0, 7, dt); ring.visible = open > 0.01; ring.scale.setScalar(Math.max(0.001, open)); ring.rotation.z = (1 - open) * 0.7;
      const w = wedges.find((x) => x.id === format) ?? wedges[0];
      const picked = step === 2 && wheel === 'convert';
      for (const x of wedges) { const hit = picked && x.id === format; x.m.color.lerp(new THREE.Color(hit ? PURPLE : '#ffffff'), 1 - Math.exp(-10 * dt)); x.holder.position.z = damp(x.holder.position.z, hit ? 0.35 : 0, 10, dt); }
      if (step === 0) target.set(-1.2, 3 + bob, -16.6); else if (step === 1) target.set(0.9, 3.5 + bob * 0.5, -16.7);
      else if (picked) target.set(0.9 + Math.cos(w.a) * 1.95, 3.5 + Math.sin(w.a) * 1.95, -16.6); else target.set(-1.2, 3, -16.6);
      ghost.group.position.lerp(target, 1 - Math.exp(-5 * dt)); ghost.group.visible = step <= 2; pointer.visible = step <= 2;
      ghost.group.rotation.z = damp(ghost.group.rotation.z, step === 0 ? -0.06 : 0, 6, dt);
      ghost.group.scale.setScalar(damp(ghost.group.scale.x, step >= 1 ? 0.34 : 0.6, 6, dt));
      pointer.position.copy(ghost.group.position).add(new THREE.Vector3(0.15, 0.1, 0.35)); pointer.scale.setScalar(0.62);
      land = damp(land, step >= 3 ? 1 : 0, 3, dt);
      result.group.visible = land > 0.02; result.group.position.set(-0.5, 2.3 + (1 - ease(land)) * 1.4, -18.6); result.group.scale.setScalar(Math.max(0.01, ease(land)));
      for (const c of caps) { const down = press && ((wheel !== 'actions' && c.id === 'shift') || (wheel === 'tools' && c.id === 'option') || (wheel === 'actions' && c.id === 'control')); c.k.position.y = damp(c.k.position.y, down ? 0.16 : 0.34, 14, dt); }
    },
  };
}
