# Consignes pour Claude — Ma Cave à Vin

## Règles de travail

- **Toujours répondre en français**, simplement (Benjamin écrit souvent vite depuis son téléphone : comprendre l'intention).
- À la fin de chaque tâche : **commit + push**, attendre la fin des builds, puis donner les deux liens :
  - Web : https://benjaminpetitprez92700.github.io/ma-cave-vin/
  - APK : `https://github.com/benjaminpetitprez92700/ma-cave-vin/releases/download/build-N/MaCaveAVin.apk`
    (N = numéro du run « Appli Android (APK) » ; les releases `ios-N` sont celles de l'iPhone).
- **Ne jamais commiter de secret.** Exception voulue : `android/app/macavevin.keystore`, pour que chaque APK s'installe
  par-dessus la précédente. En changer obligerait à désinstaller l'appli, donc à perdre la cave non exportée.
- Tester dans un vrai navigateur (Playwright, `www/` servi par `python3 -m http.server`, `serviceWorkers: 'block'`) avant de publier.
- À chaque modification de `www/`, **incrémenter `CACHE` dans `www/sw.js`** et tenir sa liste `FILES` à jour.
- Ne jamais casser la lecture des caves existantes : tout nouveau champ passe par `cleanWine` / `cleanState`.

## Technique

- JavaScript « vanilla » (modules ES, sans étape de build) dans `www/`, emballé avec Capacitor 7 (`android/`, `ios/`).
- `www/js/logic.js` : règles, sans interface, testées par `tools/logic.test.mjs` (`npm run verify`, lancé par le build Android).
- `www/js/store.js` : cave dans `localStorage` + Capacitor Preferences (`macave.save.v1`), photos dans IndexedDB, export/import.
- `www/js/app.js` : pages et fenêtres. Tout texte saisi ou importé passe par `esc()`.
- Icônes et écrans de démarrage : modifier `www/icon.svg`, puis `node tools/icons.mjs`.
- `pages.yml` ne publie que la branche `main`.
