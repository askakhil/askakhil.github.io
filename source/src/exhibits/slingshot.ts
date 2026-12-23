import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, clamp, clickable, cyl, damp, ease, mat, ownMat, panel, rod, rr, text, type Exhibit } from '../kit';

const BROWN = '#8a5526', BAND = '#c8452f', BIRD = '#f2b632';
type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0): V => new THREE.Vector3(x, y, z);

// ---- the shot --------------------------------------------------------------
const G = 9.8, RISE = 0.262, R = 0.4, REST = v(1.4, 2.72, -13.6), TOWER = v(1.4, 0, -24);
const speed = (p: number) => 5.73 + 7.31 * p;
const heading = (yaw: number, out = v()): V => out.set(Math.sin(yaw) * Math.cos(RISE), Math.sin(RISE), -Math.cos(yaw) * Math.cos(RISE));
const flight = (yaw: number, p: number, t: number, out = v()): V => heading(yaw, out).multiplyScalar(speed(p) * t).add(REST).setY(REST.y + Math.sin(RISE) * speed(p) * t - (G * t * t) / 2);

// ---- blocks: small rigid bodies --------------------------------------------
class Block {
  pos = v(); rot = new THREE.Quaternion(); vel = v(); spin = v(); home: V; homeRot = new THREE.Quaternion(); mass: number; inertia: number; reach: number; quiet = 0; from = v(); fromRot = new THREE.Quaternion();
  constructor(public half: V, home: V, public tint: number) { this.home = home; this.mass = half.x * half.y * half.z * 8; this.inertia = (this.mass * half.lengthSq()) / 3 * 0.8; this.reach = half.length(); this.reset(); }
  reset(): void { this.pos.copy(this.home); this.rot.identity(); this.vel.set(0, 0, 0); this.spin.set(0, 0, 0); this.quiet = 0; }
}
const CORNERS = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z] as const)));
const rA = v(), rB = v(), rel = v(), tan = v(), tmp = v(), imp = v(), loc = v(), nrm = v(), pt = v(), inv = new THREE.Quaternion();
const pointVel = (b: Block, r: V, out: V): V => out.copy(b.spin).cross(r).add(b.vel);
/** Pushes a (and b, if any) apart at point p along n, with friction. */
function touch(a: Block, b: Block | null, p: V, n: V, deep: number, dt: number): void {
  rA.copy(p).sub(a.pos); if (b) rB.copy(p).sub(b.pos);
  pointVel(a, rA, rel); if (b) rel.sub(pointVel(b, rB, tmp));
  const vn = rel.dot(n), ka = 1 / a.mass + tmp.copy(rA).cross(n).lengthSq() / a.inertia, kb = b ? 1 / b.mass + tmp.copy(rB).cross(n).lengthSq() / b.inertia : 0;
  const bounce = vn < -1.2 ? 0.18 : 0, jn = Math.max(0, (-(1 + bounce) * vn + Math.min(1.6, (0.16 * Math.max(0, deep - 0.006)) / dt)) / (ka + kb));
  tan.copy(rel).addScaledVector(n, -vn); const slide = tan.length(); imp.copy(n).multiplyScalar(jn);
  if (slide > 1e-4) { tan.divideScalar(slide); const kt = 1 / a.mass + tmp.copy(rA).cross(tan).lengthSq() / a.inertia + (b ? 1 / b.mass + tmp.copy(rB).cross(tan).lengthSq() / b.inertia : 0); imp.addScaledVector(tan, -Math.min(0.55 * jn, slide / kt)); }
  a.vel.addScaledVector(imp, 1 / a.mass); a.spin.addScaledVector(tmp.copy(rA).cross(imp), 1 / a.inertia);
  if (b) { b.vel.addScaledVector(imp, -1 / b.mass); b.spin.addScaledVector(tmp.copy(rB).cross(imp), -1 / b.inertia); }
}
/** Corners of a that sit inside b. */
function corners(a: Block, b: Block, dt: number): void {
  inv.copy(b.rot).invert();
  for (const [x, y, z] of CORNERS) {
    pt.set(x * a.half.x, y * a.half.y, z * a.half.z).applyQuaternion(a.rot).add(a.pos); loc.copy(pt).sub(b.pos).applyQuaternion(inv);
    const dx = b.half.x - Math.abs(loc.x), dy = b.half.y - Math.abs(loc.y), dz = b.half.z - Math.abs(loc.z); if (dx < 0 || dy < 0 || dz < 0) continue;
    if (dy <= dx && dy <= dz) nrm.set(0, Math.sign(loc.y), 0); else if (dx <= dz) nrm.set(Math.sign(loc.x), 0, 0); else nrm.set(0, 0, Math.sign(loc.z));
    nrm.applyQuaternion(b.rot); touch(a, b, pt, nrm, Math.min(dx, dy, dz), dt);
  }
}
const UP = v(0, 1, 0), dq = new THREE.Quaternion();
function stepBlocks(bs: Block[], dt: number): void {
  for (const b of bs) { b.vel.y -= G * dt; b.vel.multiplyScalar(0.9992); b.spin.multiplyScalar(0.997); if (b.spin.lengthSq() > 200) b.spin.setLength(14); }
  for (let k = 0; k < 3; k++) {
    for (const b of bs) if (b.pos.y < b.reach) for (const [x, y, z] of CORNERS) { pt.set(x * b.half.x, y * b.half.y, z * b.half.z).applyQuaternion(b.rot).add(b.pos); if (pt.y < 0) touch(b, null, pt, UP, -pt.y, dt); }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.pos.distanceToSquared(b.pos) < (a.reach + b.reach) ** 2) { corners(a, b, dt); corners(b, a, dt); } }
  }
  for (const b of bs) {
    const slow = b.vel.lengthSq() + b.spin.lengthSq() * 0.2 < 0.06; b.quiet = slow ? b.quiet + dt : 0; if (slow) { b.vel.multiplyScalar(0.9); b.spin.multiplyScalar(0.9); }
    b.pos.addScaledVector(b.vel, dt); const w = b.spin.length(); if (w > 1e-5) b.rot.premultiply(dq.setFromAxisAngle(tmp.copy(b.spin).divideScalar(w), w * dt)).normalize();
  }
}
function tower(): Block[] {
  const out: Block[] = [], H = 1.1, P = 0.22, S = 0.14; let y = 0, tint = 0;
  for (let floor = 0; floor < 3; floor++) {
    const wx = 1.1 - floor * 0.12, wz = 0.6 - floor * 0.04;
    for (const [x, z] of [[-wx, wz], [0, wz], [wx, wz], [-wx, -wz], [wx, -wz]]) out.push(new Block(v(P, H / 2, P), v(TOWER.x + x, y + H / 2, TOWER.z + z), tint++ % 2));
    y += H; out.push(new Block(v(wx + 0.38, S, wz + 0.36), v(TOWER.x, y + S, TOWER.z), 2)); y += S * 2;
  }
  out.push(new Block(v(0.32, 0.32, 0.32), v(TOWER.x - 0.4, y + 0.32, TOWER.z), 3), new Block(v(0.32, 0.32, 0.32), v(TOWER.x + 0.4, y + 0.32, TOWER.z), 4));
  return out;
}

