# 0034. La boîte de l'étagère devient la jaquette de la fiche (une seule jaquette à l'écran)

- **Date :** 16/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac (demande), Claude (réalisation)

## Contexte

En ouvrant la grande fiche d'un jeu (bouton **Infos** de l'avant-lancement, View sur le carrousel), on voyait **deux
jaquettes** en même temps pendant presque une seconde : la boîte 3D de l'étagère (qui restait là, ou glissait vers
le centre) à travers le verre flou de la fiche, et la jaquette de la fiche qui montait à sa place. Isaac l'a vu dans
une vidéo envoyée par Claude : « il y a la jaquette qui bouge, mais en fait il y a une copie de la jaquette qui
apparaît en même temps ». Il veut une rigueur « comme chez Apple » sur chaque animation.

Difficulté : la boîte est dessinée en 3D (WebGL, avec la lumière de la lave et sa lueur), la jaquette de la fiche
est un élément de la page. Ce ne sont pas les mêmes images, et la boîte est vue un peu tournée (en perspective).

## Décision

La boîte **devient** la jaquette de la fiche, comme un « élément partagé » d'Apple :

1. Dans la même image : la boîte est cachée sur l'étagère (`ShelfScene.setHandoffHidden`), et sa **photo exacte**
   prend sa place (une photo du canvas : lueur et lumière comprises). Rien ne change à l'écran.
2. Sous la photo, une copie de la jaquette de la fiche, **déformée pour avoir exactement la perspective de la
   boîte** (`quadWarp.ts`, une homographie en `matrix3d`) : les deux images sont l'une sur l'autre au trait près.
3. Pendant le vol (un ressort sans rebond, ~0,75 s), la photo s'efface et la copie s'aplatit jusqu'à la place de la
   jaquette de la fiche, où la vraie jaquette prend le relais dans la même image.
4. Fermeture : le même chemin à l'envers ; la photo de la boîte est reprise à chaque image (la boîte flotte), et la
   boîte réapparaît dans la même image que la photo s'en va.

Avec l'avant-lancement : **Infos** ouvre la fiche PAR-DESSUS lui (ses infos s'effacent), **B** referme la fiche et la
jaquette retourne sur la boîte, toujours à sa place d'avant-lancement. « Jouer » dans la fiche la referme (la
jaquette retourne sur la boîte, qui part vers l'écran de chargement).

## Alternatives écartées

- **La jaquette qui monte à sa place, la boîte qui reste** (avant) : deux jaquettes à l'écran.
- **Une copie à plat qui vole de la boîte à la fiche, en fondu** (premier essai de ce passage, filmé) : la boîte
  est vue un peu tournée, la copie à plat ; pendant le fondu, les deux images se croisaient décalées (deux logos,
  deux bords) pendant 2 ou 3 images.
- **La pirouette** (une copie qui tournait deux fois) : retirée plus tôt, le raccord entre la copie et la boîte 3D se
  voyait ([décision 0033](./0033-confirmer-avant-de-lancer.md)).
- **Fermer l'avant-lancement en ouvrant la fiche** (avant) : la boîte repartait au centre derrière la fiche, et B ne
  ramenait pas à l'avant-lancement.

## Conséquences

- ✅ Une seule jaquette à l'écran, à chaque image, dans les deux sens, même en changeant d'avis en plein vol.
- ✅ Le même mouvement partout (ressort qui part de l'arrêt) : rien ne démarre à pleine vitesse.
- ⚠️ La boîte est cachée tant que la fiche est ouverte : tout ce qui referme la fiche doit la rendre (`release`,
  fait aussi quand l'étagère disparaît). Animations réduites : pas de vol.
- ⚠️ Pendant un vol, l'étagère se dessine deux fois par image (la photo seule, puis l'image normale).

## Liens

- Fichiers concernés : `src/renderer/src/components/coverHandoff.ts`, `quadWarp.ts`, `coverHandoff.css`,
  `src/renderer/src/shelf3d/handoffMeasure.ts`, `ShelfScene.ts` (`snapshotSelected`, `setHandoffHidden`,
  `setLiveSnapshot`), `GameDetails.tsx`, `App.tsx`
- Pages de la doc : [Panneau de détails](../fonctionnalites/panneau-de-details.md),
  [L'avant-lancement](../fonctionnalites/avant-lancement.md)
