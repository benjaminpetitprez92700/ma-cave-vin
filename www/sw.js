// Mode hors-ligne pour la version navigateur (l'appli native embarque déjà ses fichiers).
const CACHE = 'macave-v13';
const FILES = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/logic.js', 'js/blind.js', 'js/blind3d.js', 'js/calendar.js', 'js/store.js', 'js/ai.js', 'js/dash.js', 'js/charts.js', 'js/taste.js', 'js/geo.js', 'js/france.js', 'js/stage3d.js', 'js/map3d.js', 'js/surprise3d.js', 'img/france.webp', 'img/relief.webp', 'img/map.jpg', 'img/bottles/v-rouge-bordeaux.webp', 'img/bottles/v-rouge-bourgogne.webp', 'img/bottles/v-blanc-bordeaux.webp', 'img/bottles/v-blanc-bourgogne.webp', 'img/bottles/v-blanc-flute.webp', 'img/bottles/v-rose-bordeaux.webp', 'img/bottles/v-bulles-champenoise.webp', 'img/bottles/v-moelleux-bordeaux.webp', 'img/bottles/v-autre-bourgogne.webp', 'img/bottles/rouge-bordeaux.webp', 'img/bottles/rouge-bourgogne.webp', 'img/bottles/blanc-bordeaux.webp', 'img/bottles/blanc-bourgogne.webp', 'img/bottles/blanc-flute.webp', 'img/bottles/rose-bordeaux.webp', 'img/bottles/bulles-champenoise.webp', 'img/bottles/moelleux-bordeaux.webp', 'img/bottles/autre-bourgogne.webp', 'img/intro.jpg', 'img/intro.mp4', 'img/env.webp', 'img/wood.webp', 'img/wood-r.webp', 'js/intro.js', 'js/cave3d.js', 'vendor/three.module.min.js', 'img/cave.jpg', 'img/rouge.webp', 'img/blanc.webp', 'img/rose.webp', 'img/bulles.webp', 'img/moelleux.webp', 'img/autre.webp', 'vendor/anthropic-sdk.js', 'icon-192.png', 'icon-512.png', 'icon-mask.png',
  'manifest.webmanifest', 'fonts/young-serif-latin-400-normal.woff2'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('macave-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method === 'GET') e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
