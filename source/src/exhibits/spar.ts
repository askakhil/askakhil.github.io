import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C, box, clamp, clickable, cyl, damp, ease, mat, panel, rod, rr, text, type Exhibit } from '../kit';
import type { Vec3 } from '../content';

const PLUM = '#7c1f52', GLOW = '#ffd21f';
type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0): V => new THREE.Vector3(x, y, z);

// ---- a moving body, 1.8 m tall, facing +z ----------------------------------
type Move = 'punch' | 'kick' | 'guard';
const NAMES = ['pelvis', 'waist', 'chest', 'neck', 'head', 'crown', 'shL', 'elL', 'wrL', 'haL', 'shR', 'elR', 'wrR', 'haR', 'hiL', 'knL', 'anL', 'toL', 'hiR', 'knR', 'anR', 'toR'] as const;
type Name = (typeof NAMES)[number];
type Pose = Record<Name, V>;
const emptyPose = (): Pose => Object.fromEntries(NAMES.map((n) => [n, v()])) as Pose;

/** Middle joint of a two-part limb: bends towards `pole`. */
function bend(a: V, b: V, l1: number, l2: number, pole: V, out: V): void {
  const d = b.clone().sub(a), len = Math.min(d.length(), (l1 + l2) * 0.999); d.normalize(); b.copy(a).addScaledVector(d, len);
  const along = (l1 * l1 - l2 * l2 + len * len) / (2 * len), high = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); out.copy(a).addScaledVector(d, along).addScaledVector(p, high);
}
/** Out fast, back slower: 0 to 1 to 0 over `len` seconds. */
const strike = (t: number, start: number, len = 0.62): number => { const u = (t - start) / len; return u <= 0 || u >= 1 ? 0 : u < 0.32 ? ease(u / 0.32) : u < 0.45 ? 1 : 1 - ease((u - 0.45) / 0.55); };

interface Drive { jab: number; cross: number; kick: number; guard: number; slip: number; sway: number }
function solve(P: Pose, d: Drive): void {
  const { jab, cross, kick, guard, slip, sway } = d, twist = -0.35 + jab * -0.35 + cross * 0.85 + kick * 0.35, s = Math.sin(twist), c = Math.cos(twist);
  const drop = 0.05 + guard * 0.07 + slip * 0.16 + Math.abs(sway) * 0.012, lean = 0.05 + jab * 0.07 + cross * 0.12 - kick * 0.24 + guard * 0.04;
  P.pelvis.set(slip * 0.1 + sway * 0.025, 0.95 - drop, -0.02 + cross * 0.05 + kick * 0.04);
  P.waist.copy(P.pelvis).add(v(slip * 0.04, 0.17, lean * 0.4)); P.chest.copy(P.waist).add(v(slip * 0.05, 0.2, lean * 0.7)); P.neck.copy(P.chest).add(v(slip * 0.05, 0.17, lean * 0.6 + 0.01));
  P.head.copy(P.neck).add(v(slip * 0.02, 0.15, 0.05 + guard * 0.03)); P.crown.copy(P.head).add(v(0, 0.13, 0.01));
  const side = (x: number, y: number, z: number, o: V) => o.copy(P.chest).add(v(x * c + z * s, y, -x * s + z * c));
  side(0.2, 0.11, 0, P.shL); side(-0.2, 0.11, 0, P.shR);
  // Fists: guard by the chin, or out in front
  const head = P.head, up = guard * 0.05;
  const gl = v(head.x + 0.13 - guard * 0.05, head.y - 0.17 + up, head.z + 0.3), grr = v(head.x - 0.13 + guard * 0.05, head.y - 0.19 + up, head.z + 0.24);
  const tl = v(0.02, 1.46, 0.95), tr = v(-0.02, 1.47, 1);
  P.wrL.copy(gl).lerp(tl, jab); P.wrR.copy(grr).lerp(tr, cross); P.wrL.y -= kick * 0.12; P.wrR.y -= kick * 0.2; P.wrR.x -= kick * 0.12;
  bend(P.shL, P.wrL, 0.29, 0.27, v(0.55 + jab * 0.3, -1, -0.15), P.elL); bend(P.shR, P.wrR, 0.29, 0.27, v(-0.55 - cross * 0.3, -1, -0.15), P.elR);
  P.haL.copy(P.wrL).addScaledVector(P.wrL.clone().sub(P.elL).normalize(), 0.09); P.haR.copy(P.wrR).addScaledVector(P.wrR.clone().sub(P.elR).normalize(), 0.09);
  // Legs: left foot leads; the back foot does the kick
  const hs = Math.sin(twist * 0.6), hc = Math.cos(twist * 0.6);
  P.hiL.copy(P.pelvis).add(v(0.105 * hc, -0.03, -0.105 * hs)); P.hiR.copy(P.pelvis).add(v(-0.105 * hc, -0.03, 0.105 * hs));
  P.anL.set(0.17, 0.08, 0.2); const chamber = Math.sin(Math.min(1, kick) * Math.PI) * 0.12;
  P.anR.set(-0.2 + kick * 0.2, 0.09 + kick * 1.02 + chamber, -0.24 + kick * 1.1);
  bend(P.hiL, P.anL, 0.45, 0.44, v(0.25, 0, 1), P.knL); bend(P.hiR, P.anR, 0.45, 0.44, v(-0.3 + kick * 0.3, kick * 0.9, 1), P.knR);
  P.toL.copy(P.anL).add(v(0.04, -0.04, 0.17)); P.toR.copy(P.anR).add(v(-0.07 * (1 - kick), -0.04 + kick * 0.17, 0.16 - kick * 0.08));
}

