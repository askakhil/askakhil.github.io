import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Vec3 } from './content';

export const C = {
  sheet: '#cfdcd8', road: '#a9bab8', walk: '#dfe8e4', ink: '#1b2440',
  model: '#eef2ef', shade: '#b4c3c0', sky: '#bcd0d6', glass: '#9fc3d1', leaf: '#8fae9f',
};
export const FONT = "'Overpass Variable', Overpass, sans-serif";

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, opts: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const key = color + JSON.stringify(opts);
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts }); mats.set(key, m); }
  return m;
}
/** A material nobody else shares, for parts that change colour. */
export function ownMat(color: string, opts: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
}

function finish<T extends THREE.Mesh>(mesh: T, pos: Vec3): T {
  mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
export function box(w: number, h: number, d: number, m: THREE.Material, pos: Vec3 = [0, 0, 0], r = 0): THREE.Mesh {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  return finish(new THREE.Mesh(g, m), pos);
}
export function cyl(rt: number, rb: number, h: number, m: THREE.Material, pos: Vec3 = [0, 0, 0], seg = 24): THREE.Mesh {
  return finish(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), pos);
}
export function ball(r: number, m: THREE.Material, pos: Vec3 = [0, 0, 0]): THREE.Mesh {
  return finish(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m), pos);
}
/** A flat strip lying on the ground from a to b. */
export function strip(a: [number, number], b: [number, number], w: number, m: THREE.Material, y = 0.02): THREE.Mesh {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, len + w), m);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, Math.atan2(dx, dz), 0);
  mesh.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
  mesh.receiveShadow = true;
  return mesh;
}
export function paint(color: string): THREE.MeshStandardMaterial {
  return mat(color, { roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
export function rod(a: Vec3, b: Vec3, r: number, m: THREE.Material): THREE.Mesh {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const mesh = finish(new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m), [0, 0, 0]);
  mesh.position.copy(A).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return mesh;
}

export interface Panel extends THREE.Mesh { redraw: () => void; ctx: CanvasRenderingContext2D }
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
const panels = new Set<Panel>();

/** A flat picture drawn with canvas. `res` is canvas pixels per metre; drawing uses those pixels. */
export function panel(w: number, h: number, res: number, draw: Draw, opts: { lit?: boolean; transparent?: boolean; double?: boolean } = {}): Panel {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * res); cv.height = Math.round(h * res);
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const base = { map: tex, transparent: !!opts.transparent, side: opts.double ? THREE.DoubleSide : THREE.FrontSide };
  const m = opts.lit ? new THREE.MeshStandardMaterial({ ...base, roughness: 0.9 }) : new THREE.MeshBasicMaterial({ ...base, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m) as unknown as Panel;
  mesh.ctx = g;
  mesh.redraw = () => { g.clearRect(0, 0, cv.width, cv.height); draw(g, cv.width, cv.height); tex.needsUpdate = true; };
  mesh.redraw(); panels.add(mesh);
  return mesh;
}
/** Fonts load after the first draw, so every panel is drawn again once they are ready. */
export function redrawAll(): void { panels.forEach((p) => p.redraw()); }

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, weight = 600, align: CanvasTextAlign = 'left'): void {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
}
export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw = 2): void {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
/** Text painted flat on the ground, read from +z. */
export function groundText(s: string, size: number, color: string, pos: [number, number], weight = 700, width = s.length * size * 0.66): Panel {
  const p = panel(width, size * 1.4, 96, (g, w, h) => text(g, s, w / 2, h * 0.76, size * 96, color, weight, 'center'), { transparent: true });
  p.rotation.x = -Math.PI / 2; p.position.set(pos[0], 0.035, pos[1]);
  (p.material as THREE.Material).depthWrite = false;
  return p;
}
export function plaque(s: string, size: number, fg: string, bg: string, w = s.length * size * 0.6 + size, h = size * 1.7): Panel {
  return panel(w, h, 140, (g, W, H) => { rr(g, 0, 0, W, H, H * 0.18, bg); text(g, s, W / 2, H * 0.68, size * 140, fg, 700, 'center'); }, { transparent: true, double: true });
}

export const damp = (from: number, to: number, rate: number, dt: number): number => to + (from - to) * Math.exp(-rate * dt);
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const ease = (t: number): number => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface Frame { dt: number; t: number; camera: THREE.PerspectiveCamera; active: boolean; still: boolean }
/** The working model that stands on a lot. */
export interface Exhibit {
  group: THREE.Group;
  /** Circles the visitor cannot walk through: x, z, radius in lot space. */
  solid: [number, number, number][];
  step: (i: number) => void;
  control?: (id: string) => void;
  /** Which control ids are currently on. */
  on?: () => string[];
  /** One live line shown under the step text. */
  status?: () => string;
  update?: (f: Frame) => void;
}
export function clickable(o: THREE.Object3D, id: string): void { o.traverse((c) => { c.userData.control = id; }); }
