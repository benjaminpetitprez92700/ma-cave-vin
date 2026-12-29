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
- Icônes et écrans de démarrage : `tools/icon.jpg` (bouteille et verre, rendu Blender, sans texte ni arche : choix de Benjamin), puis `node tools/icons.mjs`.
- `pages.yml` ne publie que la branche `main`.
- `www/js/ai.js` : reconnaissance d'une bouteille par Claude (photo → fiche). Benjamin veut le modèle le moins cher : `claude-haiku-5-5`
  par défaut (sans `fallbacks`, non disponible), `claude-sonnet-5-6` en option « Plus précis » (avec `fallbacks: 'default'`). Sorties structurées. SDK vendorisé : `www/vendor/anthropic-sdk.js`. La clé de l'utilisateur reste dans
  `localStorage` (`macave.claudeKey`), jamais dans le code ni dans l'export. L'IA n'écrase jamais un champ tapé à la main.
- Emplacement : `places[].shelf` = clayette, `places[].rack` = cave (« Cave cuisine », « Cave salle », liste dans `state.cellars`). `AI.pair` propose des vins de la cave selon le repas.
- Tout ce que l'IA trouve est enregistré (`wine.ai`, `priceLow/priceHigh`, `state.meals`) : ne jamais rappeler Claude sans action de l'utilisateur.
- Cave virtuelle : `www/js/cave3d.js` (Three.js r170 vendorisé, chargé seulement quand on l'ouvre). Bouteilles, armoires et étiquettes sont fabriquées
  par le code ; `open3d()` dans `app.js` prépare les données et affiche le panneau du bas. Il faut WebGL ; sinon la liste des clayettes suffit.
- Images de `www/img/` : bouteilles rendues avec Blender, fond de cave tiré d'un HDRI Poly Haven (licence CC0).
- **Trois endroits fixes**, jamais « non précisé » : Cave cuisine (4 clayettes, 200 bouteilles), Cave salle (2 clayettes, 20) et Garage (casier sans
  clayette : `shelves: 0`, 60 par défaut). Tailles et températures modifiables dans les réglages. `cleanState()` envoie dans la cave cuisine toute bouteille sans cave connue ;
  sans clayette, elle s'affiche dans « À ranger ».
- L'IA ne remplace jamais en douce ce que l'utilisateur a tapé : elle propose, il accepte ou garde le sien (`propose()` dans `app.js`).
- Dashboard : calculs dans `www/js/dash.js` (testés), graphiques SVG dans `www/js/charts.js`, assemblage par `drawDash()`. Chaque mouvement garde `paid` et `value` ;
  chaque vin garde ses relevés de valeur (`quotes`), ce qui permet la courbe et les gains.
- Le solde du compte Claude n'est pas lisible avec une clé API : l'utilisateur le recopie, l'appli en retire ses dépenses (`getCredit()`).
- 3D : `www/js/stage3d.js` est la boîte à outils commune (bouteilles, étiquettes, reflets, bois, scène) de `cave3d.js`, `map3d.js` (carte de mes vins)
  et `surprise3d.js` (« Surprends-moi »). Appeler `prepare()` avant pour charger les images. Reflets et bois : Poly Haven (CC0).
- Carte : `geo.js` retrouve le vignoble d'un vin, `france.js` est généré (contours IGN Admin Express, Licence ouverte ; fleuves Natural Earth ; relief
  tuiles Terrarium/AWS). Les vignobles suivent les départements : c'est approximatif.
- Goûts : `www/js/taste.js` (testé) calcule le profil et le score « x % pour toi » avec les étoiles, les avis rapides (`history[].tags`) et les commentaires ;
  `state.tastes` = ses mots à lui. Rien n'est envoyé à Claude, sauf `summary()` pour un repas ou la carte d'un restaurant (`AI.menu`, conseils gardés dans `state.menus`).
- Réservations : `wine.holds`. Une bouteille réservée ne sort jamais dans « Surprends-moi » ni dans les conseils (`L.free`), et la sortir demande confirmation.
- Formats : `wine.size` en cl, une fiche par format (75 par défaut).
- `cellar.find(id)` (cave3d.js) ouvre la bonne clayette et allume la bouteille cherchée.
- Intro : `www/js/intro.js` joue `img/intro.mp4` (rendu Blender, 7 s, sources et ordre des étapes dans `tools/intro/`) puis une vague de vin. Musique originale `img/intro.mp3` (`tools/intro/musique.py`), réglable à part ; un navigateur peut la bloquer, le film continue en silence. Un toucher la passe, un souci mène droit à l'appli, réglage pour la couper.
- Bouteilles : quatre formes (`L.bottleKind` : bordeaux, bourgogne, flûte, champenoise) habillées d'un rendu photo (`www/img/bottles/`, `v-*` = vignettes de la liste),
  lu dans l'espace de l'œil par `skin()` de `stage3d.js`. Pour les refaire : `tools/bouteilles/` (Blender `bpy`) : `shapes.py`, `bott.py <dossier> 300 60`, `skin.py <dossier> www/img/bottles`.
  Une bouteille réservée a une capsule violette partout dans la cave (`layout()` donne `held`).
- Dates : `dateField()` (jour, mois, année tapés, l'année seule suffit pour une réservation) ; le calendrier `www/js/calendar.js` n'est qu'une aide derrière un bouton.
  Benjamin ne veut pas de calendrier dans le dashboard : une liste à lire de toutes les bouteilles déjà réservées, chacune avec sa date et sa raison (`holdPanel`).
- À l'aveugle : questions et points dans `www/js/blind.js` (testé), scène `blind3d.js`, parties gardées dans `state.blinds`.
- Tour de la carte : `tour()` de `map3d.js` lève jusqu'à trois bouteilles par vignoble, résumé affiché par `brief()`.
- Photos : jusqu'à 8 par vin (`S.setShots` / `S.getShots`), une favorite sert d'affiche (seule lue par les listes). `S.crop` recadre, redresse et équilibre la lumière ;
  l'analyse d'une bouteille repère aussi l'étiquette (`AI.labelBox`, coordonnées en pixels de la photo envoyée) et le recadrage est toujours proposé, jamais imposé.
- Recto et verso : l'analyse et « Recadrer » cadrent l'étiquette de devant et celle du dos (`label_*`, `back_*`). Chaque photo recadrée a `side` (`recto`, `verso`, `non`) ;
  `S.getLabel(id)` donne les deux, collées sur la bouteille 3D par `realLabels()` de `stage3d.js`. Sans photo, l'étiquette dessinée reste.
- Vie du millésime : `vintage.js` (météo réelle NOAA dans `climat.js`, généré par `tools/climat.py` ; faits marquants dans `annees.js`). Hors ligne, aucun appel à Claude.
- Roue des arômes : `aroma.js`, arômes gardés dans `history[].aromas`, repris dans « Mes goûts ».
- Mur des souvenirs : `wall3d.js`, bouteilles vides `img/bottles/e-*.webp` (`VIDE=1` dans `tools/bouteilles/`), photo du moment sous `h/<id du mouvement>`.
- Organiser ma cave : `organize.js` (testé, sans IA) propose une clayette à chaque bouteille selon quatre façons de ranger ; rien ne bouge avant « Fait » (`applyMove`, annulable).
  Réglages d'une cave par `L.setCellar` : `caps` (places par clayette, `cap` = total), `temp` (température unique) ou `temps` (une par clayette). La clayette 1 est en haut.
