import * as THREE from 'three';
import { LOTS } from '../content';
import { C, box, clamp, clickable, cyl, damp, ease, mat, ownMat, panel, rr, text, type Exhibit } from '../kit';

const RED = '#d0342c', AMBER = '#eea21a', FULL = '#2e9a6a', FROZEN = '#9aa7a8';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Sample week: percent used each day, starting Monday morning at 72%. */
const START = 72, USE = [14, 18, 12, 21, 16, 24, 10], ADD = 30, PIN_DAY = 1;
const NONE = [0, 0, 0, 0, 0, 0, 0];
const PLANS: Record<string, { name: string; add: number[] }> = {
  'snap-a': { name: 'One long charge', add: [0, 0, 60, 0, 0, 0, 0] },
  'snap-b': { name: 'Three short ones', add: [0, 0, 20, 0, 20, 0, 20] },
};
/** Charge left at the end of each day. A pinned day takes the car's real number and restarts the sum. */
function week(add: number[], pin: number | null): number[] {
  let left = START;
  return USE.map((use, i) => (left = pin !== null && i === PIN_DAY ? pin : clamp(left + add[i] - use, 0, 100)));
}

const TALL = 4.3, BASE = 1.05, GAP = 1.7, MID = 2.15, Z = -18;
const STEPS = LOTS.find((l) => l.id === 'soc')!.steps;
export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, clock = 0, pin: number | null = null, pinned = 50, add = [...NONE], plan = 'snap-a', first = true, waiting = false;

  const plinth = box(GAP * 7 + 0.3, BASE, 2.3, mat('#ffffff'), [MID, BASE / 2, Z], 0.06); group.add(plinth);
  const glass = mat('#cfe6ec', { transparent: true, opacity: 0.22, roughness: 0.2, depthWrite: false }), cap = mat('#5b6880'), ink = mat(C.ink), wire = mat('#27324f');
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.26, TALL, 1.26)), edge = new THREE.LineBasicMaterial({ color: '#6f8795' });
  const days = DAYS.map((day, i) => {
    const g = new THREE.Group(); group.add(g);
    const body = new THREE.Group(); body.position.y = BASE; g.add(body);
    const m = ownMat(FULL), fill = box(1.08, 1, 1.08, m, [0, 0, 0]); fill.receiveShadow = false;
    const shell = box(1.26, TALL, 1.26, glass, [0, TALL / 2 + 0.06, 0], 0.08); shell.castShadow = false; shell.renderOrder = 2;
    const frame = new THREE.LineSegments(edges, edge); frame.position.copy(shell.position);
    body.add(fill, shell, frame, box(1.34, 0.1, 1.34, cap, [0, 0.05, 0], 0.03), box(1.34, 0.1, 1.34, cap, [0, TALL + 0.1, 0], 0.03), box(0.5, 0.18, 0.5, cap, [0, TALL + 0.22, 0], 0.03));
    let now = 0, frozen = false;
    const label = panel(1.7, 0.78, 170, (c, w, h) => {
      const empty = now <= 0; rr(c, 4, 4, w - 8, h - 8, 22, empty ? RED : '#ffffff', empty ? undefined : frozen ? '#c6d0cf' : now < 20 ? AMBER : undefined, 8);
      text(c, empty ? 'Empty' : `${Math.round(now)}%`, w / 2, h * 0.71, empty ? 76 : 92, empty ? '#fff' : frozen ? '#7c898c' : C.ink, 800, 'center');
    }, { transparent: true });
    const name = panel(1.7, 0.9, 180, (c, w, h) => { text(c, day, w / 2, h * 0.47, 78, C.ink, 800, 'center'); text(c, `uses ${USE[i]}%`, w / 2, h * 0.86, 42, C.ink, 600, 'center'); }, { transparent: true });
    g.add(label, name);

    // Charger: a post beside the column with a cable plugged into its base
    const charger = new THREE.Group(); g.add(charger);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.62, 1.05, 0], [0.42, 0.35, 0.25], [0.12, 0.3, 0.2], [0, 0.72, -0.24], [0, 0.95, -0.62]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 24, 0.06, 8), wire); cable.castShadow = true;
    const plus = panel(0.86, 0.5, 170, (c, w, h) => { rr(c, 0, 0, w, h, 16, FULL); text(c, `+${add[i] || ADD}%`, w / 2, h * 0.7, 48, '#fff', 800, 'center'); }, { transparent: true }); plus.position.set(0.66, 1.1, 0.24);
    if (i >= 2) charger.add(box(0.62, 1.5, 0.4, ink, [0.66, 0.75, 0], 0.08), cable, box(0.26, 0.26, 0.3, wire, [0, 0.98, -0.7], 0.05), plus);
    charger.position.set(0, BASE, 1.36);
    return { g, body, fill, m, label, name, charger, plus, level: 0, plug: 0, set(v: number, f: boolean) { if (v !== now || f !== frozen) { now = v; frozen = f; label.redraw(); } }, get now() { return now; } };
  });

  // The pin
  const tack = new THREE.Group(), red = mat(RED); group.add(tack);
  const spike = cyl(0.03, 0.03, 0.5, mat('#e8eeec'), [0, 0, 0.1], 10); spike.rotation.x = Math.PI / 2;
  const neck = cyl(0.13, 0.2, 0.34, red, [0, 0, 0.42]), head = cyl(0.3, 0.3, 0.12, red, [0, 0, 0.62]); neck.rotation.x = head.rotation.x = Math.PI / 2; tack.add(spike, neck, head);
  const flag = panel(1.5, 0.5, 170, (c, w, h) => { rr(c, 0, 0, w, h, 16, RED); text(c, 'Real charge', w / 2, h * 0.67, 42, '#fff', 700, 'center'); }, { transparent: true }); flag.position.set(0, -0.62, 0.36); tack.add(flag);

  const apply = () => { const v = week(add, pin); days.forEach((d, i) => { d.set(v[i], pin !== null && i < PIN_DAY); d.plus.redraw(); }); };
  const clicks = (on: boolean) => days.forEach((d, i) => { if (i >= 2 && i <= 5) { if (on) clickable(d.g, `d${i}`); else d.g.traverse((o) => { delete o.userData.control; }); } });
  const lowest = () => { const v = days.map((d) => d.now), low = Math.min(...v); return { low, day: NAMES[v.indexOf(low)] }; };
  apply();
  const goal = new THREE.Color();
  let pinIn = 0;
  return {
    group,
    solid: [-3, -2, -1, 0, 1, 2, 3].map((k): [number, number, number] => [MID + k * GAP, Z, 1.6]),
    step(i) {
      step = i; clock = 0; pin = i === 0 ? null : i === 3 ? 50 : pinned; // saved plans keep the charge they were saved with
      waiting = i === 2;
      add = i === 3 ? [...PLANS[plan].add] : [...NONE]; clicks(i === 2); apply();
    },
    control(id) {
      if (id.startsWith('pin-')) { pinned = pin = Number(id.slice(4)); step = 1; }
      else if (PLANS[id]) { plan = id; pin = 50; add = [...PLANS[id].add]; step = 3; }
      else if (/^d[2-5]$/.test(id) && step === 2) { waiting = false; const d = Number(id[1]); add[d] = add[d] ? 0 : ADD; }
      apply();
    },
    on: () => (step === 1 ? [`pin-${pinned}`] : step === 2 ? add.flatMap((a, i) => (a ? [`d${i}`] : [])) : step === 3 ? [plan] : []),
    status() {
      const { low, day } = lowest();
      const end = low <= 0 ? `runs out on ${day}` : `lowest is ${low}% on ${day}`;
      if (step === 0) return `Sample week: ${end}`;
      if (step === 1) return `From ${pinned}% on Tuesday: ${end}`;
      if (step === 2) { const n = add.filter(Boolean).length; return `${n || 'No'} session${n === 1 ? '' : 's'}: ${end}`; }
      return `${PLANS[plan].name}: ${end}`;
    },
    update({ dt, camera }) {
      const phone = camera.aspect < 0.8; clock += dt;
      // One session goes in by itself, so the effect shows before anyone presses a button.
      if (waiting && clock > 1.3) { waiting = false; add[3] = ADD; apply(); }
      // On a narrow screen the whole week shrinks to fit in front of the stop.
      const k = phone ? ((STEPS[step].at[1] - Z - 1) * 0.35) / (GAP * 3.4) : 1, mid = phone ? STEPS[step].look[0] : MID, tall = phone ? 0.82 : 1;
      const u = first ? 1 : 1 - Math.exp(-6 * dt); first = false;
      plinth.scale.x = THREE.MathUtils.lerp(plinth.scale.x, k, u); plinth.position.x = THREE.MathUtils.lerp(plinth.position.x, mid, u);
      const s = plinth.scale.x, x0 = plinth.position.x, half = s;
      days.forEach((d, i) => {
        d.level = damp(d.level, d.now, 4.5, dt); d.plug = damp(d.plug, add[i] ? 1 : 0, 7, dt);
        d.g.position.set(x0 + (i - 3) * GAP * s, 0, Z); d.body.scale.set(half, tall, half);
        const h = Math.max(0.012, (d.level / 100) * TALL); d.fill.scale.y = h; d.fill.position.y = 0.1 + h / 2;
        goal.set(pin !== null && i < PIN_DAY ? FROZEN : d.level < 1.5 ? RED : d.level < 20 ? AMBER : FULL); d.m.color.lerp(goal, 1 - Math.exp(-8 * dt));
        d.label.position.set(0, BASE + (TALL + 0.32) * tall + 0.45 * half, 0.1); d.label.scale.setScalar(half); d.name.position.set(0, BASE * 0.5, 1.16); d.name.scale.setScalar(phone ? half * 1.12 : 1);
        d.charger.visible = d.plug > 0.02; d.charger.scale.setScalar(Math.max(0.01, ease(d.plug)) * half); d.charger.position.z = 0.66 * half + 0.7 * half;
      });
      pinIn = damp(pinIn, pin !== null ? 1 : 0, 6, dt); tack.visible = pinIn > 0.02;
      const at = days[PIN_DAY]; tack.position.set(at.g.position.x, BASE + (0.1 + (at.level / 100) * TALL) * tall, Z + 0.63 * half + (1 - pinIn) * 2.5); tack.scale.setScalar(half);
    },
  };
}