// ---- joints the app reports -------------------------------------------------
/** 91 points in the ARKit order: root, hips, two legs, spine, two arms with fingers, neck, head and face. */
function dense(P: Pose, out: V[], links: number[]): void {
  let n = 0; const put = (p: V, parent: number) => { out[n].copy(p); links[n] = parent; return n++; }, t = v(), a = v(), b = v();
  const mix = (p: V, q: V, u: number) => t.copy(p).lerp(q, u);
  put(t.set(P.pelvis.x, 0.03, 0), -1); const hips = put(P.pelvis, -1);
  for (const [h, k, an, to] of [[P.hiL, P.knL, P.anL, P.toL], [P.hiR, P.knR, P.anR, P.toR]]) { let q = put(h, hips); q = put(k, q); q = put(an, q); q = put(mix(an, to, 0.75), q); put(to, q); }
  let q = hips; const spine = [mix(P.pelvis, P.waist, 0.4).clone(), mix(P.pelvis, P.waist, 0.8).clone(), mix(P.waist, P.chest, 0.15).clone(), mix(P.waist, P.chest, 0.5).clone(), mix(P.waist, P.chest, 0.85).clone(), mix(P.chest, P.neck, 0.2).clone(), mix(P.chest, P.neck, 0.6).clone()];
  for (const s of spine) q = put(s, q); const top = q;
  for (const [sh, el, wr, ha, sg] of [[P.shL, P.elL, P.wrL, P.haL, 1], [P.shR, P.elR, P.wrR, P.haR, -1]] as [V, V, V, V, number][]) {
    q = put(mix(P.neck, sh, 0.35), top); q = put(sh, q); q = put(el, q); const hand = put(wr, q);
    a.copy(ha).sub(wr).normalize(); b.set(sg, 0.2, 0).addScaledVector(a, -a.x * sg).normalize();
    for (let f = 0; f < 5; f++) { const count = f === 4 ? 4 : 5, off = f === 4 ? -0.055 : (f - 1.5) * 0.03, long = f === 4 ? 0.09 : 0.17 - Math.abs(f - 1.3) * 0.015; let last = hand; for (let k = 1; k <= count; k++) { t.copy(wr).addScaledVector(a, (long * k) / count).addScaledVector(b, off * Math.min(1, k * 0.5)); last = put(t, last); } }
  }
  q = top; for (let k = 1; k <= 4; k++) q = put(mix(P.neck, P.head, k / 4.6), q); const h = put(P.head, q);
  for (const [x, y, z] of [[0, -0.05, 0.07], [0, -0.09, 0.1], [0, 0, 0.13], ...[1, -1].flatMap((s) => [[s * 0.035, 0.03, 0.09], [s * 0.035, 0.018, 0.105], [s * 0.035, 0.045, 0.105], [s * 0.035, 0.032, 0.115]])]) put(t.copy(P.head).add(a.set(x, y, z)), h);
}
/** The 17 points Apple's Vision body pose gives in 3D. */
function sparse(P: Pose, out: V[], links: number[]): void {
  const mid = P.shL.clone().add(P.shR).multiplyScalar(0.5);
  const list: [V, number][] = [[P.pelvis, -1], [P.waist, 0], [mid, 1], [P.head, 2], [P.crown, 3], [P.shL, 2], [P.elL, 5], [P.wrL, 6], [P.shR, 2], [P.elR, 8], [P.wrR, 9], [P.hiL, 0], [P.knL, 11], [P.anL, 12], [P.hiR, 0], [P.knR, 14], [P.anR, 15]];
  list.forEach(([p, l], i) => { out[i].copy(p); links[i] = l; });
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = v(), D = v(), MID = v(), UP = v(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const between = (a: V, b: V, w: number, d: number, over = 0): THREE.Matrix4 => { D.copy(b).sub(a); const len = D.length() || 0.001; MID.copy(a).addScaledVector(D, 0.5); Q.setFromUnitVectors(UP, D.divideScalar(len)); return M.compose(MID, Q, S.set(w, len + over, d)); };

interface Skeleton { group: THREE.Group; show: (n: number, pts: V[], links: number[], r: number) => void }
function skeleton(): Skeleton {
  const group = new THREE.Group(), flat = (color: string) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false });
  const bones = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), flat(PLUM), 91), rim = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), flat(PLUM), 91), dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), flat(GLOW), 91);
  [bones, rim, dots].forEach((m, i) => { m.renderOrder = 10 + i; m.frustumCulled = false; group.add(m); });
  return { group, show(n, pts, links, r) {
    for (let i = 0; i < 91; i++) {
      if (i >= n) { bones.setMatrixAt(i, ZERO); rim.setMatrixAt(i, ZERO); dots.setMatrixAt(i, ZERO); continue; }
      const tiny = n > 17 && i > 0 && pts[i].distanceTo(pts[Math.max(0, links[i])]) < 0.055 ? 0.55 : 1;
      bones.setMatrixAt(i, links[i] < 0 ? ZERO : between(pts[links[i]], pts[i], r * 0.45 * tiny, r * 0.45 * tiny));
      rim.setMatrixAt(i, M.compose(pts[i], Q.identity(), S.setScalar(r * 1.35 * tiny))); dots.setMatrixAt(i, M.compose(pts[i], Q.identity(), S.setScalar(r * tiny)));
    }
    [bones, rim, dots].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  } };
}

