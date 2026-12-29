// « Mur des souvenirs » : tes bouteilles bues, vides, sur des étagères éclairées. On fait défiler, on en prend une en main.
import * as T from '../vendor/three.module.min.js';
import { canvas, tableTop, contactTexture, bottleKit, stage } from './stage3d.js';

const ROW = 3.75, STEP = 1.34;
// items : [{ id, wine, date, photo }] de la plus récente à la plus ancienne ; getPhoto(id) : l'image du moment
export function createWall({ root, colors, reduced, items, getPhoto, onState }) {
  let onFrame = () => false;
  const S = stage({ root, reduced, fov: 30, onFrame: () => onFrame(), onSize: () => place() }), { scene, cam, look, tween, fit, el } = S;
  const kit = bottleKit(colors, true, 0.5), { makeBottle, labelMat, mesh, textures } = kit;
  const wood = tableTop(3, 0.35, 0xc79a72), back = tableTop(2.2, 2.2, 0x6b4530); S.textures.push(...wood.textures, ...back.textures); back.material.clearcoat = 0; back.material.envMapIntensity = 0.25;
  const glow = canvas(256, 128, (g) => { const f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, 'rgba(255,205,140,.95)'); f.addColorStop(0.35, 'rgba(255,170,95,.42)'); f.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 128); });
  const lit = new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.62 }), strip = new T.MeshBasicMaterial({ color: 0xffdca8 });
  const contact = contactTexture(), shade = new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), flat = new T.PlaneGeometry(1.3, 1.1); flat.rotateX(-Math.PI / 2); S.textures.push(glow, contact);
  const cube = new T.BoxGeometry(1, 1, 1), plane = new T.PlaneGeometry(1, 1), white = new T.MeshStandardMaterial({ color: 0xf7f1e6, roughness: 0.8 });
  scene.add(new T.HemisphereLight(0xffe2c0, 0x2a120c, 1.5)); const key = new T.DirectionalLight(0xffe0ba, 1.7); key.position.set(-3, 5, 8); scene.add(key, key.target);
  const star = new T.SpotLight(0xfff1dc, 0, 30, 0.32, 0.8, 1.7); scene.add(star, star.target);
  let cols = 4, rows = 1, y = 0, vy = 0, top = 0, end = 0, state = 'home', held = null, busy = false, drag = null, built = new Map();
  const wall = mesh(plane, back.material, scene, 0, 0, -0.62, 60, 60, 1, false);

  const plaque = (a, b) => { // petite plaque de laiton : les mois de cette étagère
    const t = canvas(512, 72, (g) => { const f = g.createLinearGradient(0, 0, 0, 72); f.addColorStop(0, '#e9c67c'); f.addColorStop(0.5, '#c79a48'); f.addColorStop(1, '#a87a30'); g.fillStyle = f; g.fillRect(0, 0, 512, 72); g.strokeStyle = 'rgba(70,40,8,.55)'; g.lineWidth = 3; g.strokeRect(7, 7, 498, 58); g.fillStyle = '#3b2208'; g.font = "34px 'Young Serif', Georgia, serif"; g.textAlign = 'center'; g.fillText(a === b ? a : `${b} – ${a}`, 256, 48, 470); });
    return { t, m: new T.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.4 }) };
  };
  const month = (d) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
  function buildRow(r) {
    const g = new T.Group(), list = items.slice(r * cols, (r + 1) * cols), w = cols * STEP + 0.5; g.position.y = -r * ROW; g.userData = { own: [], bottles: [], dead: false };
    mesh(cube, wood.material, g, 0, -0.09, 0.1, w, 0.18, 1.45, false); mesh(plane, lit, g, 0, ROW - 1.35, -0.6, w, 2.2, 1, false);
    mesh(cube, strip, g, 0, ROW - 0.2, -0.5, w - 0.3, 0.03, 0.04, false);
    if (list.length) { const p = plaque(month(list[0].date), month(list.at(-1).date)); g.userData.own.push(p.t, p.m); mesh(plane, p.m, g, 0, -0.09, 0.832, 1.28, 0.18 * 0.95, 1, false); }
    list.forEach((it, i) => {
      const b = makeBottle(it.wine, false, true), x = (i - (cols - 1) / 2) * STEP; b.position.set(x, 0, 0.05); b.rotation.y = Math.PI; b.userData.item = it; mesh(flat, shade, b, 0, 0.004, 0, 1, 1, 1, false); g.add(b); g.userData.bottles.push(b);
      if (it.photo) getPhoto(it.id).then((ph) => { // la photo du moment, posée contre l'étagère
        if (!ph || g.userData.dead || S.dead) return; const img = new Image(); img.onload = () => {
          if (g.userData.dead || S.dead) return; const t = canvas(200, 236, (c) => { c.fillStyle = '#f8f3e9'; c.fillRect(0, 0, 200, 236); const k = Math.max(176 / img.width, 176 / img.height); c.save(); c.beginPath(); c.rect(12, 12, 176, 176); c.clip(); c.drawImage(img, 100 - (img.width * k) / 2, 100 - (img.height * k) / 2, img.width * k, img.height * k); c.restore(); }), m = new T.MeshStandardMaterial({ map: t, roughness: 0.7 }); g.userData.own.push(t, m);
          const card = mesh(plane, m, g, x + 0.56, 0.4, 0.5, 0.62, 0.73, 1, false); card.rotation.set(-0.16, -0.12, -0.06); card.userData.item = it; card.userData.bottle = b; g.userData.bottles.push(card); S.draw();
        }; img.src = ph.thumb;
      });
    });
    scene.add(g); return g;
  }
  const drop = (r) => { const g = built.get(r); g.userData.dead = true; for (const b of g.userData.bottles) if (b.userData.wine) kit.forget(b.userData.wine); g.userData.own.forEach((x) => x.dispose()); g.removeFromParent(); built.delete(r); };
  function rowsInView() { // seules les étagères visibles existent : un mur de cent bouteilles reste léger
    const h = cam.position.z * Math.tan((cam.fov * Math.PI) / 360) + 0.6, a = Math.max(-1, Math.floor((-look.y - h) / ROW)), b = Math.min(rows, Math.ceil((-look.y + h) / ROW) + 1);
    for (const r of built.keys()) if ((r < a || r > b) && held?.row !== r) drop(r);
    for (let r = a; r <= b; r++) if (r >= 0 && !built.has(r)) built.set(r, buildRow(r));
  }
  function aim() { if (state !== 'home') return; look.set(0, y, 0); cam.position.set(0, y + 0.5, cam.position.z); wall.position.y = y; key.position.y = y + 5; key.target.position.set(0, y, 0); rowsInView(); }
  function place() {
    const n = Math.max(3, Math.min(9, Math.round(4 * Math.max(0.85, cam.aspect / 0.55)))); if (n !== cols || !built.size) { for (const r of [...built.keys()]) drop(r); cols = n; }
    rows = Math.max(1, Math.ceil(items.length / cols)); const d = fit(cols * STEP + 0.35, 5.6); cam.position.z = d; const h = d * Math.tan((cam.fov * Math.PI) / 360);
    top = ROW - h * 0.72; end = Math.min(top, -(rows - 1) * ROW + h * 0.42); if (!held) { y = Math.min(top, Math.max(end, y || top)); aim(); }
  }
  onFrame = () => { if (state !== 'home' || drag || Math.abs(vy) < 0.002) { if (!drag) vy = 0; return false; } y += vy; vy *= 0.94; if (y > top || y < end) { y = Math.min(top, Math.max(end, y)); vy = 0; } aim(); return true; };

  async function take(b) {
    if (busy || held) return; busy = true; state = 'move'; const it = b.userData.item, from = b.getWorldPosition(new T.Vector3()), c0 = cam.position.clone(), l0 = look.clone();
    held = { b, row: [...built].find(([, g]) => g === b.parent)?.[0], home: b.position.clone(), parent: b.parent, c0, l0 }; scene.attach(b); b.rotation.set(0, Math.PI, 0); b.userData.label.material = labelMat(it.wine, 1);
    const k = b.userData.k, to = new T.Vector3(0, y - 0.2, 3.2), d = fit(2.5, 7.4 * Math.max(1, k * 0.9)), c1 = new T.Vector3(0, to.y + 1.9, to.z + d), l1 = new T.Vector3(0, to.y + 0.55 * k, to.z);
    star.position.set(2, to.y + 6, to.z + 6); star.target.position.set(0, to.y + 1.4, to.z); onState({ state: 'move' });
    await tween(900, (q) => { b.position.lerpVectors(from, to, q); b.position.z += Math.sin(Math.PI * q) * 0.6; b.rotation.y = Math.PI + (1 - q) * 0 + Math.sin(Math.PI * q) * 0.5; cam.position.lerpVectors(c0, c1, q); look.lerpVectors(l0, l1, q); star.intensity = 220 * q; key.intensity = 1.7 - 1.1 * q; lit.opacity = 0.62 - 0.4 * q; });
    busy = false; if (S.dead) return; state = 'held'; onState({ state, item: it });
  }
  async function back1() {
    if (busy || !held) return; busy = true; state = 'move'; const { b, home, parent, c0, l0 } = held, from = b.position.clone(), to = home.clone().add(parent.position), c1 = cam.position.clone(), l1 = look.clone(), r = b.rotation.y; onState({ state: 'move' });
    await tween(700, (q) => { b.position.lerpVectors(from, to, q); b.rotation.y = r + (Math.PI - r) * q; cam.position.lerpVectors(c1, c0, q); look.lerpVectors(l1, l0, q); star.intensity = 220 * (1 - q); key.intensity = 0.6 + 1.1 * q; lit.opacity = 0.22 + 0.4 * q; });
    if (S.dead) return; parent.attach(b); b.position.copy(home); b.rotation.set(0, Math.PI, 0); b.userData.label.material = labelMat(b.userData.wine); held = null; busy = false; state = 'home'; place(); onState({ state }); S.draw();
  }
  const ray = new T.Raycaster();
  function tap(e) {
    if (state !== 'home') return; const r = el.getBoundingClientRect(); ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    let o = ray.intersectObjects([...built.values()].flatMap((g) => g.userData.bottles))[0]?.object; while (o && !o.userData.item) o = o.parent; if (o) take(o.userData.bottle || o);
  }
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false, t: e.timeStamp }; vy = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 7) return; drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
    if (state === 'held') { held.b.rotation.y += dx * 0.012; S.draw(); } else if (state === 'home') { const k = (2 * cam.position.z * Math.tan((cam.fov * Math.PI) / 360)) / el.clientHeight; vy = dy * k; y = Math.min(top, Math.max(end, y + vy)); aim(); S.draw(); }
  });
  el.addEventListener('pointerup', (e) => { const d0 = drag; drag = null; if (d0 && !d0.moved) tap(e); else S.draw(); }); el.addEventListener('pointercancel', () => { drag = null; });
  el.addEventListener('wheel', (e) => { if (state !== 'home') return; e.preventDefault(); y = Math.min(top, Math.max(end, y - e.deltaY * 0.01)); aim(); S.draw(); }, { passive: false });
  S.start(); onState({ state });
  return {
    get state() { return state; }, get busy() { return busy; }, back: back1,
    async open(id) { const i = items.findIndex((x) => x.id === id); if (i < 0 || busy) return; if (held) { await back1(); if (S.dead) return; } y = Math.min(top, Math.max(end, -Math.floor(i / cols) * ROW + 1.4)); aim(); const b = built.get(Math.floor(i / cols))?.userData.bottles.find((x) => x.userData.wine && x.userData.item.id === id); if (b) await take(b); },
    dispose() { for (const r of [...built.keys()]) built.get(r).userData.dead = true; textures.forEach((t) => S.textures.push(t)); S.dispose(); },
  };
}
