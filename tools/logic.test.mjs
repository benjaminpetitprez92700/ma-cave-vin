import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as L from '../www/js/logic.js';
import * as G from '../www/js/geo.js';
import * as T from '../www/js/taste.js';
import * as D from '../www/js/dash.js';

const wine = (o = {}) => L.cleanWine({ name: 'Test', color: 'rouge', vintage: 2018, ...o });
const cave = (...wines) => ({ ...L.emptyState(), wines });

test('prix et années à la française', () => {
  assert.equal(L.parseNumber('1 234,50 €'), 1234.5);
  assert.equal(L.parseNumber(''), null);
  assert.equal(L.parseNumber('abc'), null);
  assert.equal(L.parseNumber('0'), 0);
  assert.equal(L.parseYear('18'), null);
  assert.equal(L.parseYear('2019'), 2019);
});
test('les emplacements identiques sont regroupés', () => {
  const p = L.cleanPlaces([{ rack: 'A', shelf: '1', qty: 2 }, { rack: 'a ', shelf: 1, qty: 3 }, { rack: 'B', qty: 0 }]);
  assert.deepEqual(p, [{ rack: 'A', shelf: '1', qty: 5 }]);
});
test('statut de dégustation', () => {
  const w = wine({ from: 2024, to: 2030 });
  assert.deepEqual([2023, 2024, 2028, 2029, 2030, 2031].map((y) => L.status(w, y)),
    ['garder', 'pret', 'pret', 'vite', 'vite', 'depasse']);
  assert.equal(L.drinkWindow(wine()).estimated, true);
  assert.equal(L.status(wine({ vintage: '' })), 'inconnu');
  assert.deepEqual([wine({ from: 2030, to: 2025 })].map((x) => [x.from, x.to]), [[2025, 2030]]);
});
test('entrée, sortie et annulation', () => {
  const w = wine(), s = cave(w);
  const a = L.addBottles(s, w.id, { rack: 'A', shelf: '1' }, 6);
  assert.equal(L.qty(w), 6);
  const o = L.takeBottles(s, w.id, 0, 99, { rating: 4 });
  assert.equal(o.qty, 6); assert.equal(L.qty(w), 0);
  assert.equal(L.takeBottles(s, w.id, 0, 1), null);
  L.undo(s, o.id);
  assert.deepEqual(w.places, [{ rack: 'A', shelf: '1', qty: 6 }]);
  L.undo(s, a.id);
  assert.equal(L.qty(w), 0); assert.equal(s.history.length, 0);
});
test('recherche sans accents et filtres', () => {
  const ws = [wine({ name: 'Côte-Rôtie', region: 'Rhône', places: [{ qty: 1 }] }), wine({ name: 'Vidé' })];
  assert.equal(L.search(ws, { q: 'cote rhone 2018' }).length, 1);
  assert.equal(L.search(ws, { q: 'bordeaux' }).length, 0);
  assert.equal(L.search(ws, { stock: 'out' })[0].name, 'Vidé');
});
test('noms des emplacements', () => {
  assert.equal(L.placeName({ rack: '', shelf: '3' }), 'Clayette 3');
  assert.equal(L.placeName({ rack: 'Cave', shelf: 'clayette 2' }), 'Cave, clayette 2');
  assert.equal(L.placeName({ rack: '', shelf: '' }), 'Non rangé');
});
test('statistiques', () => {
  const s = cave(wine({ price: '10', places: [{ qty: 3 }] }), wine({ places: [{ qty: 2 }] }), wine());
  const r = L.stats(s);
  assert.deepEqual([r.bottles, r.wines, r.value, r.unpriced], [5, 2, 30, 2]);
});
test('une sauvegarde abîmée ou piégée est nettoyée', () => {
  assert.equal(L.cleanState({}), null);
  const s = L.cleanState({ wines: [null, { id: '"><img>', name: 5, color: 'constructor', places: 'x' }], history: [{ date: '<b>' }] });
  assert.match(s.wines[0].id, /^\w+$/); assert.equal(s.wines[0].color, 'autre');
  assert.match(s.history[0].date, /^\d{4}-/);
});
test('chaque nouveau vin a son identifiant', () => assert.notEqual(wine().id, wine().id));
test('prix estimés, classement et statuts', () => {
  const a = wine({ price: 20, priceLow: 60, priceHigh: 40, places: [{ qty: 2 }], from: 2020, to: 2040 }), b = wine({ priceLow: 100, priceHigh: 140, places: [{ qty: 1 }], from: 2035, to: 2040 });
  assert.deepEqual([a.priceLow, a.priceHigh], [40, 60]);
  const r = L.stats(cave(a, b), 2026);
  assert.deepEqual([r.value, r.unpriced, r.estLow, r.estHigh, r.estimated], [40, 1, 180, 260, 3]);
  assert.equal(r.best[0], b); assert.deepEqual(r.status, { pret: 2, garder: 1 });
});
test("ce que l'IA a trouvé survit à une sauvegarde", () => {
  const w = wine({ ai: { food: 'Gigot', pirate: 'x' }, aiAt: 5, food: 'Gigot' });
  const s = L.cleanState(JSON.parse(JSON.stringify({ ...cave(w), meals: [{ meal: 'Raclette', at: 1, advice: '', picks: [{ wineId: w.id, why: 'a', serving: '' }] }] })));
  assert.deepEqual(s.wines[0].ai, { food: 'Gigot' }); assert.equal(s.meals[0].picks[0].wineId, w.id);
});
test('deux caves', () => {
  const w = wine({ places: [{ rack: 'Cave salle', shelf: '2', qty: 3 }, { rack: 'Cave cuisine', qty: 1 }] }), s = cave(w);
  assert.deepEqual(L.cellarNames(s), ['Cave cuisine', 'Cave salle', 'Garage']);
  assert.equal(L.qtyIn(w, 'cave salle'), 3); assert.equal(L.search([w], { rack: 'Autre' }).length, 0);
  assert.equal(L.renameCellar(s, 'Cave salle', 'Cave cuisine'), false);
  assert.equal(L.renameCellar(s, 'Cave salle', 'Salon'), true);
  assert.deepEqual([L.cellarNames(s), w.places[0].rack], [['Cave cuisine', 'Salon', 'Garage'], 'Salon']);
  assert.deepEqual(L.cleanState({ wines: [] }).cellars, L.CELLARS);
});
test('sw.js liste tous les fichiers de www', () => {
  const root = new URL('../www/', import.meta.url);
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll('//', '/').slice(root.pathname.length)).filter((f) => !/^sw\.js$|LICENSE/.test(f));
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of files) assert.ok(sw.includes(`'${f}'`), `${f} manque dans FILES (www/sw.js)`);
});
test('toujours les mêmes endroits, et rien sans cave', () => {
  const s = L.cleanState({ cellars: ['Cave cuisine', 'Cave salle'], wines: [
    { id: 'a', name: 'A', places: [{ rack: '', shelf: 'Clayette 2', qty: 3 }, { rack: 'Cave cuisine', shelf: '2', qty: 1 }, { rack: 'Cave 3', qty: 2 }, { rack: 'cave salle', shelf: '1', qty: 4 }] },
    { id: 'b', name: 'B', places: [{ qty: 5 }] }], history: [{ id: 'h', wineId: 'b', type: 'out', qty: 1 }] });
  assert.deepEqual(s.cellars, L.CELLARS);
  assert.deepEqual(s.wines[0].places, [{ rack: 'Cave cuisine', shelf: '2', qty: 4 }, { rack: 'Cave cuisine', shelf: '', qty: 2 }, { rack: 'Cave salle', shelf: '1', qty: 4 }]);
  L.undo(s, 'h'); assert.deepEqual(s.wines[1].places, [{ rack: 'Cave cuisine', shelf: '', qty: 6 }]);
  const [c, r] = L.layout(s);
  assert.deepEqual([c.qty, c.cap, c.shelves.map((x) => [x.name, x.qty, x.cap])], [12, 200, [['1', 0, 50], ['2', 4, 50], ['3', 0, 50], ['4', 0, 50], ['', 8, 0]]]);
  assert.deepEqual([r.qty, r.shelves.map((x) => [x.qty, x.cap])], [4, [[4, 10], [0, 10]]]);
  L.tidy(s, 'b', 'Cave cuisine', '3'); L.tidy(s, 'a', 'Cave cuisine', '2');
  assert.deepEqual(L.layout(s)[0].shelves.map((x) => x.qty), [0, 6, 6, 0]);
  assert.deepEqual(L.cleanState(JSON.parse(JSON.stringify(s))), s);
  s.cellars[0].shelves = 2; assert.equal(L.layout(s)[0].shelves.at(-1).qty, 6);
});
test('le journal suit le nouveau nom', () => {
  const w = wine({ name: 'tets', vintage: '' }), s = cave(w);
  L.addBottles(s, w.id, { rack: 'Cave cuisine' }, 1);
  Object.assign(w, { name: 'Belle Époque', color: 'bulles' });
  assert.deepEqual([L.cleanState(s).history[0].label, L.cleanState(s).history[0].color], ['Belle Époque', 'bulles']);
  s.wines = []; L.relabel(s.history, w); assert.equal(L.cleanState(s).history[0].label, 'Belle Époque');
});
test('le garage est un casier sans clayette', () => {
  const s = L.cleanState({ wines: [{ id: 'a', name: 'A', places: [{ rack: 'garage', shelf: '3', qty: 2 }, { rack: 'Garage', qty: 1 }] }] });
  assert.deepEqual(s.wines[0].places, [{ rack: 'Garage', shelf: '', qty: 3 }]);
  const g = L.layout(s)[2]; assert.deepEqual([g.casier, g.qty, g.cap, g.shelves.length, g.shelves[0].qty], [true, 3, 60, 1, 3]);
  assert.equal(L.placeName(s.wines[0].places[0]), 'Garage');
});
test('périodes du dashboard', () => {
  const w = D.periods('semaine', 0, '2026-12-29'), m = D.periods('mois', 0, '2026-12-29'), y = D.periods('annee', 0, '2026-12-29');
  assert.deepEqual([w.length, w[11].start, w[11].end, w[10].end], [12, '2026-12-28', '2027-01-03', '2026-12-27']);
  assert.deepEqual([m[0].start, m[11].end, m[1].start, m[11].title], ['2026-01-01', '2026-12-31', '2026-02-01', 'Ce mois-ci']);
  assert.deepEqual(y.map((x) => x.label), ['2022', '2023', '2024', '2025', '2026']);
  assert.deepEqual(D.periods('mois', 1, '2026-12-29')[11].start, '2025-12-01');
  for (const g of ['semaine', 'mois', 'annee']) { const all = [...D.periods(g, 1, '2026-03-31'), ...D.periods(g, 0, '2026-03-31')]; for (let i = 1; i < all.length; i++) assert.equal(new Date(all[i].start) - new Date(all[i - 1].end), 864e5); }
});
test('mouvements, évolution et gains', () => {
  const t = L.today(), d = new Date(), y = d.getFullYear();
  const s = L.cleanState({ wines: [{ id: 'a', name: 'A', price: 10, priceLow: 12, priceHigh: 18, places: [{ qty: 4 }] }, { id: 'b', name: 'B', price: 30, now: 25, places: [{ qty: 2 }] }, { id: 'c', name: 'C', places: [{ qty: 1 }] }],
    history: [{ wineId: 'a', type: 'in', qty: 6, date: `${y - 1}-05-01` }, { wineId: 'a', type: 'out', reason: 'bue', qty: 2, date: t }, { wineId: 'b', type: 'in', qty: 2, date: t }, { wineId: 'c', type: 'in', qty: 1, date: t }] });
  const ps = D.periods('annee'), f = D.flow(s.history, ps[4]);
  assert.deepEqual([f.in, f.out, f.drunk, f.bought, f.boughtNo, f.drank], [3, 2, 2, 60, 1, 20]);
  assert.deepEqual(D.evolution(s, ps).map((e) => [e.bottles, e.value, e.cost]), [[0, 0, 0], [0, 0, 0], [0, 0, 0], [6, 90, 60], [7, 110, 100]]);
  const g = D.gains(s); assert.deepEqual([g.value, g.cost, g.gain, g.covered, g.unknown, g.rows.map((r) => r.gain)], [110, 100, 10, 6, 1, [20, -10]]);
  const a = s.wines[0]; assert.deepEqual(a.quotes.map((q) => q.v), [15]);
  a.priceLow = a.priceHigh = 20; L.track(a, Date.now() + 5 * 864e5); assert.deepEqual(a.quotes.map((q) => q.v), [15, 20]); assert.equal(D.unitAt(a, t), 15);
  assert.deepEqual(L.cleanState(JSON.parse(JSON.stringify(s))), s);
  const due = D.deadlines(L.cleanState({ wines: [{ to: y + 1, places: [{ qty: 3 }] }, { to: y - 2, places: [{ qty: 1 }] }, { places: [{ qty: 5 }], color: 'autre' }] }));
  assert.deepEqual([due.rows[0].qty, due.rows[2].qty, due.none], [1, 3, 5]);
});
test('carte : chaque vin retrouve son vignoble', () => {
  const at = (o) => G.locate(wine({ name: 'X', region: '', ...o }));
  assert.equal(at({ region: 'Bourgogne' }).region, at({ name: 'Chablis' }).region);
  assert.notEqual(at({ region: 'Bordeaux' }).region, at({ region: 'Alsace' }).region);
  assert.ok(at({ region: 'Toscane, Italie' }).country);
  assert.equal(at({ name: 'Cuvée du voisin' }), null);
  const m = G.wineMap([wine({ id: 'a', region: 'Bordeaux', places: [{ qty: 2 }] }), wine({ id: 'b', region: 'Italie', places: [{ qty: 1 }] }), wine({ id: 'c', name: 'Mystère', region: '', places: [{ qty: 3 }] }), wine({ id: 'd', region: 'Alsace', places: [] })]);
  assert.deepEqual([m.regions.filter((r) => r.qty).map((r) => r.qty), m.abroad.length, m.unknown.length], [[2], 1, 1]);
});
test('surprise : une bouteille prête, jamais deux fois la même', () => {
  const y = new Date().getFullYear(), w = (id, o) => wine({ id, name: id, color: 'rouge', places: [{ qty: 1 }], from: y - 2, to: y + 3, ...o });
  const all = [w('a'), w('b', { color: 'blanc' }), w('tot', { from: y + 5, to: y + 9 }), w('vide', { places: [] })];
  for (let i = 0; i < 20; i++) { const s = L.surprise(all, { not: 'a' }); assert.equal(s.wine.id, 'b'); assert.equal(s.ring[s.index], s.wine); assert.equal(s.early, false); }
  assert.equal(L.surprise(all, { color: 'rose' }), null);
  assert.equal(L.surprise([all[2]]).early, true); assert.equal(L.surprise([]), null);
});
test('réserver, sortir une réservée, annuler', () => {
  const w = wine({ id: 'a', places: [{ rack: 'Cave cuisine', shelf: '1', qty: 3 }] }), s = L.cleanState(cave(w)), x = s.wines[0];
  const h = L.addHold(x, { label: 'Noël', qty: 2, date: '2030-12-24' });
  assert.deepEqual([L.held(x), L.free(x)], [2, 1]); assert.equal(L.addHold(x, { label: 'Trop', qty: 5 }).qty, 1); assert.equal(L.addHold(x, { label: 'Plus rien', qty: 1 }), null);
  assert.equal(L.surprise(s.wines), null);
  assert.deepEqual(L.cleanState(JSON.parse(JSON.stringify(s))), s);
  const e = L.takeBottles(s, 'a', 0, 2, { holdId: h.id }); assert.deepEqual([e.qty, e.hold, L.qty(x), L.promised(x)], [2, 'Noël', 1, 1]); assert.equal('holdId' in e, false);
  L.undo(s, e.id); assert.deepEqual([L.qty(x), L.promised(x), x.holds[0].label, x.holds[0].qty], [3, 3, 'Noël', 2]);
  L.takeBottles(s, 'a', 0, 2); assert.deepEqual([L.held(x), L.promised(x), L.free(x)], [1, 3, 0]);
});
test('formats : 75 cl par défaut, les vieilles fiches aussi', () => {
  assert.deepEqual([wine().size, wine({ size: '150' }).size, wine({ size: 42 }).size, wine({ size: 37.5 }).size], [75, 150, 75, 37.5]);
  assert.equal(L.sizeName(wine()), ''); assert.equal(L.sizeName(wine({ size: 150 })), 'Magnum');
  assert.equal(L.search([wine({ size: 150, places: [{ qty: 1 }] })], { q: 'magnum' }).length, 1);
});
test('goûts : appris des notes, sans avis pas de score', () => {
  const w = [wine({ id: 'r', region: 'Rhône', grapes: 'Syrah', places: [{ qty: 2 }] }), wine({ id: 'b', color: 'blanc', region: 'Alsace', grapes: 'Riesling', places: [{ qty: 2 }] }), wine({ id: 'n', region: 'Rhône', grapes: 'Syrah, viognier', places: [{ qty: 1 }] }), wine({ id: 'm', color: 'blanc', region: 'Alsace', places: [{ qty: 1 }] }), wine({ id: 'z', color: 'bulles', places: [{ qty: 1 }] })];
  const h = (wineId, rating, o) => ({ wineId, type: 'out', reason: 'bue', rating, color: wineId === 'r' ? 'rouge' : 'blanc', date: '2026-01-01', ...o });
  const s = L.cleanState({ wines: w, history: [h('r', 5, { tags: ['fruite', 'fruite', '<x>'], note: 'Super' }), h('r', 5), h('b', 1, { tags: ['acide'] })], tastes: 'Pas trop de bois' });
  assert.deepEqual(s.history[0].tags, ['fruite']);
  const m = (id) => T.match(s, s.wines.find((x) => x.id === id));
  assert.ok(m('n') > 70 && m('m') < 50 && m('n') <= 99, `${m('n')} ${m('m')}`); assert.equal(m('z'), null);
  assert.equal(T.match({ ...s, history: [] }, w[0]), null);
  const t = T.summary(s); for (const x of ['Pas trop de bois', 'fruité', 'trop acide', 'Super', 'Rhône 5.0/5']) assert.ok(t.includes(x), x);
  assert.equal(T.summary(L.emptyState()), '');
});
