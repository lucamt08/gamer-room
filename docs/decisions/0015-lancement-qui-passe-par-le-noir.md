# 0015. Le lancement passe du hub au rideau sur du noir, pas en synchronisant deux laves

- **Date :** 03/12/2026
- **Statut :** Acceptée
- **Qui :** Luca (avec Claude)

## Contexte

Au clic sur « Jouer », l'animation commence dans le **hub** (la lave s'embrase, la jaquette va à gauche), puis le
**rideau** prend la suite avec l'écran de chargement (voir [Le rideau](../fonctionnalites/rideau.md)). Ce sont deux
fenêtres différentes, chacune avec **sa propre lampe à lave**.

Avant, on copiait l'état de la lave du hub vers le rideau juste avant le passage (`lavaSync.ts`) pour que les gouttes
soient au même endroit. En vrai, ça ratait souvent : filmé image par image, on voyait la lave du hub **se figer**
~0,3 s (le rideau dessine sa première grande image et la carte graphique ne suit plus), puis la lave du rideau
apparaître avec une forme **complètement différente**. Luca : « comme si une autre image précalculée s'affichait »,
une « téléportation » de la lave. La copie pouvait arriver en retard (abandonnée après 0,25 s), et le rattrapage du
temps écoulé était approximatif.

## Décision

**Le passage hub → rideau se fait sur une image FIXE et identique des deux côtés : du noir absolu.**

1. Fin de l'animation du hub : la jaquette frémit puis **s'envole vers le haut**, la lave **se disperse** vers les
   bords, puis un voile **noir absolu** recouvre tout.
2. Le rideau apparaît **sur le même noir** : deux écrans identiques, le passage ne peut pas se voir (même si une
   fenêtre se fige à ce moment-là, un noir figé ne se remarque pas).
3. Le rideau s'ouvre ensuite par une **fente horizontale** (le noir part vers le haut et vers le bas) sur l'écran de
   chargement, avec la jaquette **floutée** en fond.

Tout le déroulé (moments et durées) est dans un seul fichier : `src/shared/launchTimeline.ts`.

## Alternatives écartées

- **Une horloge commune pour les deux laves** (chaque fenêtre calcule la lave d'après la même heure de départ) :
  marcherait pour la position des gouttes, mais le **gel** du hub au moment du passage restait visible.
- **La jaquette floutée qui grandit jusqu'à couvrir l'écran avant le passage** (1er essai) : le passage était
  invisible aussi (image fixe), mais Luca a préféré l'envol de la jaquette, la dispersion de la lave et la fente.
- **Une seule fenêtre au lieu du hub + rideau** : il faudrait refaire tout le rideau, qui protège justement des
  launchers qui passeraient devant ([décision 0003](./0003-rideau-des-transitions.md)).

## Conséquences

- ✅ Le passage hub → rideau est invisible, quelle que soit la vitesse du PC.
- ✅ Les durées se règlent à un seul endroit (`launchTimeline.ts`) : le hub, le rideau et le processus principal
  les lisent tous.
- ⚠️ L'animation du hub dure un peu plus longtemps (2,6 s avant l'écran de chargement, au lieu de 1,7 s).
- ✅ « Reprendre le jeu » passe aussi par le noir depuis le 04/12/2026 (la jaquette plonge vers l'écran, déroulé
  `RESUME_TIMELINE`) : avec la copie de la lave, Luca voyait la même « téléportation » (filmée image par image).
- ⚠️ Le retour au hub et l'ouverture du hub pendant la partie utilisent encore la copie de la lave (`lavaSync.ts`) :
  là, la lave du hub reprend celle du rideau puis se calme vite, ce qui cache l'écart.

## Liens

- Fichiers concernés : `src/shared/launchTimeline.ts`, `src/renderer/src/components/LaunchBlack.tsx`,
  `LaunchFlyAway.tsx`, `ResumeDive.tsx`, `LaunchSlit.tsx`, `LaunchBackdrop.tsx`, `src/renderer/src/blurredCover.ts`,
  `src/renderer/src/lava/lavaShader.ts` (dispersion), `src/main/gameLauncher.ts` (`IGNITION_MS`)
- Page de la doc : [Le rideau](../fonctionnalites/rideau.md)
