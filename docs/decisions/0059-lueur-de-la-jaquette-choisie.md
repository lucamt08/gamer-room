# 0059. Une lueur courte autour de la jaquette choisie, et d'elle seule

- **Date :** 22/12/2026
- **Statut :** Acceptée (remplace en partie la [0026](./0026-etagere-et-lave-liees.md))
- **Qui :** Isaac

## Contexte

Depuis la [décision 0026](./0026-etagere-et-lave-liees.md), le fond éclairait les cartes : chacune prenait la couleur
de ce qui passait derrière elle, et la lave faisait une grande lueur derrière le jeu choisi. C'était pensé pour la lampe
à lave, presque noire. Depuis la [décision 0039](./0039-fond-du-hub-en-retrait.md), le fond est souvent une **image du
jeu**, bien plus claire.

Isaac, devant Cyberpunk : « la lueur jaune autour de la jaquette se comporte bizarrement, ça va pas jusqu'au bout »,
« il faudrait considérablement la réduire et la limiter à la jaquette sélectionnée », et l'effet brillant jaune sur la
jaquette était « un peu too much ». Il voulait « quelque chose de plus épuré, minimaliste ».

**La cause** : la couleur était lue dans l'image du fond **sans le voile sombre** posé dessus à l'écran. À gauche, la
carte recevait un jaune vif que personne ne voyait ; à droite, devant le personnage sombre, elle ne recevait rien. La
lueur s'éteignait donc au milieu du contour.

## Décision

**La lumière part de la carte, plus jamais du fond.** Seule la carte du jeu choisi est mise en avant :

- une **lueur courte**, de la teinte de sa jaquette, calculée depuis la distance au bord de la carte : la même des quatre
  côtés, et exactement zéro au bout ;
- un **trait clair** très fin sur son contour, une **ombre** plus franche, et une carte un peu plus grande ;
- la lueur s'allume et s'éteint en douceur ; en défilant vite, rien ne clignote.

Les **autres cartes** n'ont plus ni bord en verre ni reflet coloré : leurs vraies couleurs, sous un léger voile sombre.

Isaac a choisi la proposition « En avant » dans une maquette : la carte choisie plus grande, les autres un peu plus
sombres. Elle n'avait ni lueur ni trait ; il les a ajoutés lui-même avec les curseurs : Lueur 40, Largeur 20, Trait
clair 40, Reflet 47, bord en verre retiré. Ces valeurs sont en haut de `cardAura.ts` et de `ShelfScene.ts`.

## Alternatives écartées

- **Garder la lumière du fond, en tenant compte du voile sombre** : la lueur aurait encore changé selon l'endroit de
  l'image, et toutes les cartes auraient continué de s'allumer.
- **Les autres propositions de la maquette**, qu'Isaac a vues et n'a pas retenues : « Halo court » (une lueur
  courte, sans agrandir la carte), « Ombre nette » (aucune lueur : une ombre et un trait clair), « Ombre colorée »
  (chaque bord de la jaquette colore l'ombre à côté de lui).

## Conséquences

- ✅ Le même rendu devant une image, devant chaque fond animé, et à toutes les places du carrousel.
- ✅ Environ 540 lignes de code en moins : plus de photo du fond, plus de lueur à dessiner dans chaque fond animé.
  L'étagère demande aussi environ 30 % de dessins en moins à la carte graphique.
- ⚠️ Les cartes ne changent plus avec la lave : elles ont un peu moins l'air d'être « dans la lampe » (le but de la 0026).
  La carte choisie flotte toujours à son rythme.
- ⚠️ La lueur dépasse de la carte : tout ce qui coupe l'étagère (`clip-path`, bord du canvas) doit lui laisser la place,
  sinon on voit un trait droit (voir les pièges de [L'étagère 3D](../fonctionnalites/etagere-3d.md)).

## Liens

- Fichiers concernés : `src/renderer/src/shelf3d/cardAura.ts`, `src/renderer/src/shelf3d/ShelfScene.ts`,
  `src/renderer/src/components/launchStage.css` ; supprimés : `shelf3d/cardLight.ts`, `components/backdropLight.ts`
- Pages de la doc : [L'étagère 3D](../fonctionnalites/etagere-3d.md),
  [Le carrousel et le fond du hub](../fonctionnalites/carrousel-et-fond.md)
