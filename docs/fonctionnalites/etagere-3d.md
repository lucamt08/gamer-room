# L'étagère 3D

**Mots-clés :** carrousel, boîtes, cartes, jaquettes, shelf, WebGL, three.js, 3D, reflet, lueur, lueur jaune, lueur coupée, jaquette
choisie, ombre, trait clair, voile, badges, nouveau, animation, jeu qui s'installe, carte grise, couleurs qui montent,
pourcentage sur la jaquette, performances, ça rame, FPS, F3, carte graphique, son du défilement, clic

**Fichiers :**
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[pile.ts](../../src/renderer/src/shelf3d/pile.ts) (la petite pile de jaquettes) ·
[handoffMeasure.ts](../../src/renderer/src/shelf3d/handoffMeasure.ts) ·
[textures.ts](../../src/renderer/src/shelf3d/textures.ts) ·
[cardAura.ts](../../src/renderer/src/shelf3d/cardAura.ts) ·
[downloadFill.ts](../../src/renderer/src/shelf3d/downloadFill.ts) ·
[lavaLink.ts](../../src/renderer/src/lava/lavaLink.ts) ·
[tween.ts](../../src/renderer/src/shelf3d/tween.ts) ·
[sound.ts](../../src/renderer/src/sound.ts) ·
[FpsCounter.tsx](../../src/renderer/src/components/FpsCounter.tsx) ·
[covers.ts](../../src/main/covers.ts) ·
[index.ts](../../src/main/index.ts)

## En une phrase

