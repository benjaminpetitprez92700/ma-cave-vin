// La roue des arômes : dix familles, et six arômes dans chacune. On touche une famille, elle s'ouvre.
export const FAMILIES = [
  ['rouges', 'Fruits rouges', '#b3203f', { cerise: 'Cerise', fraise: 'Fraise', framboise: 'Framboise', groseille: 'Groseille', griotte: 'Griotte', grenade: 'Grenade' }],
  ['noirs', 'Fruits noirs', '#5b2a6e', { cassis: 'Cassis', mure: 'Mûre', myrtille: 'Myrtille', prune: 'Prune', pruneau: 'Pruneau', figue: 'Figue' }],
  ['epices', 'Épices', '#9c4a16', { poivre: 'Poivre', reglisse: 'Réglisse', cannelle: 'Cannelle', girofle: 'Clou de girofle', muscade: 'Muscade', anis: 'Anis' }],
  ['bois', 'Bois et grillé', '#6b4427', { vanille: 'Vanille', cedre: 'Cèdre', chene: 'Chêne', fume: 'Fumé', cafe: 'Café', cacao: 'Cacao' }],
  ['terre', 'Terre et cuir', '#54493b', { sousbois: 'Sous-bois', truffe: 'Truffe', champignon: 'Champignon', cuir: 'Cuir', tabac: 'Tabac', gibier: 'Gibier' }],
  ['mineral', 'Minéral', '#46606e', { silex: 'Pierre à fusil', craie: 'Craie', iode: 'Iode', graphite: 'Graphite', ardoise: 'Ardoise', petrole: 'Pétrole' }],
  ['vegetal', 'Végétal', '#33683a', { herbe: 'Herbe coupée', poivron: 'Poivron', buis: 'Buis', menthe: 'Menthe', garrigue: 'Garrigue', foin: 'Foin' }],
  ['gourmand', 'Gourmand', '#93600a', { miel: 'Miel', beurre: 'Beurre', brioche: 'Brioche', noisette: 'Noisette', amande: 'Amande', caramel: 'Caramel' }],
  ['clairs', 'Fruits clairs', '#ad5414', { citron: 'Citron', pamplemousse: 'Pample-mousse', pomme: 'Pomme', poire: 'Poire', peche: 'Pêche', exotique: 'Fruits exotiques' }],
  ['fleurs', 'Fleurs', '#a83a72', { rose: 'Rose', violette: 'Violette', pivoine: 'Pivoine', acacia: 'Acacia', tilleul: 'Tilleul', oranger: "Fleur d'oranger" }],
].map(([id, name, color, items]) => ({ id, name, color, items: Object.entries(items).map(([k, n]) => ({ id: k, name: n })) }));
const plain = (s) => s.replace('Pample-mousse', 'Pamplemousse');
export const AROMAS = Object.fromEntries(FAMILIES.flatMap((f) => f.items.map((a) => [a.id, plain(a.name)])));
const famOf = Object.fromEntries(FAMILIES.flatMap((f) => f.items.map((a) => [a.id, f])));
export const colorOf = (id) => famOf[id].color;

