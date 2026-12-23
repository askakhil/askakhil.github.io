import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOTS, type Lot } from './content';
import { C, box, cyl, groundText, mat, paint, panel, rr, seeded, strip, text } from './kit';

export const LOT_W = 28, LOT_D = 30, FRONT = 7.4, FIRST_Z = -16;
export const END_Z = FIRST_Z - (Math.ceil(LOTS.length / 2) - 1) * LOT_W - 32;

export interface Placed { lot: Lot; index: number; side: -1 | 1; z: number; frame: THREE.Group; rise: THREE.Group }

export function place(index: number): { side: -1 | 1; z: number } {
  return { side: index % 2 === 0 ? -1 : 1, z: FIRST_Z - Math.floor(index / 2) * LOT_W };
}

function edge(len: number, label: string, bearing: string): THREE.Group {
  const g = new THREE.Group();
  g.add(strip([-len / 2, 0], [len / 2, 0], 0.09, paint(C.ink), 0.015));
  const t = groundText(`${bearing}   ${label}`, 0.95, C.ink, [0, -0.85], 500, 14);
  g.add(t);
  return g;
}

export function buildWorld(scene: THREE.Scene): Placed[] {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), mat(C.sheet, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -60); ground.receiveShadow = true;
  ground.name = 'ground'; scene.add(ground);

  const road = mat(C.road, { roughness: 1 }), walk = mat(C.walk, { roughness: 1 });
  scene.add(strip([0, 26], [0, END_Z], 9, road, 0.006));
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(12, 64), road);
  bulb.rotation.x = -Math.PI / 2; bulb.position.set(0, 0.007, END_Z); bulb.receiveShadow = true; scene.add(bulb);
  for (const s of [-1, 1]) scene.add(strip([s * 5.6, 26], [s * 5.6, END_Z + 11], 2, walk, 0.009));
  const centre = paint('#f4f8f6');
  for (let z = 20; z > END_Z + 14; z -= 5) scene.add(strip([0, z], [0, z - 2], 0.14, centre, 0.014));

  const placed = LOTS.map((lot, index): Placed => {
    const { side, z } = place(index);
    const frame = new THREE.Group();
    frame.position.set(side * FRONT, 0, z); frame.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const rise = new THREE.Group(); frame.add(rise); scene.add(frame);
    const p: Placed = { lot, index, side, z, frame, rise };
    drawLot(p); painted(scene, p);
    return p;
  });

  trees(scene, placed);
  entrance(scene); end(scene);
  return placed;
}

function drawLot({ lot, frame, rise }: Placed): void {
  const back = edge(LOT_W, '100.00’', 'N 00°00’ E'); back.position.z = -LOT_D; frame.add(back);
  const left = edge(LOT_D, '107.14’', 'S 90°00’ E'); left.position.set(-LOT_W / 2, 0, -LOT_D / 2); left.rotation.y = Math.PI / 2; frame.add(left);
  for (const x of [-LOT_W / 2, LOT_W / 2]) frame.add(cyl(0.12, 0.12, 0.05, mat(C.ink), [x, 0.03, 0]), cyl(0.12, 0.12, 0.05, mat(C.ink), [x, 0.03, -LOT_D]));
  frame.add(strip([-LOT_W / 2, 0], [LOT_W / 2, 0], 0.09, paint(C.ink), 0.015));

  const pad = new THREE.Mesh(new THREE.PlaneGeometry(23, 15.4), mat(lot.id === 'airpods' ? '#d6e2de' : '#e6eeea', { roughness: 1 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.008, -19.2); pad.receiveShadow = true;
  frame.add(pad);
  if (lot.id === 'airpods') dashedRect(frame, -11.5, 11.5, -11.5, -26.9);

  // The lot sign, read from the street.
  const sign = new THREE.Group(); sign.position.set(6.2, 0, -1.6); sign.rotation.y = -0.32;
  const face = panel(3.6, 2.1, 190, (g, w, h) => {
    rr(g, 0, 0, w, h, 26, '#ffffff'); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 26); g.clip();
    g.fillStyle = lot.colour; g.fillRect(0, 0, w, h * 0.5);
    if (lot.colour === '#ffffff') { g.strokeStyle = C.ink; g.lineWidth = 5; g.setLineDash([26, 18]); g.strokeRect(14, 14, w - 28, h * 0.5 - 14); g.setLineDash([]); }
    text(g, lot.name, 36, h * 0.34, lot.name.length > 14 ? 74 : 88, lot.on, 800);
    g.restore();
    wrap(g, lot.line, 36, h * 0.68, w - 72, 44, 38, C.ink);
  }, { lit: true, transparent: true });
  face.position.set(0, 2.05, 0.07); face.castShadow = false;
  sign.add(box(3.66, 2.16, 0.1, mat(C.ink), [0, 2.05, 0], 0.05), face, box(0.12, 2, 0.12, mat(C.ink), [-1.3, 0.6, -0.08]), box(0.12, 2, 0.12, mat(C.ink), [1.3, 0.6, -0.08]));
  rise.add(sign);

  // The path: painted from the kerb through every stop.
  const m = paint(lot.colour); const pts: [number, number][] = [[0, 1], ...lot.steps.map((s) => s.at)];
  for (let i = 1; i < pts.length; i++) lot.id === 'airpods' ? dashes(frame, pts[i - 1], pts[i], m) : frame.add(strip(pts[i - 1], pts[i], 0.2, m, 0.02));
  lot.steps.forEach((s, i) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), m); disc.rotation.x = -Math.PI / 2; disc.position.set(s.at[0], 0.026, s.at[1]); disc.receiveShadow = true;
    frame.add(disc, groundText(String(i + 1), 0.72, lot.on, [s.at[0], s.at[1]], 800, 1));
  });
}

