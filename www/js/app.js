import * as L from './logic.js';
import * as S from './store.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = one + 's') => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;
const bottles = (n) => plural(n, 'bouteille');
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 });
const dateFr = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const wineById = (id) => S.state.wines.find((w) => w.id === id);

const REGIONS = ['Alsace', 'Beaujolais', 'Bordeaux', 'Bourgogne', 'Champagne', 'Corse', 'Jura', 'Languedoc', 'Loire', 'Provence', 'Rhône',
  'Roussillon', 'Savoie', 'Sud-Ouest', 'Espagne', 'Italie', 'Portugal'];
const TITLES = { cave: 'Ma cave', casiers: 'Mes casiers', boire: 'À boire', bilan: 'Bilan' };
const ui = { tab: 'cave', q: '', color: '', region: '', stock: 'in', sort: 'recent', histMax: 30 };

/* ---------- petits morceaux ---------- */
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CLOSE = svg('M6 6l12 12M18 6 6 18');
const stars = (n) => (n ? `<span class="stars" role="img" aria-label="${n} sur 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>` : '');
const bottle = (w) => `<span class="pic" data-color="${w.color}"${w.photo ? ` data-photo="${w.id}"` : ''}>
  <svg viewBox="0 0 40 60" aria-hidden="true"><path class="glass" d="M16 4h8v14c0 5 6 7 6 14v22a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V32c0-7 6-9 6-14z"/><path class="label" d="M10 36h20v13H10z"/></svg></span>`;
const badge = (w) => { const s = L.status(w); return s === 'inconnu' ? '' : `<span class="badge ${s}">${L.STATUS[s]}</span>`; };

function windowText(w) {
  const d = L.drinkWindow(w);
  if (!d) return '';
  const t = d.from && d.to ? (d.from === d.to ? `en ${d.from}` : `de ${d.from} à ${d.to}`) : d.from ? `à partir de ${d.from}` : `jusqu'en ${d.to}`;
  return `${t}${d.estimated ? ' (estimation)' : ''}`;
}
const card = (w, extra = '') => {
  const n = L.qty(w);
  return `<li class="card">
    <button class="card-main" data-wine="${w.id}">${bottle(w)}
      <span class="card-txt"><b>${esc(L.fullName(w))}</b>
        <small>${esc([w.producer, w.region].filter(Boolean).join(' · ') || L.COLORS[w.color].label)}</small>
        ${extra || badge(w)}</span>
      <span class="count" aria-label="${bottles(n)}">${n}</span></button>
    ${n ? `<button class="drink" data-drink="${w.id}" aria-label="Sortir une bouteille de ${esc(w.name)}">${svg('M7 3h10l.5 5a5.500 5.500 0 0 1-11 0zM12 14v7M8 21h8')}</button>` : ''}
  </li>`;
};
async function fillPhotos(root) {
  for (const el of $$('[data-photo]', root)) {
    S.getPhoto(el.dataset.photo).then((p) => {
      if (!p || !el.isConnected) return;
      const img = new Image();
      img.alt = ''; img.src = el.dataset.full ? p.full : p.thumb;
      el.replaceChildren(img);
    });
  }
}

let toastTimer;
function toast(msg, action, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) $('button', t).onclick = () => { hide(); fn(); };
  const hide = () => { clearTimeout(toastTimer); t.classList.remove('on'); if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); };
  hide();
  t.showPopover?.();
  t.classList.add('on');
  toastTimer = setTimeout(hide, action ? 7000 : 3500);
}

