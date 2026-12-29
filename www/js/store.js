// Sauvegarde sur l'appareil. La cave est dans localStorage + stockage natif (Capacitor Preferences) ;
// les photos, plus lourdes, sont dans IndexedDB.
import { emptyState, cleanState } from './logic.js';

const KEY = 'macave.save.v1';
export const plugin = (n) => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.[n] : null);

export let state = emptyState();

export async function load() {
  let raw = null;
  try { raw = (await plugin('Preferences')?.get({ key: KEY }))?.value; } catch { /* stockage natif indisponible */ }
  if (!raw) { try { raw = localStorage.getItem(KEY); } catch { /* navigation privée */ } }
  if (raw) {
    let ok = null;
    try { ok = cleanState(JSON.parse(raw)); } catch { /* illisible */ }
    if (ok) state = ok;
    else { try { localStorage.setItem(KEY + '.illisible', raw); } catch { /* rien à faire */ } }
  }
  navigator.storage?.persist?.().catch(() => {});
}

// Renvoie false si rien n'a pu être enregistré.
export async function save() {
  const s = JSON.stringify(state);
  let ok = false;
  try { localStorage.setItem(KEY, s); ok = true; } catch { /* plein */ }
  const p = plugin('Preferences');
  if (p) { try { await p.set({ key: KEY, value: s }); ok = true; } catch { ok = false; } }
  return ok;
}
export function replaceState(next) { state = next; return save(); }

