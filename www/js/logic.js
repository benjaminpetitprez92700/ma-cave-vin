// Règles de la cave, sans interface : tout ce fichier est testé par tools/logic.test.mjs.

export const COLORS = {
  rouge: { label: 'Rouge', hex: '#8e1b3a', keep: [3, 10] },
  blanc: { label: 'Blanc', hex: '#d9b843', keep: [1, 5] },
  rose: { label: 'Rosé', hex: '#e58a86', keep: [0, 2] },
  bulles: { label: 'Champagne et bulles', hex: '#a9b665', keep: [1, 5] },
  moelleux: { label: 'Moelleux', hex: '#c77a1c', keep: [4, 20] },
  autre: { label: 'Autre', hex: '#7b7480', keep: null },
};
export const STATUS = {
  depasse: 'Date dépassée', vite: 'À boire vite', pret: 'Prêt à boire', garder: 'À garder', inconnu: 'Sans date',
};
// Contenance en centilitres. Une fiche par format : un magnum n'a ni le prix ni la garde d'une bouteille.
export const SIZES = { 37.5: 'Demi-bouteille', 50: '50 cl', 75: 'Bouteille', 150: 'Magnum', 300: 'Jéroboam', 600: 'Mathusalem' };
export const sizeName = (w) => (w.size === 75 ? '' : SIZES[w.size]);
export const REASONS = { bue: 'Bue', offerte: 'Offerte', autre: 'Autre' };

// Les endroits : nom, clayettes et place totale se changent dans les réglages, pas leur nombre. shelves 0 : un casier, sans clayette.
// caps : places de chaque clayette (cap est leur total). temp : température de la cave ; temps : une par clayette, vide si la cave n'en a qu'une.
export const CELLARS = [{ name: 'Cave cuisine', shelves: 4, cap: 200, caps: [50, 50, 50, 50], temp: null, temps: [] }, { name: 'Cave salle', shelves: 2, cap: 20, caps: [10, 10], temp: null, temps: [] }, { name: 'Garage', shelves: 0, cap: 60, caps: [], temp: null, temps: [] }];
const defaults = () => structuredClone(CELLARS);
export const readTemp = (v) => { const n = v == null || typeof v === 'boolean' ? null : parseNumber(v); return n != null && n >= 1 && n <= 30 ? Math.round(n * 2) / 2 : null; };
export const tempText = (t) => (t == null ? '' : `${String(t).replace('.', ',')} °C`);
// Partage la place totale entre les clayettes, au plus juste.
const share = (cap, n) => Array.from({ length: n }, (_, i) => Math.floor(cap / n) + (i < cap % n ? 1 : 0));
// Change la taille ou les températures d'une cave. Ajouter une clayette copie la dernière.
export function setCellar(c, { shelves = c.shelves, caps = c.caps, cap, temp = c.temp, temps = c.temps }) {
  const fit = (list, empty) => Array.from({ length: shelves }, (_, i) => list[i] ?? list.at(-1) ?? empty);
  c.shelves = shelves; c.caps = shelves ? fit(caps, 10).map((n) => Math.max(1, Math.min(500, count(n)))) : []; c.cap = shelves ? c.caps.reduce((a, b) => a + b, 0) : Math.max(1, Math.min(2000, count(cap ?? c.cap)));
  c.temp = readTemp(temp); c.temps = shelves && temps.length ? fit(temps, null).map(readTemp) : [];
  return c;
}

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 7);
export const emptyState = () => ({ version: 1, wines: [], history: [], meals: [], menus: [], blinds: [], tastes: '', cellars: defaults() });
// Champs que l'IA peut remplir. On garde ce qu'elle a écrit (wine.ai) pour ne remplacer que ça quand on lui redemande.
export const AI_FIELDS = ['name', 'producer', 'vintage', 'region', 'grapes', 'description', 'food', 'aging', 'serving', 'from', 'to'];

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
// Une réservation peut viser un jour, un mois ou seulement une année : « 2035-12-25 », « 2035-12 » ou « 2035 ».
const day = (v) => (/^\d{4}(-\d\d(-\d\d)?)?$/.test(v) ? v : '');
export const lastDay = (d) => (d.length === 4 ? `${d}-12-31` : d.length === 7 ? `${d}-31` : d);
// Les trois cases jour, mois, année. '' : rien d'écrit ; null : date impossible. partial : le jour et le mois sont facultatifs.
export function readDate(d, m, y, partial = false) {
  [d, m, y] = [d, m, y].map((v) => String(v ?? '').trim()); if (!d && !m && !y) return '';
  if (![d, m, y].every((v) => /^\d*$/.test(v)) || !y || (!partial && !(d && m)) || (d && !m)) return null;
  const Y = y.length <= 2 ? 2000 + +y : +y, M = +m, D = +d, p2 = (n) => String(n).padStart(2, '0'); if (Y < 1900 || Y > 2150) return null;
  if (!m) return String(Y); if (M < 1 || M > 12) return null; if (!d) return `${Y}-${p2(M)}`;
  return D >= 1 && D <= new Date(Y, M, 0).getDate() ? `${Y}-${p2(M)}-${p2(D)}` : null;
}
export const OCCASIONS = { anniversaire: 'Anniversaire', naissance: 'Naissance', majorite: '18 ans', mariage: 'Mariage', noel: 'Noël', fete: 'Fête', repas: 'Grand repas', cadeau: 'Cadeau', garde: 'Longue garde', autre: 'Autre' };
// Bouteilles mises de côté : { pour quoi, combien, quel jour (facultatif) }, la plus proche d'abord.
const cleanHolds = (raw) => (Array.isArray(raw) ? raw : []).map((h) => ({ id: validId(h?.id) ? h.id : newId(), type: Object.hasOwn(OCCASIONS, h?.type) ? h.type : '', label: text(h?.label, 80) || OCCASIONS[h?.type] || 'Réservée', qty: count(h?.qty), date: day(h?.date) }))
  .filter((h) => h.qty).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).slice(0, 30);
