import * as THREE from 'three';
import { C, box, cyl, damp, ease, groundText, mat, paint, panel, rr, text, type Exhibit, type Panel } from '../kit';

const GREEN = '#0f8a5b', MINT = '#4fd9a5', SKY = '#7cc4ff', PINK = '#ff2e7e', DEG = Math.PI / 180;
const W = 3.75, H = 2.12, R = 8, EYE = 1.7, UP = 1.15, DEAD = 8 * DEG;
type G = CanvasRenderingContext2D;
type Mode = 'anchored' | 'follow' | 'locked';

function chrome(g: G, w: number, h: number, title: string): void {
  g.fillStyle = '#0d1b24'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b3341'; g.fillRect(0, 0, w, 50);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(28 + i * 28, 25, 8, 0, 7); g.fill(); });
  text(g, title, 122, 35, 28, '#d6e6ec', 650);
}
const DRAW = [
  (g: G, w: number, h: number) => {
    chrome(g, w, h, 'Mac screen 1: editor'); g.fillStyle = '#0a141c'; g.fillRect(0, 50, 54, h);
    ['switch mode {', 'case .anchor: hold()', 'case .follow: drift()', 'case .locked: stick()', '}', 'pointer.aim(head)'].forEach((s, i) => { text(g, String(i + 1), 38, 96 + i * 46, 25, '#5f7f8d', 600, 'right'); text(g, s, 78 + (i > 0 && i < 4 ? 26 : 0), 96 + i * 46, 33, i === 0 || i === 4 ? SKY : i === 5 ? MINT : '#e6f1f5', 600); });
  },
  (g: G, w: number, h: number) => {
    chrome(g, w, h, 'Mac screen 2: updates per second');
    ([['Head tracking', 400, MINT], ['Drawing', 120, SKY], ['Screen capture', 60, PINK]] as const).forEach(([s, n, c], i) => { const y = 106 + i * 92; text(g, s, 40, y, 33, '#e6f1f5', 650); rr(g, 40, y + 14, (w - 190) * (n / 400), 34, 8, c); text(g, String(n), 40 + (w - 190) * (n / 400) + 16, y + 43, 38, '#ffffff', 800); });
  },
  (g: G, w: number, h: number) => {
    chrome(g, w, h, 'Mac screen 3: notes'); text(g, 'Stay in the room', 40, 122, 54, '#ffffff', 800); g.fillStyle = PINK; g.fillRect(40, 142, 210, 8);
    ['Anchored: screens hold still', 'Follow: they drift back', 'Locked: they ride along'].forEach((s, i) => text(g, s, 40, 204 + i * 52, 36, '#c9dce4', 600));
  },
];

