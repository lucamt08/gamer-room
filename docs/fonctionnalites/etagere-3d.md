# L'étagère 3D

> **Branche `accueil-en-sections` :** cet écran est remplacé par [l'accueil](./accueil.md) (jaquettes plates,
> sections, page « Tous les jeux »). Cette page décrit l'ancienne version.

**Mots-clés :** carrousel, boîtes, cartes en verre, jaquettes, shelf, WebGL, three.js, 3D, reflet, lueur, badges, nouveau, animation,
performances, ça rame, FPS, F3, carte graphique, son du défilement, clic

**Fichiers :**
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[handoffMeasure.ts](../../src/renderer/src/shelf3d/handoffMeasure.ts) ·
[textures.ts](../../src/renderer/src/shelf3d/textures.ts) ·
[cardLight.ts](../../src/renderer/src/shelf3d/cardLight.ts) ·
[lavaLink.ts](../../src/renderer/src/lava/lavaLink.ts) ·
[tween.ts](../../src/renderer/src/shelf3d/tween.ts) ·
[sound.ts](../../src/renderer/src/sound.ts) ·
[FpsCounter.tsx](../../src/renderer/src/components/FpsCounter.tsx) ·
[covers.ts](../../src/main/covers.ts) ·
[index.ts](../../src/main/index.ts)

## En une phrase

L'étagère est une petite **scène 3D dessinée par la carte graphique** (WebGL, avec la bibliothèque three.js) :
le jeu choisi au centre, de face et agrandi, les autres tournés de chaque côté, flottant dans la lampe à lave
(la lave éclaire les cartes, et fait la lueur du jeu choisi).

## Ce que voit le joueur

- Chaque jeu est une **carte en verre** (plus une boîte de jeu vidéo, depuis la nouvelle DA) : une plaque aux
  coins arrondis, dans le style des boutons et des fenêtres, teintée de la couleur du verre de la palette, avec la
  jaquette posée dedans. Son bord est à moitié transparent : on voit la lave à travers. Pas de boîtier, pas de tranche.
- La carte du centre **flotte au rythme de la lave** (plus lentement en « Ralenti »), les autres ondulent à peine ;
  un éclat de lumière la balaie, elle pivote un peu pour suivre la souris.
- **La lave éclaire les cartes** : leur bord en verre prend la couleur de la goutte qui passe derrière, le bas des
  cartes est réchauffé par la lave du fond, un reflet coloré glisse lentement sur le verre. Les cartes loin du
  centre se fondent dans la couleur de la lave, comme dans une **brume** (avant : elles noircissaient).
- Derrière la carte du centre, une **lueur** douce aux couleurs de sa jaquette : c'est la lave elle-même qui s'éclaire à
  cet endroit (voir [Apparence](./apparence.md)). Un halo de la couleur de la palette entoure la carte ; les
  ombres sont teintées par la palette, plus noires. Plus de sol ni de reflet depuis la nouvelle DA.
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
| [cardLight.ts](../../src/renderer/src/shelf3d/cardLight.ts) | La lumière de la lave sur les cartes (bord en verre, reflet, brume) : une fine couche posée devant chaque carte |
| [lavaLink.ts](../../src/renderer/src/lava/lavaLink.ts) | Le lien entre la lave et l'étagère : ce que chacune dit à l'autre |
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

### L'étagère et la lave ne font qu'une image

La lave et l'étagère sont deux dessins séparés, posés l'un sur l'autre. Pour qu'elles aient l'air d'une seule
image, elles s'échangent quelques informations par un petit objet partagé, `lavaLink.ts` :

```mermaid
flowchart LR
    L["Lampe à lave"] -->|"petite photo d'elle-même<br/>(48 × 27 points) + son horloge"| E["Étagère"]
    E -->|"où est la carte du centre<br/>+ faut-il l'éclairer"| L
```

- **La petite photo** : la lave se redessine en minuscule environ 20 fois par seconde. Chaque carte regarde le
  morceau de photo qui est derrière elle à l'écran (`cardLight.ts`) et s'en sert comme lumière. C'est une photo
  de ce qui est VRAIMENT à l'écran : palette, teinte du jeu, lancement… tout suit sans rien recopier.
