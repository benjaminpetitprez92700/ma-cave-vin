// Règles de la cave, sans interface : tout ce fichier est testé par tools/logic.test.mjs.

export const COLORS = {
  rouge: { label: 'Rouge', hex: '#8e1b3a', keep: [3, 10] },
  blanc: { label: 'Blanc', hex: '#d9b843', keep: [1, 5] },
  rose: { label: 'Rosé', hex: '#e58a86', keep: [0, 2] },
  bulles: { label: 'Pétillant', hex: '#a9b665', keep: [1, 5] },
  moelleux: { label: 'Moelleux', hex: '#c77a1c', keep: [4, 20] },
  autre: { label: 'Autre', hex: '#7b7480', keep: null },
};
export const STATUS = {
  depasse: 'Date dépassée', vite: 'À boire vite', pret: 'Prêt à boire', garder: 'À garder', inconnu: 'Sans date',
};
export const REASONS = { bue: 'Bue', offerte: 'Offerte', autre: 'Autre' };

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 7);
export const emptyState = () => ({ version: 1, wines: [], history: [] });

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae');

const validId = (v) => typeof v === 'string' && /^[\w-]{1,60}$/.test(v);
const text = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
export function parseNumber(v) {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function parseYear(v) {
  const n = parseNumber(v);
  return n !== null && Number.isInteger(n) && n >= 1800 && n <= 2200 ? n : null;
}
const count = (v) => Math.min(9999, Math.max(0, Math.floor(Number(v)) || 0));
const placeKey = (p) => fold(p.rack) + '\u0000' + fold(p.shelf);

// Regroupe les lignes qui désignent le même endroit et retire celles qui sont vides.
export function cleanPlaces(places) {
  const map = new Map();
  for (const p of Array.isArray(places) ? places : []) {
    const q = { rack: text(p?.rack, 40), shelf: text(p?.shelf, 40), qty: count(p?.qty) };
    if (!q.qty) continue;
    const k = placeKey(q);
    if (map.has(k)) map.get(k).qty += q.qty; else map.set(k, q);
  }
  return [...map.values()];
}

export function cleanWine(w) {
  let from = parseYear(w.from), to = parseYear(w.to);
  if (from && to && from > to) [from, to] = [to, from];
  return {
    id: validId(w.id) ? w.id : newId(),
    name: text(w.name) || 'Vin sans nom', producer: text(w.producer), region: text(w.region),
    vintage: parseYear(w.vintage), color: Object.hasOwn(COLORS, w.color) ? w.color : 'autre',
    price: parseNumber(w.price), from, to, notes: text(w.notes, 2000), places: cleanPlaces(w.places),
    created: Number(w.created) || Date.now(), photo: Number(w.photo) || 0,
  };
}

// Relit une cave venue d'une sauvegarde. Renvoie null si ce n'en est pas une.
export function cleanState(raw) {
  if (!raw || !Array.isArray(raw.wines)) return null;
  const seen = new Set();
  const wines = raw.wines.filter((w) => w && typeof w === 'object').map(cleanWine)
    .filter((w) => !seen.has(w.id) && seen.add(w.id));
  const history = (Array.isArray(raw.history) ? raw.history : []).filter((h) => h && typeof h === 'object').map((h) => ({
    id: validId(h.id) ? h.id : newId(), wineId: text(h.wineId, 60), label: text(h.label, 200),
    color: Object.hasOwn(COLORS, h.color) ? h.color : 'autre', type: h.type === 'in' ? 'in' : 'out',
    reason: Object.hasOwn(REASONS, h.reason) ? h.reason : '', qty: count(h.qty) || 1,
    date: /^\d{4}-\d\d-\d\d$/.test(h.date) ? h.date : today(), rating: Math.min(5, count(h.rating)),
    note: text(h.note, 2000), rack: text(h.rack, 40), shelf: text(h.shelf, 40), at: Number(h.at) || 0,
  }));
  return { version: 1, wines, history };
}

export const qty = (w) => w.places.reduce((n, p) => n + p.qty, 0);
export const fullName = (w) => [w.name, w.vintage].filter(Boolean).join(' ');
export const placeName = (p) => [p.rack, p.shelf && `étagère ${p.shelf}`].filter(Boolean).join(', ') || 'Non rangé';

// Période de dégustation : celle saisie, sinon une estimation d'après la couleur et le millésime.
export function drinkWindow(w) {
  if (w.from || w.to) return { from: w.from, to: w.to, estimated: false };
  const keep = COLORS[w.color].keep;
  if (!w.vintage || !keep) return null;
  return { from: w.vintage + keep[0], to: w.vintage + keep[1], estimated: true };
}
export function status(w, year = new Date().getFullYear()) {
  const d = drinkWindow(w);
  if (!d) return 'inconnu';
  if (d.to && year > d.to) return 'depasse';
  if (d.from && year < d.from) return 'garder';
  if (d.to && year >= d.to - 1) return 'vite';
  return 'pret';
}

export function search(wines, { q = '', color = '', region = '', stock = 'in', sort = 'recent' } = {}) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const out = wines.filter((w) => {
    if (stock === 'in' ? !qty(w) : qty(w)) return false;
    if (color && w.color !== color) return false;
    if (region && fold(w.region) !== fold(region)) return false;
    const hay = fold([w.name, w.producer, w.region, w.vintage, COLORS[w.color].label, w.notes, ...w.places.map(placeName)].join(' '));
    return words.every((x) => hay.includes(x));
  });
  const by = {
    recent: (a, b) => b.created - a.created,
    nom: (a, b) => a.name.localeCompare(b.name, 'fr'),
    millesime: (a, b) => (a.vintage || 9999) - (b.vintage || 9999),
    prix: (a, b) => (b.price ?? -1) - (a.price ?? -1),
  };
  return out.sort(by[sort] || by.recent);
}

