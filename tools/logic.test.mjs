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
test('sw.js liste tous les fichiers de www', () => {
  const root = new URL('../www/', import.meta.url);
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll('//', '/').slice(root.pathname.length)).filter((f) => !/^sw\.js$|LICENSE/.test(f));
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of files) assert.ok(sw.includes(`'${f}'`), `${f} manque dans FILES (www/sw.js)`);
});
