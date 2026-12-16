# Les étages du hub : ce qu'il y a sous le carrousel

**Mots-clés :** étages, menu, sous le carrousel, raccourcis, tuiles, icônes, rail, profondeur, stick vers le bas,
bouton Menu, Nouveautés, Bibliothèques, Musique, Paramètres, Jeu en cours, jeu choisi, fiche du jeu, éventail,
jaquettes, animations, ressort, repli des cartes, menu console, menu rapide (ancien)

**Fichiers :**
[floorList.ts](../../src/renderer/src/floors/floorList.ts) ·
[HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) ·
[FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) ·
[floors.css](../../src/renderer/src/floors/floors.css) ·
[sections.ts](../../src/renderer/src/home/sections.ts) ·
[TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[uiSounds.ts](../../src/renderer/src/uiSounds.ts)

## En une phrase

Dans la DA principale (l'étagère en carrousel), un coup de stick vers le bas fait **remonter le carrousel** en petit
en haut de l'écran : en dessous apparaissent des **étages**, des rangées de tuiles avec de grandes icônes, comme le
menu d'une console.

## Ce que voit le joueur

Les étages, de haut en bas :

| Étage | Ce qu'il contient |
| --- | --- |
| **Jeux** | Le carrousel (l'étagère en 3D) |
| **Jeu en cours** | Seulement pendant une partie (hub ouvert avec le bouton Xbox / PS) : Reprendre, Forcer la fermeture |
| **Raccourcis** | De grands boutons ronds : Rechercher, Nouveautés, Partie vocale, Musique, Jeux de ce PC, Vue d'ensemble, Son, Paramètres |
| **Le jeu choisi** (son nom) | Sa fiche (sa jaquette : succès, extraits, actus), Modifier, Jaquette |
| **Nouveautés** | Les jeux gratuits Epic, les actus et les promos Steam, en images (une carte s'ouvre directement) |
| **Bibliothèques** | Une tuile par bibliothèque, avec ses 3 premières jaquettes en éventail (Tous les jeux, Installés, Steam…), puis Rechercher, Jeux de ce PC, Ajouter, Gérer |
| **Musique et vocal** | Les applis de musique et de vocal, les radios, YouTube Music, la partie vocale, la sortie du son |
| **Paramètres** | Un onglet des Paramètres par tuile (Général, Apparence, Réglages manette…), « Mes manettes », la sortie du son, le plein écran |

- **L'étage choisi** est au milieu de l'écran. **Celui du dessous se devine**, plus petit et plus pâle : on sait
  qu'il y a encore quelque chose plus bas (c'est la « profondeur »). Ceux du dessus s'effacent.
- **Trois allures de tuile** : un **bouton rond** avec une grande icône (Raccourcis, musique, paramètres…), un
  **éventail de jaquettes** (bibliothèques, fiche du jeu) ou une **carte avec une image** (Nouveautés). Jamais de
  grand carré vide avec une petite icône dans un coin (essayé d'abord : « des gros carrés vides », a dit Isaac).
- **La tuile choisie** grandit avec un petit **rebond**, s'entoure d'un anneau blanc et d'une lueur de la couleur de
  la palette qui **respire** doucement, un reflet passe dessus, et son icône fait un petit saut et **se dessine**
  trait par trait dans les couleurs de la palette. Ses **voisines s'écartent** un peu pour lui faire de la place.
  Un éventail **s'ouvre** (les jaquettes de derrière s'écartent et tournent), une image de carte avance lentement.
- **Des nouvelles sur les tuiles** : une pastille dit ce qu'il y a de neuf (« 1 gratuit » sur Nouveautés,
  « 2 en ligne » ou « Invitation » sur Partie vocale), et le titre de l'étage Nouveautés le résume
  (« 1 jeu gratuit · 6 promos »).
- **Un rail sur la droite**, à hauteur du carrousel remonté : un point par étage, celui où l'on est est allumé et
  porte son nom.
- **Un petit son** à chaque étage : un « fwip » qui descend quand on descend, qui monte quand on remonte.
- **Le carrousel remonte** en douceur et ses cartes **se replient** derrière celle du centre, comme un jeu de
  cartes qu'on rassemble (en partant du centre) ; plus on descend d'étages, plus il rapetisse et pâlit. Au retour,
  les cartes **se redéploient** l'une après l'autre, d'un seul mouvement qui ralentit (sans rebond).
- **Changer d'étage** : les rangées tournent un peu, comme sur un **tambour** (celle qu'on quitte bascule en haut,
  celle du dessous est penchée vers l'arrière) ; les tuiles de l'étage qui arrive montent **en cascade**, celles de
  l'étage qu'on quitte s'envolent vers le haut. Le titre de l'étage arrive de la gauche.
- Presque tout glisse avec une **courbe « ressort »** : le mouvement dépasse à peine sa cible puis s'y pose, ce qui
  le rend plus vivant qu'un simple ralenti.

### Les commandes

| Action | Clavier / souris | Manette |
| --- | --- | --- |
| Descendre dans les étages | `↓` (d'abord sur les boutons sous le jeu, puis encore `↓`), clic sur « ☰ Menu », molette | Stick gauche ou croix vers le bas, ou bouton Menu ☰ |
| Changer d'étage | `↑` / `↓`, molette, clic sur le rail ou sur l'étage du dessous | Haut / bas |
| Choisir une tuile | `←` / `→`, ou passer la souris dessus | Gauche / droite |
| Ouvrir la tuile | `Entrée`, ou clic | A / Croix |
| Revenir aux jeux | `Échap`, `↑` tout en haut, clic sur le carrousel remonté, 2e clic sur « ☰ Menu » | B / Rond, bouton Menu ☰, haut tout en haut |

Le bouton Menu ☰ mène directement aux **Raccourcis** (pendant une partie, l'étage « Jeu en cours » est au-dessus).
La fiche du jeu s'ouvre aussi depuis l'étage du jeu (tuile « Fiche du jeu », sous les Raccourcis), en plus du bouton
View.
LB / RB (bibliothèques), Rechercher et LT / RT (vue d'ensemble) marchent aussi depuis les étages.

## Comment ça marche

- **Ce que contiennent les étages** : [floorList.ts](../../src/renderer/src/floors/floorList.ts)
  (`useHubFloors`). Les Raccourcis sont écrits là ; les autres étages reprennent **les sections de la « Nouvelle
  DA »** ([sections.ts](../../src/renderer/src/home/sections.ts), voir [L'accueil](./accueil.md)) : une seule liste
  pour les deux accueils. Ajouter une tuile dans une section l'ajoute aux deux.
- **L'affichage** : [HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx). Les rangées sont empilées ; chacune
  reçoit sa place par rapport à l'étage choisi (`--offset` : 0 = lui, 1 = celui du dessous…), et
  [floors.css](../../src/renderer/src/floors/floors.css) en déduit sa position, sa taille et sa transparence. Une
  rangée trop longue glisse de côté pour garder la tuile choisie à l'écran.
- **Le carrousel qui remonte** : son cadre (`.shelf-scroll`) est déplacé et rapetissé en CSS (classe
  `floors-open` sur `.app` ; `--floor`, l'étage où l'on est, le rapetisse encore un peu à chaque étage). En même
  temps, l'étagère 3D est prévenue (`ShelfScene.setDimmed`) :
  - elle **replie ses cartes** (`fold`, de 0 à 1) : les cartes de côté se rapprochent du centre, reculent et
    tournent un peu plus. C'est une **vague** (`FOLD_IN`, `FOLD_OUT`) : chaque carte va de sa valeur ACTUELLE à la
    cible, en un seul mouvement qui ralentit, avec un petit retard d'autant plus grand qu'elle est loin du centre.
    Le repli part de l'arrêt (`SETTLE`, un ressort sans rebond) : avec une courbe qui démarre à pleine vitesse, les
    premières cartes « sautaient » derrière celle du centre ;
  - au retour, les cartes se redéploient avec la courbe `RETURN_EASE`, celle du retour des cartes après une partie.
    Avant (16/12/2026), une courbe à rebond (`SNAP`) par carte, décalées l'une après l'autre, faisait **trembler** le
    redéploiement (aucune image perdue : c'étaient les rebonds qui se chevauchaient), et la valeur sautait si on
    remontait avant la fin du repli ;
  - la lave arrête de faire la lueur derrière la carte du centre (elle suivrait la carte par à-coups, car sa place
    n'est remesurée que toutes les 250 ms).
- **Les courbes « ressort »** (`--floor-ease`, `--floor-ease-soft`, `--floor-ease-pop`, en haut de
  [floors.css](../../src/renderer/src/floors/floors.css)) : la fonction CSS `linear()` reprend les points d'un vrai
  ressort amorti, calculés une fois pour toutes. Seules des propriétés que la carte graphique anime seule bougent
  (`transform`, `translate`, `opacity`).
- **L'allure d'une tuile** vient de ce qu'elle a : `image` → carte, `covers` (jaquettes, données par App.tsx pour
  chaque bibliothèque et pour le jeu choisi) → éventail, sinon → bouton rond. Le genre de l'étage (`kind`) ne
  décide plus de l'allure.
- **La cascade** : chaque tuile a son rang (`--i`) et son écart avec la tuile choisie (`--d`, qui fait s'écarter
  les voisines). Les tuiles suivent leur rangée par des transitions avec un retard selon leur rang ; une tuile qui
  apparaît sur l'étage où l'on est (Nouveautés qui arrivent d'Internet) monte aussi grâce à `@starting-style`.
- **Les icônes** : [FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) reprend les dessins au trait de
  [TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) (dessinés pour Gamer Room, aucun logo de marque) et pose
  par-dessus le même trait en dégradé de la palette. `pathLength="1"` permet d'animer le trait « qui se dessine »
  sans connaître sa vraie longueur.
- **La navigation** est dans `onAction` d'[App.tsx](../../src/renderer/src/App.tsx), juste après les fenêtres :
  tant qu'on est dans les étages (`floor > 0`), c'est eux qui reçoivent les directions et A / B.
- **Les fenêtres naissent de la tuile** (comme de tout bouton, `morph.ts`) : la tuile choisie porte la classe
  `pad-focus`. En refermant la fenêtre, on retrouve l'étage où l'on était.
- **Un jeu qui se lance** (ou « Reprendre ») ramène d'abord sur le carrousel : la carte du jeu part de sa vraie place.

## Pièges et cas particuliers

- ⚠️ **Deux fichiers ne doivent pas avoir le même nom à la casse près** : `HubFloors.tsx` (l'affichage) et la liste
  des étages s'appelaient d'abord `hubFloors.ts`. Windows ne fait pas la différence entre majuscules et minuscules :
  TypeScript confondait les deux. D'où le nom `floorList.ts`.
- **Pas de flou sur les tuiles** (`backdrop-filter`) : une vingtaine de tuiles floutées par-dessus la lave, qui
  bougent en même temps, coûteraient trop cher à la carte graphique. Un voile sombre sous les rangées suffit pour
  bien lire le texte. Au lancement d'un jeu, les étages ne sont pas floutés non plus (le flou sur tout l'écran
  pendant une animation est lourd, voir `floors.css`).
- **La lave ne bouge pas avec le carrousel** : seul le carrousel remonte. Faire bouger la lave avec l'étagère a déjà
  été essayé et refusé (ça donnait mal à la tête).
- Les étages n'existent que dans la DA principale (`App.tsx`). Les DA de test (Nouvelle DA, Cinéma, Pop,
  `AppConsole.tsx`) ont leur propre accueil, avec les mêmes sections.
- Les Nouveautés ne sont demandées à Internet qu'à la **première descente** dans les étages (pas au démarrage).
- ⚠️ **La souris ne choisit une tuile que si elle BOUGE** (`onMouseMove` avec `movementX` / `movementY`, pas
  `onMouseEnter`). Avant, une souris posée immobile au milieu de l'écran « volait » le choix de la manette : quand
  une rangée glisse sous la flèche, le navigateur envoie de faux mouvements de souris (sans déplacement), et la tuile
  passée dessous devenait la tuile choisie.
- **Le carrousel ne remonte pas plus haut** à chaque étage, il rapetisse seulement : sinon il passait sous les
  onglets des bibliothèques.
- **Chaque étage se souvient de sa tuile** : en y revenant, on retrouve la tuile où l'on était (comme sur une console).
- **Essayé à la manette sans manette** : une fausse manette « standard » branchée dans la page (`navigator.getGamepads`
  remplacé par le protocole DevTools) a suivi tout le parcours : stick et croix, A / B, Menu ☰, LB / RB, LT / RT, L3,
  stick maintenu (répétition). Le hub la lit exactement comme une vraie (`useGamepad.ts`).

## Idées pour plus tard

- Un étage « Amis » avec les jaquettes des jeux auxquels jouent les amis en ligne.
- Dans l'étage du jeu : temps de jeu, succès, dernière partie, en tuiles.
- Garder l'étage où l'on était d'une ouverture du hub à l'autre.

Pourquoi des étages plutôt qu'un menu en liste : [décision 0032](../decisions/0032-hub-en-etages.md).