// Ce qu'on sent souvent dans un cépage. Un repère pour chercher, pas une réponse.
const USUAL = { 'pinot noir': 'cerise framboise griotte sousbois violette', merlot: 'prune cerise mure cacao truffe', 'cabernet sauvignon': 'cassis cedre poivron graphite tabac', 'cabernet franc': 'framboise poivron violette graphite', syrah: 'poivre violette mure fume cuir', grenache: 'fraise figue garrigue poivre cacao', mourvedre: 'mure cuir garrigue poivre', carignan: 'mure garrigue reglisse', gamay: 'fraise cerise pivoine groseille', malbec: 'prune mure violette reglisse', cot: 'prune mure violette reglisse', tannat: 'mure reglisse cacao', nebbiolo: 'rose cerise truffe reglisse', sangiovese: 'griotte cuir tabac', tempranillo: 'fraise pruneau vanille cuir', chardonnay: 'beurre noisette citron brioche acacia', sauvignon: 'pamplemousse buis herbe exotique silex', chenin: 'pomme miel tilleul poire', riesling: 'citron petrole peche ardoise', gewurztraminer: 'rose exotique cannelle', 'pinot gris': 'poire miel fume', viognier: 'peche violette acacia', marsanne: 'amande acacia miel', roussanne: 'poire tilleul miel', semillon: 'miel oranger caramel', muscat: 'rose oranger peche', melon: 'iode citron pomme', aligote: 'citron pomme noisette', savagnin: 'noisette pomme muscade' };
const BY_COLOR = { rouge: 'cerise cassis mure poivre violette sousbois', blanc: 'citron pomme peche acacia beurre', rose: 'fraise groseille pamplemousse peche', bulles: 'brioche pomme citron amande craie', moelleux: 'miel oranger exotique caramel', autre: '' };
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function usual(w) {
  if (!w) return []; const g = fold(w.grapes); let keys = Object.keys(USUAL).filter((k) => g.includes(k)); if (keys.includes('cabernet sauvignon') && !/(^|[^t]) ?sauvignon/.test(g.replace(/cabernet[- ]sauvignon/g, ''))) keys = keys.filter((k) => k !== 'sauvignon');
  if (w.color === 'rouge' || w.color === 'rose') keys = keys.filter((k) => k !== 'sauvignon');
  const out = new Map(); for (const k of keys) USUAL[k].split(' ').forEach((a, i) => out.set(a, (out.get(a) || 0) + 6 - i));
  const list = [...out].sort((a, b) => b[1] - a[1]).map(([a]) => a).slice(0, 7);
  return list.length ? list : (BY_COLOR[w.color] || '').split(' ').filter(Boolean);
}
// Les arômes notés, du plus fréquent au plus rare.
export function count(rows) { const m = new Map(); for (const h of rows) for (const a of h.aromas || []) m.set(a, (m.get(a) || 0) + 1); return [...m].map(([id, n]) => ({ id, name: AROMAS[id], n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)); }

const NS = 'http://www.w3.org/2000/svg', el = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); parent?.append(e); return e; };
const at = (r, a) => [r * Math.sin(a), -r * Math.cos(a)].map((v) => v.toFixed(2)).join(' ');
const ring = (r0, r1, a0, a1) => `M${at(r1, a0)}A${r1} ${r1} 0 0 1 ${at(r1, a1)}L${at(r0, a1)}A${r0} ${r0} 0 0 0 ${at(r0, a0)}Z`;
function label(g, text, r, a, size) {
  const words = text.includes('-') && !text.includes(' ') && text.length > 10 ? text.replace('-', '- ').split(' ') : text.split(' '), lines = words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)] : words, [x, y] = at(r, a).split(' ').map(Number), t = el('text', { x, y, 'font-size': size, 'text-anchor': 'middle' }, g);
  lines.forEach((l, i) => { el('tspan', { x, dy: i ? size * 1.08 : -((lines.length - 1) * size * 1.08) / 2 + size * 0.35 }, t).textContent = l; });
}

