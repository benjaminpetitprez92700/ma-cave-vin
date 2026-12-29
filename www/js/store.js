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
export const getPhoto = (id) => tx('readonly', (s) => s.get(id)).catch(() => null);
export const setPhoto = (id, { full, thumb }) => tx('readwrite', (s) => s.put({ full, thumb }, id));
export const deletePhoto = (id) => tx('readwrite', (s) => s.delete(id)).catch(() => {});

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
    return { full: resize(img, 1000, 0.8), thumb: resize(img, 200, 0.75), scan: resize(img, 1568, 0.86) };
  } finally { URL.revokeObjectURL(url); }
}

const isJpeg = (s) => typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);

export async function exportText() {
  const photos = {};
  for (const w of state.wines) if (w.photo) { const p = await getPhoto(w.id); if (p) photos[w.id] = p; }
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
      if (p && isJpeg(p.full) && isJpeg(p.thumb)) s.put({ full: p.full, thumb: p.thumb }, w.id);
      else w.photo = 0;
    }
  });
  return replaceState(b.state);
}
