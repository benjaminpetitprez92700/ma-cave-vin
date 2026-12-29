import * as L from './logic.js';
import { introOn, setIntro, introText } from './intro.js';
import * as S from './store.js';
import * as AI from './ai.js';
import * as D from './dash.js';
import * as G from './taste.js';
import * as B from './blind.js';
import { calendar } from './calendar.js';
import { wineMap, DISCOVER } from './geo.js';
import { chart, countUp } from './charts.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = one + 's') => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;
const bottles = (n) => plural(n, 'bouteille');
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 });
const range = (w) => (w.priceLow ? (Math.round(w.priceLow) === Math.round(w.priceHigh) ? euros(Math.round(w.priceLow)) : `${Math.round(w.priceLow).toLocaleString('fr-FR')} à ${euros(Math.round(w.priceHigh))}`) : '');
const priceText = (w) => (w.price !== null ? euros(w.price) : range(w) && `≈ ${range(w)}`);
const dayFr = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const dateFr = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const wineById = (id) => S.state.wines.find((w) => w.id === id);

const REGIONS = ['Alsace', 'Beaujolais', 'Bordeaux', 'Bourgogne', 'Champagne', 'Corse', 'Jura', 'Languedoc', 'Loire', 'Provence', 'Rhône',
  'Roussillon', 'Savoie', 'Sud-Ouest', 'Espagne', 'Italie', 'Portugal'];
const TITLES = { cave: 'Mes vins', casiers: 'Ma cave', boire: 'À boire', bilan: 'Dashboard' };
const ui = { tab: 'cave', q: '', color: '', region: '', rack: '', stock: 'in', sort: 'recent', histMax: 30, gran: 'mois', back: 0, sel: -1, evo: 'value' };

/* ---------- petits morceaux ---------- */
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CAL = svg('M5 6h14v14H5zM5 10h14M9 3v4M15 3v4');
const CLOSE = svg('M6 6l12 12M18 6 6 18');
const stars = (n) => (n ? `<span class="stars" role="img" aria-label="${n} sur 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>` : '');
const bottle = (w) => `<span class="pic" data-color="${w.color}"${w.photo ? ` data-photo="${w.id}"` : ''}>
<img class="render" src="img/bottles/v-${L.bottleKind(w)}.webp" alt=""></span>`;
const badge = (w) => { const s = L.status(w); return s === 'inconnu' ? '' : `<span class="badge ${s}">${L.STATUS[s]}</span>`; };

const sizeTag = (w) => (w.size === 75 ? '' : `<span class="badge">${L.sizeName(w)}</span>`);
const holdTag = (w) => { const n = L.held(w); return n ? `<span class="badge hold">${n === L.qty(w) ? 'Réservée' : `${n} réservée`}${n > 1 ? 's' : ''}</span>` : ''; };
// « Fait pour toi » : calculé une fois par affichage, à partir de tes notes.
let rowsAt = 0, rows = [];
const fit = (w) => { if (rowsAt !== S.state.history.length + '|' + fitSeq) { rows = G.tasted(S.state).filter((h) => h.rating); rowsAt = S.state.history.length + '|' + fitSeq; } return G.match(S.state, w, rows); };
let fitSeq = 0;
const fitTag = (w) => { const n = fit(w); return n === null ? '' : `<span class="badge fit">${n} % pour toi</span>`; };
const holdWhen = (h) => { if (!h.date) return 'sans date'; const n = Math.round((new Date(h.date + 'T12:00') - new Date(L.today() + 'T12:00')) / 864e5); return `${dateFr(h.date)}${n < 0 ? ', date passée' : n === 0 ? ", c'est aujourd'hui" : n === 1 ? ', demain' : n < 60 ? `, dans ${n} jours` : ''}`; };

function windowText(w) {
  const d = L.drinkWindow(w);
  if (!d) return '';
  const t = d.from && d.to ? (d.from === d.to ? `en ${d.from}` : `de ${d.from} à ${d.to}`) : d.from ? `à partir de ${d.from}` : `jusqu'en ${d.to}`;
  return `${t}${d.estimated ? ' (estimation)' : ''}`;
}
const card = (w, extra = '') => {
  const n = ui.tab === 'cave' && !extra ? L.qtyIn(w, ui.rack) : L.qty(w);
  return `<li class="card">
    <button class="card-main" data-wine="${w.id}">${bottle(w)}
      <span class="card-txt"><b>${esc(L.fullName(w))}</b>
        <small>${esc([w.producer, w.region].filter(Boolean).join(' · ') || L.COLORS[w.color].label)}</small>
        ${extra || `<span class="tags">${sizeTag(w)}${badge(w)}${holdTag(w)}${fitTag(w)}${priceText(w) ? `<small>${priceText(w)}</small>` : ''}</span>`}</span>
      <span class="count" aria-label="${bottles(n)}">${n}</span></button>
    ${n && ui.q.trim() && ui.tab === 'cave' ? `<button class="drink" data-find="${w.id}" aria-label="Allumer ${esc(w.name)} dans la cave">${svg('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900V15h7v-1.100A6 6 0 0 0 12 3z')}</button>` : ''}${n ? `<button class="drink" data-drink="${w.id}" aria-label="Sortir une bouteille de ${esc(w.name)}">${svg('M7 3h10l.5 5a5.500 5.500 0 0 1-11 0zM12 14v7M8 21h8')}</button>` : ''}
  </li>`;
};
// Les entrées des caves (Cave cuisine, Cave salle…), avec leur nombre de bouteilles.
const cellarSwitch = () => {
  const total = (r) => S.state.wines.reduce((n, w) => n + L.qtyIn(w, r), 0);
  return `<div class="cellars" role="group" aria-label="Choisir une cave">${['', ...L.cellarNames(S.state)].map((c) => `<button data-cellar="${esc(c)}" aria-pressed="${L.fold(ui.rack) === L.fold(c)}"><strong>${total(c)}</strong>${esc(c || 'Toutes')}</button>`).join('')}</div>`;
};
const shelfOptions = (cellar, value) => {
  const n = L.cellarOf(S.state, cellar).shelves; if (!n) return '<option value="">Casier</option>';
  const list = Array.from({ length: n }, (_, i) => String(i + 1));
  if (value && !list.includes(value)) list.push(value);
  return `<option value="">À ranger</option>${list.map((s) => `<option value="${esc(s)}"${s === value ? ' selected' : ''}>${esc(L.shelfName(s))}</option>`).join('')}`;
};
const shelfSelect = (attr, cellar, value) => `<select ${attr} data-shelf${L.cellarOf(S.state, cellar).shelves ? '' : ' data-none'}>${shelfOptions(cellar, value || '')}</select>`;
// Champ manquant ou mal rempli : on l'amène au milieu de l'écran, encadré, avec un message clair (la bulle du navigateur se perdait sous le titre).
document.addEventListener('invalid', (e) => {
  e.preventDefault();
  const el = e.target, form = el.form;
  if ($('.bad', form)) return; // un seul à la fois, le premier
  const label = $('span, small', el.closest('.field, label') || el)?.textContent || el.getAttribute('aria-label') || 'Ce champ';
  const msg = document.createElement('p');
  msg.className = 'bad'; msg.setAttribute('role', 'alert');
  msg.textContent = el.validity.valueMissing ? `Il manque : ${label}` : el.validity.customError ? el.validationMessage : `${label} : ${el.title || 'valeur à corriger'}`;
  const box = el.closest('.stepper, .two') || el;
  box.after(msg); el.setAttribute('aria-invalid', 'true');
  el.focus({ preventScroll: true }); msg.scrollIntoView({ block: 'center' });
  const clear = () => { msg.remove(); el.removeAttribute('aria-invalid'); };
  el.addEventListener('input', clear, { once: true });
  setTimeout(() => form.addEventListener('click', (ev) => { if (ev.target.closest('button:not([type=button])')) clear(); }, { once: true, capture: true }));
}, true);
// Chaque cave a ses clayettes : en changeant de cave, on propose les siennes.
document.addEventListener('change', (e) => {
  const s = e.target;
  if (s.matches('[data-rack]')) { const x = $('[data-shelf]', s.closest('.place-row, .two')), v = x.value; x.toggleAttribute('data-none', !L.cellarOf(S.state, s.value).shelves); x.innerHTML = shelfOptions(s.value, Number(v) <= L.cellarOf(S.state, s.value).shelves ? v : ''); }
  if (s.dataset.tidy && s.value) { L.tidy(S.state, s.dataset.tidy, s.dataset.in, s.value); commit(); toast(`Rangé dans la clayette ${s.value}`); }
});
// Choix du modèle, avec ce que coûte l'appel qui va partir. Le changer pendant une analyse la relance avec l'autre modèle.
const cents = (v) => { const c = v * 100; return c < 0.01 ? 'moins de 0,01 centime' : `${c.toLocaleString('fr-FR', { maximumSignificantDigits: 2 })} ${c >= 2 ? 'centimes' : 'centime'}`; };
const modelSwitch = (kind = 'photo', n = 1) => `<div class="models" role="group" aria-label="Modèle d'IA">${Object.entries(AI.MODELS).map(([k, m]) => `<button type="button" data-model="${k}" aria-pressed="${AI.getMode() === k}"><b>${m.label}</b><small>≈ ${cents(AI.estimate(k, kind, n))}</small></button>`).join('')}</div>`;
const modelInfo = () => { const m = AI.getMode(), e = AI.estimate(m); return `« ${AI.MODELS[m].label} » (${AI.MODELS[m].name}) : environ ${cents(e)} de dollar par photo, soit ${Math.floor(1 / e / 10) * 10} photos pour 1 $. ${m === 'pro' ? 'À garder pour une étiquette difficile.' : 'Suffisant pour la plupart des étiquettes.'}`; };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-model]');
  if (!b || b.dataset.model === AI.getMode()) return;
  AI.setMode(b.dataset.model);
  $$('[data-model]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.model === b.dataset.model));
  $$('[data-modelinfo]').forEach((x) => { x.textContent = modelInfo(); });
  b.dispatchEvent(new CustomEvent('model', { bubbles: true }));
});
const cellarSelect = (attr, value) => `<select ${attr} data-rack>${L.cellarNames(S.state).map((c) => `<option${L.fold(c) === L.fold(value) ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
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
  // derrière une fenêtre ouverte, « Annuler » ne répondrait pas : le message se place dedans
  toastHome().append(t);
  t.showPopover?.();
  t.classList.add('on');
  toastTimer = setTimeout(hide, action ? 7000 : 3500);
}
const toastHome = () => $$('dialog').filter((d) => d.open).at(-1) || document.body;
// une fenêtre qui se ferme rend le message à la page
const keepToast = (d) => { const t = $('#toast', d); if (!t) return; toastHome().append(t); if (t.classList.contains('on')) t.showPopover?.(); };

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
  d.addEventListener('close', () => { keepToast(d); d.remove(); });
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
  fitSeq++;
  $('dialog.c3d')?.close(); // la cave 3D montre le stock d'avant
  render();
  if (!(await S.save())) toast("Enregistrement impossible : la mémoire de l'appareil est peut-être pleine.");
}

const stepper = (name, value, max = 999, min = 1) => `<span class="stepper"><button type="button" data-step="-1" aria-label="Moins">−</button>
  <input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${value}" required aria-label="Nombre de bouteilles"><button type="button" data-step="1" aria-label="Plus">+</button></span>`;
