# Film d'intro et icône

Unités : cm pour le liquide, m pour Blender. Dossiers `assets/` (Poly Haven, CC0) à retélécharger.

1. `sdf.py`, puis `mpm .12 110 .6 m2 1.5` (`mpm.cpp`) : simulation du vin, 110 images.
2. `surf.py m2 .12 1 110` : surface du liquide ; `render.py m2 1-110 75 28 film` : rendu (environ 1 min par image).
3. `neck.py .12 1 84 1` : le vin dans le goulot, relié au filet (`m3`) ; `PATCH=1 render.py m3 1-84 75 96 patch` : ne recalcule que la zone du goulot.
4. `stab.py 1 110` : colle ces zones et calme le grain du fond ; `slow.py 1 168` : passe à 168 images (7 s).
5. ffmpeg, x264 crf 19, une seule image clé (`-g 200`) pour que le fond sombre ne scintille pas.
6. `musique.py sortie.wav` : la musique (originale, calculée note par note), puis ffmpeg en mp3 128k vers `www/img/intro.mp3`.

Icône : `IX=.012 IZ=.1555 IH=.385 icon.py m3 46 100 72 sortie c`, retouche des couleurs, puis `node tools/icons.mjs`.
