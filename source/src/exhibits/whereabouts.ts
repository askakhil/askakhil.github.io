import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, box, clickable, clamp, damp, ease, mat, panel, rr, seeded, text, type Exhibit, type Panel } from '../kit';
import type { Vec3 } from '../content';

const TEAL = '#0a7f8c', GOLD = '#ff9a1f', PIN = '#e5383b';
const TAU = Math.PI * 2;

// ---- one mesh out of many coloured parts ---------------------------------
type Part = [THREE.BufferGeometry, string, Vec3, Vec3?];
const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
function merged(parts: Part[], tint?: string): THREE.Mesh {
  const col = new THREE.Color(), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const gs = parts.map(([src, c, p, r]) => {
    const g = src.index ? src.toNonIndexed() : src.clone(); g.deleteAttribute('uv');
    g.applyMatrix4(m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...(r ?? [0, 0, 0]))), one));
    col.set(tint ?? c); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(gs), vertexMat); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
const bx = (w: number, h: number, d: number, r = 0.05) => (r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
const cy = (a: number, b: number, h: number, seg = 16) => new THREE.CylinderGeometry(a, b, h, seg);

// ---- the room -------------------------------------------------------------
const X0 = -5, X1 = 5.6, Z0 = -20.6, Z1 = -12.6, WALL = 2.9;
interface Piece { id: string; label: string; size: Vec3; at: Vec3; colour: string; parts: Part[] }
const WOOD = '#b98d5f', DARK = '#8a6746';
const PIECES: Piece[] = [
  { id: 'table', label: 'table', size: [2.5, 1.12, 1.5], at: [1, 0, -15.9], colour: '#408cf2', parts: [
    [bx(2.5, 0.13, 1.5), WOOD, [0, 1.05, 0]],
    ...[[-1.1, -0.6], [1.1, -0.6], [-1.1, 0.6], [1.1, 0.6]].map(([x, z]): Part => [bx(0.13, 1, 0.13, 0.02), DARK, [x, 0.5, z]]) ] },
  { id: 'sofa', label: 'sofa', size: [3, 1.25, 1.35], at: [-2, 0, -19.4], colour: '#9e66e6', parts: [
    [bx(3, 0.42, 1.3, 0.1), '#7d93a8', [0, 0.36, 0]], [bx(3, 0.95, 0.36, 0.12), '#7d93a8', [0, 0.78, -0.5]],
    [bx(0.34, 0.78, 1.3, 0.12), '#7088a0', [-1.36, 0.5, 0]], [bx(0.34, 0.78, 1.3, 0.12), '#7088a0', [1.36, 0.5, 0]],
    [bx(1.16, 0.22, 0.95, 0.08), '#94a8ba', [-0.6, 0.64, 0.14]], [bx(1.16, 0.22, 0.95, 0.08), '#94a8ba', [0.6, 0.64, 0.14]],
    ...[[-1.3, 0.5], [1.3, 0.5], [-1.3, -0.5], [1.3, -0.5]].map(([x, z]): Part => [cy(0.05, 0.05, 0.16, 8), DARK, [x, 0.08, z]]) ] },
  { id: 'cabinet', label: 'cabinet', size: [1.7, 2.3, 0.85], at: [3.35, 0, -19.9], colour: '#b38059', parts: [
    [bx(1.7, 0.1, 0.85, 0.02), '#f3efe7', [0, 2.25, 0]], [bx(1.7, 0.16, 0.85, 0.02), '#f3efe7', [0, 0.08, 0]],
    [bx(0.1, 2.2, 0.85, 0.02), '#f3efe7', [-0.8, 1.15, 0]], [bx(0.1, 2.2, 0.85, 0.02), '#f3efe7', [0.8, 1.15, 0]],
    [bx(1.6, 2.2, 0.06, 0.02), '#8d7a63', [0, 1.15, -0.39]], [bx(1.55, 0.07, 0.72, 0.02), '#f3efe7', [0, 1.12, 0]],
    [bx(0.36, 0.5, 0.4, 0.03), '#c9d6d2', [-0.4, 0.41, 0]], [bx(0.5, 0.26, 0.4, 0.03), '#a9bab8', [0.3, 0.29, 0]] ] },
];
/** Things the app sees as background: shelf, plant, rug. */
const SHELF: Part[] = [
  ...[0.95, 1.55, 2.15].map((y): Part => [bx(0.42, 0.08, 2, 0.02), WOOD, [X0 + 0.27, y, -16.6]]),
  ...([[0.36, -17.3, '#d8a48f'], [0.3, -17.12, '#5b7796'], [0.4, -16.95, '#e6d6b0'], [0.33, -16.76, '#7f9f8e']] as const).map(([h, z, c]): Part => [bx(0.26, h, 0.14, 0.01), c, [X0 + 0.27, 0.99 + h / 2, z]]),
  [cy(0.13, 0.1, 0.3), '#f3efe7', [X0 + 0.27, 1.74, -16.1]], [bx(0.26, 0.24, 0.5, 0.02), '#a9bab8', [X0 + 0.27, 2.31, -16.9]],
];
const PLANT: Part[] = [
  [cy(0.34, 0.26, 0.55), '#d98f6c', [1.35, 0.28, -19.8]],
  ...[...Array(9)].map((_, i): Part => { const a = (i / 9) * TAU, l = 0.35 + (i % 3) * 0.12; const g = new THREE.SphereGeometry(0.34, 10, 8); g.scale(0.42, 1.5, 0.2); return [g, i % 2 ? '#6f9a80' : '#5b866e', [1.35 + Math.cos(a) * l * 0.6, 1 + (i % 3) * 0.14, -19.8 + Math.sin(a) * l * 0.6], [Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45]]; }),
];
const SHELL: Part[] = [
  [bx(X1 - X0 + 0.2, 0.1, Z1 - Z0 + 0.2, 0.02), '#d9cdb9', [(X0 + X1) / 2, 0.03, (Z0 + Z1) / 2]],
  [bx(X1 - X0 + 0.2, WALL, 0.16, 0.02), '#f4f3ee', [(X0 + X1) / 2, WALL / 2, Z0 - 0.08]],
  [bx(0.16, WALL, Z1 - Z0, 0.02), '#e9ebe6', [X0 - 0.08, WALL / 2, (Z0 + Z1) / 2]],
];
const RUG: Part = [cy(2.3, 2.3, 0.03, 48), '#b9cdc9', [1, 0.09, -15.8]];

// ---- the three saved things ----------------------------------------------
interface Item { id: string; item: string; relation: string; ref: string; words: string[]; at: Vec3; pinTop: number; path: [number, number][] }
const ITEMS: Item[] = [
  { id: 'keys', item: 'keys', relation: 'under', ref: 'table', words: ['My', 'keys', 'are', 'under', 'the', 'table'], at: [1.05, 0.12, -15.6], pinTop: 1.16, path: [[2.3, -12.2], [1.9, -13.2], [1.25, -14.3], [1.05, -15.4]] },
  { id: 'book', item: 'book', relation: 'on', ref: 'sofa', words: ['The', 'book', 'is', 'on', 'the', 'sofa'], at: [-1.4, 0.79, -19.1], pinTop: 1.05, path: [[2.3, -12.2], [1.3, -13.3], [-0.5, -14.3], [-1.25, -15.9], [-1.4, -18.4]] },
  { id: 'passport', item: 'passport', relation: 'inside', ref: 'cabinet', words: ['My', 'passport', 'is', 'inside', 'the', 'cabinet'], at: [3.27, 1.19, -19.75], pinTop: 2.34, path: [[2.3, -12.2], [2.9, -13.4], [3.15, -15.2], [3.2, -17], [3.3, -18.9]] },
];
const keyParts = (c: string, a: number): Part[] => {
  const at = (r: number, side = 0): Vec3 => [Math.sin(a) * r + Math.cos(a) * side, 0.05, Math.cos(a) * r - Math.sin(a) * side], turn: Vec3 = [0, a, 0];
  return [[cy(0.13, 0.13, 0.05, 20), c, at(0.26)], [bx(0.07, 0.05, 0.42, 0.01), c, at(0.55), turn], [bx(0.1, 0.05, 0.05, 0.01), c, at(0.62, 0.07), turn], [bx(0.1, 0.05, 0.05, 0.01), c, at(0.72, 0.07), turn]];
};
const itemParts = (id: string): Part[] => id === 'keys'
  ? [[new THREE.TorusGeometry(0.16, 0.03, 8, 28), C.ink, [0, 0.05, 0], [Math.PI / 2, 0, 0]], ...keyParts('#d9a514', 0.95), ...keyParts('#7d8b92', -0.75), [bx(0.22, 0.06, 0.34, 0.03), PIN, [-0.05, 0.05, -0.3]]]
  : id === 'book' ? [[bx(0.62, 0.12, 0.44, 0.02), '#e0763a', [0, 0.06, 0], [0, 0.3, 0]], [bx(0.58, 0.07, 0.45, 0.01), '#ffffff', [0.02, 0.06, 0.01], [0, 0.3, 0]]]
  : [[bx(0.36, 0.5, 0.06, 0.02), '#1f3d7a', [0, 0.27, 0], [-0.16, 0, 0]], [cy(0.09, 0.09, 0.02, 20), '#e3c566', [0, 0.3, 0.045], [Math.PI / 2 - 0.16, 0, 0]]];

/** Same rules as the app's DirectionPhraser.swift. */
function phrase(it: Item, eye: THREE.Vector3, fwd: THREE.Vector3): string {
  const d = new THREE.Vector3(...it.at).sub(eye), fl = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / fl, fz = fwd.z / fl;
  const bearing = (Math.atan2(d.x * -fz + d.z * fx, d.x * fx + d.z * fz) * 180) / Math.PI, a = Math.abs(bearing), side = bearing >= 0 ? 'right' : 'left', dist = d.length();
  const way = a < 20 ? 'straight ahead' : a < 70 ? `ahead to your ${side}` : a < 110 ? `to your ${side}` : a < 160 ? `behind you to your ${side}` : 'behind you';
  const parts = [dist < 1 ? 'less than a meter away' : `about ${Math.round(dist)} m away`, way];
  if (d.y < -0.6) parts.push('look down'); else if (d.y > 0.5) parts.push('look up');
  return `Your ${it.item} ${it.relation} the ${it.ref}: ${parts.join(', ')}.`;
}

/** Triangles laid over the room's surfaces, shown up to the scan line. */
function scanMesh(): { lines: THREE.LineSegments; uniforms: { sweep: { value: number }; fade: { value: number } } } {
  const rnd = seeded(11), pos: number[] = [];
  const face = (o: Vec3, u: Vec3, v: Vec3, cell: number) => {
    const O = new THREE.Vector3(...o), U = new THREE.Vector3(...u), V = new THREE.Vector3(...v);
    const nu = Math.max(1, Math.round(U.length() / cell)), nv = Math.max(1, Math.round(V.length() / cell));
    const p = [...Array(nv + 1)].map((_, j) => [...Array(nu + 1)].map((__, i) => {
      const a = i === 0 || i === nu ? 0 : (rnd() - 0.5) * 0.6, b = j === 0 || j === nv ? 0 : (rnd() - 0.5) * 0.6;
      return O.clone().addScaledVector(U, (i + a) / nu).addScaledVector(V, (j + b) / nv);
    }));
    const seg = (a: THREE.Vector3, b: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      if (i < nu) seg(p[j][i], p[j][i + 1]); if (j < nv) seg(p[j][i], p[j + 1][i]);
      if (i < nu && j < nv) rnd() > 0.5 ? seg(p[j][i], p[j + 1][i + 1]) : seg(p[j][i + 1], p[j + 1][i]);
    }
  };
  const W = X1 - X0, D = Z1 - Z0;
  face([X0, 0.1, Z0], [W, 0, 0], [0, 0, D], 0.62); face([X0, 0, Z0 + 0.03], [W, 0, 0], [0, WALL, 0], 0.62); face([X0 + 0.03, 0, Z0], [0, 0, D], [0, WALL, 0], 0.62);
  const k = 0.02;
  for (const { size: [w, h, d], at: [x, , z], id } of PIECES) {
    const l = x - w / 2 - k, r = x + w / 2 + k, f = z + d / 2 + k, b = z - d / 2 - k, y0 = id === 'table' ? 0.97 : 0.02;
    if (id === 'sofa') { face([l, 0.1, f], [r - l, 0, 0], [0, 0.66, 0], 0.4); face([l, 0.78, b + 0.4], [r - l, 0, 0], [0, 0, f - b - 0.4], 0.4); face([l, 0.78, b + 0.42], [r - l, 0, 0], [0, h - 0.78, 0], 0.4); face([l, h + k, b], [r - l, 0, 0], [0, 0, 0.4], 0.4); continue; }
    face([l, y0, f], [r - l, 0, 0], [0, h + k - y0, 0], 0.4); face([l, h + k, b], [r - l, 0, 0], [0, 0, f - b], 0.4); face([l, y0, b], [0, 0, f - b], [0, h + k - y0, 0], 0.4); face([r, y0, b], [0, 0, f - b], [0, h + k - y0, 0], 0.4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uniforms = { sweep: { value: X0 }, fade: { value: 0 }, base: { value: new THREE.Color(TEAL) }, hot: { value: new THREE.Color('#ffb020') } };
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying float vx; void main(){ vx = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vx; uniform float sweep, fade; uniform vec3 base, hot; void main(){ float d = sweep - vx; if (d < 0.0) discard; float h = exp(-d * 1.6); gl_FragColor = vec4(mix(base, hot, h), fade * mix(0.62, 1.0, h)); \n#include <colorspace_fragment>\n }',
  });
  return { lines: new THREE.LineSegments(g, m), uniforms };
}
function frameBox([w, h, d]: Vec3, colour: string, r = 0.035): { mesh: THREE.Mesh; m: THREE.MeshBasicMaterial } {
  const gs: THREE.BufferGeometry[] = [], add = (a: number, b: number, c: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(a, b, c); g.translate(x, y, z); gs.push(g); };
  for (const s of [-1, 1]) for (const t of [-1, 1]) { add(w + r, r, r, 0, (s * h) / 2, (t * d) / 2); add(r, h + r, r, (s * w) / 2, 0, (t * d) / 2); add(r, r, d + r, (s * w) / 2, (t * h) / 2, 0); }
  const m = new THREE.MeshBasicMaterial({ color: colour, transparent: true, toneMapped: false });
  return { mesh: new THREE.Mesh(mergeGeometries(gs), m), m };
}
/** A label that always turns to the visitor. */
const facing: THREE.Object3D[] = [];
function tag(big: string, small: string, bg: string, w: number): Panel {
  const p = panel(w, small ? 0.74 : 0.5, 170, (g, W, H) => { rr(g, 0, 0, W, H, 18, bg); text(g, big, W / 2, small ? 58 : 60, 52, '#fff', 700, 'center'); if (small) text(g, small, W / 2, 106, 31, '#fff', 600, 'center'); }, { transparent: true });
  facing.push(p); return p;
}
function pin(label: string, s = 1): THREE.Group {
  const g = new THREE.Group(), red = mat(PIN), head = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 20, 14), red), tip = new THREE.Mesh(new THREE.ConeGeometry(0.13 * s, 0.36 * s, 20), red);
  head.position.y = 0.46 * s; tip.position.y = 0.2 * s; tip.rotation.x = Math.PI; head.castShadow = tip.castShadow = true;
  const t = tag(label, '', PIN, label.length * 0.19 + 0.36); t.position.y = 1 * s; t.scale.setScalar(s); g.add(head, tip, t); return g;
}

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, sel = 0, scan = 0, say = 0, trail = 0, seen = false, dirs = '';

  // Room
  group.add(merged([...SHELL, RUG, ...SHELF, ...PLANT]));
  const pieces = PIECES.map((p) => {
    const mesh = merged(p.parts); mesh.position.set(...p.at); group.add(mesh); clickable(mesh, p.id);
    const f = frameBox([p.size[0] + 0.12, p.size[1] + 0.08, p.size[2] + 0.12], p.colour); f.mesh.position.set(p.at[0], p.size[1] / 2 + 0.06, p.at[2]); group.add(f.mesh);
    const label = tag(p.label, `${p.size[0].toFixed(1)} × ${p.size[1].toFixed(1)} m`, p.colour === '#b38059' ? '#8a5a36' : p.colour === '#408cf2' ? '#2467c4' : '#7a43c4', 1.5); label.position.set(p.at[0], p.size[1] + 0.58, p.at[2] + p.size[2] / 2); group.add(label);
    return { ...p, f, label, show: 0 };
  });
  const door = new THREE.Group(); door.position.set(4.15, 0, -19.46); group.add(door);
  door.add(box(1.58, 2.02, 0.06, mat('#fbf9f4'), [-0.79, 1.18, 0], 0.02), box(0.06, 0.4, 0.08, mat(C.ink), [-1.42, 1.18, 0.06], 0.02));

  // Scan
  const { lines, uniforms } = scanMesh(); group.add(lines);
  const fanShape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 2.1, -12.7, 0, 0.1, Z1, 0, 0.1, Z0, 0, 2.1, -12.7, 0, 0.1, Z0, 0, WALL, Z0], 3));
  const fanMat = new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const fan = new THREE.Mesh(fanShape, fanMat); group.add(fan);
  const beam = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(0.05, 0.05, Z1 - Z0).translate(0, 0.12, (Z0 + Z1) / 2), new THREE.BoxGeometry(0.05, WALL, 0.05).translate(0, WALL / 2, Z0 + 0.05)]), new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false })); group.add(beam);
  const phone = new THREE.Group(); phone.position.set(-1, 2.6, -12.6); phone.scale.setScalar(0.85); group.add(phone);
  const screen = panel(0.62, 1.32, 190, (g, w, h) => {
    rr(g, 0, 0, w, h, 16, '#0d1420'); const done = clamp((scan - X0) / (X1 - X0), 0, 1);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.lineJoin = 'round';
    // The little white room outline a RoomPlan scan draws as it goes
    const P = (x: number, y: number, z: number): [number, number] => [w * 0.5 + (x * 42 - z * 0) * (1 - z * 0.32), h * 0.56 - y * 40 * (1 - z * 0.32) - z * 26];
    const wire = (pts: Vec3[]) => { g.beginPath(); pts.forEach((p, i) => { const [a, b] = P(...p); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); };
    g.save(); g.beginPath(); g.rect(0, 0, w * done, h); g.clip();
    wire([[-1, 0, 0], [-1, 0, 1], [1, 0, 1], [1, 0, 0], [-1, 0, 0]]); wire([[-1, 0, 0], [-1, 1, 0], [-1, 1, 1], [-1, 0, 1]]); wire([[-1, 1, 1], [1, 1, 1], [1, 0, 1]]);
    g.fillStyle = 'rgba(64,140,242,.85)'; const [tx, ty] = P(0.15, 0.32, 0.3); g.fillRect(tx - 15, ty - 6, 34, 20); g.fillStyle = 'rgba(158,102,230,.85)'; const [sx, sy] = P(-0.45, 0.35, 0.9); g.fillRect(sx - 16, sy - 4, 34, 18); g.fillStyle = 'rgba(200,140,95,.95)'; const [cx, cy2] = P(0.7, 0.72, 0.95); g.fillRect(cx - 8, cy2, 16, 34); g.restore();
    text(g, done >= 1 ? 'Room saved' : 'Scanning', w / 2, h * 0.13, 21, '#fff', 700, 'center');
    rr(g, 14, h * 0.86, w - 28, 10, 5, '#38445a'); rr(g, 14, h * 0.86, Math.max(10, (w - 28) * done), 10, 5, GOLD);
  }, { transparent: true }); screen.position.z = 0.052;
  phone.add(box(0.7, 1.4, 0.1, mat(C.ink), [0, 0, 0], 0.09), screen);

  // Sentence: whole, then split
  const speech = new THREE.Group(); speech.position.set(0.1, 4.45, -18.4); speech.rotation.y = -0.3; group.add(speech);
  const sentence = () => ITEMS[sel];
  const bubble = panel(4.7, 1.05, 170, (g, w, h) => {
    const it = sentence(); rr(g, 4, 4, w - 8, h - 46, 40, '#ffffff', C.ink, 5);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(120, h - 46); g.lineTo(150, h - 6); g.lineTo(206, h - 46); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.moveTo(120, h - 43); g.lineTo(150, h - 6); g.lineTo(206, h - 43); g.stroke();
    g.font = "700 47px 'Overpass Variable'"; const gap = 14, ws = it.words.map((s) => g.measureText(s).width), total = ws.reduce((a, b) => a + b, gap * (ws.length - 1)); let x = (w - total) / 2;
    it.words.forEach((s, i) => { const c = i === 1 ? PIN : i === 3 ? TEAL : i === 5 ? C.ink : '#8793a0'; text(g, s, x, h * 0.47, 47, c, 700); if (i % 2) { g.fillStyle = c; g.fillRect(x, h * 0.56, ws[i], 6); } x += ws[i] + gap; });
  }, { transparent: true }); speech.add(bubble);
  const chips = [['Item', PIN, 1], ['Relation', TEAL, 3], ['Furniture', C.ink, 5]].map(([cap, colour, word], i) => {
    const p = panel(1.5, 0.92, 170, (g, w, h) => { rr(g, 0, 0, w, h, 24, String(colour)); text(g, String(cap), w / 2, 46, 31, 'rgba(255,255,255,.88)', 600, 'center'); text(g, sentence().words[Number(word)], w / 2, 112, 54, '#fff', 700, 'center'); }, { transparent: true });
    p.position.set((i - 1) * 1.58, -1.1, 0.02); speech.add(p); return p;
  });

  // Things and their pins
  const things = ITEMS.map((it) => {
    const obj = merged(itemParts(it.id)); obj.position.set(...it.at); obj.scale.setScalar(1.25); group.add(obj);
    const mark = pin(it.item, it.id === 'keys' ? 0.85 : 1.25); mark.position.set(it.at[0], it.pinTop, it.at[2] + (it.id === 'keys' ? 0.3 : 0)); group.add(mark); clickable(mark, it.id); clickable(obj, it.id);
    return { it, obj, mark, drop: 0 };
  });

  // Trail: soft gold ribbon with arrows running along it
  const ribbon = (curve: THREE.Curve<THREE.Vector3>, w: number, y: number) => {
    const n = 60, p: number[] = [], idx: number[] = [], up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= n; i++) { const c = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), s = t.cross(up).normalize().multiplyScalar(w / 2); p.push(c.x - s.x, y, c.z - s.z, c.x + s.x, y, c.z + s.z); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
  };
  const curves = ITEMS.map((it) => new THREE.CatmullRomCurve3(it.path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'));
  const glow = (o: number, c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const wide = new THREE.Mesh(new THREE.BufferGeometry(), glow(0.35, '#ff8c1a')), core = new THREE.Mesh(new THREE.BufferGeometry(), glow(0.95, GOLD));
  const ribbons = curves.map((c) => [ribbon(c, 0.95, 0.125), ribbon(c, 0.6, 0.13)]); group.add(wide, core);
  const arrow = new THREE.Shape([[-0.24, -0.16], [0, 0.1], [0.24, -0.16], [0.24, 0.02], [0, 0.28], [-0.24, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
  const arrowGeo = new THREE.ShapeGeometry(arrow); arrowGeo.rotateX(-Math.PI / 2);
  const ARROWS = 14, arrows = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, toneMapped: false }), ARROWS); arrows.frustumCulled = false; group.add(arrows);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 40), glow(0.9, GOLD)); halo.rotation.x = -Math.PI / 2; group.add(halo);

  // The saved model, in the app's own colours, lying on a big phone
  const stand = new THREE.Group(); stand.position.set(8.2, 0, -13); stand.rotation.y = -0.32; group.add(stand);
  stand.add(box(3.7, 0.12, 2, mat('#f4f3ee'), [0, 0.86, 0], 0.05), box(3.2, 0.82, 1.5, mat(C.model), [0, 0.41, 0], 0.05));
  const slab = new THREE.Group(); slab.position.set(0, 1.42, -0.05); slab.rotation.x = 0.5; stand.add(slab);
  slab.add(box(3.5, 0.13, 2.36, mat('#151b2e'), [0, 0, 0], 0.06));
  const glass = panel(3.34, 2.2, 150, (g, w, h) => { rr(g, 0, 0, w, h, 34, '#1c2540'); g.strokeStyle = '#2f3b5e'; g.lineWidth = 2; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo((w * i) / 12, 0); g.lineTo((w * i) / 12, h); g.moveTo(0, (h * i) / 12); g.lineTo(w, (h * i) / 12); g.stroke(); } text(g, 'Living room', 30, h - 24, 36, '#ffffff', 700); text(g, '3 items saved', w - 30, h - 24, 32, '#c6d0e6', 600, 'right'); }, { transparent: true });
  glass.rotation.x = -Math.PI / 2; glass.position.y = 0.07; slab.add(glass);
  const mini = new THREE.Group(), S = 0.222; mini.scale.setScalar(S); mini.position.set(-((X0 + X1) / 2) * S, 0.09, -((Z0 + Z1) / 2) * S - 0.13); slab.add(mini);
  const flatFloor: Part[] = [[bx(X1 - X0, 0.12, Z1 - Z0, 0), '#e9e4d8', [(X0 + X1) / 2, 0.02, (Z0 + Z1) / 2]], SHELL[1], SHELL[2]];
  mini.add(merged([...flatFloor, ...SHELF, ...PLANT]));
  PIECES.forEach((p) => { const m = merged(p.parts, p.colour); m.position.set(...p.at); mini.add(m); });
  const miniPins = ITEMS.map((it) => { const m = pin(it.item, 1); m.scale.setScalar(2.1); (m.children[2] as THREE.Object3D).scale.setScalar(0.85); m.children[2].position.y = 1; m.position.set(it.at[0], it.id === 'keys' ? 1.15 : it.id === 'passport' ? 2.3 : 0.8, it.at[2]); mini.add(m); return m; });

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), SC = new THREE.Vector3(), eye = new THREE.Vector3(), fwd = new THREE.Vector3(), Z = new THREE.Vector3(0, 1, 0);
  const inv = new THREE.Matrix4();
  const restart = () => { bubble.redraw(); chips.forEach((c) => c.redraw()); say = 0; things[sel].drop = 0; };
  const aim = () => { wide.geometry = ribbons[sel][0]; core.geometry = ribbons[sel][1]; trail = 0; const it = ITEMS[sel], e = it.path[it.path.length - 1]; halo.position.set(e[0], 0.14, e[1]); };
  aim();
  let drawn = -1;
  return {
    group,
    solid: [[1, -15.9, 1.35], [-2.7, -19.4, 1], [-1.3, -19.4, 1], [3.35, -19.9, 1], [1.35, -19.8, 0.5], [8.2, -13, 1.9], [X0, -13.5, 0.4], [X0, -15, 0.4], [X0, -16.5, 0.4], [X0, -18, 0.4], [X0, -19.5, 0.4]],
    step(i) { step = i; if (i === 0) { scan = X0 - 1.6; seen = false; } if (i === 1) restart(); if (i === 2) aim(); },
    control(id) {
      if (id === 'scan') { scan = X0 - 0.2; return; }
      const name = id.replace('find-', ''), n = ITEMS.findIndex((x) => x.id === name || x.ref === name); if (n < 0) return;
      sel = n; restart(); aim(); if (step === 2) say = 9;
    },
    on: () => (step === 1 ? [ITEMS[sel].id] : step === 2 ? [`find-${ITEMS[sel].id}`] : []),
    status: () => (step === 0 ? (scan >= X1 ? 'Found: table, sofa, cabinet' : 'Scanning…') : step === 1 ? (say > 2.6 ? `Saved: ${ITEMS[sel].item} ${ITEMS[sel].relation} the ${ITEMS[sel].ref}` : '') : step === 2 ? dirs : ''),
    update({ dt, t, camera, active, still }) {
      if (active) seen = true;
      // Scan runs once the visitor is on the lot
      if (step === 0 && seen) scan = Math.min(X1 + 0.6, scan + dt * 2.6);
      const sweeping = step === 0 && scan < X1 + 0.55 && scan > X0 - 1;
      uniforms.sweep.value = scan; uniforms.fade.value = damp(uniforms.fade.value, step === 0 ? 1 : 0, 5, dt); lines.visible = uniforms.fade.value > 0.02;
      const sx = clamp(scan, X0, X1); fan.position.x = beam.position.x = sx; fan.visible = beam.visible = sweeping; phone.visible = step === 0;
      phone.position.x = damp(phone.position.x, scan > X1 ? -0.95 : sx * 0.25, 5, dt); fan.position.x = sx;
      const apex = fanShape.attributes.position as THREE.BufferAttribute; for (const i of [0, 3]) apex.setX(i, phone.position.x - sx); apex.needsUpdate = true;
      const p = Math.round(clamp((scan - X0) / (X1 - X0), 0, 1) * 40) + (scan >= X1 ? 1 : 0); if (p !== drawn) { drawn = p; screen.redraw(); }
      // Boxes and labels
      pieces.forEach((pc, i) => {
        const want = step === 0 ? (scan > pc.at[0] + pc.size[0] / 2 ? 1 : 0) : step === 1 && ITEMS[sel].ref === pc.id && say > 1.3 && say < 60 ? 0.999 : 0;
        pc.show = damp(pc.show, want, 7, dt); const s = pc.show; pc.f.mesh.visible = s > 0.02; pc.f.m.opacity = s; pc.f.mesh.scale.setScalar(1 + (1 - s) * 0.25);
        pc.label.visible = step === 0 && s > 0.05; pc.label.scale.setScalar(Math.max(0.01, ease(s)) * (i ? 1.3 : 1));
      });
      // Sentence
      if (step === 1) say += dt; const open = step === 1;
      speech.visible = open; if (open) {
        bubble.scale.setScalar(Math.max(0.01, ease(say * 3.2)));
        chips.forEach((c, i) => { const u = ease((say - 1 - i * 0.3) * 2.4); c.visible = u > 0.01; c.scale.setScalar(Math.max(0.01, u)); c.position.y = -0.2 - 0.92 * u; });
      }
      // Pins: chosen one while saving or finding, all three from the last stop's model
      things.forEach((th, i) => {
        const mine = i === sel, want = step === 0 ? 0 : step === 1 ? (mine ? (say > 2.1 ? 1 : 0) : 0) : step === 2 ? (mine ? 1 : 0) : 0;
        th.drop = want ? Math.min(1, th.drop + dt * 1.7) : 0; const u = th.drop, fall = 1 - Math.pow(1 - u, 3);
        th.obj.visible = th.mark.visible = u > 0.01; th.mark.position.y = th.it.pinTop + (1 - fall) * 2.2 + (step === 2 && !still ? Math.abs(Math.sin(t * 2.6)) * 0.14 : 0);
        th.mark.children[2].visible = step === 2;
        th.obj.scale.setScalar(1.25 * Math.max(0.01, ease(u * 1.6)));
      });
      door.rotation.y = damp(door.rotation.y, (step === 1 && ITEMS[sel].id === 'passport' && say > 1.5) || (step === 2 && ITEMS[sel].id === 'passport') ? 1.95 : 0, 4, dt);
      // Trail
      trail = step === 2 ? Math.min(1, trail + dt * 0.8) : 0; const on = step === 2; wide.visible = core.visible = arrows.visible = on; halo.visible = on && trail > 0.95;
      if (on) {
        const n = Math.floor(ease(trail) * 60) * 6; wide.geometry.setDrawRange(0, n); core.geometry.setDrawRange(0, n);
        const c = curves[sel], len = c.getLength(), k = Math.min(ARROWS, Math.floor(len / 0.62)), run = still ? 0 : (t * 0.55) % 1;
        for (let i = 0; i < ARROWS; i++) {
          const u = (i + run) / k; if (i >= k || u > ease(trail)) { arrows.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
          c.getPointAt(Math.min(u, 1), V); c.getTangentAt(Math.min(u, 1), W); Q.setFromAxisAngle(Z, Math.atan2(-W.x, -W.z)); const s = Math.min(1, u * 8, (1 - u) * 8 + 0.25);
          arrows.setMatrixAt(i, M.compose(V.setY(0.15), Q, SC.setScalar(Math.max(0.001, s))));
        }
        arrows.instanceMatrix.needsUpdate = true; if (!still) halo.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
        inv.copy(group.matrixWorld).invert(); eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv); camera.getWorldDirection(fwd).transformDirection(inv); dirs = phrase(ITEMS[sel], eye, fwd);
      }
      miniPins.forEach((m, i) => { m.position.y = (ITEMS[i].id === 'keys' ? 1.15 : ITEMS[i].id === 'passport' ? 2.3 : 0.8) + (step === 3 && !still ? Math.abs(Math.sin(t * 2 + i)) * 0.18 : 0); });
      for (const o of facing) { if (o.parent) { o.parent.getWorldQuaternion(Q).invert(); o.quaternion.copy(Q.multiply(camera.quaternion)); } }
    },
  };
}