// Une date passée : « Aujourd'hui » par défaut, le calendrier s'ouvre en touchant le champ.
const dayName = (d) => { const t = new Date(), y = new Date(t); y.setDate(t.getDate() - 1); return d === L.today() ? "Aujourd'hui" : d === L.today(y) ? 'Hier' : new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
const dateField = () => `<div class="field date-field"><span>Date</span><input type="hidden" name="date" value="${L.today()}"><button type="button" class="date-btn" aria-expanded="false">${CAL}<b>${dayName(L.today())}</b></button><div hidden></div></div>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('.date-btn'); if (!b) return;
  const f = b.parentElement, i = $('input', f), box = f.lastElementChild, open = box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', open);
  if (open) calendar(box, { value: i.value, max: L.today(), onPick: (d) => { i.value = d; $('b', b).textContent = dayName(d); box.hidden = true; b.setAttribute('aria-expanded', false); b.focus(); } });
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-step]');
  if (!b) return;
  const i = $('input', b.parentElement);
  i.value = Math.min(+i.max, Math.max(+i.min, (parseInt(i.value, 10) || 0) + +b.dataset.step));
});
const lists = () => {
  const opt = (id, arr) => `<datalist id="${id}">${[...new Map(arr.filter(Boolean).map((x) => [L.fold(x), x])).values()].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
  const w = S.state.wines, p = w.flatMap((x) => x.places);
  return opt('dlRegion', [...REGIONS, ...w.map((x) => x.region)]) + opt('dlProducer', w.map((x) => x.producer));
};

/* ---------- pages ---------- */
const PAGES = {
  cave() {
    const all = S.state.wines;
    if (!all.length) {
      return `<div class="empty"><div class="rack-row"><i data-color="blanc"></i><i data-color="rouge"></i><i data-color="rose"></i><i class="hole"></i><i data-color="rouge"></i></div>
        <h2>Ta cave est vide</h2><p>Photographie une étiquette et Claude remplit la fiche, ou écris juste le nom du vin.</p>
        <button class="btn main" data-new>Ajouter un vin</button><button class="btn" data-backup>J'ai déjà une sauvegarde</button></div>`;
    }
    const regions = [...new Map(all.filter((w) => w.region).map((w) => [L.fold(w.region), w.region])).values()].sort((a, b) => a.localeCompare(b, 'fr'));
    const colors = Object.keys(L.COLORS).filter((c) => all.some((w) => w.color === c));
    const sel = (name, label, opts) => `<select data-filter="${name}" aria-label="${label}">${opts.map(([v, t]) => `<option value="${esc(v)}"${ui[name] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    return `${cellarSwitch()}<div class="filters">
        <input type="search" id="q" placeholder="Nom, année, clayette, plat…" aria-label="Rechercher" value="${esc(ui.q)}">
        <div class="chips">${colors.map((c) => `<button data-chip="${c}" data-color="${c}" aria-pressed="${ui.color === c}"><i></i>${L.COLORS[c].label} <b>${all.reduce((n, w) => n + (w.color === c ? L.qtyIn(w, ui.rack) : 0), 0)}</b></button>`).join('')}</div>
        <div class="selects">${sel('region', 'Région', [['', 'Régions'], ...regions.map((r) => [r, r])])}
        ${sel('sort', 'Tri', [['recent', 'Récents'], ['nom', 'Nom'], ['millesime', 'Millésime'], ['prix', 'Prix'], ...(G.profile(S.state).rated > 2 ? [['gout', 'Pour moi']] : [])])}
        ${sel('stock', 'Stock', [['in', 'En cave'], ['out', 'Terminés']])}</div>
      </div><div id="results"></div>`;
  },
  casiers() {
    const hero = `<button class="open3d" data-open3d><span><strong>Ouvrir ma cave</strong>Choisis une clayette, prends une bouteille et regarde-la en 3D.</span>${svg('M9 5l7 7-7 7')}</button>
      <button class="open3d map" data-openmap><span><strong>Carte de mes vins</strong>Tes bouteilles sur la France en relief, là où elles sont nées.</span>${svg('M9 5l7 7-7 7')}</button>`;
    const circles = (s) => s.items.map(({ wine: w, qty, held }) => {
      const shown = Math.min(qty, 24);
      return `<button data-wine="${w.id}" aria-label="${esc(L.fullName(w))}, ${bottles(qty)}${held ? `, dont ${plural(held, 'réservée')}` : ''}">${`<i data-color="${w.color}" class="held"></i>`.repeat(Math.min(held, shown))}${`<i data-color="${w.color}"></i>`.repeat(Math.max(0, shown - held))}${qty > shown ? `<em>+${qty - shown}</em>` : ''}</button>`;
    }).join('');
    const names = (s) => s.items.map(({ wine: w, qty }) => `<span data-color="${w.color}"><i></i>${esc(L.fullName(w))}${qty > 1 ? ` × ${qty}` : ''}</span>`).join('');
    return hero + cellarSwitch() + (L.allHolds(S.state).length ? '<p class="held-key"><i></i>Capsule violette : bouteille réservée</p>' : '') + L.layout(S.state).filter((c) => !ui.rack || L.fold(c.name) === L.fold(ui.rack)).map((c) => `<section class="rack"><h2>${esc(c.name)}<small>${c.qty} sur ${c.cap} bouteilles</small></h2>
      <div class="fill${c.qty > c.cap ? ' over' : ''}"><i style="width:${Math.min(100, 100 * c.qty / c.cap)}%"></i></div>
      ${[...c.shelves].sort((a, b) => !!b.rest - !!a.rest).map((s) => (!s.rest ? `<div class="shelf"><h3>${s.label}<small>${s.qty > s.cap ? 'trop pleine, ' : ''}${s.qty} / ${s.cap}</small></h3><div class="rack-row">${circles(s)}</div><p class="names">${names(s) || 'Vide'}</p></div>`
        : `<div class="panel todo"><h3>À ranger<small>${bottles(s.qty)}</small></h3><p class="hint">Choisis la clayette de chaque vin.</p><ul>${s.items.map(({ wine: w, qty }) => `<li><button data-wine="${w.id}"><b>${esc(L.fullName(w))}</b><small>${bottles(qty)}</small></button><select data-tidy="${w.id}" data-in="${esc(c.name)}" aria-label="Clayette de ${esc(L.fullName(w))}">${shelfOptions(c.name, '')}</select></li>`).join('')}</ul></div>`)).join('')}</section>`).join('');
  },
  boire() {
    const inStock = S.state.wines.filter(L.qty);
    if (!inStock.length) return `<div class="empty"><h2>Rien à déboucher pour l'instant</h2><p>Dès que ta cave se remplit, les vins à ouvrir en priorité s'affichent ici.</p></div>`;
    const end = (w) => L.drinkWindow(w)?.to || 9999, start = (w) => L.drinkWindow(w)?.from || 9999;
    const hint = { depasse: 'Goûte-les sans attendre.', vite: "À ouvrir cette année ou l'année prochaine.", pret: 'Rien ne presse, mais ils sont à point.', garder: 'Encore un peu de patience.', inconnu: 'Ajoute un millésime ou une période pour les suivre.' };
    return `<button class="open3d lucky" data-surprise><span><strong>Surprends-moi</strong>Une bouteille prête à boire, tirée au sort.</span>${svg('M9 5l7 7-7 7')}</button><div class="duo"><button class="btn" data-resto>${svg('M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 3c-2 0-3 3-3 6s1 4 3 4zm0 10v8')}Carte du restaurant</button><button class="btn" data-tastes>${svg('M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z')}Mes goûts</button><button class="btn" data-calendar>${CAL}Calendrier</button><button class="btn" data-blind>${svg('M3 12s3-5 9-5 9 5 9 5-3 5-9 5-9-5-9-5zM4 4l16 16')}À l’aveugle</button></div><form class="meal" id="meal"><label for="mealText">Qu'est-ce que tu manges ?</label>
      <div><input id="mealText" name="meal" required maxlength="300" autocomplete="off" enterkeyhint="search" placeholder="Ex. raclette, sushis, poulet rôti…"><button class="btn main">Choisir</button></div>${S.state.meals.length ? `<div class="chips">${S.state.meals.slice(-4).reverse().map((m) => `<button type="button" data-meal="${esc(m.meal)}">${esc(m.meal)}</button>`).join('')}</div>` : ''}</form>${holdList()}` + Object.keys(L.STATUS).map((s) => {
      const ws = inStock.filter((w) => L.status(w) === s).sort((a, b) => (s === 'garder' ? start(a) - start(b) : end(a) - end(b)));
      return ws.length ? `<section class="group"><h2><span class="dot ${s}"></span>${L.STATUS[s]}<small>${bottles(ws.reduce((n, w) => n + L.qty(w), 0))}</small></h2><p class="hint">${hint[s]}</p>
        <ul class="list">${ws.map((w) => card(w, `<small class="when">${windowText(w) || 'Période inconnue'}</small>`)).join('')}</ul></section>` : '';
    }).join('');
  },
  bilan() {
    const s = L.stats(S.state), y = new Date().getFullYear();
    if (!S.state.wines.length && !S.state.history.length) return `<div class="empty"><h2>Pas encore de chiffres</h2><p>La valeur de ta cave, sa répartition et tes dégustations s'afficheront ici.</p></div>`;
    const bars = (rows, total) => { const max = Math.max(...rows.map((r) => r.qty)); return `<ul class="bars">${rows.map((r) => `<li${r.color ? ` data-color="${r.color}"` : ''}><span>${esc(r.name)}</span><b>${r.qty}<small>${Math.round(100 * r.qty / total)} %</small></b><i style="width:${100 * r.qty / max}%"></i></li>`).join('')}</ul>`; };
    const cols = Object.keys(L.COLORS).filter((c) => s.colors[c]).map((c) => ({ name: L.COLORS[c].label, color: c, qty: s.colors[c] }));
    const regs = s.regions.length > 8 ? [...s.regions.slice(0, 7), { name: 'Autres régions', qty: s.regions.slice(7).reduce((n, r) => n + r.qty, 0) }] : s.regions;
    const hist = [...S.state.history].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
    const now = (s.status.depasse || 0) + (s.status.vite || 0) + (s.status.pret || 0);
    const tile = (n, label, attr, color) => `<button class="tile" ${attr}${color ? ` data-color="${color}"` : ''}><strong>${n.toLocaleString('fr-FR')}${color ? '<i></i>' : ''}</strong><span>${label}</span></button>`;
    const kinds = ['rouge', 'blanc', 'rose', 'bulles', ...['moelleux', 'autre'].filter((c) => s.colors[c])];
    const row = (w, right) => `<li><button data-wine="${w.id}">${bottle(w)}<span><b>${esc(L.fullName(w))}</b><small>${esc([w.producer, w.region].filter(Boolean).join(' · '))}</small></span>${right}</button></li>`;
    const G = D.gains(S.state), pace = D.pace(S.state), sign = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${euros(Math.abs(Math.round(n)))}`;
    const seg = (name, value, opts) => `<div class="switch" role="group">${opts.map(([k, t]) => `<button data-${name}="${k}" aria-pressed="${k === value}">${t}</button>`).join('')}</div>`;
    const top = G.rows.filter((r) => Math.round(r.gain)).slice(0, 6), max = Math.max(1, ...top.map((r) => Math.abs(r.gain)));
    const quoted = Math.max(0, ...S.state.wines.filter(L.qty).map((w) => w.quotes.at(-1)?.at || 0));
    return `<section class="value"><p><strong data-n="${s.bottles}">${s.bottles.toLocaleString('fr-FR')}</strong>${s.bottles > 1 ? 'bouteilles' : 'bouteille'}<br><small>${plural(s.wines, 'vin différent', 'vins différents')}</small></p>
        <p><strong data-n="${Math.round(G.value)}" data-eur>${euros(Math.round(G.value))}</strong>valeur actuelle<br><small>${G.unknown ? `sans compter ${bottles(G.unknown)} sans prix` : `payé ${euros(Math.round(G.cost))}`}</small></p>
        <p><strong>${G.covered ? sign(G.gain) : '–'}</strong>${G.gain < 0 ? 'de perte' : 'de gain'}${G.base ? ` (${G.gain < 0 ? '−' : '+'}${Math.abs(100 * G.gain / G.base).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %)` : ''}<br><small>${G.covered ? `sur ${bottles(G.covered)}` : 'il faut un prix payé et une estimation'}</small></p></section>
      ${s.bottles ? `<div class="tiles big">${tile(now, 'À boire maintenant', 'data-tab="boire"')}${tile(s.status.garder || 0, 'À garder', 'data-tab="boire"')}</div>
      <div class="tiles">${kinds.map((c) => tile(s.colors[c] || 0, c === 'bulles' ? 'Champagne' : L.COLORS[c].label, `data-kind="${c}"`, c)).join('')}</div>` : ''}
      ${s.bottles ? holdPanel() : ''}
      <div class="bar-top">${seg('gran', ui.gran, [['semaine', 'Semaines'], ['mois', 'Mois'], ['annee', 'Années']])}
        <div class="pager"><button class="icon-btn" data-page="1" aria-label="Plus ancien">${svg('M15 5l-7 7 7 7')}</button><span id="span"></span><button class="icon-btn" data-page="-1" aria-label="Plus récent">${svg('M9 5l7 7-7 7')}</button></div></div>
      <div id="period"></div>
      <div class="grid"><section class="panel"><h2>Bouteilles entrées et sorties</h2><div id="chFlow"></div></section>
      <section class="panel"><h2>Acheté et bu, en euros</h2><div id="chMoney"></div><p class="hint">Bu : prix payé, ou estimation s'il manque.</p></section>
      <section class="panel wide"><div class="panel-top"><h2>Évolution de la cave</h2>${seg('evo', ui.evo, [['value', 'Valeur'], ['bottles', 'Bouteilles']])}</div><div id="chEvo"></div></section>
      <section class="panel" id="detail"></section>
      <section class="panel"><h2>Gains et pertes</h2>${top.length ? `<ul class="gains">${top.map((r) => `<li><button data-wine="${r.wine.id}"><span>${esc(r.name)}<small>${bottles(r.qty)}${r.pct !== null ? `, ${r.pct < 0 ? '−' : '+'}${Math.round(Math.abs(100 * r.pct))} %` : ''}</small></span><b>${sign(r.gain)}</b><i class="${r.gain < 0 ? 'loss' : ''}" style="width:${50 * Math.abs(r.gain) / max}%"></i></button></li>`).join('')}</ul>` : `<p class="hint">${G.covered ? 'Aucun écart entre le prix payé et la valeur actuelle.' : "Note le prix payé dans tes fiches et demande une estimation : l'écart s'affichera ici."}</p>`}
        ${s.bottles ? `${AI.getKey() ? modelSwitch('prix', s.wines) : ''}<button class="btn wide" data-reprice>Actualiser les prix avec l'IA</button><p class="hint">${quoted ? `Dernier relevé le ${dayFr(quoted)}. ` : ''}Ce sont des estimations, pas une cote officielle.</p>` : ''}</section>
      ${s.bottles ? `<section class="panel"><h2>À boire avant…</h2><div id="chDue"></div></section>` : ''}
      <section class="panel"><h2>Place et rythme</h2><ul class="bars">${L.layout(S.state).map((c) => `<li><span>${esc(c.name)}</span><b>${c.qty}<small>/ ${c.cap}</small></b><em class="track"><i style="width:${Math.min(100, 100 * c.qty / c.cap)}%"></i></em></li>`).join('')}</ul>
        <p class="pace">${pace ? `Tu bois environ <b>${pace.perMonth.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${pace.perMonth >= 2 ? 'bouteilles' : 'bouteille'}</b> par mois. À ce rythme, ta cave tient <b>${pace.months < 24 ? `${Math.max(1, Math.round(pace.months))} mois` : `${Math.round(pace.months / 12)} ans`}</b>.` : 'Ton rythme s’affichera après un mois d’utilisation.'}</p></section>
      ${s.best.length ? `<section class="panel"><h2>Tes plus belles bouteilles</h2><ul class="best">${s.best.map((w) => row(w, `<em>${priceText(w)}</em>`)).join('')}</ul><p class="hint">Classées par prix d'achat, ou par estimation (≈) s'il manque.</p></section>` : ''}
      ${s.loved.length ? `<section class="panel"><h2>Tes vins préférés</h2><ul class="best">${s.loved.map((x) => row(x.wine, stars(Math.round(x.rating)))).join('')}</ul></section>` : ''}
      ${s.bottles ? `<section class="panel"><h2>Par couleur</h2>${bars(cols, s.bottles)}</section><section class="panel${s.loved.length ? "" : " wide"}"><h2>Par région</h2>${bars(regs, s.bottles)}<button class="btn wide" data-openmap>Voir la carte</button></section>` : ''}
      <section class="panel wide"><h2>Journal</h2>${hist.length ? `<ul class="log">${hist.slice(0, ui.histMax).map((h) => logRow(h)).join('')}</ul>` : '<p class="hint">Aucun mouvement pour le moment.</p>'}
      ${hist.length > ui.histMax ? '<button class="btn" data-more>Voir la suite</button>' : ''}</section></div>`;
  },
};
// Toutes les réservations, de la plus proche à la plus lointaine.
const holdList = () => {
  const all = L.allHolds(S.state);
  return all.length ? `<section class="group"><h2><span class="dot hold"></span>Réservées<small>${bottles(all.reduce((n, x) => n + x.h.qty, 0))}</small></h2><ul class="list">${all.slice(0, 5).map((x) => holdRow(x)).join('')}</ul>${all.length > 5 ? `<button class="btn wide" data-calendar>Voir les ${all.length} réservations</button>` : ''}</section>` : '';
};
// Le même suivi dans le dashboard : combien, pour quelle valeur, et quand.
const holdPanel = () => {
  const all = L.allHolds(S.state), n = all.reduce((t, x) => t + x.h.qty, 0), money = all.reduce((t, x) => t + x.h.qty * (L.current(x.w) ?? x.w.price ?? 0), 0), next = all.find((x) => x.h.date >= L.today());
  return `<section class="panel wide holds-panel"><div class="panel-top"><h2>Bouteilles réservées</h2><button class="btn small" data-calendar>${all.length ? 'Calendrier' : 'Réserver'}</button></div>
    ${all.length ? `<div class="tiles kpi three"><div class="tile"><span>De côté</span><strong>${n}</strong></div><div class="tile"><span>Valeur</span><strong>${money ? euros(Math.round(money)) : '–'}</strong></div><div class="tile"><span>Prochaine</span><strong>${next ? esc(new Date(next.h.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })) : '–'}</strong></div></div>` : '<p class="hint">Mets une bouteille de côté pour un anniversaire ou une fête : elle apparaîtra ici.</p>'}
    <div class="holds-split"><div id="holdCal"></div>${all.length ? `<ul class="list">${all.slice(0, 4).map((x) => holdRow(x)).join('')}</ul>` : ''}</div></section>`;
};
const logRow = (h, inWine) => `<li><button data-log="${h.id}"><span class="log-n ${h.type}">${h.type === 'in' ? '+' : '−'}${h.qty}</span>
  <span><b>${esc(inWine ? (h.type === 'in' ? 'Entrée en cave' : L.REASONS[h.reason] || 'Sortie') : h.label)}</b><small>${dateFr(h.date)}${inWine || h.type === 'in' ? '' : ` · ${L.REASONS[h.reason] || 'Sortie'}`}</small>${stars(h.rating)}${h.note ? `<q>${esc(h.note)}</q>` : ''}</span></button></li>`;

function renderResults() {
  const box = $('#results');
  if (!box) return;
  const ws = L.search(S.state.wines, ui); if (ui.sort === 'gout') ws.sort((a, b) => (fit(b) ?? -1) - (fit(a) ?? -1));
  const n = ws.reduce((a, w) => a + L.qtyIn(w, ui.rack), 0);
  const filtered = ui.rack || ui.q || ui.color || ui.region;
  box.innerHTML = ws.length ? `<p class="total">${ui.stock === 'in' ? `${bottles(n)}, ` : ''}${plural(ws.length, 'vin')}</p><ul class="list">${ws.map((w) => card(w)).join('')}</ul>`
    : `<div class="empty"><h2>${filtered ? 'Aucun vin trouvé' : ui.stock === 'in' ? 'Plus aucune bouteille en cave' : 'Aucun vin terminé'}</h2>${filtered ? '<button class="btn" data-reset>Effacer les filtres</button>' : ''}</div>`;
  fillPhotos(box);
}
function render() {
  if (ui.region && !S.state.wines.some((w) => L.fold(w.region) === L.fold(ui.region))) ui.region = '';
  if (ui.color && !S.state.wines.some((w) => w.color === ui.color)) ui.color = '';
  if (ui.rack && !L.cellarNames(S.state).some((c) => L.fold(c) === L.fold(ui.rack))) ui.rack = '';
  $('#title').textContent = TITLES[ui.tab];
  $$('[data-tab]').forEach((b) => (b.dataset.tab === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  const m = $('#main');
  m.innerHTML = PAGES[ui.tab]();
  if (ui.tab === 'cave') renderResults(); else fillPhotos(m);
  m.classList.toggle('dash', ui.tab === 'bilan');
  if (ui.tab === 'bilan') { drawDash(); if ($('#holdCal')) calendar($('#holdCal'), { marks: holdMarks(), onPick: (d) => openCalendar(d) }); }
}
/* ---------- graphiques du dashboard ---------- */
const IN = 'var(--in)', OUT = 'var(--out)';
let charts = [];
const press = (k, v) => $$(`[data-${k}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[k] === v));
function drawDash() {
  if (!$('#period')) return;
  const ps = D.periods(ui.gran, ui.back), fs = ps.map((p) => D.flow(S.state.history, p)), n = ps.length;
  if (ui.sel < 0 || ui.sel >= n) ui.sel = n - 1;
  const first = S.state.history.reduce((a, h) => (h.date < a ? h.date : a), L.today());
  $('#span').textContent = ui.gran === 'annee' ? `${ps[0].label} à ${ps[n - 1].label}` : `${dateFr(ps[0].start)} au ${dateFr(ps[n - 1].end)}`;
  $('[data-page="1"]').disabled = first >= ps[0].start; $('[data-page="-1"]').disabled = !ui.back;
  const base = { titles: ps.map((p) => p.title), labels: ps.map((p) => p.label), sel: ui.sel, onPick: (i) => { ui.sel = i; charts.forEach((c) => c.select(i)); period(); } };
  const money = (v) => euros(Math.round(v)), col = (k) => fs.map((f) => f[k]), ev = D.evolution(S.state, ps);
  charts = [
    chart($('#chFlow'), { ...base, kind: 'bars', name: 'Bouteilles entrées et sorties', whole: true, fmt: bottles, series: [{ name: 'Entrées', color: IN, values: col('in') }, { name: 'Sorties', color: OUT, values: col('out'), down: true }] }),
    chart($('#chMoney'), { ...base, kind: 'bars', name: 'Acheté et bu en euros', fmt: money, series: [{ name: 'Acheté', color: IN, values: col('bought') }, { name: 'Bu', color: OUT, values: col('drank') }] }),
    chart($('#chEvo'), { ...base, kind: 'line', name: 'Évolution de la cave', ...(ui.evo === 'value'
      ? { fmt: money, series: [{ name: 'Valeur', color: IN, values: ev.map((e) => e.value), area: true }, { name: "Prix d'achat", color: 'var(--ink-2)', values: ev.map((e) => e.cost) }] }
      : { fmt: bottles, whole: true, series: [{ name: 'Bouteilles', color: OUT, values: ev.map((e) => e.bottles), area: true }] }) }),
  ];
  if ($('#chDue')) {
    const due = D.deadlines(S.state);
    chart($('#chDue'), { kind: 'bars', name: 'Bouteilles à boire avant', titles: due.rows.map((r) => r.title), labels: due.rows.map((r) => r.label), whole: true, fmt: bottles, series: [{ name: 'à boire', color: OUT, values: due.rows.map((r) => r.qty) }] });
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function period() {
    const p = ps[ui.sel], f = fs[ui.sel], prev = ui.sel ? fs[ui.sel - 1] : D.flow(S.state.history, D.periods(ui.gran, ui.back + 1).at(-1));
    const box = $('#period'), was = { semaine: "la semaine d'avant", mois: "le mois d'avant", annee: "l'année d'avant" }[ui.gran];
    const cells = [['in', 'Entrées', bottles], ['out', 'Sorties', bottles], ['bought', 'Acheté', money], ['drank', 'Bu', money]];
    if (!box.children.length) box.innerHTML = `<h2></h2><div class="tiles kpi">${cells.map(([k, t]) => `<div class="tile"><span>${t}</span><strong data-k="${k}"></strong><small data-d="${k}"></small></div>`).join('')}</div>`;
    $('h2', box).textContent = p.title;
    for (const [k, , fmt] of cells) {
      countUp($(`[data-k=${k}]`, box), f[k], fmt === money ? money : (v) => Math.round(v).toLocaleString('fr-FR'), still);
      $(`[data-d=${k}]`, box).textContent = Math.round(prev[k]) === Math.round(f[k]) ? `comme ${was}` : `${fmt === money ? money(prev[k]) : prev[k]} ${was}`;
    }
    $('#detail').innerHTML = `<h2>Détail<small>${esc(p.title)}</small></h2>${f.items.length ? `<ul class="log">${f.items.slice(0, 8).map((x) => logRow(x)).join('')}</ul>${f.items.length > 8 ? `<p class="hint">Et ${plural(f.items.length - 8, 'autre mouvement', 'autres mouvements')} dans le journal.</p>` : ''}` : '<p class="hint">Aucun mouvement sur cette période. Touche une autre colonne pour voir ses bouteilles.</p>'}${f.boughtNo + f.drankNo ? `<p class="hint">${bottles(f.boughtNo + f.drankNo)} sans prix, non ${f.boughtNo + f.drankNo > 1 ? 'comptées' : 'comptée'} en euros.</p>` : ''}`;
  }
  period();
}
let sized = 0;
addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (ui.tab === 'bilan') drawDash(); }, 150); });
let repricing = false;
async function reprice(btn) {
  if (repricing) return;
  if (!AI.getKey()) return openKey(() => reprice($('[data-reprice]')));
  const wines = S.state.wines.filter(L.qty), before = D.gains(S.state).value; let n = 0;
  repricing = true; if (btn) { btn.disabled = true; btn.textContent = 'Claude vérifie les prix…'; }
  const save = () => { S.state.wines.forEach((w) => L.relabel(S.state.history, w)); if (n) commit(); else render(); };
  try {
    await AI.reprice({ wines, done: (w, low, high) => { w.priceLow = low; w.priceHigh = high; L.track(w); n++; } });
    repricing = false; save();
    const diff = Math.round(D.gains(S.state).value - before);
    toast(n ? `${plural(n, 'prix actualisé', 'prix actualisés')}${diff ? `, cave ${diff > 0 ? '+' : '−'}${euros(Math.abs(diff))}` : ''}` : "Claude ne connaît pas le prix de ces vins.");
  } catch (e) { repricing = false; save(); toast(e.message || "La mise à jour des prix n'a pas fonctionné."); }
}
function go(tab) { ui.tab = tab; ui.histMax = 30; render(); const m = $('#main'); m.scrollTop = 0; m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); }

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
    ${w.photo ? `<div class="hero" data-photo="${w.id}" data-full="1"></div><div class="thumbs" data-album></div>` : ''}
    <div class="wine-head">${w.photo ? '' : bottle(w)}<div><h3>${esc(L.fullName(w))}</h3><p>${esc([w.producer, w.region].filter(Boolean).join(' · '))}</p><p class="tags">${sizeTag(w)}${holdTag(w)}${fitTag(w)}</p></div></div>
    <div class="actions"><button class="btn main" data-drink="${id}"${n ? '' : ' disabled'}>Sortir une bouteille</button><button class="btn" data-stock="${id}">Ajouter des bouteilles</button></div>
    <section><h4>En cave<small>${bottles(n)}</small></h4>
      ${n ? `<ul class="places">${w.places.map((p) => `<li><span>${esc(L.placeName(p))}</span><b>${p.qty}</b></li>`).join('')}</ul>` : '<p class="hint">Terminé. La fiche et tes notes restent ici.</p>'}${n ? `<button class="btn wide" data-find="${id}">L'allumer dans ma cave en 3D</button>` : ''}</section>
    ${n || w.holds.length ? `<section><h4>Réservations<small>${L.held(w) ? `${L.free(w) ? plural(L.free(w), 'libre') : 'aucune libre'}` : ''}</small></h4>${w.holds.length ? `<ul class="places holds">${w.holds.map((h) => `<li><span>${esc(h.label)}<small>${bottles(h.qty)}, ${holdWhen(h)}</small></span><span class="two-btn"><button class="btn small" data-rehold="${h.id}" data-of="${id}">Changer</button><button class="btn small" data-unhold="${h.id}" data-of="${id}">Libérer</button></span></li>`).join('')}</ul>${L.promised(w) > n ? `<p class="hint">Attention, il manque ${bottles(L.promised(w) - n)} pour tenir tes réservations.</p>` : ''}` : '<p class="hint">Mets une bouteille de côté pour une occasion : elle ne sera plus proposée.</p>'}${L.free(w) ? `<button class="btn wide" data-hold="${id}">Réserver une bouteille</button>` : ''}</section>` : ''}
    <section><h4>Prix d'une bouteille</h4><ul class="places"><li><span>Payé</span><b>${w.price !== null ? euros(w.price) : 'non renseigné'}</b></li><li><span>Fourchette estimée par l'IA</span><b>${range(w) || 'pas encore demandée'}</b></li>${L.current(w) !== null ? `<li><span>Valeur actuelle</span><b>${euros(Math.round(L.current(w)))}${w.price !== null && Math.round(L.current(w) - w.price) ? ` (${L.current(w) > w.price ? '+' : '−'}${euros(Math.abs(Math.round(L.current(w) - w.price)))})` : ''}</b></li>` : ''}</ul></section>
    <section><h4>Dégustation${badge(w)}</h4>${win ? `<p>À boire ${windowText(w)}</p>${line}` : '<p class="hint">Ajoute un millésime ou une période pour savoir quand ouvrir ce vin.</p>'}</section>
    ${[['Description', w.description], ['Avec quoi le boire', w.food], ['Garde envisagée', w.aging], ['Service', w.serving], ['Cépages', w.grapes]]
      .map(([t, v]) => (v ? `<section><h4>${t}</h4><p class="pre">${esc(v)}</p></section>` : '')).join('')}
    <section class="ai"><p>${w.aiAt ? `Analysé par l'IA le ${dayFr(w.aiAt)}. Tout est enregistré dans la fiche.` : "L'IA n'a pas encore complété cette fiche."}</p><div class="actions"><button class="btn small" data-reask="${id}">${w.aiAt ? "Redemander à l'IA" : "Remplir avec l'IA"}</button></div></section>
    ${w.notes ? `<section><h4>Notes</h4><p class="pre">${esc(w.notes)}</p></section>` : ''}
    ${hist.length ? `<section><h4>Journal</h4><ul class="log">${hist.map((h) => logRow(h, true)).join('')}</ul></section>` : ''}
    <div class="actions foot"><button class="btn" data-edit="${id}">Modifier la fiche</button><button class="btn danger-txt" data-delete="${id}">Supprimer</button></div>`);
  if (w.photo) S.getShots(id).then(({ shots, fav }) => { // plusieurs photos : on les parcourt, et on peut changer celle qui sert d'affiche
    const box = $('[data-album]', d); if (shots.length < 2 || !box) return; let cur = fav;
    const draw = () => { box.innerHTML = `${shots.map((x, i) => `<button type="button" data-shot="${i}" aria-pressed="${i === cur}" aria-label="Photo ${i + 1}${i === fav ? ', photo favorite' : ''}"><img src="${x.thumb}" alt="">${i === fav ? '<b aria-hidden="true">★</b>' : ''}</button>`).join('')}${cur === fav ? '' : '<button type="button" class="btn small" data-main>☆ Mettre en favori</button>'}`; };
    box.onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.shot) { cur = +b.dataset.shot; $('.hero', d).innerHTML = `<img src="${shots[cur].full}" alt="">`; } else { fav = cur; await S.setShots(id, shots, fav); w.photo = Date.now(); commit(); } draw(); };
    draw();
  });
  fillPhotos(d);
}

// Avis en un geste : ce que tu as aimé, ce qui t'a gêné.
const tagPicker = (on = []) => [["Ce que j'ai aimé", G.LIKES], ["Ce qui m'a gêné", G.DISLIKES]].map(([t, set]) => `<fieldset class="chips tagset"><legend>${t}</legend>${Object.entries(set).map(([k, n]) => `<label><input type="checkbox" name="tag" value="${k}"${on.includes(k) ? ' checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>`).join('');
const pickedTags = (f) => $$('[name=tag]:checked', f).map((x) => x.value);
const starPicker = (n = 0) => `<fieldset class="rate"><legend>Ta note</legend>${[5, 4, 3, 2, 1].map((k) => `<input type="radio" name="rating" id="r${k}" value="${k}"${k === n ? ' checked' : ''}><label for="r${k}" aria-label="${k} sur 5">★</label>`).join('')}</fieldset>`;

// Réserver, ou changer une réservation (edit : son identifiant). back : revenir au calendrier ensuite.
function openHold(id, { date = '', label = '', edit = '', back = false } = {}) {
  const w = wineById(id), h0 = w?.holds.find((h) => h.id === edit), max = L.free(w) + (h0?.qty || 0); if (!max) return;
  if (h0) ({ date, label } = h0);
  const ideas = [{ date: L.nextSaturday(), name: 'Samedi soir' }, ...L.nextFeasts(4)];
  const d = sheet(h0 ? 'Changer la réservation' : 'Réserver une bouteille', `<form><p class="lead">${esc(L.fullName(w))}</p>
    <label class="field"><span>Pour quelle occasion ?</span><input name="label" required maxlength="80" autocomplete="off" placeholder="Noël, les 40 ans de Paul…" value="${esc(label)}"></label>
    <div class="chips">${ideas.map((f) => `<button type="button" data-idea="${f.date}" data-name="${esc(f.name)}">${esc(f.name)}</button>`).join('')}</div>
    <div class="field"><span>Quel jour ?</span><input type="hidden" name="date" value="${date}"><div data-cal></div><p class="hint" data-when aria-live="polite"></p></div>
    <div class="field"><span>Combien ?</span>${stepper('qty', h0?.qty || 1, max)}</div>
    <button class="btn main wide">${h0 ? 'Enregistrer' : 'Réserver'}</button><p class="hint">« Surprends-moi » et les conseils de Claude n'y toucheront pas.</p></form>`), f = $('form', d);
  const say = () => {
    const v = f.date.value, s = v && L.status(w, +v.slice(0, 4)), then = { garder: 'elle sera encore un peu jeune', pret: 'elle sera prête à boire', vite: 'elle sera à point, à ne pas repousser', depasse: 'sa date conseillée sera passée' }[s];
    $('[data-when]', f).innerHTML = v ? `${esc(cap1(holdWhen({ date: v })))}${then ? ` : ${then}` : ''}. <button type="button" class="link" data-nodate>Enlever la date</button>` : 'Sans date pour le moment, tu peux la choisir plus tard.';
  };
  const cal = calendar($('[data-cal]', f), { value: date, min: L.today(), marks: holdMarks(edit), onPick: (v) => { f.date.value = v; const feast = L.feasts(+v.slice(0, 4)).find((x) => x.date === v); if (feast && !f.label.value.trim()) f.label.value = feast.name; say(); } });
  f.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.idea) { f.date.value = b.dataset.idea; f.label.value = b.dataset.name; cal.set(b.dataset.idea); say(); }
    else if ('nodate' in b.dataset) { f.date.value = ''; cal.set(''); say(); }
  });
  say();
  f.onsubmit = (e) => {
    e.preventDefault();
    const v = { label: f.label.value, qty: f.qty.value, date: f.date.value }, h = h0 ? L.editHold(w, edit, v) : L.addHold(w, v);
    closeAll(); if (!h) return;
    toast(h0 ? 'Réservation modifiée' : `${bottles(h.qty)} ${h.qty > 1 ? 'réservées' : 'réservée'} pour ${h.label}`); commit(); if (back) openCalendar(h.date);
  };
}
const cap1 = (t) => t[0].toUpperCase() + t.slice(1);
const holdMarks = (not = '') => { const m = new Map(); for (const { w, h } of L.allHolds(S.state)) if (h.date && h.id !== not) m.set(h.date, [...(m.get(h.date) || []), { color: w.color, label: `${h.label}, ${L.fullName(w)}` }]); return m; };
const holdRow = ({ w, h }, tools = false) => `<li class="card"><button class="card-main" data-wine="${w.id}">${bottle(w)}<span class="card-txt"><b>${esc(h.label)}</b><small>${esc(L.fullName(w))}</small><small class="when">${holdWhen(h)}</small>${L.promised(w) > L.qty(w) ? '<span class="badge depasse">Il en manque en cave</span>' : ''}</span><span class="count" aria-label="${bottles(h.qty)}">${h.qty}</span></button>${tools ? `<div class="card-tools"><button class="btn small" data-rehold="${h.id}" data-of="${w.id}">Changer</button><button class="btn small" data-free="${h.id}" data-of="${w.id}">Libérer</button></div>` : ''}</li>`;

