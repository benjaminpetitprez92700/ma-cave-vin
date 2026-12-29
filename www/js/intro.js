// L'entrée : un film court (vin servi à la bougie), le titre, puis une vague de vin qui se retire sur l'appli.
// Elle ne bloque jamais : on la passe d'un toucher, et le moindre souci (vidéo refusée, trop lente…) mène droit à l'appli.
const KEY = 'macave.intro';
export const introOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setIntro = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* réglage non gardé */ } };

const root = document.getElementById('intro'), sub = root?.querySelector('p'), app = [...document.querySelectorAll('.top, #main, .tabs')];
let leaving = false, timer = 0;
export const introText = (t) => { if (sub) sub.textContent = t; };

function end() { root.remove(); app.forEach((e) => { e.inert = false; }); }

function wave() {
  if (leaving) return; leaving = true; clearTimeout(timer);
  const c = root.querySelector('canvas'), g = c.getContext('2d'), k = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  c.width = W * k; c.height = H * k; g.scale(k, k);
  const UP = 780, DOWN = 900, amp = Math.min(46, H * 0.055), ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  // trois nappes : du rubis clair au grenat profond ; chacune a son retard et sa houle
  const layers = [['#a3213f', '#5c0c22', 0, 1.15], ['#7d1430', '#3f0817', 0.045, 0.9], ['#560b20', '#2a0510', 0.09, 0.75]];
  let t0 = 0, open = false;
  const step = (now) => {
    t0 ||= now; const t = now - t0;
    g.clearRect(0, 0, W, H);
    const down = t > UP + 90;
    if (t >= UP && !open) { open = true; root.classList.add('open'); }
    for (const [a, b, late, size] of layers) {
      const p = down ? ease(Math.min(1, Math.max(0, (t - UP - 90) / DOWN - (0.14 - late)) / 0.86)) : 1 - ease(Math.min(1, Math.max(0, t / UP - late) / 0.86));
      const y0 = -amp * 1.8 + p * (H + amp * 3.4), A = amp * size * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, p * 1.02)));
      const y = (x) => y0 + A * Math.sin(x / W * 5.2 + t / 210 + late * 20) + A * 0.42 * Math.sin(x / W * 11 - t / 150 + late * 9);
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, y(x)); g.lineTo(W, H); g.closePath();
      const f = g.createLinearGradient(0, y0 - A, 0, y0 + H * 0.7); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fill();
      g.beginPath(); for (let x = 0; x <= W + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, y(x) + 1);
      const s = g.createLinearGradient(0, 0, W, 0); s.addColorStop(0, 'rgba(255,190,170,.05)'); s.addColorStop(0.35 + late, 'rgba(255,214,190,.75)'); s.addColorStop(1, 'rgba(255,190,170,.08)'); g.strokeStyle = s; g.lineWidth = 2; g.stroke();
    }
    if (t < UP + DOWN + 90) requestAnimationFrame(step); else end();
  };
  requestAnimationFrame(step);
}

async function play() {
  const v = root.querySelector('video');
  app.forEach((e) => { e.inert = true; });
  root.addEventListener('click', wave); addEventListener('keydown', wave, { once: true });
  timer = setTimeout(wave, 4000); // si la vidéo n'a pas démarré d'ici là, on entre
  document.addEventListener('visibilitychange', () => { if (document.hidden && root.isConnected) end(); }, { once: true });
  try {
    // chargée d'un bloc : l'iPhone refuse sinon une vidéo servie depuis la mémoire hors ligne
    v.src = URL.createObjectURL(await (await fetch('img/intro.mp4')).blob());
    await v.play();
    if (leaving) return;
    clearTimeout(timer); timer = setTimeout(wave, 13000);
    root.classList.add('on');
    v.addEventListener('timeupdate', () => { if (v.duration - v.currentTime < 0.75) wave(); });
    v.addEventListener('ended', wave);
  } catch { wave(); }
}
if (root) { if (introOn() && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(); else end(); }
