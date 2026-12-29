// Calculs du dashboard, sans interface (testés par tools/logic.test.mjs).
import { today, qty, current, drinkWindow, fullName } from './logic.js';

const at = (s) => new Date(`${s}T12:00:00`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fr = (d, o) => d.toLocaleDateString('fr-FR', o);
export const COUNT = { semaine: 12, mois: 12, annee: 5 };

// Les périodes affichées, de la plus ancienne à la plus récente. back : nombre d'écrans vers le passé.
export function periods(gran, back = 0, now = today()) {
  const n = COUNT[gran], t = at(now), out = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = i + back * n; let a, b, label, title;
    if (gran === 'semaine') {
      a = new Date(t); a.setDate(t.getDate() - ((t.getDay() + 6) % 7) - 7 * k); b = new Date(a); b.setDate(a.getDate() + 6);
      label = fr(a, { day: 'numeric', month: 'numeric' }); title = `Semaine du ${fr(a, { day: 'numeric', month: 'long' })}`;
    } else if (gran === 'mois') {
      a = new Date(t.getFullYear(), t.getMonth() - k, 1, 12); b = new Date(a.getFullYear(), a.getMonth() + 1, 0, 12);
      label = fr(a, { month: 'short' }).replace('.', '').slice(0, 4); title = cap(fr(a, { month: 'long', year: 'numeric' }));
    } else {
      a = new Date(t.getFullYear() - k, 0, 1, 12); b = new Date(a.getFullYear(), 11, 31, 12); label = title = String(a.getFullYear());
    }
    out.push({ start: today(a), end: today(b), label, title, now: k === 0 });
  }
  if (!back) out.at(-1).title = { semaine: 'Cette semaine', mois: 'Ce mois-ci', annee: 'Cette année' }[gran];
  return out;
}

export function flow(history, p) {
  const f = { in: 0, out: 0, drunk: 0, bought: 0, boughtNo: 0, drank: 0, drankNo: 0, items: [] };
  for (const h of history) {
    if (h.date < p.start || h.date > p.end) continue;
    f.items.push(h); f[h.type] += h.qty;
    if (h.type === 'in') { if (h.paid === null) f.boughtNo += h.qty; else f.bought += h.qty * h.paid; }
    if (h.reason === 'bue') { f.drunk += h.qty; if (h.value === null) f.drankNo += h.qty; else f.drank += h.qty * h.value; }
  }
  f.items.sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  return f;
}

// Valeur d'une bouteille à une date : le dernier prix connu à ce moment-là, sinon le premier relevé ensuite, sinon le prix payé.
export function unitAt(w, day) {
  let v = null;
  for (const q of w.quotes) if (v === null || today(new Date(q.at)) <= day) v = q.v;
  return v ?? w.price;
}
// État de la cave à la fin de chaque période, en remontant le journal depuis le stock d'aujourd'hui.
export function evolution(state, ps) {
  const now = today(), known = new Map(state.wines.map((w) => [w.id, w])), ids = new Set([...known.keys(), ...state.history.map((h) => h.wineId)]);
  return ps.map((p) => {
    const r = { bottles: 0, value: 0, cost: 0 };
    const after = new Map();
    if (p.end < now) for (const h of state.history) if (h.date > p.end) after.set(h.wineId, (after.get(h.wineId) || 0) + (h.type === 'in' ? h.qty : -h.qty));
    for (const id of ids) {
      const w = known.get(id), n = Math.max(0, (w ? qty(w) : 0) - (after.get(id) || 0));
      if (!n) continue;
      r.bottles += n;
      const u = w && unitAt(w, p.end);
      if (u != null) { r.value += n * u; r.cost += n * (w.price ?? u); } // sans prix payé : ni gain ni perte
    }
    return r;
  });
}

export function gains(state) {
  const g = { value: 0, cost: 0, gain: 0, base: 0, covered: 0, bottles: 0, unknown: 0, rows: [] };
  for (const w of state.wines) {
    const n = qty(w), c = current(w), u = c ?? w.price;
    if (!n) continue;
    g.bottles += n;
    if (u === null) { g.unknown += n; continue; }
    g.value += n * u;
    if (w.price !== null) g.cost += n * w.price;
    if (c === null || w.price === null) continue;
    g.covered += n; g.base += n * w.price; g.gain += n * (c - w.price);
    g.rows.push({ wine: w, name: fullName(w), qty: n, gain: n * (c - w.price), pct: w.price ? (c - w.price) / w.price : null });
  }
  g.rows.sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain));
  return g;
}

// Combien de bouteilles arrivent à leur date limite, année par année.
export function deadlines(state, year = new Date().getFullYear(), span = 8) {
  const out = [{ label: 'Avant', title: 'Date dépassée', qty: 0 }, ...Array.from({ length: span }, (_, i) => ({ label: String(year + i), title: `À boire avant fin ${year + i}`, qty: 0 })), { label: 'Après', title: `Après ${year + span - 1}`, qty: 0 }];
  let none = 0;
  for (const w of state.wines) {
    const n = qty(w), d = drinkWindow(w); if (!n) continue;
    if (!d?.to) { none += n; continue; }
    out[Math.max(0, Math.min(span + 1, d.to - year + 1))].qty += n;
  }
  return { rows: out, none };
}

// Rythme : bouteilles bues par mois sur un an au plus, dès qu'il y a un mois de recul.
export function pace(state, now = today()) {
  const drunk = state.history.filter((h) => h.reason === 'bue');
  const first = state.history.reduce((m, h) => (h.date < m ? h.date : m), now), days = Math.min(365, Math.round((at(now) - at(first)) / 864e5));
  if (days < 30) return null;
  const from = at(now); from.setDate(from.getDate() - days);
  const n = drunk.filter((h) => h.date > today(from) || days < 365).reduce((a, h) => a + h.qty, 0), perMonth = n / (days / 30.44);
  return n ? { perMonth, months: state.wines.reduce((a, w) => a + qty(w), 0) / perMonth } : null;
}