// Le calendrier des réservations : on touche un jour, on voit ce qui est prévu, on ajoute une bouteille.
function openCalendar(date = '') {
  const all = L.allHolds(S.state), next = all.find((x) => x.h.date >= L.today())?.h.date; let day = date || L.today();
  const d = sheet('Calendrier', '<div data-cal></div><section data-dayview aria-live="polite"></section><section data-rest></section>', 'cal-sheet');
  const show = () => {
    const list = all.filter((x) => x.h.date === day), feast = L.feasts(+day.slice(0, 4)).find((f) => f.date === day)?.name, old = day < L.today();
    $('[data-dayview]', d).innerHTML = `<h4>${cap1(new Date(day + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}${feast ? `<small>${esc(feast)}</small>` : ''}</h4>${list.length ? `<ul class="list">${list.map((x) => holdRow(x, true)).join('')}</ul>` : `<p class="hint">Rien de réservé ce jour-là.</p>`}${old ? '' : `<button class="btn main wide" data-pickday>Choisir une bouteille pour ce jour</button>`}`;
    const rest = all.filter((x) => x.h.date !== day && (!x.h.date || x.h.date >= L.today() || x.w.holds.length));
    $('[data-rest]', d).innerHTML = rest.length ? `<h4>${list.length ? 'Les autres réservations' : 'Toutes tes réservations'}</h4><ul class="list">${rest.map((x) => holdRow(x, true)).join('')}</ul>` : '';
    fillPhotos(d);
  };
  if (!date && next) day = next;
  calendar($('[data-cal]', d), { value: day, marks: holdMarks(), onPick: (v) => { day = v; show(); } }); show();
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button'), s = b?.dataset; if (!b) return;
    if ('pickday' in s) pickForDay(day);
    else if (s.rehold) openHold(s.of, { edit: s.rehold, back: true });
    else if (s.free) { const w = wineById(s.of), old = w.holds; L.dropHold(w, s.free); closeAll(); commit(); openCalendar(day); toast('Réservation libérée', 'Annuler', () => { w.holds = old; closeAll(); commit(); }); }
  });
}
// Quelle bouteille pour ce jour-là ? D'abord celles qui seront à point, puis selon tes goûts.
function pickForDay(date) {
  const y = +date.slice(0, 4), order = ['vite', 'pret', 'depasse', 'inconnu', 'garder'], ws = S.state.wines.filter((w) => L.free(w)); let color = '';
  if (!ws.length) return toast(S.state.wines.some(L.qty) ? 'Toutes tes bouteilles sont déjà réservées.' : 'Ta cave est vide pour l’instant.');
  const kinds = Object.keys(L.COLORS).filter((c) => ws.some((w) => w.color === c)), feast = L.feasts(y).find((f) => f.date === date)?.name || '';
  const d = sheet(feast || dateFr(date), `<input type="search" autocomplete="off" placeholder="Nom, année, région, plat…" aria-label="Rechercher">${kinds.length > 1 ? `<div class="chips">${kinds.map((c) => `<button type="button" data-color="${c}" data-c="${c}" aria-pressed="false"><i></i>${L.COLORS[c].label}</button>`).join('')}</div>` : ''}<ul class="list" data-hits></ul>`), i = $('input', d);
  const draw = () => {
    const hits = L.search(ws, { q: i.value, color }).map((w) => ({ w, s: L.status(w, y) })).sort((a, b) => order.indexOf(a.s) - order.indexOf(b.s) || (fit(b.w) ?? 50) - (fit(a.w) ?? 50));
    $('[data-hits]', d).innerHTML = hits.slice(0, 60).map(({ w, s }) => `<li class="card"><button class="card-main" data-hit="${w.id}">${bottle(w)}<span class="card-txt"><b>${esc(L.fullName(w))}</b><small>${esc([w.producer, w.region].filter(Boolean).join(' · '))}</small><span class="tags">${sizeTag(w)}${s === 'inconnu' ? '' : `<span class="badge ${s}">${{ vite: 'À point ce jour-là', pret: 'Prête ce jour-là', garder: 'Encore jeune', depasse: 'Date passée' }[s]}</span>`}${fitTag(w)}</span></span><span class="count" aria-label="${plural(L.free(w), 'libre')}">${L.free(w)}</span></button></li>`).join('') || '<li class="hint">Aucun vin trouvé.</li>';
    fillPhotos(d);
  };
  i.oninput = draw; draw();
  d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b?.dataset.hit) { d.close(); openHold(b.dataset.hit, { date, label: feast, back: true }); } else if (b?.dataset.c) { color = color === b.dataset.c ? '' : b.dataset.c; $$('[data-c]', d).forEach((x) => x.setAttribute('aria-pressed', x.dataset.c === color)); draw(); } });
}