const placeKey = (p) => fold(p.rack) + '\u0000' + fold(p.shelf);

// « Clayette 03 », « layette 3 » et « 3 » désignent la même.
export const cleanShelf = (v) => /^(?:c?layettes?)?\s*0*(\d{1,3})$/i.exec(text(v, 40))?.[1] ?? text(v, 40);

// Regroupe les lignes qui désignent le même endroit et retire celles qui sont vides.
export function cleanPlaces(places) {
  const map = new Map();
  for (const p of Array.isArray(places) ? places : []) {
    const q = { rack: text(p?.rack, 40), shelf: cleanShelf(p?.shelf), qty: count(p?.qty) };
    if (!q.qty) continue;
    const k = placeKey(q);
    if (map.has(k)) map.get(k).qty += q.qty; else map.set(k, q);
  }
  return [...map.values()];
}

export function cleanWine(w) {
  let from = parseYear(w.from), to = parseYear(w.to);
  if (from && to && from > to) [from, to] = [to, from];
  let low = parseNumber(w.priceLow) || null, high = parseNumber(w.priceHigh) || null;
  if (low && high && low > high) [low, high] = [high, low];
  const out = {
    id: validId(w.id) ? w.id : newId(),
    name: text(w.name) || 'Vin sans nom', producer: text(w.producer), region: text(w.region),
    vintage: parseYear(w.vintage), color: Object.hasOwn(COLORS, w.color) ? w.color : 'autre',
    price: parseNumber(w.price), from, to, notes: text(w.notes, 2000),
    grapes: text(w.grapes, 200), description: text(w.description, 2000), food: text(w.food, 1000), aging: text(w.aging, 1000), serving: text(w.serving, 200),
    places: cleanPlaces(w.places), holds: cleanHolds(w.holds), size: Object.hasOwn(SIZES, Number(w.size)) ? Number(w.size) : 75,
    priceLow: low ?? high, priceHigh: high ?? low, aiAt: Number(w.aiAt) || 0,
    ai: Object.fromEntries(AI_FIELDS.filter((k) => w.ai && Object.hasOwn(w.ai, k)).map((k) => [k, text(w.ai[k], 2000)])),
    created: Number(w.created) || Date.now(), photo: Number(w.photo) || 0,
    now: parseNumber(w.now), quotes: [],
  };
  // Relevés de valeur au fil du temps. Une ancienne fiche démarre avec l'estimation qu'elle avait.
  out.quotes = (Array.isArray(w.quotes) ? w.quotes : []).map((q) => ({ at: Number(q?.at) || 0, v: parseNumber(q?.v) })).filter((q) => q.at && q.v !== null).sort((a, b) => a.at - b.at).slice(-60);
  if (!out.quotes.length) track(out, out.aiAt || out.created);
  return out;
}
// Ce que vaut une bouteille aujourd'hui : le prix que tu as noté, sinon le milieu de la fourchette de l'IA.
export const current = (w) => w.now ?? (w.priceLow ? (w.priceLow + w.priceHigh) / 2 : null);
// Note la valeur du jour si elle a changé (un seul relevé par jour).
export function track(w, at = Date.now()) {
  const v = current(w), last = w.quotes.at(-1);
  if (v === null || last?.v === v) return;
  if (last && today(new Date(last.at)) === today(new Date(at))) last.v = v; else w.quotes.push({ at, v });
}

