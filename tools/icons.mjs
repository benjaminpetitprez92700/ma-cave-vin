// Refait toutes les icônes et écrans de démarrage à partir de tools/icon.jpg (demande Playwright).
// L'image couvre les 108 dp d'une icône Android ; les deux tiers du centre sont ce qu'on voit.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const img = `data:image/jpeg;base64,${readFileSync('tools/icon.jpg').toString('base64')}`;
const b = await chromium.launch(), p = await b.newPage();
async function shot(path, w, h, { size = w, zoom = 1.5, bg = 'transparent', radius = '0', mask = 'none' } = {}) {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<style>body{margin:0;background:${bg};display:grid;place-items:center;height:100vh}div{width:${size}px;height:${size}px;border-radius:${radius};background:url(${img}) center / ${zoom * 100}%;-webkit-mask:${mask}}</style><div></div>`);
  await p.screenshot({ path, omitBackground: bg === 'transparent' });
}
const C = '#0d0504', soft = 'radial-gradient(closest-side,#000 55%,transparent)', res = 'android/app/src/main/res/';
await shot('www/icon-192.png', 192, 192, { bg: C });
await shot('www/icon-512.png', 512, 512, { bg: C });
await shot('www/icon-mask.png', 512, 512, { bg: C, zoom: 1.2 });
await shot('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, { bg: C });
for (const [d, s] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  await shot(`${res}mipmap-${d}/ic_launcher.png`, s, s, { radius: '20%' });
  await shot(`${res}mipmap-${d}/ic_launcher_round.png`, s, s, { radius: '50%' });
  await shot(`${res}mipmap-${d}/ic_launcher_background.png`, s * 2.25, s * 2.25, { bg: C, zoom: 1 });
}
for (const d of readdirSync(res)) {
  const f = `${res}${d}/splash.png`;
  if (!existsSync(f)) continue;
  const x = readFileSync(f), w = x.readUInt32BE(16), h = x.readUInt32BE(20);
  await shot(f, w, h, { size: Math.min(w, h) * 0.8, bg: C, mask: soft });
}
for (const n of ['', '-1', '-2']) await shot(`ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`, 2732, 2732, { size: 1100, bg: C, mask: soft });
await b.close();