// La roue à toucher. on : les arômes déjà choisis ; hint : ceux à signaler d'un point ; onChange(liste).
export function wheel(box, { on = [], hint = [], onChange }) {
  const picked = new Set(on); let open = null, hints = new Set(hint);
  const svg = el('svg', { viewBox: '-200 -200 400 400', role: 'group', 'aria-label': 'Roue des arômes' }); box.replaceChildren(svg); box.classList.add('wheel');
  const press = (g, name, fn, pressed) => { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', name); if (pressed !== undefined) g.setAttribute('aria-pressed', pressed); g.onclick = fn; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; };
  function draw(focus) {
    svg.replaceChildren(); const step = (2 * Math.PI) / FAMILIES.length, shut = !open;
    const inner = el('g', { class: shut ? 'in' : 'small' }, svg), [r0, r1] = shut ? [62, 196] : [50, 84];
    FAMILIES.forEach((f, i) => {
      const g = el('g', { class: 'fam' }, inner), a = i * step, n = f.items.filter((x) => picked.has(x.id)).length, tip = f.items.some((x) => hints.has(x.id));
      el('path', { d: ring(r0, open === f ? r1 + 5 : r1, a - step / 2, a + step / 2), fill: f.color }, g);
      if (shut) { label(g, f.name, 143, a, 15); if (n) { const [x, y] = at(86, a).split(' '); el('circle', { cx: x, cy: y, r: 11, fill: '#fff' }, g); const t = el('text', { x, y: +y + 4.6, 'font-size': 13, 'text-anchor': 'middle', style: 'fill:#251a20' }, g); t.textContent = n; } else if (tip) { const [x, y] = at(84, a).split(' '); el('circle', { cx: x, cy: y, r: 5, class: 'hint-dot' }, g); } }
      press(g, `${f.name}${n ? `, ${n} choisi${n > 1 ? 's' : ''}` : ''}`, () => { open = open === f ? null : f; draw('first'); }); g.dataset.fam = f.id;
    });
    if (open) {
      const outer = el('g', { class: 'out' }, svg), s2 = (2 * Math.PI) / open.items.length;
      open.items.forEach((x, i) => {
        const g = el('g', { class: `aroma${picked.has(x.id) ? ' on' : ''}` }, outer), a = i * s2;
        el('path', { d: ring(94, 196, a - s2 / 2, a + s2 / 2), fill: open.color }, g); label(g, x.name, 145, a, 17); g.dataset.aroma = x.id;
        if (picked.has(x.id)) { const [cx, cy] = at(178, a).split(' ').map(Number); el('path', { d: `M${cx - 7} ${cy}l5 5l9 -10`, class: 'tick' }, g); } else if (hints.has(x.id)) { const [cx, cy] = at(178, a).split(' '); el('circle', { cx, cy, r: 5, class: 'hint-dot' }, g); }
        press(g, plain(x.name), () => { if (picked.has(x.id)) picked.delete(x.id); else if (picked.size < 12) picked.add(x.id); onChange([...picked]); draw(x.id); }, picked.has(x.id));
      });
    }
    const c = el('g', { class: 'core' }, svg); el('circle', { r: shut ? 56 : 45 }, c);
    if (open) { label(c, 'Toutes les familles', 0, 0, 13); press(c, 'Revenir à toutes les familles', () => { open = null; draw('first'); }); }
    else { const t = el('text', { y: picked.size ? 4 : 5, 'font-size': picked.size ? 34 : 15, 'text-anchor': 'middle' }, c); t.textContent = picked.size || 'Choisis'; if (picked.size) { const u = el('text', { y: 24, 'font-size': 13, 'text-anchor': 'middle' }, c); u.textContent = picked.size > 1 ? 'arômes' : 'arôme'; } }
    if (focus && document.activeElement === document.body) (svg.querySelector(`[data-aroma="${focus}"]`) || svg.querySelector('[tabindex]'))?.focus({ preventScroll: true });
  }
  draw();
  return { set(list) { picked.clear(); list.forEach((x) => picked.add(x)); draw(); }, hint(list) { hints = new Set(list); draw(); } };
}

// Ton nez en un coup d'œil : plus une famille revient souvent, plus sa part est grande.
export function portrait(box, rows) {
  const n = FAMILIES.map((f) => rows.reduce((t, h) => t + (h.aromas || []).filter((a) => famOf[a] === f).length, 0)), top = Math.max(1, ...n), svg = el('svg', { viewBox: '-200 -200 400 400', role: 'img', 'aria-label': `Tes arômes par famille : ${FAMILIES.map((f, i) => (n[i] ? `${f.name} ${n[i]}` : '')).filter(Boolean).join(', ')}` }), step = (2 * Math.PI) / FAMILIES.length;
  box.replaceChildren(svg); box.classList.add('wheel', 'still');
  for (const r of [75, 125]) el('circle', { r, class: 'grid' }, svg);
  FAMILIES.forEach((f, i) => { const a = i * step; if (n[i]) el('path', { d: ring(26, 26 + 99 * Math.sqrt(n[i] / top), a - step / 2 + 0.025, a + step / 2 - 0.025), fill: f.color, class: 'part' }, svg); const g = el('g', { class: n[i] ? 'name' : 'name none' }, svg); label(g, f.name, 162, a, 14); });
}
