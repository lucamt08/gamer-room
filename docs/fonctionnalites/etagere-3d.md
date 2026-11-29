# L'étagère 3D

**Mots-clés :** carrousel, boîtes, shelf, WebGL, three.js, 3D, reflet, lueur, badges, nouveau, animation,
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
le jeu choisi au centre, de face et agrandi, les autres tournés de chaque côté, sur un sol brillant qui les reflète.

## Ce que voit le joueur

- La boîte du centre **flotte**, un éclat de lumière la balaie, elle pivote un peu pour suivre la souris.
- Derrière elle, une **lueur** aux couleurs de sa jaquette ; des ombres douces ; un reflet sur le sol.
- Des **badges** sur les boîtes (ex. « Nouveau » pendant 24 h après l'ajout, « Non installé »).
- Un petit **« clic »** à chaque jeu qui passe au centre, comme un menu de console.
- **F3** affiche le nombre d'images par seconde (FPS) de l'interface, pour voir si ça rame.
- Les mêmes boîtes peuvent se ranger en grille : voir [Mur de jaquettes](./mur-de-jaquettes.md). Au-dessus de
  l'étagère, les onglets des [bibliothèques](./bibliotheques.md) choisissent quels jeux elle montre.

## Comment ça marche

### Qui fait quoi

| Fichier | Rôle |
| --- | --- |
| [Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) | Le composant React : reçoit la liste des jeux et le jeu choisi, gère la molette, le glisser, les clics, et contient le `<canvas>` où la 3D est dessinée |
| [ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) | La scène 3D : caméra, boîtes, animations, détection de la boîte sous la souris |
| [textures.ts](../../src/renderer/src/shelf3d/textures.ts) | Dessine **une fois** les images de chaque boîte (face avant avec jaquette et badges, tranche avec le nom, ombre, lueur) dans des `<canvas>` |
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
- **Hub caché pendant une partie** : il ne prend rien à la carte graphique. Au retour, l'écran de chargement de
  Gamer Room s'affiche le temps que l'étagère se redessine.
- **Jaquette pas affichée** : vérifier que le protocole `cover://` renvoie bien l'autorisation
  `Access-Control-Allow-Origin` (sans elle, WebGL refuse l'image). Voir [Jaquettes](./jaquettes.md).

## Pour aller plus loin

- [Navigation : clavier, souris, manette](./navigation.md) : molette, glisser, élan.
- [Panneau de détails](./panneau-de-details.md) : ce qui s'ouvre au clic sur la boîte du centre.