- **L'horloge** : la carte du centre monte et descend selon le temps de la lave. Lave « Ralentie » = flottement
  ralenti ; lave « Fixe » = la carte garde son propre tempo (elle ne s'arrête pas).
- **La lueur** : l'étagère donne la place de la carte du centre ; la lave éclaire le liquide à cet endroit et
  colore les gouttes qui passent, aux couleurs de la jaquette. Pas de lueur dans le mur de jaquettes ni pendant
  un lancement.

Le pourquoi de ce choix : [décision 0026](../decisions/0026-etagere-et-lave-liees.md).

- **Étages du hub** ([Les étages du hub](./etages-du-hub.md)) : quand on descend sous le carrousel, son cadre
  remonte et rapetisse en CSS. `setDimmed` prévient l'étagère : elle replie ses cartes derrière celle du centre
  (`fold`, une « vague » : chaque carte part de là où elle en est, une après l'autre en partant du centre, d'un seul
  mouvement qui ralentit) et arrête la lueur dans la lave derrière la carte du centre. Animations réduites (réglage
  de Windows) : pas de repli.
- **Avant-lancement** ([L'avant-lancement](./avant-lancement.md)) : `setStaged` décale la boîte du centre à gauche
  (un peu plus haut, plus grande, tournée vers ses infos) et écarte les autres cartes, avec la même sorte de vague.
- **La boîte devient la jaquette de la fiche** ([Panneau de détails](./panneau-de-details.md)) : `snapshotSelected`
  prend une photo de la boîte du centre telle qu'elle est dessinée (la scène redessinée avec elle seule, recopiée,
  puis redessinée normalement), `setHandoffHidden` la cache sans arrêter de calculer sa place (sa photo vole, puis
  revient en suivant sa vraie place), `setLiveSnapshot` reprend la photo à chaque image pendant le retour.

## Pièges et choses à savoir

- **Fenêtre qui change de taille : jamais toutes les cartes d'un coup.** Le dessin d'une carte dépend un peu de la taille
  de la fenêtre (bord en verre, badges). Avant, les 240 cartes d'Isaac étaient refaites et envoyées ensemble à la carte
  graphique : hub bloqué plusieurs secondes en passant en plein écran. Maintenant (`refreshFronts`) : les cartes qu'on
  voit d'abord, **une par image**, chacune attendant que la carte graphique ait fini la précédente (`hurryUp`,
  `gpuFree`) ; les autres ensuite, quand l'appli n'a rien à faire. En attendant, l'ancien dessin reste très présentable.
- **Changer la taille du canvas l'efface** : l'étagère se redessine tout de suite après (`redrawNow`), sinon les cartes
  disparaissaient un instant.
- **La photo de la lave est lue sans attendre la carte graphique** (`readLight` / `collectLight` dans
  `LavaRenderer.ts`) : on la demande, on la récupère une ou deux images plus tard. La lire tout de suite
  bloquerait le processeur à chaque fois (à-coups dans le défilement).
- **Lave en fond « Fixe »** : elle ne se redessine que si on le lui demande. Quand la lueur doit changer (autre
  jeu, mur de jaquettes), l'étagère la prévient avec `notifyLava()`. Sans cet appel, la lueur resterait figée.
- **Lumière douce, exprès** : la lueur derrière le jeu et le bord lumineux des cartes ont d'abord été réglés plus
  fort, et ça faisait « discothèque » (mot d'Isaac). Les forces sont dans `lavaShader.ts` (`HALO`) et
  `cardLight.ts` ; la couleur de la lueur change lentement d'un jeu à l'autre (pas de flash en défilant).
- **Pas de lave devant les cartes** : des gouttes floues qui montaient devant les cartes de côté ont été essayées,
  puis retirées à la demande d'Isaac (voir [décision 0026](../decisions/0026-etagere-et-lave-liees.md)).
- **Plus de grain par-dessus l'écran** : un grain très léger et des coins assombris recouvraient la lave et les
  cartes, en option (case « Grain » dans Paramètres → Apparence). Retirés le 21/12/2026 à la demande d'Isaac
  (voir [décision 0026](../decisions/0026-etagere-et-lave-liees.md)).
- **Changer de [langue](./langues.md) redessine les boîtes petit à petit** (`redrawSoon`, `REDRAW_BUDGET_MS`) : « NON
  INSTALLÉ » et « NOUVEAU » sont peints sur la jaquette. Plus de 200 boîtes refaites d'un coup figeaient l'écran une
  seconde ; maintenant, 4 ms de travail par image au plus, en commençant par celles du centre.
- **La lumière d'une carte s'éteint pendant son lancement** (`uLight`) : la carte du jeu rejoint l'image fixe de
  l'écran de chargement, qui n'a pas cette lumière. Sinon, on verrait un saut au passage de l'une à l'autre.

::: danger Ne jamais revenir aux boîtes en 3D CSS
Au début, chaque boîte était faite de `<div>` en 3D CSS (`preserve-3d`, `box-reflect`…). Le processeur devait
recalculer environ 500 éléments à chaque image : jusqu'à 1,75 cœur sur un écran 174 Hz, l'appli ramait. D'où le
passage au WebGL (voir [la décision](../decisions/0001-etagere-en-webgl.md)).
:::

- **Deux cartes graphiques** (PC portables) : Windows donne souvent la plus faible aux applis. `index.ts` demande la
  plus puissante (`force_high_performance_gpu`).
- **Couleurs de la palette** : le halo de la carte du centre (couleur d'accent), le verre des cartes (couleur
  du verre) et les ombres (la couleur la plus froide de la lave, très assombrie) suivent la palette (`setColors`, appelé par `Shelf.tsx` à chaque changement de palette ; les cartes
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
  Luca : l'étagère flotte dans la lave. Pour le remettre, voir l'historique Git de `ShelfScene.ts` (passe « reflet »).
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
- [Avant-lancement](./avant-lancement.md) : ce qui s'ouvre au clic sur la carte du centre ;
  [Panneau de détails](./panneau-de-details.md) : la grande fiche du jeu (« Infos »).