function dashes(parent: THREE.Object3D, a: [number, number], b: [number, number], m: THREE.Material, w = 0.2): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.floor(len / 0.9));
  for (let i = 0; i < n; i++) {
    const u = i / n, v = (i + 0.55) / n;
    parent.add(strip([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v], w, m, 0.022));
  }
}
function dashedRect(p: THREE.Object3D, x0: number, x1: number, z0: number, z1: number): void {
  const m = paint('#ffffff');
  dashes(p, [x0, z0], [x1, z0], m, 0.26); dashes(p, [x0, z1], [x1, z1], m, 0.26); dashes(p, [x0, z0], [x0, z1], m, 0.26); dashes(p, [x1, z0], [x1, z1], m, 0.26);
}

/** One painted line per lot leaves the entrance and turns off at its own lot. */
function painted(scene: THREE.Scene, { lot, index, side, z }: Placed): void {
  const m = paint(lot.colour), rank = Math.ceil(LOTS.length / 2) - 1 - Math.floor(index / 2);
  const x = side * (0.9 + rank * 0.52);
  const put = (a: [number, number], b: [number, number]) => (lot.id === 'airpods' ? dashes(scene, a, b, m, 0.24) : scene.add(strip(a, b, 0.24, m, 0.02)));
  put([x, 13], [x, z]); put([x, z], [side * (FRONT - 1), z]);
}

function trees(scene: THREE.Scene, placed: Placed[]): void {
  const rnd = seeded(7), spots: [number, number, number][] = [];
  for (const { side, z } of placed) {
    for (const dz of [-LOT_W / 2 + 1.6, LOT_W / 2 - 1.6]) spots.push([side * (FRONT + 2.2), z + dz, 0.9 + rnd() * 0.35]);
    for (let i = 0; i < 4; i++) spots.push([side * (FRONT + LOT_D + 2 + rnd() * 9), z - 12 + i * 8 + rnd() * 3, 1.2 + rnd() * 1.2]);
  }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI + Math.PI; spots.push([Math.cos(a) * (24 + rnd() * 20), END_Z + Math.sin(a) * (20 + rnd() * 18), 1.2 + rnd()]); }
  const crown = new THREE.IcosahedronGeometry(1.25, 2); crown.translate(0, 3.1, 0);
  const trunk = new THREE.CylinderGeometry(0.08, 0.11, 2.2, 8); trunk.translate(0, 1.1, 0);
  const make = (g: THREE.BufferGeometry, c: string) => { const m = new THREE.InstancedMesh(g, mat(c), spots.length); m.castShadow = true; m.receiveShadow = true; m.name = 'trees'; scene.add(m); return m; };
  const a = make(mergeGeometries([crown.toNonIndexed()]), C.leaf), b = make(trunk, '#6f7f7c'), o = new THREE.Object3D();
  spots.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = i; o.updateMatrix(); a.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); });
}

function entrance(scene: THREE.Scene): void {
  const g = new THREE.Group(); g.position.set(-7.4, 0, -1.4); g.rotation.y = 0.42; g.name = 'rise';
  const face = panel(6.4, 2.2, 150, (c, w, h) => {
    rr(c, 0, 0, w, h, 18, C.ink); text(c, 'Akhil Sai', 46, h * 0.42, 118, '#ffffff', 800); text(c, 'Koppanatham', 46, h * 0.8, 118, '#ffffff', 800);
  }, { transparent: true });
  face.position.set(0, 1.75, 0.21); g.add(box(6.6, 2.4, 0.36, mat(C.ink), [0, 1.75, 0], 0.08), box(7.2, 0.55, 1, mat(C.model), [0, 0.27, 0], 0.06), face);
  scene.add(g);
}
function end(scene: THREE.Scene): void {
  const g = new THREE.Group(); g.position.set(0, 0, END_Z - 3); g.name = 'rise';
  g.add(cyl(3.4, 3.6, 0.5, mat(C.model), [0, 0.25, 0], 48));
  LOTS.forEach((l, i) => {
    const a = (i / LOTS.length) * Math.PI * 2, x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2, h = 3 + (i % 3) * 0.9;
    g.add(cyl(0.05, 0.05, h, mat('#dfe5e2'), [x, 0.5 + h / 2, z], 10));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), mat(l.colour, { side: THREE.DoubleSide })); flag.position.set(x + 0.58, h + 0.1, z); flag.castShadow = true; flag.userData.flag = i; g.add(flag);
  });
  scene.add(g);
}

export function wrap(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, lh: number, size: number, color: string, weight = 500): number {
  g.font = `${weight} ${size}px 'Overpass Variable', sans-serif`; let line = '';
  for (const word of s.split(' ')) {
    if (g.measureText(line + word).width > w && line) { text(g, line.trim(), x, y, size, color, weight); y += lh; line = ''; }
    line += word + ' ';
  }
  text(g, line.trim(), x, y, size, color, weight); return y + lh;
}
