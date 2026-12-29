// Tes goûts : calculés avec tes notes, tes avis rapides et tes commentaires. Rien n'est demandé à l'IA ici.
import { COLORS, fold, fullName } from './logic.js';
import { count } from './aroma.js';

export const LIKES = { fruite: 'Fruité', puissant: 'Puissant', leger: 'Léger', rond: 'Rond', vif: 'Frais et vif', boise: 'Boisé', epice: 'Épicé', mineral: 'Minéral', doux: 'Doux' };
export const DISLIKES = { tannique: 'Trop tannique', acide: 'Trop acide', tropboise: 'Trop boisé', lourd: 'Trop lourd', sucre: 'Trop sucré', plat: 'Trop plat', passe: 'Passé' };
export const TAGS = { ...LIKES, ...DISLIKES };

const grapes = (w) => fold(w?.grapes).split(/[,;/]| et /).map((g) => g.replace(/[^a-z' -]/g, '').trim()).filter((g) => g.length > 2);
// Les bouteilles bues qui disent quelque chose de tes goûts, les plus récentes d'abord.
export const tasted = (state) => state.history.filter((h) => h.type === 'out' && h.reason === 'bue' && (h.rating || h.note || h.tags.length || h.aromas?.length))
  .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at).map((h) => ({ ...h, wine: state.wines.find((w) => w.id === h.wineId) }));

const mean = (list) => list.reduce((n, h) => n + h.rating, 0) / list.length;
function ranking(rows, keys) {
  const m = new Map();
  for (const h of rows) for (const k of keys(h)) { const id = fold(k); if (!m.has(id)) m.set(id, { name: k, rows: [] }); m.get(id).rows.push(h); }
  return [...m.values()].map((x) => ({ name: x.name, n: x.rows.length, rating: mean(x.rows) })).sort((a, b) => b.rating - a.rating || b.n - a.n);
}
export function profile(state) {
  const all = tasted(state), rated = all.filter((h) => h.rating), tally = (set) => Object.keys(set).map((k) => ({ key: k, name: set[k], n: all.filter((h) => h.tags.includes(k)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  return {
    count: all.length, rated: rated.length, average: rated.length ? mean(rated) : 0, all,
    colors: ranking(rated, (h) => [h.color]).map((x) => ({ ...x, color: x.name, name: COLORS[x.name].label })),
    regions: ranking(rated, (h) => (h.wine?.region ? [h.wine.region] : [])), grapes: ranking(rated, (h) => grapes(h.wine).map(cap)),
    likes: tally(LIKES), dislikes: tally(DISLIKES), aromas: count(all), loved: count(all.filter((h) => h.rating >= 4)),
  };
}

// Combien un vin a de chances de te plaire, de 0 à 100. null tant que tes notes ne disent rien sur lui.
export function match(state, w, rows = tasted(state).filter((h) => h.rating)) {
  if (rows.length < 3) return null;
  const g = grapes(w); let sum = 0, weight = 0;
  for (const h of rows) {
    const o = h.wine; let k = 0;
    if (h.wineId === w.id) k = 8;
    else {
      if (h.color === w.color) k += 0.7;
      if (o?.region && fold(o.region) === fold(w.region)) k += 1.6;
      if (o?.producer && fold(o.producer) === fold(w.producer)) k += 2;
      k += Math.min(2, grapes(o).filter((x) => g.includes(x)).length);
    }
    sum += k * h.rating; weight += k;
  }
  if (weight < 1.5) return null;
  const note = (sum + 1.5 * mean(rows)) / (weight + 1.5); // peu d'indices : on reste près de ta moyenne
  return Math.round(Math.max(5, Math.min(99, 20 + (note - 1) * 19.8)));
}

// Ce qu'on dit de toi à Claude, en quelques lignes. Chaîne vide si on ne sait rien.
export function summary(state) {
  const p = profile(state), nice = (l) => l.slice(0, 5).map((x) => `${x.name} ${x.rating.toFixed(1)}/5 (${x.n})`).join(', '), out = [];
  if (state.tastes) out.push(`Ce que je dis de mes goûts : ${state.tastes}`);
  if (p.rated) out.push(`Mes notes moyennes par couleur : ${nice(p.colors)}`);
  if (p.regions.length) out.push(`Par région, de la mieux notée à la moins bien notée : ${nice(p.regions)}${p.regions.length > 5 ? ` ; en dernier ${nice(p.regions.slice(-2))}` : ''}`);
  if (p.likes.length) out.push(`J'aime souvent : ${p.likes.map((x) => x.name.toLowerCase()).join(', ')}`);
  if (p.loved.length) out.push(`Arômes que je sens dans les vins que j'aime : ${p.loved.slice(0, 10).map((x) => x.name.toLowerCase()).join(', ')}`);
  if (p.dislikes.length) out.push(`Reproches que je fais : ${p.dislikes.map((x) => x.name.toLowerCase()).join(', ')}`);
  const last = p.all.slice(0, 12).map((h) => `- ${h.wine ? fullName(h.wine) : h.label}${h.rating ? `, ${h.rating}/5` : ''}${h.tags.length ? `, ${h.tags.map((t) => TAGS[t].toLowerCase()).join(', ')}` : ''}${h.note ? ` : ${h.note.slice(0, 160).replace(/\s+/g, ' ')}` : ''}`);
  if (last.length) out.push(`Mes dernières dégustations :\n${last.join('\n')}`);
  return out.join('\n');
}
