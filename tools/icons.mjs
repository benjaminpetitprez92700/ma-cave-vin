// Refait toutes les icônes et écrans de démarrage à partir de www/icon.svg (demande Playwright).
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync('www/icon.svg', 'utf8'), art = svg.replace(/<rect[^>]*\/>/, '');
const b = await chromium.launch(), p = await b.newPage();
async function shot(path, w, h, { size = Math.min(w, h), src = svg, bg = 'transparent', radius = 0 } = {}) {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<style>body{margin:0;background:${bg};display:grid;place-items:center;height:100vh}svg{width:${size}px;height:${size}px;border-radius:${radius}}</style>${src}`);
  await p.screenshot({ path, omitBackground: bg === 'transparent' });
}
const C = '#3b0f1f', res = 'android/app/src/main/res/';
await shot('www/icon-192.png', 192, 192, { bg: C });
await shot('www/icon-512.png', 512, 512, { bg: C });
await shot('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, { bg: C });
for (const [d, s] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  await shot(`${res}mipmap-${d}/ic_launcher.png`, s, s, { radius: '20%' });
  await shot(`${res}mipmap-${d}/ic_launcher_round.png`, s, s, { radius: '50%' });
  await shot(`${res}mipmap-${d}/ic_launcher_foreground.png`, s * 2.25, s * 2.25, { size: s * 1.7, src: art });
}
for (const d of readdirSync(res)) {
  const f = `${res}${d}/splash.png`;
  if (!existsSync(f)) continue;
  const x = readFileSync(f), w = x.readUInt32BE(16), h = x.readUInt32BE(20);
  await shot(f, w, h, { size: Math.min(w, h) * 0.4, src: art, bg: C });
}
for (const n of ['', '-1', '-2']) await shot(`ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`, 2732, 2732, { size: 800, src: art, bg: C });
await b.close();
