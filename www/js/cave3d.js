// La cave virtuelle : on ouvre l'armoire, on tire une clayette, on prend une bouteille.
// Tout est fabriqué par le code (aucun modèle à télécharger) ; l'image n'est redessinée que quand quelque chose bouge.
import * as T from '../vendor/three.module.min.js';

const R = 0.375, GAP = 0.83, LAYER = 0.63; // 1 unité = 10 cm
// Taille de l'armoire d'après la place par clayette : une grande cave empile trois couches sur deux profondeurs.
function plan(cap) {
  const cols = cap <= 12 ? 6 : cap <= 30 ? 7 : 9, deep = cap > 30 ? 2 : 1, slots = [];
  const layers = Math.min(3, Math.max(1, Math.ceil(cap / deep / (cols - 0.4))));
  for (let d = 0; d < deep; d++) for (let l = 0; l < layers; l++) for (let c = 0; c < cols - (l % 2); c++) slots.push({ x: (c - (cols - 1 - (l % 2)) / 2) * GAP, y: 0.05 + R + l * LAYER, d });
  return { slots, W: cols * GAP + 0.42, D: deep === 2 ? 7.4 : 5, ROW: 1.15 + LAYER * (layers - 1), top: layers * LAYER };
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const LOOK = {
  rouge: { glass: 0x0d1a0c, foil: 0x6d1026, metal: 0.55 }, blanc: { glass: 0x7d7a22, foil: 0xc9b26a, metal: 0.7 }, rose: { glass: 0xe08d80, foil: 0xe9c6bd, metal: 0.6 },
  bulles: { glass: 0x10260f, foil: 0xc9a24a, metal: 0.9 }, moelleux: { glass: 0xb8741a, foil: 0x3a2412, metal: 0.5 }, autre: { glass: 0x1c1d20, foil: 0x33343a, metal: 0.6 },
};

// Casier du garage : une grille en bois, une bouteille par case.
const CELL = 0.96;
function planRack(cap) {
  const cols = Math.min(14, Math.max(3, Math.round(Math.sqrt(cap * 1.2)))), rows = Math.ceil(cap / cols), slots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push({ x: (c - (cols - 1) / 2) * CELL, y: r * CELL + 0.09 + R, d: 0 });
  return { rack: true, slots, cols, rows, W: cols * CELL + 0.12, D: 2.7, top: 0 };
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function woodTexture() {
  return canvas(512, 128, (g, w, h) => {
    g.fillStyle = '#b98654'; g.fillRect(0, 0, w, h);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      const y = rnd() * h, a = 0.03 + rnd() * 0.1;
      g.strokeStyle = rnd() < 0.6 ? `rgba(82,45,18,${a})` : `rgba(255,220,170,${a})`; g.lineWidth = 0.6 + rnd() * 2;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 70 + i) * 2.2 * rnd());
      g.stroke();
    }
  });
}
function wrap(g, text, max, lines) {
  const out = ['']; 
  for (const word of text.split(' ')) {
    const t = (out.at(-1) + ' ' + word).trim();
    if (g.measureText(t).width <= max || !out.at(-1)) out[out.length - 1] = t; else out.push(word);
  }
  if (out.length > lines) { out.length = lines; out[lines - 1] += '…'; }
  return out;
}
const labelTexture = (w, tint, k = 1) => canvas(512 * k, 400 * k, (g) => {
  const W0 = 512, H0 = 400; g.scale(k, k);
  const p = g.createLinearGradient(0, 0, W0, H0);
  p.addColorStop(0, '#f6eedd'); p.addColorStop(1, '#eadfc8'); g.fillStyle = p; g.fillRect(0, 0, W0, H0);
  g.strokeStyle = tint; g.lineWidth = 5; g.strokeRect(20, 20, W0 - 40, H0 - 40); g.lineWidth = 1.5; g.strokeRect(30, 30, W0 - 60, H0 - 60);
  g.textAlign = 'center'; g.fillStyle = '#2a1a14';
  g.font = "24px 'Young Serif', Georgia, serif";
  g.fillText(wrap(g, (w.producer || w.region || '').toUpperCase(), 350, 1)[0], W0 / 2, 84);
  const size = w.name.length > 26 ? 40 : 50;
  g.font = `${size}px 'Young Serif', Georgia, serif`; g.fillStyle = tint;
  const lines = wrap(g, w.name, 340, 3), y0 = 200 - ((lines.length - 1) * size * 1.1) / 2;
  lines.forEach((l, i) => g.fillText(l, W0 / 2, y0 + i * size * 1.1));
  g.fillStyle = '#2a1a14'; g.font = "44px 'Young Serif', Georgia, serif";
  if (w.vintage) g.fillText(String(w.vintage), W0 / 2, 330);
  g.font = '20px system-ui, sans-serif';
  if (w.producer && w.region) g.fillText(w.region, W0 / 2, 358);
});
const plateTexture = (text, sub) => canvas(512, 80, (g, w, h) => {
  g.fillStyle = '#15100f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f3dfc4'; g.textBaseline = 'middle'; g.font = '600 46px system-ui, sans-serif'; g.fillText(text, 22, h / 2 + 2, 340);
  g.textAlign = 'right'; g.fillStyle = '#d9a866'; g.fillText(sub, w - 22, h / 2 + 2);
});