function openDrink(id, from, rating = 0) {
  const w = wineById(id);
  if (!w || !L.qty(w)) return;
  const d = sheet('Sortir une bouteille', `<form>
    <p class="lead">${esc(L.fullName(w))}</p>
    <fieldset class="seg"><legend>Pourquoi ?</legend>${Object.entries(L.REASONS).map(([k, t], i) => `<label><input type="radio" name="reason" value="${k}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</fieldset>
    ${w.places.length > 1 ? `<label class="field"><span>Prise où ?</span><select name="place">${w.places.map((p, i) => `<option value="${i}">${esc(L.placeName(p))} (${p.qty})</option>`).join('')}</select></label>` : `<p class="hint">${esc(L.placeName(w.places[0]))}</p>`}
    <div class="field"><span>Combien ?</span>${stepper('qty', 1, w.places[0].qty)}</div>
    ${w.holds.length ? `<label class="field"><span>Est-ce une bouteille réservée ?</span><select name="hold"><option value="">Non${L.free(w) ? `, une des ${L.free(w)} libres` : ''}</option>${w.holds.map((h) => `<option value="${h.id}">${esc(h.label)} (${h.qty})</option>`).join('')}</select></label>` : ''}
    <div data-taste>${starPicker(rating)}
    <label class="field"><span>Ton avis (facultatif)</span><textarea name="note" rows="3" maxlength="2000" placeholder="Parfait avec le gigot…"></textarea></label>${tagPicker()}<p class="hint">Tes étoiles et tes avis servent à te proposer des vins faits pour toi.</p></div>
    ${dateField()}
    <button class="btn main wide">Valider la sortie</button></form>`);
  const f = $('form', d);
  const here = from ? w.places.findIndex((p) => L.fold(p.rack) === L.fold(from.rack) && L.fold(p.shelf) === L.fold(from.shelf)) : -1;
  if (f.place && here > 0) { f.place.value = here; f.qty.max = w.places[here].qty; }
  if (f.place) f.place.onchange = () => { f.qty.max = w.places[f.place.value].qty; f.qty.value = Math.min(f.qty.value, f.qty.max); };
  f.addEventListener('change', () => { $('[data-taste]', f).hidden = f.reason.value !== 'bue'; });
  if (f.hold && !L.free(w)) f.hold.value = w.holds[0].id;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const n = Math.min(+f.qty.value, L.qty(w)), wanted = f.hold?.value;
    if (!wanted && n > L.free(w) && !(await ask('Cette bouteille est réservée', `Elle est mise de côté pour : ${w.holds.map((h) => h.label).join(', ')}. La sortir quand même ?`, 'La sortir', 'La garder'))) return;
    const h0 = w.holds.find((h) => h.id === wanted);
    if (h0 && n > h0.qty) return toast(`Pour « ${h0.label} », tu as réservé ${bottles(h0.qty)}.`);
    const bue = f.reason.value === 'bue';
    const h = L.takeBottles(S.state, id, f.place ? +f.place.value : 0, f.qty.value, {
      reason: f.reason.value, date: f.date.value, rating: bue ? +f.rating.value || 0 : 0, note: bue ? f.note.value.trim() : '', tags: bue ? pickedTags(f) : [], holdId: wanted,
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
    <div class="two"><label class="field"><span>Cave</span>${cellarSelect('name="rack"', p.rack || ui.rack)}</label><label class="field"><span>Clayette</span>${shelfSelect('name="shelf"', p.rack || ui.rack, p.shelf)}</label></div>
    ${dateField()}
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

function openEdit(id, ask = false) {
  const old = id ? wineById(id) : null, w = old || { color: 'rouge', places: [{ rack: ui.rack || S.state.wines.at(-1)?.places[0]?.rack || S.state.cellars[0].name, shelf: '', qty: 1 }] };
  const row = (p) => `<div class="place-row"><label class="cave"><small>Cave</small>${cellarSelect('data-p="rack"', p.rack)}</label><label><small>Clayette</small>${shelfSelect('data-p="shelf"', p.rack, p.shelf)}</label>${stepper('pq', p.qty, 999, 0)}</div>`;
  const d = sheet(old ? 'Modifier la fiche' : 'Nouveau vin', `<form>
    <div class="photo-edit"><div class="hero" id="pv"></div><div class="thumbs" id="thumbs"></div><div class="actions" id="shotTools"></div>
      <div class="actions"><label class="btn">Photographier<input type="file" accept="image/*" capture="environment" hidden></label><label class="btn">Choisir des photos<input type="file" accept="image/*" multiple hidden></label></div><div id="frame" aria-live="polite"></div></div>
    <section class="ai" id="ai" aria-live="polite"></section>
    <label class="field"><span>Nom du vin</span><em class="must">obligatoire</em><input name="name" required maxlength="120" autocomplete="off" value="${esc(w.name)}" placeholder="Ex. Côte-Rôtie"></label>
    <fieldset class="chips"><legend>Couleur</legend>${Object.entries(L.COLORS).map(([k, c]) => `<label data-color="${k}"><input type="radio" name="color" value="${k}"${w.color === k ? ' checked' : ''}><span><i></i>${c.label}</span></label>`).join('')}</fieldset>
    <label class="field"><span>Format</span><select name="size">${Object.entries(L.SIZES).sort((a, b) => a[0] - b[0]).map(([v, t]) => `<option value="${v}"${Number(v) === (w.size || 75) ? ' selected' : ''}>${t}${/cl/.test(t) ? '' : ` (${v >= 100 ? `${(v / 100).toLocaleString('fr-FR')} L` : `${Number(v).toLocaleString('fr-FR')} cl`})`}</option>`).join('')}</select></label>
    <div class="two"><label class="field"><span>Millésime</span><input name="vintage" inputmode="numeric" pattern="(18|19|20|21)[0-9]{2}" title="Une année, par exemple 2019" maxlength="4" value="${esc(w.vintage)}" placeholder="2019"></label>
      <label class="field"><span>Prix payé (€)</span><input name="price" inputmode="decimal" pattern="[0-9\\s]+([.,][0-9]{1,2})?" title="Un prix, par exemple 12,50" maxlength="12" value="${esc(w.price ?? '').replace('.', ',')}" placeholder="12,50"></label></div><p class="hint" id="guess"></p>
    <label class="field"><span>Valeur actuelle (€), si tu la connais</span><input name="now" inputmode="decimal" pattern="[0-9\\s]+([.,][0-9]{1,2})?" title="Un prix, par exemple 25" maxlength="12" value="${esc(w.now ?? '').replace('.', ',')}" placeholder="Sinon, l'estimation de l'IA"></label>
    <label class="field"><span>Domaine ou château</span><input name="producer" list="dlProducer" maxlength="120" value="${esc(w.producer)}"></label>
    <label class="field"><span>Région</span><input name="region" list="dlRegion" maxlength="120" value="${esc(w.region)}"></label>
    <label class="field"><span>Cépages</span><input name="grapes" maxlength="200" value="${esc(w.grapes)}" placeholder="Syrah, grenache…"></label>
    <fieldset class="where"><legend>Où sont les bouteilles ?</legend><div id="rows">${(w.places.length ? w.places : [{ rack: '', shelf: '', qty: 0 }]).map(row).join('')}</div><button type="button" class="btn small" id="addRow">Autre emplacement</button></fieldset>
    <fieldset><legend>À boire entre</legend><div class="two"><input name="from" inputmode="numeric" maxlength="4" pattern="(18|19|20|21)[0-9]{2}" title="Une année, par exemple 2026" aria-label="À boire à partir de" value="${esc(w.from)}" placeholder="Année"><input name="to" inputmode="numeric" maxlength="4" pattern="(18|19|20|21)[0-9]{2}" title="Une année, par exemple 2032" aria-label="À boire jusqu'en" value="${esc(w.to)}" placeholder="Année"></div><p class="hint">Laisse vide pour une estimation d'après la couleur et le millésime.</p></fieldset>
    <label class="field"><span>Garde envisagée</span><textarea name="aging" rows="3" maxlength="1000">${esc(w.aging)}</textarea></label>
    <label class="field"><span>Avec quoi le boire</span><textarea name="food" rows="3" maxlength="1000" placeholder="Gigot, gratin, comté…">${esc(w.food)}</textarea></label>
    <label class="field"><span>Description</span><textarea name="description" rows="4" maxlength="2000">${esc(w.description)}</textarea></label>
    <label class="field"><span>Service</span><input name="serving" maxlength="200" value="${esc(w.serving)}" placeholder="16 °C, à carafer 1 h"></label>
    <label class="field"><span>Notes</span><textarea name="notes" rows="3" maxlength="2000" placeholder="Où tu l'as acheté, qui te l'a offert…">${esc(w.notes)}</textarea></label>
    <div class="save-bar"><button class="btn main wide">${old ? 'Enregistrer' : 'Ajouter à ma cave'}</button></div>${lists()}</form>`, 'full');
  const f = $('form', d), pv = $('#pv', d);
  let est = { priceLow: w.priceLow, priceHigh: w.priceHigh, aiAt: w.aiAt }; // fourchette de prix et date de l'analyse
  const showEst = () => { $('#guess', d).textContent = est.priceLow ? `Fourchette estimée par l'IA : ${range(est)}` : "Laisse vide si tu ne connais pas le prix payé : l'IA estimera une fourchette."; };
  showEst();
  // --- les photos : autant qu'on veut (8 au plus), une seule sert d'affiche ---
  let shots = [], fav = 0, cur = 0, touched = false, framing = null;
  const loaded = old?.photo ? S.getShots(old.id).then((p) => { shots = p.shots; fav = cur = p.fav; gallery(); }) : Promise.resolve();
  const gallery = () => {
    const s = shots[cur]; pv.innerHTML = s ? `<img src="${s.full}" alt="Photo ${cur + 1}">` : '';
    $('#thumbs', d).innerHTML = shots.length > 1 ? shots.map((x, i) => `<button type="button" data-shot="${i}" aria-pressed="${i === cur}" aria-label="Photo ${i + 1}${i === fav ? ', photo favorite' : ''}"><img src="${x.thumb}" alt="">${i === fav ? '<b aria-hidden="true">★</b>' : ''}</button>`).join('') : '';
    $('#shotTools', d).innerHTML = s ? `${shots.length > 1 ? `<button type="button" class="btn small" data-fav${cur === fav ? ' disabled' : ''}>${cur === fav ? '★ Favorite' : '☆ Mettre en favori'}</button>` : ''}<button type="button" class="btn small" data-crop>Recadrer</button><button type="button" class="btn small danger-txt" id="rmPhoto">Retirer</button>${framing ? '' : `<button type="button" class="btn small wide" data-frame>${svg('M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z')}L’IA choisit et recadre l’étiquette</button>`}` : '';
  };
  const addShot = (s, main = false) => { if (shots.length >= S.MAX_SHOTS) { toast(`${S.MAX_SHOTS} photos au maximum.`); return false; } shots.push(s); cur = shots.length - 1; if (main) fav = cur; touched = true; gallery(); return true; };
  const forAi = async () => { await loaded; const out = []; for (const s of shots.filter((x) => !x.cropped).slice(0, 5)) { const src = s.scan || s.full, i = await S.open(src); out.push({ src, w: i.naturalWidth, h: i.naturalHeight, shot: s }); } return out; };
  // Le recadrage proposé : on compare, puis on accepte, on ajuste ou on refuse.
  async function suggest(box, sent) {
    const from = sent[box.photo]; let made; try { made = await S.crop(from.src, box); } catch { return; }
    if (!d.isConnected) return;
    const el = $('#frame', d); el.innerHTML = `<section class="frame-prop"><h4>Voilà ta photo favorite ?</h4><div><figure><img src="${from.shot.thumb}" alt=""><figcaption>Avant</figcaption></figure><figure><img src="${made.full}" alt=""><figcaption>Après</figcaption></figure></div>${box.why ? `<p class="hint">${esc(box.why)}</p>` : ''}<div class="actions"><button type="button" class="btn small" data-no>Non merci</button><button type="button" class="btn small" data-adjust>Ajuster</button><button type="button" class="btn small main" data-yes>Mettre en favori</button></div></section>`;
    const take = (s) => { if (addShot({ ...s, cropped: true }, true)) el.replaceChildren(); };
    $('[data-no]', el).onclick = () => el.replaceChildren(); $('[data-yes]', el).onclick = () => take(made); $('[data-adjust]', el).onclick = () => openCrop(from.src, box, take);
  }
  async function frameIt() {
    if (framing) return; if (!AI.getKey()) return openKey(() => { if (d.isConnected) frameIt(); });
    const me = framing = new AbortController(), el = $('#frame', d); gallery(); el.innerHTML = '<div class="ai busy"><p>Claude cherche la plus belle étiquette…</p><div class="load"></div></div>';
    try { const sent = await forAi(), r = await AI.frame({ photos: sent, signal: me.signal }); if (!d.isConnected) return; el.replaceChildren(); await suggest(r, sent); }
    catch (e) { if (d.isConnected && e.code !== 'abort') el.innerHTML = `<p class="hint">${esc(e.message || 'Le recadrage n’a pas fonctionné. Réessaie.')}</p>`; }
    finally { framing = null; if (d.isConnected) gallery(); }
  }
  d.addEventListener('close', () => framing?.abort());
  $('.photo-edit', d).addEventListener('click', (e) => {
    const b = e.target.closest('button'), s = b?.dataset; if (!b) return;
    if (s.shot) { cur = +s.shot; gallery(); }
    else if ('fav' in s) { fav = cur; touched = true; gallery(); }
    else if ('crop' in s) openCrop(shots[cur].scan || shots[cur].full, null, (x) => addShot({ ...x, cropped: true }, cur === fav));
    else if ('frame' in s) frameIt();
    else if (b.id === 'rmPhoto') { shots.splice(cur, 1); if (fav > cur || fav >= shots.length) fav = Math.max(0, fav - 1); cur = Math.min(cur, Math.max(0, shots.length - 1)); touched = true; gallery(); }
  });
  const read = () => ({
    name: f.name.value, producer: f.producer.value, region: f.region.value, color: f.color.value, size: f.elements.size.value, vintage: f.vintage.value, price: f.price.value, now: f.elements.now.value,
    from: f.from.value, to: f.to.value, notes: f.notes.value, grapes: f.grapes.value,
    description: f.description.value, food: f.food.value, aging: f.aging.value, serving: f.serving.value, ...est,
    places: $$('.place-row', f).map((r) => ({ rack: $('[data-p=rack]', r).value, shelf: $('[data-p=shelf]', r).value, qty: $('[name=pq]', r).value })),
  });
  // form.name renvoie bien le champ « name », car un champ nommé masque la propriété du formulaire.
  const start = JSON.stringify(read());
  d.isDirty = () => touched || JSON.stringify(read()) !== start;
  $('#addRow', d).onclick = () => { $('#rows', d).insertAdjacentHTML('beforeend', row({ rack: '', shelf: '', qty: 1 })); };

  // --- analyse de l'étiquette par Claude ---
  const box = $('#ai', d), filled = { ...w.ai }; // filled : ce que l'IA a écrit, pour ne jamais écraser ce que tu as tapé
  let colorTouched = !!old, sizeTouched = !!old, run = null;
  f.elements.size.onchange = () => { sizeTouched = true; };
  $$('[name=color]', f).forEach((r) => { r.onchange = () => { colorTouched = true; }; });
  d.addEventListener('close', () => run?.abort());
  const BACK = `<label class="btn small">Photographier aussi le dos<input type="file" accept="image/*" capture="environment" data-back hidden></label>`; // le dos rejoint les autres photos
  const idle = (msg = 'Claude lit l’étiquette et remplit la fiche : accords, garde, description.', cls = '', extra = '') => {
    box.className = 'ai ' + cls;
    box.innerHTML = `<p>${esc(msg)}</p><div class="actions"><button type="button" class="btn small" data-scan>${cls ? 'Relancer l’analyse' : 'Remplir avec l’IA'}</button>${extra}</div>${AI.getKey() ? modelSwitch() : ''}`;
  };
  const fill = (name, v) => {
    const el = f.elements[name], s = v ? String(v) : '';
    if (!s || (el.value.trim() && el.value !== filled[name])) return;
    el.value = filled[name] = el.maxLength > 0 ? s.slice(0, el.maxLength) : s;
  };
  // Ce que tu as écrit n'est jamais remplacé en douce : si l'IA lit autre chose, elle le propose et tu tranches.
  const propose = (r) => {
    const list = [['name', 'Nom'], ['producer', 'Domaine'], ['vintage', 'Millésime'], ['region', 'Région'], ['grapes', 'Cépages']].map(([k, label]) => {
      const el = f.elements[k], v = k === 'vintage' ? String(L.parseYear(r[k]) || '') : String(r[k] || '').slice(0, el.maxLength > 0 ? el.maxLength : 200);
      return v && el.value.trim() && L.fold(v) !== L.fold(el.value.trim()) && { label, now: el.value.trim(), next: v, set: () => { el.value = filled[k] = v; } };
    });
    if (colorTouched && r.color !== f.color.value) list.push({ label: 'Couleur', now: L.COLORS[f.color.value].label, next: L.COLORS[r.color].label, set: () => { f.color.value = r.color; } });
    const todo = list.filter(Boolean);
    if (!todo.length) return;
    const ul = document.createElement('ul');
    ul.className = 'propose';
    const close = (li) => { li.remove(); if (!ul.children.length) ul.remove(); };
    for (const p of todo) {
      const li = document.createElement('li');
      li.innerHTML = `<p>${p.label} : <s>${esc(p.now)}</s> <b>${esc(p.next)}</b></p><div class="actions"><button type="button" class="btn small" data-refuse>Garder le mien</button><button type="button" class="btn small main" data-accept>Accepter</button></div>`;
      $('[data-accept]', li).onclick = () => { p.set(); close(li); };
      $('[data-refuse]', li).onclick = () => close(li);
      ul.append(li);
    }
    $('p', box).after(ul);
  };
  async function scan() {
    if (run) return;
    if (!AI.getKey()) return openKey(() => { if (d.isConnected) scan(); });
    const photos = await forAi();
    if (run || !d.isConnected) return;
    if (!photos.length && !f.elements.name.value.trim()) return toast("Prends d'abord une photo, ou écris au moins le nom du vin.");
    const me = run = new AbortController();
    box.className = 'ai busy';
    box.innerHTML = `<p>Claude regarde ta bouteille… (souvent moins d’une minute)</p><div class="load"></div>${modelSwitch()}<p class="hint">Changer de modèle relance l’analyse.</p>`;
    try {
      const typed = (n) => (f.elements[n].value !== filled[n] ? f.elements[n].value.trim() : '');
      const r = await AI.identify({ photos, signal: me.signal, known: { nom: typed('name'), domaine: typed('producer'), millésime: typed('vintage'), région: typed('region'), couleur: colorTouched ? L.COLORS[f.color.value].label : '', format: sizeTouched ? L.SIZES[f.elements.size.value] : '' } });
      if (!d.isConnected || run !== me) return;
      if (!r.name) r.name = r.producer; // une fiche a toujours un nom
      for (const k of ['name', 'producer', 'region', 'grapes', 'description', 'food', 'aging', 'serving']) fill(k, r[k]);
      fill('vintage', L.parseYear(r.vintage));
      // la période va par deux : on ne mélange pas une année tapée et une année proposée
      if (['from', 'to'].every((k) => !f.elements[k].value || f.elements[k].value === filled[k])) { fill('from', L.parseYear(r.from)); fill('to', L.parseYear(r.to)); }
      if (!colorTouched) f.color.value = r.color;
      if (!sizeTouched && L.SIZES[r.size]) f.elements.size.value = r.size;
      est = { priceLow: r.price_low || est.priceLow, priceHigh: r.price_high || est.priceHigh, aiAt: Date.now() };
      showEst();
      const head = { sure: 'Bouteille reconnue.', moyenne: 'Bouteille reconnue en partie.', faible: 'Reconnaissance incertaine.' }[r.confidence];
      idle(`${head} ${r.check || (f.vintage.value ? 'Relis la fiche avant d’enregistrer.' : 'Pense à ajouter le millésime.')} (coût : ${cents(AI.lastCost)})`, r.confidence === 'sure' ? 'ok' : 'warn', photos.length > 1 ? '' : BACK);
      if (r.found !== false) propose(r);
      if (!shots.some((s) => s.cropped)) { const box = AI.labelBox(r, photos); if (box) suggest(box, photos); } // la même analyse a repéré l'étiquette : rien de plus à payer
    } catch (e) {
      if (!d.isConnected || run !== me || e.code === 'abort') return;
      idle(e.message || "L'analyse n'a pas fonctionné. Réessaie.", 'warn', e.code === 'auth' ? '<button type="button" class="btn small" data-key>Changer la clé</button>' : '');
    } finally { if (run === me) run = null; }
  }
  box.addEventListener('model', () => { if (run) { run.abort(); run = null; scan(); } });
  idle(AI.getKey() ? undefined : "Connecte Claude : il lit l'étiquette et remplit la fiche (accords, garde, prix).");
  if (ask) scan();
  box.onclick = (e) => {
    if (e.target.closest('[data-scan]')) scan();
    if (e.target.closest('[data-key]')) openKey(() => { if (d.isConnected) scan(); });
  };
  box.onchange = async (e) => {
    if (!e.target.files?.[0]) return;
    try { if (addShot(await S.readPhoto(e.target.files[0]))) scan(); } catch { toast("Cette image n'a pas pu être ouverte. Essaie avec une autre photo."); }
  };
  $$('.photo-edit input[type=file]', d).forEach((i) => {
    i.onchange = async () => {
      const files = [...i.files]; i.value = ''; if (!files.length) return;
      await loaded; let ok = 0;
      for (const x of files) { let s; try { s = await S.readPhoto(x); } catch { toast("Cette image n'a pas pu être ouverte. Essaie avec une autre photo."); continue; } if (!addShot(s)) break; ok++; }
      if (ok && !old && AI.getKey()) { run?.abort(); run = null; scan(); } // nouveau vin : la fiche se remplit toute seule
    };
  });
  let saving = false;
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    saving = true;
    const v = read(), next = L.cleanWine({ ...(old || {}), ...v, ai: filled, places: old ? v.places : [] });
    L.track(next);
    let photoFailed = false;
    if (touched) { try { await S.setShots(next.id, shots, fav); next.photo = shots.length ? Date.now() : 0; } catch { photoFailed = true; } }
    if (old) { Object.assign(old, next); L.relabel(S.state.history, old); }
    else {
      S.state.wines.push(next);
      for (const p of L.cleanPlaces(v.places)) L.addBottles(S.state, next.id, p, p.qty);
    }
    closeAll();
    toast(photoFailed ? "Vin enregistré, mais la photo n'a pas pu l'être (mémoire pleine ?)." : old ? 'Fiche enregistrée' : 'Vin ajouté à ta cave');
    commit();
  };
}

