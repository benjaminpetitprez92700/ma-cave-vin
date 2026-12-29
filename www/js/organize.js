// « Organiser ma cave » : propose une place à chaque bouteille, clayette par clayette. Tout est calculé ici, sans IA et sans rien modifier.
import { fold, layout, status } from './logic.js';

export const MODES = { conseil: 'Conseillé', couleur: 'Par couleur', region: 'Par région', garde: 'À boire d’abord' };
const LIGHT = /beaujolais|loire|jura|savoie|alsace/;
// La température qui convient à un vin : au frais pour vieillir, sinon celle où on le sert (celle de la fiche si elle y est).
export function ideal(w) {
  if (status(w) === 'garder' && w.color !== 'bulles') return 12;
  const m = /(\d{1,2})(?:\s*(?:à|et|-|–)\s*(\d{1,2}))?\s*°/.exec(w.serving || ''), t = m && (m[2] ? (Number(m[1]) + Number(m[2])) / 2 : Number(m[1]));
  if (t >= 5 && t <= 19) return Math.min(16, t);
  return w.color === 'rouge' ? (LIGHT.test(fold(w.region)) ? 14 : 16) : { bulles: 8, moelleux: 9, blanc: 11, rose: 10 }[w.color] || 12;
}
const FAMILY = { bulles: 'Bulles', blanc: 'Blancs', rose: 'Rosés', moelleux: 'Moelleux', rouge: 'Rouges', autre: 'Autres' };
const RANK = { depasse: ['À boire vite', 0], vite: ['À boire vite', 0], pret: ['Prêts à boire', 0.35], inconnu: ['Sans date', 0.55], garder: ['À garder', 1] };
function groupOf(w, mode) {
  if (mode === 'couleur') return FAMILY[w.color];
  if (mode === 'region') return w.region || 'Région inconnue';
  if (mode === 'garde') return RANK[status(w)][0];
  const keep = status(w) === 'garder' && w.color !== 'bulles';
  return keep ? `${FAMILY[w.color]} à garder` : w.color === 'rouge' ? 'Rouges à boire' : FAMILY[w.color];
}
const key = (rack, shelf) => `${fold(rack)}\u0000${shelf}`;