const show = (o: THREE.Object3D, v: boolean) => { if (o.visible !== v) o.traverse((c) => { c.visible = v; }); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Glasses front: one outline with two openings and a nose arch. */
function front(): THREE.Mesh {
  const s = new THREE.Shape(), a = 4.05, r = 0.7;
  s.moveTo(-a + r, 0); s.lineTo(-0.8, 0); s.quadraticCurveTo(-0.5, 0, -0.46, 0.5); s.bezierCurveTo(-0.4, 1.9, 0.4, 1.9, 0.46, 0.5); s.quadraticCurveTo(0.5, 0, 0.8, 0);
  s.lineTo(a - r, 0); s.quadraticCurveTo(a, 0, a, r); s.lineTo(a, 2.9); s.quadraticCurveTo(a + 0.12, 3.5, a - 0.5, 3.5); s.lineTo(-a + 0.5, 3.5); s.quadraticCurveTo(-a - 0.12, 3.5, -a, 2.9); s.lineTo(-a, r); s.quadraticCurveTo(-a, 0, -a + r, 0);
  for (const c of [-2.2, 2.2]) {
    const h = new THREE.Path(), w = 1.5, b = 0.14, t = 3.05, q = 0.55;
    h.moveTo(c - w + q, b); h.lineTo(c + w - q, b); h.quadraticCurveTo(c + w, b, c + w, b + q); h.lineTo(c + w, t - q); h.quadraticCurveTo(c + w, t, c + w - q, t); h.lineTo(c - w + q, t); h.quadraticCurveTo(c - w, t, c - w, t - q); h.lineTo(c - w, b + q); h.quadraticCurveTo(c - w, b, c - w + q, b); s.holes.push(h);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 14 }), mat(C.ink, { roughness: 0.45 })); m.castShadow = true; m.position.z = -0.17; return m;
}

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, mode: Mode = 'anchored', chasing = false, lockTime = 0, yaw = 0, off = 0, hitName = '';

  // Glasses. The left opening sits on the path, so the visitor walks through it.
  const glasses = new THREE.Group(); glasses.position.set(2.2, 0, -8); group.add(glasses);
  const ink = mat(C.ink, { roughness: 0.45 }), tint = new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
  glasses.add(front());
  for (const c of [-2.2, 2.2]) { const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.98, 2.9), tint); pane.position.set(c, 1.6, 0); glasses.add(pane); }
  for (const x of [-3.98, 3.98]) { glasses.add(box(0.2, 0.42, 3.9, ink, [x, 2.95, 2], 0.09)); const tip = box(0.2, 0.36, 2.9, ink, [x, 1.68, 4.45], 0.09); tip.rotation.x = 1.08; glasses.add(tip); }

  // The Mac it plugs into, with a USB-C cable from the end of the temple
  const mac = new THREE.Group(); mac.position.set(-3.7, 0, -9.4); mac.rotation.y = 0.3; group.add(mac);
  const macFace = panel(1.75, 1.1, 170, (g, w, h) => { g.fillStyle = '#0d1b24'; g.fillRect(0, 0, w, h); [MINT, SKY, PINK].forEach((c, i) => rr(g, 26 + i * 84, 62, 74, 50, 8, c)); }); macFace.position.set(0, 1.78, -0.42);
  const lidBox = box(1.86, 1.22, 0.06, mat('#dfe5e6'), [0, 1.78, -0.47], 0.03); mac.add(box(2.3, 1.05, 1.6, mat(C.model), [0, 0.52, 0], 0.05), box(1.86, 0.08, 1.2, mat('#dfe5e6'), [0, 1.11, 0.12], 0.03), lidBox, macFace);
  const run = new THREE.CatmullRomCurve3([[-1.78, 0.35, -3.15], [-2.1, 0.06, -3.4], [-2.9, 0.06, -4.8], [-2.3, 0.06, -6.6], [-3, 0.1, -8.1], [-3.2, 0.7, -8.45], [-3.2, 1.12, -8.75]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const cable = new THREE.Mesh(new THREE.TubeGeometry(run, 60, 0.05, 8), mat(GREEN)); cable.castShadow = true; group.add(cable);

  // Three screens on a rig that turns around the visitor's head
  const REST = new THREE.Vector3(0, EYE, -12.4), rig = new THREE.Group(), lift = new THREE.Group(); rig.position.copy(REST); rig.rotation.order = 'YXZ'; rig.add(lift); group.add(rig);
  const bezel = mat('#0a151d'), green = mat(GREEN), panels: Panel[] = [], poles: THREE.Group[] = [];
  DRAW.forEach((draw, i) => {
    const a = (i - 1) * 29 * DEG, slot = new THREE.Group(); slot.rotation.y = -a; slot.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R); lift.add(slot);
    const p = panel(W, H, 170, draw), b = box(W + 0.12, H + 0.12, 0.08, bezel, [0, 0, -0.05]); b.castShadow = false; b.receiveShadow = false; slot.add(b, p); panels.push(p);
    const pole = new THREE.Group(); pole.position.set(0, -EYE - UP, -0.1); pole.add(cyl(0.05, 0.05, 1.8, green, [0, 0.9, 0], 10), cyl(0.55, 0.55, 0.06, green, [0, 0.04, 0], 32)); slot.add(pole); poles.push(pole);
  });

  // Floor dial for smooth follow: the wedge is the free zone, the arrow is the visitor's gaze
  const dial = new THREE.Group(); group.add(dial);
  const wedge = new THREE.Mesh(new THREE.RingGeometry(3.4, 6.4, 24, 1, Math.PI / 2 - DEAD, DEAD * 2), paint(GREEN)); wedge.rotation.x = -Math.PI / 2; wedge.position.y = 0.03; dial.add(wedge);
  const label = groundText('8°', 0.6, '#ffffff', [0, -4.55], 800, 1.2); label.position.y = 0.12; dial.add(label);
  const needle = new THREE.Group(); group.add(needle);
  const arrow = new THREE.Shape([[-0.07, 5.2], [0.07, 5.2], [0.07, 6.5], [0.3, 6.5], [0, 7.1], [-0.3, 6.5], [-0.07, 6.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hand = new THREE.Mesh(new THREE.ShapeGeometry(arrow), paint(C.ink)); hand.rotation.x = -Math.PI / 2; hand.position.y = 0.06; needle.add(hand);

  // Phone, beam and pointer
  const phone = new THREE.Group(); group.add(phone);
  const glass = panel(1.12, 2.32, 170, (g, w, h) => {
    rr(g, 0, 0, w, h, 26, '#0d1b24'); rr(g, w / 2 - 30, 14, 60, 16, 8, '#000'); text(g, 'Air mouse', w / 2, 82, 34, '#ffffff', 750, 'center');
    rr(g, 16, 110, w - 32, h - 210, 18, '#1b3341', '#3f6274', 3); text(g, 'Trackpad', w / 2, 240, 29, '#9fc0cd', 650, 'center'); g.fillStyle = MINT; g.beginPath(); g.arc(w / 2, 180, 17, 0, 7); g.fill();
    rr(g, 16, h - 86, w / 2 - 22, 62, 14, GREEN); rr(g, w / 2 + 6, h - 86, w / 2 - 22, 62, 14, '#3f6274');
  }, { transparent: true });
  glass.position.z = 0.085; phone.add(box(1.24, 2.44, 0.15, mat('#2b3650', { roughness: 0.4 }), [0, 0, 0], 0.07), glass);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.05, 1, 10), new THREE.MeshBasicMaterial({ color: '#12b377' })); group.add(beam);
  const spot = new THREE.Group(), disc = (r: number, c: string, z: number) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: c })); m.position.z = z; return m; };
  spot.add(disc(0.2, '#ffffff', 0.02), disc(0.14, '#12b377', 0.03)); group.add(spot);

  const eye = new THREE.Vector3(), dir = new THREE.Vector3(), inv = new THREE.Matrix4(), ray = new THREE.Raycaster(), target = new THREE.Vector3(0.8, 2.1, -20), aim = new THREE.Vector3(), from = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), zAxis = new THREE.Vector3(), xAxis = new THREE.Vector3(), basis = new THREE.Matrix4(), q = new THREE.Quaternion();
  let phoneIn = 0, dialIn = 0, pin = 1, headYaw = 0, headPitch = 0;
  return {
    group,
    solid: [[-1.8, -8, 0.35], [6.2, -8, 0.5], [-3.7, -9.4, 1.3], [0, -20.4, 0.7], [-3.9, -19.4, 0.7], [3.9, -19.4, 0.7], [2.3, -17, 0.6]],
    step(i) { step = i; mode = i === 2 ? 'follow' : 'anchored'; chasing = false; lockTime = 0; },
    control(id) { mode = id as Mode; chasing = false; lockTime = 0; },
    on: () => [mode],
    status() {
      const d = Math.round(Math.abs(headYaw) / DEG), side = headYaw > 0 ? 'left' : 'right', head = d < 1 ? 'Head: straight ahead' : `Head: ${d}° ${side}`;
      if (step === 0) return '';
      if (step === 3) return hitName ? `Pointing at ${hitName}` : 'Pointing past the screens';
      return `${head}. ${mode === 'anchored' ? 'Screens: fixed' : mode === 'locked' ? 'Screens: moving with you' : chasing ? 'Screens: swinging round' : 'Screens: holding still'}`;
    },
    update({ dt, camera, active }) {
      const live = active && step > 0, narrow = camera.aspect < 1;
      inv.copy(group.matrixWorld).invert(); eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv); camera.getWorldDirection(dir).transformDirection(inv);
      headYaw = Math.atan2(-dir.x, -dir.z); headPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));

      // Where the screens belong
      const locked = live && mode === 'locked', follow = live && mode === 'follow'; let size = 1;
      if (locked) {
        lockTime += dt; size = 0.3; const k = lockTime > 0.5 ? 1 : 1 - Math.exp(-12 * dt);
        rig.position.lerp(eye, k); yaw += wrap(headYaw - yaw) * k; rig.rotation.x += (headPitch - rig.rotation.x) * k;
      } else {
        const err = wrap(headYaw - yaw);
        if (follow) { if (Math.abs(err) > DEAD) chasing = true; else if (Math.abs(err) < 0.6 * DEG) chasing = false; if (chasing) yaw += err * (1 - Math.exp(-2.4 * dt)); rig.position.lerp(v.set(eye.x, EYE, eye.z), 1 - Math.exp(-3 * dt)); }
        else { chasing = false; yaw += wrap(-yaw) * (1 - Math.exp(-4 * dt)); rig.position.lerp(REST, 1 - Math.exp(-4 * dt)); }
        rig.rotation.x = damp(rig.rotation.x, 0, 5, dt);
      }
      yaw = wrap(yaw); rig.rotation.y = yaw;
      // Shrinking about the eye looks the same but keeps the screens clear of the ground.
      rig.scale.setScalar(damp(rig.scale.x, size, 9, dt)); off = damp(off, locked ? 0.1 : step === 3 ? 0.8 : UP, 6, dt); lift.position.y = off;
      pin = damp(pin, !locked && !follow ? 1 : 0, 7, dt); poles.forEach((p) => { show(p, pin > 0.05); p.position.y = -EYE - off; p.scale.y = Math.max(0.01, pin); });

      dialIn = damp(dialIn, follow ? 1 : 0, 7, dt); show(dial, dialIn > 0.05); show(needle, dialIn > 0.05);
      dial.position.set(rig.position.x, 0, rig.position.z); dial.rotation.y = yaw; dial.scale.set(dialIn, 1, dialIn); needle.position.set(eye.x, 0, eye.z); needle.rotation.y = headYaw; needle.scale.set(dialIn, 1, dialIn);

      phoneIn = damp(phoneIn, step === 3 ? 1 : 0, 6, dt); const on = phoneIn > 0.03; show(phone, on); show(beam, on);
      if (!on) { show(spot, false); return; }
      hitName = ''; group.updateWorldMatrix(true, true);
      if (live) {
        ray.set(v.setFromMatrixPosition(camera.matrixWorld), camera.getWorldDirection(aim)); const hit = ray.intersectObjects(panels, false)[0];
        if (hit) { target.copy(hit.point).applyMatrix4(inv); const i = panels.indexOf(hit.object as Panel); hitName = `Mac screen ${i + 1}`; spot.position.copy(target); hit.object.getWorldQuaternion(spot.quaternion).premultiply(group.getWorldQuaternion(q).invert()); }
        else target.copy(eye).addScaledVector(dir, 9);
      }
      show(spot, hitName !== '');
      phone.position.set(narrow ? 1.35 : 2.5, narrow ? 1.05 : 1.15, narrow ? -17.4 : -17); aim.copy(target).sub(phone.position).normalize();
      const y = aim.multiplyScalar(0.3).addScaledVector(up, 0.87).normalize(); zAxis.copy(eye).sub(phone.position); zAxis.addScaledVector(y, -zAxis.dot(y)).normalize(); xAxis.crossVectors(y, zAxis);
      phone.quaternion.setFromRotationMatrix(basis.makeBasis(xAxis, y, zAxis)); phone.scale.setScalar(ease(phoneIn) * (narrow ? 0.7 : 1));
      from.set(0, 1.22, 0).applyQuaternion(phone.quaternion).multiplyScalar(phone.scale.x).add(phone.position);
      const len = from.distanceTo(target); beam.position.lerpVectors(from, target, 0.5); beam.scale.set(1, len, 1); beam.quaternion.setFromUnitVectors(up, v.copy(target).sub(from).normalize());
    },
  };
}