const entry = (w, type, n, place, extra) => ({
  id: newId(), wineId: w.id, label: fullName(w), color: w.color, type, reason: '', qty: n, date: today(),
  rating: 0, note: '', rack: place.rack, shelf: place.shelf, at: Date.now(), ...extra,
});

export function addBottles(state, wineId, place, n, extra = {}) {
  const w = state.wines.find((x) => x.id === wineId);
  n = count(n);
  if (!w || !n) return null;
  w.places = cleanPlaces([...w.places, { ...place, qty: n }]);
  const e = entry(w, 'in', n, { rack: text(place.rack, 40), shelf: text(place.shelf, 40) }, extra);
  state.history.push(e);
  return e;
}
export function takeBottles(state, wineId, placeIndex, n, extra = {}) {
  const w = state.wines.find((x) => x.id === wineId), p = w?.places[placeIndex];
  if (!p) return null;
  n = Math.min(p.qty, count(n));
  if (!n) return null;
  p.qty -= n;
  w.places = cleanPlaces(w.places);
  const e = entry(w, 'out', n, p, { reason: 'bue', ...extra });
  state.history.push(e);
  return e;
}
// Annule un mouvement et remet les bouteilles comme avant.
export function undo(state, entryId) {
  const i = state.history.findIndex((h) => h.id === entryId);
  if (i < 0) return false;
  const [e] = state.history.splice(i, 1);
  const w = state.wines.find((x) => x.id === e.wineId);
  if (!w) return true;
  if (e.type === 'out') w.places = cleanPlaces([...w.places, e]);
  else {
    const p = w.places.find((x) => placeKey(x) === placeKey(e));
    if (p) p.qty = Math.max(0, p.qty - e.qty);
    w.places = cleanPlaces(w.places);
  }
  return true;
}

export function racks(wines) {
  const map = new Map();
  const cmp = (a, b) => (!a.name - !b.name) || a.name.localeCompare(b.name, 'fr', { numeric: true });
  for (const w of wines) for (const p of w.places) {
    const rk = fold(p.rack), sk = fold(p.shelf);
    if (!map.has(rk)) map.set(rk, { name: p.rack, qty: 0, shelves: new Map() });
    const r = map.get(rk);
    if (!r.shelves.has(sk)) r.shelves.set(sk, { name: p.shelf, qty: 0, items: [] });
    const s = r.shelves.get(sk);
    r.qty += p.qty; s.qty += p.qty; s.items.push({ wine: w, qty: p.qty });
  }
  return [...map.values()].sort(cmp).map((r) => ({ ...r, shelves: [...r.shelves.values()].sort(cmp) }));
}

export function stats(state, year = new Date().getFullYear()) {
  const s = { bottles: 0, wines: 0, value: 0, unpriced: 0, colors: {}, regions: [], drunk: 0, added: 0 };
  const regions = new Map();
  for (const w of state.wines) {
    const n = qty(w);
    if (!n) continue;
    s.bottles += n; s.wines++;
    if (w.price === null) s.unpriced += n; else s.value += n * w.price;
    s.colors[w.color] = (s.colors[w.color] || 0) + n;
    const k = fold(w.region);
    if (!regions.has(k)) regions.set(k, { name: w.region || 'Région non renseignée', qty: 0 });
    regions.get(k).qty += n;
  }
  s.regions = [...regions.values()].sort((a, b) => b.qty - a.qty);
  for (const h of state.history) if (h.date.startsWith(String(year))) {
    if (h.type === 'in') s.added += h.qty; else if (h.reason === 'bue') s.drunk += h.qty;
  }
  return s;
}
