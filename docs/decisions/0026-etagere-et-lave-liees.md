# 0026. L'étagère et la lave liées par une petite photo de la lave

- **Date :** 11/12/2026
- **Statut :** Remplacée en partie par [0059](./0059-lueur-de-la-jaquette-choisie.md) le 22/12/2026 (la lumière du fond sur les
  cartes et la lueur faite par la lave ; l'horloge commune et les ombres teintées par la palette restent)
- **Qui :** Isaac

## Contexte

Dans le thème principal, la lampe à lave et le carrousel sont deux dessins séparés (deux `<canvas>`), posés l'un
sur l'autre. Ils ne s'échangeaient presque rien : les cartes avaient le même éclairage quelle que soit la lave
derrière, leurs ombres étaient noires sur un fond lumineux, la lueur du jeu choisi était une image floue collée
derrière la carte, et la carte flottait à son propre tempo. Résultat, dit par Isaac : « la lave et le carrousel sont
vachement distincts, ça fait bizarre ».

## Décision

Les deux dessins restent séparés, mais ils se parlent par un petit objet partagé, `lava/lavaLink.ts` :

- **la lave donne aux cartes une toute petite photo d'elle-même** (48 × 27 points, ~20 fois par seconde) et son
  horloge. Les cartes s'en servent pour s'éclairer de la couleur de la lave qui passe derrière elles (bord en verre,
  reflet, brume sur les cartes loin du centre), et la carte du centre flotte au rythme de la lave ;
- **l'étagère dit à la lave où est la carte du jeu choisi** : la lave fait elle-même la lueur aux couleurs de la
  jaquette à cet endroit (le liquide s'éclaire, les gouttes qui passent prennent la couleur) ;
- les ombres des cartes sont teintées par la palette au lieu d'être noires ;
- un grain très léger pouvait recouvrir les deux dessins, en option (case « Grain » dans Paramètres → Apparence,
  cochée au départ). **Retiré le 21/12/2026** à la demande d'Isaac : le grain et sa case n'existent plus.

La petite photo est lue **sans attendre la carte graphique** : on la demande, et on la récupère une ou deux images
plus tard, quand elle est prête.

## Alternatives écartées

- **Refaire en JavaScript le calcul de la place des gouttes** (les mêmes formules que le dessin de la lave) pour
  éclairer les cartes : les deux calculs n'arrondissent pas pareil, l'écart grandit avec le temps (les lumières
  auraient fini décalées des gouttes après une demi-heure), et il aurait fallu recopier chaque nouveauté de la lave
  (lancement, teinte, lueur…). La photo, elle, montre toujours exactement ce qui est à l'écran.
- **Lire la lave tout de suite, à chaque image** : le processeur doit alors attendre que la carte graphique ait
  fini, ce qui donne des à-coups dans le défilement de l'étagère.
- **Dessiner la lave et les cartes dans un seul `<canvas>`** : la vraie fusion, mais il faudrait réécrire les deux
  moteurs (la lave est en WebGL2 « à la main », l'étagère en three.js) et le rideau, qui réutilise la lave seule.
- **De la lave qui passe DEVANT les cartes** : essayée (trois gouttes floues et très transparentes, dessinées dans
  la scène de l'étagère, devant les cartes de côté), puis retirée complètement : Isaac n'en a pas voulu après
  l'avoir vue.
- **Le grain imposé à tout le monde** : c'est une affaire de goût, d'où la case à cocher.
- **Une lumière forte** (premier réglage) : ça faisait « discothèque ». Tout est volontairement doux.

## Conséquences

- ✅ Les cartes ont l'air d'être dans la lampe : elles changent avec la lave (couleurs de la palette, teinte du jeu,
  lancement), sans rien avoir à recopier.
- ✅ Aucun à-coup mesuré : l'étagère reste à la vitesse de l'écran (5,7 ms par image sur un écran 174 Hz).
- ⚠️ Dans le mur de jaquettes, pas de brume (toutes les cartes sont à la même distance) : le voile reste sombre.
- ⚠️ Sans lave (carte graphique incapable de la dessiner), la photo est noire : les cartes s'assombrissent comme
  avant, et l'ancienne lueur (image floue de la jaquette) reprend toute sa force.
- ⚠️ Fond « Fixe » : la lave ne se redessine que si on le lui demande. L'étagère la prévient (`notifyLava`) quand
  la lueur doit changer ; la carte du centre garde alors son propre tempo.

## Liens

- Fichiers concernés : `src/renderer/src/lava/lavaLink.ts`, `src/renderer/src/lava/LavaRenderer.ts`,
  `src/renderer/src/lava/lavaShader.ts`, `src/renderer/src/shelf3d/ShelfScene.ts` (et `shelf3d/cardLight.ts`, supprimé le
  22/12/2026)
- Pages de la doc : [L'étagère 3D](../fonctionnalites/etagere-3d.md), [Apparence](../fonctionnalites/apparence.md)