// Pièce sombre avec quelques panneaux lumineux : ce sont eux qu'on voit briller sur le verre.
function environment(renderer) {
  const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
  const add = (c, k, x, y, z, a, b, d) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.scale.set(a, b, d); s.add(m); };
  add(0x2a1b14, 1, 0, 0, 0, 20, 14, 20);
  add(0xffe2bd, 14, -8, 2, 4, 0.2, 9, 1.6); add(0xffd2a0, 9, 8, 3, 2, 0.2, 7, 3); add(0xfff3e2, 10, 0, 6.8, 3, 7, 0.2, 2.4); add(0xffc48a, 5, 3, 1, 9.8, 1.2, 8, 0.2); add(0x8aa0c0, 1.6, -4, 2, 9.8, 3, 6, 0.2);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, 0.02);
  g.dispose(); box.dispose();
  return rt.texture;
}

export function createCellar({ root, cellars, colors, reduced, onState }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  root.append(renderer.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 0.1, 200), look = new T.Vector3();
  scene.environment = environment(renderer); scene.environmentIntensity = 0.55;

  /* ----- matières et formes partagées ----- */
  const wood = woodTexture();
  const M = {
    steel: new T.MeshStandardMaterial({ color: 0x2b2a2c, metalness: 0.7, roughness: 0.42 }),
    inside: new T.MeshStandardMaterial({ color: 0x1d1a19, metalness: 0.2, roughness: 0.75, side: T.DoubleSide }),
    wood: new T.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0 }),
    chrome: new T.MeshStandardMaterial({ color: 0xd8d4cf, metalness: 1, roughness: 0.22 }),
    pane: new T.MeshPhysicalMaterial({ color: 0x8c96a0, transparent: true, opacity: 0.13, roughness: 0.03, metalness: 0, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false }),
    led: new T.MeshBasicMaterial({ color: new T.Color(0xffd9a3).multiplyScalar(0.25) }),
  };
  // Verre teinté : clair au centre, sombre sur les bords, comme une bouteille pleine éclairée par derrière.
  const tint = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n float edge = pow(clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 1.3); diffuseColor.rgb *= mix(0.12, 1.15, edge);'); }; return m; };
  const bottleMats = Object.fromEntries(Object.entries(LOOK).map(([k, l]) => [k, {
    glass: tint(new T.MeshPhysicalMaterial({ color: l.glass, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5, ior: 1.5 })),
    foil: new T.MeshStandardMaterial({ color: l.foil, metalness: l.metal, roughness: 0.34 }),
  }]));
  const lathe = (pts, seg = 40) => new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), seg);
  const bordeaux = lathe([[0, 0.06], [0.2, 0.03], [0.34, 0], [R, 0.05], [R, 1.86], [0.362, 1.96], [0.31, 2.08], [0.215, 2.2], [0.16, 2.32], [0.147, 2.46], [0.145, 2.94], [0, 2.94]]);
  const flute = lathe([[0, 0.06], [0.2, 0.03], [0.34, 0], [R, 0.06], [R, 1.35], [0.362, 1.58], [0.31, 1.86], [0.24, 2.12], [0.185, 2.35], [0.16, 2.55], [0.155, 2.94], [0, 2.94]]);
  const foilG = lathe([[0.152, 2.36], [0.151, 2.96], [0.158, 2.97], [0.158, 3.03], [0.145, 3.05], [0, 3.05]], 28), foilB = lathe([[0.232, 2.16], [0.192, 2.36], [0.166, 2.56], [0.17, 2.7], [0.19, 2.78], [0.19, 2.98], [0.15, 3.05], [0, 3.06]], 28);
  const labelG = new T.CylinderGeometry(R + 0.004, R + 0.004, 1.02, 36, 1, true, Math.PI - 1.2, 2.4);
  const labelDown = labelG.clone(); // couchée, goulot vers nous : l'étiquette est retournée pour rester lisible
  { const uv = labelDown.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
  const box = new T.BoxGeometry(1, 1, 1);
  const labels = new Map(), textures = [wood];
  // en rayon, une petite étiquette suffit ; la grande n'est dessinée que pour la bouteille en main
  const labelMat = (w, k = 0.4) => {
    const id = w.id + k;
    if (!labels.has(id)) { const t = labelTexture(w, colors[w.color] === '#d9b843' ? '#7a5a10' : w.color === 'rouge' ? '#6d1026' : '#4a3a20', k); textures.push(t); labels.set(id, new T.MeshStandardMaterial({ map: t, roughness: 0.72 })); }
    return labels.get(id);
  };
  const mesh = (g, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = shadow; parent.add(o); return o; };
  function makeBottle(w) {
    const g = new T.Group(), m = bottleMats[w.color] || bottleMats.autre, champ = w.color === 'bulles';
    mesh(champ ? flute : bordeaux, m.glass, g); mesh(champ ? foilB : foilG, m.foil, g);
    g.userData = { wine: w, label: mesh(labelDown, labelMat(w), g, 0, champ ? 0.86 : 0.98, 0) };
    return g;
  }

  // chaque vin est visible au moins une fois, puis on complète avec les quantités
  const spread = (items, max) => {
    const list = items.slice(0, max); let room = max - list.length;
    return list.flatMap((x) => { const more = Math.min(room, x.qty - 1); room -= more; return Array(more + 1).fill(x.wine); });
  };
  function buildRack(c, { slots, cols, rows, W, D }) {
    const g = new T.Group(), H = rows * CELL + 0.12, s = c.shelves[0];
    g.position.x = x0 + W / 2 + 0.16; x0 += W + 1.3; scene.add(g);
    for (const z of [-D / 2 + 0.3, D / 2 - 0.3]) {
      for (let k = 0; k <= cols; k++) mesh(box, M.wood, g, (k - cols / 2) * CELL, H / 2, z, 0.1, H, 0.16);
      for (let k = 0; k <= rows; k++) mesh(box, M.wood, g, 0, k * CELL + 0.045, z + 0.02, W, 0.09, 0.18);
    }
    for (const x of [-W / 2, W / 2]) for (let k = 0; k <= rows; k += rows) mesh(box, M.wood, g, x, k * CELL + 0.05, 0, 0.1, 0.12, D - 0.4);
    const pt = plateTexture(c.name, `${s.qty} / ${c.cap}`); textures.push(pt);
    mesh(box, [M.steel, M.steel, M.steel, M.steel, new T.MeshBasicMaterial({ map: pt, color: 0xcccccc }), M.steel], g, 0, H + 0.3, D / 2 - 0.3, 2.9, 0.45, 0.06, false);
    const lamps = [-1, 1].map((k) => { const l = new T.PointLight(0xffd0a0, 0, H * 2 + 6, 1.4); l.position.set(k * W * 0.35, H * 0.8, D / 2 + 3); g.add(l); return l; });
    const bottles = spread(s.items, slots.length).map((w, k) => {
      const b = makeBottle(w); b.rotation.x = Math.PI / 2; b.position.set(slots[k].x, slots[k].y, -1.55); b.userData.home = b.position.clone(); g.add(b); return b;
    });
    return { ...c, g, door: null, H, W, D, top: 0, led: M.led.clone(), lamps, shelves: [{ ...s, g, bottles }] };
  }

  /* ----- armoires ----- */
  const sizes = cellars.map((c) => c.casier ? planRack(c.cap) : plan(Math.max(1, Math.round(c.cap / c.shelves.filter((s) => s.name).length)))), total = sizes.reduce((n, s) => n + s.W + 1.3, -0.98);
  let x0 = -total / 2;
  const cabs = cellars.map((c, ci) => {
    if (c.casier) return buildRack(c, sizes[ci]);
    const { slots, W, D: DEPTH, ROW, top } = sizes[ci], n = c.shelves.length, H = n * ROW + 0.4, g = new T.Group();
    g.position.x = x0 + W / 2 + 0.16; x0 += W + 1.3; scene.add(g);
    const t = 0.16, w2 = W / 2 + t / 2;
    mesh(box, M.steel, g, -w2, H / 2, 0, t, H + 2 * t, DEPTH); mesh(box, M.steel, g, w2, H / 2, 0, t, H + 2 * t, DEPTH);
    mesh(box, M.steel, g, 0, H + t / 2, 0, W, t, DEPTH); mesh(box, M.steel, g, 0, -t / 2, 0, W, t, DEPTH); mesh(box, M.inside, g, 0, H / 2, -DEPTH / 2 + 0.04, W, H, 0.08);
    const led = M.led.clone();
    for (const s of [-1, 1]) mesh(box, led, g, s * (W / 2 - 0.05), H / 2, DEPTH / 2 - 0.35, 0.05, H - 0.3, 0.07, false);
    const lamps = [0.8, 0.25].map((k) => { const l = new T.PointLight(0xffc98a, 0, H * 1.4 + 4, 1.4); l.position.set(0, H * k, DEPTH / 2 - 0.1); g.add(l); return l; });
    const door = new T.Group(); door.position.set(-W / 2 - t, H / 2, DEPTH / 2 + 0.07); g.add(door);
    const DW = W + 2 * t, DH = H + 2 * t, f = 0.24;
    mesh(box, M.steel, door, f / 2, 0, 0, f, DH, 0.12); mesh(box, M.steel, door, DW - f / 2, 0, 0, f, DH, 0.12); mesh(box, M.steel, door, DW / 2, DH / 2 - f / 2, 0, DW, f, 0.12); mesh(box, M.steel, door, DW / 2, -DH / 2 + f / 2, 0, DW, f, 0.12);
    mesh(box, M.pane, door, DW / 2, 0, 0, DW - 2 * f, DH - 2 * f, 0.04, false); mesh(new T.CylinderGeometry(0.05, 0.05, Math.min(3.2, DH * 0.5), 16), M.chrome, door, DW - 0.16, 0, 0.2);
    const shelves = c.shelves.map((s, i) => {
      const sg = new T.Group(); sg.position.y = H - 0.2 - (i + 1) * ROW + 0.1; g.add(sg);
      for (let z = -DEPTH / 2 + 0.45; z < DEPTH / 2 - 0.6; z += 0.72) mesh(box, M.wood, sg, 0, 0, z, W - 0.2, 0.07, 0.34);
      mesh(box, M.wood, sg, 0, 0.03, DEPTH / 2 - 0.42, W - 0.2, 0.24, 0.12);
      const pt = plateTexture(s.label, s.qty ? String(s.qty) : 'vide'); textures.push(pt);
      mesh(box, [M.steel, M.steel, M.steel, M.steel, new T.MeshBasicMaterial({ map: pt, color: 0xcccccc }), M.steel], sg, 0, 0.03, DEPTH / 2 - 0.345, 1.92, 0.3, 0.03, false);
      const all = spread(s.items, slots.length);
      const first = slots.filter((o) => o.y < 0.5 && !o.d).length;
      const bottles = all.map((w, k) => {
        const o = slots[k], b = makeBottle(w);
        b.rotation.x = Math.PI / 2; b.position.set(all.length < first ? (k - (all.length - 1) / 2) * GAP : o.x, o.y, DEPTH / 2 - 3.62 - o.d * 3.06);
        b.userData.home = b.position.clone(); b.userData.rear = !!o.d; b.visible = !o.d; sg.add(b); return b;
      });
      return { ...s, g: sg, bottles };
    });
    return { ...c, g, door, H, W, D: DEPTH, top, led, lamps, shelves };
  });
  const portrait = () => cam.aspect < 1.05 && cabs.length > 2;
  let near = 0; // sur un téléphone, une armoire à la fois : on glisse pour passer à l'autre
  const maxD = Math.max(...cabs.map((c) => c.D));
  const floor = mesh(new T.PlaneGeometry(80, 40), new T.MeshStandardMaterial({ color: 0x1a100c, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.6 }), scene, 0, -0.17, 0); floor.rotation.x = -Math.PI / 2;
  const maxH = Math.max(...cabs.map((c) => c.H));
  const spot = new T.SpotLight(0xffdcb4, 900, 60, 0.62, 0.8, 1.9); spot.position.set(5, maxH + 9, 15); spot.target.position.set(0, maxH * 0.4, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.03; scene.add(spot, spot.target);
  const key = new T.PointLight(0xfff0dc, 0, 16, 1.6); scene.add(key);
  const veil = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x0b0406, transparent: true, opacity: 0, depthWrite: false }), scene, 0, 0, 0, 200, 200, 1, false); veil.visible = false;

  /* ----- animation ----- */
  let raf = 0, dead = false; const tweens = new Set();
  const frame = (now) => {
    raf = 0;
    for (const t of [...tweens]) { t.t0 ??= now; const k = t.ms ? Math.min(1, (now - t.t0) / t.ms) : 1; t.fn(ease(k)); if (k === 1) { tweens.delete(t); t.done(); } }
    if (spin) { spin.a += (spin.to - spin.a) * 0.14; if (!reduced && !drag) spin.to += 0.0045; held.rotation.y = spin.a; }
    cam.lookAt(look); renderer.render(scene, cam);
    if (tweens.size || spin) draw();
  };
  function draw() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  const tween = (ms, fn) => new Promise((done) => { tweens.add({ ms: reduced ? 0 : ms, fn, done }); draw(); });
  const num = (ms, a, b, set) => tween(ms, (k) => set(a + (b - a) * k));
  const move = (ms, o, to) => { const a = o.clone(); return tween(ms, (k) => o.lerpVectors(a, to, k)); };

  /* ----- points de vue ----- */
  const fit = (w, h) => { const v = Math.tan((cam.fov * Math.PI) / 360); return Math.max(h / (2 * v), w / (2 * v * cam.aspect)); };
  const VIEWS = {
    home: () => { if (portrait()) { const c = cabs[near]; return [new T.Vector3(c.g.position.x + 0.8, c.H * 0.62, c.D / 2 + fit(c.W + 2.6, c.H * 1.3)), new T.Vector3(c.g.position.x, c.H * 0.42, 0)]; } return [new T.Vector3(0, maxH * 0.62, maxD / 2 + fit(total + 0.5, maxH * 1.25)), new T.Vector3(0, maxH * 0.42, 0)]; },
    open: () => { const c = cabs[cab]; return [new T.Vector3(c.g.position.x + 1.2, c.H * 0.62, c.D / 2 + fit(c.W + 0.9, c.H * 1.18)), new T.Vector3(c.g.position.x, c.H * 0.48, 0)]; },
    rack: () => { const c = cabs[cab]; return [new T.Vector3(c.g.position.x + 1.1, c.H * 0.66, c.D / 2 + fit(c.W + 0.8, c.H * 1.15)), new T.Vector3(c.g.position.x, c.H * 0.46, 0)]; },
    shelf: () => { if (cabs[cab].casier) return VIEWS.rack(); const c = cabs[cab], y = c.shelves[shelf].g.position.y, d = fit(c.W + 0.6, 4.6), z = c.D * 1.2 - 3.25; return [new T.Vector3(c.g.position.x, y + c.top + d * 0.74, z + 0.65 + d * 0.68), new T.Vector3(c.g.position.x, y + 0.1, z)]; },
  };
  const view = (ms, name) => { const [p, l] = VIEWS[name](); return Promise.all([move(ms, cam.position, p), move(ms, look, l)]); };

  let state = 'home', cab = -1, shelf = -1, held = null, spin = null, drag = null, busy = false;
  const emit = () => onState({ state, cab, shelf, cellar: cabs[cab], shelfData: cabs[cab]?.shelves[shelf], wine: held?.userData.wine });
  const act = (fn) => async (...a) => { if (busy || dead) return; busy = true; try { await fn(...a); } finally { busy = false; } };
  const doorAngle = (c, to, ms) => num(ms, c.door.rotation.y, to, (v) => { c.door.rotation.y = v; });
  const glow = (c) => (k) => { c.led.color.set(0xffd9a3).multiplyScalar(0.9 + 1.5 * k); c.lamps.forEach((l) => { l.intensity = 9 + 17 * k; }); };
  cabs.forEach((c) => glow(c)(0));
  const light = (c, on, ms) => num(ms, on ? 0 : 1, on ? 1 : 0, glow(c));

  const openCab = act(async (i) => {
    if (state !== 'home') return;
    cab = near = i; const c = cabs[i];
    if (c.casier) { shelf = 0; state = 'shelf'; emit(); cabs.forEach((x) => { if (x !== c) num(700, 0, 1, (k) => { x.g.position.z = -6 * k; }); }); await Promise.all([view(1300, 'rack'), light(c, true, 900)]); return; }
    state = 'open'; emit();
    const go = view(1500, 'open'), others = cabs.filter((x) => x !== c);
    others.forEach((x) => { num(700, 0, 1, (k) => { x.g.position.z = -6 * k; }); });
    await tween(260, () => {});
    await Promise.all([go, light(c, true, 900), doorAngle(c, -1.95, 1500)]);
  });
  const openShelf = act(async (i) => {
    if (state !== 'open') return;
    shelf = i; state = 'shelf'; emit();
    const s = cabs[cab].shelves[i], out = cabs[cab].D * 0.7;
    s.bottles.forEach((b) => { b.visible = true; });
    await Promise.all([view(1200, 'shelf'), num(1200, 0, 1, (k) => { s.g.position.z = out * k; }),
      ...s.bottles.map((b, k) => tween(1200, (t) => { b.rotation.y = Math.sin(t * Math.PI * 3 + k) * 0.05 * (1 - t); }))]); // les bouteilles roulent un peu
  });
  function slot() { // devant l'objectif
    const d = fit(2.6, 4.9), dir = look.clone().sub(cam.position).normalize(), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    return { p: cam.position.clone().addScaledVector(dir, d).addScaledVector(up, -1.0), d, dir };
  }
  const take = act(async (wineId, bottle) => {
    if (state !== 'shelf') return;
    const b = bottle || cabs[cab].shelves[shelf].bottles.find((x) => x.userData.wine.id === wineId);
    if (!b) return;
    held = b; state = 'bottle'; emit();
    b.userData.label.material = labelMat(b.userData.wine, 1);
    scene.attach(b);
    const { p, d, dir } = slot(), a = b.position.clone(), mid = a.clone().add(new T.Vector3(0, 2.4, 0.4)), q0 = b.quaternion.clone();
    const tilt = new T.Quaternion().copy(cam.quaternion), half = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), q1 = tilt.clone().multiply(half);
    veil.visible = true; veil.position.copy(cam.position).addScaledVector(dir, d + 1.6); veil.quaternion.copy(cam.quaternion);
    key.position.copy(cam.position).add(new T.Vector3(-2.5, 1.5, 0).applyQuaternion(cam.quaternion));
    let flipped = false;
    await tween(1250, (k) => {
      b.position.set(0, 0, 0).addScaledVector(a, (1 - k) ** 2).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(p, k * k);
      b.quaternion.slerpQuaternions(q0, q1, k);
      if (k > 0.5 && !flipped) { flipped = true; b.userData.label.geometry = labelG; }
      veil.material.opacity = 0.62 * k; key.intensity = 34 * k;
    });
    // un pivot aligné sur l'objectif permet de faire tourner la bouteille bien droite
    const pivot = new T.Group(); pivot.position.copy(p); pivot.quaternion.copy(tilt); scene.add(pivot); pivot.attach(b);
    spin = { a: Math.PI, to: Math.PI - 0.35, pivot }; b.rotation.set(0, spin.a, 0); draw();
  });
  const putBack = async () => {
    const b = held, s = cabs[cab].shelves[shelf]; scene.attach(b); scene.remove(spin.pivot); spin = null;
    s.g.attach(b); const a = b.position.clone(), q0 = b.quaternion.clone(), q1 = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), h = b.userData.home, mid = h.clone().add(new T.Vector3(0, 2.4, 0.4));
    let flipped = false; held = null; state = 'shelf'; emit();
    await tween(950, (k) => {
      b.position.set(0, 0, 0).addScaledVector(a, (1 - k) ** 2).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(h, k * k); b.quaternion.slerpQuaternions(q0, q1, k);
      if (k > 0.5 && !flipped) { flipped = true; b.userData.label.geometry = labelDown; }
      veil.material.opacity = 0.62 * (1 - k); key.intensity = 34 * (1 - k);
    });
    veil.visible = false;
  };
  const back = act(async () => {
    if (state === 'bottle') return putBack();
    if (state === 'shelf' && !cabs[cab].casier) {
      const s = cabs[cab].shelves[shelf]; state = 'open'; shelf = -1; emit();
      return Promise.all([view(1000, 'open'), num(1000, s.g.position.z, 0, (v) => { s.g.position.z = v; }).then(() => s.bottles.forEach((b) => { b.visible = !b.userData.rear; }))]);
    }
    if (state === 'open' || state === 'shelf') {
      const c = cabs[cab]; shelf = -1; state = 'home'; cab = -1; emit();
      cabs.filter((x) => x !== c).forEach((x) => { num(900, x.g.position.z, 0, (v) => { x.g.position.z = v; }); });
      return Promise.all([c.door && doorAngle(c, 0, 1100), light(c, false, 1100), view(1200, 'home')]);
    }
  });

  /* ----- doigts ----- */
  const ray = new T.Raycaster(), el = renderer.domElement;
  const up = (o, test) => { while (o && !test(o)) o = o.parent; return o; };
  function tap(e) {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    if (state === 'home') { const h = ray.intersectObjects(cabs.map((c) => c.g))[0]; if (h) openCab(cabs.findIndex((c) => up(h.object, (o) => o === c.g))); }
    else if (state === 'open') { const s = cabs[cab].shelves, h = ray.intersectObjects(s.map((x) => x.g))[0]; if (h) openShelf(s.findIndex((x) => up(h.object, (o) => o === x.g))); }
    else if (state === 'shelf') { const h = ray.intersectObjects(cabs[cab].shelves[shelf].bottles)[0]; if (h) { const b = up(h.object, (o) => o.userData.wine); take(b.userData.wine.id, b); } }
  }
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (spin) spin.to += (e.clientX - drag.last) * 0.012;
    drag.last = e.clientX;
  });
  el.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; if (!d) return;
    const dx = e.clientX - d.x, to = near - Math.sign(dx);
    if (!d.moved) tap(e); else if (state === 'home' && !busy && portrait() && Math.abs(dx) > 40 && cabs[to]) { near = to; view(550, 'home'); }
  });
  el.addEventListener('pointercancel', () => { drag = null; });

  const size = () => {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (!busy && state !== 'bottle') { const [p, l] = VIEWS[state](); cam.position.copy(p); look.copy(l); }
    draw();
  };
  const ro = new ResizeObserver(size); ro.observe(root); size();
  emit();
  // petite arrivée vers les armoires
  { const p = cam.position.clone(); cam.position.add(new T.Vector3(-3, 1.5, 9)); busy = true; move(1300, cam.position, p).then(() => { busy = false; }); }

  return {
    openCab, openShelf, take, back,
    get state() { return state; }, get busy() { return busy; },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); tweens.clear();
      scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [o.material].flat().forEach((m) => m.dispose()); } });
      textures.forEach((t) => t.dispose()); scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); el.remove();
    },
  };
}
