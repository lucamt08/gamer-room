# L'écran de lancement

**Mots-clés :** intro, animation d'ouverture, démarrage, splash, logo, Joy-Con, clic, ding, son, écran noir,
à-coups, saccade, fluide, motion, passer l'intro, compileAsync, carte graphique

**Fichiers :**
[introBoot.ts](../../src/renderer/src/intro/introBoot.ts) ·
[intro.css](../../src/renderer/src/intro/intro.css) ·
[introSound.ts](../../src/renderer/src/intro/introSound.ts) ·
[LaunchIntro.tsx](../../src/renderer/src/intro/LaunchIntro.tsx) ·
[main.tsx](../../src/renderer/src/main.tsx) ·
[index.html](../../src/renderer/index.html)

## En une phrase

À l'ouverture du hub, une courte animation (environ 2 s) joue le titre « GAMER ROOM », avec un **clic** et un
**ding** façon Joy-Con, pendant que l'appli se prépare derrière. Puis elle s'ouvre sur l'étagère.

## Ce que voit le joueur

1. Un point de lumière apparaît au centre, s'étire en un trait, qui se coupe en deux : deux « Joy-Con ».
2. Ils s'écartent, le titre monte lettre par lettre entre eux.
3. Les Joy-Con reviennent s'enclencher contre le titre : **clic**, puis **ding** (une onde et un halo).
4. Le titre reste affiché un court instant, puis tout part vers le joueur en grossissant et en s'effaçant : le hub
   apparaît dessous, les cartes montent en cascade.

- Une touche, un clic ou un bouton de manette **passe** l'animation (sans rien faire d'autre dans le hub).
- Le volume est celui du petit clic des jaquettes (Paramètres → Son → « Quand les jeux défilent »). Éteint = intro muette.
- Animations réduites (réglage de Windows) : le titre directement, sans mouvement ni son.
- Si l'appli n'est pas prête à la fin de l'animation, un petit trait patiente sous le titre.
- Seulement à l'ouverture de la fenêtre du hub (pas dans le rideau, ni le menu en jeu).

## Comment ça marche

Deux parties :

| Fichier | Rôle |
| --- | --- |
| `introBoot.ts` + `intro.css` | L'animation elle-même. Chargée **avant** le reste de l'interface (`index.html`). |
| `introSound.ts` | Le clic et le ding, fabriqués par le code (Web Audio), sans fichier son. |
| `LaunchIntro.tsx` | **Quand** l'ouvrir sur le hub : l'appli prête, l'animation jouée (ou passée). |

1. `introBoot.ts` construit l'écran (à côté de l'interface React, hors de `#root`) et le lance dès que la fenêtre est
   visible.
2. `main.tsx` attend que l'animation soit **partie** (`introStarted`) avant de monter le hub.
3. Les sons sont programmés tout de suite sur l'horloge de la carte son, à l'instant exact du clic et du ding.
4. Quand l'appli est prête et l'animation finie, `LaunchIntro.tsx` fait dessiner le hub une 1re fois sous l'écran
   (`.intro-reveal`), attend que ce soit fini, puis lance la sortie (`.intro-leaving`) et la cascade des cartes.

Les moments de l'animation sont écrits deux fois : dans les `@keyframes` de `intro.css` et dans `TIMES` de
`introBoot.ts` (pour les sons). Changer l'un, c'est changer l'autre.

## Pièges et choses à savoir

::: danger La fluidité
- **N'animer que `transform` et `opacity`.** Chromium les calcule à part, sur la carte graphique : elles restent
  fluides même quand l'appli est occupée. Une largeur, un flou (`filter`) ou une ombre (`text-shadow`) animés se
  figeaient pendant le démarrage du hub (qui bloque la page ~1 s) : l'intro saccadait. Le trait, par exemple, est
  dessiné à sa taille finale et seulement **écrasé** au départ (`scaleX`).
- **Mais si la carte graphique elle-même est occupée, plus rien ne bouge**, même `transform`. C'était le cas :
  - les **programmes de la carte graphique** de l'étagère (shaders) étaient préparés d'un bloc au 1er dessin :
    tout l'écran figé ~1,1 s, puis des images à 55 ms pendant 0,6 s. Ils sont maintenant préparés en
    arrière-plan (`compileAsync`, `ShelfScene.ts`), l'étagère attend la fin avant de se dessiner ;
  - le **1er dessin du hub** (~0,4 s) : tant que l'écran de lancement est opaque, Chromium ne dessine pas ce qu'il
    cache. Le hub était donc dessiné pour la première fois au début de la sortie, qui saccadait. Il l'est maintenant
    juste avant, quand plus rien ne bouge (opacité à 99,9 %, `.intro-reveal`), puis on attend quelques images
    rapides d'affilée (au plus 1 s) avant la sortie.
:::

- **Écran noir avant l'intro** : le démarrage du hub (1,2 s, page bloquée) passait parfois **avant** l'animation,
  qui ne démarrait qu'après. D'où `introStarted` : le hub attend que l'animation soit à l'écran (au plus 1,5 s).
  En développement, il reste ~0,4 s de noir (Vite charge les fichiers un par un) ; l'appli installée est plus rapide.
- **Sons** : programmés sur l'horloge audio, pas avec un minuteur (un minuteur serait retardé par l'appli occupée,
  et le clic tomberait à côté de l'image). Passer l'intro avant le clic annule les deux sons.
- **Fin de l'écran** : le minuteur qui le retire a son **propre** effet React. Placé dans l'effet de la sortie, il
  était annulé aussitôt : l'écran, transparent, restait par-dessus le hub et bloquait la souris.
- **Comment mesurer** : compter les images (une image de plus de 25 ms = un à-coup) et utiliser
  `PerformanceObserver` avec `long-animation-frame`, qui dit ce qui a occupé chaque image lente.

## Pour aller plus loin

- [L'étagère 3D](./etagere-3d.md) (la cascade des cartes à l'ouverture)
- [Le rideau des transitions](./rideau.md) (les autres écrans de transition)