// Recadrer à la main : on tire les coins, on redresse avec le curseur.
async function openCrop(src, box, done) {
  const b = { x: 0.08, y: 0.08, w: 0.84, h: 0.84, turn: 0, light: true, ...box }, clamp = (v, a, z) => Math.max(a, Math.min(z, v)), MIN = 0.06;
  const d = sheet('Recadrer', `<div class="crop"><div><img src="${src}" alt="" draggable="false"><div class="crop-box" tabindex="0" role="group" aria-label="Cadre. Flèches pour le déplacer, Majuscule et flèches pour changer sa taille.">${['nw', 'ne', 'sw', 'se'].map((k) => `<i data-k="${k}"></i>`).join('')}</div></div></div>
    <label class="field"><span>Redresser <output></output></span><input type="range" min="-20" max="20" step="0.5" value="${b.turn}"></label>
    <label class="check"><input type="checkbox"${b.light ? ' checked' : ''}> Améliorer la lumière</label>
    <div class="actions"><button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn main" data-ok>Utiliser ce cadrage</button></div>`), stage = $('.crop > div', d), img = $('img', stage), el = $('.crop-box', d), r = $('[type=range]', d);
  const draw = () => { el.style.cssText = `left:${100 * b.x}%;top:${100 * b.y}%;width:${100 * b.w}%;height:${100 * b.h}%`; img.style.transform = `rotate(${b.turn}deg)`; $('output', d).textContent = b.turn ? `${b.turn.toLocaleString('fr-FR')}°` : ''; };
  let grab = null;
  stage.onpointerdown = (e) => { const k = e.target.dataset.k || (e.target === el ? 'move' : ''); if (!k) return; e.preventDefault(); grab = { k, x: e.clientX, y: e.clientY, ...{ b: { ...b } }, r: stage.getBoundingClientRect() }; stage.setPointerCapture(e.pointerId); };
  stage.onpointermove = (e) => {
    if (!grab) return; const o = grab.b, dx = (e.clientX - grab.x) / grab.r.width, dy = (e.clientY - grab.y) / grab.r.height;
    if (grab.k === 'move') { b.x = clamp(o.x + dx, 0, 1 - o.w); b.y = clamp(o.y + dy, 0, 1 - o.h); }
    else {
      if (grab.k[1] === 'w') { b.x = clamp(o.x + dx, 0, o.x + o.w - MIN); b.w = o.x + o.w - b.x; } else b.w = clamp(o.w + dx, MIN, 1 - o.x);
      if (grab.k[0] === 'n') { b.y = clamp(o.y + dy, 0, o.y + o.h - MIN); b.h = o.y + o.h - b.y; } else b.h = clamp(o.h + dy, MIN, 1 - o.y);
    }
    draw();
  };
  stage.onpointerup = stage.onpointercancel = () => { grab = null; };
  el.onkeydown = (e) => { const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] || []; if (dx === undefined) return; e.preventDefault(); if (e.shiftKey) { b.w = clamp(b.w + dx * 0.01, MIN, 1 - b.x); b.h = clamp(b.h + dy * 0.01, MIN, 1 - b.y); } else { b.x = clamp(b.x + dx * 0.01, 0, 1 - b.w); b.y = clamp(b.y + dy * 0.01, 0, 1 - b.h); } draw(); };
  r.oninput = () => { b.turn = +r.value; draw(); };
  $('[data-ok]', d).onclick = async () => { b.light = $('[type=checkbox]', d).checked; try { const s = await S.crop(src, b); d.close(); done(s); } catch { toast('Le recadrage n’a pas fonctionné. Réessaie.'); } };
  draw();
}