let dbp;
const db = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open('macave', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos');
  r.onsuccess = () => res(r.result);
  r.onerror = () => { dbp = null; rej(r.error); };
}));
async function tx(mode, fn) {
  const t = (await db()).transaction('photos', mode), req = fn(t.objectStore('photos'));
  return new Promise((res, rej) => {
    t.oncomplete = () => res(req?.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
}
// Sous l'identifiant du vin : la photo principale, seule lue par les listes. Sous « id/s » : toutes ses photos, s'il y en a plusieurs.
const ALL = (id) => `${id}/s`, slim = ({ full, thumb, cropped, side }) => ({ full, thumb, ...(cropped && { cropped }), ...(['recto', 'verso', 'non'].includes(side) && { side }) }); // cropped : recadrage fait dans l'appli
export const MAX_SHOTS = 8;
export const getPhoto = (id) => tx('readonly', (s) => s.get(id)).catch(() => null);
export async function getShots(id) {
  const all = await tx('readonly', (s) => s.get(ALL(id))).catch(() => null); if (all?.shots?.length) return all;
  const one = await getPhoto(id); return { shots: one ? [one] : [], fav: 0 };
}
// Les étiquettes collées sur la bouteille en 3D, recto et verso : celles que tu as choisies, sinon ton dernier recadrage pour le recto. Une petite copie est gardée sous « id/e ».
const TAG = (id) => `${id}/e`;
export const pickLabel = (shots, side = 'recto') => shots.findLast((s) => s.side === side) || (side === 'recto' && shots.findLast((s) => s.cropped && !s.side)) || null;
async function tagOf(shots) {
  const out = {};
  for (const side of ['recto', 'verso']) { const s = pickLabel(shots, side); if (!s) continue; try { const i = await open(s.full), k = i.naturalWidth / i.naturalHeight; if (s.side || (k > 0.5 && k < 2.4)) out[side] = resize(i, 420, 0.82); } catch { /* photo illisible */ } } // une photo de la bouteille entière n'est pas une étiquette
  return out;
}
export async function getLabel(id) {
  let t = await tx('readonly', (s) => s.get(TAG(id))).catch(() => null);
  if (!t) { t = await tagOf((await getShots(id)).shots); await tx('readwrite', (s) => s.put(t, TAG(id))).catch(() => {}); }
  return t;
}
export const getLabelFull = async (id, side) => pickLabel((await getShots(id)).shots, side)?.full || null;
// La photo du moment, pour le mur des souvenirs : une par bouteille bue.
const MOMENT = (id) => `h/${id}`;
export const getMoment = (id) => getPhoto(MOMENT(id));
export const setMoment = (id, p) => tx('readwrite', (s) => (p ? s.put(slim(p), MOMENT(id)) : s.delete(MOMENT(id))));
function put(s, id, shots, fav, tag) {
  if (tag) s.put(tag, TAG(id)); else s.delete(TAG(id));
  if (!shots.length) { s.delete(id); return s.delete(ALL(id)); }
  s.put(slim(shots[fav] || shots[0]), id);
  return shots.length > 1 ? s.put({ shots: shots.map(slim), fav: shots[fav] ? fav : 0 }, ALL(id)) : s.delete(ALL(id));
}
export async function setShots(id, shots, fav = 0) { const tag = shots.length ? await tagOf(shots) : null; return tx('readwrite', (s) => put(s, id, shots, fav, tag)); }
export const deletePhoto = (id) => setShots(id, []).catch(() => {});

export async function open(src) { const img = new Image(); img.src = src; await img.decode(); return img; }
// Recadre une photo. x, y, w, h : cadre en fraction de l'image ; turn : degrés pour la redresser ; light : lumière et contraste rééquilibrés.
export async function crop(src, { x, y, w, h, turn = 0, light = true }) {
  const img = await open(src), W = img.naturalWidth, H = img.naturalHeight, k = Math.min(2, 1280 / Math.max(w * W, h * H)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * W * k)); c.height = Math.max(1, Math.round(h * H * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.scale(k, k); g.translate(W / 2 - x * W, H / 2 - y * H); g.rotate((turn * Math.PI) / 180); g.drawImage(img, -W / 2, -H / 2);
  if (light) {
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, hist = new Uint32Array(256), n = p.length / 4;
    for (let i = 0; i < p.length; i += 4) hist[Math.round(p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11)]++;
    const at = (part) => { let sum = 0; for (let v = 0; v < 256; v++) { sum += hist[v]; if (sum >= n * part) return v; } return 255; };
    const lo = Math.min(50, at(0.01)) * 0.8, hi = Math.max(175, at(0.985)), gain = 248 / (hi - lo); // retouche douce : les couleurs restent justes
    for (let i = 0; i < p.length; i += 4) for (let j = 0; j < 3; j++) p[i + j] = (p[i + j] - lo) * gain;
    g.putImageData(d, 0, 0);
  }
  const out = await open(c.toDataURL('image/jpeg', 0.88)); return { full: out.src, thumb: resize(out, 260, 0.8) };
}
function resize(img, max, q) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
export async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // scan : version plus nette, seulement pour l'analyse de l'étiquette (elle n'est pas gardée)
    return { full: resize(img, 1280, 0.8), thumb: resize(img, 200, 0.75), scan: resize(img, 1568, 0.86) };
  } finally { URL.revokeObjectURL(url); }
}

const isJpeg = (s) => typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);

export async function exportText() {
  const photos = {};
  for (const w of state.wines) if (w.photo) { const p = await getPhoto(w.id), all = await getShots(w.id); if (p) photos[w.id] = all.shots.length > 1 ? { ...p, ...all } : p; }
  for (const h of state.history) if (h.photo) { const p = await getMoment(h.id); if (p) photos[MOMENT(h.id)] = p; }
  return JSON.stringify({ app: 'ma-cave-vin', date: new Date().toISOString(), ...state, photos });
}
// Ouvre une sauvegarde sans rien changer ; applyBackup la met en place.
export function readBackup(textContent) {
  let raw;
  try { raw = JSON.parse(textContent); } catch { return null; }
  if (raw?.app !== 'ma-cave-vin') return null;
  const next = cleanState(raw);
  return next && { state: next, photos: raw.photos || {}, date: raw.date };
}
export async function applyBackup(b) {
  // Toutes les photos sont remplacées en une seule opération : en cas d'échec, les anciennes restent.
  await tx('readwrite', (s) => {
    s.clear();
    for (const w of b.state.wines) {
      const p = Object.hasOwn(b.photos, w.id) ? b.photos[w.id] : null;
      const ok = (x) => x && isJpeg(x.full) && isJpeg(x.thumb), all = (Array.isArray(p?.shots) ? p.shots : []).slice(0, MAX_SHOTS), many = all.length > 1 && all.every(ok);
      if (many) put(s, w.id, all, Number.isInteger(p.fav) ? p.fav : 0); else if (ok(p)) put(s, w.id, [p], 0);
      else w.photo = 0;
    }
    for (const h of b.state.history) if (h.photo) { const p = Object.hasOwn(b.photos, MOMENT(h.id)) ? b.photos[MOMENT(h.id)] : null; if (p && isJpeg(p.full) && isJpeg(p.thumb)) s.put(slim(p), MOMENT(h.id)); else h.photo = 0; }
  });
  return replaceState(b.state);
}
