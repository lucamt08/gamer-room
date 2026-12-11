# L'étagère 3D

> **Branche `accueil-en-sections` :** cet écran est remplacé par [l'accueil](./accueil.md) (jaquettes plates,
> sections, page « Tous les jeux »). Cette page décrit l'ancienne version.

**Mots-clés :** carrousel, boîtes, cartes en verre, jaquettes, shelf, WebGL, three.js, 3D, reflet, lueur, badges, nouveau, animation,
performances, ça rame, FPS, F3, carte graphique, son du défilement, clic

**Fichiers :**
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[textures.ts](../../src/renderer/src/shelf3d/textures.ts) ·
[tween.ts](../../src/renderer/src/shelf3d/tween.ts) ·
[sound.ts](../../src/renderer/src/sound.ts) ·
[FpsCounter.tsx](../../src/renderer/src/components/FpsCounter.tsx) ·
[covers.ts](../../src/main/covers.ts) ·
[index.ts](../../src/main/index.ts)

## En une phrase

L'étagère est une petite **scène 3D dessinée par la carte graphique** (WebGL, avec la bibliothèque three.js) :
le jeu choisi au centre, de face et agrandi, les autres tournés de chaque côté, flottant devant la lampe à lave.

## Ce que voit le joueur

- Chaque jeu est une **carte en verre** (plus une boîte de jeu vidéo, depuis la nouvelle DA) : une plaque aux
  coins arrondis, dans le style des boutons et des fenêtres, teintée de la couleur du verre de la palette, avec la
  jaquette posée dedans. Son bord est à moitié transparent : on voit la lave à travers. Pas de boîtier, pas de tranche.
- La carte du centre **flotte**, un éclat de lumière la balaie, elle pivote un peu pour suivre la souris.
- Derrière elle, une **lueur** aux couleurs de sa jaquette et un halo de la couleur de la palette (voir
  [Apparence](./apparence.md)) ; des ombres douces. Plus de sol ni de reflet depuis la nouvelle DA.