function openLog(id) {
  const h = S.state.history.find((x) => x.id === id);
  if (!h) return;
  const d = sheet(h.type === 'in' ? 'Entrée en cave' : 'Sortie de cave', `<p class="lead">${esc(h.label)}</p>
    <p>${bottles(h.qty)}, le ${dateFr(h.date)}<br><span class="hint">${esc(L.placeName(h))}</span></p>${h.hold ? `<p>Réservée pour : ${esc(h.hold)}</p>` : ''}${h.type === 'out' && h.reason === 'bue' ? `<form>${starPicker(h.rating)}${tagPicker(h.tags)}<label class="field"><span>Ton avis</span><textarea name="note" rows="3" maxlength="2000">${esc(h.note)}</textarea></label><button class="btn main wide">Enregistrer mon avis</button></form>` : ''}
    <div class="actions">${wineById(h.wineId) ? '<button class="btn" data-a="wine">Voir la fiche</button>' : ''}<button class="btn danger-txt" data-a="undo">Annuler ce mouvement</button></div>`);
  const f = $('form', d);
  if (f) f.onsubmit = (e) => { e.preventDefault(); Object.assign(h, { rating: +f.rating.value || 0, note: f.note.value.trim(), tags: pickedTags(f) }); closeAll(); commit(); toast('Avis enregistré'); };
  d.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'wine') { closeAll(); openWine(h.wineId); }
    if (a === 'undo' && await ask('Annuler ce mouvement ?', h.type === 'in' ? 'Les bouteilles ajoutées seront retirées de la cave.' : 'Les bouteilles seront remises à leur place et ta note sera effacée.', 'Annuler le mouvement', 'Garder')) {
      closeAll(); L.undo(S.state, id); commit(); toast('Mouvement annulé');
    }
  });
}

/* ---------- quel vin avec ce plat ? ---------- */
function openMeal(meal) {
  const d = sheet('Quel vin avec ça ?', `<p class="lead">${esc(meal)}</p><div data-out aria-live="polite"></div>`), out = $('[data-out]', d);
  let ctl = null;
  const stocked = () => S.state.wines.filter(L.free); // sans les réservées
  d.addEventListener('close', () => ctl?.abort());
  d.addEventListener('model', () => { if (ctl) { ctl.abort(); ctl = null; run(); } });
  const known = () => S.state.meals.find((m) => L.fold(m.meal) === L.fold(meal));
  const show = (m) => {
    const picks = m.picks.map((p) => ({ ...p, wine: wineById(p.wineId) })).filter((p) => p.wine && L.qty(p.wine)), gone = m.picks.length - picks.length;
    out.innerHTML = `${picks.length ? `<ol class="picks">${picks.map((p) => `<li><ul class="list">${card(p.wine, `<small class="when">${esc(p.wine.places.map(L.placeName).join(' ; '))}</small>${badge(p.wine)}`)}</ul>
      <p>${esc(p.why)}</p>${p.serving ? `<p class="hint">${esc(p.serving)}</p>` : ''}</li>`).join('')}</ol>` : gone ? "<p>Les bouteilles conseillées ne sont plus en cave.</p>" : '<p>Aucune bouteille de ta cave ne va vraiment avec ce plat.</p>'}${m.advice ? `<p class="hint">${esc(m.advice)}</p>` : ''}
      <section class="ai"><p>Conseil enregistré le ${dayFr(m.at)}.${gone && picks.length ? ' Une bouteille conseillée n’est plus en cave.' : ''}</p><div class="actions"><button class="btn small" data-again>Redemander à l'IA</button></div>${AI.getKey() ? modelSwitch('repas', stocked().length) : ''}</section>`;
    $('[data-again]', out).onclick = run;
    fillPhotos(out);
  };
  const run = async () => {
    if (!AI.getKey()) return openKey(() => { if (d.isConnected) run(); });
    const wines = stocked();
    if (!wines.length) { out.innerHTML = "<p>Aucune bouteille libre dans ta cave pour l'instant.</p>"; return; }
    const me = ctl = new AbortController();
    out.innerHTML = `<section class="ai busy"><p>Claude regarde ce que tu as en cave…</p><div class="load"></div>${modelSwitch('repas', wines.length)}<p class="hint">Changer de modèle relance la recherche.</p></section>`;
    try {
      const { picks, advice } = await AI.pair({ meal, wines, tastes: G.summary(S.state), signal: me.signal });
      if (!d.isConnected || ctl !== me) return;
      ctl = null;
      const m = { meal, at: Date.now(), advice, picks: picks.map((p) => ({ wineId: p.wine.id, why: p.why, serving: p.serving })) };
      S.state.meals = [...S.state.meals.filter((x) => x !== known()), m].slice(-20);
      commit();
      show(m);
    } catch (e) {
      if (!d.isConnected || ctl !== me || e.code === 'abort') return;
      ctl = null;
      out.innerHTML = `<section class="ai warn"><p>${esc(e.message || "La recherche n'a pas fonctionné.")}</p><div class="actions"><button class="btn small" data-again>Réessayer</button>${e.code === 'auth' ? '<button class="btn small" data-key>Changer la clé</button>' : ''}</div>${modelSwitch('repas', wines.length)}</section>`;
      $('[data-again]', out).onclick = run;
      if (e.code === 'auth') $('[data-key]', out).onclick = () => openKey(() => { if (d.isConnected) run(); });
    }
  };
  if (known()) show(known()); else { out.innerHTML = '<section class="ai"><p>Connecte Claude pour qu’il choisisse dans ta cave.</p><div class="actions"><button class="btn small" data-again>Connecter Claude</button></div></section>'; $('[data-again]', out).onclick = run; if (AI.getKey()) run(); }
}

/* ---------- mes goûts ---------- */
function openTastes() {
  const p = G.profile(S.state), note = (x) => `<li><span>${esc(x.name)}<small>${plural(x.n, 'avis', 'avis')}</small></span><b>${x.rating.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} <span class="stars">★</span></b></li>`;
  const block = (t, l) => (l.length ? `<section><h4>${t}</h4><ul class="places holds">${l.slice(0, 5).map(note).join('')}</ul></section>` : '');
  const cloud = (t, l) => (l.length ? `<section><h4>${t}</h4><p class="tags">${l.map((x) => `<span class="badge">${x.name}${x.n > 1 ? ` × ${x.n}` : ''}</span>`).join('')}</p></section>` : '');
  const todo = S.state.history.filter((h) => h.type === 'out' && h.reason === 'bue' && !h.rating).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at).slice(0, 5);
  const d = sheet('Mes goûts', `<p>${p.rated ? `Appris de ${plural(p.rated, 'bouteille notée', 'bouteilles notées')}, ${p.average.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} sur 5 en moyenne.` : "Note les bouteilles que tu bois : tes étoiles, tes avis et tes commentaires dessinent tes goûts tout seuls."}</p>
    ${p.rated < 3 ? `<p class="hint">Encore ${plural(3 - p.rated, 'note')} et chaque vin aura son score « pour toi ».</p>` : ''}
    ${todo.length ? `<section><h4>À noter</h4><ul class="log">${todo.map((h) => logRow(h)).join('')}</ul></section>` : ''}
    ${block('Couleurs', p.colors)}${block('Régions', p.regions)}${block('Cépages', p.grapes)}${cloud('Tu aimes', p.likes)}${cloud('Tu aimes moins', p.dislikes)}
    <form><label class="field"><span>Avec tes mots</span><textarea name="tastes" rows="4" maxlength="1000" placeholder="J'aime les rouges souples, pas trop de bois, et les blancs secs…">${esc(S.state.tastes)}</textarea></label><button class="btn main wide">Enregistrer</button></form>
    <p class="hint">Claude reçoit ces goûts seulement quand tu lui demandes un vin pour un repas ou au restaurant.</p>`), f = $('form', d);
  d.isDirty = () => f.tastes.value.trim() !== S.state.tastes;
  f.onsubmit = (e) => { e.preventDefault(); S.state.tastes = f.tastes.value.trim(); closeAll(); commit(); toast('Tes goûts sont enregistrés'); };
}

/* ---------- la carte des vins au restaurant ---------- */
function openMenu() {
  const d = sheet('Carte du restaurant', `<p>Photographie la carte des vins : Claude choisit pour toi, selon tes goûts.</p><div class="shots" data-shots></div>
    <div class="actions"><label class="btn main">Photographier<input type="file" accept="image/*" capture="environment" data-shot hidden></label><label class="btn">Choisir une photo<input type="file" accept="image/*" multiple data-shot hidden></label></div>
    <form><label class="field"><span>Ce que tu manges (facultatif)</span><input name="meal" maxlength="300" autocomplete="off" placeholder="Magret, bar grillé…"></label>
    <label class="field"><span>Budget maximum en euros (facultatif)</span><input name="budget" inputmode="decimal" maxlength="7" pattern="[0-9]+([.,][0-9]{1,2})?" title="Un montant, par exemple 40" placeholder="40"></label>
    <button class="btn main wide" disabled>Trouver mon vin</button></form><div data-out aria-live="polite"></div><div data-old></div>`);
  const f = $('form', d), out = $('[data-out]', d), shots = []; let ctl = null;
  const result = (m) => `<ol class="picks">${m.picks.map((p) => `<li><h3>${esc(p.name)}</h3><p class="tags">${p.price ? `<b>${euros(p.price)}${p.glass ? ' le verre' : ''}</b>` : ''}${p.shop && !p.glass ? `<span class="hint">environ ${euros(Math.round(p.shop))} chez un caviste</span>` : ''}</p><p>${esc(p.why)}</p></li>`).join('') || '<li>Rien sur cette carte ne correspond vraiment.</li>'}</ol>${m.advice ? `<p class="hint">${esc(m.advice)}</p>` : ''}`;
  const olds = () => { $('[data-old]', d).innerHTML = S.state.menus.length ? `<h3>Mes derniers conseils</h3>${[...S.state.menus].reverse().slice(0, 5).map((m) => `<details class="panel"><summary>${dayFr(m.at)}${m.meal ? `, ${esc(m.meal)}` : ''}</summary>${result(m)}</details>`).join('')}` : ''; };
  const thumbs = () => { $('[data-shots]', d).innerHTML = shots.map((s, i) => `<button type="button" data-rm="${i}" aria-label="Retirer la photo ${i + 1}"><img src="${s.thumb}" alt="">${CLOSE}</button>`).join(''); $('button.wide', f).disabled = !shots.length || !!ctl; };
  olds();
  d.addEventListener('close', () => ctl?.abort());
  d.addEventListener('model', () => { if (ctl) { ctl.abort(); ctl = null; run(); } });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { shots.splice(+b.dataset.rm, 1); thumbs(); } });
  d.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-shot]')) return;
    const files = [...e.target.files]; e.target.value = '';
    for (const x of files) { if (shots.length >= 5) { toast('Cinq photos au maximum.'); break; } try { shots.push(await S.readPhoto(x)); } catch { toast("Cette image n'a pas pu être ouverte."); } }
    thumbs();
  });
  const run = async () => {
    if (!AI.getKey()) return openKey(() => { if (d.isConnected) run(); });
    const me = ctl = new AbortController(), meal = f.meal.value.trim(), budget = L.parseNumber(f.budget.value); thumbs();
    out.innerHTML = `<section class="ai busy"><p>Claude lit la carte…</p><div class="load"></div>${modelSwitch('menu', shots.length)}<p class="hint">Changer de modèle relance la lecture.</p></section>`; out.scrollIntoView({ block: 'nearest' });
    try {
      const r = await AI.menu({ photos: shots.map((s) => s.scan), meal, budget, tastes: G.summary(S.state), signal: me.signal });
      if (!d.isConnected || ctl !== me) return;
      ctl = null; const m = { id: L.newId(), at: Date.now(), meal, budget, ...r };
      olds(); S.state.menus = [...S.state.menus, m].slice(-10); commit();
      out.innerHTML = result(m); out.scrollIntoView({ block: 'start' });
    } catch (e) {
      if (!d.isConnected || ctl !== me || e.code === 'abort') return;
      ctl = null; out.innerHTML = `<section class="ai warn"><p>${esc(e.message || "La lecture n'a pas fonctionné. Réessaie.")}</p>${modelSwitch('menu', shots.length)}${e.code === 'auth' ? '<button class="btn small" data-key>Changer la clé</button>' : ''}</section>`;
      if (e.code === 'auth') $('[data-key]', out).onclick = () => openKey(() => { if (d.isConnected) run(); });
    }
    thumbs();
  };
  f.onsubmit = (e) => { e.preventDefault(); if (shots.length && !ctl) run(); };
}

