import * as THREE from 'three';
import { C, box, clickable, damp, ease, mat, ownMat, panel, rr, text, type Exhibit, type Panel } from '../kit';

type Goal = 'career' | 'health' | 'learning';
const GOALS: { id: Goal; name: string; want: string[]; colour: string }[] = [
  { id: 'career', name: 'Career', want: ['Lead', 'a team'], colour: '#23629c' },
  { id: 'health', name: 'Health', want: ['Run', 'a 10K'], colour: '#b8452f' },
  { id: 'learning', name: 'Learning', want: ['Learn', 'Spanish'], colour: '#6b4aa0' },
];
interface Message { time: string; from: string; subject: string; score: Record<Goal, number>; avoid?: boolean; why?: { match: string; sure: string; next: string[] } }
/** Hand-written sample inbox, newest first. */
const INBOX: Message[] = [
  { time: '9:42', from: 'SuperSale', subject: '48 hours only: 30% off', score: { career: 3, health: 4, learning: 2 } },
  { time: '9:38', from: 'Maya', subject: 'Can you lead Friday’s review?', score: { career: 92, health: 6, learning: 35 }, why: { match: 'Career: lead a team', sure: 'High', next: ['Reply yes and ask', 'for the agenda'] } },
  { time: '9:31', from: 'CloudPitch', subject: 'Quick call about our offer?', score: { career: 0, health: 0, learning: 0 }, avoid: true },
  { time: '9:20', from: 'Run club', subject: 'Your 10K plan, week 3', score: { career: 5, health: 95, learning: 12 }, why: { match: 'Health: run a 10K', sure: 'High', next: ['Put the three runs', 'in the calendar'] } },
  { time: '9:05', from: 'Team chat', subject: 'Lunch options today', score: { career: 14, health: 11, learning: 5 } },
  { time: '8:50', from: 'Lingua Club', subject: 'Spanish meetup, Thursday', score: { career: 18, health: 8, learning: 96 }, why: { match: 'Learning: learn Spanish', sure: 'High', next: ['Save a seat', 'for Thursday'] } },
  { time: '8:34', from: 'Clinic', subject: 'Book your yearly check-up', score: { career: 2, health: 78, learning: 3 } },
  { time: '8:10', from: 'Priya', subject: 'Notes for your lead role', score: { career: 84, health: 5, learning: 44 } },
  { time: '7:55', from: 'Library', subject: 'Spanish audiobook is ready', score: { career: 10, health: 4, learning: 88 } },
];
const N = INBOX.length, WALL = { x: 0.8, z: -17 }, PITCH = 0.53, LOW = 0.52, CW = 5, CH = 0.47;