- Derrière l'étagère (son fond est transparent), la [lampe à lave](./apparence.md).
- Des **badges** sur les cartes (ex. « Nouveau » pendant 24 h après l'ajout, « Non installé »).
- Un petit **« clic »** à chaque jeu qui passe au centre, comme un menu de console.
- **F3** affiche le nombre d'images par seconde (FPS) de l'interface, pour voir si ça rame.
- Les mêmes cartes peuvent se ranger en grille : voir [Mur de jaquettes](./mur-de-jaquettes.md). Au-dessus de
  l'étagère, les onglets des [bibliothèques](./bibliotheques.md) choisissent quels jeux elle montre.

## Comment ça marche

### Qui fait quoi

| Fichier | Rôle |
| --- | --- |
| [Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) | Le composant React : reçoit la liste des jeux et le jeu choisi, gère la molette, le glisser, les clics, et contient le `<canvas>` où la 3D est dessinée |
| [ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) | La scène 3D : caméra, boîtes, animations, détection de la boîte sous la souris |
| [textures.ts](../../src/renderer/src/shelf3d/textures.ts) | Dessine **une fois** les images de chaque carte (plaque de verre avec la jaquette et les badges, ombre, lueur) dans des `<canvas>` |
| [tween.ts](../../src/renderer/src/shelf3d/tween.ts) | Petites animations « de A vers B » avec les mêmes courbes que le CSS |
| [sound.ts](../../src/renderer/src/sound.ts) | Le « clic », fabriqué à la volée (aucun fichier audio) |

### Une image après l'autre

```mermaid
flowchart LR
    A["React : jeu choisi = n° 12"] --> B["ShelfScene :<br/>chaque boîte glisse<br/>vers sa nouvelle place"]
    B --> C["Carte graphique :<br/>dessine la scène"]
    C --> D["Écran"]
    D -.->|"image suivante<br/>(60 à 175 fois / s)"| B
```

À chaque image, le processeur ne calcule que quelques positions ; tout le dessin est fait par la carte graphique.
Les jaquettes sont des **textures** : des images collées sur les faces des boîtes.

## Pièges et choses à savoir

::: danger Ne jamais revenir aux boîtes en 3D CSS
Au début, chaque boîte était faite de `<div>` en 3D CSS (`preserve-3d`, `box-reflect`…). Le processeur devait
recalculer environ 500 éléments à chaque image : jusqu'à 1,75 cœur sur un écran 174 Hz, l'appli ramait. D'où le
passage au WebGL (voir [la décision](../decisions/0001-etagere-en-webgl.md)).
:::

- **Deux cartes graphiques** (PC portables) : Windows donne souvent la plus faible aux applis. `index.ts` demande la
  plus puissante (`force_high_performance_gpu`).
- **Couleurs de la palette** : le halo de la carte du centre (couleur d'accent) et le verre des cartes (couleur
  du verre) suivent la palette (`setColors`, appelé par `Shelf.tsx` à chaque changement de palette ; les cartes
  sont alors redessinées).
- **Le verre des cartes n'est pas flouté** : WebGL ne peut pas flouter la lave, qui est dessinée dans un autre
  `<canvas>`. Le bord est donc un verre teinté à moitié transparent, avec des arêtes lumineuses (comme `.btn`).
  L'ombre est retirée SOUS la carte, sinon le bord en verre paraissait sale.
- **Le canvas dépasse au-dessus de l'étagère** (`TOP_ROOM`, 100 px, en fondu) : sans ça, la lueur et l'ombre de
  la carte du centre étaient coupées net, une ligne droite bien visible sur la lave. Comme ce bord passe sur les
  onglets des bibliothèques, le canvas laisse passer la souris (`pointer-events: none`) : les clics et le survol
  sont écoutés par `.cf-stage`, puis `hitTest` trouve la carte.
- **Dans le code, une carte s'appelle encore souvent « boîte »** (`boxW`, `Item.box`…) : c'étaient des boîtes avant.
- **Plus de sol** : le reflet (l'étagère dessinée à l'envers) et la ligne d'horizon ont été retirés à la demande de
  Luca : l'étagère flotte devant la lave. Pour le remettre, voir l'historique Git de `ShelfScene.ts` (passe « reflet »).
- **Hub caché pendant une partie** : il ne prend rien à la carte graphique. Au retour, l'écran de chargement de
  Gamer Room s'affiche le temps que l'étagère se redessine.
- **Cartes des autres bibliothèques préparées à l'avance** (`prepare`), pour qu'un changement de bibliothèque soit
  immédiat. Elles sont faites **une par une** : la suivante ne commence que quand la jaquette de la précédente est
  chargée, décodée à part (`img.decode()`) et dessinée, puis après une pause (`PREPARE_GAP_MS`). Une carte
  préparée n'est dessinée qu'une fois (pas d'abord sans jaquette). Pourquoi : avant, toutes les cartes étaient lancées
  d'un coup. Avec une grosse bibliothèque (240 jaquettes), la carte graphique recevait des centaines d'images en
  même temps et l'étagère tombait de 175 à 30 images par seconde pendant 5 s, juste après l'ouverture. Le
  JavaScript, lui, n'était presque pas bloqué : ce genre de lag ne se voit qu'en comptant les images par seconde.
- **Programmes de la carte graphique préparés en arrière-plan** (`compileAsync` dans `setGames`) : l'étagère ne se
  dessine pas avant la fin (`compiling`). Préparés d'un bloc au 1er dessin, ils figeaient TOUT l'écran ~1,1 s,
  écran de lancement compris (voir [L'écran de lancement](./ecran-de-lancement.md)).
- **Cascade à l'ouverture** (`playEntrance`) : rejouée à la sortie de l'écran de lancement (la 1re s'est jouée
  dessous, invisible).
- **Jaquette pas affichée** : vérifier que le protocole `cover://` renvoie bien l'autorisation
  `Access-Control-Allow-Origin` (sans elle, WebGL refuse l'image). Voir [Jaquettes](./jaquettes.md).

## Pour aller plus loin

- [Navigation : clavier, souris, manette](./navigation.md) : molette, glisser, élan.
- [Panneau de détails](./panneau-de-details.md) : ce qui s'ouvre au clic sur la carte du centre.
