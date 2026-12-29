// Le calendrier : un mois à la fois, les fêtes marquées, une pastille par vin réservé.
import { today, feasts, monthGrid } from './logic.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DAYS = [['L', 'lundi'], ['M', 'mardi'], ['M', 'mercredi'], ['J', 'jeudi'], ['V', 'vendredi'], ['S', 'samedi'], ['D', 'dimanche']];
const long = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// marks : date → [{ color, label }]. past : le passé reste consultable.
export function calendar(box, { value = '', min = '', max = '', marks = new Map(), onPick = () => {} } = {}) {
  let sel = value, [y, m] = (value || (min > today() ? min : max && max < today() ? max : today())).split('-').map(Number);
  const draw = (focus) => {
    const first = `${y}-${String(m).padStart(2, '0')}`, party = new Map(feasts(y).map((f) => [f.date, f.name])), title = new Date(y, m - 1, 1, 12).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const here = [...party].filter(([d]) => d.startsWith(first)), nav = (n, label, d, off) => `<button type="button" class="icon-btn" data-go-month="${n}" aria-label="${label}"${off ? ' disabled' : ''}>${icon(d)}</button>`;
    const before = min && first <= min.slice(0, 7), after = max && first >= max.slice(0, 7);
    box.innerHTML = `<div class="cal-top">${nav(-12, 'Année précédente', 'M12 5l-7 7 7 7M19 5l-7 7 7 7', min && y <= +min.slice(0, 4))}${nav(-1, 'Mois précédent', 'M15 5l-7 7 7 7', before)}<strong aria-live="polite">${title}</strong>${nav(1, 'Mois suivant', 'M9 5l7 7-7 7', after)}${nav(12, 'Année suivante', 'M5 5l7 7-7 7M12 5l7 7-7 7', max && y >= +max.slice(0, 4))}</div>
      <div class="cal-grid">${DAYS.map(([s, l]) => `<abbr title="${l}">${s}</abbr>`).join('')}${monthGrid(y, m).map((d) => {
        if (!d) return '<span></span>';
        const on = marks.get(d) || [], f = party.get(d), off = (min && d < min) || (max && d > max);
        return `<button type="button" data-day="${d}" aria-pressed="${d === sel}"${d === today() ? ' aria-current="date"' : ''}${off ? ' disabled' : ''}${f ? ' data-feast' : ''} aria-label="${esc([long(d), f, on.length ? `réservé : ${on.map((x) => x.label).join(', ')}` : ''].filter(Boolean).join(', '))}">${+d.slice(8)}<span>${on.slice(0, 3).map((x) => `<i data-color="${x.color}"></i>`).join('')}</span></button>`;
      }).join('')}</div>${here.length ? `<p class="cal-feasts">${here.map(([d, n]) => `<span><b>${+d.slice(8)}</b> ${esc(n)}</span>`).join('')}</p>` : ''}`;
    if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
  };
  box.classList.add('cal');
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.goMonth) { const t = new Date(y, m - 1 + +b.dataset.goMonth, 1, 12); y = t.getFullYear(); m = t.getMonth() + 1; const a = `${y}-${String(m).padStart(2, '0')}`; if (min && a < min.slice(0, 7)) [y, m] = min.split('-').map(Number); if (max && a > max.slice(0, 7)) [y, m] = max.split('-').map(Number); draw(`[data-go-month="${b.dataset.goMonth}"]`); }
    else if (b.dataset.day) { sel = b.dataset.day; draw(`[data-day="${sel}"]`); onPick(sel); }
  };
  // les flèches du clavier passent d'un jour à l'autre
  box.onkeydown = (e) => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], d = e.target.dataset?.day; if (!n || !d) return; e.preventDefault(); const t = new Date(d + 'T12:00'); t.setDate(t.getDate() + n); const to = today(t); if ((min && to < min) || (max && to > max)) return; [y, m] = to.split('-').map(Number); draw(`[data-day="${to}"]`); };
  draw();
  return { set(d) { sel = d; if (d) [y, m] = d.split('-').map(Number); draw(); }, get value() { return sel; } };
}