// racks : les caves à ranger ensemble. Renvoie { shelves, moves, full }.
// shelves : { rack, shelf, label, cap, temp, qty, groups: [[nom, nombre]], items: [{ wine, qty }] } ; moves : { wine, qty, from: { rack, shelf }, to: { rack, shelf } }.
export function organize(state, { racks, mode = 'conseil' }) {
  const cabs = layout(state).filter((c) => racks.some((r) => fold(r) === fold(c.name))), slots = [];
  for (const c of cabs) {
    const own = c.shelves.filter((s) => !s.rest);
    // sans réglage par clayette, le bas d'une cave est un peu plus frais que le haut
    own.forEach((s, i) => { const pos = own.length > 1 ? i / (own.length - 1) : 0.5; slots.push({ rack: c.name, shelf: s.name, label: s.label, cap: s.cap, temp: s.temp ?? null, t: (s.temp ?? 12.5) + (c.temps?.length ? 0 : 0.5 - pos), pos, room: s.cap, put: new Map(), groups: new Map() }); });
  }
  const at = new Map(), wines = []; // où est chaque bouteille aujourd'hui
  for (const c of cabs) for (const s of c.shelves) for (const x of s.items) { const m = at.get(x.wine) || new Map(); at.set(x.wine, m); m.set(key(c.name, s.name), { rack: c.name, shelf: s.name, qty: x.qty }); }
  for (const [w, m] of at) wines.push({ w, m, left: [...m.values()].reduce((n, p) => n + p.qty, 0) });
  const total = wines.reduce((n, x) => n + x.left, 0);
  const groups = new Map();
  for (const x of wines) { const g = groupOf(x.w, mode); (groups.get(g) || groups.set(g, []).get(g)).push(x); }
  const here = (x, s) => Math.min(x.left, x.m.get(key(s.rack, s.shelf))?.qty || 0);
  const gap = (list, s) => {
    const n = list.reduce((a, x) => a + x.left, 0) || 1;
    if (mode === 'conseil') return list.reduce((a, x) => a + Math.abs(ideal(x.w) - s.t) * x.left, 0) / n * 10;
    if (mode === 'garde') return Math.abs(RANK[status(list[0].w)][1] - s.pos) * 30;
    return 0;
  };
  const score = (list, s) => {
    const n = list.reduce((a, x) => a + x.left, 0) || 1, stay = list.reduce((a, x) => a + here(x, s), 0) / n;
    return gap(list, s) - 9 * stay + 5 * Math.max(0, 1 - s.room / n) + (s.put.size ? 2 : 0) - s.room / (1000 * Math.max(1, s.cap));
  };
  // d'abord les familles qui ont le plus à perdre à être mal placées, puis les plus nombreuses
  const need = (list) => { const g = slots.map((s) => gap(list, s)).sort((a, b) => a - b); return (g.at(-1) - g[0] || 0) + list.reduce((a, x) => a + x.left, 0) / 1000; };
  const put = (x, s, n) => { n = Math.min(n, x.left, s.room); if (n <= 0) return; x.left -= n; s.room -= n; s.put.set(x.w, (s.put.get(x.w) || 0) + n); const g = groupOf(x.w, mode); s.groups.set(g, (s.groups.get(g) || 0) + n); };
  for (const list of [...groups.values()].sort((a, b) => need(b) - need(a))) {
    let rest = list;
    while (rest.length) {
      const s = slots.filter((x) => x.room > 0).sort((a, b) => score(rest, a) - score(rest, b))[0]; if (!s) break;
      const before = s.room;
      for (const x of [...rest].sort((a, b) => here(b, s) - here(a, s))) if (here(x, s)) put(x, s, here(x, s)); // ce qui y est déjà n'en bouge pas
      for (const x of [...rest].sort((a, b) => b.left - a.left)) if (x.left && x.left <= s.room) put(x, s, x.left); // puis les vins entiers
      if (s.room === before || rest.some((x) => x.left && x.left > s.cap)) for (const x of rest) put(x, s, x.left);
      if (s.room && rest.some((x) => x.left)) for (const x of rest) put(x, s, x.left);
      rest = rest.filter((x) => x.left);
    }
  }
  // de l'état d'aujourd'hui à l'état proposé : le moins de gestes possible
  const moves = [];
  for (const x of wines) {
    const give = [...x.m.values()].map((p) => ({ ...p })), want = [];
    for (const s of slots) { const n = s.put.get(x.w); if (!n) continue; const p = give.find((g) => key(g.rack, g.shelf) === key(s.rack, s.shelf)), same = Math.min(n, p?.qty || 0); if (p) p.qty -= same; if (n > same) want.push({ s, n: n - same }); }
    for (const { s, n } of want) { let left = n; for (const g of give) { const k = Math.min(left, g.qty); if (!k) continue; g.qty -= k; left -= k; moves.push({ wine: x.w, qty: k, from: { rack: g.rack, shelf: g.shelf }, to: { rack: s.rack, shelf: s.shelf } }); } }
  }
  return { moves, full: wines.reduce((n, x) => n + x.left, 0), total,
    shelves: slots.map((s) => ({ rack: s.rack, shelf: s.shelf, label: s.label, cap: s.cap, temp: s.temp, qty: s.cap - s.room, groups: [...s.groups].sort((a, b) => b[1] - a[1]), items: [...s.put].map(([wine, n]) => ({ wine, qty: n })) })) };
}
// Fait un déplacement proposé. Renvoie le nombre de bouteilles vraiment déplacées (la cave a pu changer entre-temps).
export function applyMove(state, m) {
  const w = state.wines.find((x) => x.id === m.wine.id), c = state.cellars.find((x) => fold(x.name) === fold(m.from.rack)); if (!w || !c) return 0;
  const known = (s) => /^\d+$/.test(s) && s >= 1 && s <= c.shelves; let left = m.qty;
  for (const p of w.places) if (fold(p.rack) === fold(m.from.rack) && (p.shelf === m.from.shelf || (!m.from.shelf && !known(p.shelf)))) { const n = Math.min(left, p.qty); p.qty -= n; left -= n; }
  const n = m.qty - left, to = w.places.find((p) => fold(p.rack) === fold(m.to.rack) && p.shelf === m.to.shelf);
  if (n) { if (to) to.qty += n; else w.places.push({ ...m.to, qty: n }); w.places = w.places.filter((p) => p.qty); }
  return n;
}
// Les vins rangés loin de leur température idéale, quand la cave a une température connue.
export const misfits = (plan, gap = 4) => plan.shelves.filter((s) => s.temp != null).flatMap((s) => s.items.filter((x) => Math.abs(ideal(x.wine) - s.temp) >= gap).map((x) => ({ ...x, shelf: s, ideal: ideal(x.wine) })));
