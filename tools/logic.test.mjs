import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as L from '../www/js/logic.js';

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
  assert.deepEqual(L.cellarNames(s), ['Cave cuisine', 'Cave salle']);
  assert.equal(L.qtyIn(w, 'cave salle'), 3); assert.equal(L.search([w], { rack: 'Autre' }).length, 0);
  assert.equal(L.renameCellar(s, 'Cave salle', 'Cave cuisine'), false);
  assert.equal(L.renameCellar(s, 'Cave salle', 'Salon'), true);
  assert.deepEqual([L.cellarNames(s), w.places[0].rack], [['Cave cuisine', 'Salon'], 'Salon']);
  assert.deepEqual(L.cleanState({ wines: [] }).cellars, L.CELLARS);
});
test('sw.js liste tous les fichiers de www', () => {
  const root = new URL('../www/', import.meta.url);
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll('//', '/').slice(root.pathname.length)).filter((f) => !/^sw\.js$|LICENSE/.test(f));
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of files) assert.ok(sw.includes(`'${f}'`), `${f} manque dans FILES (www/sw.js)`);
});
test('toujours deux caves, et rien sans cave', () => {
  const s = L.cleanState({ cellars: ['Cave cuisine', 'Cave salle', 'Cave 3'], wines: [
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