L'étagère est une petite **scène 3D dessinée par la carte graphique** (WebGL, avec la bibliothèque three.js) :
le jeu choisi au centre, de face et agrandi, les autres tournés de chaque côté, flottant devant le fond
du hub (la lampe à lave, ou une image du jeu). Seule la jaquette choisie est éclairée. C'est le carrousel de la DA principale ;
les trois DA de test ont des jaquettes plates ([L'accueil](./accueil.md)).

## Ce que voit le joueur

- Chaque jeu est une **carte** : sa jaquette, aux coins arrondis, avec un contour neutre à peine visible. Pas de
  boîtier, pas de tranche, et plus de bord en verre depuis le 22/12/2026.
- La carte du centre **flotte au rythme de la lave** (plus lentement si le fond bouge « Lentement »), les autres ondulent à peine ;
  un éclat de lumière la balaie. En 3D, elle pivote un peu pour suivre la souris ; **à plat**, elle ne bouge pas (demande
  d'Isaac).
- **Seule la carte choisie est éclairée** : une **lueur** courte aux couleurs de sa jaquette, la même des quatre côtés,
  un **trait clair** très fin sur son contour, et une **ombre** qui la détache du fond. D'un jeu à l'autre, la lueur
  s'éteint et s'allume en douceur ; en défilant vite, elle n'a pas le temps de s'allumer sur les jeux traversés.
- **Les autres cartes gardent leurs vraies couleurs**, juste un peu en retrait sous un léger voile sombre. Ni bord ni
  reflet coloré : le fond derrière elles ne les teinte plus.
- Les ombres sont teintées par la palette, plus noires. Plus de sol ni de reflet depuis la nouvelle DA.
- Derrière l'étagère (son fond est transparent), la [lampe à lave](./apparence.md).
- Des **badges** sur les cartes (ex. « Nouveau » pendant 24 h après l'ajout, « Non installé »).
- **Un jeu qui s'installe reprend ses couleurs.** Pas installé, sa carte est grise. Pendant le téléchargement, les couleurs
  **montent de bas en haut**, avec un trait fin au-dessus, et « 42 % » remplace « NON INSTALLÉ ». En pause ou en attente, le
  trait s'éteint. Annulé : la carte redevient grise. Voir
  [Installer un jeu et suivre les téléchargements](./installations.md).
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
| [textures.ts](../../src/renderer/src/shelf3d/textures.ts) | Dessine **une fois** les images de chaque carte (la jaquette et ses badges, son ombre) dans des `<canvas>` |
| [cardAura.ts](../../src/renderer/src/shelf3d/cardAura.ts) | Ce qui entoure la carte choisie, et elle seule : son ombre, sa lueur, son trait clair |
| [downloadFill.ts](../../src/renderer/src/shelf3d/downloadFill.ts) | Les couleurs qui montent sur la carte d'un jeu qui s'installe |
| [lavaLink.ts](../../src/renderer/src/lava/lavaLink.ts) | L'horloge du fond animé, que l'étagère suit |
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

### La lueur de la carte choisie

Tout part de la **carte**, jamais du fond (`cardAura.ts`). Pour chaque pixel autour d'elle, la carte graphique calcule sa
**distance au bord** de la carte (coins arrondis compris), et la lueur ne dépend que de cette distance : forte contre
la carte, elle vaut exactement zéro au bout de sa largeur. Elle est donc la même tout autour, devant une image comme
devant un fond animé.

| Réglage | Valeur | Ce que c'est |
| --- | --- | --- |
| `GLOW_FORCE` | 0,4 | La force de la lueur contre la carte |
| `GLOW_WIDTH` | 0,136 | Sa largeur (part de la largeur de la carte) |
| `LINE_FORCE` | 0,4 | La force du trait clair |
| `SHINE` (`ShelfScene.ts`) | 0,47 | La force de l'éclat qui balaie la jaquette, et du reflet de la souris |
| `FOCUS_SCALE` (`ShelfScene.ts`) | 1,36 | De combien la carte choisie grandit |

La taille est celle de la proposition « En avant » de la maquette ; les quatre autres, les curseurs réglés par Isaac.

- **Sa couleur** est la teinte de la jaquette, éclaircie et adoucie (`setAuraColor` : la jaquette est réduite à 24 × 36
  pixels, les pixels vifs et clairs comptent le plus). Jeu pas installé : jaquette grisée, donc lueur grisée. Pas de
  jaquette : la teinte du fond coloré tiré du nom du jeu.
- **Elle s'allume et s'éteint avec un ressort sans rebond**, en partant de l'arrêt (`LIGHT_UP`, `LIGHT_DOWN`).
- **Elle passe derrière toutes les cartes** (dessinée la première) : jamais une trace de couleur sur les voisines.

Le pourquoi : [décision 0059](../decisions/0059-lueur-de-la-jaquette-choisie.md).

### Les couleurs qui montent pendant un téléchargement

La carte grise reste dessous. [downloadFill.ts](../../src/renderer/src/shelf3d/downloadFill.ts) pose juste devant elle une
« plaque » : la même jaquette, en couleurs, montrée seulement jusqu'au niveau déjà arrivé.

- **Le niveau glisse** vers le vrai pourcentage au lieu de sauter d'un cran à chaque seconde.
- **Le pourcentage est une petite image à part** : lui seul est redessiné quand il change, pas toute la jaquette.
- **À la fin**, la plaque arrive en haut, puis s'efface. Dessous, la carte est déjà en couleurs : rien ne saute.

### L'étagère suit l'horloge du fond

Le fond animé et l'étagère sont deux dessins séparés, posés l'un sur l'autre. Le fond écrit son **horloge** dans un petit
objet partagé, `lavaLink.ts`, et la carte du centre monte et descend à ce rythme. Réglage « Il bouge » (Paramètres → Allure,
sous « Fond animé ») : sur « Lentement », elle flotte au ralenti ; sur « Pas du tout » (ou fond en pause sous une image), elle
garde son propre tempo, elle ne s'arrête pas.

Jusqu'au 22/12/2026, ils échangeaient aussi de la lumière ([décision 0026](../decisions/0026-etagere-et-lave-liees.md)).

### Ce que l'étagère fait pour les autres écrans

- **Menu sous le hub** ([Le menu sous le hub et le bandeau](./etages-du-hub.md)) : quand on y descend, le cadre de l'étagère
  rapetisse et va en haut à gauche, en CSS ([pile.ts](../../src/renderer/src/shelf3d/pile.ts) calcule de combien). `setDimmed`
  prévient l'étagère : elle range ses cartes en une petite pile derrière celle du jeu choisi (`fold`, une « vague » : chaque
  carte part de là où elle en est, une après l'autre en partant de la carte choisie, d'un seul mouvement qui ralentit). La
  lueur, accrochée à la carte choisie, la suit. `restCard` donne la place de la carte du jeu choisi **au repos**, même quand
  elle est en pile ou en chemin.
- **Avant-lancement** ([L'avant-lancement](./avant-lancement.md)) : `setStaged` décale la boîte du centre à gauche
  (un peu plus haut, plus grande, tournée vers ses infos) et écarte les autres cartes, avec la même sorte de vague.
- **Animations de lancement au choix** ([Les animations de lancement](./animations-de-lancement.md)) : `setFilmed` leur
  donne les cartes. À chaque image, c'est [box.ts](../../src/renderer/src/film/box.ts) qui dit où va chacune
  (`stageCard`) ; à la fin, l'étagère les reprend là où elles sont. Le canvas couvre alors **tout l'écran**, même
  carrousel au milieu (`wholeScreen`, `Shelf.tsx`) : la boîte voyage loin de sa zone. `photo` rend la boîte seule, pour le
  rideau, avec ses bords posés pile sur des pixels de l'écran : une photo décalée d'un demi-pixel serait un peu floue.
- **La boîte devient la jaquette de la fiche** ([Panneau de détails](./panneau-de-details.md)) : `snapshotSelected`
  prend une photo de la boîte du centre telle qu'elle est dessinée (la scène redessinée avec elle seule, recopiée,
  puis redessinée normalement), `setHandoffHidden` la cache sans arrêter de calculer sa place (sa photo vole, puis
  revient en suivant sa vraie place), `setLiveSnapshot` reprend la photo à chaque image pendant le retour.

## Pièges et choses à savoir

- **Fenêtre qui change de taille : jamais toutes les cartes d'un coup.** Le dessin d'une carte dépend un peu de la taille
  de la fenêtre (badges, arrondis). Avant, les 240 cartes d'Isaac étaient refaites et envoyées ensemble à la carte
  graphique : hub bloqué plusieurs secondes en passant en plein écran. Maintenant (`refreshFronts`) : les cartes qu'on
  voit d'abord, **une par image**, chacune attendant que la carte graphique ait fini la précédente (`hurryUp`,
  `gpuFree`) ; les autres ensuite, quand l'appli n'a rien à faire. En attendant, l'ancien dessin reste très présentable.
- **Changer la taille du canvas l'efface** : l'étagère se redessine tout de suite après (`redrawNow`), sinon les cartes
  disparaissaient un instant.
- **Ne jamais reprendre la couleur du FOND pour éclairer les cartes.** C'était le cas jusqu'au 22/12/2026 : chaque carte
  prenait la couleur de l'image du jeu derrière elle, lue **sans le voile sombre** posé dessus à l'écran. Sur
  Cyberpunk : du jaune vif à gauche (là où, à l'écran, on ne voyait que du noir), et rien à droite, devant le
  personnage. La lueur « n'allait pas jusqu'au bout » (Isaac), et toutes les cartes brillaient.
- **Lumière douce, exprès** : les premiers réglages, plus forts, faisaient « discothèque » (mot d'Isaac), et la grande
  lueur jaune était encore « un peu too much ».
- **Pas de lave devant les cartes** : des gouttes floues qui montaient devant les cartes de côté ont été essayées,
  puis retirées à la demande d'Isaac (voir [décision 0026](../decisions/0026-etagere-et-lave-liees.md)).
- **Plus de grain par-dessus l'écran** : un grain très léger et des coins assombris recouvraient la lave et les
  cartes, en option. Retirés le 21/12/2026 à la demande d'Isaac
  (voir [décision 0026](../decisions/0026-etagere-et-lave-liees.md)).
- **Changer de [langue](./langues.md) redessine les boîtes petit à petit** (`redrawSoon`, `REDRAW_BUDGET_MS`) : « NON
  INSTALLÉ » et « NOUVEAU » sont peints sur la jaquette. Plus de 200 boîtes refaites d'un coup figeaient l'écran une
  seconde ; maintenant, 4 ms de travail par image au plus, en commençant par celles du centre.
- **La lueur s'éteint pendant le lancement**, avant que la carte n'arrive à sa place : elle rejoint l'image fixe de
  l'écran de chargement, qui n'a pas de lueur. Sinon, on verrait un saut au passage de l'une à l'autre.
- **Au milieu en grand, la taille de la carte choisie est écrite à deux endroits** : `FOCUS_SCALE` (`ShelfScene.ts`) et
  `--focus-scale` (`styles.css`). Ils doivent rester égaux, sinon la carte touche les onglets ou les infos du jeu. (Aux autres
  places, elle ne l'est qu'à un seul : [la taille des jaquettes](./carrousel-et-fond.md#la-taille-des-jaquettes). Et sur un
  écran bas, la carte rétrécit un peu plus vite que l'écran :
  [sur un petit écran](./carrousel-et-fond.md#au-milieu-en-grand-sur-un-petit-ecran).)

::: danger Ne jamais revenir aux boîtes en 3D CSS
Au début, chaque boîte était faite de `<div>` en 3D CSS (`preserve-3d`, `box-reflect`…). Le processeur devait
recalculer environ 500 éléments à chaque image : jusqu'à 1,75 cœur sur un écran 174 Hz, l'appli ramait. D'où le
passage au WebGL (voir [la décision](../decisions/0001-etagere-en-webgl.md)).
:::

- **Deux cartes graphiques** (PC portables) : Windows donne souvent la plus faible aux applis. `index.ts` demande la
  plus puissante (`force_high_performance_gpu`).
- **Couleurs de la palette** : une seule chose les suit encore dans l'étagère, les ombres (la couleur la plus froide de
  la palette, très assombrie : `setShadowColor`, appelé par `Shelf.tsx` à chaque changement de palette).
- **Le canvas dépasse au-dessus de l'étagère** (`TOP_ROOM`, 100 px, en fondu) : sans ça, la lueur et l'ombre de
  la carte du centre étaient coupées net, une ligne droite bien visible. Comme ce bord passe sur les
  onglets des bibliothèques, le canvas laisse passer la souris (`pointer-events: none`) : les clics et le survol
  sont écoutés par `.cf-stage`, puis `hitTest` trouve la carte.
- **La zone de l'étagère doit laisser passer ces 100 px** : c'est le `clip-path: inset(-100px 0 0 0)` de `.shelf-scroll`
  (`launchStage.css`). Avec `inset(0)`, carrousel au centre, le trait droit revenait juste sous les onglets
  (22/12/2026). Le mur, lui, garde `inset(0)` : carrousel au centre, ses rangées doivent s'arrêter juste sous
  les onglets, pas passer derrière leurs mots.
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
