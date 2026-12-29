// Dégustation à l'aveugle : les questions et les points, sans interface (testé par tools/logic.test.mjs).
import { free, fold, worth, current } from './logic.js';

const AREAS = {
  rouge: ['Bordeaux', 'Bourgogne', 'Vallée du Rhône', 'Beaujolais', 'Loire', 'Languedoc', 'Provence', 'Sud-Ouest', 'Corse'],
  blanc: ['Bourgogne', 'Alsace', 'Loire', 'Bordeaux', 'Vallée du Rhône', 'Jura', 'Savoie', 'Languedoc'],
  rose: ['Provence', 'Languedoc', 'Loire', 'Vallée du Rhône', 'Corse', 'Bordeaux'], bulles: ['Champagne', 'Alsace', 'Loire', 'Bourgogne', 'Jura', 'Limoux'],
  moelleux: ['Bordeaux', 'Alsace', 'Loire', 'Sud-Ouest', 'Jura', 'Roussillon'], autre: ['Bordeaux', 'Bourgogne', 'Loire', 'Alsace', 'Languedoc'],
};
const GRAPES = {
  rouge: ['Merlot', 'Cabernet sauvignon', 'Cabernet franc', 'Pinot noir', 'Syrah', 'Grenache', 'Gamay', 'Mourvèdre', 'Malbec', 'Carignan'],
  blanc: ['Chardonnay', 'Sauvignon', 'Riesling', 'Chenin', 'Viognier', 'Sémillon', 'Gewurztraminer', 'Aligoté', 'Marsanne', 'Pinot gris'],
  rose: ['Cinsault', 'Grenache', 'Syrah', 'Mourvèdre', 'Cabernet franc', 'Tibouren'], bulles: ['Chardonnay', 'Pinot noir', 'Pinot meunier', 'Chenin', 'Pinot blanc'],
  moelleux: ['Sémillon', 'Chenin', 'Gewurztraminer', 'Riesling', 'Petit manseng', 'Muscat'], autre: ['Chardonnay', 'Merlot', 'Syrah', 'Chenin', 'Muscat'],
};
const BANDS = [[0, 'Moins de 15 €'], [15, 'De 15 à 30 €'], [30, 'De 30 à 60 €'], [60, 'Plus de 60 €']];
const words = (s) => fold(s).split(/[^a-z]+/).filter((x) => x.length > 3 && !['vallee', 'cotes', 'pays'].includes(x));
// « Rhône » et « Vallée du Rhône » disent la même chose : jamais les deux dans les réponses.
const same = (a, b) => fold(a) === fold(b) || words(a).some((x) => words(b).includes(x));
const mix = (list, rnd) => list.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const capital = (s) => s[0].toUpperCase() + s.slice(1);

export function questions(w, rnd = Math.random) {
  const out = [], price = current(w) ?? worth(w), grapes = w.grapes.split(/[,;/]| et /).map((g) => g.replace(/[\d%.()]+/g, '').trim()).filter((g) => g.length > 2);
  const choice = (key, title, right, others, points) => out.push({ key, title, max: points, options: mix([{ text: right, points }, ...mix(others, rnd).slice(0, 3).map((text) => ({ text, points: 0 }))], rnd) });
  if (w.region) choice('region', 'D’où vient ce vin ?', w.region, AREAS[w.color].filter((r) => !same(r, w.region)), 3);
  if (grapes.length) choice('grape', 'Quel est son cépage principal ?', capital(grapes[0]), GRAPES[w.color].filter((g) => !grapes.some((x) => same(x, g))), 3);
  if (w.vintage) {
    const y = Number(w.vintage), now = new Date().getFullYear(), after = Math.min(Math.floor(rnd() * 4), Math.max(0, Math.floor((now - y) / 2)));
    out.push({ key: 'year', title: 'De quelle année est-il ?', max: 3, options: [0, 1, 2, 3].map((i) => i + after - 3).map((d) => ({ text: String(y + d * 2), points: d === 0 ? 3 : Math.abs(d) === 1 ? 1 : 0 })) });
  }
  if (price !== null) { const b = BANDS.findLastIndex(([from]) => price >= from); out.push({ key: 'price', title: 'Combien vaut la bouteille ?', max: 2, options: BANDS.map(([, text], i) => ({ text, points: i === b ? 2 : Math.abs(i - b) === 1 ? 1 : 0 })) }); }
  return out;
}
export const total = (qs) => qs.reduce((n, q) => n + q.max, 0);
export const right = (q) => q.options.find((o) => o.points === q.max);
// Indice : deux mauvaises réponses disparaissent, la question rapporte un point de moins.
export const hint = (q, rnd = Math.random) => mix(q.options.filter((o) => o.points !== q.max), rnd).sort((a, b) => a.points - b.points).slice(0, 2);
export const earned = (option, hinted) => Math.max(0, option.points - (hinted ? 1 : 0));

// Les vins qui se prêtent au jeu : une bouteille libre et de quoi poser au moins deux questions.
export const playable = (state) => state.wines.filter((w) => free(w) && questions(w, () => 0.5).length > 1);
export const names = (s) => { const seen = new Set(); return String(s).split(/[,;\n]| et /).map((x) => x.trim().slice(0, 20)).filter((x) => x && !seen.has(fold(x)) && seen.add(fold(x))).slice(0, 8); };
// Le palmarès : moyenne des bonnes réponses de chaque joueur, sur toutes les parties.
export function honours(state) {
  const m = new Map();
  for (const g of state.blinds) for (const p of g.players) { const k = fold(p.name), x = m.get(k) || { name: p.name, games: 0, points: 0, max: 0 }; x.games++; x.points += p.points; x.max += g.max; m.set(k, x); }
  return [...m.values()].map((x) => ({ ...x, pct: x.max ? Math.round((100 * x.points) / x.max) : 0 })).sort((a, b) => b.pct - a.pct || b.games - a.games);
}