export default function build(): Exhibit {
  const group = new THREE.Group();
  let step = 0, goal: Goal = 'career', clock = 0, lift = 0, show = 0, sorted = false;
  const now = () => GOALS.find((g) => g.id === goal)!;

  // What you said
  const said = panel(6.3, 1.5, 150, (g, w, h) => {
    rr(g, 4, 4, w - 8, h - 50, 40, '#ffffff', C.ink, 5); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 40, h - 50); g.lineTo(w / 2, h - 6); g.lineTo(w / 2 + 40, h - 50); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2 - 40, h - 47); g.lineTo(w / 2, h - 6); g.lineTo(w / 2 + 40, h - 47); g.stroke();
    text(g, '“I want to lead a team, run a 10K and', w / 2, 74, 47, C.ink, 700, 'center'); text(g, 'learn Spanish. No more sales calls.”', w / 2, 134, 47, C.ink, 700, 'center');
  }, { transparent: true }); said.position.set(0, 4.55, -16.2); group.add(said);

  // Goals as pillars, and the one thing to avoid
  const HIGH = 3.1, pillars = [...GOALS, null].map((g, i) => {
    const p = new THREE.Group(), h = g ? HIGH : 2.1, m = ownMat(g ? g.colour : '#c3ccc9');
    const face = panel(1.42, h - 0.1, 170, (c, w, H) => {
      if (g) { text(c, g.name, w / 2, 62, 46, '#ffffff', 700, 'center'); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(30, 84, w - 60, 4); g.want.forEach((s, k) => text(c, s, w / 2, 172 + k * 62, 56, '#ffffff', 800, 'center')); }
      else { text(c, 'Avoid', w / 2, 62, 46, C.ink, 700, 'center'); c.fillStyle = 'rgba(27,36,64,.35)'; c.fillRect(30, 84, w - 60, 4); text(c, 'Sales', w / 2, 172, 56, '#5a6573', 800, 'center'); text(c, 'calls', w / 2, 234, 56, '#5a6573', 800, 'center'); c.strokeStyle = '#d0342c'; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(34, 250); c.lineTo(w - 34, 130); c.stroke(); }
      void H;
    }, { transparent: true });
    face.position.set(0, h / 2, 0.41); p.add(box(1.5, h, 0.8, m, [0, h / 2, 0], 0.07), face, box(1.62, 0.14, 0.95, mat(C.model), [0, 0.07, 0], 0.04));
    if (g) clickable(p, g.id); group.add(p); return { p, g, i, rise: 0 };
  });

  // The inbox wall
  const wall = new THREE.Group(); wall.position.set(WALL.x, -7, WALL.z); wall.rotation.x = -0.05; group.add(wall);
  const TOP = LOW + (N - 1) * PITCH;
  wall.add(box(CW + 0.5, TOP + 1.05, 0.16, mat('#cfd9d5'), [0, (TOP + 1.05) / 2 + 0.05, -0.16], 0.06));
  const head = panel(CW + 0.1, 0.56, 170, (g, w, h) => {
    if (sorted) { rr(g, 0, 0, w, h, 14, now().colour); text(g, `Best for ${now().name} first`, 22, h * 0.67, 44, '#fff', 800); } else { rr(g, 0, 0, w, h, 14, C.ink); text(g, 'Newest first', 22, h * 0.67, 44, '#fff', 800); }
    text(g, 'Sample inbox', w - 22, h * 0.66, 32, 'rgba(255,255,255,.85)', 600, 'right');
  }, { transparent: true }); head.position.set(0, TOP + 0.62, 0.02); wall.add(head);

  const cards = INBOX.map((m, i) => {
    const c = new THREE.Group();
    const face: Panel = panel(CW, CH, 180, (g, w, h) => {
      const on = sorted, s = m.score[goal], dim = on && (m.avoid || s < 20);
      text(g, m.from, 20, h * 0.65, 35, dim ? '#75808b' : C.ink, 800); text(g, m.subject, 238, h * 0.65, 31, dim ? '#75808b' : '#36415a', 600);
      if (!on) text(g, m.time, w - 20, h * 0.65, 31, '#5b6880', 600, 'right');
      else if (m.avoid) { rr(g, w - 124, 18, 106, h - 36, 10, '#f2d9d6'); text(g, 'Avoid', w - 71, h * 0.64, 30, '#a3261f', 700, 'center'); }
      else { const bw = 156, x = w - bw - 74; rr(g, x, h / 2 - 12, bw, 24, 12, '#dfe6e3'); rr(g, x, h / 2 - 12, Math.max(20, (bw * s) / 100), 24, 12, dim ? '#9fabaa' : now().colour); text(g, String(s), w - 18, h * 0.66, 36, dim ? '#75808b' : C.ink, 800, 'right'); }
    }, { transparent: true });
    face.position.z = 0.052; c.add(box(CW, CH, 0.1, mat('#ffffff'), [0, 0, 0], 0.04), face); wall.add(c);
    return { m, i, c, face, y: TOP, land: 0 };
  });

  // Why the top one is first
  const why = new THREE.Group(); group.add(why);
  const board = panel(3.5, 3.05, 180, (g, w, h) => {
    const top = [...INBOX].sort((a, b) => b.score[goal] - a.score[goal])[0], r = top.why!, G = now();
    rr(g, 0, 0, w, h, 16, '#ffffff'); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 16); g.clip(); g.fillStyle = G.colour; g.fillRect(0, 0, w, 138); g.restore();
    text(g, top.from, 28, 58, 46, '#fff', 800); text(g, top.subject, 28, 108, 34, '#fff', 600); text(g, String(top.score[goal]), w - 26, 88, 74, '#fff', 800, 'right');
    const row = (y: number, k: string, lines: string[]) => { text(g, k, 28, y, 29, '#5b6880', 600); lines.forEach((s, i) => text(g, s, 28, y + 46 + i * 46, 41, C.ink, 700)); };
    row(186, 'Matches', [r.match]); row(286, 'Confidence', [r.sure]); row(386, 'Next action', r.next);
    [0, 1, 2].forEach((k) => rr(g, 150 + k * 54, 304, 44, 24, 8, G.colour));
  }, { transparent: true }); board.position.z = 0.075; why.add(box(3.56, 3.11, 0.13, mat('#ffffff'), [0, 0, 0], 0.09), board);
  const stem = box(0.12, 1.5, 0.1, mat(C.ink), [2.95, 0.75, -14.75]); group.add(stem);

  const order = () => (sorted ? [...cards].sort((a, b) => b.m.score[goal] - a.m.score[goal] || a.i - b.i) : cards);
  const redraw = () => { cards.forEach((c) => c.face.redraw()); head.redraw(); board.redraw(); };
  const from = new THREE.Vector3(), to = new THREE.Vector3(), tint = new THREE.Color();
  return {
    group,
    solid: [[-0.9, WALL.z, 1], [0.8, WALL.z, 1], [2.5, WALL.z, 1], [2.95, -14.7, 0.8], [5, -16.5, 0.8], [6.2, -16.5, 0.8], [7.4, -16.5, 0.8]],
    step(i) { if (i === 1 && step !== 1) { cards.forEach((c) => { c.land = 0; c.y = TOP; }); lift = Math.min(lift, 0.4); } if (i === 0 && step !== 0) pillars.forEach((p) => { p.rise = 0; }); step = i; clock = 0; sorted = i >= 2; redraw(); },
    control(id) { goal = id as Goal; if (step < 2) { step = 2; sorted = true; } redraw(); },
    on: () => (step >= 2 ? [goal] : []),
    status: () => (step === 2 ? `Top message for ${now().name}: ${order()[0].m.from}, ${order()[0].m.score[goal]} of 100` : ''),
    update({ dt, still }) {
      clock += dt;
      said.visible = step === 0; said.scale.setScalar(Math.max(0.01, ease(clock * 2.6)));
      // Pillars: centre stage first, then parked beside the wall
      for (const q of pillars) {
        if (step === 0) q.rise = damp(q.rise, clock > 0.9 + q.i * 0.35 ? 1 : 0, 5, dt); else q.rise = 1;
        const picked = sorted && q.g?.id === goal, s = step === 0 ? 0.95 : picked ? 0.76 : 0.66;
        const x = step === 0 ? -2.4 + q.i * 1.6 : 4.6 + q.i * 1.13, z = step === 0 ? -16.2 : picked ? -16.25 : -16.6;
        q.p.position.x = damp(q.p.position.x, x, 6, dt); q.p.position.z = damp(q.p.position.z || z, z, 6, dt); const k = damp(q.p.scale.x, s, 6, dt); q.p.scale.set(k, Math.max(0.01, k * q.rise), k); q.p.visible = q.rise > 0.01;
        const m = (q.p.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial; m.color.lerp(tint.set(q.g ? (sorted && !picked ? '#8d99a0' : q.g.colour) : '#c3ccc9'), 1 - Math.exp(-8 * dt));
      }
      lift = damp(lift, step >= 1 ? 1 : 0, 5, dt); wall.position.y = -7 * (1 - lift); wall.visible = lift > 0.02;
      // Messages land one after another, each pushing the older ones down
      const landed = step === 1 ? cards.filter((c) => clock > 0.7 + (N - 1 - c.i) * 0.24 || still).length : N, list = order();
      list.forEach((c, place) => {
        const arrived = step !== 1 || c.i >= N - landed, slot = step === 1 ? c.i - (N - landed) : place;
        c.land = arrived ? Math.min(1, c.land + dt * 2.6) : 0; const u = ease(c.land), want = TOP - Math.max(0, slot) * PITCH, old = c.y;
        c.y = arrived ? damp(c.y, want, 5.5, dt) : TOP; const gap = want - old, up = gap > 0.05 ? Math.min(0.75, gap * 0.35) : 0;
        const front = step === 3 && place === 0; c.c.visible = arrived && !(front && show > 0.05); c.c.position.set((1 - u) * 4.5, c.y + 0, 0.02 + damp(c.c.position.z - 0.02, up, 10, dt) + (1 - u) * 0.5); c.c.rotation.y = (1 - u) * -0.5;
      });
      // The top card steps out of the wall
      show = damp(show, step === 3 && clock > 0.5 ? 1 : 0, 4.5, dt); const v = ease(show); why.visible = v > 0.02; stem.visible = v > 0.9;
      from.set(WALL.x, TOP, WALL.z + 0.3); to.set(2.95, 2.75, -14.6); why.position.lerpVectors(from, to, v); why.scale.setScalar(Math.max(0.01, 0.3 + 0.7 * v)); why.rotation.y = 0.12 * v;
    },
  };
}