// Toujours les mêmes endroits, dans le même ordre. Les anciennes sauvegardes n'avaient que des noms, puis que deux caves.
function cleanCellars(raw) {
  const out = [];
  for (const c of [...(Array.isArray(raw) ? raw : []), ...CELLARS]) {
    const name = text(c?.name ?? c, 40), base = CELLARS[out.length];
    if (!name || !base || out.some((x) => fold(x.name) === fold(name))) continue;
    const shelves = base.shelves && (Math.min(12, count(c?.shelves)) || base.shelves);
    const cap = Math.max(shelves, 1, Math.min(2000, count(c?.cap)) || base.cap), caps = Array.isArray(c?.caps) && c.caps.some(count) ? c.caps.slice(0, 12) : share(cap, shelves);
    out.push(setCellar({ name, shelves, cap, caps: [], temp: null, temps: [] }, { caps, temp: c?.temp, temps: Array.isArray(c?.temps) ? c.temps.slice(0, 12) : [] }));
  }
  return out;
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
    note: text(h.note, 2000), tags: [...new Set(Array.isArray(h.tags) ? h.tags : [])].filter((t) => typeof t === 'string' && /^[a-z]{1,20}$/.test(t)).slice(0, 12),
    aromas: [...new Set(Array.isArray(h.aromas) ? h.aromas : [])].filter((t) => typeof t === 'string' && /^[a-z]{1,20}$/.test(t)).slice(0, 12), moment: text(h.moment, 200), photo: Number(h.photo) || 0, hold: text(h.hold, 80), holdDate: day(h.holdDate), holdType: Object.hasOwn(OCCASIONS, h.holdType) ? h.holdType : '', rack: text(h.rack, 40), shelf: cleanShelf(h.shelf), at: Number(h.at) || 0,
    paid: parseNumber(h.paid), value: parseNumber(h.value),
  }));
  const meals = (Array.isArray(raw.meals) ? raw.meals : []).filter((m) => m && typeof m === 'object' && text(m.meal, 300)).slice(-20).map((m) => ({
    meal: text(m.meal, 300), at: Number(m.at) || 0, advice: text(m.advice, 1000),
    picks: (Array.isArray(m.picks) ? m.picks : []).slice(0, 3).map((p) => ({ wineId: text(p?.wineId, 60), why: text(p?.why, 1000), serving: text(p?.serving, 200) })),
  }));
  const menus = (Array.isArray(raw.menus) ? raw.menus : []).filter((m) => m && typeof m === 'object').slice(-10).map((m) => ({
    id: validId(m.id) ? m.id : newId(), at: Number(m.at) || 0, meal: text(m.meal, 300), budget: parseNumber(m.budget), advice: text(m.advice, 1000),
    picks: (Array.isArray(m.picks) ? m.picks : []).slice(0, 4).map((p) => ({ name: text(p?.name, 200), price: parseNumber(p?.price), shop: parseNumber(p?.shop), why: text(p?.why, 1000), glass: !!p?.glass })),
  }));
  const blinds = (Array.isArray(raw.blinds) ? raw.blinds : []).filter((g) => g && typeof g === 'object').slice(-50).map((g) => ({
    at: Number(g.at) || 0, wineId: text(g.wineId, 60), label: text(g.label, 200), max: count(g.max),
    players: (Array.isArray(g.players) ? g.players : []).slice(0, 8).map((p) => ({ name: text(p?.name, 20) || 'Joueur', points: Math.min(count(g.max), count(p?.points)), rating: Math.min(5, count(p?.rating)) })),
  })).filter((g) => g.players.length);
  const cellars = cleanCellars(raw.cellars), first = cellars.find((c) => fold(c.name).includes('cuisine')) || cellars[0];
  // Une bouteille est toujours dans un endroit connu : sans cave connue, elle va dans celle de la cuisine.
  const settle = (p) => { const c = cellars.find((x) => fold(x.name) === fold(p.rack)) || first; p.rack = c.name; if (!c.shelves) p.shelf = ''; return p; };
  for (const w of wines) w.places = cleanPlaces(w.places.map(settle));
  history.forEach(settle);
  wines.forEach((w) => relabel(history, w));
  return { version: 1, wines, history, meals, menus, blinds, tastes: text(raw.tastes, 1000), cellars };
}

