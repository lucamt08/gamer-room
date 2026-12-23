# 0039. Le fond derrière le carrousel se met en retrait pendant le défilement

- **Date :** 17/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac trouvait que le carrousel au milieu, en grand, prenait trop de place et coupait le hub de son fond. Il voulait
le carrousel plus petit (en bas, en haut, à gauche…) et, derrière, une image animée du jeu choisi, sans flash quand on
change de jeu. Une maquette (`maquettes/carrousel-fond`) a comparé plusieurs façons de faire, puis il a voulu le
**choix** dans l'appli : la place du carrousel, 3D ou à plat, et ce qu'il y a derrière.

## Décision

- Derrière le carrousel, au choix : image animée (SteamGridDB), bande-annonce (Steam, muette, après 3 s), grande image
  fixe, jaquette floutée, ou le fond animé de l'appli, qui prend alors **les couleurs du jeu choisi**.
- **Pendant le défilement, pas de choix** : une image se met toujours **en retrait** (elle s'assombrit), et celle du
  nouveau jeu n'arrive qu'une fois arrêté (450 ms sans bouger), en fondu par-dessus l'ancienne.
- Le **fond animé** ne se met pas en retrait : il reste tel quel pendant le défilement, seules ses couleurs glissent
  vers celles du nouveau jeu.
- Sous une image, la lave est en pause ; elle reprend la main au lancement d'un jeu, comme avant.
- Une « image animée » qui est en fait un **extrait de vidéo** (caméra qui bouge, plans qui changent) n'est jamais
  montrée : l'image fixe reste (Zelda Ocarina of Time, Forza Horizon 6). Gamer Room le repère tout seul.

## Alternatives écartées

- **Changer l'image à chaque jeu, même en défilant** : tout l'écran clignote quand on fait défiler vite.
- **Une caméra qui glisse sur l'image fixe** (essayée dans la maquette) : refusée par Isaac, « ce n'est pas une vraie
  animation ». D'où les vraies images animées de SteamGridDB, et une image fixe qui reste fixe.
- **Choisir l'effet de défilement** (flou, glissement, retrait…) : Isaac a préféré un seul comportement, le retrait.
- **Montrer toutes les images animées de SteamGridDB** : certaines sont des extraits de vidéo, qu'Isaac trouvait
  « bizarres » derrière le carrousel ; la grande image fixe du jeu est plus belle.
- **Un réglage par jeu pour couper l'image animée** : il aurait fallu le faire jeu par jeu ; Gamer Room repère les
  extraits tout seul.
- **Le retrait aussi pour le fond animé** (essayé le premier soir) : refusé par Isaac. Rien n'y clignote, il
  s'assombrissait et prenait du recul à chaque jeu pour rien.
- **Teinter seulement la lave d'une couleur moyenne de la jaquette** : trop faible, et la moyenne d'une jaquette est
  souvent un gris. Le fond prend les 4 couleurs principales de la jaquette, avec la luminosité de la palette (il reste
  lisible).

## Conséquences

- ✅ Le fond montre le jeu choisi, sans jamais clignoter.
- ✅ Le lancement d'un jeu ne change pas : l'image s'efface et la lave fait son embrasement habituel.
- ⚠️ L'image animée demande la clé SteamGridDB, et pèse de 3 à 70 Mo : on garde la plus légère qui reste nette
  (`animatedHero.ts`), et on montre l'image fixe en attendant.
- Les images de SteamGridDB ne peuvent pas être lues par la page. Ça ne gêne plus : depuis la
  [décision 0059](./0059-lueur-de-la-jaquette-choisie.md), l'image du fond n'éclaire plus les cartes.

## Liens

- Fichiers concernés : `src/renderer/src/components/HubBackdrop.tsx`, `src/renderer/src/shelf3d/carouselLayout.ts`,
  `src/renderer/src/lava/coverPalette.ts`, `src/main/animatedHero.ts`, `src/shared/carousel.ts`
- Page de la doc : [Le carrousel et le fond du hub](../fonctionnalites/carrousel-et-fond.md)
