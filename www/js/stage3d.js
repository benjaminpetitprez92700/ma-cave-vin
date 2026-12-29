// Ce que partagent les vues 3D : la scène, les bouteilles, leurs étiquettes et les animations.
import * as T from '../vendor/three.module.min.js';
import { KINDS, bottleKind } from './logic.js';

export const R = 0.375; // rayon d'une bouteille ; 1 unité = 10 cm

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
// Ombre de contact sous une bouteille debout.
export const contactTexture = () => canvas(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 20, 64, 64, 64); f.addColorStop(0, 'rgba(8,2,1,.85)'); f.addColorStop(0.45, 'rgba(8,2,1,.5)'); f.addColorStop(1, 'rgba(8,2,1,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });

// Images communes, chargées une fois : la vraie cave qui se reflète dans le verre et le bois (Poly Haven, CC0).
const shots = {};
let poke = () => {}; // redessine la scène ouverte quand une image arrive en retard
// Tes vraies étiquettes, recadrées dans tes photos. list : [{ id, at, small(), full() }]
const real = new Map();
export async function realLabels(list) {
  const keep = new Map(list.map((x) => [x.id, x.at])); for (const [id, x] of real) if (keep.get(id) !== x.at) real.delete(id);
  await Promise.all(list.filter((x) => !real.has(x.id)).map(async (x) => { const t = await x.small().catch(() => null), got = {}; for (const side of ['recto', 'verso']) if (t?.[side]) { const i = new Image(); i.src = t[side]; try { await i.decode(); got[side] = i; } catch { /* étiquette dessinée à la place */ } } real.set(x.id, { at: x.at, full: x.full, ...got }); }));
}
// Posée entière sur la bouteille, à ses vraies proportions ; ce qui dépasse reste transparent.
function realTexture(r, k, side = 'recto') {
  const W = Math.round(512 * k), H = Math.round(560 * k), put = (g, i) => { const s = Math.min(W / i.width, H / i.height) * (side === 'verso' ? 0.86 : 1), w = i.width * s, h = i.height * s; g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.save(); g.beginPath(); g.roundRect((W - w) / 2 + 1, (H - h) / 2 + 1, w - 2, h - 2, W * 0.012); g.clip(); g.drawImage(i, (W - w) / 2, (H - h) / 2, w, h); g.restore(); };
  let g0; const t = canvas(W, H, (g) => { g0 = g; put(g, r[side]); }); t.anisotropy = 8;
  if (k > 0.7) r.full(side).then(async (src) => { if (!src) return; const i = new Image(); i.src = src; await i.decode(); put(g0, i); t.needsUpdate = true; poke(); }).catch(() => {});
  return t;
}
export async function prepare({ empty = false } = {}) {
  const get = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  if (!shots.skins) { const all = await Promise.all(KINDS.map((k) => get(`img/bottles/${k}.webp`))); shots.skins = Object.fromEntries(KINDS.map((k, i) => [k, all[i]])); }
  if (empty && !shots.empty) { const all = await Promise.all(KINDS.map((k) => get(`img/bottles/e-${k}.webp`))); shots.empty = Object.fromEntries(KINDS.map((k, i) => [k, all[i]])); }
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
// Profils (rayon, hauteur) : les mêmes que ceux des bouteilles calculées dans Blender, dont l'image habille la forme.
export const SHAPES = {"bordeaux":{"glass":[[0.0,0.2],[0.1,0.18],[0.19,0.1],[0.25,0.03],[0.3,0.004],[0.33,0.004],[0.358,0.022],[0.375,0.07],[0.375,0.1],[0.375,0.4],[0.375,0.7],[0.375,0.7484],[0.375,0.7969],[0.375,0.8453],[0.375,0.8938],[0.375,0.9422],[0.375,0.9907],[0.375,1.0391],[0.375,1.0876],[0.375,1.136],[0.375,1.1844],[0.375,1.2329],[0.375,1.2813],[0.375,1.3298],[0.375,1.3782],[0.375,1.4267],[0.375,1.4751],[0.375,1.5236],[0.375,1.572],[0.375,1.6204],[0.375,1.6689],[0.375,1.7173],[0.375,1.7658],[0.3748,1.8142],[0.3718,1.8627],[0.3665,1.9111],[0.3543,1.9596],[0.3358,2.008],[0.3056,2.0564],[0.2663,2.1049],[0.2292,2.1533],[0.1931,2.2018],[0.1743,2.2502],[0.1632,2.2987],[0.1558,2.3471],[0.1522,2.3956],[0.15,2.444],[0.1484,2.4924],[0.1472,2.5409],[0.1462,2.5893],[0.1453,2.6378],[0.1444,2.6862],[0.1435,2.7347],[0.1429,2.7831],[0.1423,2.8316],[0.142,2.88],[0.142,2.9],[0.15999999999999998,2.905],[0.15999999999999998,2.97],[0.148,2.985],[0.13199999999999998,3.0]],"foil":[[0.1794,2.3],[0.1809,2.303],[0.1727,2.312],[0.1661,2.3491],[0.1603,2.3861],[0.1591,2.4232],[0.1579,2.4603],[0.1568,2.4973],[0.1556,2.5344],[0.1544,2.5715],[0.1534,2.6085],[0.1528,2.6456],[0.1523,2.6827],[0.1518,2.7197],[0.1513,2.7568],[0.1507,2.7939],[0.1502,2.8309],[0.1497,2.868],[0.158,2.876],[0.1665,2.884],[0.17,2.896],[0.1705,2.93],[0.17,2.962],[0.1665,2.974],[0.1615,2.98],[0.161,2.99],[0.1605,3.004],[0.157,3.017],[0.15,3.025],[0.138,3.029],[0.08,3.03],[0.0,3.03]]},"bourgogne":{"glass":[[0.0,0.2],[0.1,0.18],[0.19,0.1],[0.25,0.03],[0.3,0.004],[0.33,0.004],[0.358,0.022],[0.375,0.07],[0.375,0.1],[0.375,0.4],[0.375,0.7],[0.375,0.7484],[0.375,0.7969],[0.375,0.8453],[0.375,0.8938],[0.375,0.9422],[0.375,0.9907],[0.375,1.0391],[0.375,1.0876],[0.375,1.136],[0.375,1.1844],[0.375,1.2329],[0.375,1.2813],[0.375,1.3298],[0.3748,1.3782],[0.3724,1.4267],[0.3683,1.4751],[0.3635,1.5236],[0.3563,1.572],[0.3471,1.6204],[0.3368,1.6689],[0.3261,1.7173],[0.3136,1.7658],[0.2998,1.8142],[0.2856,1.8627],[0.2719,1.9111],[0.2582,1.9596],[0.2443,2.008],[0.2309,2.0564],[0.2185,2.1049],[0.2074,2.1533],[0.1966,2.2018],[0.1866,2.2502],[0.178,2.2987],[0.1711,2.3471],[0.1653,2.3956],[0.1601,2.444],[0.1556,2.4924],[0.152,2.5409],[0.1496,2.5893],[0.1476,2.6378],[0.1458,2.6862],[0.1443,2.7347],[0.1431,2.7831],[0.1423,2.8316],[0.142,2.88],[0.142,2.9],[0.15999999999999998,2.905],[0.15999999999999998,2.97],[0.148,2.985],[0.13199999999999998,3.0]],"foil":[[0.1918,2.3],[0.1933,2.303],[0.185,2.312],[0.1787,2.3491],[0.1753,2.3861],[0.1719,2.4232],[0.1685,2.4603],[0.1651,2.4973],[0.1617,2.5344],[0.1583,2.5715],[0.1567,2.6085],[0.1558,2.6456],[0.1548,2.6827],[0.1538,2.7197],[0.1528,2.7568],[0.1518,2.7939],[0.1508,2.8309],[0.1498,2.868],[0.158,2.876],[0.1665,2.884],[0.17,2.896],[0.1705,2.93],[0.17,2.962],[0.1665,2.974],[0.1615,2.98],[0.161,2.99],[0.1605,3.004],[0.157,3.017],[0.15,3.025],[0.138,3.029],[0.08,3.03],[0.0,3.03]]},"flute":{"glass":[[0.0,0.2],[0.09066666666666667,0.18],[0.17226666666666668,0.1],[0.22666666666666668,0.03],[0.272,0.004],[0.2992,0.004],[0.3245866666666667,0.022],[0.34,0.07],[0.34,0.1],[0.34,0.4],[0.34,0.7],[0.34,0.7484],[0.34,0.7969],[0.34,0.8453],[0.34,0.8938],[0.34,0.9422],[0.3399,0.9907],[0.3398,1.0391],[0.3397,1.0876],[0.3395,1.136],[0.3393,1.1844],[0.3391,1.2329],[0.3388,1.2813],[0.3384,1.3298],[0.338,1.3782],[0.3366,1.4267],[0.3336,1.4751],[0.3294,1.5236],[0.3247,1.572],[0.3199,1.6204],[0.3141,1.6689],[0.3073,1.7173],[0.2999,1.7658],[0.2921,1.8142],[0.2843,1.8627],[0.2757,1.9111],[0.2666,1.9596],[0.2573,2.008],[0.248,2.0564],[0.2391,2.1049],[0.2303,2.1533],[0.2215,2.2018],[0.2128,2.2502],[0.2045,2.2987],[0.1969,2.3471],[0.19,2.3956],[0.1833,2.444],[0.1771,2.4924],[0.1713,2.5409],[0.166,2.5893],[0.1613,2.6378],[0.157,2.6862],[0.1529,2.7347],[0.1492,2.7831],[0.1459,2.8316],[0.143,2.88],[0.143,2.9],[0.16099999999999998,2.905],[0.16099999999999998,2.97],[0.149,2.985],[0.13299999999999998,3.0]],"foil":[[0.2174,2.3],[0.2189,2.303],[0.2108,2.312],[0.2044,2.3491],[0.1993,2.3861],[0.1947,2.4232],[0.1902,2.4603],[0.1856,2.4973],[0.181,2.5344],[0.1765,2.5715],[0.1719,2.6085],[0.1685,2.6456],[0.1657,2.6827],[0.1628,2.7197],[0.16,2.7568],[0.1571,2.7939],[0.1543,2.8309],[0.1514,2.868],[0.158,2.876],[0.1665,2.884],[0.17,2.896],[0.1705,2.93],[0.17,2.962],[0.1665,2.974],[0.1615,2.98],[0.161,2.99],[0.1605,3.004],[0.157,3.017],[0.15,3.025],[0.138,3.029],[0.08,3.03],[0.0,3.03]]},"champenoise":{"glass":[[0.0,0.2],[0.1,0.18],[0.19,0.1],[0.25,0.03],[0.3,0.004],[0.33,0.004],[0.358,0.022],[0.375,0.07],[0.375,0.1],[0.375,0.4],[0.375,0.7],[0.375,0.7484],[0.375,0.7969],[0.375,0.8453],[0.375,0.8938],[0.375,0.9422],[0.375,0.9907],[0.375,1.0391],[0.375,1.0876],[0.375,1.136],[0.375,1.1844],[0.375,1.2329],[0.375,1.2813],[0.3736,1.3298],[0.3704,1.3782],[0.3661,1.4267],[0.3615,1.4751],[0.3555,1.5236],[0.3481,1.572],[0.3398,1.6204],[0.3309,1.6689],[0.3216,1.7173],[0.3109,1.7658],[0.299,1.8142],[0.2866,1.8627],[0.2743,1.9111],[0.2628,1.9596],[0.2514,2.008],[0.24,2.0564],[0.2289,2.1049],[0.2187,2.1533],[0.2097,2.2018],[0.2016,2.2502],[0.194,2.2987],[0.1871,2.3471],[0.1809,2.3956],[0.1756,2.444],[0.171,2.4924],[0.1668,2.5409],[0.1632,2.5893],[0.1601,2.6378],[0.1577,2.6862],[0.1558,2.7347],[0.1541,2.7831],[0.1528,2.8316],[0.152,2.88],[0.152,2.9],[0.16999999999999998,2.905],[0.16999999999999998,2.97],[0.158,2.985],[0.142,3.0]],"foil":[[0.2797,1.92],[0.2717,1.9442],[0.265,1.9685],[0.26,1.9927],[0.2564,2.017],[0.2532,2.0412],[0.2494,2.0655],[0.2441,2.0897],[0.2372,2.1139],[0.2297,2.1382],[0.2226,2.1624],[0.217,2.1867],[0.2138,2.2109],[0.2126,2.2352],[0.2111,2.2594],[0.2083,2.2836],[0.2039,2.3079],[0.1984,2.3321],[0.193,2.3564],[0.1887,2.3806],[0.1861,2.4048],[0.1846,2.4291],[0.1836,2.4533],[0.1829,2.4776],[0.1807,2.5018],[0.1771,2.5261],[0.1731,2.5503],[0.1699,2.5745],[0.1683,2.5988],[0.1681,2.623],[0.1685,2.6473],[0.1683,2.6715],[0.1674,2.6958],[0.1652,2.72],[0.176,2.74],[0.198,2.78],[0.204,2.84],[0.204,2.95],[0.196,3.03],[0.165,3.075],[0.09,3.09],[0.0,3.09]]}};
// Une bouteille bue : même verre, sans bouchon, avec ce qui reste de la capsule (mêmes mesures que tools/bouteilles/vides.json).
const LIP = [[0.147, 2.74], [0.15, 2.758], [0.165, 2.772], [0.169, 2.79], [0.169, 2.86], [0.164, 2.882], [0.151, 2.892], [0.149, 2.93], [0.143, 2.945]];
const EMPTY = Object.fromEntries(Object.entries(SHAPES).map(([k, s]) => { const foil = s.foil.filter((p) => p[1] < (k === 'champenoise' ? 2.42 : 2.7)), [r, y] = foil.at(-1); return [k, { glass: [...s.glass.filter((p) => p[1] < 2.7), ...LIP], foil: [...foil, [r - 0.006, y + 0.004]] }]; }));
const ETIQ = { bordeaux: [R, 0.98, 1.02], bourgogne: [R, 0.74, 1.0], flute: [0.34, 0.76, 1.02], champenoise: [R, 0.7, 0.96] }; // étiquette : rayon, hauteur de son centre, taille
export function bottleKit(colors, up = false, rest = up ? 0.75 : 0.4) {
  const textures = [], skins = {}, forms = {};
  // Une bouteille est ronde : son image ne change pas quand elle tourne. On lit donc le rendu photo selon l'angle entre
  // la surface et l'œil, la lumière de la scène l'éclaire plus ou moins, et l'étiquette tourne par-dessus.
  // held : bouteille réservée, sa capsule devient violette.
  const skin = (kind, held, empty) => {
    const pics = empty ? shots.empty : shots.skins, id = kind + (held ? '+' : '') + (empty ? '-' : ''); if (skins[id]) return skins[id];
    const map = new T.Texture(pics?.[kind] || undefined); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = !!pics?.[kind]; textures.push(map);
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0, ior: 1.5, envMapIntensity: 0.7 });
    m.onBeforeCompile = (s) => {
      s.uniforms.skin = { value: map }; s.uniforms.cap = { value: held ? SHAPES[kind.split('-')[1]].foil[0][1] : 99 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vAxis; varying vec3 vRad;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAxis = normalMatrix * vec3(0.0, 1.0, 0.0); vRad = normalMatrix * vec3(position.x, 0.0, position.z);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D skin; uniform float cap; varying vec3 vObj; varying vec3 vAxis; varying vec3 vRad;')
        .replace('#include <opaque_fragment>', `
          vec3 ax = normalize(vAxis), eye = normalize(vViewPosition);
          // goulot pointé vers l'œil : on garde des reflets droits au lieu de les ouvrir en éventail
          vec3 across = normalize(mix(normalize(cross(ax, eye) + vec3(1e-5)), normalize(vec3(1.0, 0.0, 0.0) - ax * ax.x + vec3(1e-5)), smoothstep(0.6, 0.9, abs(dot(ax, eye)))));
          float r0 = length(vObj.xz), turn = dot(normalize(vRad + vec3(1e-6)), across);
          vec3 shot = texture2D(skin, vec2(0.5 + turn * r0 / 0.8, clamp(vObj.y / 3.2, 0.004, 0.945))).rgb;
          if (vObj.y > cap) shot = vec3(0.30, 0.13, 0.95) * (0.22 + 1.5 * dot(shot, vec3(0.5, 0.35, 0.15))) + vec3(0.5) * smoothstep(0.35, 0.9, dot(shot, vec3(0.3333)));
          float lum = dot(totalDiffuse, vec3(0.3333)), level = 0.05 + 1.25 * (1.0 - exp(-1.5 * lum));
          outgoingLight = (shot + shot * shot * shot * 0.7) * level + totalSpecular * 0.4;
          #include <opaque_fragment>`);
    };
    return (skins[id] = m);
  };
  const lathe = (pts, seg = 56) => new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), seg);
  const form = (name, empty) => {
    const id = name + (empty ? '-' : ''), shape = (empty ? EMPTY : SHAPES)[name]; if (forms[id]) return forms[id];
    const [r, y, h] = ETIQ[name], labelUp = new T.CylinderGeometry(r + 0.004, r + 0.004, h, 40, 1, true, Math.PI - 1.2, 2.4), labelDown = labelUp.clone(); // couchée, goulot vers nous : l'étiquette est retournée pour rester lisible
    const uv = labelDown.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i));
    // verre et capsule ne font qu'une forme : deux fois moins de travail pour le téléphone
    const parts = [lathe(shape.glass), lathe(shape.foil, 44)], whole = new T.BufferGeometry(), n0 = parts[0].attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) whole.setAttribute(k, new T.Float32BufferAttribute(parts.flatMap((p) => [...p.attributes[k].array]), parts[0].attributes[k].itemSize));
    whole.setIndex([...parts[0].index.array, ...[...parts[1].index.array].map((i) => i + n0)]); parts.forEach((p) => p.dispose());
    const top = new T.CircleGeometry(empty ? 0.132 : name === 'champenoise' ? 0.13 : 0.146, 32); top.rotateX(-Math.PI / 2); top.translate(0, empty ? 2.94 : shape.foil.at(-1)[1] + 0.0015, 0);
    return (forms[id] = { whole, top, labelUp, labelDown, y });
  };
  // Le dessus de la capsule : un disque estampé, celui qu'on voit quand la bouteille est couchée.
  const tops = {};
  const topMat = (kind, held) => {
    const id = kind + (held ? '+' : ''); if (tops[id]) return tops[id];
    const champ = kind === 'bulles-champenoise', [c, line] = held ? ['#7446f0', '#efe6ff'] : { 'rouge-bordeaux': ['#6b1129', '#d3a552'], 'rouge-bourgogne': ['#5d1322', '#d3a552'], 'blanc-flute': ['#2c5a35', '#d9bf74'], 'rose-bordeaux': ['#d9b3a8', '#f4e2d3'], 'autre-bourgogne': ['#2e2e33', '#a9a6a0'] }[kind] || ['#c2a04c', '#fbe9b2'];
    const draw = (bump) => canvas(128, 128, (g) => {
      g.fillStyle = bump ? '#808080' : c; g.fillRect(0, 0, 128, 128); if (!bump) { const f = g.createRadialGradient(50, 44, 4, 64, 64, 66); f.addColorStop(0, 'rgba(255,240,215,.34)'); f.addColorStop(0.6, 'rgba(255,240,215,0)'); f.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
      g.strokeStyle = g.fillStyle = bump ? '#fff' : line; g.lineWidth = 2.5; for (const r of champ ? [54, 30] : [50, 45]) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
      if (champ) for (let a = 0; a < 4; a++) { g.save(); g.translate(64, 64); g.rotate(a * Math.PI / 2 + 0.78); g.fillRect(-1.5, 30, 3, 26); g.restore(); }
      for (let a = 0; !champ && a < 40; a++) { g.save(); g.translate(64, 64); g.rotate(a * Math.PI / 20); g.fillRect(-0.8, 54, 1.6, 5); g.restore(); }
      g.lineWidth = 2; engraving(g, 2, 64, champ ? 98 : 103, champ ? 0.42 : 0.62);
    });
    const map = draw(false), bump = draw(true); textures.push(map, bump);
    return (tops[id] = new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.5, emissive: held ? 0x3a1ca0 : 0, metalness: held ? 0.2 : 0.55, roughness: 0.36, envMapIntensity: 1.4 }));
  };
  const box = new T.BoxGeometry(1, 1, 1);
  const labels = new Map(), REST = rest, hole = new T.MeshBasicMaterial({ color: 0x120a07 });
  // en rayon, une petite étiquette suffit ; la grande n'est dessinée que pour la bouteille en main
  const labelMat = (w, k = REST) => {
    const id = w.id + k;
    if (k === 1) sharpen(w);
    if (!labels.has(id) && real.get(w.id)?.recto) {
      const map = realTexture(real.get(w.id), k); textures.push(map); labels.set(id, new T.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.62, metalness: 0, envMapIntensity: 0.9 }));
    }
    if (!labels.has(id)) {
      const c = colors[w.color] === '#d9b843' ? '#7a5a10' : w.color === 'rouge' ? '#6d1026' : '#4a3a20', map = labelTexture(w, c, k), shine = labelShine(w, c, k > 0.5 ? k : 0.3); map.anisotropy = 8; textures.push(map, shine);
      labels.set(id, new T.MeshStandardMaterial({ map, roughness: 1, roughnessMap: shine, metalness: 1, metalnessMap: shine, bumpMap: k > 0.5 ? map : null, bumpScale: 0.5, envMapIntensity: 1.1 }));
    }
    return labels.get(id);
  };
  const mesh = (g, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = shadow; parent.add(o); return o; };
  // le verso, seulement quand il a été photographié ; il devient net quand la bouteille est en main
  const versos = new Map();
  const versoMat = (w) => { if (!versos.has(w.id)) { const map = realTexture(real.get(w.id), Math.min(0.5, REST), 'verso'); textures.push(map); versos.set(w.id, new T.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.62, metalness: 0, envMapIntensity: 0.9 })); } return versos.get(w.id); };
  function sharpen(w) { const m = real.get(w.id)?.verso && versoMat(w); if (!m || m.userData.sharp) return; m.userData.sharp = true; m.map.dispose(); m.map = realTexture(real.get(w.id), 1, 'verso'); textures.push(m.map); }
  // rend la mémoire d'une étiquette qu'on ne voit plus ; elle se recharge toute seule si on y revient
  const forget = (w) => { for (const k of [REST, 1]) { const m = labels.get(w.id + k); if (m) { m.map?.dispose(); m.roughnessMap?.dispose(); m.dispose(); } } };
  function makeBottle(w, held = false, empty = false) {
    const g = new T.Group(), kind = bottleKind(w), m = skin(kind, held, empty), f = form(kind.split('-')[1], empty);
    mesh(f.whole, m, g); mesh(f.top, empty ? hole : topMat(kind, held), g, 0, 0, 0, 1, 1, 1, false);
    const k = Math.min({ 37.5: 0.8, 50: 0.88, 150: 1.26, 300: 1.4, 600: 1.4 }[w.size] || 1, up ? 1.4 : 1.1); g.scale.setScalar(k); // couchées côte à côte, les grandes n'ont pas plus de place
    g.userData = { wine: w, k, form: f, label: mesh(up ? f.labelUp : f.labelDown, labelMat(w), g, 0, f.y, 0) };
    if (real.get(w.id)?.verso) mesh(f.labelUp, versoMat(w), g, 0, f.y, 0).rotation.y = Math.PI;
    return g;
  }
  return { makeBottle, labelMat, forget, mesh, box, textures };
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
  poke = draw;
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