// La vraie forme et le vrai verre selon la région : bordelaise, bourguignonne, flûte d'Alsace, champenoise (images de www/img/bottles).
export const KINDS = ['rouge-bordeaux', 'rouge-bourgogne', 'blanc-bordeaux', 'blanc-bourgogne', 'blanc-flute', 'rose-bordeaux', 'bulles-champenoise', 'moelleux-bordeaux', 'autre-bourgogne'];
export function bottleKind(w) {
  const r = fold(w.region), soft = /bourgogne|beaujolais|rhone|loire|jura|savoie|bugey|auvergne/.test(r), flute = /alsace|allemagne|moselle|mosel|autriche/.test(r);
  if (w.color === 'bulles') return 'bulles-champenoise';
  if ((w.color === 'blanc' || w.color === 'moelleux') && flute) return 'blanc-flute';
  if (w.color === 'rouge' || w.color === 'blanc') return `${w.color}-${soft || (w.color === 'rouge' && flute) ? 'bourgogne' : 'bordeaux'}`;
  return { rose: 'rose-bordeaux', moelleux: 'moelleux-bordeaux' }[w.color] || 'autre-bourgogne';
}
export const qty = (w) => w.places.reduce((n, p) => n + p.qty, 0);
export const qtyIn = (w, rack) => (rack ? w.places.reduce((n, p) => n + (fold(p.rack) === fold(rack) ? p.qty : 0), 0) : qty(w));
// Réservées, et libres. Si tu as promis plus que ce qu'il reste, tout est réservé.
export const promised = (w) => w.holds.reduce((n, h) => n + h.qty, 0);
export const held = (w) => Math.min(qty(w), promised(w));
export const free = (w) => qty(w) - held(w);
export function addHold(w, hold) { const n = Math.min(free(w), count(hold.qty)); if (!n) return null; const h = cleanHolds([{ ...hold, id: '', qty: n }])[0]; w.holds = cleanHolds([...w.holds, h]); return h; }
// Change l'occasion, la date ou le nombre d'une réservation existante.
export function editHold(w, id, { label, date, type, qty: n }) {
  const h = w.holds.find((x) => x.id === id); if (!h) return null;
  const c = cleanHolds([{ id, label, date, type, qty: Math.max(1, Math.min(h.qty + free(w), count(n))) }])[0]; w.holds = cleanHolds(w.holds.map((x) => (x.id === id ? c : x))); return c;
}
export const allHolds = (state) => state.wines.flatMap((w) => w.holds.map((h) => ({ w, h }))).sort((a, b) => (a.h.date || '9').localeCompare(b.h.date || '9'));