/* ---------- cave virtuelle en 3D ---------- */
// Plein écran 3D : en-tête, panneau du bas, et un retour qui recule d'un pas avant de fermer.
function theatre(label) {
  const d = document.createElement('dialog');
  d.className = 'c3d'; d.setAttribute('aria-label', label);
  d.innerHTML = `<div class="c3d-view"></div><header><button class="icon-btn" data-b aria-label="Retour">${svg('M15 5l-7 7 7 7')}</button><h2></h2><button class="icon-btn" data-x aria-label="Fermer">${CLOSE}</button></header><div class="c3d-panel" aria-live="polite"></div>`;
  document.body.append(d); d.showModal();
  d.tryClose = () => { if (d.scene?.back && d.scene.state !== 'home') d.scene.back(); else d.close(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); d.tryClose(); });
  // Sans ça, le deuxième Échap de suite ferme tout au lieu de reculer d'un pas.
  const esc1 = (e) => { if (e.key === 'Escape' && !d.nextElementSibling?.matches('dialog')) { e.preventDefault(); d.tryClose(); } };
  document.addEventListener('keydown', esc1, true);
  d.addEventListener('close', () => { document.removeEventListener('keydown', esc1, true); d.scene?.dispose(); keepToast(d); d.remove(); });
  $('[data-b]', d).onclick = () => d.tryClose(); $('[data-x]', d).onclick = () => d.close();
  return { d, root: $('.c3d-view', d), panel: $('.c3d-panel', d), title: $('h2', d) };
}
const look3d = () => ({ colors: Object.fromEntries(Object.entries(L.COLORS).map(([k, c]) => [k, c.hex])), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
const ready3d = () => Promise.all([document.fonts.load("20px 'Young Serif'").catch(() => {}), import('./stage3d.js').then((m) => m.prepare())]);
const wineCard = (w, extra = '') => `<div class="c3d-card">${w.photo ? bottle(w) : ''}<div><h3>${esc(L.fullName(w))}</h3><p>${esc([w.producer, w.region].filter(Boolean).join(' · '))}</p><p class="tags">${sizeTag(w)}${badge(w)}${holdTag(w)}${fitTag(w)}${!extra.includes('brief') && priceText(w) ? `<span>${priceText(w)}</span>` : ''}</p>${extra}</div></div>`;
// L'essentiel d'un vin en quatre cases : avec quoi, quand, combien, où.
const brief = (w) => {
  const food = w.food.split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 3).join(', '), now = L.current(w), first = w.description.match(/^.{20,150}?[.!?](?=\s|$)/)?.[0];
  const cell = (t, v) => (v ? `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>` : '');
  return `${first ? `<p class="why">${esc(first)}</p>` : ''}<dl class="brief">${cell('Avec quoi', food || 'Pas encore renseigné')}${cell('Quand', L.drinkWindow(w) ? windowText(w).replace(' (estimation)', '') : '')}${cell('Prix', [w.price !== null && `payé ${euros(w.price)}`, now !== null && `vaut ${w.now === null ? 'environ ' : ''}${euros(Math.round(now))}`].filter(Boolean).join(', ') || 'inconnu')}${cell('Où', w.places.map((p) => `${L.placeName(p)} (${p.qty})`).join(' ; '))}</dl>`;
};
const winePills = (items) => `<div class="c3d-row">${items.map((x) => `<button class="pill" data-w="${x.wine.id}" data-color="${x.wine.color}"><b><i></i>${esc(L.fullName(x.wine))}</b>${bottles(x.qty)}</button>`).join('')}</div>`;

// Choisir un vin à allumer dans la cave.
function pickWine(then, from = S.state.wines) {
  const d = sheet('Chercher une bouteille', '<input type="search" autocomplete="off" placeholder="Nom, année, région, plat…" aria-label="Rechercher"><ul class="list" data-hits></ul>'), i = $('input', d);
  const draw = () => {
    const ws = L.search(from, { q: i.value, sort: 'nom' });
    $('[data-hits]', d).innerHTML = ws.slice(0, 40).map((w) => `<li class="card"><button class="card-main" data-hit="${w.id}">${bottle(w)}<span class="card-txt"><b>${esc(L.fullName(w))}</b><small>${esc(w.places.map(L.placeName).join(' ; '))}</small></span><span class="count">${L.qty(w)}</span></button></li>`).join('') || '<li class="hint">Aucun vin trouvé.</li>';
    fillPhotos(d);
  };
  i.oninput = draw; draw(); i.focus();
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-hit]'); if (b) { d.close(); then(b.dataset.hit); } });
}
async function open3d(findId) {
  const cellars = L.layout(S.state), { d, root, panel, title } = theatre('Cave virtuelle');
  let cellar = null;
  const hunt = `<button class="pill go" data-hunt><b>${svg('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5')}Chercher</b>une bouteille</button>`;
  const elsewhere = (w) => { const all = cellar?.spots(w.id) || []; return all.length > 1 ? `<div class="c3d-row">${all.map((x) => `<button class="pill" data-go="${x.cab},${x.shelf}" data-id="${w.id}"><b>${esc(cellars[x.cab].name)}</b>${cellars[x.cab].casier ? '' : `${esc(cellars[x.cab].shelves[x.shelf].label)}, `}${bottles(x.qty)}</button>`).join('')}</div>` : ''; };
  const onState = ({ state, cellar: c, shelfData: s, wine: w, lit }) => {
    d.place = s && { rack: c.name, shelf: s.name };
    title.textContent = { home: 'Choisis ta cave', open: c?.name, shelf: c?.casier ? c.name : s?.label, bottle: c?.casier ? c.name : s?.label }[state];
    panel.innerHTML = state === 'shelf' && lit ? `${wineCard(lit, `<p class="why">Elle est ici : ${esc(L.placeName({ rack: c.name, shelf: s.name }))}.</p>`)}${elsewhere(lit)}<div class="actions"><button class="btn" data-hunt>Chercher</button><button class="btn main" data-w="${lit.id}">La prendre</button></div>`
      : state === 'home' ? `<div class="c3d-row">${hunt}${cellars.map((x, i) => `<button class="pill" data-c="${i}"><b>${esc(x.name)}</b>${x.qty} / ${x.cap} bouteilles</button>`).join('')}</div>`
      : state === 'open' ? `<p>Touche une clayette</p><div class="c3d-row">${hunt}${c.shelves.map((x, i) => `<button class="pill" data-s="${i}"><b>${esc(x.label)}</b>${x.qty ? (x.cap ? `${x.qty} / ${x.cap}` : bottles(x.qty)) : 'vide'}</button>`).join('')}</div>`
      : state === 'shelf' ? `<p>${s.qty ? `${bottles(s.qty)}. Touche une bouteille pour la prendre.` : c.casier ? 'Ce casier est vide.' : 'Cette clayette est vide.'}${s.items.some((x) => x.held) ? ' <span class="held-key"><i></i>Violet : réservée</span>' : ''}</p>${winePills(s.items)}`
      : `${wineCard(w, brief(w))}<div class="actions"><button class="btn" data-b2>Reposer</button><button class="btn" data-wine="${w.id}">Voir la fiche</button><button class="btn main" data-drink="${w.id}">Sortir</button></div>`;
    fillPhotos(panel);
  };
  panel.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || !cellar) return;
    if ('hunt' in b.dataset) return pickWine((id) => cellar.find(id));
    if (b.dataset.go) { const [cab, shelf] = b.dataset.go.split(',').map(Number); return cellar.find(b.dataset.id, { cab, shelf }); }
    if (b.dataset.c) cellar.openCab(+b.dataset.c); else if (b.dataset.s) cellar.openShelf(+b.dataset.s); else if (b.dataset.w) cellar.take(b.dataset.w); else if ('b2' in b.dataset) cellar.back();
  };
  try {
    const [{ createCellar }] = await Promise.all([import('./cave3d.js'), ready3d()]);
    if (!d.isConnected) return;
    d.scene = d.cellar = cellar = createCellar({ root, cellars, ...look3d(), onState });
    if (findId) cellar.find(findId);
  } catch (e) { console.warn(e); d.close(); toast("La vue 3D ne s'ouvre pas sur cet appareil. La liste des clayettes reste disponible."); }
}

/* ---------- carte de France ---------- */
async function openMap() {
  const m = wineMap(S.state.wines), have = m.regions.filter((r) => r.qty), miss = m.regions.length - have.length, all = have.reduce((n, r) => n + r.qty, 0);
  const { d, root, panel, title } = theatre('Carte de mes vins'), away = [...m.abroad.map((x) => ({ name: x.country, ...x })), ...(m.unknown.length ? [{ name: 'À situer', wines: m.unknown, qty: m.unknown.reduce((n, x) => n + x.qty, 0) }] : [])];
  let map = null, shown = null, last = null;
  const draw = () => {
    const { state, region: r, wine: w, touring } = last;
    title.textContent = state === 'home' ? (shown ? shown.name : 'Mes vins en France') : r.name;
    panel.innerHTML = state === 'home' && shown ? `${shown.wines === m.unknown ? '<p>Écris la région dans leur fiche pour les voir sur la carte.</p>' : `<p>${bottles(shown.qty)}</p>`}<div class="c3d-row">${shown.wines.map((x) => `<button class="pill" data-wine="${x.wine.id}" data-color="${x.wine.color}"><b><i></i>${esc(L.fullName(x.wine))}</b>${bottles(x.qty)}</button>`).join('')}</div><div class="actions"><button class="btn" data-shown="">Revenir à la carte</button></div>`
      : state === 'home' ? `<p>${have.length ? `${have.length} ${have.length > 1 ? 'vignobles' : 'vignoble'} sur ${m.regions.length} dans ta cave${miss ? `, encore ${miss} à découvrir` : ', tu les as tous !'}` : 'Touche un vignoble pour le découvrir.'}</p>
        <div class="c3d-row">${have.length > 1 ? `<button class="pill go" data-tour><b>▶ Faire le tour</b>${plural(have.length, 'étape', 'étapes')}</button>` : ''}${[...have].sort((a, b) => b.qty - a.qty).map((x) => `<button class="pill" data-r="${x.id}"><b>${esc(x.name)}</b>${bottles(x.qty)}</button>`).join('')}${away.map((x, i) => `<button class="pill" data-shown="${i}"><b>${esc(x.name)}</b>${bottles(x.qty)}</button>`).join('')}</div>`
      : state === 'region' ? (r.qty ? `<p>${bottles(r.qty)}, ${Math.max(1, Math.round(100 * r.qty / all))} % de tes vins français${touring ? '.' : '. Touche une bouteille pour la prendre.'}</p>${touring ? '' : winePills(r.wines)}` : `<p>Pas encore de vin d'ici. À découvrir : ${DISCOVER[r.id]}.</p>`)
      : touring ? `<div class="tour${touring.paused ? ' off' : ''}"><span>Étape ${touring.i + 1} sur ${touring.n}, ${esc(r.name)}</span><i>${touring.wait ? `<b style="animation-duration:${touring.ms}ms;animation-delay:-${Math.round(touring.used)}ms"></b>` : ''}</i></div>${wineCard(w, brief(w))}<div class="actions"><button class="btn" data-pause>${touring.paused ? '▶ Reprendre' : 'Pause'}</button><button class="btn" data-wine="${w.id}">Voir la fiche</button><button class="btn main" data-skip>Suivante</button></div>`
      : `${wineCard(w, brief(w))}<div class="actions"><button class="btn" data-b2>Reposer</button><button class="btn" data-wine="${w.id}">Voir la fiche</button><button class="btn main" data-drink="${w.id}">Sortir</button></div>`;
    fillPhotos(panel);
  };
  panel.onclick = (e) => {
    const b = e.target.closest('button'), s = b?.dataset; if (!b || !map) return;
    if (s.wine) map.pause(true);
    if (s.r) map.open(s.r); else if (s.w) map.take(s.w); else if ('b2' in s) map.back(); else if ('tour' in s) map.tour(); else if ('pause' in s) map.pause(); else if ('skip' in s) map.skip(); else if ('shown' in s) { shown = away[s.shown] || null; draw(); }
  };
  try {
    const [{ createMap }] = await Promise.all([import('./map3d.js'), ready3d()]);
    if (!d.isConnected) return;
    map = await createMap({ root, regions: m.regions, ...look3d(), onState: (x) => { last = x; if (x.state !== 'home') shown = null; draw(); } });
    if (!d.isConnected) return map.dispose();
    d.scene = map;
  } catch (e) { console.warn(e); d.close(); toast("La carte ne s'ouvre pas sur cet appareil. Tu peux trier tes vins par région dans l'onglet Vins."); }
}

/* ---------- surprends-moi ---------- */
async function openSurprise() {
  if (!L.surprise(S.state.wines)) return toast(S.state.wines.some(L.qty) ? 'Toutes tes bouteilles sont réservées.' : 'Ta cave est vide pour l’instant.');
  const { d, root, panel, title } = theatre('Surprends-moi'), kinds = Object.keys(L.COLORS).filter((c) => S.state.wines.some((w) => L.free(w) && w.color === c));
  let scene = null, color = '', pick = null;
  title.textContent = 'Surprends-moi';
  const why = (w) => { const s = L.status(w), t = L.drinkWindow(w)?.to; return pick.early ? "Aucune bouteille n'est vraiment à point, celle-ci peut encore attendre." : s === 'vite' ? `C'est le moment : à boire avant fin ${t}.` : s === 'depasse' ? 'Sa date conseillée est passée, goûte-la sans attendre.' : 'Elle est à point en ce moment.'; };
  const chips = () => (kinds.length > 1 ? `<div class="c3d-row">${[['', 'Toutes'], ...kinds.map((c) => [c, L.COLORS[c].label])].map(([c, t]) => `<button class="pill small" data-k="${c}" aria-pressed="${c === color}"><b>${t}</b></button>`).join('')}</div>` : '');
  const onState = ({ state, wine: w }) => {
    panel.innerHTML = state === 'win' ? `${wineCard(w, `<p class="why">${esc(why(w))}${w.food ? ` Avec : ${esc(w.food.split(',').slice(0, 2).join(',').trim())}.` : ''}</p><p class="why">${esc(w.places.map(L.placeName).join(' ; '))}</p>`)}
      <div class="actions"><button class="btn" data-spin>Une autre</button><button class="btn" data-wine="${w.id}">Voir la fiche</button><button class="btn main" data-drink="${w.id}">Sortir</button></div>${chips()}` : '<p>Laquelle sera pour ce soir ?</p>';
    fillPhotos(panel);
  };
  const spin = () => { pick = L.surprise(S.state.wines, { color, not: pick?.wine.id }); scene.draw(pick.ring, pick.index); };
  panel.onclick = (e) => { const b = e.target.closest('button'), s = b?.dataset; if (!b || !scene || scene.busy) return; if ('spin' in s) spin(); else if ('k' in s) { color = s.k; spin(); } };
  try {
    const [{ createSurprise }] = await Promise.all([import('./surprise3d.js'), ready3d()]);
    if (!d.isConnected) return;
    d.scene = scene = createSurprise({ root, ...look3d(), onState }); spin();
  } catch (e) { console.warn(e); d.close(); const w = L.surprise(S.state.wines).wine; openWine(w.id); }
}

