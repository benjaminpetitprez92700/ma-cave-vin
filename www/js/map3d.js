// La carte de France en relief : chaque bouteille se tient là où son vin est né.
import * as T from '../vendor/three.module.min.js';
import { R, tableTop, bottleKit, stage } from './stage3d.js';
import { LAND, RIVERS } from './france.js';

const K = 50, W = 2048, wx = (u) => (u - 500) / K; // la carte fait 20 unités de côté
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

const STAY = 6500; // temps pour lire le résumé d'une bouteille pendant le tour
export async function createMap({ root, regions, colors, reduced, onState }) {
  const [paper, high] = await Promise.all([picture('img/france.webp'), picture('img/relief.webp')]);
  let onFrame = () => false;
  const S = stage({ root, reduced, fov: 30, onFrame: () => onFrame(), onSize: () => place() }), { scene, cam, look, tween, fit, el } = S;
  const { makeBottle, labelMat, mesh, textures } = bottleKit(colors, true);
  const filled = regions.filter((r) => r.qty), most = Math.max(1, ...filled.map((r) => r.qty)), shape = new Map(regions.map((r) => [r.id, new Path2D(r.d)]));

  /* ----- relief ----- */
  const N = high.width, hg = Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('2d', { willReadFrequently: true });
  hg.drawImage(high, 0, 0); const px = hg.getImageData(0, 0, N, N).data;
  const cell = (i, j) => (px[(Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))) * 4] / 255) ** 2 * 1.25;
  const ground = (u, v) => { const a = u / 1000 * N - 0.5, b = v / 1000 * N - 0.5, i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return (cell(i, j) * (1 - p) + cell(i + 1, j) * p) * (1 - q) + (cell(i, j + 1) * (1 - p) + cell(i + 1, j + 1) * p) * q; };

  /* ----- dessin de la carte : parchemin, fleuves, vignobles ----- */
  const board = Object.assign(document.createElement('canvas'), { width: W, height: W }), g = board.getContext('2d');
  const map = new T.CanvasTexture(board); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; S.textures.push(map);
  const rivers = RIVERS.map((d) => new Path2D(d)), land = new Path2D(LAND);
  function paint(sel = '') {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, W); g.drawImage(paper, 0, 0, W, W);
    g.setTransform(W / 1000, 0, 0, W / 1000, 0, 0); g.globalCompositeOperation = 'source-atop'; g.lineJoin = g.lineCap = 'round';
    for (const r of filled) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.5 + 0.42 * Math.sqrt(r.qty / most); g.fillStyle = '#7c1233'; g.save(); g.clip(land); g.fill(shape.get(r.id)); g.restore(); }
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.62; g.strokeStyle = '#3f6a80'; rivers.forEach((p, i) => { g.lineWidth = i ? 1.9 : 1.1; g.stroke(p); });
    g.globalAlpha = 0.5; g.strokeStyle = '#6b4a2c'; g.lineWidth = 0.8; g.setLineDash([3, 3]); for (const r of regions) if (!r.qty) g.stroke(shape.get(r.id));
    g.setLineDash([]); g.globalAlpha = 0.95; g.strokeStyle = '#f0cf8c'; g.lineWidth = 1.5; for (const r of filled) g.stroke(shape.get(r.id));
    if (sel) {
      const p = shape.get(sel), out = new Path2D('M-10 -10H1010V1010H-10Z'); out.addPath(p);
      g.globalAlpha = 0.5; g.fillStyle = '#1c090c'; g.fill(out, 'evenodd');
      g.globalAlpha = 0.35; g.strokeStyle = '#ffdf9a'; g.lineWidth = 3.4; g.stroke(p); g.globalAlpha = 1; g.lineWidth = 1.1; g.stroke(p);
    }
    g.globalAlpha = 1; map.needsUpdate = true;
  }
  paint();
  const seg = Math.min(N - 1, 255), geo = new T.PlaneGeometry(20, 20, seg, seg); geo.rotateX(-Math.PI / 2);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i) * K + 500, p.getZ(i) * K + 500)); geo.computeVertexNormals(); }
  const terrain = new T.Mesh(geo, new T.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.86, metalness: 0, envMapIntensity: 0.5 })); terrain.receiveShadow = true; scene.add(terrain);
  // la tranche : la France est une pièce de bois posée sur la table
  const DEPTH = 0.55, pos = [], idx = [];
  for (const ring of LAND.split('M').slice(1)) {
    const pts = ring.replace('Z', '').split('L').map((s) => s.split(' ').map(Number)), n0 = pos.length / 3; pts.push(pts[0]);
    pts.forEach(([u, v], i) => { pos.push(wx(u), ground(u, v) + 0.004, wx(v), wx(u), -DEPTH, wx(v)); if (i) { const k = n0 + i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
  }
  const side = new T.BufferGeometry(); side.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); side.setIndex(idx); side.computeVertexNormals();
  const rim = new T.Mesh(side, new T.MeshStandardMaterial({ color: 0x9a6a34, roughness: 0.45, metalness: 0.35, side: T.DoubleSide })); rim.castShadow = true; scene.add(rim);
  const slab = tableTop(5, 5, 0xb89a8c); S.textures.push(...slab.textures);
  const table = mesh(new T.PlaneGeometry(90, 90), slab.material, scene, 0, -DEPTH, 0); table.rotation.x = -Math.PI / 2; table.castShadow = false;
  const sun = new T.SpotLight(0xffd3a0, 860, 70, 0.55, 0.9, 1.9); sun.position.set(-11, 17, -7); sun.target.position.set(0, 0, 0.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.camera.near = 8; sun.shadow.camera.far = 40; scene.add(sun, sun.target);
  scene.add(new T.HemisphereLight(0xffe6c8, 0x2a1210, 0.55)); scene.fog = new T.Fog(0x140708, 34, 75); // réglé selon la distance dans place()
  const glow = new T.PointLight(0xffc27a, 0, 9, 1.4); scene.add(glow);
  const key = new T.PointLight(0xfff0dc, 0, 16, 1.6); scene.add(key);
  const veil = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x0b0406, transparent: true, opacity: 0, depthWrite: false, fog: false }), scene, 0, 0, 0, 200, 200, 1, false); veil.visible = false;

  /* ----- bouteilles : chacune à sa place, écartées juste assez pour ne pas se toucher ----- */
  const HOME = 0.52, NEAR = 0.3, FEW = 6, MANY = 36; // échelles, et nombre de bouteilles par région (de loin, de près)
  hg.setTransform(N / 1000, 0, 0, N / 1000, 0, 0);
  const inland = (u, v) => hg.isPointInPath(land, u / 1000 * N, v / 1000 * N);
  function spread(list, gap, r) {
    const p = list.map((x, i) => ({ x: x.x + Math.cos(i * 2.4) * Math.sqrt(i) * 0.6, y: x.y + Math.sin(i * 2.4) * Math.sqrt(i) * 0.6 }));
    for (let k = 0; k < 90; k++) {
      for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) { const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, d = Math.hypot(dx, dy) || 0.01, m = (gap - d) / 2; if (m > 0) { const a = dx / d * m, b = dy / d * m; p[i].x += a; p[i].y += b; p[j].x -= a; p[j].y -= b; } }
      for (const q of p) if (!inland(q.x, q.y)) { q.x += (r.cx - q.x) * 0.08; q.y += (r.cy - q.y) * 0.08; }
    }
    return p.map((q) => new T.Vector3(wx(q.x), ground(q.x, q.y) - 0.01, wx(q.y)));
  }
  const bottles = [];
  for (const r of filled) {
    const near = r.wines.slice(0, MANY), a = spread(near.slice(0, FEW), 2.25 * R * HOME * K, r), b = spread(near, 2.5 * R * NEAR * K, r), at = new T.Vector3(wx(r.x), 0, wx(r.y));
    r.spots = b;
    near.forEach((x, i) => { const o = makeBottle(x.wine); o.rotation.y = Math.PI; o.visible = i < FEW; o.position.copy(a[i] || b[i]); o.scale.setScalar(0.001); Object.assign(o.userData, { region: r, home: a[i], near: b[i], s: 0, at }); scene.add(o); bottles.push(o); });
  }

  /* ----- pastilles : le nombre de bouteilles par région, posées sur la carte ----- */
  const pins = document.createElement('div'); pins.className = 'pins'; root.append(pins);
  for (const r of filled) { const b = document.createElement('button'); b.className = 'pin'; b.textContent = r.qty; b.setAttribute('aria-label', `${r.name}, ${r.qty} ${r.qty > 1 ? 'bouteilles' : 'bouteille'}`); b.onclick = () => open(r.id); pins.append(b); r.pin = b; }
  const tags = document.createElement('div'); tags.className = 'pins'; root.append(tags);
  const tmp = new T.Vector3(), flat = (v) => { tmp.copy(v).project(cam); return [(tmp.x + 1) / 2 * root.clientWidth, (1 - tmp.y) / 2 * root.clientHeight]; };
  onFrame = () => {
    if (state === 'home') { const done = []; for (const r of filled) { const [x, y0] = flat(tmp.set(wx(r.x), ground(r.x, r.y) + 3.35 * HOME, wx(r.y))); let y = y0; for (let k = 0; k < 6 && done.some((d) => Math.hypot(d[0] - x, d[1] - y) < 31); k++) y -= 12; done.push([x, y]); r.pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; } }
    for (const t of tags.children) { const [x, y] = flat(tmp.copy(t.spot).add(new T.Vector3(0, 3.2 * NEAR, 0))); t.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
    if (spin) { spin.a += (spin.to - spin.a) * 0.14; if (!reduced && !fingers.size) spin.to += 0.0045; held.rotation.y = spin.a; return true; }
    return false;
  };
  // en vue rapprochée : le nom des vins, tant qu'ils ne se recouvrent pas
  function label(r) {
    tags.replaceChildren(); if (!r?.qty) return;
    const done = [];
    r.wines.slice(0, MANY).forEach((x, i) => {
      const [sx, sy] = flat(tmp.copy(r.spots[i]).add(new T.Vector3(0, 3.2 * NEAR, 0))), text = `${x.wine.name.length > 20 ? `${x.wine.name.slice(0, 19)}…` : x.wine.name}${x.qty > 1 ? ` × ${x.qty}` : ''}`, w = text.length * 7.4 + 18;
      if (sx - w / 2 < 2 || sx + w / 2 > root.clientWidth - 2 || sy < 90 || done.some((d) => Math.abs(d[0] - sx) < (d[2] + w) / 2 + 4 && Math.abs(d[1] - sy) < 27)) return;
      done.push([sx, sy, w]); const t = document.createElement('span'); t.className = 'maptag'; t.textContent = text; t.spot = r.spots[i]; tags.append(t);
    });
    S.draw();
  }

  /* ----- point de vue : une cible, une distance, deux angles ----- */
  const eye = { x: 0, z: 0, d: 40, az: 0, el: 1 };
  let state = 'home', cur = null, held = null, spin = null, busy = false, touring = null;
  const homeEye = () => { const wide = cam.aspect > 1; return { x: 0.45, z: wide ? 1.1 : 1.5, d: wide ? fit(20, 17.5) : fit(21.4, 20), az: 0, el: wide ? 0.95 : 1.2 }; };
  const nearEye = (r) => {
    let x0 = wx(r.cx) - 1.2, x1 = x0 + 2.4, z0 = wx(r.cy) - 1.2, z1 = z0 + 2.4;
    if (r.qty) { x0 = Math.min(...r.spots.map((s) => s.x)); x1 = Math.max(...r.spots.map((s) => s.x)); z0 = Math.min(...r.spots.map((s) => s.z)); z1 = Math.max(...r.spots.map((s) => s.z)); }
    const w = Math.max(2.6, x1 - x0 + 1.5), h = Math.max(2.8, (z1 - z0) * 0.7 + 2.2), d = fit(w, h * (cam.aspect < 1 ? 1.1 : 1.7));
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 + d * 0.07, d, az: 0, el: 0.62 };
  };
  const place = () => {
    if (!busy && state !== 'bottle') Object.assign(eye, state === 'home' ? homeEye() : nearEye(cur));
    look.set(eye.x, state === 'home' ? 0 : 0.3, eye.z); cam.position.set(eye.x + Math.sin(eye.az) * Math.cos(eye.el) * eye.d, look.y + Math.sin(eye.el) * eye.d, eye.z + Math.cos(eye.az) * Math.cos(eye.el) * eye.d);
    cam.lookAt(look); cam.updateMatrixWorld(); scene.fog.near = eye.d * 1.12; scene.fog.far = eye.d * 1.12 + 26;
  };
  const fly = (to, ms) => {
    const a = { ...eye }, far = Math.hypot(to.x - a.x, to.z - a.z);
    return tween(ms, (k) => { for (const n in to) eye[n] = a[n] + (to[n] - a[n]) * k; eye.d += Math.sin(Math.PI * k) * far * (state === 'region' ? 0.35 : 0); place(); });
  };
  const emit = () => onState({ state, region: cur, wine: held?.userData.wine, touring: touring && { i: touring.i, n: touring.list.length, paused: touring.paused, ms: STAY, used: touring.used || 0, wait: touring.wait } });
  const act = (fn) => async (...a) => { if (busy || S.dead) return; busy = true; try { await fn(...a); } finally { busy = false; } };
  // montre les bouteilles voulues à la bonne taille ; les autres rentrent sous terre
  const arrange = (r, ms) => Promise.all(bottles.map((b, i) => {
    const u = b.userData, on = r ? u.region === r : !!u.home, to = r ? NEAR : HOME, p1 = r ? u.near : u.home, s0 = u.s, s1 = on ? to : 0.0001, p0 = b.position.clone();
    if (!on && s0 < 0.01) { b.visible = false; return null; }
    b.visible = true;
    return tween(ms, (k) => { u.s = s0 + (s1 - s0) * k; b.scale.setScalar(Math.max(0.0001, u.s * u.k)); if (on) b.position.lerpVectors(p0, p1, k); if (k === 1) b.visible = on; }, { wait: r ? 0 : (i % 5) * 30 });
  }));
  const go = act(async (id) => {
    const r = regions.find((x) => x.id === id); if (!r || (state === 'region' && r === cur) || state === 'bottle') return;
    cur = r; state = 'region'; tags.replaceChildren(); pins.hidden = true; paint(id); emit();
    glow.position.set(wx(r.x), 3, wx(r.y) + 0.8);
    await Promise.all([fly(nearEye(r), 1500), arrange(r, 1100), tween(1200, (k) => { glow.intensity = 9 * k; })]);
    label(r);
  });
  const home = act(async () => {
    state = 'home'; cur = null; tags.replaceChildren(); paint(); emit();
    await Promise.all([fly(homeEye(), 1300), arrange(null, 1000), tween(700, (k) => { glow.intensity = 9 * (1 - k); })]);
    pins.hidden = false; S.draw();
  });
  const take = act(async (wineId) => {
    const b = bottles.find((x) => x.userData.region === cur && x.userData.wine.id === wineId); if (state !== 'region' || !b) return;
    held = b; state = 'bottle'; tags.replaceChildren(); emit(); b.userData.label.material = labelMat(b.userData.wine, 1);
    const size = b.userData.k, d = fit(2.6, 6.2) * NEAR * size, dir = look.clone().sub(cam.position).normalize(), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const p = cam.position.clone().addScaledVector(dir, d).addScaledVector(up, -0.45 * NEAR * size), a = b.position.clone(), q0 = b.quaternion.clone(), q1 = cam.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI));
    veil.visible = true; veil.position.copy(cam.position).addScaledVector(dir, d + 0.45); veil.quaternion.copy(cam.quaternion); key.position.copy(cam.position).add(new T.Vector3(-0.8, 0.4, 0).applyQuaternion(cam.quaternion));
    await tween(1200, (k) => { b.position.lerpVectors(a, p, k); b.position.y += Math.sin(Math.PI * k) * 0.35; b.quaternion.slerpQuaternions(q0, q1, k); veil.material.opacity = 0.66 * k; key.intensity = 3.4 * k; });
    const pivot = new T.Group(); pivot.position.copy(p); pivot.quaternion.copy(cam.quaternion); scene.add(pivot); pivot.attach(b);
    spin = { a: Math.PI, to: Math.PI - 0.35, pivot }; b.rotation.set(0, spin.a, 0); S.draw();
  });
  const putBack = act(async () => {
    const b = held; scene.attach(b); scene.remove(spin.pivot); spin = null; held = null; state = 'region'; emit();
    const a = b.position.clone(), q0 = b.quaternion.clone(), q1 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
    await tween(900, (k) => { b.position.lerpVectors(a, b.userData.near, k); b.quaternion.slerpQuaternions(q0, q1, k); veil.material.opacity = 0.66 * (1 - k); key.intensity = 3.4 * (1 - k); });
    veil.visible = false; label(cur);
  });
  const stop = () => { if (!touring) return; const t = touring; touring = null; t.wake?.(); emit(); };
  const open = (id) => { stop(); return go(id); };
  // le tour des vignobles : de proche en proche en partant du nord
  async function tour() {
    if (busy || touring || !filled.length) return;
    const rest = [...filled].sort((a, b) => a.y - b.y), path = [rest.shift()];
    while (rest.length) { const l = path.at(-1); rest.sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y)); path.push(rest.shift()); }
    // dans chaque vignoble, jusqu'à trois vins se lèvent l'un après l'autre
    const me = touring = { i: 0, paused: false, wait: false, wake: null, used: 0, list: path.flatMap((r) => [...r.wines].sort((a, b) => b.qty - a.qty).slice(0, 3).map((x) => ({ r, wine: x.wine.id }))) };
    const on = () => !S.dead && touring === me;
    const rest1 = async (ms) => { // attente que « Pause » arrête et que « Suivante » coupe
      me.used = 0; me.skip = false;
      while (on() && me.used < ms && !me.skip) { let id; me.t0 = me.paused ? 0 : performance.now(); await new Promise((ok) => { me.wake = ok; if (!me.paused) id = setTimeout(() => { me.used = ms; ok(); }, ms - me.used); }); clearTimeout(id); me.wake = null; }
    };
    for (; me.i < me.list.length && on(); me.i++) {
      const { r, wine } = me.list[me.i];
      if (state === 'bottle') await putBack();
      if (on() && (state !== 'region' || cur !== r)) { await go(r.id); if (on()) await rest1(700); }
      if (on()) await take(wine);
      if (on()) { me.wait = true; me.used = 0; emit(); await rest1(STAY); me.wait = false; }
    }
    if (!on()) return;
    touring = null; if (state === 'bottle') await putBack(); await home();
  }
  const pause = (v = !touring?.paused) => { const t = touring; if (!t || t.paused === v) return; if (v && t.wake) t.used += performance.now() - t.t0; t.paused = v; t.wake?.(); emit(); };
  const skip = () => { const t = touring; if (!t?.wake) return; t.skip = true; t.paused = false; t.wake(); };

  /* ----- doigts : glisser tourne la carte, pincer ou la molette rapproche ----- */
  const fingers = new Map(), ray = new T.Raycaster(); let moved = 0, gap = 0;
  const limits = () => { const b = state === 'home' ? homeEye() : nearEye(cur); eye.d = Math.max(b.d * 0.5, Math.min(b.d * 1.25, eye.d)); eye.el = Math.max(0.32, Math.min(1.4, eye.el)); eye.az = Math.max(-0.9, Math.min(0.9, eye.az)); };
  const span = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const moving = () => { limits(); place(); S.draw(); };
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { if (state === 'bottle') pause(true); else stop(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) moved = 0; else { moved = 99; gap = span(); } try { el.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } });
  el.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (spin) { spin.to += dx * 0.012; return; }
    if (busy || moved < 9) return;
    if (fingers.size > 1) { const s = span(); eye.d *= gap / s; gap = s; } else { eye.az -= dx * 0.004; eye.el += dy * 0.004; }
    moving();
  });
  const lift = (e) => { const had = fingers.delete(e.pointerId); if (had && e.type === 'pointerup' && moved < 9) tap(e); };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('wheel', (e) => { e.preventDefault(); stop(); if (busy || state === 'bottle') return; eye.d *= 1 + e.deltaY * 0.0012; moving(); }, { passive: false });
  function tap(e) {
    if (busy || state === 'bottle') return;
    const r = el.getBoundingClientRect(); ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    let o = ray.intersectObjects(bottles.filter((b) => b.visible))[0]?.object; while (o && !o.userData.wine) o = o.parent;
    if (o) return state === 'region' ? take(o.userData.wine.id) : go(o.userData.region.id);
    const h = ray.intersectObject(terrain)[0]; if (!h) return;
    const u = h.point.x * K + 500, v = h.point.z * K + 500, hit = regions.find((x) => hg.isPointInPath(shape.get(x.id), u / 1000 * N, v / 1000 * N));
    if (hit) go(hit.id);
  }

  /* ----- arrivée : on descend vers la table pendant que les bouteilles poussent du nord au sud ----- */
  emit(); pins.hidden = true; S.start();
  busy = true; const end = homeEye(); Object.assign(eye, { ...end, d: end.d * 1.5, az: -0.75, el: 0.5 }); place();
  const spring = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  Promise.all([fly(end, 2000), ...bottles.filter((b) => b.userData.home).map((b) => tween(750, (k) => { b.userData.s = HOME * k; b.scale.setScalar(Math.max(0.0001, HOME * k * b.userData.k)); }, { wait: 700 + b.userData.region.y * 1.1, curve: spring }))]).then(() => { busy = false; pins.hidden = false; S.draw(); });

  return { open, take, tour, pause, skip, back() { stop(); return state === 'bottle' ? putBack() : state === 'region' ? home() : null; }, get state() { return state; }, get busy() { return busy; }, get touring() { return !!touring; },
    dispose() { stop(); textures.forEach((t) => S.textures.push(t)); S.dispose(); pins.remove(); tags.remove(); } };
}