// ---- drawn face, used on the bird and on the photo --------------------------
function face(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  g.fillStyle = '#ffffff'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * s * 0.3, y - s * 0.12, s * 0.2, s * 0.25, 0, 0, 7); g.fill(); }
  g.fillStyle = C.ink; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * s * 0.27, y - s * 0.08, s * 0.1, 0, 7); g.fill(); }
  g.strokeStyle = C.ink; g.lineCap = 'round'; g.lineWidth = s * 0.075; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * s * 0.31, y - s * 0.3, s * 0.22, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
  g.beginPath(); g.moveTo(x - s * 0.42, y + s * 0.3); g.quadraticCurveTo(x, y + s * 0.82, x + s * 0.42, y + s * 0.3); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
}
function bird(): THREE.Group {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d')!;
  c.fillStyle = BIRD; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#fbe3a4'; c.beginPath(); c.ellipse(768, 390, 170, 130, 0, 0, 7); c.fill(); face(c, 768, 236, 122);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); ball.castShadow = true; ball.rotation.y = Math.PI; ball.scale.z = 0.96;
  const part = (geo: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; g.add(mesh); };
  const feather = (x: number, y: number, z: number, rx: number, rz: number, s: number) => { const f = new THREE.SphereGeometry(0.12 * s, 10, 8); f.scale(0.45, 1.7, 0.45); f.rotateX(rx); f.rotateZ(rz); f.translate(x, y, z); return f; };
  part(mergeGeometries([feather(0, 0.46, 0, 0.1, 0, 1), feather(0.1, 0.43, 0, 0.1, -0.5, 0.8), feather(-0.1, 0.43, 0, 0.1, 0.5, 0.8), feather(0.4, -0.02, -0.05, 0.3, 0.5, 1.2), feather(-0.4, -0.02, -0.05, 0.3, -0.5, 1.2)]), mat('#d98a1f'));
  g.add(ball); return g;
}