/** Rounded limbs, or chunky blocks for the game fighters. One draw call each. */
interface Body { mesh: THREE.InstancedMesh; set: (P: Pose) => void }
const LIMBS: [Name, Name, number, number, 0 | 1 | 2][] = [
  ['pelvis', 'waist', 0.32, 0.22, 1], ['waist', 'neck', 0.38, 0.24, 0], ['neck', 'head', 0.11, 0.11, 2],
  ['shL', 'elL', 0.115, 0.115, 0], ['elL', 'wrL', 0.09, 0.09, 2], ['shR', 'elR', 0.115, 0.115, 0], ['elR', 'wrR', 0.09, 0.09, 2],
  ['hiL', 'knL', 0.17, 0.17, 1], ['knL', 'anL', 0.125, 0.125, 1], ['hiR', 'knR', 0.17, 0.17, 1], ['knR', 'anR', 0.125, 0.125, 1],
];
function fighter(colours: [string, string, string, string]): Body {
  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 17); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const col = new THREE.Color(); LIMBS.forEach((l, i) => mesh.setColorAt(i, col.set(colours[l[4]]))); for (let i = 11; i < 17; i++) mesh.setColorAt(i, col.set(i === 11 ? colours[2] : i === 12 ? colours[3] : i < 15 ? colours[3] : colours[1]));
  const a = v(), b = v();
  return { mesh, set(P) {
    LIMBS.forEach(([x, y, w, d], i) => mesh.setMatrixAt(i, between(P[x], P[y], w * 1.35, d * 1.35, 0.08)));
    mesh.setMatrixAt(11, M.compose(a.copy(P.head).add(b.set(0, 0.05, 0)), Q.identity(), S.set(0.27, 0.31, 0.28))); mesh.setMatrixAt(12, M.compose(a.copy(P.head).add(b.set(0, 0.1, 0)), Q.identity(), S.set(0.3, 0.075, 0.31)));
    mesh.setMatrixAt(13, M.compose(P.haL, Q.identity(), S.set(0.21, 0.2, 0.23))); mesh.setMatrixAt(14, M.compose(P.haR, Q.identity(), S.set(0.21, 0.2, 0.23)));
    mesh.setMatrixAt(15, between(a.copy(P.anL).add(b.set(0, -0.01, -0.06)), P.toL, 0.16, 0.13, 0.1)); mesh.setMatrixAt(16, between(a.copy(P.anR).add(b.set(0, -0.01, -0.06)), P.toR, 0.16, 0.13, 0.1));
    mesh.instanceMatrix.needsUpdate = true;
  } };
}
/** The person: smooth capsules, no face. */
function person(): { group: THREE.Group; set: (P: Pose) => void } {
  const group = new THREE.Group(), shirt = mat('#5d6b86'), trousers = mat('#36415a'), skin = mat('#d9c2ad'), hair = mat('#4b4038');
  const limb = (r: number, m: THREE.Material) => { const g = new THREE.CapsuleGeometry(r, 1, 6, 16), mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); let last = 1; return (a: V, b: V, sx = 1, sz = 1, yaw = 0) => {
    D.copy(b).sub(a); const len = D.length(); if (Math.abs(len - last) > 0.002) { const pos = g.attributes.position, d = (len - last) / 2; for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + (pos.getY(i) > 0 ? d : -d)); pos.needsUpdate = true; last = len; }
    mesh.position.copy(a).addScaledVector(D, 0.5); mesh.quaternion.setFromUnitVectors(UP, D.normalize()); if (yaw) mesh.rotateY(yaw); mesh.scale.set(sx, 1, sz);
  }; };
  const chest = limb(0.135, shirt), belly = limb(0.13, shirt), hips = limb(0.125, trousers), neck = limb(0.052, skin);
  const arm = [0, 1].map(() => [limb(0.062, shirt), limb(0.046, skin)]), leg = [0, 1].map(() => [limb(0.085, trousers), limb(0.062, trousers), limb(0.05, mat('#f4f5f3'))]);
  const blob = (r: number, m: THREE.Material, sy = 1, sz = 1) => { const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), m); mesh.scale.set(1, sy, sz); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const head = blob(0.105, skin, 1.24, 1.1), cap = blob(0.112, hair, 0.95, 1.12), fists = [blob(0.062, skin, 0.95, 1.1), blob(0.062, skin, 0.95, 1.1)], a = v(), b = v();
  return { group, set(P) {
    const yaw = Math.atan2(-(P.shL.z - P.shR.z), P.shL.x - P.shR.x);
    chest(a.copy(P.shL).lerp(P.shR, 0.18).add(b.set(0, -0.06, 0)), MID.copy(P.shR).lerp(P.shL, 0.18).add(b.set(0, -0.06, 0)).clone(), 1.1, 0.92); belly(a.copy(P.pelvis).add(b.set(0, 0.05, 0)), P.chest, 1.12, 0.86, yaw * 0.6);
    hips(a.copy(P.hiL).lerp(P.hiR, 0.2).add(b.set(0, 0.05, 0)), v().copy(P.hiR).lerp(P.hiL, 0.2).add(b), 1, 0.95); neck(P.neck, P.head);
    head.position.copy(P.head).add(b.set(0, 0.03, 0)); cap.position.copy(P.head).add(b.set(0, 0.075, -0.018));
    ([['shL', 'elL', 'wrL', 'haL'], ['shR', 'elR', 'wrR', 'haR']] as Name[][]).forEach(([s, e, w, h], i) => { arm[i][0](P[s], P[e]); arm[i][1](P[e], P[w]); fists[i].position.copy(P[h]); });
    ([['hiL', 'knL', 'anL', 'toL'], ['hiR', 'knR', 'anR', 'toR']] as Name[][]).forEach(([h, k, an, to], i) => { leg[i][0](P[h], P[k]); leg[i][1](P[k], P[an]); leg[i][2](a.copy(P[an]).add(b.set(0, -0.02, -0.03)), P[to], 1, 1); });
  } };
}