/* ---------- calendrier ---------- */
const iso = (y, m, d) => today(new Date(y, m - 1, d, 12));
// Les jours d'un mois, avec des cases vides pour commencer un lundi.
export function monthGrid(y, m) {
  const pad = (new Date(y, m - 1, 1, 12).getDay() + 6) % 7, n = new Date(y, m, 0, 12).getDate();
  return [...Array(pad).fill(''), ...Array.from({ length: n }, (_, i) => iso(y, m, i + 1))];
}
export function easter(y) { // calcul grégorien
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, q = Math.floor((a + 11 * h + 19 * l) / 433), m = Math.floor((h + l - 7 * q + 90) / 25);
  return iso(y, m, (h + l - 7 * q + 33 * m + 19) % 32);
}
// Les fêtes où l'on ouvre une belle bouteille.
export function feasts(y) {
  const nth = (m, day, n) => { const f = new Date(y, m - 1, 1, 12).getDay(); return iso(y, m, 1 + ((day - f + 7) % 7) + 7 * (n - 1)); };
  const paques = easter(y), pente = new Date(paques + 'T12:00'); pente.setDate(pente.getDate() + 49);
  const lastSunday = nth(6, 0, 1), may = new Date(lastSunday + 'T12:00'); may.setDate(may.getDate() - 7); // dernier dimanche de mai, sauf Pentecôte
  return [[iso(y, 1, 1), 'Nouvel An'], [iso(y, 2, 14), 'Saint-Valentin'], [paques, 'Pâques'], [today(may) === today(pente) ? lastSunday : today(may), 'Fête des mères'], [nth(6, 0, 3), 'Fête des pères'], [iso(y, 7, 14), '14 juillet'], [nth(11, 4, 3), 'Beaujolais nouveau'], [iso(y, 12, 24), 'Réveillon de Noël'], [iso(y, 12, 25), 'Noël'], [iso(y, 12, 31), 'Saint-Sylvestre']].map(([date, name]) => ({ date, name }));
}
export function nextFeasts(n = 4, from = today()) { const y = Number(from.slice(0, 4)); return [...feasts(y), ...feasts(y + 1)].filter((f) => f.date > from && !['Beaujolais nouveau', '14 juillet', 'Noël'].includes(f.name)).slice(0, n); }
export const nextSaturday = (from = today()) => { const d = new Date(from + 'T12:00'); d.setDate(d.getDate() + (((6 - d.getDay() + 7) % 7) || 7)); return today(d); };

export const dropHold = (w, id) => { w.holds = w.holds.filter((h) => h.id !== id); };
export const cellarNames = (state) => state.cellars.map((c) => c.name);
export const cellarOf = (state, name) => state.cellars.find((c) => fold(c.name) === fold(name)) || state.cellars[0];
export function renameCellar(state, from, to) {
  to = text(to, 40);
  if (!to || (fold(to) !== fold(from) && cellarNames(state).some((c) => fold(c) === fold(to)))) return false;
  const is = (x) => fold(x) === fold(from);
  for (const c of state.cellars) if (is(c.name)) c.name = to;
  for (const w of state.wines) for (const p of w.places) if (is(p.rack)) p.rack = to;
  for (const h of state.history) if (is(h.rack)) h.rack = to;
  return true;
}
// Prix qui sert au classement : celui payé, sinon le milieu de la fourchette estimée.
export const worth = (w) => w.price ?? (w.priceLow ? (w.priceLow + w.priceHigh) / 2 : null);
export const fullName = (w) => [w.name, w.vintage].filter(Boolean).join(' ');
// « 3 » devient « Clayette 3 » ; un nom complet (« Étagère du haut ») reste tel quel.
export const shelfName = (s) => (!s ? '' : /^(clayette|layette|etagere|tiroir|niveau|rangee)/.test(fold(s)) ? s : `Clayette ${s}`);
export const placeName = (p) => [p.rack, shelfName(p.shelf)].filter(Boolean).join(', ') || 'Non rangé';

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

export function search(wines, { q = '', color = '', region = '', rack = '', stock = 'in', sort = 'recent' } = {}) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const out = wines.filter((w) => {
    if (stock === 'in' ? !qty(w) : qty(w)) return false;
    if (rack && stock === 'in' && !qtyIn(w, rack)) return false;
    if (color && w.color !== color) return false;
    if (region && fold(w.region) !== fold(region)) return false;
    const hay = fold([w.name, sizeName(w), ...w.holds.map((h) => `${h.label} ${OCCASIONS[h.type] || ''}`), w.producer, w.region, w.vintage, COLORS[w.color].label, w.notes, w.grapes, w.food, ...w.places.map(placeName)].join(' '));
    return words.every((x) => hay.includes(x));
  });
  const by = {
    recent: (a, b) => b.created - a.created,
    nom: (a, b) => a.name.localeCompare(b.name, 'fr'),
    millesime: (a, b) => (a.vintage || 9999) - (b.vintage || 9999),
    prix: (a, b) => (worth(b) ?? -1) - (worth(a) ?? -1),
  };
  return out.sort(by[sort] || by.recent);
}