// ---- gamepad ---------------------------------------------------------------
function gamepad(): { group: THREE.Group; pull: (u: number) => void; stick: THREE.Object3D } {
  const group = new THREE.Group(), white = mat('#f8faf9'), ink = mat(C.ink), grey = mat('#c7d1cf');
  const s = new THREE.Shape(); s.moveTo(0, 0.62); s.lineTo(0.72, 0.62); s.bezierCurveTo(1.14, 0.66, 1.34, 0.42, 1.45, -0.05); s.bezierCurveTo(1.58, -0.6, 1.6, -1.1, 1.3, -1.16); s.bezierCurveTo(1.02, -1.2, 0.86, -0.62, 0.62, -0.46); s.lineTo(-0.62, -0.46); s.bezierCurveTo(-0.86, -0.62, -1.02, -1.2, -1.3, -1.16); s.bezierCurveTo(-1.6, -1.1, -1.58, -0.6, -1.45, -0.05); s.bezierCurveTo(-1.34, 0.42, -1.14, 0.66, -0.72, 0.62); s.closePath();
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 6, curveSegments: 14 }), white); shell.castShadow = shell.receiveShadow = true; shell.position.z = -0.13; group.add(shell);
  const Z = 0.28, disc = (r: number, h: number, x: number, y: number, z = Z) => new THREE.CylinderGeometry(r, r, h, 24).rotateX(Math.PI / 2).translate(x, y, z), join = (gs: THREE.BufferGeometry[], m: THREE.Material) => { const mesh = new THREE.Mesh(mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g))), m); mesh.castShadow = true; group.add(mesh); return mesh; };
  join([new RoundedBoxGeometry(1.02, 0.56, 0.08, 3, 0.04).translate(0, 0.34, Z)], grey);
  join([new RoundedBoxGeometry(0.44, 0.15, 0.1, 2, 0.03).translate(-0.98, 0.18, Z + 0.02), new RoundedBoxGeometry(0.15, 0.44, 0.1, 2, 0.03).translate(-0.98, 0.18, Z + 0.02), disc(0.09, 0.1, 0.98, 0.39, Z + 0.02), disc(0.09, 0.1, 0.98, -0.03, Z + 0.02), disc(0.09, 0.1, 0.77, 0.18, Z + 0.02), disc(0.09, 0.1, 1.19, 0.18, Z + 0.02), disc(0.25, 0.05, -0.46, -0.2), disc(0.25, 0.05, 0.46, -0.2)], ink);
  const stick = join([disc(0.18, 0.09, -0.46, -0.2, Z + 0.15), disc(0.18, 0.09, 0.46, -0.2, Z + 0.15), disc(0.07, 0.14, -0.46, -0.2, Z + 0.07), disc(0.07, 0.14, 0.46, -0.2, Z + 0.07)], mat('#39435c'));
  // Shoulder buttons and triggers stick up from the far edge
  join([new RoundedBoxGeometry(0.52, 0.16, 0.2, 2, 0.05).translate(-0.98, 0.79, 0.04), new RoundedBoxGeometry(0.52, 0.16, 0.2, 2, 0.05).translate(0.98, 0.79, 0.04)], grey);
  const lever = (x: number, m: THREE.Material) => { const h = new THREE.Group(); h.position.set(x, 0.82, -0.12); const g = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.56, 0.24, 3, 0.1).translate(0, 0.27, 0), m); g.castShadow = true; h.add(g); group.add(h); return h; };
  lever(-0.98, ink); const live = ownMat(BROWN), r2 = lever(0.98, live);
  const tag = panel(0.44, 0.26, 190, (g, w, h) => text(g, 'R2', w / 2, h * 0.76, 42, '#fff', 800, 'center'), { transparent: true }); tag.position.set(0, 0.34, 0.125); r2.add(tag);
  const cold = new THREE.Color(BROWN), hot = new THREE.Color(BAND);
  return { group, stick, pull(u) { r2.rotation.x = -u * 0.62; r2.position.y = 0.82 - u * 0.2; live.color.copy(cold).lerp(hot, u); } };
}

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, aim = 0, power = 0.65, yaw = 0, pull = 0.3, state: 'ready' | 'snap' | 'fly' | 'rest' = 'ready', clock = 0, wake = false, rebuild = 1, left = 0, tried = false, result = '', lastWave = 0;
  const SWING: Record<string, number> = { 'aim-left': 0.2, 'aim-centre': 0, 'aim-right': -0.2 };

  // Gamepad, floating at chest height and tipped towards the visitor
  const pad = gamepad(), holder = new THREE.Group(); holder.position.set(-2.1, 1.9, -12.6); holder.rotation.set(-0.42, 0.12, 0); holder.scale.setScalar(0.8); holder.add(pad.group); group.add(holder);
  const gauge = panel(2.8, 0.5, 170, (g, w, h) => { rr(g, 0, 0, w, h, 18, '#ffffff'); rr(g, 122, 28, w - 254, h - 56, 12, '#dfe6e3'); rr(g, 122, 28, Math.max(24, (w - 254) * shownPull), h - 56, 12, BAND); text(g, 'Power', 18, h * 0.62, 34, C.ink, 700); text(g, `${Math.round(shownPull * 100)}%`, w - 16, h * 0.63, 40, C.ink, 800, 'right'); }, { transparent: true });
  var shownPull = 0.65;
  gauge.position.set(REST.x, 3.82, REST.z); group.add(gauge); gauge.redraw();

  // Slingshot
  const sling = new THREE.Group(); sling.position.set(REST.x, 0, REST.z); group.add(sling); const wood = mat(BROWN), pale = mat('#c79a62');
  const TIP = [v(-0.78, 3.12, 0), v(0.78, 3.12, 0)];
  const limb = (pts: V[], r: number, m: THREE.Material) => { const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 12), m); mesh.castShadow = mesh.receiveShadow = true; sling.add(mesh); };
  limb([v(0, 0, 0), v(0.01, 0.8, 0), v(0, 1.55, 0)], 0.21, wood); limb([v(0, 1.4, 0), v(-0.34, 1.85, 0), v(-0.7, 2.4, 0), TIP[0]], 0.165, wood); limb([v(0, 1.4, 0), v(0.34, 1.85, 0), v(0.7, 2.4, 0), TIP[1]], 0.165, wood);
  for (const p of TIP) sling.add(cyl(0.172, 0.172, 0.05, pale, [p.x, p.y + 0.02, 0]), cyl(0.2, 0.2, 0.22, mat(BAND), [p.x, p.y - 0.2, 0]));
  group.add(cyl(0.75, 0.9, 0.22, mat(C.model), [REST.x, 0.11, REST.z], 36));
  const bandMat = mat(BAND), bands = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bandMat); m.castShadow = true; m.frustumCulled = false; group.add(m); return m; });
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, 24, 6, -0.25, Math.PI + 0.5, Math.PI * 0.6, Math.PI * 0.18), mat('#4a3020', { side: THREE.DoubleSide })); pouch.castShadow = true; group.add(pouch);
  const chick = bird(); group.add(chick); clickable(chick, 'launch');

  // Dotted path: the same formula the bird follows
  const DOTS = 30, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 12, 8), new THREE.MeshBasicMaterial({ color: C.ink, toneMapped: false }), DOTS); dots.frustumCulled = false; group.add(dots);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 36), new THREE.MeshBasicMaterial({ color: BAND, toneMapped: false })); group.add(ring);

  // Tower
  const blocks = tower(), TINT = ['#d9b27c', '#c99a5e', '#f3efe6', BAND, '#3f7fb8'];
  const cubes = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.8 }), blocks.length); cubes.castShadow = cubes.receiveShadow = true; cubes.frustumCulled = false; group.add(cubes);
  blocks.forEach((b, i) => cubes.setColorAt(i, new THREE.Color(TINT[b.tint])));
  const M = new THREE.Matrix4(), S = v(), paintBlocks = () => { blocks.forEach((b, i) => cubes.setMatrixAt(i, M.compose(b.pos, b.rot, S.copy(b.half).multiplyScalar(2)))); cubes.instanceMatrix.needsUpdate = true; }; paintBlocks();

  // Where the friend's face comes from
  const photo = new THREE.Group(); photo.position.set(5.4, 0, -15.2); photo.rotation.y = -0.15; group.add(photo);
  const print = panel(1.9, 2.3, 170, (g, w, h) => {
    rr(g, 0, 0, w, h, 16, '#ffffff'); rr(g, 18, 18, w - 36, h * 0.72, 8, '#9cc4d6'); g.save(); g.beginPath(); g.rect(18, 18, w - 36, h * 0.72); g.clip(); g.fillStyle = '#7fae92'; g.beginPath(); g.ellipse(w / 2, h * 0.82, w * 0.6, h * 0.16, 0, 0, 7); g.fill();
    g.fillStyle = '#c14d5c'; g.beginPath(); g.ellipse(w / 2, h * 0.76, 98, 78, 0, 0, 7); g.fill(); g.fillStyle = BIRD; g.beginPath(); g.arc(w / 2, h * 0.38, 76, 0, 7); g.fill(); face(g, w / 2, h * 0.38, 68); g.restore();
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.setLineDash([16, 11]); g.beginPath(); g.arc(w / 2, h * 0.38, 92, 0, 7); g.stroke(); g.setLineDash([]); text(g, 'Friend’s photo', w / 2, h * 0.875, 36, C.ink, 700, 'center'); text(g, '(drawn sample)', w / 2, h * 0.95, 26, '#5b6880', 600, 'center');
  }, { transparent: true }); print.position.set(0, 2.1, 0.02); photo.add(print, rod([-0.6, 0, -0.06], [-0.6, 3, -0.06], 0.045, mat(C.ink)), rod([0.6, 0, -0.06], [0.6, 3, -0.06], 0.045, mat(C.ink)));

  const dir = v(), at = v(), a = v(), b = v(), q = new THREE.Quaternion(), X = v(), Y = v(), Zed = v(), seat = v(), speedNow = v(), roll = v(), eye = v();
  const outcome = () => { if (Math.abs(aim) > 0.1) return aim > 0 ? 'Aimed left: this shot misses the tower' : 'Aimed right: this shot misses the tower'; return power < 0.5 ? 'At 30% the bird drops short' : power < 0.9 ? '65%: straight into the tower' : 'Full power: hits high and hard'; };
  const reload = () => { state = 'ready'; clock = 0; result = ''; };
  const sitBack = (p: number, out: V) => heading(yaw, out).multiplyScalar(-(0.25 + p * 1.45)).add(REST);
  function hitBlocks(): boolean {
    let any = false;
    for (const k of blocks) {
      inv.copy(k.rot).invert(); loc.copy(at).sub(k.pos).applyQuaternion(inv); pt.set(clamp(loc.x, -k.half.x, k.half.x), clamp(loc.y, -k.half.y, k.half.y), clamp(loc.z, -k.half.z, k.half.z)); nrm.copy(loc).sub(pt); const d = nrm.length(); if (d >= R || d < 1e-5) continue;
      nrm.divideScalar(d).applyQuaternion(k.rot); pt.applyQuaternion(k.rot).add(k.pos); any = true; const mass = 5, away = tmp.copy(speedNow).sub(k.vel).dot(nrm); at.addScaledVector(nrm, (R - d) * 0.6);
      if (away < 0) { const j = (-1.1 * away) / (1 / mass + 1 / k.mass); speedNow.addScaledVector(nrm, j / mass); rA.copy(pt).sub(k.pos); imp.copy(nrm).multiplyScalar(-j); k.vel.addScaledVector(imp, 1 / k.mass); k.spin.addScaledVector(rA.cross(imp), 0.7 / k.inertia); }
    }
    return any;
  }
  return {
    group,
    solid: [[-1.6, -12.5, 1.3], [REST.x, REST.z, 0.9], [TOWER.x, TOWER.z, 1.5], [5.4, -15.2, 1]],
    step(i) { step = i; if (i < 2 && (state !== 'ready')) reload(); if (i < 2 && wake) { wake = false; rebuild = 0; blocks.forEach((k) => { k.from.copy(k.pos); k.fromRot.copy(k.rot); }); } if (i === 0) power = 0.65; else aim = 0; if (i === 2) tried = false; },
    control(id) {
      if (id in SWING) { aim = SWING[id]; if (state !== 'ready') reload(); }
      else if (id === 'p30' || id === 'p65' || id === 'p100') { power = Number(id.slice(1)) / 100; if (state !== 'ready') reload(); }
      else if (id === 'launch') { if (state === 'snap' || state === 'fly') return; if (step < 2) step = 2; reload(); state = 'snap'; tried = true; if (rebuild < 1) { rebuild = 1; blocks.forEach((k) => k.reset()); } }
      else if (id === 'rebuild') { wake = false; rebuild = 0; blocks.forEach((k) => { k.from.copy(k.pos); k.fromRot.copy(k.rot); }); reload(); tried = false; }
    },
    on: () => (step === 0 ? [aim > 0.1 ? 'aim-left' : aim < -0.1 ? 'aim-right' : 'aim-centre'] : step === 1 ? [`p${Math.round(power * 100)}`] : []),
    status: () => (step === 0 ? (aim ? outcome() : 'Level: the dotted line points at the tower') : step === 1 ? outcome() : result || (tried ? '' : `Ready at ${Math.round(power * 100)}%`)),
    update({ dt, t, still, camera }) {
      group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
      yaw = damp(yaw, aim, 6, dt); const wave = still ? 0 : Math.sin(t * 1.3) * 0.03;
      const lift = step === 0 && aim === 0 && !still ? Math.sin(t * 0.9) * 0.05 : 0;
      const two = step === 1; holder.position.set(damp(holder.position.x, two ? -1.5 : -2.1, 3.5, dt), damp(holder.position.y - lastWave, two ? 2.3 : 1.9, 3.5, dt) + wave, damp(holder.position.z, two ? -13.4 : -12.6, 3.5, dt)); lastWave = wave; holder.rotation.y = damp(holder.rotation.y, two ? 0.55 : 0.12, 3.5, dt); gauge.rotation.y = Math.atan2(eye.x - REST.x, eye.z - REST.z); photo.scale.setScalar(Math.max(0.001, damp(photo.scale.x, step === 2 ? 0.85 : 0, 5, dt))); pad.group.rotation.z = yaw * 2.3 + lift; pad.group.rotation.x = wave;
      const ready = state === 'ready', wantPull = ready ? (step === 0 ? 0.45 : power) : state === 'snap' ? pull : 0;
      if (state !== 'snap') pull = damp(pull, wantPull, ready ? 5 : 16, dt); pad.pull(ready || state === 'snap' ? pull : 0);
      const g = ready && step >= 1 ? pull : step >= 1 ? power : 0.45; gauge.visible = step === 1; if (Math.abs(g - shownPull) > 0.004) { shownPull = g; gauge.redraw(); }
      sling.rotation.y = yaw;
      // Bird
      clock += dt;
      if (state === 'snap') { const u = clamp((clock - 0.25) / 0.09, 0, 1); sitBack(pull, a).lerp(REST, u * u); at.copy(a); if (u >= 1) { state = 'fly'; clock = 0; left = 0; } }
      if (state === 'ready') at.copy(sitBack(pull, a));
      const SUB = 3, h = dt / SUB; if (state === 'fly') clock -= dt;
      for (let k = 0; k < SUB && state === 'fly'; k++) {
        if (!left) {
          // Exactly the dotted path until the first thing it touches
          clock += h; flight(yaw, power, clock, at); heading(yaw, speedNow).multiplyScalar(speed(power)); speedNow.y -= G * clock;
          if (at.y < R) { at.y = R; left = 0.001; speedNow.y *= -0.35; result = 'Dropped short. Pull further for more power.'; }
          if (hitBlocks()) { left = 0.001; wake = true; result = ''; }
          continue;
        }
        left += h; speedNow.y -= G * h; at.addScaledVector(speedNow, h);
        if (at.y < R) { at.y = R; speedNow.y = Math.abs(speedNow.y) < 1.2 ? 0 : Math.abs(speedNow.y) * 0.35; const f = Math.exp(-2.6 * h); speedNow.x *= f; speedNow.z *= f; }
        if (at.z < -26.3) { at.z = -26.3; speedNow.z = Math.abs(speedNow.z) * 0.3; }
        if (hitBlocks() && !wake) { wake = true; result = ''; }
        if (left > 5 || (left > 1.5 && speedNow.lengthSq() < 0.02)) state = 'rest';
        if (!wake && left > 0.8 && Math.abs(aim) > 0.1) result = aim > 0 ? 'Missed: aimed too far left' : 'Missed: aimed too far right';
      }
      chick.position.copy(at);
      if (state === 'ready' || state === 'snap') { chick.quaternion.setFromEuler(new THREE.Euler(0.12, yaw * 0.6 + 0.25, still ? 0 : Math.sin(t * 2.1) * 0.06)); }
      else if (state === 'fly' && !left) { chick.rotateX(-dt * 5); }
      else if (at.y <= R + 0.05) { const l = Math.hypot(speedNow.x, speedNow.z); if (l > 0.01) chick.quaternion.premultiply(q.setFromAxisAngle(roll.set(speedNow.z / l, 0, -speedNow.x / l), (l / R) * dt)); }
      // Bands and pouch
      heading(yaw, dir); if (state === 'ready' || state === 'snap') seat.copy(at).setY(at.y - 0.17); else { const wob = Math.exp(-(clock + left) * 5) * Math.sin(clock * 48) * 0.4; seat.copy(REST).addScaledVector(dir, still ? 0 : wob); }
      bands.forEach((m, i) => { a.copy(TIP[i]).setY(TIP[i].y - 0.2).applyQuaternion(sling.quaternion).add(sling.position); b.copy(seat).addScaledVector(X.set(Math.cos(yaw), 0, -Math.sin(yaw)), (i ? 1 : -1) * R); Y.copy(b).sub(a); const len = Y.length(); Y.divideScalar(len); X.set(0, 1, 0).cross(Y).normalize(); Zed.copy(X).cross(Y); m.position.copy(a).addScaledVector(Y, len / 2); m.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Zed)); m.scale.set(0.05, len, clamp(0.3 - len * 0.05, 0.12, 0.26)); });
      pouch.position.copy(seat).setY(seat.y + 0.17); pouch.rotation.y = yaw;
      // Dotted path stops at the tower or the ground
      const show = state === 'ready' || state === 'snap' ? pull : power; let end = 0;
      for (let i = 0; i < 400; i++) { end = i / 200; flight(yaw, step === 0 ? 0.65 : show, end, a); if (a.y < 0.12 || (!wake && a.z - R < TOWER.z + 0.95 && Math.abs(a.x - TOWER.x) < 1.5 && a.y < 4) || a.z < -26) break; }
      const gap = 0.05, run = still ? 0 : (t * 0.05) % gap; for (let i = 0; i < DOTS; i++) { const u = 0.05 + i * gap + run; if (u > end) { dots.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } flight(yaw, step === 0 ? 0.65 : show, u, a); dots.setMatrixAt(i, M.compose(a, q.identity(), S.setScalar(Math.min(1, (u - 0.03) * 12)))); }
      dots.instanceMatrix.needsUpdate = true; flight(yaw, step === 0 ? 0.65 : show, end, a); ring.position.copy(a).setY(Math.max(0.12, a.y)); const flat = a.y < 0.3; ring.rotation.set(flat ? Math.PI / 2 : 0, 0, 0); if (!flat) ring.position.z += 0.1; ring.visible = dots.visible = state === 'ready' || state === 'snap' || !left; ring.scale.setScalar(still ? 1 : 1 + Math.sin(t * 4) * 0.08);
      // Tower
      if (wake && left > 1.2) { const n = blocks.filter((k) => k.home.y - k.pos.y > 0.35 || k.pos.distanceTo(k.home) > 0.9).length; result = `${n} of ${blocks.length} blocks knocked down`; }
      if (wake) { const n = 4, h = Math.min(dt, 1 / 24) / n; if (!blocks.every((k) => k.quiet > 0.5)) for (let i = 0; i < n; i++) stepBlocks(blocks, h); paintBlocks(); }
      else if (rebuild < 1) {
        rebuild = Math.min(1, rebuild + dt / 1.8); blocks.forEach((k, i) => { const u = ease((rebuild * 1.9 - (i / blocks.length) * 0.9)); k.pos.lerpVectors(k.from, k.home, u); k.pos.y += Math.sin(u * Math.PI) * 0.7; k.rot.slerpQuaternions(k.fromRot, k.homeRot, u); }); if (rebuild >= 1) blocks.forEach((k) => k.reset()); paintBlocks();
      }
    },
  };
}
