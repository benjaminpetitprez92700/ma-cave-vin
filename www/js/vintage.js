// La vie d'un millésime : la météo de son année dans sa région, et ce qui s'est passé depuis. Tout est dans l'appli, rien n'est demandé à l'IA.
import { STATIONS, FIRST } from './climat.js';
import { YEARS } from './annees.js';
import { locate } from './geo.js';

export const MONTHS = ['Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre'];
// Pour chaque région, la station la plus proche ; la deuxième sert quand la première n'existait pas encore.
const NEAR = { alsace: ['alsace'], lorraine: ['alsace'], champagne: ['champagne', 'paris'], bourgogne: ['bourgogne'], jura: ['bourgogne'], beaujolais: ['beaujolais'], savoie: ['beaujolais'], rhone: ['rhone'], provence: ['provence'], corse: ['corse', 'provence'], languedoc: ['languedoc'], roussillon: ['roussillon'], sudouest: ['sudouest'], bordeaux: ['bordeaux'], cognac: ['bordeaux'], loire: ['loire', 'nantes'], auvergne: ['auvergne'] };
const cache = new Map();
function station(id) {
  if (!cache.has(id)) cache.set(id, STATIONS[id][1].split(';').map((s) => { if (!s) return null; const v = s.split(',').map(Number); return { temp: v.slice(0, 6).map((x) => x / 10), rain: v.slice(6, 12), hot: v[12], frost: v[13] }; }));
  return cache.get(id);
}
const sum = (l) => l.reduce((a, b) => a + b, 0), avg = (l) => sum(l) / l.length;

// La saison de la vigne, comparée aux trente années autour d'elle : un été 1961 se juge face aux étés de son époque.
export function season(year, region) {
  const id = NEAR[region]?.find((k) => station(k)[year - FIRST]); if (!id) return null;
  const all = station(id), me = all[year - FIRST], end = Math.min(all.length, Math.max(30, year - FIRST + 16)), era = all.slice(Math.max(0, end - 30), end).filter(Boolean);
  if (era.length < 15) return null;
  const usual = { temp: MONTHS.map((_, i) => avg(era.map((y) => y.temp[i]))), rain: MONTHS.map((_, i) => avg(era.map((y) => y.rain[i]))), hot: avg(era.map((y) => y.hot)) };
  const warm = avg(me.temp) - avg(usual.temp), wet = sum(me.rain) / sum(usual.rain), pick = me.rain[5] / usual.rain[5];
  return { ...me, usual, warm, wet, pick, place: STATIONS[id][0], total: sum(me.rain) };
}
const fr = (n, d = 1) => Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: d });
// Le résumé en français d'une saison.
export function tell(s) {
  const heat = s.warm > 1 ? 'très chaude' : s.warm > 0.4 ? 'chaude' : s.warm < -1 ? 'très fraîche' : s.warm < -0.4 ? 'fraîche' : '', rain = s.wet < 0.7 ? 'très sèche' : s.wet < 0.88 ? 'sèche' : s.wet > 1.3 ? 'très pluvieuse' : s.wet > 1.12 ? 'pluvieuse' : '';
  const title = heat && rain ? `Une saison ${heat} et ${rain}` : heat || rain ? `Une saison ${heat || rain}` : 'Une saison dans la moyenne', facts = [];
  facts.push(Math.abs(s.warm) < 0.15 ? "D'avril à septembre, la température est restée dans la moyenne de l'époque." : `D'avril à septembre, il a fait ${fr(s.warm)} °C de ${s.warm > 0 ? 'plus' : 'moins'} que la moyenne de l'époque.`);
  if (s.frost) facts.push(`Il a gelé ${s.frost} nuit${s.frost > 1 ? 's' : ''} en avril et mai, quand les bourgeons sont fragiles.`);
  facts.push(s.hot ? `Il a fait 30 °C ou plus pendant ${s.hot} jour${s.hot > 1 ? 's' : ''}, contre ${Math.round(s.usual.hot)} en moyenne.` : "Il n'a jamais fait 30 °C.");
  facts.push(s.pick < 0.6 ? 'Septembre, le mois des vendanges, a été sec.' : s.pick > 1.5 ? 'Septembre, le mois des vendanges, a été très pluvieux.' : 'Septembre, le mois des vendanges, a eu une pluie normale.');
  const wine = s.warm > 0.4 ? (s.wet < 0.88 ? 'Une année comme ça donne en général des raisins très mûrs et des vins riches, puissants.' : 'Une année comme ça donne en général des raisins mûrs et des vins généreux.') : s.warm < -0.4 ? (s.wet > 1.12 ? 'Une année comme ça est difficile : les vins sont en général plus légers et plus vifs.' : 'Une année comme ça donne en général des vins frais et élégants.') : s.wet > 1.3 ? 'Avec autant de pluie, les vins sont en général plus souples.' : 'Une année comme ça donne en général des vins équilibrés.';
  return { title, facts, wine };
}

// Le fil de sa vie, année après année. history : les mouvements de ce vin.
export function life(w, history = [], now = new Date().getFullYear(), window = null) {
  const rows = [], mine = (y, t) => rows.push({ year: y, text: t, mine: true });
  if (!w.vintage || w.vintage > now) return rows;
  for (let y = w.vintage; y <= now; y++) if (YEARS[y]) rows.push({ year: y, text: YEARS[y][0] });
  mine(w.vintage, 'Le raisin est récolté.');
  const add = (type, one, many) => { const m = new Map(); for (const h of history) if (h.wineId === w.id && h.type === type && (type === 'in' || h.reason === 'bue')) { const y = +h.date.slice(0, 4); m.set(y, (m.get(y) || 0) + h.qty); } for (const [y, n] of m) if (y >= w.vintage) mine(y, n > 1 ? many(n) : one); };
  add('in', 'La bouteille entre dans ta cave.', (n) => `${n} bouteilles entrent dans ta cave.`); add('out', 'Tu en ouvres une.', (n) => `Tu en ouvres ${n}.`);
  mine(now, now === w.vintage ? 'Le vin vient de naître.' : `Aujourd'hui, ce vin a ${now - w.vintage} an${now - w.vintage > 1 ? 's' : ''}.`);
  if (window?.from > now) mine(window.from, 'Il commence à être bon à boire.');
  if (window?.to > now) mine(window.to, 'Dernière année conseillée pour le boire.');
  return rows.map((r, i) => ({ ...r, i })).sort((a, b) => a.year - b.year || !!b.mine - !!a.mine || a.i - b.i);
}
export const story = (year) => YEARS[year] || null;
export const hasLife = (w) => !!w.vintage && w.vintage >= FIRST && w.vintage <= new Date().getFullYear();
export const weather = (w) => { const at = locate(w); return at?.region ? season(w.vintage, at.region) : null; };