/* ---------- fenêtres ---------- */
function sheet(title, body, cls = '') {
  const d = document.createElement('dialog');
  d.className = 'sheet ' + cls;
  d.setAttribute('aria-label', title);
  d.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Fermer">${CLOSE}</button></header><div class="sheet-body">${body}</div>`;
  document.body.append(d);
  d.tryClose = async () => { if (!d.isDirty?.() || await ask('Abandonner la saisie ?', 'Ce que tu as écrit ne sera pas enregistré.', 'Abandonner', 'Continuer la saisie')) d.close(); };
  d.addEventListener('cancel', (e) => { if (e.target === d) { e.preventDefault(); d.tryClose(); } });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.tryClose(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}
const closeAll = () => $$('dialog').forEach((d) => d.close());

function ask(title, msg, yes, no = 'Annuler', danger = true) {
  return new Promise((res) => {
    const d = sheet(title, `<p>${esc(msg)}</p><div class="actions"><button class="btn" data-no>${esc(no)}</button><button class="btn ${danger ? 'danger' : 'main'}" data-yes>${esc(yes)}</button></div>`, 'small');
    let ok = false;
    $('[data-yes]', d).onclick = () => { ok = true; d.close(); };
    $('[data-no]', d).onclick = () => d.close();
    d.addEventListener('close', () => res(ok));
  });
}

async function commit() {
  render();
  if (!(await S.save())) toast("Enregistrement impossible : la mémoire de l'appareil est peut-être pleine.");
}

const stepper = (name, value, max = 999, min = 1) => `<span class="stepper"><button type="button" data-step="-1" aria-label="Moins">−</button>
  <input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${value}" required aria-label="Nombre de bouteilles"><button type="button" data-step="1" aria-label="Plus">+</button></span>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-step]');
  if (!b) return;
  const i = $('input', b.parentElement);
  i.value = Math.min(+i.max, Math.max(+i.min, (parseInt(i.value, 10) || 0) + +b.dataset.step));
});
const lists = () => {
  const opt = (id, arr) => `<datalist id="${id}">${[...new Map(arr.filter(Boolean).map((x) => [L.fold(x), x])).values()].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
  const w = S.state.wines, p = w.flatMap((x) => x.places);
  return opt('dlRegion', [...REGIONS, ...w.map((x) => x.region)]) + opt('dlProducer', w.map((x) => x.producer)) + opt('dlRack', p.map((x) => x.rack)) + opt('dlShelf', p.map((x) => x.shelf));
};

/* ---------- pages ---------- */
const PAGES = {
  cave() {
    const all = S.state.wines;
    if (!all.length) {
      return `<div class="empty"><div class="rack-row"><i data-color="blanc"></i><i data-color="rouge"></i><i data-color="rose"></i><i class="hole"></i><i data-color="rouge"></i></div>
        <h2>Ta cave est vide</h2><p>Ajoute ta première bouteille : le nom suffit, tu compléteras plus tard.</p>
        <button class="btn main" data-new>Ajouter un vin</button><button class="btn" data-backup>J'ai déjà une sauvegarde</button></div>`;
    }
    const regions = [...new Map(all.filter((w) => w.region).map((w) => [L.fold(w.region), w.region])).values()].sort((a, b) => a.localeCompare(b, 'fr'));
    const colors = Object.keys(L.COLORS).filter((c) => all.some((w) => w.color === c));
    const sel = (name, label, opts) => `<select data-filter="${name}" aria-label="${label}">${opts.map(([v, t]) => `<option value="${esc(v)}"${ui[name] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    return `<div class="filters">
        <input type="search" id="q" placeholder="Nom, domaine, année, casier…" aria-label="Rechercher" value="${esc(ui.q)}">
        <div class="chips">${colors.map((c) => `<button data-chip="${c}" data-color="${c}" aria-pressed="${ui.color === c}"><i></i>${L.COLORS[c].label}</button>`).join('')}</div>
        <div class="selects">${sel('region', 'Région', [['', 'Régions'], ...regions.map((r) => [r, r])])}
        ${sel('sort', 'Tri', [['recent', 'Récents'], ['nom', 'Nom'], ['millesime', 'Millésime'], ['prix', 'Prix']])}
        ${sel('stock', 'Stock', [['in', 'En cave'], ['out', 'Terminés']])}</div>
      </div><div id="results"></div>`;
  },
  casiers() {
    const rs = L.racks(S.state.wines);
    if (!rs.length) return `<div class="empty"><h2>Aucune bouteille rangée</h2><p>Indique un casier et une étagère en ajoutant un vin : tu verras ici où se trouve chaque bouteille.</p><button class="btn main" data-new>Ajouter un vin</button></div>`;
    return rs.map((r) => `<section class="rack"><h2>${esc(r.name || 'Sans casier')}<small>${bottles(r.qty)}</small></h2>
      ${r.shelves.map((s) => `<div class="shelf"><h3>${s.name ? `Étagère ${esc(s.name)}` : 'Sans étagère'}</h3><div class="rack-row">
        ${s.items.map(({ wine: w, qty }) => {
          const shown = Math.min(qty, 24);
          return `<button data-wine="${w.id}" aria-label="${esc(L.fullName(w))}, ${bottles(qty)}">${`<i data-color="${w.color}"></i>`.repeat(shown)}${qty > shown ? `<em>+${qty - shown}</em>` : ''}</button>`;
        }).join('')}</div>
        <p class="names">${s.items.map(({ wine: w, qty }) => `<span data-color="${w.color}"><i></i>${esc(L.fullName(w))}${qty > 1 ? ` × ${qty}` : ''}</span>`).join('')}</p></div>`).join('')}</section>`).join('');
  },
  boire() {
    const inStock = S.state.wines.filter(L.qty);
    if (!inStock.length) return `<div class="empty"><h2>Rien à déboucher pour l'instant</h2><p>Dès que ta cave se remplit, les vins à ouvrir en priorité s'affichent ici.</p></div>`;
    const end = (w) => L.drinkWindow(w)?.to || 9999, start = (w) => L.drinkWindow(w)?.from || 9999;
    const hint = { depasse: 'Goûte-les sans attendre.', vite: "À ouvrir cette année ou l'année prochaine.", pret: 'Rien ne presse, mais ils sont à point.', garder: 'Encore un peu de patience.', inconnu: 'Ajoute un millésime ou une période pour les suivre.' };
    return Object.keys(L.STATUS).map((s) => {
      const ws = inStock.filter((w) => L.status(w) === s).sort((a, b) => (s === 'garder' ? start(a) - start(b) : end(a) - end(b)));
      return ws.length ? `<section class="group"><h2><span class="dot ${s}"></span>${L.STATUS[s]}<small>${bottles(ws.reduce((n, w) => n + L.qty(w), 0))}</small></h2><p class="hint">${hint[s]}</p>
        <ul class="list">${ws.map((w) => card(w, `<small class="when">${windowText(w) || 'Période inconnue'}</small>`)).join('')}</ul></section>` : '';
    }).join('');
  },
  bilan() {
    const s = L.stats(S.state), y = new Date().getFullYear();
    if (!S.state.wines.length && !S.state.history.length) return `<div class="empty"><h2>Pas encore de bilan</h2><p>La valeur de ta cave, sa répartition et tes dégustations s'afficheront ici.</p></div>`;
    const bars = (rows, total) => { const max = Math.max(...rows.map((r) => r.qty)); return `<ul class="bars">${rows.map((r) => `<li${r.color ? ` data-color="${r.color}"` : ''}><span>${esc(r.name)}</span><b>${r.qty}<small>${Math.round(100 * r.qty / total)} %</small></b><i style="width:${100 * r.qty / max}%"></i></li>`).join('')}</ul>`; };
    const cols = Object.keys(L.COLORS).filter((c) => s.colors[c]).map((c) => ({ name: L.COLORS[c].label, color: c, qty: s.colors[c] }));
    const regs = s.regions.length > 8 ? [...s.regions.slice(0, 7), { name: 'Autres régions', qty: s.regions.slice(7).reduce((n, r) => n + r.qty, 0) }] : s.regions;
    const hist = [...S.state.history].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
    return `<section class="value"><p><strong>${s.bottles.toLocaleString('fr-FR')}</strong> ${s.bottles > 1 ? 'bouteilles' : 'bouteille'}<br><small>${plural(s.wines, 'vin différent', 'vins différents')}</small></p>
        <p><strong>${euros(Math.round(s.value))}</strong> de valeur<br><small>${s.unpriced ? `sans compter ${bottles(s.unpriced)} sans prix` : "au prix d'achat"}</small></p></section>
      <p class="year">En ${y} : ${plural(s.added, 'bouteille entrée', 'bouteilles entrées')}, ${plural(s.drunk, 'bouteille bue', 'bouteilles bues')}.</p>
      ${s.bottles ? `<section class="panel"><h2>Par couleur</h2>${bars(cols, s.bottles)}</section><section class="panel"><h2>Par région</h2>${bars(regs, s.bottles)}</section>` : ''}
      <section class="panel"><h2>Journal</h2>${hist.length ? `<ul class="log">${hist.slice(0, ui.histMax).map((h) => logRow(h)).join('')}</ul>` : '<p class="hint">Aucun mouvement pour le moment.</p>'}
      ${hist.length > ui.histMax ? '<button class="btn" data-more>Voir la suite</button>' : ''}</section>`;
  },
};
const logRow = (h, inWine) => `<li><button data-log="${h.id}"><span class="log-n ${h.type}">${h.type === 'in' ? '+' : '−'}${h.qty}</span>
  <span><b>${esc(inWine ? (h.type === 'in' ? 'Entrée en cave' : L.REASONS[h.reason] || 'Sortie') : h.label)}</b><small>${dateFr(h.date)}${inWine || h.type === 'in' ? '' : ` · ${L.REASONS[h.reason] || 'Sortie'}`}</small>${stars(h.rating)}${h.note ? `<q>${esc(h.note)}</q>` : ''}</span></button></li>`;

function renderResults() {
  const box = $('#results');
  if (!box) return;
  const ws = L.search(S.state.wines, ui), n = ws.reduce((a, w) => a + L.qty(w), 0);
  const filtered = ui.q || ui.color || ui.region;
  box.innerHTML = ws.length ? `<p class="total">${ui.stock === 'in' ? `${bottles(n)}, ` : ''}${plural(ws.length, 'vin')}</p><ul class="list">${ws.map((w) => card(w)).join('')}</ul>`
    : `<div class="empty"><h2>${filtered ? 'Aucun vin trouvé' : ui.stock === 'in' ? 'Plus aucune bouteille en cave' : 'Aucun vin terminé'}</h2>${filtered ? '<button class="btn" data-reset>Effacer les filtres</button>' : ''}</div>`;
  fillPhotos(box);
}
function render() {
  if (ui.region && !S.state.wines.some((w) => L.fold(w.region) === L.fold(ui.region))) ui.region = '';
  if (ui.color && !S.state.wines.some((w) => w.color === ui.color)) ui.color = '';
  $('#title').textContent = TITLES[ui.tab];
  $$('[data-tab]').forEach((b) => (b.dataset.tab === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  const m = $('#main');
  m.innerHTML = PAGES[ui.tab]();
  if (ui.tab === 'cave') renderResults(); else fillPhotos(m);
}
function go(tab) { ui.tab = tab; ui.histMax = 30; render(); $('#main').scrollTop = 0; }

/* ---------- fiche ---------- */
function openWine(id) {
  const w = wineById(id);
  if (!w) return toast("Ce vin n'est plus dans ta cave.");
  const n = L.qty(w), win = L.drinkWindow(w), y = new Date().getFullYear();
  let line = '';
  if (win?.from && win?.to) {
    const a = Math.min(win.from, y, w.vintage || 9999), b = Math.max(win.to, y) + 1, pct = (v) => (100 * (v - a)) / (b - a);
    line = `<div class="timeline"><i style="left:${pct(win.from)}%;width:${pct(win.to + 1) - pct(win.from)}%"></i><b style="left:${pct(y + 0.5)}%"></b></div><div class="scale"><span>${a}</span><span>${b - 1}</span></div>`;
  }
  const hist = S.state.history.filter((h) => h.wineId === id).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const d = sheet(L.COLORS[w.color].label, `
    ${w.photo ? `<div class="hero" data-photo="${w.id}" data-full="1"></div>` : ''}
    <div class="wine-head"><h3>${esc(L.fullName(w))}</h3><p>${esc([w.producer, w.region].filter(Boolean).join(' · '))}</p></div>
    <div class="actions"><button class="btn main" data-drink="${id}"${n ? '' : ' disabled'}>Sortir une bouteille</button><button class="btn" data-stock="${id}">Ajouter des bouteilles</button></div>
    <section><h4>En cave<small>${bottles(n)}${w.price !== null ? `, ${euros(w.price)} pièce` : ''}</small></h4>
      ${n ? `<ul class="places">${w.places.map((p) => `<li><span>${esc(L.placeName(p))}</span><b>${p.qty}</b></li>`).join('')}</ul>` : '<p class="hint">Terminé. La fiche et tes notes restent ici.</p>'}</section>
    <section><h4>Dégustation${badge(w)}</h4>${win ? `<p>À boire ${windowText(w)}</p>${line}` : '<p class="hint">Ajoute un millésime ou une période pour savoir quand ouvrir ce vin.</p>'}</section>
    ${w.notes ? `<section><h4>Notes</h4><p class="pre">${esc(w.notes)}</p></section>` : ''}
    ${hist.length ? `<section><h4>Journal</h4><ul class="log">${hist.map((h) => logRow(h, true)).join('')}</ul></section>` : ''}
    <div class="actions foot"><button class="btn" data-edit="${id}">Modifier la fiche</button><button class="btn danger-txt" data-delete="${id}">Supprimer</button></div>`);
  fillPhotos(d);
}

function openDrink(id) {
  const w = wineById(id);
  if (!w || !L.qty(w)) return;
  const d = sheet('Sortir une bouteille', `<form>
    <p class="lead">${esc(L.fullName(w))}</p>
    <fieldset class="seg"><legend>Pourquoi ?</legend>${Object.entries(L.REASONS).map(([k, t], i) => `<label><input type="radio" name="reason" value="${k}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</fieldset>
    ${w.places.length > 1 ? `<label class="field"><span>Prise où ?</span><select name="place">${w.places.map((p, i) => `<option value="${i}">${esc(L.placeName(p))} (${p.qty})</option>`).join('')}</select></label>` : `<p class="hint">${esc(L.placeName(w.places[0]))}</p>`}
    <div class="field"><span>Combien ?</span>${stepper('qty', 1, w.places[0].qty)}</div>
    <div data-taste><fieldset class="rate"><legend>Ta note</legend>${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="rating" id="r${n}" value="${n}"><label for="r${n}" aria-label="${n} sur 5">★</label>`).join('')}</fieldset>
    <label class="field"><span>Ton avis (facultatif)</span><textarea name="note" rows="3" maxlength="2000" placeholder="Fruité, parfait avec le gigot…"></textarea></label></div>
    <label class="field"><span>Date</span><input type="date" name="date" value="${L.today()}" max="${L.today()}" required></label>
    <button class="btn main wide">Valider la sortie</button></form>`);
  const f = $('form', d);
  if (f.place) f.place.onchange = () => { f.qty.max = w.places[f.place.value].qty; f.qty.value = Math.min(f.qty.value, f.qty.max); };
  f.addEventListener('change', () => { $('[data-taste]', f).hidden = f.reason.value !== 'bue'; });
  f.onsubmit = (e) => {
    e.preventDefault();
    const bue = f.reason.value === 'bue';
    const h = L.takeBottles(S.state, id, f.place ? +f.place.value : 0, f.qty.value, {
      reason: f.reason.value, date: f.date.value, rating: bue ? +f.rating.value || 0 : 0, note: bue ? f.note.value.trim() : '',
    });
    closeAll();
    if (!h) return;
    toast(`${bottles(h.qty)} ${h.qty > 1 ? 'sorties' : 'sortie'} de la cave`, 'Annuler', () => { L.undo(S.state, h.id); commit(); });
    commit();
  };
}

function openStock(id) {
  const w = wineById(id), p = w.places[0] || S.state.history.findLast?.((h) => h.wineId === id) || {};
  const d = sheet('Ajouter des bouteilles', `<form><p class="lead">${esc(L.fullName(w))}</p>
    <div class="field"><span>Combien ?</span>${stepper('qty', 1)}</div>
    <div class="two"><label class="field"><span>Casier</span><input name="rack" list="dlRack" maxlength="40" value="${esc(p.rack)}"></label><label class="field"><span>Étagère</span><input name="shelf" list="dlShelf" maxlength="40" value="${esc(p.shelf)}"></label></div>
    <label class="field"><span>Date</span><input type="date" name="date" value="${L.today()}" max="${L.today()}" required></label>
    <button class="btn main wide">Ajouter à la cave</button>${lists()}</form>`);
  const f = $('form', d);
  f.onsubmit = (e) => {
    e.preventDefault();
    const h = L.addBottles(S.state, id, { rack: f.rack.value, shelf: f.shelf.value }, f.qty.value, { date: f.date.value });
    closeAll();
    if (!h) return;
    toast(`${bottles(h.qty)} ${h.qty > 1 ? 'ajoutées' : 'ajoutée'}`, 'Annuler', () => { L.undo(S.state, h.id); commit(); });
    commit();
  };
}

function openEdit(id) {
  const old = id ? wineById(id) : null, w = old || { color: 'rouge', places: [{ rack: '', shelf: '', qty: 1 }] };
  const row = (p) => `<div class="place-row"><input data-p="rack" list="dlRack" maxlength="40" placeholder="Casier" aria-label="Casier" value="${esc(p.rack)}"><input data-p="shelf" list="dlShelf" maxlength="40" placeholder="Étagère" aria-label="Étagère" value="${esc(p.shelf)}">${stepper('pq', p.qty, 999, 0)}</div>`;
  const d = sheet(old ? 'Modifier la fiche' : 'Nouveau vin', `<form>
    <div class="photo-edit"><div class="hero" id="pv"${w.photo ? ` data-photo="${w.id}" data-full="1"` : ''}></div>
      <div class="actions"><label class="btn">Photographier<input type="file" accept="image/*" capture="environment" hidden></label><label class="btn">Choisir une photo<input type="file" accept="image/*" hidden></label><button type="button" class="btn danger-txt" id="rmPhoto"${w.photo ? '' : ' hidden'}>Retirer</button></div></div>
    <label class="field"><span>Nom du vin</span><input name="name" required maxlength="120" autocomplete="off" value="${esc(w.name)}" placeholder="Ex. Côte-Rôtie"></label>
    <fieldset class="chips"><legend>Couleur</legend>${Object.entries(L.COLORS).map(([k, c]) => `<label data-color="${k}"><input type="radio" name="color" value="${k}"${w.color === k ? ' checked' : ''}><span><i></i>${c.label}</span></label>`).join('')}</fieldset>
    <div class="two"><label class="field"><span>Millésime</span><input name="vintage" inputmode="numeric" pattern="(18|19|20|21)[0-9]{2}" title="Une année, par exemple 2019" maxlength="4" value="${esc(w.vintage)}" placeholder="2019"></label>
      <label class="field"><span>Prix par bouteille (€)</span><input name="price" inputmode="decimal" pattern="[0-9\\s]+([.,][0-9]{1,2})?" title="Un prix, par exemple 12,50" maxlength="12" value="${esc(w.price ?? '').replace('.', ',')}" placeholder="12,50"></label></div>
    <label class="field"><span>Domaine ou château</span><input name="producer" list="dlProducer" maxlength="120" value="${esc(w.producer)}"></label>
    <label class="field"><span>Région</span><input name="region" list="dlRegion" maxlength="120" value="${esc(w.region)}"></label>
    <fieldset class="where"><legend>Où sont les bouteilles ?</legend><div id="rows">${(w.places.length ? w.places : [{ rack: '', shelf: '', qty: 0 }]).map(row).join('')}</div><button type="button" class="btn small" id="addRow">Autre emplacement</button></fieldset>
    <fieldset><legend>À boire entre</legend><div class="two"><input name="from" inputmode="numeric" maxlength="4" pattern="(18|19|20|21)[0-9]{2}" title="Une année, par exemple 2026" aria-label="À boire à partir de" value="${esc(w.from)}" placeholder="Année"><input name="to" inputmode="numeric" maxlength="4" pattern="(18|19|20|21)[0-9]{2}" title="Une année, par exemple 2032" aria-label="À boire jusqu'en" value="${esc(w.to)}" placeholder="Année"></div><p class="hint">Laisse vide pour une estimation d'après la couleur et le millésime.</p></fieldset>
    <label class="field"><span>Notes</span><textarea name="notes" rows="3" maxlength="2000" placeholder="Cépages, accords, où tu l'as acheté…">${esc(w.notes)}</textarea></label>
    <div class="save-bar"><button class="btn main wide">${old ? 'Enregistrer' : 'Ajouter à ma cave'}</button></div>${lists()}</form>`, 'full');
  const f = $('form', d), pv = $('#pv', d);
  let photo; // undefined : inchangée, null : retirée
  fillPhotos(d);
  const read = () => ({
    name: f.name.value, producer: f.producer.value, region: f.region.value, color: f.color.value, vintage: f.vintage.value, price: f.price.value,
    from: f.from.value, to: f.to.value, notes: f.notes.value,
    places: $$('.place-row', f).map((r) => ({ rack: $('[data-p=rack]', r).value, shelf: $('[data-p=shelf]', r).value, qty: $('[name=pq]', r).value })),
  });
  // form.name renvoie bien le champ « name », car un champ nommé masque la propriété du formulaire.
  const start = JSON.stringify(read());
  d.isDirty = () => photo !== undefined || JSON.stringify(read()) !== start;
  $('#addRow', d).onclick = () => { $('#rows', d).insertAdjacentHTML('beforeend', row({ rack: '', shelf: '', qty: 1 })); };
  $$('input[type=file]', d).forEach((i) => {
    i.onchange = async () => {
      if (!i.files[0]) return;
      try {
        photo = await S.readPhoto(i.files[0]);
        const img = new Image(); img.alt = ''; img.src = photo.full;
        pv.replaceChildren(img); pv.removeAttribute('data-photo'); $('#rmPhoto', d).hidden = false;
      } catch { toast("Cette image n'a pas pu être ouverte. Essaie avec une autre photo."); }
      i.value = '';
    };
  });
  $('#rmPhoto', d).onclick = (e) => { photo = null; pv.replaceChildren(); pv.removeAttribute('data-photo'); e.currentTarget.hidden = true; };
  let saving = false;
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    saving = true;
    const v = read(), next = L.cleanWine({ ...(old || {}), ...v, places: old ? v.places : [] });
    let photoFailed = false;
    if (photo) { try { await S.setPhoto(next.id, photo); next.photo = Date.now(); } catch { photoFailed = true; } }
    if (photo === null) { await S.deletePhoto(next.id); next.photo = 0; }
    if (old) Object.assign(old, next);
    else {
      S.state.wines.push(next);
      for (const p of L.cleanPlaces(v.places)) L.addBottles(S.state, next.id, p, p.qty);
    }
    closeAll();
    toast(photoFailed ? "Vin enregistré, mais la photo n'a pas pu l'être (mémoire pleine ?)." : old ? 'Fiche enregistrée' : 'Vin ajouté à ta cave');
    commit();
  };
}

function openLog(id) {
  const h = S.state.history.find((x) => x.id === id);
  if (!h) return;
  const d = sheet(h.type === 'in' ? 'Entrée en cave' : 'Sortie de cave', `<p class="lead">${esc(h.label)}</p>
    <p>${bottles(h.qty)}, le ${dateFr(h.date)}<br><span class="hint">${esc(L.placeName(h))}</span></p>${stars(h.rating)}${h.note ? `<p class="pre">${esc(h.note)}</p>` : ''}
    <div class="actions">${wineById(h.wineId) ? '<button class="btn" data-a="wine">Voir la fiche</button>' : ''}<button class="btn danger-txt" data-a="undo">Annuler ce mouvement</button></div>`);
  d.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'wine') { closeAll(); openWine(h.wineId); }
    if (a === 'undo' && await ask('Annuler ce mouvement ?', h.type === 'in' ? 'Les bouteilles ajoutées seront retirées de la cave.' : 'Les bouteilles seront remises à leur place et ta note sera effacée.', 'Annuler le mouvement', 'Garder')) {
      closeAll(); L.undo(S.state, id); commit(); toast('Mouvement annulé');
    }
  });
}

/* ---------- sauvegarde ---------- */
async function doExport() {
  const name = `ma-cave-${L.today()}.json`, data = await S.exportText();
  const fs = S.plugin('Filesystem'), share = S.plugin('Share');
  if (fs && share) {
    const { uri } = await fs.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' });
    try { await share.share({ title: name, files: [uri], dialogTitle: 'Enregistrer ma cave' }); } catch (e) { if (!/cancel/i.test(e?.message || '')) throw e; }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Sauvegarde téléchargée');
}
function openBackup() {
  const d = sheet('Sauvegarde', `<p>Ta cave est enregistrée seulement sur cet appareil. Garde une copie de temps en temps, surtout avant de changer de téléphone ou de désinstaller l'appli.</p>
    <button class="btn main wide" data-exp${S.state.wines.length ? '' : ' disabled'}>Exporter ma cave</button><p class="hint">Un fichier avec tes vins, tes photos et ton journal, à envoyer par mail ou à ranger dans ton Drive.</p>
    <label class="btn wide">Importer une sauvegarde<input type="file" hidden></label><p class="hint">La sauvegarde remplace la cave de cet appareil.</p>`);
  $('[data-exp]', d).onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try { await doExport(); } catch { toast("L'export n'a pas fonctionné. Réessaie."); }
    b.disabled = false;
  };
  $('input', d).onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const b = S.readBackup(await file.text());
    if (!b) return toast("Ce fichier n'est pas une sauvegarde de Ma Cave à Vin.");
    const n = L.stats(b.state).bottles, cur = L.stats(S.state).bottles;
    if (S.state.wines.length && !(await ask('Remplacer ta cave ?', `La sauvegarde contient ${bottles(n)}. Elle remplacera ta cave actuelle (${bottles(cur)}) et son journal.`, 'Remplacer'))) return;
    try {
      const ok = await S.applyBackup(b);
      closeAll(); render();
      toast(ok ? `Cave restaurée : ${bottles(n)}` : "Cave restaurée, mais elle n'a pas pu être enregistrée (mémoire pleine ?).");
    } catch { toast("L'import n'a pas fonctionné. Ta cave n'a pas été modifiée."); }
  };
}