// Le journal suit le nom et le prix actuels du vin ; il garde le dernier connu si la fiche est supprimée.
export function relabel(history, w) {
  for (const h of history) if (h.wineId === w.id) { h.label = fullName(w); h.color = w.color; h.paid = w.price; h.value = worth(w); }
}
const entry = (w, type, n, place, extra) => ({
  id: newId(), wineId: w.id, label: fullName(w), color: w.color, type, reason: '', qty: n, date: today(),
  rating: 0, note: '', tags: [], aromas: [], moment: '', photo: 0, hold: '', holdDate: '', holdType: '', rack: place.rack, shelf: place.shelf, at: Date.now(), paid: w.price, value: worth(w), ...extra,
});

export function addBottles(state, wineId, place, n, extra = {}) {
  const w = state.wines.find((x) => x.id === wineId);
  n = count(n);
  if (!w || !n) return null;
  w.places = cleanPlaces([...w.places, { ...place, qty: n }]);
  const e = entry(w, 'in', n, { rack: text(place.rack, 40), shelf: cleanShelf(place.shelf) }, extra);
  state.history.push(e);
  return e;
}
export function takeBottles(state, wineId, placeIndex, n, extra = {}) {
  const w = state.wines.find((x) => x.id === wineId), p = w?.places[placeIndex];
  if (!p) return null;
  n = Math.min(p.qty, count(n));
  if (!n) return null;
  const { holdId, ...more } = extra, h = w.holds.find((x) => x.id === holdId);
  if (h) { n = Math.min(n, h.qty); more.hold = h.label; more.holdDate = h.date; more.holdType = h.type; }
  p.qty -= n; if (h) { h.qty -= n; w.holds = cleanHolds(w.holds); }
  w.places = cleanPlaces(w.places);
  const e = entry(w, 'out', n, p, { reason: 'bue', ...more });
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
  if (e.type === 'out') {
    w.places = cleanPlaces([...w.places, e]);
    if (e.hold) { const h = w.holds.find((x) => x.label === e.hold && x.date === e.holdDate); if (h) h.qty += e.qty; else w.holds = cleanHolds([...w.holds, { label: e.hold, date: e.holdDate, type: e.holdType, qty: e.qty }]); } // elle redevient réservée
  }
  else {
    const p = w.places.find((x) => placeKey(x) === placeKey(e));
    if (p) p.qty = Math.max(0, p.qty - e.qty);
    w.places = cleanPlaces(w.places);
  }
  return true;
}

const inShelf = (c, shelf) => Array.from({ length: c.shelves }, (_, i) => String(i + 1)).includes(shelf);
// Les caves, avec toutes leurs clayettes (même vides). Ce qui n'a pas de clayette valable va dans « À ranger ».
// held : combien de bouteilles de ce vin, à cet endroit, sont mises de côté.
export function layout(state) {
  const left = new Map(state.wines.map((w) => [w, held(w)]));
  const mark = (c) => { for (const x of c.shelves.flatMap((s) => s.items)) { x.held = Math.min(x.qty, left.get(x.wine)); left.set(x.wine, left.get(x.wine) - x.held); } return c; };
  return state.cellars.map((c) => {
    if (!c.shelves) {
      const items = state.wines.map((w) => ({ wine: w, qty: qtyIn(w, c.name) })).filter((x) => x.qty), n = items.reduce((a, x) => a + x.qty, 0);
      return mark({ ...c, casier: true, qty: n, shelves: [{ name: '', label: 'Casier', cap: c.cap, temp: c.temp, qty: n, items }] });
    }
    const shelves = Array.from({ length: c.shelves }, (_, i) => ({ name: String(i + 1), label: `Clayette ${i + 1}`, cap: c.caps[i] ?? Math.round(c.cap / c.shelves), temp: c.temps.length ? c.temps[i] ?? null : c.temp, qty: 0, items: [] }));
    const rest = { name: '', rest: true, label: 'À ranger', cap: 0, qty: 0, items: [] };
    for (const w of state.wines) for (const p of w.places) {
      if (fold(p.rack) !== fold(c.name)) continue;
      const s = shelves.find((x) => x.name === p.shelf) || rest, same = s.items.find((x) => x.wine === w);
      s.qty += p.qty; if (same) same.qty += p.qty; else s.items.push({ wine: w, qty: p.qty });
    }
    if (rest.qty) shelves.push(rest);
    return mark({ ...c, qty: shelves.reduce((n, x) => n + x.qty, 0), shelves });
  });
}
// Range dans une clayette tout ce qu'un vin a « à ranger » dans cette cave.
export function tidy(state, wineId, cellar, shelf) {
  const w = state.wines.find((x) => x.id === wineId), c = cellarOf(state, cellar);
  for (const p of w.places) if (fold(p.rack) === fold(c.name) && !inShelf(c, p.shelf)) p.shelf = shelf;
  w.places = cleanPlaces(w.places);
}

