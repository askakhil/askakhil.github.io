import '@fontsource-variable/overpass';
import './style.css';
import * as THREE from 'three';
import { LOTS, PERSON } from './content';
import { C, box, clamp, damp, ease, mat, redrawAll, type Exhibit, type Frame } from './kit';
import { buildPage } from './page';
import { END_Z, FRONT, LOT_D, LOT_W, buildWorld, place, type Placed } from './world';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view'), titleEl = $('title'), card = $('card'), tools = $('tools'), labels = $('labels'), page = $('page');
const params = new URLSearchParams(location.search);
const capture = params.has('capture');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };

interface Stop { lot: number; step: number; pos: THREE.Vector3; look: THREE.Vector3; title: string; body: string }
const EYE = 1.7;
type Mode = 'map' | 'raise' | 'walk' | 'page';

function start3d(): void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: capture });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.sky);
  const fog = new THREE.Fog(C.sky, 60, 190);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  scene.add(new THREE.HemisphereLight('#f6fafc', '#b7c6c1', 2.15));
  const sun = new THREE.DirectionalLight('#fff1da', 1.75); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  // A soft light from behind the visitor keeps both sides of the street readable.
  const fill = new THREE.DirectionalLight('#ffffff', 0.75);
  scene.add(sun, sun.target, fill, fill.target);
  const sunSpan = (s: number) => { const c = sun.shadow.camera; if (c.right === s) return; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 320; c.updateProjectionMatrix(); };

  // Exhibits are found by file name, so each lot is its own file.
  const files = import.meta.glob<{ default: () => Exhibit }>('./exhibits/*.ts', { eager: true });
  const placed = buildWorld(scene);
  const exhibits = placed.map((p): Exhibit => {
    const f = files[`./exhibits/${p.lot.id}.ts`];
    const ex: Exhibit = f ? f.default() : { group: new THREE.Group().add(box(4, 3, 4, mat(p.lot.colour), [0, 1.5, -18], 0.1)), solid: [], step() {} };
    p.rise.add(ex.group); ex.step(0); return ex;
  });
  const risers: THREE.Object3D[] = scene.children.filter((o) => o.name === 'rise' || o.name === 'trees');
  scene.updateMatrixWorld(true);

  // ---- stops -------------------------------------------------------------
  const toWorld = (p: Placed, x: number, y: number, z: number) => p.frame.localToWorld(new THREE.Vector3(x, y, z));
  const stops: Stop[] = [{ lot: -1, step: 0, pos: new THREE.Vector3(0.4, EYE, 14), look: new THREE.Vector3(-0.6, 1.9, -20), title: 'Follow a painted line', body: 'Each line on the road leads to one app. Press Next to be walked round, or explore: drag to look, ' + (matchMedia('(pointer: coarse)').matches ? 'and tap the ground to walk there.' : 'click the ground to walk there, or use the arrow keys.') }];
  placed.forEach((p) => p.lot.steps.forEach((s, step) => stops.push({ lot: p.index, step, pos: toWorld(p, s.at[0], EYE, s.at[1]), look: toWorld(p, ...s.look), title: s.title, body: s.body })));
  stops.push({ lot: -2, step: 0, pos: new THREE.Vector3(0, EYE, END_Z + 9), look: new THREE.Vector3(0, 2.6, END_Z - 3), title: 'That’s the whole street', body: 'The code for the public apps is on GitHub. Go back to the map to visit a lot again.' });

  // ---- state -------------------------------------------------------------
  let filming = false, shift = 0, mode: Mode = 'map', stop = 0, height = 0, yaw = 0, pitch = 0, now = 0;
  const at = stops[0].pos.clone();
  let glide: { curve: THREE.Curve<THREE.Vector3>; len: number; t: number; dur: number; from: THREE.Quaternion; look: THREE.Vector3 | null } | null = null;
  let raise: { t: number; dur: number; from: THREE.Vector3; look: THREE.Vector3; to: number } | null = null;
  const keys = new Set<string>();

  const aim = (from: THREE.Vector3, to: THREE.Vector3) => { const d = to.clone().sub(from); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  const quat = (y: number, p: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, 0, 'YXZ'));
  // Two lots are wider than a phone screen, so visitors stand further back there.
  const BACK: Record<string, number> = { soc: 6, msonic: 4.6, spar: 1.6, cadastra: 3 };
  const stand = (s: Stop) => {
    const back = (s.lot >= 0 ? BACK[LOTS[s.lot].id] ?? 0 : 0) * clamp((1.05 - innerWidth / innerHeight) / 0.45, 0, 1); if (!back) return s.pos.clone();
    const d = s.pos.clone().sub(s.look).setY(0).normalize(); return s.pos.clone().addScaledVector(d, back);
  };
  const readAngles = () => { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); yaw = e.y; pitch = e.x; };

  // ---- map view ----------------------------------------------------------
  const MAP_FOV = 26;
  function mapPose(): { pos: THREE.Vector3; q: THREE.Quaternion; yaw: number } {
    const w = innerWidth, h = innerHeight, wide = w > h * 1.05;
    const long = 28 - (END_Z - 16), across = (FRONT + LOT_D + 3) * 2;
    const strip = Math.min(titleEl.offsetHeight || h * 0.3, h * 0.55) + 18, room = h - strip - 14;
    const perPx = wide ? Math.max(long / w, across / room) : Math.max(across / w, long / room);
    const dist = (perPx * h) / 2 / Math.tan((MAP_FOV * Math.PI) / 360);
    const shift = ((strip - 14) / 2) * perPx, mid = (28 + END_Z - 16) / 2;
    const pos = wide ? new THREE.Vector3(shift, dist, mid) : new THREE.Vector3(0, dist, mid + shift);
    const m = new THREE.Matrix4().lookAt(pos, new THREE.Vector3(pos.x, 0, pos.z), wide ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, -1));
    return { pos, q: new THREE.Quaternion().setFromRotationMatrix(m), yaw: wide ? Math.PI / 2 : 0 };
  }
  LOTS.forEach((lot, i) => {
    const b = el(`<button type="button" style="--lot:${lot.colour};--on:${lot.on}"><i>${i + 1}</i><span>${lot.name}</span></button>`);
    b.addEventListener('click', () => enter(stops.findIndex((s) => s.lot === i))); labels.append(b);
  });
  function placeLabels(): void {
    const px = (i: number) => (toWorld(placed[i], 0, 0, 0).project(camera).x / 2) * innerWidth, tight = Math.abs(px(2) - px(0)) < 190;
    placed.forEach((p, i) => {
      const tall = innerWidth <= innerHeight * 1.05, v = toWorld(p, 0, 0, tall ? -5 : -LOT_D / 2).project(camera), b = labels.children[i] as HTMLElement;
      // Upright maps have two narrow columns, so each label grows outwards from the street.
      b.style.transform = `translate(${tall ? (p.side < 0 ? '-100%' : '0%') : '-50%'},-50%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight + (tight && !tall && Math.floor(i / 2) % 2 ? -Math.sign(v.y) * 46 : 0)}px)`;
    });
  }

  // ---- moving ------------------------------------------------------------
  const lotAt = (v: THREE.Vector3): number => {
    if (Math.abs(v.x) < FRONT) return -1;
    return LOTS.findIndex((_, i) => { const { side, z } = place(i); return Math.sign(v.x) === side && Math.abs(v.z - z) < LOT_W / 2; });
  };
  function route(to: THREE.Vector3): THREE.Curve<THREE.Vector3> {
    const a = lotAt(at), b = lotAt(to), pts = [at.clone()];
    const kerb = (i: number) => { const p = place(i); return new THREE.Vector3(p.side * (FRONT - 2.2), EYE, p.z); };
    if (a !== b) {
      if (a >= 0) pts.push(kerb(a));
      if (a >= 0 && b >= 0 && place(a).z !== place(b).z) pts.push(new THREE.Vector3(0, EYE, place(a).z + (place(b).z - place(a).z) * 0.4));
      if (b >= 0) pts.push(kerb(b));
    }
    pts.push(to.clone());
    return pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  }
  function glideTo(to: THREE.Vector3, look: THREE.Vector3 | null): void {
    const curve = route(to), len = curve.getLength();
    if (calm.matches && look) { at.copy(to); const a = aim(at, look); yaw = a.yaw; pitch = a.pitch; glide = null; return; }
    glide = { curve, len, t: 0, dur: clamp(len / (look ? 8.5 : 6), 0.9, 6.5), from: quat(yaw, pitch), look };
  }
  function show(i: number, move = true): void {
    stop = clamp(i, 0, stops.length - 1); const s = stops[stop];
    if (s.lot >= 0) exhibits[s.lot].step(s.step);
    if (move) glideTo(stand(s), s.look);
    drawCard();
    const hash = s.lot >= 0 ? `#${LOTS[s.lot].id}/${s.step + 1}` : s.lot === -2 ? '#end' : '#street';
    if (!capture) history.replaceState(null, '', hash);
  }
  function enter(i: number): void {
    if (mode === 'walk') { show(i); return; }
    const s = stops[(stop = Math.max(0, i))]; at.copy(stand(s)); const a = aim(at, s.look); yaw = a.yaw; pitch = a.pitch;
    raise = { t: 0, dur: calm.matches || (capture && !filming) ? 0.01 : 3.4, from: camera.position.clone(), look: s.look, to: 1 };
    setMode('raise'); show(stop, false); glide = null;
  }
  function toMap(): void {
    glide = null; readAngles(); raise = { t: 0, dur: calm.matches ? 0.01 : 2.2, from: camera.position.clone(), look: new THREE.Vector3(0, 0, -12).applyQuaternion(quat(yaw, 0)).add(at), to: 0 };
    setMode('raise'); if (!capture) history.replaceState(null, '', location.pathname + location.search);
  }
  function setMode(m: Mode): void {
    mode = m; document.body.dataset.mode = m;
    titleEl.hidden = m !== 'map'; labels.hidden = m !== 'map'; card.hidden = m !== 'walk'; tools.hidden = m !== 'walk';
    page.hidden = m !== 'page'; canvas.hidden = m === 'page';
    if (m === 'page') scrollTo(0, 0);
  }

  // ---- interface ---------------------------------------------------------
  titleEl.append(el(`<div class="who"><h1>${PERSON.name}</h1><p>${PERSON.intro}</p></div>`), el(`<div class="go"><button type="button" class="main" id="start">Start walking</button><button type="button" id="read">Read it as a page</button><a href="${PERSON.github}">GitHub</a></div>`));
  $('start').addEventListener('click', () => enter(0)); $('read').addEventListener('click', () => setMode('page'));
  tools.append(el('<button type="button" id="map">Map</button>'), el('<button type="button" id="read2">Read as a page</button>'));
  $('map').addEventListener('click', toMap); $('read2').addEventListener('click', () => setMode('page'));
  buildPage(page, (id) => { setMode('map'); enter(stops.findIndex((s) => s.lot === LOTS.findIndex((l) => l.id === id))); }, () => setMode(height > 0.5 ? 'walk' : 'map'));

  function drawCard(): void {
    const s = stops[stop], lot = s.lot >= 0 ? LOTS[s.lot] : null, focus = (document.activeElement as HTMLElement | null)?.dataset?.nav;
    card.style.setProperty('--lot', lot?.colour ?? C.ink); card.style.setProperty('--on', lot?.on ?? '#fff');
    const last = lot && s.step === lot.steps.length - 1;
    card.innerHTML = `
      ${lot ? `<div class="lot"><b>${lot.name}</b><span>Stop ${s.step + 1} of ${lot.steps.length}</span></div>` : ''}
      <div class="body"><h2>${s.title}</h2><p>${s.body}</p>
      ${lot?.steps[s.step].controls ? `<div class="try">${lot.steps[s.step].controls!.map((c) => `<button type="button" data-control="${c.id}" aria-pressed="false">${c.label}</button>`).join('')}</div>` : ''}
      <output></output>
      ${last ? `<p class="status">${lot.status}</p>` : ''}
      ${last && lot.links.length ? `<p class="links">${lot.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('')}</p>` : ''}
      ${s.lot === -2 ? `<p class="links"><a href="${PERSON.github}" target="_blank" rel="noopener">GitHub profile</a></p>` : ''}</div>
      <div class="nav"><button type="button" data-nav="back" ${stop === 0 ? 'disabled' : ''}>Back</button>${s.lot === -2 ? '<button type="button" class="main" data-nav="map">Back to the map</button>' : `<button type="button" class="main" data-nav="next">${last ? (stops[stop + 1].lot >= 0 ? `Next: ${LOTS[stops[stop + 1].lot].name}` : 'Finish') : 'Next'}</button>`}</div>`;
    if (focus) (card.querySelector(`[data-nav="${focus}"]:not(:disabled)`) as HTMLElement | null)?.focus();
    refresh();
  }
  function refresh(): void {
    const s = stops[stop]; if (s.lot < 0) return; const ex = exhibits[s.lot], on = ex.on?.() ?? [];
    card.querySelectorAll<HTMLElement>('[data-control]').forEach((b) => b.setAttribute('aria-pressed', String(on.includes(b.dataset.control!))));
    const out = card.querySelector('output'), text = ex.status?.() ?? ''; if (out && out.textContent !== text) out.textContent = text;
  }
  function use(id: string, lot = stops[stop].lot): void { if (lot >= 0) { exhibits[lot].control?.(id); refresh(); } }
  card.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.control) use(b.dataset.control);
    else if (b.dataset.nav === 'map') toMap(); else show(stop + (b.dataset.nav === 'next' ? 1 : -1));
  });

  // ---- input -------------------------------------------------------------
  let drag: { x: number; y: number; moved: number } | null = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (e: PointerEvent) => { ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, camera); return ray.intersectObjects(scene.children, true).find((h) => h.object.visible); };
  canvas.addEventListener('pointerdown', (e) => { if (mode !== 'walk') return; drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'walk') return;
    if (!drag) { if (e.pointerType === 'mouse') canvas.style.cursor = pick(e)?.object.userData.control ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 5) { if (glide?.look) { readAngles(); glide.look = null; } const k = camera.fov / 62 * 0.0036; yaw += dx * k; pitch = clamp(pitch + dy * k, -1.1, 1.1); }
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; if (!d || d.moved > 5 || mode !== 'walk') return;
    const hit = pick(e); if (!hit) return;
    const id = hit.object.userData.control as string | undefined;
    if (id) { let o: THREE.Object3D | null = hit.object, lot = -1; while (o && lot < 0) { lot = exhibits.findIndex((x) => x.group === o); o = o.parent; } use(id, lot); return; }
    if (hit.point.y < 0.6 && hit.distance < 45) { readAngles(); glideTo(new THREE.Vector3(hit.point.x, EYE, hit.point.z), null); }
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || mode === 'page') return; const k = e.key.toLowerCase();
    if (mode !== 'walk') return;
    if (MOVE.includes(k)) { e.preventDefault(); if (glide) { readAngles(); glide = null; } keys.add(k); }
    else if (k === 'n') show(stop + 1); else if (k === 'b') show(stop - 1); else if (k === 'm') toMap();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

  function walk(dt: number): void {
    const has = (...k: string[]) => (k.some((x) => keys.has(x)) ? 1 : 0);
    yaw += (has('arrowleft') - has('arrowright')) * 1.7 * dt;
    const f = has('w', 'arrowup') - has('s', 'arrowdown'), r = has('d') - has('a'); if (!f && !r) return;
    const sp = (6.2 * dt) / Math.hypot(f, r), sin = Math.sin(yaw), cos = Math.cos(yaw);
    at.x += (-sin * f + cos * r) * sp; at.z += (-cos * f - sin * r) * sp; keepClear(); nearest();
  }
  function keepClear(): void {
    at.x = clamp(at.x, -FRONT - LOT_D, FRONT + LOT_D); at.z = clamp(at.z, END_Z - 11, 22);
    const i = lotAt(at); if (i >= 0) {
      const l = placed[i].frame.worldToLocal(at.clone());
      for (const [x, z, r] of exhibits[i].solid) { const dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r + 0.4) { l.x = x + (dx / d) * (r + 0.4); l.z = z + (dz / d) * (r + 0.4); } }
      const w = placed[i].frame.localToWorld(l); at.x = w.x; at.z = w.z;
    }
  }
  function nearest(): void {
    let best = -1, dist = 1.3; stops.forEach((s, i) => { const d = Math.hypot(s.pos.x - at.x, s.pos.z - at.z); if (d < dist) { dist = d; best = i; } });
    if (best >= 0 && best !== stop) show(best, false);
  }

  // ---- frame -------------------------------------------------------------
  function setHeight(h: number): void {
    height = h; placed.forEach((p, i) => { const s = Math.max(0.004, ease(h * 1.6 - (i / placed.length) * 0.6)); p.rise.scale.y = s; });
    risers.forEach((o) => { o.scale.y = Math.max(0.02, ease(h * 1.4 - 0.2)); });
  }
  function frame(dt: number): void {
    now += dt;
    if (mode === 'map') { const m = mapPose(); camera.position.copy(m.pos); camera.quaternion.copy(m.q); camera.fov = MAP_FOV; if (height) setHeight(0); }
    if (mode === 'raise' && raise) {
      raise.t = Math.min(1, raise.t + dt / raise.dur); const u = ease(raise.t), m = mapPose();
      const down = raise.to === 1, toPos = down ? at : m.pos;
      const v = down ? 1 - Math.pow(1 - u, 1.7) : Math.pow(u, 1.7);
      camera.position.lerpVectors(raise.from, toPos, u); camera.position.y = THREE.MathUtils.lerp(raise.from.y, toPos.y, v);
      // Keep the horizon level: look at the lot the whole way, and only turn and tilt.
      const near = down ? u : 1 - u, a = aim(camera.position, raise.look), k = ease(near / 0.55), end = ease((near - 0.75) / 0.25);
      const turn = Math.atan2(Math.sin(a.yaw - m.yaw), Math.cos(a.yaw - m.yaw)), ty = m.yaw + turn * k, last = Math.atan2(Math.sin(yaw - ty), Math.cos(yaw - ty));
      camera.quaternion.copy(quat(ty + last * end, THREE.MathUtils.lerp(THREE.MathUtils.lerp(-Math.PI / 2, a.pitch, k), pitch, end))); camera.fov = THREE.MathUtils.lerp(down ? MAP_FOV : walkFov(), down ? walkFov() : MAP_FOV, u);
      setHeight(down ? u : 1 - u); if (raise.t >= 1) { raise = null; setMode(down ? 'walk' : 'map'); }
    }
    if (mode === 'walk') {
      if (glide) {
        glide.t = Math.min(1, glide.t + dt / glide.dur); const u = ease(glide.t); at.copy(glide.curve.getPointAt(u));
        if (glide.look) {
          const e = aim(at, glide.look), end = quat(e.yaw, e.pitch); let q = end;
          if (glide.len > 14) { const tan = glide.curve.getTangentAt(clamp(u, 0.01, 0.99)), along = quat(Math.atan2(-tan.x, -tan.z), -0.03); q = along.slerp(end, ease((glide.t - 0.62) / 0.34)); }
          camera.quaternion.slerpQuaternions(glide.from, q, ease(glide.t / 0.3)); readAngles();
        } else keepClear();
        if (glide.t >= 1) { const free = !glide.look; glide = null; if (free) nearest(); }
      } else walk(dt);
      camera.position.copy(at); camera.quaternion.copy(quat(yaw, pitch)); camera.fov = damp(camera.fov, walkFov(), 8, dt);
    }
    // On a phone the card covers the bottom, so aim at the middle of what is left.
    const lift = mode !== 'map' && innerWidth < innerHeight && !filming ? (card.offsetHeight || innerHeight * 0.36) / 2 : 0;
    shift = mode === 'walk' ? damp(shift, lift, 6, dt) : 0;
    if (shift > 1) camera.setViewOffset(innerWidth, innerHeight, 0, shift, innerWidth, innerHeight); else camera.clearViewOffset();
    camera.near = camera.position.y > 40 ? 20 : 0.1; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if (mode === 'map') placeLabels();
    const high = camera.position.y > 40; scene.fog = high ? null : fog;
    const c = high ? new THREE.Vector3(0, 0, (END_Z + 20) / 2) : new THREE.Vector3(camera.position.x, 0, camera.position.z).add(new THREE.Vector3(0, 0, -14).applyQuaternion(quat(yaw, 0)));
    sunSpan(high ? 130 : 34); sun.target.position.copy(c); sun.position.copy(c).add(new THREE.Vector3(38, 74, 46));
    fill.target.position.copy(camera.position).add(new THREE.Vector3(0, -0.25, -1).applyQuaternion(quat(high ? 0 : yaw, 0))); fill.position.copy(camera.position);
    const f: Frame = { dt, t: now, camera, active: false, still: calm.matches && !capture };
    exhibits.forEach((ex, i) => { const d = Math.abs(placed[i].z - camera.position.z); ex.group.visible = mode !== 'walk' || d < 80; if (mode !== 'map' && d < 50) { f.active = lotAt(at) === i; ex.update?.(f); } });
    if (mode === 'walk') refresh();
    renderer.render(scene, camera);
  }
  const walkFov = () => (innerWidth < innerHeight ? 78 : 62);
  function resize(): void { renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  setMode('map'); setHeight(0); drawCard();

  const fromHash = () => { const [id, n] = location.hash.slice(1).split('/'); const lot = LOTS.findIndex((l) => l.id === id); return lot < 0 ? -1 : stops.findIndex((s) => s.lot === lot && s.step === clamp(Number(n || 1) - 1, 0, LOTS[lot].steps.length - 1)); };
  document.fonts.load("700 40px 'Overpass Variable'").then(() => document.fonts.ready).then(() => { redrawAll(); document.body.dataset.ready = '1'; });

  /** Used by the screenshot and video tools: the caller drives time. */
  Object.assign(window, { site: {
    frame, use, stops, camera, renderer, resize,
    goto(id: string, step = 1) { const i = id === 'end' ? stops.length - 1 : id === 'street' ? 0 : stops.findIndex((s) => s.lot >= 0 && LOTS[s.lot].id === id && s.step === step - 1); if (mode !== 'walk') { enter(i); frame(0.02); } else show(i); return i; },
    settle(sec = 3) { for (let t = 0; t < sec; t += 1 / 30) frame(1 / 30); },
    jump() { if (glide) glide.t = 0.9999; frame(1 / 30); },
    pose(x: number, y: number, z: number, lx: number, ly: number, lz: number, id: string) { const p = placed.find((q) => q.lot.id === id)!; glide = null; at.copy(toWorld(p, x, y, z)); const a = aim(at, toWorld(p, lx, ly, lz)); yaw = a.yaw; pitch = a.pitch; },
    film: async (id: string, w: number, h: number) => { filming = true; const { film } = await import('./film'); return film({ canvas, frame, use, enter: (i: number) => enter(i), show: (i: number) => show(i), stops, lot: LOTS.findIndex((l) => l.id === id), w, h, jump: () => { if (glide) glide.t = 0.9999; frame(1 / 30); }, dolly: (m) => at.add(new THREE.Vector3(0, 0, -m).applyQuaternion(quat(yaw, 0))) }); },
    info: () => ({ mode, stop, at: at.toArray(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
  } });
  if (capture) return;
  if (params.has('page')) setMode('page');
  const deep = fromHash(); if (deep >= 0) requestAnimationFrame(() => enter(deep));
  let prev = performance.now();
  renderer.setAnimationLoop((t) => { const dt = clamp((t - prev) / 1000, 0, 0.05); prev = t; if (mode !== 'page') frame(dt); });
}

try { start3d(); } catch (err) {
  console.error(err); document.body.dataset.mode = 'page'; canvas.hidden = true; titleEl.hidden = true; labels.hidden = true;
  buildPage(page, null, null); page.hidden = false;
}