/* ---------- événements ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = b.dataset;
  if (s.tab) go(s.tab);
  else if (b.id === 'btnAdd' || 'new' in s) openEdit();
  else if (b.id === 'btnBackup' || 'backup' in s) openBackup();
  else if (s.wine) openWine(s.wine);
  else if (s.drink) openDrink(s.drink);
  else if (s.stock) openStock(s.stock);
  else if (s.edit) openEdit(s.edit);
  else if (s.log) openLog(s.log);
  else if (s.chip) { ui.color = ui.color === s.chip ? '' : s.chip; $$('[data-chip]').forEach((c) => c.setAttribute('aria-pressed', c.dataset.chip === ui.color)); renderResults(); }
  else if ('reset' in s) { ui.q = ui.color = ui.region = ''; render(); }
  else if ('more' in s) { ui.histMax += 50; render(); }
  else if (s.delete) {
    const w = wineById(s.delete), n = L.qty(w);
    if (!(await ask('Supprimer cette fiche ?', `${L.fullName(w)}${n ? ` et ses ${bottles(n)}` : ''} : la fiche et la photo seront effacées. Les lignes du journal restent.`, 'Supprimer'))) return;
    S.state.wines.splice(S.state.wines.indexOf(w), 1);
    closeAll(); S.deletePhoto(w.id); commit(); toast('Fiche supprimée');
  }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { ui.q = e.target.value; renderResults(); } });
document.addEventListener('change', (e) => { const k = e.target.dataset?.filter; if (k) { ui[k] = e.target.value; renderResults(); } });

// Bouton retour d'Android : ferme la fenêtre du dessus, puis revient aux vins, puis quitte.
S.plugin('App')?.addListener('backButton', () => {
  const d = $$('dialog').at(-1);
  if (d) d.tryClose(); else if (ui.tab !== 'cave') go('cave'); else S.plugin('App').exitApp();
});

await S.load();
render();
if ('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('sw.js').catch(() => {});
