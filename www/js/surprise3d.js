// « Surprends-moi » : tes bouteilles prêtes à boire tournent en ronde, l'une d'elles s'avance.
import * as T from '../vendor/three.module.min.js';
import { R, tableTop, contactTexture, bottleKit, stage } from './stage3d.js';

export function createSurprise({ root, colors, reduced, onState }) {
  let onFrame = () => false;
  const S = stage({ root, reduced, fov: 32, onFrame: () => onFrame(), onSize: () => place() }), { scene, cam, look, tween, fit, el } = S;
  const { makeBottle, labelMat, mesh, textures } = bottleKit(colors, true);
  // une vraie table en bois ; dessus, un plateau tournant
  const slab = tableTop(3, 1.6), tray = tableTop(1.4, 1.4, 0xd8b08c); S.textures.push(...slab.textures, ...tray.textures);
  const ring = new T.Group(); scene.add(ring);
  const top = mesh(new T.CylinderGeometry(1, 1.01, 0.14, 96), tray.material, ring, 0, -0.07, 0);
  mesh(new T.BoxGeometry(30, 0.7, 15), slab.material, scene, 0, -0.5, 2.5);
  const contact = contactTexture(); S.textures.push(contact); const shade = new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), flat = new T.PlaneGeometry(1.35, 1.35); flat.rotateX(-Math.PI / 2);
  const spot = new T.SpotLight(0xffdcb0, 420, 40, 0.62, 0.85, 1.8); spot.position.set(-3, 12, 7); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; scene.add(spot, spot.target);
  const star = new T.SpotLight(0xfff1dc, 0, 30, 0.3, 0.7, 1.7); scene.add(star, star.target);
  scene.add(new T.HemisphereLight(0xffe2c0, 0x200c0c, 0.5));
  // poussière d'or
  const N = 90, dust = new T.BufferGeometry(), seed = Array.from({ length: N }, () => [Math.random() * 6.28, 0.4 + Math.random() * 1.5, Math.random(), 0.6 + Math.random()]);
  dust.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(N * 3), 3));
  const gold = new T.PointsMaterial({ color: 0xffcf7a, size: 0.05, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), sparks = new T.Points(dust, gold); sparks.frustumCulled = false; scene.add(sparks);

  let radius = 3, bottles = [], won = null, spin = null, busy = false, state = 'draw', drag = null;
  const place = () => { const w = radius + R, front = state === 'win' || state === 'land', h = front ? 7.4 : 4.4; const d = front ? fit(3, h) : fit(2 * w + 0.6, h) + radius * 0.4; look.set(0, front ? 0.45 : 1.0, front ? radius + 1.6 : 0); cam.position.set(0, front ? 1.9 : 3 + radius * 0.5, look.z + d); };
  onFrame = () => { if (!spin) return false; spin.a += (spin.to - spin.a) * 0.14; if (!reduced && !drag) spin.to += 0.0045; won.rotation.y = spin.a; return true; };

  // wines : les bouteilles de la ronde ; index : celle qui a été tirée
  async function draw(wines, index) {
    if (busy || S.dead) return; busy = true; state = 'draw'; spin = null; won = null;
    try {
      for (const b of bottles) b.removeFromParent();
      const n = wines.length; radius = n === 1 ? 0.01 : Math.max(1.5, (n * 1.05) / (2 * Math.PI)); const r = Math.max(radius + 0.62, 1); top.scale.set(r, 1, r);
      bottles = wines.map((w, i) => { const b = makeBottle(w), a = (i / n) * 2 * Math.PI; b.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius); b.rotation.y = a + Math.PI; mesh(flat, shade, b, 0, 0.004, 0, 1, 1, 1, false); ring.add(b); return b; });
      star.intensity = 0; gold.opacity = 0; spot.intensity = 420; ring.rotation.y = 0; place(); onState({ state });
      const goal = -(index / n) * 2 * Math.PI - (n > 1 ? 2 * Math.PI * 3 : 0);
      if (n > 1) await tween(3600, (k) => { ring.rotation.y = goal * k; bottles.forEach((b) => { b.rotation.z = Math.sin(k * Math.PI) * 0.05; }); }, { curve: (t) => 1 - (1 - t) ** 3.4 });
      ring.rotation.y = goal; if (S.dead) return;
      won = bottles[index]; won.userData.label.material = labelMat(wines[index], 1); scene.attach(won); state = 'land';
      const a = won.position.clone(), q0 = won.quaternion.clone(), q1 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), c0 = cam.position.clone(), l0 = look.clone(); place(); const c1 = cam.position.clone(), l1 = look.clone(), p = new T.Vector3(0, -0.146, radius + 1.6);
      star.position.set(1.6, 7, radius + 6.5); star.target.position.set(0, 1.3, radius + 1.6);
      await tween(1300, (k) => {
        won.position.lerpVectors(a, p, k); won.position.y += Math.sin(Math.PI * k) * 0.7; won.quaternion.slerpQuaternions(q0, q1, k); cam.position.lerpVectors(c0, c1, k); look.lerpVectors(l0, l1, k); spot.intensity = 420 - 330 * k; star.intensity = 330 * k;
      });
      if (S.dead) return;
      state = 'win'; won.rotation.set(0, Math.PI, 0); spin = { a: Math.PI, to: Math.PI - 0.3 }; onState({ state, wine: wines[index] });
      const at = dust.attributes.position;
      tween(2600, (k) => { seed.forEach(([a0, rr, h, v], i) => at.setXYZ(i, Math.cos(a0 + k * 2) * rr * (0.5 + k * 0.6), h * 1.2 + k * v * 2.6, radius + 1.6 + Math.sin(a0 + k * 2) * rr * (0.5 + k * 0.6))); at.needsUpdate = true; gold.opacity = Math.sin(Math.PI * k) * 0.95; }, { curve: (t) => 1 - (1 - t) ** 2 });
    } finally { busy = false; }
  }
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag === null || !spin) return; spin.to += (e.clientX - drag) * 0.012; drag = e.clientX; });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  S.start();
  return { draw, get state() { return state; }, get busy() { return busy; }, dispose() { textures.forEach((t) => S.textures.push(t)); S.dispose(); } };
}
