// Dégustation à l'aveugle en 3D : la bouteille cachée sous un sac de velours, qui se soulève au moment de la réponse.
import * as T from '../vendor/three.module.min.js';
import { SHAPES, canvas, tableTop, contactTexture, bottleKit, stage } from './stage3d.js';

const TOP = 3.5;
function velvet() {
  const map = canvas(1024, 1280, (g) => {
    g.fillStyle = '#5c1027'; g.fillRect(0, 0, 1024, 1280);
    for (let i = 0; i < 26000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,190,190,.05)' : 'rgba(0,0,0,.10)'; g.fillRect(Math.random() * 1024, Math.random() * 1280, 1.5, 3 + Math.random() * 5); }
    // le point d'interrogation brodé au fil d'or
    g.translate(512, 1280 * (1 - 1.02 / TOP)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "250px 'Young Serif', Georgia, serif";
    g.lineWidth = 16; g.strokeStyle = 'rgba(30,2,10,.55)'; g.strokeText('?', 4, 6); g.fillStyle = '#d8a94e'; g.fillText('?', 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.lineWidth = 2;
    const id = g.getImageData(0, 0, 1024, 1280), d = id.data; for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] > 120) { const n = ((((i >> 2) % 1024) + ((i >> 2) >> 10)) % 7) < 2 ? 0.66 : 1.06; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; } g.putImageData(id, 0, 0);
  });
  map.anisotropy = 8; return map;
}
// Un sac assez large pour toutes les formes de bouteilles : aucun indice ne dépasse.
function bagShape() {
  const wide = (y) => Math.max(...Object.values(SHAPES).flatMap((s) => [s.glass, s.foil]).map((pts) => { let r = 0; for (let i = 1; i < pts.length; i++) { const [[r0, y0], [r1, y1]] = [pts[i - 1], pts[i]]; if (y >= Math.min(y0, y1) - 0.03 && y <= Math.max(y0, y1) + 0.03) r = Math.max(r, r0, r1); } return r; }));
  const pts = [[0, 0.004], [0.3, 0.004]]; for (let y = 0.03; y <= 2.42; y += 0.045) pts.push([Math.max(0.24, wide(y) + 0.045), y]);
  for (const p of [[0.235, 2.5], [0.215, 2.6], [0.212, 2.66], [0.225, 2.72], [0.27, 2.84], [0.31, 2.98], [0.335, 3.12], [0.35, 3.24], [0.33, 3.25], [0.28, 3.12], [0.2, 3.09], [0, 3.09]]) pts.push(p);
  const g = new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), 180), at = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z), near = Math.exp(-(((y - 2.62) / 0.55) ** 2));
    const fold = Math.sin(a * 13 + Math.sin(y * 2.1) * 0.8) * 0.5 + Math.sin(a * 5 + y * 1.3) * 0.5, k = r ? 1 + (fold * (0.012 + 0.11 * near) + 0.02 * Math.sin(a * 3 + y * 4) * (1 - near)) + (y > 2.75 ? 0.10 * Math.sin(a * 9) : 0) : 1;
    at.setXYZ(i, x * k, y + (y > 3.15 ? 0.05 * Math.sin(a * 9 + 1) : 0), z * k); uv.setY(i, y / TOP);
  }
  g.computeVertexNormals(); return g;
}

