// Graphiques du dashboard : colonnes et courbes en SVG, à toucher, à survoler ou au clavier. Aucun texte n'est inséré en HTML.
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); parent?.append(e); return e; };
const h = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };

function ticks(lo, hi, whole) {
  const raw = Math.max(hi - lo, whole ? 2 : 1) / 3, p = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw); if (whole) step = Math.max(1, Math.round(step));
  const out = []; for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Math.round(v * 100) / 100);
  if (out.length < 2) out.push(step);
  return out;
}
const tip = (v) => (Math.abs(v) >= 10000 ? `${(v / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k` : v.toLocaleString('fr-FR'));

// o : { kind: 'bars' | 'line', name, titles, labels, series: [{ name, color, values, down, area }], fmt, whole, sel, onPick }
export function chart(root, o) {
  root.replaceChildren(); root.classList.add('chart');
  if (o.series.length > 1) {
    const lg = h('ul', 'legend', null, root);
    for (const q of o.series) { const li = h('li', o.kind, null, lg); h('i', '', null, li).style.background = q.color; li.append(q.name); }
  }
  const box = h('div', 'plot', null, root), W = Math.max(260, box.clientWidth), H = 200, B = 24, TOP = 12;
  const n = o.labels.length, all = o.series.flatMap((q) => q.values.map((v) => (q.down ? -v : v)));
  const line = o.kind === 'line', tk = ticks(Math.min(0, ...all), Math.max(0, ...all), o.whole), lo = tk[0], hi = tk.at(-1);
  const text = (v) => tip(Math.abs(v)), L = Math.max(...tk.map((v) => text(v).length)) * 7.2 + 10, pw = W - L - 10, band = pw / n;
  const y = (v) => TOP + (H - TOP - B) * (1 - (v - lo) / (hi - lo)), x = (i) => L + band * (i + 0.5);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, height: H, width: W, tabindex: 0, role: 'group', 'aria-label': `${o.name}. Flèches gauche et droite pour parcourir.` }, box);
  for (const v of tk) { s('line', { x1: L, x2: W - 4, y1: y(v), y2: y(v), class: v === 0 ? 'zero' : 'grid' }, svg); s('text', { x: L - 8, y: y(v) + 4, class: 'tick end' }, svg).textContent = text(v); }
  const every = Math.ceil((Math.max(...o.labels.map((l) => l.length)) * 7 + 8) / band);
  const cols = o.labels.map((l, i) => {
    const g = s('g', { class: 'col' }, svg); s('rect', { x: L + band * i + 1, y: TOP - 6, width: band - 2, height: H - B - TOP + 8, rx: 6, class: 'hit' }, g);
    if ((n - 1 - i) % every === 0) s('text', { x: x(i), y: H - 6, class: 'tick mid' }, g).textContent = l;
    return g;
  });
  if (line) {
    for (const q of o.series) {
      const d = q.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
      if (q.area) s('path', { d: `${d}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z`, fill: q.color, class: 'area' }, svg);
      s('path', { d, stroke: q.color, class: 'line', pathLength: 1 }, svg);
      s('circle', { cx: x(n - 1), cy: y(q.values.at(-1)), r: 4.5, fill: q.color, class: 'dot' }, svg);
    }
  } else {
    const up = o.series.filter((q) => !q.down), side = up.length > 1, w = Math.min(24, side ? (band * 0.78 - 2) / 2 : band * 0.62);
    o.series.forEach((q) => q.values.forEach((v, i) => {
      if (!v) return;
      const x0 = side ? x(i) + (up.indexOf(q) ? 1 : -w - 1) : x(i) - w / 2, y0 = y(0), hgt = Math.max(2, Math.abs(y(v) - y(0))), r = Math.min(4, hgt, w / 2), k = q.down ? 1 : -1;
      s('path', { d: `M${x0} ${y0}v${k * (hgt - r)}q0 ${k * r} ${r} ${k * r}h${w - 2 * r}q${r} 0 ${r} ${-k * r}v${-k * (hgt - r)}z`, fill: q.color, class: 'bar', style: `transform-origin:0 ${y0}px;animation-delay:${i * 22}ms` }, cols[i]);
    }));
  }
  const cross = line && s('line', { y1: TOP - 6, y2: H - B, class: 'cross' }, svg);
  const marks = line ? o.series.map((q) => s('circle', { r: 4.5, fill: q.color, class: 'dot follow' }, svg)) : [];
  const bubble = h('div', 'bubble', null, box); bubble.hidden = true; bubble.setAttribute('role', 'status');
  let hot = -1;
  const show = (i) => {
    if (i === hot) return; hot = i;
    cols.forEach((c, k) => c.classList.toggle('hot', k === i));
    bubble.hidden = i < 0; if (line) { cross.style.opacity = i < 0 ? 0 : 1; marks.forEach((m) => { m.style.opacity = i < 0 ? 0 : 1; }); }
    if (i < 0) return;
    bubble.replaceChildren(); h('b', '', o.titles[i], bubble);
    for (const q of o.series) { const p = h('p', '', null, bubble); h('i', '', null, p).style.background = q.color; h('strong', '', o.fmt(q.values[i]), p); p.append(` ${q.name}`); }
    if (line) { cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); marks.forEach((m, k) => { m.setAttribute('cx', x(i)); m.setAttribute('cy', y(o.series[k].values[i])); }); }
    const bw = bubble.offsetWidth; bubble.style.left = `${x(i) + bw + 14 < W ? x(i) + Math.max(10, band / 2) : Math.max(0, x(i) - bw - Math.max(10, band / 2))}px`;
  };
  const select = (i) => cols.forEach((c, k) => c.classList.toggle('sel', k === i));
  const find = (e) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor((((e.clientX - r.left) * W) / r.width - L) / band))); };
  svg.addEventListener('pointermove', (e) => show(find(e)));
  svg.addEventListener('pointerdown', (e) => { svg.classList.add('touched'); show(find(e)); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(-1); });
  svg.addEventListener('blur', () => show(-1));
  svg.addEventListener('click', (e) => o.onPick?.(find(e)));
  svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) show(o.sel ?? n - 1); });
  svg.addEventListener('keydown', (e) => {
    svg.classList.remove('touched');
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); show(Math.max(0, Math.min(n - 1, (hot < 0 ? n - 1 : hot) + d))); }
    if ((e.key === 'Enter' || e.key === ' ') && hot >= 0) { e.preventDefault(); o.onPick?.(hot); }
  });
  const det = h('details', 'numbers', null, root); h('summary', '', 'Voir les chiffres', det);
  const table = h('table', '', null, det), hr = h('tr', '', null, h('thead', '', null, table)); h('th', '', 'Période', hr); o.series.forEach((q) => h('th', '', q.name, hr));
  const tb = h('tbody', '', null, table); o.titles.forEach((t, i) => { const tr = h('tr', '', null, tb); h('td', '', t, tr); o.series.forEach((q) => h('td', '', o.fmt(q.values[i]), tr)); });
  select(o.sel ?? -1);
  return { select, hide: () => show(-1) };
}

// Fait défiler un nombre jusqu'à sa valeur.
export function countUp(el, to, fmt, still) {
  const from = Number(el.dataset.v) || 0; el.dataset.v = to;
  if (still || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), run = (++el._run || (el._run = 1));
  const step = (t) => { if (el._run !== run) return; const k = Math.min(1, (t - t0) / 600); el.textContent = fmt(k === 1 ? to : from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