/* ---------- dégustation à l'aveugle ---------- */
function openBlind() {
  const can = B.playable(S.state), last = S.state.blinds.at(-1), best = B.honours(S.state);
  if (!can.length) return toast(S.state.wines.some(L.free) ? 'Il me faut des fiches avec une région, un cépage ou une année pour poser des questions.' : 'Il faut au moins une bouteille libre dans ta cave.');
  const d = sheet('À l’aveugle', `<form><p class="lead">On cache l’étiquette, chacun goûte et devine. L’appli compte les points.</p>
    <label class="field"><span>Qui joue ?</span><input name="who" required maxlength="160" autocomplete="off" placeholder="Paul, Julie, Sam" value="${esc((last?.players || []).map((p) => p.name).join(', '))}"></label><p class="hint">Sépare les prénoms par une virgule, 8 joueurs au maximum.</p>
    <fieldset class="seg"><legend>Qui choisit la bouteille ?</legend><label><input type="radio" name="how" value="auto" checked><span>L’appli, au hasard</span></label><label><input type="radio" name="how" value="me"><span>Moi, je fais deviner</span></label></fieldset>
    <button class="btn main wide">Commencer</button></form>
    ${best.length ? `<section><h4>Meilleurs palais</h4><ol class="ranks">${best.slice(0, 5).map((p) => `<li><span>${esc(p.name)}<small>${plural(p.games, 'partie')}</small></span><b>${p.pct} %</b></li>`).join('')}</ol></section>` : ''}`), f = $('form', d);
  f.onsubmit = (e) => {
    e.preventDefault(); const who = B.names(f.who.value); if (!who.length) return;
    const go = (w) => { closeAll(); playBlind(w, who); };
    if (f.how.value === 'auto') return go(L.surprise(can).wine);
    pickWine((id) => go(wineById(id)), can);
  };
}
async function playBlind(w, who) {
  const { d, root, panel, title } = theatre('Dégustation à l’aveugle'), qs = B.questions(w), max = B.total(qs), score = who.map((name) => ({ name, points: 0, rating: 0, said: [] }));
  let scene = null, step = 'serve', at = 0, q = 0, gone = [], shown = false; title.textContent = 'À l’aveugle';
  const quit = async () => { if (step === 'end' || await ask('Arrêter la partie ?', 'Les réponses données seront perdues.', 'Arrêter', 'Continuer')) d.close(); };
  d.tryClose = quit; $('[data-x]', d).onclick = quit;
  const rank = () => [...score].sort((a, b) => b.points - a.points);
  const draw = () => {
    const p = score[at], x = qs[q];
    panel.innerHTML = step === 'serve' ? `<h3>Prépare la bouteille</h3><p>${shown ? `<b>${esc(L.fullName(w))}</b><br>${esc(w.places.map(L.placeName).join(' ; '))}` : 'Seule la personne qui sert regarde ce qui suit. Les autres se retournent !'}</p><div class="actions"><button class="btn" data-peek>${shown ? 'Cacher' : 'Voir la bouteille'}</button><button class="btn main" data-next>C’est servi</button></div>`
      : step === 'pass' ? `<h3>À toi, ${esc(p.name)}</h3><p>${who.length > 1 ? 'Prends le téléphone, goûte, et ne montre pas tes réponses.' : 'Goûte, puis réponds.'}</p><div class="actions"><button class="btn main" data-next>C’est parti</button></div>`
      : step === 'ask' ? `<div class="tour"><span>${esc(p.name)}, question ${q + 1} sur ${qs.length + 1}</span><i><b style="animation:none;transform:scaleX(${(q + 1) / (qs.length + 1)})"></b></i></div><h3>${x.title}</h3><div class="answers">${x.options.map((o, i) => `<button class="btn" data-a="${i}"${gone.includes(o) ? ' disabled' : ''}>${esc(o.text)}</button>`).join('')}</div><button class="pill small" data-tip${gone.length ? ' disabled' : ''}>${gone.length ? 'Indice utilisé' : 'Un indice (− 1 point)'}</button>`
      : step === 'rate' ? `<div class="tour"><span>${esc(p.name)}, dernière question</span><i><b style="animation:none"></b></i></div><h3>Et toi, tu l’aimes ?</h3><div class="answers five">${[1, 2, 3, 4, 5].map((n) => `<button class="btn" data-star="${n}" aria-label="${n} sur 5">${n}<span aria-hidden="true">★</span></button>`).join('')}</div>`
      : step === 'ready' ? `<h3>Tout le monde a répondu</h3><p>On découvre la bouteille ?</p><div class="actions"><button class="btn main" data-reveal>Enlever le sac</button></div>`
      : step === 'show' ? '<p>Et c’était…</p>'
      : `${wineCard(w, w.grapes ? `<p class="why">Cépage : ${esc(w.grapes)}</p>` : '')}<ol class="ranks podium">${rank().map((p1) => `<li><span>${esc(p1.name)}<small>${qs.map((k, i) => `<em class="${p1.said[i].got ? 'ok' : ''}">${esc(p1.said[i].text)}${p1.said[i].got ? ` +${p1.said[i].got}` : ''}</em>`).join('')}</small></span><b>${p1.points}<small> / ${max}</small></b></li>`).join('')}</ol><div class="actions"><button class="btn" data-wine="${w.id}">Voir la fiche</button><button class="btn main" data-out>Sortir de la cave</button></div>`;
    panel.classList.toggle('tall', step === 'end'); if (step === 'end') fillPhotos(panel);
  };
  panel.onclick = async (e) => {
    const b = e.target.closest('button'), s = b?.dataset; if (!b || !scene) return;
    if ('peek' in s) shown = !shown;
    else if ('next' in s) step = step === 'serve' ? 'pass' : 'ask';
    else if ('tip' in s) gone = B.hint(qs[q]);
    else if (s.a) { const o = qs[q].options[s.a], got = B.earned(o, gone.length); score[at].said.push({ text: o.text, got }); score[at].points += got; gone = []; scene.nudge(); if (++q === qs.length) step = 'rate'; }
    else if (s.star) { score[at].rating = +s.star; scene.nudge(); q = 0; step = ++at < who.length ? 'pass' : 'ready'; }
    else if ('reveal' in s) {
      step = 'show'; draw(); await scene.reveal(w); if (!d.isConnected) return; step = 'end';
      S.state.blinds.push({ at: Date.now(), wineId: w.id, label: L.fullName(w), max, players: rank().map(({ name, points, rating }) => ({ name, points, rating })) }); S.state.blinds.splice(0, S.state.blinds.length - 50); S.save();
    }
    else if ('out' in s) return openDrink(w.id, null, Math.round(score.reduce((n, x) => n + x.rating, 0) / score.length));
    else return;
    draw(); if (step === 'end') panel.scrollTop = 0;
  };
  try {
    const [{ createBlind }] = await Promise.all([import('./blind3d.js'), ready3d()]);
    if (!d.isConnected) return;
    d.scene = scene = createBlind({ root, ...look3d() }); draw();
  } catch (e) { console.warn(e); d.close(); toast('La 3D ne fonctionne pas sur cet appareil.'); }
}

/* ---------- clé Claude ---------- */
function openKey(done) {
  // Sur le site web, King Game Arena partage le même espace : on propose sa clé si elle existe.
  let other = '';
  try { other = localStorage.getItem('kga.claudeKey') || ''; } catch { /* rien */ }
  const d = sheet('Connecter Claude', `<form><p>Pour lire tes étiquettes et choisir un vin selon ton repas, l'appli utilise ton compte Anthropic. Une analyse coûte en général moins d'un centime, payé sur ce compte. Les résultats sont enregistrés : Claude n'est rappelé que si tu le demandes.</p>
    <ol><li>Ouvre <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com</a> et crée une clé.</li><li>Ajoute un peu de crédit (Billing).</li><li>Colle la clé ici.</li></ol>
    <label class="field"><span>Clé API</span><input type="password" name="key" required autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(AI.getKey() || other)}"></label>
    <p class="hint">La clé reste sur cet appareil. Elle n'est pas dans la sauvegarde exportée. Tes photos du vin partent chez Claude quand tu lances une analyse ou un recadrage (automatique pour un nouveau vin), et la liste de tes vins quand tu demandes un accord.</p>
    <button class="btn main wide">Enregistrer la clé</button></form>`);
  const f = $('form', d);
  f.key.oninput = () => f.key.setCustomValidity('');
  f.onsubmit = (e) => {
    e.preventDefault();
    const k = f.key.value.trim();
    if (!/^sk-ant-[\w-]+$/.test(k)) { f.key.setCustomValidity('Une clé Anthropic commence par « sk-ant- ».'); f.key.reportValidity(); return; }
    if (!AI.setKey(k)) return toast("La clé n'a pas pu être enregistrée.");
    d.close(); toast('Clé enregistrée'); done?.();
  };
}

/* ---------- réglages et sauvegarde ---------- */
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
const usd = (v) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: v < 0.1 ? 3 : 2 })} $`;
function openBackup() {
  const key = AI.getKey(), cost = AI.totalCost();
  const d = sheet('Réglages', `<h3>Sommelier Claude</h3>
    ${key ? `${modelSwitch()}<p class="hint" data-modelinfo>${modelInfo()}</p>
      <div class="credit"><p>Dépensé avec cet appareil : <b>${usd(cost)}</b></p><p data-left></p>
        <label class="field"><span>Mon solde Claude ($)</span><input data-credit inputmode="decimal" maxlength="10" placeholder="Ex. 5" value=""></label>
        <p class="hint">Claude ne laisse pas une appli lire ton solde. Regarde-le sur <a href="https://platform.claude.com/settings/billing" target="_blank" rel="noopener">ta page de facturation</a>, écris-le ici, et l'appli retire ce qu'elle dépense.</p></div>
      <div class="actions"><button class="btn" data-setkey>Changer la clé</button><button class="btn danger-txt" data-rmkey>Retirer la clé</button></div>`
    : `<p>Connecte Claude pour remplir tes fiches à partir d'une photo et trouver le bon vin pour ton repas.</p><button class="btn wide" data-setkey>Connecter Claude</button>`}
    <h3>Mes caves</h3>${S.state.cellars.map((c, i) => `<div class="cellar-edit"><input data-cellar-name="${esc(c.name)}" maxlength="40" aria-label="Nom de la cave" value="${esc(c.name)}">${c.shelves ? '<div class="two">' : '<p class="hint">Casier à bouteilles, sans clayette</p><div>'}${c.shelves ? `<label class="field"><small>Clayettes</small><input type="number" inputmode="numeric" min="1" max="12" data-size="shelves" data-i="${i}" value="${c.shelves}"></label>` : ''}<label class="field"><small>Bouteilles au total</small><input type="number" inputmode="numeric" min="1" max="2000" data-size="cap" data-i="${i}" value="${c.cap}"></label></div></div>`).join('')}
    <h3>Ouverture</h3><label class="check"><input type="checkbox" data-intro${introOn() ? ' checked' : ''}><span>Jouer l'animation d'entrée</span></label>
    <h3>Sauvegarde</h3><p>Ta cave est enregistrée seulement sur cet appareil. Garde une copie de temps en temps, surtout avant de changer de téléphone ou de désinstaller l'appli.</p>
    <button class="btn main wide" data-exp${S.state.wines.length ? '' : ' disabled'}>Exporter ma cave</button><p class="hint">Un fichier avec tes vins, tes photos et ton journal, à envoyer par mail ou à ranger dans ton Drive.</p>
    <label class="btn wide">Importer une sauvegarde<input type="file" hidden></label><p class="hint">La sauvegarde remplace la cave de cet appareil.</p>`);
  $('[data-intro]', d).onchange = (e) => setIntro(e.target.checked);
  $$('[data-size]', d).forEach((i) => {
    i.onchange = () => {
      const c = S.state.cellars[i.dataset.i], k = i.dataset.size, n = Math.floor(Number(i.value));
      if (!(n >= 1 && n <= Number(i.max))) { i.value = c[k]; return; }
      c[k] = n; commit(); // les vins d'une clayette supprimée repassent dans « À ranger »
    };
  });
  $$('[data-cellar-name]', d).forEach((i) => {
    i.onchange = () => {
      const old = i.dataset.cellarName, name = i.value.trim();
      if (!name) { i.value = old; return; }
      if (!L.renameCellar(S.state, old, name)) { i.value = old; return toast('Une autre cave porte déjà ce nom.'); }
      if (L.fold(ui.rack) === L.fold(old)) ui.rack = name;
      i.dataset.cellarName = name; commit();
    };
  });
  if (key) $('[data-credit]', d).onchange = (e) => {
    const v = L.parseNumber(e.target.value.replace('$', ''));
    if (e.target.value.trim() && v === null) { e.target.value = ''; return toast('Écris un montant, par exemple 5'); }
    AI.setCredit(v); showCredit();
  };
  const showCredit = () => {
    const c = AI.getCredit(), box = $('[data-left]', d); if (!box) return;
    box.innerHTML = c ? `<strong>${usd(Math.max(0, c.left))}</strong> restants environ, soit ${Math.max(0, Math.floor(c.left / AI.estimate(AI.getMode()))).toLocaleString('fr-FR')} photos avec ce modèle.<div class="fill"><i style="width:${Math.max(0, Math.min(100, 100 * c.left / (c.amount || 1)))}%"></i></div><small>Depuis le solde noté le ${dayFr(c.at)}. Ne compte pas ce que tu dépenses avec d'autres applis.</small>` : '';
  };
  showCredit(); d.addEventListener('model', showCredit);
  $('[data-setkey]', d).onclick = () => { d.close(); openKey(); };
  if (key) $('[data-rmkey]', d).onclick = () => { AI.setKey(''); d.close(); toast('Clé retirée de cet appareil'); };
  $('[data-exp]', d).onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try { await doExport(); } catch { toast("L'export n'a pas fonctionné. Réessaie."); }
    b.disabled = false;
  };
  $('input[type=file]', d).onchange = async (e) => {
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
  else if (s.drink) openDrink(s.drink, e.target.closest('.c3d')?.place);
  else if (s.stock) openStock(s.stock);
  else if (s.edit) openEdit(s.edit);
  else if (s.find) { closeAll(); open3d(s.find); }
  else if (s.hold) openHold(s.hold);
  else if (s.rehold && !b.closest('.cal-sheet')) openHold(s.of, { edit: s.rehold });
  else if (s.unhold) { const w = wineById(s.of), old = w.holds; L.dropHold(w, s.unhold); closeAll(); commit(); openWine(w.id); toast('Réservation libérée', 'Annuler', () => { w.holds = old; closeAll(); commit(); }); }
  else if ('calendar' in s) openCalendar();
  else if ('blind' in s) openBlind();
  else if ('resto' in s) openMenu();
  else if ('tastes' in s) openTastes();
  else if ('open3d' in s) open3d();
  else if ('openmap' in s) openMap();
  else if ('surprise' in s) openSurprise();
  else if (s.reask) openEdit(s.reask, true);
  else if (s.meal) openMeal(s.meal);
  else if ('cellar' in s) { ui.rack = s.cellar; render(); }
  else if (s.kind) { Object.assign(ui, { color: s.kind, rack: '', q: '', region: '', stock: 'in' }); go('cave'); }
  else if (s.log) openLog(s.log);
  else if (s.chip) { ui.color = ui.color === s.chip ? '' : s.chip; $$('[data-chip]').forEach((c) => c.setAttribute('aria-pressed', c.dataset.chip === ui.color)); renderResults(); }
  else if ('reset' in s) { ui.q = ui.color = ui.region = ui.rack = ''; render(); }
  else if (s.gran) { Object.assign(ui, { gran: s.gran, back: 0, sel: -1 }); press('gran', s.gran); drawDash(); }
  else if (s.evo) { ui.evo = s.evo; press('evo', s.evo); drawDash(); }
  else if (s.page) { ui.back = Math.max(0, ui.back + Number(s.page)); ui.sel = -1; drawDash(); }
  else if ('reprice' in s) reprice(b);
  else if ('more' in s) { ui.histMax += 50; render(); }
  else if (s.delete) {
    const w = wineById(s.delete), n = L.qty(w);
    if (!(await ask('Supprimer cette fiche ?', `${L.fullName(w)}${n ? ` et ses ${bottles(n)}` : ''} : la fiche et la photo seront effacées. Les lignes du journal restent.`, 'Supprimer'))) return;
    S.state.wines.splice(S.state.wines.indexOf(w), 1);
    closeAll(); S.deletePhoto(w.id); commit(); toast('Fiche supprimée');
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'meal') return;
  e.preventDefault();
  const m = e.target.meal.value.trim();
  if (m) openMeal(m);
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { ui.q = e.target.value; renderResults(); } });
document.addEventListener('change', (e) => { const k = e.target.dataset?.filter; if (k) { ui[k] = e.target.value; renderResults(); } });

// Bouton retour d'Android : ferme la fenêtre du dessus, puis revient aux vins, puis quitte.
S.plugin('App')?.addListener('backButton', () => {
  if ($('#intro')) return $('#intro').click();
  const d = $$('dialog').at(-1);
  if (d) d.tryClose(); else if (ui.tab !== 'cave') go('cave'); else S.plugin('App').exitApp();
});

await S.load();
render();
{ const n = S.state.wines.reduce((a, w) => a + L.qty(w), 0); introText(n ? `${bottles(n)} en cave` : 'Bienvenue'); }
if ('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('sw.js').catch(() => {});