export function createBlind({ root, colors, reduced }) {
  let onFrame = () => false;
  const S = stage({ root, reduced, fov: 32, onFrame: () => onFrame(), onSize: () => place() }), { scene, cam, look, tween, fit, el } = S;
  const { makeBottle, labelMat, mesh, textures } = bottleKit(colors, true);
  const slab = tableTop(3, 1.6), contact = contactTexture(), cloth = velvet(); S.textures.push(...slab.textures, contact, cloth);
  mesh(new T.BoxGeometry(30, 0.7, 15), slab.material, scene, 0, -0.35, 2.5);
  const flat = new T.PlaneGeometry(1.6, 1.6); flat.rotateX(-Math.PI / 2); mesh(flat, new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), scene, 0, 0.004, 0, 1, 1, 1, false);
  const bag = new T.Group(); bag.rotation.y = Math.PI; scene.add(bag);
  mesh(bagShape(), new T.MeshPhysicalMaterial({ map: cloth, bumpMap: cloth, bumpScale: 1.2, roughness: 0.85, sheen: 1, sheenRoughness: 0.4, sheenColor: 0xc05068, side: T.DoubleSide, envMapIntensity: 0.6 }), bag);
  const gold = new T.MeshStandardMaterial({ color: 0xd9a84a, metalness: 1, roughness: 0.34, envMapIntensity: 1.6 });
  for (const y of [2.6, 2.655]) { const t = mesh(new T.TorusGeometry(0.232, 0.026, 10, 60), gold, bag, 0, y, 0); t.rotation.x = Math.PI / 2; }
  for (const [x, len] of [[-0.05, 0.5], [0.06, 0.38]]) { // les deux bouts du cordon, avec leur pompon
    const c = new T.CatmullRomCurve3([[x * 0.4, 2.62, -0.25], [x * 1.6, 2.5, -0.33], [x * 2.4, 2.62 - len, -0.37]].map((p) => new T.Vector3(...p))); mesh(new T.TubeGeometry(c, 20, 0.015, 8), gold, bag);
    mesh(new T.ConeGeometry(0.042, 0.16, 16), gold, bag, x * 2.4, 2.55 - len, -0.375);
  }
  const spot = new T.SpotLight(0xffdcb0, 300, 40, 0.5, 0.85, 1.8); spot.position.set(-3, 9, 7); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; scene.add(spot, spot.target);
  const star = new T.SpotLight(0xfff1dc, 0, 30, 0.3, 0.7, 1.7); star.position.set(1.6, 7, 5); star.target.position.set(0, 1.3, 0); scene.add(star, star.target, new T.HemisphereLight(0xffe2c0, 0x200c0c, 0.5));
  const N = 90, dust = new T.BufferGeometry(), seed = Array.from({ length: N }, () => [Math.random() * 6.28, 0.5 + Math.random() * 1.4, Math.random(), 0.6 + Math.random()]); dust.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(N * 3), 3));
  const glow = new T.PointsMaterial({ color: 0xffcf7a, size: 0.05, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), sparks = new T.Points(dust, glow); sparks.frustumCulled = false; scene.add(sparks);

  let won = null, spin = null, drag = null, state = 'bag', busy = false;
  const place = () => { look.set(0, 0.35, 0); cam.position.set(0, 1.9, fit(3, 7.6)); S.draw(); };
  onFrame = () => { if (!spin) return false; spin.a += (spin.to - spin.a) * 0.14; if (!reduced && !drag) spin.to += 0.0045; won.rotation.y = spin.a; return true; };
  // le sac se soulève et la bouteille apparaît
  async function reveal(wine) {
    if (state !== 'bag' || busy) return; busy = true;
    won = makeBottle(wine); won.userData.label.material = labelMat(wine, 1); won.scale.setScalar(Math.min(1, won.userData.k)); won.rotation.y = Math.PI; won.visible = false; scene.add(won);
    await tween(1100, (k) => { spot.intensity = 300 - 230 * k; bag.rotation.z = Math.sin(k * 26) * 0.035 * k; });
    if (S.dead) return; won.visible = true;
    await tween(1700, (k) => { bag.position.y = 5.2 * k; bag.rotation.set(0.16 * k, Math.PI + 0.9 * k, 0); bag.scale.set(1 + 0.1 * Math.sin(k * 9) * k, 1 + 0.1 * k, 1); star.intensity = 330 * k; });
    if (S.dead) return; bag.visible = false; state = 'open'; spin = { a: Math.PI, to: Math.PI - 0.3 }; busy = false;
    const at = dust.attributes.position;
    tween(2600, (k) => { seed.forEach(([a0, rr, h, v], i) => at.setXYZ(i, Math.cos(a0 + k * 2) * rr * (0.5 + k * 0.6), h * 1.2 + k * v * 2.6, Math.sin(a0 + k * 2) * rr * (0.5 + k * 0.6))); at.needsUpdate = true; glow.opacity = Math.sin(Math.PI * k) * 0.95; }, { curve: (t) => 1 - (1 - t) ** 2 });
  }
  // à chaque réponse, le sac frémit
  const nudge = () => { if (state === 'bag' && !busy) tween(500, (k) => { bag.rotation.z = Math.sin(k * 18) * 0.03 * (1 - k); }); };
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag === null || !spin) return; spin.to += (e.clientX - drag) * 0.012; drag = e.clientX; });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
  S.start();
  return { reveal, nudge, get state() { return state; }, get busy() { return busy; }, dispose() { textures.forEach((t) => S.textures.push(t)); S.dispose(); } };
}
