import * as THREE from 'three';
import { C, box, clamp, clickable, cyl, damp, ease, mat, ownMat, panel, rr, text, type Exhibit } from '../kit';

const BLUE = '#1d5fd1', GREEN = '#2fd158', ORANGE = '#ff9430', PILL = '#55585c', GREY = '#a4abb0';
type G = CanvasRenderingContext2D;

/** Made-up app icons. */
function icon(g: G, kind: string, x: number, y: number, s: number): void {
  const bg: Record<string, string> = { film: '#e2574c', backup: '#f4f7f8', code: '#22345f', notes: '#f7cf5b', chart: '#36a18b', folder: '#7fb2df', photo: '#b58ad6' };
  rr(g, x, y, s, s, s * 0.24, bg[kind]);
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9;
  g.beginPath();
  if (kind === 'film') { g.fillStyle = '#fff'; g.moveTo(36, 26); g.lineTo(76, 50); g.lineTo(36, 74); g.closePath(); g.fill(); }
  else if (kind === 'backup') { g.strokeStyle = BLUE; g.moveTo(50, 22); g.lineTo(50, 60); g.moveTo(33, 45); g.lineTo(50, 61); g.lineTo(67, 45); g.moveTo(26, 78); g.lineTo(74, 78); g.stroke(); }
  else if (kind === 'code') { g.strokeStyle = '#fff'; g.moveTo(36, 32); g.lineTo(20, 50); g.lineTo(36, 68); g.moveTo(64, 32); g.lineTo(80, 50); g.lineTo(64, 68); g.stroke(); }
  else if (kind === 'notes') { g.strokeStyle = '#7b5d12'; for (const v of [32, 50, 68]) { g.moveTo(26, v); g.lineTo(v === 68 ? 56 : 74, v); } g.stroke(); }
  else if (kind === 'chart') { g.fillStyle = '#fff'; g.rect(24, 52, 13, 24); g.rect(44, 36, 13, 40); g.rect(64, 24, 13, 52); g.fill(); }
  else if (kind === 'folder') { g.fillStyle = '#fff'; g.roundRect(22, 34, 56, 38, 6); g.rect(22, 28, 24, 12); g.fill(); }
  else { g.fillStyle = '#fff'; g.arc(50, 50, 20, 0, 7); g.fill(); }
  g.restore();
}
function dot(g: G, x: number, y: number, r: number, color: string): void { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function laptopGlyph(g: G, x: number, y: number, s: number): void {
  rr(g, x, y, s, s * 0.8, s * 0.18, ORANGE); g.strokeStyle = '#2b2018'; g.lineWidth = s * 0.055;
  g.strokeRect(x + s * 0.26, y + s * 0.22, s * 0.48, s * 0.32); g.beginPath(); g.moveTo(x + s * 0.14, y + s * 0.6); g.lineTo(x + s * 0.86, y + s * 0.6); g.stroke();
}
/** A solid slab with rounded corners. */
function slab(w: number, h: number, r: number, d: number, m: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
  s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }), m); mesh.position.z = -d; mesh.castShadow = true; return mesh;
}
const show = (o: THREE.Object3D, v: boolean) => { if (o.visible !== v) o.traverse((c) => { c.visible = v; }); };

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, power = true, lid = 1, shut = false, since = 9, auto = 0, locked = false, awake = true, job = 62, tick = 0, seed = 0;
  const stats = [15.3, 91, 3, 8, 21, 45, 18.2, 38];

  // Laptop
  const metal = mat('#dfe5e6', { roughness: 0.55 }), top = 0.76;
  group.add(box(8.8, 0.34, 6.4, mat(C.model), [0, 0.17, -16.5], 0.06), box(7, 0.38, 4.8, metal, [0, 0.55, -16.5], 0.12));
  group.add(box(6.1, 0.02, 2.1, mat(C.ink), [0, top - 0.015, -17.45], 0.01), box(2.5, 0.02, 1.35, mat('#c9d2d3'), [0, top - 0.015, -15.05], 0.01));
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.05, 0.34), mat('#46516e'), 70), o = new THREE.Object3D();
  for (let i = 0; i < 70; i++) { o.position.set(-2.79 + (i % 14) * 0.429, top + 0.01, -18.27 + Math.floor(i / 14) * 0.41); o.updateMatrix(); keys.setMatrixAt(i, o.matrix); }
  group.add(keys);
  const lidGroup = new THREE.Group(); lidGroup.position.set(0, top + 0.09, -18.82); lidGroup.rotation.x = -0.18; group.add(lidGroup);
  const screen = panel(6.7, 4.35, 150, (g, w, h) => {
    if (locked) {
      const n = g.createLinearGradient(0, 0, 0, h); n.addColorStop(0, '#0d1430'); n.addColorStop(1, '#27325a'); g.fillStyle = n; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.beginPath(); g.arc(w / 2, 150, 36, Math.PI, 0); g.lineTo(w / 2 + 36, 185); g.moveTo(w / 2 - 36, 150); g.lineTo(w / 2 - 36, 185); g.stroke(); rr(g, w / 2 - 56, 180, 112, 84, 16, '#ffffff');
      text(g, 'Locked', w / 2, 382, 96, '#ffffff', 750, 'center'); rr(g, w / 2 - 170, 440, 340, 66, 33, 'rgba(255,255,255,.2)'); text(g, 'Enter password', w / 2, 484, 34, '#dfe6f5', 600, 'center'); return;
    }
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#8fc0f0'); sky.addColorStop(1, '#dcebf8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5b93dc'; g.beginPath(); g.moveTo(0, 430); g.bezierCurveTo(260, 250, 420, 470, 620, 360); g.bezierCurveTo(800, 270, 900, 330, w, 290); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#2c66bd'; g.beginPath(); g.moveTo(0, 540); g.bezierCurveTo(300, 440, 560, 560, w, 420); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = 'rgba(255,255,255,.72)'; g.fillRect(0, 0, w, 40); ['File', 'Edit', 'View'].forEach((s, i) => text(g, s, 30 + i * 84, 29, 25, C.ink, i ? 600 : 800)); text(g, 'Tue 9:41', w - 28, 29, 25, C.ink, 600, 'right');
    rr(g, 232, 92, 540, 330, 20, '#ffffff'); g.fillStyle = '#e4e9ee'; g.beginPath(); g.roundRect(232, 92, 540, 56, [20, 20, 0, 0]); g.fill();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => dot(g, 264 + i * 30, 120, 9, c)); text(g, 'Video export', 502, 130, 30, C.ink, 700, 'center');
    icon(g, 'film', 272, 180, 92); text(g, `${Math.floor(job)}%`, 392, 256, 84, C.ink, 800); rr(g, 272, 310, 460, 30, 15, '#dbe2e8'); rr(g, 272, 310, 4.6 * job, 30, 15, BLUE); text(g, 'Two hours left', 272, 388, 32, '#51607a', 600);
    rr(g, 338, 540, 330, 82, 24, 'rgba(255,255,255,.6)'); ['folder', 'film', 'code', 'notes', 'chart'].forEach((k, i) => icon(g, k, 353 + i * 62, 554, 54));
    rr(g, 62, 540, 258, 82, 26, PILL); dot(g, 94, 581, 12, GREEN); text(g, 'Awake', 114, 592, 32, '#fff', 700); icon(g, 'film', 222, 563, 37); icon(g, 'backup', 266, 563, 37);
    rr(g, 686, 540, 258, 82, 26, PILL); text(g, '15 W   91%', 815, 576, 27, '#fff', 700, 'center'); text(g, '21%   38°C', 815, 608, 27, '#d5dadd', 700, 'center');
  });
  const shell = mat('#d3dbdd', { roughness: 0.55 });
  screen.position.set(0, 2.37, 0.075); lidGroup.add(box(7, 4.72, 0.14, shell, [0, 2.36, 0], 0.07), box(6.86, 4.56, 0.02, mat('#10172b'), [0, 2.37, 0.062]), screen);

  // Power: post, cable, plug
  const blue = mat(BLUE), post = new THREE.Vector3(8.4, 0, -17.2);
  const outlet = panel(1.1, 1.5, 150, (g, w, h) => {
    rr(g, 0, 0, w, h, 20, '#ffffff'); g.fillStyle = BLUE; g.beginPath(); g.moveTo(96, 18); g.lineTo(50, 82); g.lineTo(80, 82); g.lineTo(66, 134); g.lineTo(118, 64); g.lineTo(86, 64); g.closePath(); g.fill(); text(g, 'Power', w / 2, h * 0.86, 44, C.ink, 750, 'center');
  }, { transparent: true });
  const mast = new THREE.Group(); mast.position.copy(post); mast.rotation.y = -0.42; outlet.position.set(0, 1.45, 0.26); mast.add(box(1.4, 2.4, 0.5, mat(C.model), [0, 1.2, 0], 0.1), outlet); group.add(mast);
  const plug = new THREE.Group(); plug.add(box(1.05, 0.42, 0.62, blue, [0.62, 0, 0], 0.14), cyl(0.11, 0.15, 0.4, blue, [1.28, 0, 0]), box(0.3, 0.14, 0.34, mat('#8d989c', { roughness: 0.4 }), [0, 0, 0], 0.06)); plug.children[1].rotation.z = -Math.PI / 2; group.add(plug); clickable(plug, 'plug-toggle');
  const lamp = ownMat(GREEN, { emissive: GREEN, emissiveIntensity: 0.4 }); group.add(box(0.04, 0.17, 0.44, mat(C.ink), [3.5, 0.55, -15.2], 0.02), box(0.04, 0.12, 0.12, lamp, [3.5, 0.55, -14.75]));
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), blue); cable.castShadow = true; group.add(cable);
  const IN = new THREE.Vector3(3.62, 0.55, -15.2), OUT = new THREE.Vector3(4.05, 0.56, -13.95); let slide = 0, drawn = -1;
  const layCable = () => {
    const u = ease(slide); plug.position.lerpVectors(IN, OUT, u); plug.position.y += Math.sin(u * Math.PI) * 0.25; plug.rotation.y = u * 0.35;
    if (Math.abs(slide - drawn) < 0.002) return; drawn = slide;
    plug.updateMatrix(); const tail = new THREE.Vector3(1.4, 0, 0).applyMatrix4(plug.matrix), away = new THREE.Vector3(2, 0, 0).applyMatrix4(plug.matrix);
    away.y = 0.14; const curve = new THREE.CatmullRomCurve3([tail, away, new THREE.Vector3(6.9, 0.1, -14.7), new THREE.Vector3(8, 0.1, -15.6), new THREE.Vector3(8.2, 0.25, -16.7), new THREE.Vector3(8.3, 0.55, -17.1)], false, 'centripetal');
    cable.geometry.dispose(); cable.geometry = new THREE.TubeGeometry(curve, 48, 0.1, 8);
  };
  layCable();

  // Status pill, enlarged
  const PW = 4.5, PH = 1.32, pill = new THREE.Group(); group.add(pill);
  const rim = slab(PW + 0.14, PH + 0.14, 0.52, 0.12, mat(ORANGE)); rim.position.z = -0.16;
  const face = panel(PW, PH, 170, (g, w, h) => {
    const m = h / 2, x = shut ? 178 : 0;
    if (shut) laptopGlyph(g, 44, m - 56, 140);
    dot(g, x + 66, m, 34, awake ? 'rgba(47,209,88,.28)' : 'rgba(255,255,255,.1)'); dot(g, x + 66, m, 22, awake ? GREEN : GREY);
    text(g, awake ? 'Awake' : 'Can sleep', x + 118, m - 4, shut ? 64 : 72, '#ffffff', 750);
    if (shut) text(g, 'LID CLOSED', x + 118, m + 48, 35, ORANGE, 800); else text(g, !awake ? 'Wallwake has let go' : power ? 'Wallwake  ·  on power' : 'Power lost', x + 118, m + 50, 38, '#d3d8db', 600);
    if (awake) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(w - 252, 46, 3, h - 92); ['film', 'backup'].forEach((k, i) => { icon(g, k, w - 226 + i * 104, m - 42, 84); dot(g, w - 148 + i * 104, m + 40, 17, PILL); dot(g, w - 148 + i * 104, m + 40, 12, GREEN); }); }
  }, { transparent: true });
  face.position.z = 0.012; pill.add(rim, slab(PW, PH, 0.46, 0.2, mat(PILL)), face);
  // Names of the two sample apps, hung under their icons
  const names = new THREE.Group(); pill.add(names);
  const tags = panel(3.7, 0.95, 170, (g, w, h) => {
    const a = 290, b = 394; g.strokeStyle = BLUE; g.lineWidth = 8; g.beginPath(); g.moveTo(b + 92, h); g.lineTo(b + 92, h - 60); g.moveTo(a + 92, h); g.lineTo(a + 92, h - 60); g.stroke();
    rr(g, 0, 0, w, h - 56, 22, BLUE); text(g, 'Video export, Backup', w / 2, 0.64 * (h - 56), 56, '#ffffff', 700, 'center');
  }, { transparent: true });
  tags.position.set(0.42, PH / 2 + 0.37, -0.02); names.add(tags);
  // The job that keeps going with the lid shut
  const work = panel(4.1, 0.86, 170, (g, w, h) => { rr(g, 0, 0, w, h, 26, '#ffffff'); text(g, 'Video export', 36, 60, 46, C.ink, 700); text(g, `${Math.floor(job)}%`, w - 36, 60, 46, BLUE, 800, 'right'); rr(g, 36, 88, w - 72, 28, 14, '#dbe2e8'); rr(g, 36, 88, ((w - 72) * job) / 100, 28, 14, BLUE); }, { transparent: true });
  work.position.set(0, -PH / 2 - 0.62, 0); pill.add(work);

  // Stats pill, enlarged
  const SW = 7.1, SH = 1.7, meter = new THREE.Group(); group.add(meter);
  const readings = panel(SW, SH, 160, (g, w, h) => {
    const cell = [['PWR', `${stats[0].toFixed(1)} W`, '#ffd21f'], ['BAT', `${stats[1]}%`, '#ffffff'], ['DN', `${stats[2]} KB/s`, '#5ac8ff'], ['UP', `${stats[3]} KB/s`, '#ff5c74'], ['CPU', `${stats[4]}%`, '#ffffff'], ['GPU', `${stats[5]}%`, '#ffffff'], ['RAM', `${stats[6].toFixed(1)} GB`, '#ffffff'], ['TMP', `${stats[7]}°C`, '#ffffff']];
    const xs = [60, 330, 590, 880];
    cell.forEach(([k, v, c], i) => {
      const x = xs[i % 4], y = i < 4 ? h * 0.41 : h * 0.75; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round'; const u = y - 17; g.beginPath();
      if (i === 0) { g.moveTo(x + 18, u - 24); g.lineTo(x, u + 5); g.lineTo(x + 12, u + 5); g.lineTo(x + 7, u + 24); g.lineTo(x + 27, u - 6); g.lineTo(x + 14, u - 6); g.closePath(); g.fill(); }
      else if (i === 1) { g.roundRect(x - 4, u - 11, 32, 22, 6); g.fill(); }
      else if (i < 4) { const d = i === 2 ? 1 : -1; g.moveTo(x + 12, u - 18 * d); g.lineTo(x + 12, u + 18 * d); g.moveTo(x, u + 6 * d); g.lineTo(x + 12, u + 18 * d); g.lineTo(x + 24, u + 6 * d); g.stroke(); }
      else if (i === 7) { g.moveTo(x + 12, u - 18); g.lineTo(x + 12, u + 6); g.stroke(); dot(g, x + 12, u + 12, 9, c); }
      else { g.roundRect(x, u - 13, 26, 26, i === 5 ? 13 : 5); g.stroke(); }
      text(g, k, x + 38, y, 29, '#c4cacd', 700); text(g, v, x + 48 + g.measureText(k).width, y, 40, '#ffffff', 750);
    });
  }, { transparent: true });
  readings.position.z = 0.012; meter.add(slab(SW, SH, 0.5, 0.2, mat(PILL)), readings);

  // A faint cone ties each enlarged pill to the small one on the screen
  const coneGeo = new THREE.BufferGeometry(); coneGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3)); coneGeo.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); cone.frustumCulled = false; group.add(cone);
  const v = new THREE.Vector3(), corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const aimCone = (from: THREE.Group, w: number, h: number, x: number) => {
    const p = coneGeo.getAttribute('position') as THREE.BufferAttribute; from.updateMatrix(); lidGroup.updateMatrix();
    corners.forEach(([a, b], i) => { v.set((a * w) / 2.1, (b * h) / 2.1, -0.2).applyMatrix4(from.matrix); p.setXYZ(i, v.x, v.y, v.z); v.set(x + a * 0.86, 0.67 + b * 0.27, 0.09).applyMatrix4(lidGroup.matrix); p.setXYZ(i + 4, v.x, v.y, v.z); }); p.needsUpdate = true;
  };

  const setPower = (on: boolean) => { if (on !== power) { power = on; since = 0; } auto = 0; };
  const repaint = () => { face.redraw(); work.redraw(); };
  let small = 0, big = 0;
  return {
    group,
    solid: [[-2.4, -16.5, 2.9], [0, -16.5, 3], [2.4, -16.5, 2.9], [8.4, -17.2, 0.9]],
    step(i) {
      step = i; setPower(true); shut = false; since = 9; awake = true; if (locked) { locked = false; screen.redraw(); }
      auto = i === 2 || i === 3 ? 2.2 : 0; repaint();
    },
    control(id) {
      if (id === 'plug-toggle') { if (step !== 2) return; id = power ? 'unplug' : 'plug'; }
      if (id === 'plug') setPower(true); else if (id === 'unplug') setPower(false); else if (id === 'lid-close') shut = true; else if (id === 'lid-open') shut = false;
      auto = 0; repaint();
    },
    on: () => (step === 3 ? [shut ? 'lid-close' : 'lid-open'] : [power ? 'plug' : 'unplug']),
    status: () => (step === 2 ? (power ? 'Plugged in: awake' : awake ? 'Power lost' : locked ? 'Let go: the Mac has locked' : 'Let go: the Mac can sleep') : step === 3 ? (shut ? 'Lid closed, still working' : 'Lid open') : ''),
    update({ dt, t, camera, still }) {
      const narrow = camera.aspect < 1, bob = still ? 0 : Math.sin(t * 1.4) * 0.04;
      if (auto > 0) { auto -= dt; if (auto <= 0) { if (step === 2) setPower(false); else shut = true; repaint(); } }
      since += dt; const nowAwake = power || since < 0.7;
      if (nowAwake !== awake) { awake = nowAwake; repaint(); }
      const nowLocked = !power && since > 3; if (nowLocked !== locked) { locked = nowLocked; screen.redraw(); }
      lamp.color.set(power ? GREEN : GREY); lamp.emissiveIntensity = power ? 0.4 : 0;
      const sm = screen.material as THREE.MeshBasicMaterial; sm.color.setScalar(damp(sm.color.r, power || since > 3.1 ? 1 : since > 1.3 ? 0.12 : 1, 5, dt));
      slide = clamp(damp(slide, power ? 0 : 1, 6, dt), 0, 1); layCable();
      lid = damp(lid, shut ? 0 : 1, 3.2, dt); lidGroup.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -0.18, lid); const covered = lid < 0.04; if (screen.visible === covered) screen.visible = !covered;

      tick += dt; if (tick > 1.1 && !still) {
        tick = 0; seed++; const n = (k: number) => Math.sin(seed * (1.3 + k * 0.77) + k * 2.1);
        if (awake && (step === 0 || step === 3)) { job = job >= 97 ? 62 : job + 1; if (step === 3) work.redraw(); if (lid > 0.5) screen.redraw(); }
        if (step === 4) { stats[0] = 15.3 + n(0) * 1.6; stats[2] = Math.round(5 + n(1) * 3); stats[3] = Math.round(7 + n(2) * 2); stats[4] = Math.round(21 + n(3) * 7); stats[5] = Math.round(45 + n(4) * 6); stats[6] = 18.2 + n(5) * 0.3; stats[7] = Math.round(38 + n(6)); readings.redraw(); }
      }

      small = damp(small, step >= 1 && step <= 3 ? 1 : 0, 6, dt); big = damp(big, step === 4 ? 1 : 0, 6, dt);
      show(pill, small > 0.02); show(meter, big > 0.02); show(cone, (step === 1 && small > 0.02) || (step === 4 && big > 0.02));
      rim.visible = small > 0.02 && shut; names.children[0].visible = small > 0.5 && step === 1; work.visible = small > 0.5 && step === 3 && shut && lid < 0.3;
      const k = 1 - Math.exp(-5 * dt);
      if (step === 1) pill.position.lerp(v.set(narrow ? -2 : -1.3, 2.95 + bob, -15.9), k); else if (step === 2) pill.position.lerp(v.set(1.6, narrow ? 4.95 : 6.15 + bob, narrow ? -17.6 : -18.5), k); else pill.position.lerp(v.set(0, (lid > 0.7 ? 6.15 : 3.3) + bob, -18.5), k);
      pill.scale.setScalar(Math.max(0.001, ease(small)) * (step === 3 && !narrow ? 1.15 : step === 2 && narrow ? 0.75 : narrow && step === 1 ? 0.92 : 1));
      meter.position.set(narrow ? 2.2 : 2.9, 3.2 + bob, -15.6); meter.scale.setScalar(Math.max(0.001, ease(big)) * (narrow ? 0.62 : 1));
      if (step === 1) aimCone(pill, PW, PH, -2.08); else if (step === 4) aimCone(meter, SW, SH, 2.08);
    },
  };
}
