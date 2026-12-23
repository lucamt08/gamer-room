# 0031. Plusieurs fonds animés au choix, un seul moteur

- **Date :** 16/12/2026
- **Statut :** Acceptée (17/12/2026 : sept fonds gardés, celui du départ reste la lampe à lave)
- **Qui :** Isaac, Luca

## Contexte

Isaac et Luca ont décidé que la DA d'origine (l'étagère en carrousel) est la **DA principale** de Gamer Room ; les
trois autres (Nouvelle DA, Cinéma, Pop) restent des DA secondaires, à optimiser plus tard.

En regardant la DA principale, quelque chose gênait dans la lampe à lave : peut-être sa forme en 3D, sa façon de
bouger, ou le fait qu'il y a **toujours de la lave en haut et en bas de l'écran** (les deux amas). L'idée : la DA
principale, ce n'est pas forcément « la lave », c'est **le fluide** (des gouttes, des ondes, de l'encre…). Mais
l'animation de lancement (le fond prend les couleurs de la jaquette, s'embrase, puis se disperse jusqu'au noir) doit
continuer de marcher, et on doit pouvoir revenir en arrière facilement.

## Décision

**Un fond = seulement un dessin (un shader). Tout le reste est un moteur commun**, `LavaRenderer.ts`, qui envoie à
chaque dessin les mêmes informations (temps, énergie du lancement, dispersion, couleurs, lueur du jeu choisi).
Le fond se choisit dans Paramètres → Apparence → « Fond animé » (réglage `classicBackground`). Quatre fonds pour
commencer : Lampe à lave (inchangée, toujours celle du départ), Bulles, Ondes, Encre.

**Mise à jour du 17/12/2026.** Isaac a trouvé les fonds pas assez beaux, et « Bulles » trop proche de la lampe à
lave. « Ondes » et « Encre » ont été refaits, et trois fonds ajoutés : Aurore, Cosmos, Lucioles. La lampe à lave a
été retirée un moment, puis Isaac l'a voulue de retour, à l'identique : il y a donc **sept fonds**. Leur liste est
dans `shared/backgrounds.ts`, lue aussi par le processus principal (un fond inconnu dans `settings.json` est
remplacé par celui du départ).

## Alternatives écartées

- **Remplacer la lampe à lave par un autre fond** : impossible de comparer côte à côte, et pas de retour en arrière
  simple si le nouveau fond plaît moins.
- **Un composant React et un moteur par fond** : il aurait fallu refaire pour chacun la teinte du jeu, la lueur
  derrière la carte, la photo pour l'étagère, le passage hub ↔ rideau et l'animation de lancement. C'est justement
  là que sont les pièges (voir [0015](./0015-lancement-qui-passe-par-le-noir.md) et
  [0026](./0026-etagere-et-lave-liees.md)).
- **Seulement retirer les amas de la lampe à lave** : ça répond à une des gênes, pas à l'envie d'essayer autre chose
  que de la cire. C'est devenu un des fonds (« Bulles »).
- **Renommer `lava/`, `LavaBackground`, `lavaLink`… en « fond »** : beaucoup de fichiers touchés pour rien, et
  d'autres branches en cours s'en servent. Les noms restent ; « lave » veut dire « le fond animé ».

## Conséquences

- ✅ Changer de fond ne change rien à l'animation de lancement ni à l'étagère : c'est réversible d'un clic.
- ✅ Un nouveau fond = un fichier de dessin + une ligne dans `backgroundStyles.ts`.
- ✅ Les nouveaux dessins (Ondes, Encre, Aurore, Cosmos, Lucioles) demandent 4 à 12 fois moins de travail à la
  carte graphique que la cire en 3D (moins de 0,4 ms par image en 1920 × 1080, contre ~1,4 ms pour « Bulles »).
- ⚠️ Un nouveau dessin DOIT respecter le contrat : envahir l'écran quand `E` monte, et finir au noir absolu quand
  `D` arrive à 1 (`finish()` de `shaderCommon.ts` s'occupe de l'extinction). Sinon le passage hub → rideau se voit.
- ⚠️ La lumière doit rester douce : le fond passe derrière l'étagère (trop fort = « discothèque »). Depuis la
  [décision 0059](./0059-lueur-de-la-jaquette-choisie.md), il n'éclaire plus les cartes et ne fait plus la lueur du jeu
  choisi : un nouveau dessin n'a plus à s'en occuper.
- ⚠️ Les DA secondaires n'ont pas de fond animé de ce type : rien ne change pour elles.

## Liens

- Fichiers concernés : `src/renderer/src/lava/backgroundStyles.ts`, `shaderCommon.ts`, `wavesShader.ts`,
  `inkShader.ts`, `auroraShader.ts`, `cosmosShader.ts`, `firefliesShader.ts`, `shadeShader.ts` (« Pénombre »,
  ajouté le 20/12/2026), `lavaShader.ts`, `LavaRenderer.ts`,
  `src/shared/backgrounds.ts`, `src/renderer/src/theme/look.ts`
- Page de la doc : [Apparence](../fonctionnalites/apparence.md#plusieurs-fonds-animes)