export function stats(state, year = new Date().getFullYear()) {
  const s = { bottles: 0, wines: 0, value: 0, unpriced: 0, colors: {}, status: {}, regions: [], drunk: 0, added: 0, estLow: 0, estHigh: 0, estimated: 0, best: [], loved: [] };
  const regions = new Map();
  for (const w of state.wines) {
    const n = qty(w);
    if (!n) continue;
    s.bottles += n; s.wines++;
    if (w.price === null) s.unpriced += n; else s.value += n * w.price;
    s.colors[w.color] = (s.colors[w.color] || 0) + n;
    const st = status(w, year);
    s.status[st] = (s.status[st] || 0) + n;
    if (w.priceLow) { s.estLow += n * w.priceLow; s.estHigh += n * w.priceHigh; s.estimated += n; }
    const k = fold(w.region);
    if (!regions.has(k)) regions.set(k, { name: w.region || 'Région non renseignée', qty: 0 });
    regions.get(k).qty += n;
  }
  s.regions = [...regions.values()].sort((a, b) => b.qty - a.qty);
  s.best = state.wines.filter((w) => qty(w) && worth(w) !== null).sort((a, b) => worth(b) - worth(a)).slice(0, 5);
  const notes = new Map();
  for (const h of state.history) if (h.rating) notes.set(h.wineId, [...(notes.get(h.wineId) || []), h.rating]);
  s.loved = state.wines.filter((w) => notes.has(w.id)).map((w) => { const r = notes.get(w.id); return { wine: w, rating: r.reduce((a, b) => a + b, 0) / r.length }; })
    .sort((a, b) => b.rating - a.rating).slice(0, 5);
  for (const h of state.history) if (h.date.startsWith(String(year))) {
    if (h.type === 'in') s.added += h.qty; else if (h.reason === 'bue') s.drunk += h.qty;
  }
  return s;
}

// « Surprends-moi » : tire une bouteille prête à boire. Celles qui pressent ont plus de chances ; not : la dernière tirée.
export function surprise(wines, { color = '', not = '', rnd = Math.random } = {}) {
  const CHANCE = { vite: 4, depasse: 3, pret: 2, inconnu: 1 };
  const stock = wines.filter((w) => free(w) && (!color || w.color === color)), ready = stock.filter((w) => ['vite', 'depasse', 'pret'].includes(status(w)));
  const early = !ready.length; let all = early ? stock : ready;
  if (all.length > 1) all = all.filter((w) => w.id !== not);
  if (!all.length) return null;
  const chance = (w) => CHANCE[status(w)] || 1; let x = rnd() * all.reduce((n, w) => n + chance(w), 0), wine = all.at(-1);
  for (const w of all) { x -= chance(w); if (x < 0) { wine = w; break; } }
  const mix = (list) => list.map((w) => [rnd(), w]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const ring = mix([wine, ...mix((early ? stock : ready).filter((w) => w !== wine)).slice(0, 11)]);
  return { wine, ring, index: ring.indexOf(wine), early };
}
