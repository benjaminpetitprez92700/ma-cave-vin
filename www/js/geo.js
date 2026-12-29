// Où est né chaque vin ? On cherche son appellation, sinon sa région, sinon son pays. Aucun appel à l'IA.
import { REGIONS, PLACES } from './france.js';
import { qty } from './logic.js';

const norm = (s) => ` ${String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').trim()} `;
const has = (hay, needle) => hay.includes(needle);
const places = PLACES.map(([name, region, x, y]) => ({ name, region, x, y, key: norm(name) })).sort((a, b) => b.key.length - a.key.length);
const byId = new Map(REGIONS.map((r) => [r.id, r]));
const ALIAS = [['languedoc roussillon', 'languedoc'], ['vallee du rhone', 'rhone'], ['rhone', 'rhone'], ['sud ouest', 'sudouest'], ['val de loire', 'loire'], ['loire', 'loire'], ['bugey', 'savoie'], ['savoie', 'savoie'], ['alsace', 'alsace'], ['champagne', 'champagne'], ['bourgogne', 'bourgogne'], ['beaujolais', 'beaujolais'], ['jura', 'jura'], ['provence', 'provence'], ['corse', 'corse'], ['roussillon', 'roussillon'], ['languedoc', 'languedoc'], ['pays d oc', 'languedoc'], ['bordelais', 'bordeaux'], ['bordeaux', 'bordeaux'], ['auvergne', 'auvergne'], ['charentes', 'cognac'], ['cognac', 'cognac'], ['lorraine', 'lorraine'], ['gascogne', 'sudouest'], ['nantais', 'loire'], ['touraine', 'loire'], ['anjou', 'loire'], ['medoc', 'bordeaux']].map(([k, id]) => [norm(k), id]);
// une région écrite de façon large peut contenir une appellation de la voisine
const NEAR = { bourgogne: ['beaujolais'], languedoc: ['roussillon'], roussillon: ['languedoc'], rhone: ['beaujolais'], provence: ['rhone'], savoie: ['jura'], sudouest: ['bordeaux'], loire: ['auvergne'], cognac: ['sudouest'] };
// noms courants ailleurs : ils ne comptent que si la région est déjà connue
const VAGUE = new Set(['Ay', 'Barr', 'Montagne', 'Francs', 'Lussac', 'Palette', 'Graves', 'Cadillac', 'Alsace', 'Bouzy', 'Quincy', 'Castillon', 'Bellet', 'Corton', 'Montagny', 'Maury', 'Béarn', 'Moselle', 'Reims', 'Beaune', 'Buzet', "L'Étoile", 'Saint-Bris', 'Saint-Romain', 'Saint-Aubin', 'Calvi'].map(norm));
const ABROAD = Object.entries({
  Italie: 'italie|italia|toscane|piemont|venetie|sicile|chianti|barolo|barbaresco|brunello|prosecco|lambrusco|montepulciano|primitivo|pouilles|amarone|valpolicella', Espagne: 'espagne|espana|rioja|ribera del duero|priorat|cava|jerez|catalogne|navarre|rueda|rias baixas|penedes', Portugal: 'portugal|porto|douro|alentejo|madere', Allemagne: 'allemagne|rheingau|pfalz', Suisse: 'suisse|valais|vaud|lavaux', Autriche: 'autriche|wachau|burgenland',
  'États-Unis': 'etats unis|usa|californie|napa|sonoma|oregon', Argentine: 'argentine|mendoza', Chili: 'chili|maipo|colchagua', Australie: 'australie|barossa', 'Nouvelle-Zélande': 'nouvelle zelande|marlborough', 'Afrique du Sud': 'afrique du sud|stellenbosch', Liban: 'liban|bekaa', Maroc: 'maroc|meknes', Grèce: 'grece|santorin', Hongrie: 'hongrie|tokaj', Géorgie: 'georgie', Angleterre: 'angleterre|royaume uni', Luxembourg: 'luxembourg', Tunisie: 'tunisie', Algérie: 'algerie', Roumanie: 'roumanie', Croatie: 'croatie', Slovénie: 'slovenie',
}).map(([c, s]) => [c, s.split('|').map(norm)]);

export function locate(w) {
  const name = norm(w.name), region = norm(w.region), all = `${region}|${name}`;
  let rid = ALIAS.find(([k]) => has(region, k))?.[1];
  if (!rid) { const c = ABROAD.find(([, ks]) => ks.some((k) => has(region, k))); if (c) return { country: c[0] }; }
  const ok = (p) => (rid ? p.region === rid || NEAR[rid]?.includes(p.region) : !VAGUE.has(p.key));
  const p = places.find((x) => ok(x) && has(name, x.key)) || places.find((x) => ok(x) && has(region, x.key) && x.key !== norm(byId.get(rid)?.name));
  if (p) return { region: p.region, place: p.name, x: p.x, y: p.y };
  rid ||= ALIAS.find(([k]) => has(name, k))?.[1];
  if (rid) { const r = byId.get(rid); return { region: rid, place: '', x: r.x, y: r.y }; }
  const c = ABROAD.find(([, ks]) => ks.some((k) => has(all, k)));
  return c ? { country: c[0] } : null;
}

// Les vins en stock, groupés par région de la carte ; à part : les vins d'ailleurs, et ceux qu'on ne sait pas placer.
export function wineMap(wines) {
  const regions = new Map(REGIONS.map((r) => [r.id, { ...r, qty: 0, wines: [] }])), abroad = new Map(), unknown = [];
  for (const wine of wines) {
    const n = qty(wine); if (!n) continue;
    const at = locate(wine), item = { wine, qty: n, ...at };
    if (at?.region) { const r = regions.get(at.region); r.qty += n; r.wines.push(item); } else if (at?.country) abroad.set(at.country, [...(abroad.get(at.country) || []), item]); else unknown.push(item);
  }
  for (const r of regions.values()) r.wines.sort((a, b) => b.qty - a.qty);
  return { regions: [...regions.values()], abroad: [...abroad].map(([country, list]) => ({ country, wines: list, qty: list.reduce((n, x) => n + x.qty, 0) })).sort((a, b) => b.qty - a.qty), unknown };
}

// Une idée de découverte par région, pour celles qui manquent encore à la cave.
export const DISCOVER = {
  alsace: 'des blancs droits et parfumés : riesling, gewurztraminer, pinot gris', champagne: 'les bulles les plus connues du monde, du brut nature au rosé', bourgogne: 'le pays du pinot noir et du chardonnay, village par village', beaujolais: 'des rouges de gamay, souples et fruités, dont dix crus à faire vieillir', jura: 'le vin jaune, au goût de noix, parfait avec un vieux comté', savoie: 'des blancs vifs de montagne et la mondeuse, un rouge poivré', rhone: 'la syrah au nord, le grenache et les épices au sud', provence: 'des rosés clairs, et à Bandol de grands rouges de mourvèdre', corse: 'des vins de soleil et de maquis : nielluccio, sciaccarellu, vermentinu', languedoc: 'des rouges de garrigue, souvent un très bon rapport qualité-prix', roussillon: 'des rouges puissants et de grands vins doux comme Banyuls et Maury', sudouest: 'le malbec de Cahors, le tannat de Madiran, les doux de Jurançon', bordeaux: 'cabernet et merlot, et les grands liquoreux de Sauternes', loire: 'du muscadet au sancerre, avec chinon et vouvray en chemin', auvergne: 'des gamays de volcan, légers et poivrés', cognac: 'des vins de pays légers et le pineau des Charentes', lorraine: 'le gris de Toul, un rosé très pâle et vif',
};
