// Ce que partagent les vues 3D : la scène, les bouteilles, leurs étiquettes et les animations.
import * as T from '../vendor/three.module.min.js';

export const R = 0.375; // rayon d'une bouteille ; 1 unité = 10 cm
const LOOK = {
  rouge: { lit: 0.12, glass: 0x12220f, foil: 0x6d1026, metal: 0.55 }, blanc: { lit: 0.42, glass: 0x5f6a1e, foil: 0xc9b26a, metal: 0.7 }, rose: { lit: 0.34, glass: 0xc9604e, foil: 0xe9c6bd, metal: 0.6 },
  bulles: { lit: 0.14, glass: 0x16301a, foil: 0xc9a24a, metal: 0.9 }, moelleux: { lit: 0.42, glass: 0x9c5410, foil: 0x3a2412, metal: 0.5 }, autre: { lit: 0.05, glass: 0x1c1d20, foil: 0x33343a, metal: 0.6 },
};

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function woodTexture() {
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
// Petite gravure au trait en haut de l'étiquette : un château, des vignes ou une grappe, toujours la même pour un vin donné.
function engraving(g, kind, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineWidth = 2; g.lineCap = g.lineJoin = 'round';
  const line = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); };
  if (kind === 0) {
    for (const [a, w, h] of [[-92, 34, 70], [58, 34, 70], [-58, 116, 48]]) { g.strokeRect(a, -h, w, h); for (let v = -h + 7; v < 0; v += 7) { g.globalAlpha = 0.3; line(a, v, a + w * 0.5, v); g.globalAlpha = 1; } }
    line(-96, -70, -75, -104, -54, -70); line(54, -70, 75, -104, 96, -70); line(-62, -48, -44, -72, 44, -72, 62, -48); line(-75, -104, -75, -116); line(75, -104, 75, -116);
    for (let a = -44; a < 50; a += 22) g.strokeRect(a - 4, -36, 8, 14); g.beginPath(); g.arc(0, -10, 8, Math.PI, 0); g.lineTo(8, 0); g.moveTo(-8, 0); g.lineTo(-8, -10); g.stroke();
    line(-140, 0, 140, 0); for (const a of [-124, -108, 112, 128]) { g.beginPath(); g.ellipse(a, -20, 7, 19, 0, 0, 7); g.stroke(); line(a, -2, a, -34); }
  } else if (kind === 1) {
    g.beginPath(); g.arc(34, -62, 20, 0, 7); g.stroke(); for (let a = 0; a < 6.2; a += 0.52) line(34 + Math.cos(a) * 26, -62 + Math.sin(a) * 26, 34 + Math.cos(a) * 34, -62 + Math.sin(a) * 34);
    g.beginPath(); g.moveTo(-140, -30); g.bezierCurveTo(-90, -78, -40, -40, 0, -34); g.bezierCurveTo(50, -28, 90, -62, 140, -36); g.stroke();
    for (let a = -6; a <= 6; a++) { const d = a * 25; g.beginPath(); g.moveTo(a * 9, -31); g.quadraticCurveTo(d * 0.6, -16, d, 4); g.stroke(); for (let q = 0.35; q < 1; q += 0.2) { g.beginPath(); g.arc(a * 9 + (d - a * 9) * q, -31 + 35 * q, 1 + 2.4 * q, 0, 7); g.stroke(); } }
  } else {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5 - r; c++) { g.beginPath(); g.arc((c - (4 - r) / 2) * 17, -70 + r * 15, 8.6, 0, 7); g.stroke(); g.beginPath(); g.arc((c - (4 - r) / 2) * 17 - 2, -72 + r * 15, 4, 3.4, 4.8); g.stroke(); }
    line(0, -80, 3, -106); for (const q of [-1, 1]) { g.beginPath(); g.moveTo(2, -92); g.bezierCurveTo(q * 24, -126, q * 58, -112, q * 60, -88); g.bezierCurveTo(q * 48, -80, q * 26, -78, 2, -92); g.stroke(); line(2, -92, q * 50, -94); }
  }
  g.restore();
}
const hash = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const serif = (n) => `${n}px 'Young Serif', Georgia, serif`;
// Dessine l'étiquette. metal : seulement les dorures, en blanc sur noir, pour qu'elles brillent.
function drawLabel(g, w, tint, metal) {
  const W0 = 512, H0 = 560, dark = w.color === 'bulles', h = hash(w.id + w.name), ink = dark ? '#ecd9ac' : '#2a1a14', paper = dark ? ['#1d2a22', '#111a15'] : h % 3 === 1 ? ['#fbfaf5', '#ece8dc'] : ['#f6ecd6', '#e6d8b9'];
  const gold = metal ? '#fff' : '#b88a34', text = (c) => (metal ? 'transparent' : c);
  if (metal) { g.fillStyle = '#000'; g.fillRect(0, 0, W0, H0); } else {
    const p = g.createLinearGradient(0, 0, W0, H0); p.addColorStop(0, paper[0]); p.addColorStop(1, paper[1]); g.fillStyle = p; g.fillRect(0, 0, W0, H0);
    for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(90,60,30,.05)' : 'rgba(255,255,255,.07)'; g.fillRect((i * 97 + h) % W0, (i * 193) % H0, 1 + i % 7, 1); } // grain du papier
  }
  g.strokeStyle = gold; g.lineWidth = 6; g.strokeRect(17, 17, W0 - 34, H0 - 34); g.lineWidth = 1.6; g.strokeRect(29, 29, W0 - 58, H0 - 58);
  g.strokeStyle = dark ? gold : text('#4a3428'); engraving(g, h % 3, W0 / 2, 170, 1.05);
  g.textAlign = 'center'; g.fillStyle = text(ink); g.font = serif(25); g.letterSpacing = '3px';
  g.fillText(wrap(g, (w.producer || w.region || '').toUpperCase(), 410, 1)[0], W0 / 2, 222); g.letterSpacing = '0px';
  g.strokeStyle = gold; g.lineWidth = 2; g.beginPath(); g.moveTo(150, 246); g.lineTo(236, 246); g.moveTo(276, 246); g.lineTo(362, 246); g.stroke(); g.fillStyle = gold; g.save(); g.translate(256, 246); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore();
  const size = w.name.length > 24 ? 44 : 56; g.font = serif(size); g.fillStyle = dark ? gold : text(tint);
  const lines = wrap(g, w.name, 400, 3), y0 = 340 - ((lines.length - 1) * size * 1.08) / 2; lines.forEach((l, i) => g.fillText(l, W0 / 2, y0 + i * size * 1.08));
  if (w.vintage) { g.fillStyle = gold; g.font = serif(46); g.fillText(String(w.vintage), W0 / 2, 470); }
  g.fillStyle = text(ink); g.font = '19px system-ui, sans-serif'; if (w.producer && w.region) g.fillText(wrap(g, w.region, 330, 1)[0], W0 / 2, 512);
}
const labelTexture = (w, tint, k = 1) => canvas(512 * k, 560 * k, (g) => { g.scale(k, k); drawLabel(g, w, tint); });
// rugosité (vert) et métal (bleu) : papier mat, dorures brillantes
const labelShine = (w, tint, k) => {
  const t = canvas(512 * k, 560 * k, (g, W, H) => { g.scale(k, k); drawLabel(g, w, tint, true); const d = g.getImageData(0, 0, W, H), p = d.data; for (let i = 0; i < p.length; i += 4) { const v = p[i]; p[i] = 0; p[i + 1] = 205 - v * 0.55; p[i + 2] = v * 0.95; } g.putImageData(d, 0, 0); });
  t.colorSpace = T.NoColorSpace; return t;
};
// Voile de poussière et traces de doigts : sans eux, le verre a l'air en plastique.
const dustTexture = () => {
  const t = canvas(256, 256, (g) => {
    g.fillStyle = 'rgb(0,26,0)'; g.fillRect(0, 0, 256, 256); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { const x = rnd() * 256, y = rnd() * 256, r = 14 + rnd() * 46, f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(0,120,0,${0.1 + rnd() * 0.16})`); f.addColorStop(1, 'rgba(0,120,0,0)'); g.fillStyle = f; for (const dx of [-256, 0, 256]) { g.save(); g.translate(dx, 0); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); } }
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(0,${150 + rnd() * 90},0,${0.25 + rnd() * 0.4})`; g.fillRect(rnd() * 256, rnd() * 256, 1, 1); }
  });
  t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
};
// Ombre de contact sous une bouteille debout.
export const contactTexture = () => canvas(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 20, 64, 64, 64); f.addColorStop(0, 'rgba(8,2,1,.85)'); f.addColorStop(0.45, 'rgba(8,2,1,.5)'); f.addColorStop(1, 'rgba(8,2,1,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });

// Images communes, chargées une fois : la vraie cave qui se reflète dans le verre et le bois (Poly Haven, CC0).
const shots = {};
export async function prepare() {
  const get = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  if (!shots.wood) [shots.env, shots.wood, shots.rough] = await Promise.all(['img/env.webp', 'img/wood.webp', 'img/wood-r.webp'].map(get));
}
const photo = (img, srgb, rx, ry) => { const t = new T.Texture(img); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.needsUpdate = true; return t; };
export function tableTop(rx, ry, tint = 0xffffff) {
  const map = shots.wood ? photo(shots.wood, true, rx, ry) : woodTexture(), rough = shots.rough && photo(shots.rough, false, rx, ry);
  return { textures: [map, rough].filter(Boolean), material: new T.MeshPhysicalMaterial({ map, color: tint, roughness: rough ? 0.9 : 0.55, roughnessMap: rough || null, bumpMap: rough || null, bumpScale: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.8 }) };
}

// Pièce sombre avec quelques panneaux lumineux : ce sont eux qu'on voit briller sur le verre.
export function environment(renderer) {
  const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
  const add = (c, k, x, y, z, a, b, d) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.scale.set(a, b, d); s.add(m); };
  add(0x2a1b14, 1, 0, 0, 0, 20, 14, 20);
  add(0xffe2bd, 14, -8, 2, 4, 0.2, 9, 1.6); add(0xffd2a0, 9, 8, 3, 2, 0.2, 7, 3); add(0xfff3e2, 10, 0, 6.8, 3, 7, 0.2, 2.4); add(0xffc48a, 5, 3, 1, 9.8, 1.2, 8, 0.2); add(0x8aa0c0, 1.6, -4, 2, 9.8, 3, 6, 0.2);
  if (shots.env) { // la photo est comprimée (racine cubique) pour garder l'éclat du soupirail
    const map = new T.Texture(shots.env); map.needsUpdate = true;
    s.add(new T.Mesh(new T.SphereGeometry(9, 48, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: { map: { value: map } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 u; void main(){ vec3 c = texture2D(map, vec2(1.0 - u.x, u.y)).rgb; gl_FragColor = vec4(c * c * c * 34.0 * vec3(1.15, 0.95, 0.75), 1.0); }' })));
  }
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, 0.02);
  g.dispose(); box.dispose();
  return rt.texture;
}

// Bouteilles et étiquettes. up : bouteilles debout (étiquette à l'endroit), sinon couchées goulot vers nous.
export function bottleKit(colors, up = false) {
  // Verre teinté et vin dedans : clair au centre, sombre sur les bords, plus transparent au-dessus du niveau du vin.
  const dust = dustTexture(), textures = [dust]; dust.repeat.set(2, 1);
  const tint = (m, lit) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float face = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), edge = pow(face, 1.4), full = smoothstep(2.53, 2.515, vH), line = smoothstep(0.02, 0.0, abs(vH - 2.525));
        vec3 body = diffuseColor.rgb; float side = normal.x, glow = exp(-pow((side + 0.42) * 4.2, 2.0)) * 0.55 + exp(-pow((side - 0.55) * 6.0, 2.0)) * 0.35;
        diffuseColor.rgb = mix(body * mix(0.35, 0.9, edge), body * mix(0.06, 0.72, edge) * (1.0 + glow), full) * (1.0 - 0.6 * line);
        totalEmissiveRadiance += body * ${lit.toFixed(2)} * full * (pow(face, 3.0) * 0.45 + glow) * smoothstep(-0.2, 1.9, vH);`);
    };
    return m;
  };
  const bottleMats = Object.fromEntries(Object.entries(LOOK).map(([k, l]) => [k, {
    glass: tint(new T.MeshPhysicalMaterial({ color: l.glass, roughness: 0.55, roughnessMap: dust, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.04, envMapIntensity: 1.35, ior: 1.52 }), l.lit),
    foil: new T.MeshPhysicalMaterial({ color: l.foil, metalness: l.metal, roughness: 0.42, bumpMap: dust, bumpScale: 1.2, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
  }]));
  const lathe = (pts, seg = 56) => new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), seg);
  // fond creux et bord arrondi, puis une épaule bien lisse
  const blown = (pts) => lathe([[0, 0.16], [0.12, 0.13], [0.22, 0.05], [0.29, 0.004], [0.325, 0.002], [0.358, 0.02], [R, 0.06], ...new T.SplineCurve(pts.map((p) => new T.Vector2(...p))).getPoints(38).map((p) => [Math.min(R, p.x), p.y]), [0, pts.at(-1)[1]]]);
  const bordeaux = blown([[R, 0.4], [R, 1.2], [R, 1.82], [0.36, 1.96], [0.305, 2.08], [0.215, 2.2], [0.16, 2.32], [0.147, 2.46], [0.145, 2.7], [0.145, 2.94]]);
  const flute = blown([[R, 0.4], [R, 0.9], [R, 1.33], [0.362, 1.58], [0.31, 1.86], [0.24, 2.12], [0.185, 2.35], [0.16, 2.55], [0.155, 2.94]]);
  const foilG = lathe([[0.158, 2.34], [0.163, 2.345], [0.163, 2.37], [0.155, 2.385], [0.152, 2.86], [0.166, 2.875], [0.17, 2.9], [0.17, 2.95], [0.16, 2.965], [0.157, 3.02], [0.148, 3.045], [0.13, 3.052], [0, 3.05]], 40), foilB = lathe([[0.232, 2.16], [0.192, 2.36], [0.166, 2.56], [0.17, 2.7], [0.19, 2.78], [0.19, 2.98], [0.15, 3.05], [0, 3.06]], 28);
  const labelG = new T.CylinderGeometry(R + 0.004, R + 0.004, 1.02, 36, 1, true, Math.PI - 1.2, 2.4);
  const labelDown = labelG.clone(); // couchée, goulot vers nous : l'étiquette est retournée pour rester lisible
  { const uv = labelDown.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
  const box = new T.BoxGeometry(1, 1, 1);
  const labels = new Map(), REST = up ? 0.75 : 0.4;
  // en rayon, une petite étiquette suffit ; la grande n'est dessinée que pour la bouteille en main
  const labelMat = (w, k = REST) => {
    const id = w.id + k;
    if (!labels.has(id)) {
      const c = colors[w.color] === '#d9b843' ? '#7a5a10' : w.color === 'rouge' ? '#6d1026' : '#4a3a20', map = labelTexture(w, c, k), shine = labelShine(w, c, k > 0.5 ? k : 0.3); map.anisotropy = 8; textures.push(map, shine);
      labels.set(id, new T.MeshStandardMaterial({ map, roughness: 1, roughnessMap: shine, metalness: 1, metalnessMap: shine, bumpMap: k > 0.5 ? map : null, bumpScale: 0.5, envMapIntensity: 1.1 }));
    }
    return labels.get(id);
  };
  const mesh = (g, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = shadow; parent.add(o); return o; };
  function makeBottle(w) {
    const g = new T.Group(), m = bottleMats[w.color] || bottleMats.autre, champ = w.color === 'bulles';
    mesh(champ ? flute : bordeaux, m.glass, g); mesh(champ ? foilB : foilG, m.foil, g);
    const k = Math.min({ 37.5: 0.8, 50: 0.88, 150: 1.26, 300: 1.4, 600: 1.4 }[w.size] || 1, up ? 1.4 : 1.1); g.scale.setScalar(k); // couchées côte à côte, les grandes n'ont pas plus de place
    g.userData = { wine: w, k, label: mesh(up ? labelG : labelDown, labelMat(w), g, 0, champ ? 0.86 : 0.98, 0) };
    return g;
  }
  return { makeBottle, labelMat, labelG, labelDown, mesh, box, textures };
}

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// Scène prête à l'emploi : elle n'est redessinée que lorsque quelque chose bouge.
export function stage({ root, reduced, fov = 34, onFrame, onSize }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  root.append(renderer.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(fov, 1, 0.1, 200), look = new T.Vector3();
  scene.environment = environment(renderer); scene.environmentIntensity = 0.55;
  let raf = 0, dead = false; const tweens = new Set(), textures = [];
  const frame = (now) => {
    raf = 0; if (dead) return;
    for (const t of [...tweens]) { t.t0 ??= now + t.wait; const k = t.ms ? Math.min(1, Math.max(0, now - t.t0) / t.ms) : 1; t.fn(t.ease(k)); if (k === 1) { tweens.delete(t); t.done(); } }
    const more = onFrame?.(now); cam.lookAt(look); renderer.render(scene, cam);
    if (tweens.size || more) draw();
  };
  function draw() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  const tween = (ms, fn, { wait = 0, curve = ease } = {}) => new Promise((done) => { tweens.add({ ms: reduced ? 0 : ms, wait: reduced ? 0 : wait, ease: curve, fn, done }); draw(); });
  const fit = (w, h) => { const v = Math.tan((cam.fov * Math.PI) / 360); return Math.max(h / (2 * v), w / (2 * v * cam.aspect)); };
  const size = () => {
    const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); onSize?.(); draw();
  };
  const ro = new ResizeObserver(size);
  return {
    renderer, scene, cam, look, draw, tween, fit, textures, el: renderer.domElement, start() { ro.observe(root); size(); }, get dead() { return dead; },
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); tweens.clear();
      scene.traverse((o) => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); [o.material].flat().forEach((m) => m.dispose()); } });
      textures.forEach((t) => t.dispose()); scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