export default function build(): Exhibit {
  const group = new THREE.Group(), TALL = 1.75;
  let step = 0, joints = 91, move: Move = 'punch', clock = 0, act = 9, drawT = 0, mirror = 0, hit = 0;
  const HOME: Vec3 = [-0.4, 0.16, -17.2], PHONE: Vec3 = [-2.6, 2.25, -14.4], NEAR: Vec3 = [1.55, 2.25, -14.4], TV: Vec3 = [5, 3.2, -20.4];

  // Person on a round mat, turned a little to the phone
  const actor = new THREE.Group(); actor.position.set(...HOME); actor.rotation.y = -0.45; actor.scale.setScalar(TALL); group.add(actor);
  group.add(cyl(1.75, 1.8, 0.16, mat(C.model), [HOME[0], 0.08, HOME[2]], 48));
  const body = person(), bones = skeleton(); actor.add(body.group, bones.group);
  const P = emptyPose(), pts = [...Array(91)].map(() => v()), links = [...Array(91)].map(() => -1);

  // What the camera can see, drawn on the floor
  const wedge = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: PLUM, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })); group.add(wedge);
  const aimAt = Math.atan2(HOME[0] - PHONE[0], HOME[2] - PHONE[2]); let half = 0;
  const setWedge = (h: number) => { const n = 24, R = 5.4, p: number[] = []; for (let i = 0; i < n; i++) { const a = aimAt - h + (i / n) * 2 * h, b = aimAt - h + ((i + 1) / n) * 2 * h; p.push(PHONE[0], 0.03, PHONE[2], PHONE[0] + Math.sin(a) * R, 0.03, PHONE[2] + Math.cos(a) * R, PHONE[0] + Math.sin(b) * R, 0.03, PHONE[2] + Math.cos(b) * R); } wedge.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wedge.geometry.computeBoundingSphere(); };

  // Phone on a tripod: back camera on the person, screen to the visitor
  const rig = new THREE.Group(); rig.position.set(PHONE[0], 0, PHONE[2]); group.add(rig);
  const phone = new THREE.Group(); phone.position.y = PHONE[1]; phone.rotation.y = -0.5; rig.add(phone);
  const metal = mat(C.ink), legTop: Vec3 = [0, 1.25, 0];
  rig.add(cyl(0.12, 0.12, 0.24, metal, legTop), ...[0.4, 2.5, 4.6].map((a) => rod(legTop, [Math.sin(a) * 0.72, 0.02, Math.cos(a) * 0.72], 0.045, metal)));
  const PW = 1.02, PH = 2.05;

  // Pictures: the same joints projected flat, the way the app draws them over the camera image
  const view = new THREE.Matrix4(), flat = v(), shown = [...Array(91)].map(() => [0, 0] as [number, number]);
  const drawBody = (g: CanvasRenderingContext2D, cx: number, foot: number, size: number, flip: number) => {
    const n = joints; for (let i = 0; i < n; i++) { flat.copy(pts[i]).applyMatrix4(view); const k = 1 / (1 + flat.z * -0.12); shown[i][0] = cx + flat.x * size * k * flip; shown[i][1] = foot - flat.y * size * k; }
    g.lineCap = 'round'; const seg = (a: Name, b: Name, w: number, c: string) => { const p = flat.copy(P[a]).applyMatrix4(view), x = cx + p.x * size * flip, y = foot - p.y * size, q = flat.copy(P[b]).applyMatrix4(view); g.strokeStyle = c; g.lineWidth = w * size; g.beginPath(); g.moveTo(x, y); g.lineTo(cx + q.x * size * flip, foot - q.y * size); g.stroke(); };
    LIMBS.forEach(([a, b, w, , c]) => seg(a, b, w * 0.86, ['#66748f', '#46516b', '#cdb8a5'][c])); seg('shL', 'shR', 0.13, '#66748f'); seg('haL', 'haL', 0.12, '#cdb8a5'); seg('haR', 'haR', 0.12, '#cdb8a5');
    { flat.copy(P.head).applyMatrix4(view); const x = cx + flat.x * size * flip, y = foot - (flat.y + 0.03) * size; g.fillStyle = '#4b4038'; g.beginPath(); g.ellipse(x, y - size * 0.03, size * 0.108, size * 0.125, 0, 0, 7); g.fill(); g.fillStyle = '#cdb8a5'; g.beginPath(); g.ellipse(x, y + size * 0.025, size * 0.088, size * 0.11, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, size * 0.014); for (let i = 0; i < n; i++) if (links[i] >= 0) { g.beginPath(); g.moveTo(...shown[links[i]]); g.lineTo(...shown[i]); g.stroke(); }
    g.fillStyle = GLOW; for (let i = 0; i < n; i++) { const small = n > 17 && i > 0 && pts[i].distanceTo(pts[Math.max(0, links[i])]) < 0.055; g.beginPath(); g.arc(...shown[i], size * (n > 17 ? (small ? 0.009 : 0.021) : 0.03), 0, 7); g.fill(); }
  };
  const phoneScreen = panel(PW - 0.1, PH - 0.1, 170, (g, w, h) => {
    rr(g, 0, 0, w, h, 24, '#27324b'); g.fillStyle = '#334060'; g.fillRect(0, h * 0.74, w, h * 0.13);
    drawBody(g, w / 2, h * 0.8, h * 0.31, 1);
    text(g, 'Spar', 16, 38, 28, '#fff', 800); rr(g, 14, h * 0.85, w - 28, 36, 12, '#0f1626'); text(g, `${joints} joints`, w / 2, h * 0.85 + 26, 23, GLOW, 700, 'center');
  }, { transparent: true }); phoneScreen.position.z = 0.072;
  phone.add(box(PW, PH, 0.14, metal, [0, 0, 0], 0.13), phoneScreen, box(0.44, 0.44, 0.06, mat('#2c3756'), [0.22, 0.72, -0.09], 0.1), cyl(0.09, 0.09, 0.05, mat('#7f8da8'), [0.13, 0.81, -0.13]), cyl(0.09, 0.09, 0.05, mat('#7f8da8'), [0.3, 0.63, -0.13]));
  phone.children.slice(-2).forEach((l) => { l.rotation.x = Math.PI / 2; });

  // TV
  const tv = new THREE.Group(); tv.position.set(...TV); tv.rotation.y = -0.24; group.add(tv); const TW = 6.2, TH = 3.6;
  tv.add(box(TW + 0.24, TH + 0.24, 0.24, metal, [0, 0, 0], 0.08), box(0.5, 1.2, 0.3, metal, [0, -2.3, -0.1]), box(3, 0.16, 1.2, metal, [0, -3.12, 0], 0.05));
  const LABEL: Record<Move, string> = { punch: 'Punch', kick: 'Kick', guard: 'Guard' };
  const tvScreen = panel(TW, TH, 108, (g, w, h) => {
    if (step < 2) { g.fillStyle = '#39455f'; g.fillRect(0, 0, w, h); g.fillStyle = '#44516d'; g.beginPath(); g.moveTo(w * 0.55, 0); g.lineTo(w * 0.8, 0); g.lineTo(w * 0.45, h); g.lineTo(w * 0.2, h); g.fill(); return; }
    if (step < 3) {
      rr(g, 0, 0, w, h, 10, '#27324b'); g.fillStyle = '#334060'; g.fillRect(0, h * 0.8, w, h * 0.2);
      drawBody(g, w / 2, h * 0.94, h * 0.44, -1);
      rr(g, 20, 20, 176, 46, 14, '#0f1626'); g.fillStyle = '#ff4d5a'; g.beginPath(); g.arc(44, 43, 9, 0, 7); g.fill(); text(g, 'Live view', 62, 53, 28, '#fff', 700);
      text(g, 'Your left', 24, h - 22, 30, '#fff', 700); text(g, 'Your right', w - 24, h - 22, 30, '#fff', 700, 'right');
    } else {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2a1638'); sky.addColorStop(1, '#b2456f'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e88a6a'; g.beginPath(); g.arc(w / 2, h * 0.66, h * 0.27, 0, 7); g.fill(); g.fillStyle = '#3a2147'; g.fillRect(0, h * 0.72, w, h * 0.28);
      g.strokeStyle = '#6d3f72'; g.lineWidth = 3; for (let i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(w / 2 + i * 34, h * 0.72); g.lineTo(w / 2 + i * 84, h); g.stroke(); }
      const bar = (x: number, u: number, right: boolean, name: string) => { rr(g, x, 26, 232, 28, 8, '#150d20'); const l = 224 * u; rr(g, right ? x + 4 + 224 - l : x + 4, 30, l, 20, 6, right ? '#4fb3ff' : GLOW); text(g, name, right ? x + 232 : x, 84, 26, '#fff', 700, right ? 'right' : 'left'); };
      bar(22, 1, false, `You: ${LABEL[move].toLowerCase()}`); bar(w - 254, 1 - hit * 0.25, true, 'Opponent');
      rr(g, w / 2 - 66, 20, 132, 42, 12, '#ffffff'); text(g, 'Planned', w / 2, 50, 28, PLUM, 800, 'center');
    }
  }); tvScreen.position.z = 0.13; tv.add(tvScreen);

  // Game fighters step out of the TV so they read as solid
  const stage = new THREE.Group(); stage.position.set(0, -TH / 2 + 0.2, 0.42); tv.add(stage);
  const mine = fighter(['#a3286c', '#3b1530', '#f0c9a8', GLOW]), rival = fighter(['#2d7fc4', '#17324f', '#d8b08f', '#ffffff']);
  mine.mesh.scale.setScalar(1.42); rival.mesh.scale.setScalar(1.42); mine.mesh.rotation.y = Math.PI / 2 - 0.25; rival.mesh.rotation.y = -Math.PI / 2 + 0.25; stage.add(mine.mesh, rival.mesh);
  const F = emptyPose(), R = emptyPose();
  clickable(mine.mesh, 'punch');

  // Wi-Fi: arcs that travel from phone to TV
  const wave = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 24, Math.PI * 0.62), new THREE.MeshBasicMaterial({ color: PLUM, transparent: true, toneMapped: false })); group.add(m); return m; });
  const from = v(NEAR[0] + 0.35, NEAR[1] + 1.45, NEAR[2]), to = v(TV[0] - 0.3, TV[1] + 2.75, TV[2] + 0.4), dir = to.clone().sub(from);
  const toEye = v(0.1, 0, 1).normalize(), along = dir.clone().addScaledVector(toEye, -dir.dot(toEye)).normalize();
  const basis = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along.clone().cross(toEye), along, toEye)).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), Math.PI * 0.19));

  const drive: Drive = { jab: 0, cross: 0, kick: 0, guard: 0, slip: 0, sway: 0 }, zero: Drive = { jab: 0, cross: 0, kick: 0, guard: 0.3, slip: 0, sway: 0 };
  return {
    group,
    solid: [[HOME[0], HOME[2], 1.8], [PHONE[0], PHONE[2], 0.75], [TV[0], TV[2], 1.5], [TV[0] - 1.8, TV[2] - 0.4, 1.3], [TV[0] + 1.8, TV[2] + 0.4, 1.3]],
    step(i) { step = i; if (i === 3) { move = 'punch'; act = -0.5; } clock = 0; tvScreen.redraw(); },
    control(id) { if (id === 'arkit' || id === 'vision') joints = id === 'arkit' ? 91 : 17; else { move = id as Move; act = 0; if (step !== 3) step = 3; tvScreen.redraw(); } },
    on: () => (step === 1 ? [joints === 91 ? 'arkit' : 'vision'] : step === 3 ? [move] : []),
    status: () => (step === 1 ? (joints === 91 ? '91 joints, down to the fingers' : '17 joints, and the camera sees a wider area') : step === 3 ? `Planned: you ${move}, your fighter ${{ punch: 'punches', kick: 'kicks', guard: 'guards' }[move]}` : ''),
    update({ dt, t, camera, active, still }) {
      clock += dt; act += dt;
      // Shadow boxing on its own, or the chosen move at the last stop
      const c = still ? 0 : clock % 6.2, loop = step === 3;
      if (loop && !still && act > 2.4) act = 0;
      const pickT = move === 'punch' ? strike(act, 0.1, 0.85) : 0;
      const want: Drive = loop
        ? { jab: move === 'punch' ? strike(act, 1.1, 0.8) * (still ? 0 : 1) : 0, cross: pickT, kick: move === 'kick' ? strike(act, 0.1, 1.25) : 0, guard: move === 'guard' ? (act < 1.9 || still ? 1 : 0.2) : 0, slip: 0, sway: 0 }
        : { jab: Math.max(strike(c, 0.9), strike(c, 1.6), strike(c, 4.5)), cross: Math.max(strike(c, 2.1, 0.75), strike(c, 5, 0.75)), kick: 0, guard: 0, slip: Math.sin(clamp((c - 3.1) / 1.1, 0, 1) * Math.PI) * (still ? 0 : 1), sway: 0 };
      for (const k of ['jab', 'cross', 'kick', 'guard', 'slip'] as const) drive[k] = damp(drive[k], want[k], k === 'guard' || k === 'slip' ? 9 : 26, dt);
      drive.sway = still ? 0 : Math.sin(t * 5.2); solve(P, drive); body.set(P);
      if (joints === 91) dense(P, pts, links); else sparse(P, pts, links);
      bones.group.visible = step === 1; if (bones.group.visible) bones.show(joints, pts, links, joints === 91 ? 0.02 : 0.034);
      const late = step === 2; rig.position.x = damp(rig.position.x, late ? NEAR[0] : PHONE[0], 3, dt); rig.position.z = damp(rig.position.z, late ? NEAR[2] : PHONE[2], 3, dt); actor.rotation.y = damp(actor.rotation.y, step >= 2 ? 0.5 : -0.45, 3, dt); phone.rotation.y = damp(phone.rotation.y, late ? 0.42 : -0.5, 3, dt);
      const reach = step === 1 ? (joints === 91 ? 0.5 : 0.92) : 0.5; const next = damp(half, reach, 6, dt); if (Math.abs(next - half) > 0.0005 || !half) { half = next; setWedge(half); } wedge.visible = step <= 1;
      // Fighters
      stage.visible = step === 3;
      if (step === 3) {
        solve(F, drive); mine.set(F); const blow = drive.cross * 1 + drive.jab * 0.8 + drive.kick, back = damp(mirror, blow > 0.75 ? 1 : 0, 9, dt); mirror = back;
        zero.sway = drive.sway; zero.guard = 0.5; zero.jab = move === 'guard' && !still ? strike(act, 0.7, 0.8) : 0; solve(R, zero);
        for (const n of ['waist', 'chest', 'neck', 'head', 'crown', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'haL', 'haR'] as Name[]) R[n].z -= back * 0.16 * R[n].y; rival.set(R);
        mine.mesh.position.x = -0.92 + drive.cross * 0.14; rival.mesh.position.x = 0.78 + back * 0.3; const h = Math.max(hit, back); if (Math.abs(damp(hit, h, 8, dt) - hit) > 0.004) hit = damp(hit, h, 8, dt); if (act < 0.05) hit = 0;
      } else hit = 0;
      // Wi-Fi arcs only while the TV mirrors the phone
      wave.forEach((w, i) => { const u = still ? (i + 0.6) / 3.4 : (t * 0.45 + i / 3) % 1; w.visible = step === 2; w.position.copy(from).lerp(to, u); w.quaternion.copy(basis); w.scale.setScalar(0.7 + u * 0.7); (w.material as THREE.MeshBasicMaterial).opacity = Math.min(1, u * 6, (1 - u) * 6); });
      // Screens: about 15 pictures a second, only when someone is close
      drawT += dt; if (drawT > 1 / 15 && (active || camera.position.distanceTo(tv.getWorldPosition(flat)) < 26)) { drawT = 0; view.makeRotationY(-0.12); phoneScreen.redraw(); if (step >= 2) tvScreen.redraw(); }
    },
  };
}
