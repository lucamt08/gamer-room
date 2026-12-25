# Les étages et le bandeau du hub : la croix autour du carrousel

**Mots-clés :** étages, bandeau, croix, tiroirs, sous-catégories, menu, sous le carrousel, au-dessus du carrousel,
tuiles, icônes, rail, profondeur, stick vers le bas, stick vers le haut, bouton Menu, Rechercher, Amis, Son,
Paramètres, Plein écran, Nouveautés, Jeux gratuits, Actus, Promos, Magasin, Meilleurs prix, Clés en promo, Carnet, Mon avis,
Bibliothèques, Ajouter des jeux, Musique,
Mes applis, Jeu en cours, jeu choisi, fiche du jeu, éventail, jaquettes, animations, ressort, repli des cartes,
menu console, raccourcis (ancien), menu rapide (ancien), souris, poignée « Menu », glisser vers le haut, molette,
tiroir qui se referme, ligne sous le bandeau, case « Téléchargements », anneau qui se remplit

**Fichiers :**
[floorList.ts](../../src/renderer/src/floors/floorList.ts) ·
[HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) ·
[FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) ·
[floors.css](../../src/renderer/src/floors/floors.css) ·
[bandList.ts](../../src/renderer/src/floors/bandList.ts) ·
[HubBand.tsx](../../src/renderer/src/floors/HubBand.tsx) ·
[band.css](../../src/renderer/src/floors/band.css) ·
[downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts) ·
[sections.ts](../../src/renderer/src/home/sections.ts) ·
[TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[useDragScroll.ts](../../src/renderer/src/input/useDragScroll.ts) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[uiSounds.ts](../../src/renderer/src/uiSounds.ts)

## En une phrase

Dans la DA principale (l'étagère en carrousel), le hub est une **croix** : au milieu le carrousel (gauche / droite
choisissent un jeu), **en haut un bandeau** pour « toi et l'appli » (Rechercher, Amis, Son, Paramètres, Plein écran),
**en bas des étages** pour ce qu'il y a à voir et à jouer, comme le menu d'une console. Ce qui se ressemble est rangé
dans des **tiroirs**, pour que chaque rangée reste courte.

## Ce que voit le joueur

### En bas : les étages

Un coup de stick vers le bas et le carrousel **remonte** en petit en haut de l'écran ; en dessous apparaissent les
étages, des rangées de tuiles avec de grandes icônes. **À la souris**, tout en bas au milieu de l'écran, une petite
poignée discrète, **« MENU »** et une flèche vers le bas, y mène aussi (un clic, ou la molette vers le bas dessus) ;
de même qu'un coup de souris **vers le haut** sur le carrousel (bouton enfoncé, comme on tire un tiroir). Une fois
dans les étages, la **molette** passe d'un étage à l'autre, n'importe où sur l'écran, et vers le haut elle ramène aux
jeux. De haut en bas :

| Étage | Ce qu'il contient |
| --- | --- |
| **Jeux** | Le carrousel (l'étagère en 3D) |
| **Jeu en cours** | Seulement pendant une partie (hub ouvert avec le bouton Xbox / PS) : Reprendre, Forcer la fermeture |
| **Le jeu choisi** (son nom) | Sa fiche (sa jaquette : succès, extraits, actus), **Mon avis** (sa note dans le [carnet](./carnet.md), ou « Noter ce jeu »), Modifier, Jaquette |
| **Nouveautés** | Trois tiroirs, **Jeux gratuits** (Epic), **Actus**, **Promos Steam**, puis « Toutes les nouveautés » |
| **Bibliothèques** | Une tuile par bibliothèque, avec ses 3 premières jaquettes en éventail (Tous les jeux, Installés, Steam…), puis le tiroir **Ajouter des jeux** (Jeux de ce PC, Ajouter un jeu (.exe), Gérer la bibliothèque) |
| **Musique** | Le **Lecteur** (ce qui joue, playlists, Spotify et Apple Music sur le web, voir [Musique et vocal](./musique-et-vocal.md)), le tiroir **Mes applis** (Spotify, Deezer, Apple Music, Discord…), les Radios, YouTube Music |

Le **Magasin** et le **Carnet de jeux** ne sont plus des étages (19/12/2026) : ils ont chacun leur page en plein
écran, à côté des jeux, à une gâchette du carrousel. Voir [Les pages du hub](./pages-du-hub.md).

- **L'étage choisi** est au milieu de l'écran. **Celui du dessous se devine**, plus petit et plus pâle : on sait
  qu'il y a encore quelque chose plus bas (c'est la « profondeur »). Ceux du dessus s'effacent.
- **Trois allures de tuile** : un **bouton rond** avec une grande icône (Modifier, Radios…), un **éventail de
  jaquettes** (bibliothèques, fiche du jeu) ou une **carte avec une image** (Nouveautés). Jamais de grand carré vide
  avec une petite icône dans un coin (essayé d'abord : « des gros carrés vides », a dit Isaac).
- **La tuile choisie** grandit avec un petit **rebond**, s'entoure d'un anneau blanc et d'une lueur de la couleur de
  la palette qui **respire** doucement, un reflet passe dessus, et son icône fait un petit saut et **se dessine**
  trait par trait dans les couleurs de la palette. Ses **voisines s'écartent** un peu pour lui faire de la place.
  Un éventail **s'ouvre** (les jaquettes de derrière s'écartent et tournent), une image de carte avance lentement.
- **Des nouvelles sur les tuiles** : une pastille ou un sous-titre dit ce qu'il y a dedans (« 2 jeux sur Epic »,
  « 6 promos »), et le titre de l'étage Nouveautés le résume (« 1 jeu gratuit · 6 promos »).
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

### Les tiroirs

Un **tiroir** est une tuile qui en range plusieurs : « Jeux gratuits » range les jeux offerts, « Mes applis » range
Spotify, Deezer, Discord… Sur la tuile, des cartes empilées derrière elle le montrent.

- Quand on **s'arrête** sur un tiroir, son contenu **se devine juste en dessous**, pâle, sans rien valider : on voit ce
  qu'il y a dedans avant d'y entrer. La rangée glisse s'il le faut pour qu'on le voie en entier.
- **A** (ou un clic) **y entre** : les éléments s'allument, gauche / droite les choisissent, A ouvre celui qui est
  choisi. La tuile du tiroir reste allumée en « parent ».
- **Haut, B**, ou **gauche** sur le premier élément **ressortent** sur la tuile.
- **Bas va TOUJOURS à l'étage suivant**, même sur un tiroir, même dedans : un tiroir ne bloque jamais la descente.
- Un groupe d'un seul élément n'est pas un tiroir : l'élément prend sa place directement (un seul jeu gratuit = sa
  carte). Un groupe vide n'apparaît pas.

### En haut : le bandeau

En haut à droite, dans la barre du haut, cinq cases : **Rechercher · Amis · Son · Paramètres · Plein écran**.

- **Stick (ou croix) vers le haut** depuis le carrousel : le bandeau **s'allume**, le carrousel recule un peu, et la
  case où l'on était la dernière fois (la première fois : Amis) s'allume. **Son tiroir se déroule** dessous tout seul,
  sans rien valider :

  | Case | Son tiroir |
  | --- | --- |
  | **Rechercher** | Pas de tiroir : A ouvre la recherche |
  | **Amis** | Partie vocale, **Leurs avis** (le fil du [carnet](./carnet.md)), puis les amis en ligne (4 au plus, puis « N autres en ligne ») ; un point de couleur sur la case quand un ami est en ligne ou qu'on est invité |
  | **Son** | Le volume, puis les sorties du son de Windows (une coche sur celle par où le son sort) : A en choisit une |
  | **Paramètres** | Un onglet des Paramètres par ligne (Général, Apparence, Mes manettes, Réglages manette, Clavier / Souris, Bibliothèques, Sauvegardes, et « Language » avec un globe, voir [Les langues](./langues.md)) |
  | **Plein écran** | Pas de tiroir : A passe le hub en fenêtre ou en plein écran (comme `F11`) |

- **Une sixième case, seulement pendant que des jeux [s'installent](./installations.md)** : la première à gauche. Une flèche
  dans un **anneau qui se remplit**, avec « 42 % » : on voit où ça en est, même en regardant un autre jeu. L'anneau
  **respire** quand le magasin se prépare, et perd sa couleur en pause. Plusieurs jeux à la fois : leur nombre est sur la
  case. Son tiroir donne une ligne par jeu (jaquette, « Installation 42 % · Encore 12 min », jauge) ; A **va sur ce jeu**.
  Tout est arrivé : la case s'efface.

- **Gauche / droite** changent de case. **Bas** entre dans le tiroir puis le descend ; tout en bas (ou sur une case
  sans tiroir), bas **ramène aux jeux**. Haut remonte dans le tiroir. **B** ressort du tiroir, puis ramène aux jeux.
- **Au repos, à la manette**, le bandeau n'est qu'une petite rangée d'icônes discrètes ; leurs noms se déplient quand
  il s'allume. Au clavier et à la souris, les noms sont toujours écrits.
- **À la souris** : se **poser** sur une case déroule son tiroir (passer vite sur le bandeau n'ouvre rien), un clic
  sur la case le déroule tout de suite, un clic sur un élément = le choisir (il s'allume sur place, sans
  grossir : agrandi, il dépassait du tiroir). On peut **descendre** dans le tiroir,
  même en biais en passant sur une case voisine : il ne se referme pas. La souris partie, il attend un tout petit peu
  (elle revient peut-être), puis se replie.
- Dans les étages, le bandeau s'efface : on regarde en bas.

### Les commandes

| Action | Clavier / souris | Manette |
| --- | --- | --- |
| Descendre dans les étages | `↓`, clic (ou molette vers le bas) sur la poignée « MENU » en bas de l'écran, coup de souris vers le haut sur le carrousel, clic sur « ☰ Menu » | Stick gauche ou croix vers le bas, ou bouton Menu ☰ |
| Changer d'étage | `↑` / `↓`, molette (n'importe où), clic sur le rail ou sur l'étage du dessous | Haut / bas |
| Choisir une tuile | `←` / `→`, ou passer la souris dessus | Gauche / droite |
| Ouvrir la tuile, entrer dans un tiroir | `Entrée`, ou clic | A / Croix |
| Ressortir d'un tiroir | `Échap`, `↑` | B / Rond, haut |
| Revenir aux jeux | `Échap`, `↑` tout en haut, molette vers le haut, clic sur le carrousel remonté, 2e clic sur « ☰ Menu » | B / Rond, bouton Menu ☰, haut tout en haut |
| Allumer le bandeau | `↑` depuis le carrousel, ou poser la souris sur une case | Stick gauche ou croix vers le haut |
| Dans le bandeau | `←` / `→` (cases), `↓` / `↑` (tiroir), `Entrée`, `Échap` | Gauche / droite, bas / haut, A, B |

Le bouton Menu ☰ mène directement au premier étage (pendant une partie, « Jeu en cours » ; sinon le jeu choisi).
La fiche du jeu s'ouvre aussi depuis l'étage du jeu (tuile « Fiche du jeu »), en plus du bouton View.
LB / RB (bibliothèques), Rechercher (`Ctrl+F`, L3) et LT / RT (les [pages](./pages-du-hub.md) Carnet et Magasin)
marchent aussi depuis les étages et le bandeau.

## Comment ça marche

- **Ce que contiennent les étages** : [floorList.ts](../../src/renderer/src/floors/floorList.ts)
  (`useHubFloors`). Il reprend **les sections de la « Nouvelle DA »** ([sections.ts](../../src/renderer/src/home/sections.ts),
  voir [L'accueil](./accueil.md)) : une seule liste pour les deux accueils. Ajouter une tuile dans une section
  l'ajoute aux deux. floorList.ts ne fait que les **ranger** en étages et en tiroirs.
- **Les tiroirs** : une tuile avec des `items` (`FloorTile.items`). La fonction `drawer()` de floorList.ts les
  fabrique : aucun élément → pas de tiroir, un seul → l'élément lui-même, sinon une tuile qui les range. Les
  Nouveautés sont triées par leur `group` (`'free'`, `'articles'`, `'deals'`), un petit champ ajouté aux tuiles de
  sections.ts (la Nouvelle DA ne s'en sert pas).
- **Ce que contient le bandeau** : [bandList.ts](../../src/renderer/src/floors/bandList.ts) (`useHubBand`). Les mêmes
  tuiles de sections.ts (Partie vocale, onglets des Paramètres), plus les amis en ligne et les sorties du son,
  demandées au processus principal (`audioOutputs`, `audioVolume`) seulement quand le bandeau s'allume, et relues
  après un changement de sortie. La case des téléchargements vient de
  [downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts).
- **L'affichage** : [HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) pour les étages,
  [HubBand.tsx](../../src/renderer/src/floors/HubBand.tsx) pour le bandeau (posé dans la barre du haut par
  [TopBar.tsx](../../src/renderer/src/components/TopBar.tsx)). Les rangées sont empilées ; chacune reçoit sa place par
  rapport à l'étage choisi (`--offset` : 0 = lui, 1 = celui du dessous…), et
  [floors.css](../../src/renderer/src/floors/floors.css) en déduit sa position, sa taille et sa transparence. Chaque
  tuile est dans une « case » (`.floor-slot`) qui porte la cascade et l'écart des voisines, avec son tiroir dessous
  (`.floor-drawer`). Un tiroir ouvert repousse les étages du dessous (`--drawer-room`, `--row-push`). Une rangée trop
  longue glisse de côté pour garder la tuile choisie (ou l'élément choisi de son tiroir) à l'écran.
- **La navigation** est dans `onAction` d'[App.tsx](../../src/renderer/src/App.tsx), juste après les fenêtres :
  - dans les étages (`floor > 0`) : `floorFocus` (la tuile choisie de chaque étage) et `floorDrawer` (l'élément
    choisi dans le tiroir, -1 = sur la tuile) ;
  - dans le bandeau : `bandFocus` (la case, `null` = il dort), `bandItem` (l'élément du tiroir) et `bandAwake`
    (allumé au clavier / à la manette, et pas seulement survolé : c'est lui qui fait reculer le carrousel, classe
    `band-open` sur `.app`). Les autres boutons (LB / RB, Rechercher, Menu…) éteignent le bandeau et gardent leur effet.
- **Le carrousel qui remonte** : son cadre (`.shelf-scroll`) est déplacé et rapetissé en CSS (classe
  `floors-open` sur `.app` ; `--floor`, l'étage où l'on est, le rapetisse encore un peu à chaque étage). En même
  temps, l'étagère 3D est prévenue (`ShelfScene.setDimmed`) :
  - elle **replie ses cartes** (`fold`, de 0 à 1) : les cartes de côté se rapprochent du centre, reculent et
    tournent un peu plus. C'est une **vague** (`FOLD_IN`, `FOLD_OUT`) : chaque carte va de sa valeur ACTUELLE à la
    cible, en un seul mouvement qui ralentit, avec un petit retard d'autant plus grand qu'elle est loin du centre.
    Le repli part de l'arrêt (`SETTLE`, un ressort sans rebond) : avec une courbe qui démarre à pleine vitesse, les
    premières cartes « sautaient » derrière celle du centre ;
  - au retour, les cartes se redéploient en partant de l'arrêt elles aussi (`SETTLE`). Jusqu'au 19/12/2026, c'était
    la courbe `RETURN_EASE`, celle des cartes qui reviennent de HORS de l'écran après une partie : des cartes repliées,
    donc visibles, repartaient d'un coup à pleine vitesse.
    Avant (16/12/2026), une courbe à rebond (`SNAP`) par carte, décalées l'une après l'autre, faisait **trembler** le
    redéploiement (aucune image perdue : c'étaient les rebonds qui se chevauchaient), et la valeur sautait si on
    remontait avant la fin du repli ;
  - la lueur du jeu choisi reste allumée : accrochée à sa carte, elle monte et rapetisse avec elle.
- **Les courbes « ressort »** (`--floor-ease`, `--floor-ease-soft`, `--floor-ease-pop`, en haut de
  [floors.css](../../src/renderer/src/floors/floors.css)) : la fonction CSS `linear()` reprend les points d'un vrai
  ressort amorti, calculés une fois pour toutes. Seules des propriétés que la carte graphique anime seule bougent
  (`transform`, `translate`, `opacity`). Le bandeau ([band.css](../../src/renderer/src/floors/band.css)) se sert
  des mêmes.
- **L'allure d'une tuile** vient de ce qu'elle a : `image` → carte, `covers` (jaquettes, données par App.tsx pour
  chaque bibliothèque et pour le jeu choisi) → éventail, sinon → bouton rond. Le genre de l'étage (`kind`) ne
  décide plus de l'allure.
- **La cascade** : chaque tuile a son rang (`--i`) et son écart avec la tuile choisie (`--d`, qui fait s'écarter
  les voisines). Les tuiles suivent leur rangée par des transitions avec un retard selon leur rang ; une tuile qui
  apparaît sur l'étage où l'on est (Nouveautés qui arrivent d'Internet) monte aussi grâce à `@starting-style`. Les
  éléments d'un tiroir arrivent de la même façon (`--j`).
- **Les icônes** : [FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) reprend les dessins au trait de
  [TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) (dessinés pour Gamer Room, aucun logo de marque) et pose
  par-dessus le même trait en dégradé de la palette. `pathLength="1"` permet d'animer le trait « qui se dessine »
  sans connaître sa vraie longueur.
- **Les fenêtres naissent de la tuile** (comme de tout bouton, `morph.ts`) : la tuile, la case du bandeau ou
  l'élément de tiroir choisi porte la classe `pad-focus`. En refermant la fenêtre, on retrouve l'endroit où l'on était.
- **Un jeu qui se lance** (ou « Reprendre ») ramène d'abord sur le carrousel, bandeau éteint : la carte du jeu part
  de sa vraie place.

## Pièges et cas particuliers

- ⚠️ **Bas ne s'arrête jamais dans un tiroir.** Sur la première maquette, bas entrait dans le tiroir de la tuile
  choisie (Nouveautés → Jeux gratuits → ses jeux) : Isaac l'a refusé, « ça bloque la fluidité ». On y entre avec A ;
  bas passe toujours à l'étage suivant. Le bandeau, lui, garde bas pour descendre dans son tiroir (c'est une liste
  verticale, et rien n'est en dessous à part les jeux).
- ⚠️ **Deux fichiers ne doivent pas avoir le même nom à la casse près** : `HubFloors.tsx` (l'affichage) et la liste
  des étages s'appelaient d'abord `hubFloors.ts`. Windows ne fait pas la différence entre majuscules et minuscules :
  TypeScript confondait les deux. D'où le nom `floorList.ts` (et `bandList.ts` / `HubBand.tsx` pour le bandeau).
- **Pas de flou sur les tuiles** (`backdrop-filter`) : une vingtaine de tuiles floutées par-dessus la lave, qui
  bougent en même temps, coûteraient trop cher à la carte graphique. Un voile sombre sous les rangées suffit pour
  bien lire le texte. Les tiroirs des étages sont un verre teinté sans flou, pour la même raison. Au lancement d'un
  jeu, les étages ne sont pas floutés non plus (le flou sur tout l'écran pendant une animation est lourd, voir
  `floors.css`).
- **La lave ne bouge pas avec le carrousel** : seul le carrousel remonte (ou recule, pour le bandeau). Faire bouger la
  lave avec l'étagère a déjà été essayé et refusé (ça donnait mal à la tête).
- Les étages et le bandeau n'existent que dans la DA principale (`App.tsx`). Les DA de test (Nouvelle DA, Cinéma,
  Pop, `AppConsole.tsx`) ont leur propre accueil, avec les mêmes sections.
- Les Nouveautés ne sont demandées à Internet qu'à la **première descente** dans les étages (pas au démarrage).
- ⚠️ **La souris ne choisit une tuile que si elle BOUGE** (`onMouseMove` avec `movementX` / `movementY`, pas
  `onMouseEnter`), dans les étages, les tiroirs et le bandeau. Avant, une souris posée immobile au milieu de l'écran
  « volait » le choix de la manette : quand une rangée glisse sous la flèche, le navigateur envoie de faux mouvements
  de souris (sans déplacement), et la tuile passée dessous devenait la tuile choisie.
- **Les noms du bandeau ne se plient qu'à la manette** : à la souris, des cases qui changent de largeur sous la flèche
  la feraient passer d'une case à l'autre toute seule. Seul cas : le tout premier mouvement de souris après la
  manette déplie les noms, et la case visée peut glisser un peu.
- **La case des téléchargements arrive à gauche de toutes les autres** : les rangs changent. La case choisie est donc
  décalée d'un cran en même temps (`App.tsx`), sinon on se retrouverait sur sa voisine.
- **Le tiroir du bandeau passe devant les onglets des bibliothèques** : ils sont juste sous la barre du haut et plus
  loin dans la page, ils le recouvraient. La barre du haut monte d'un cran quand un tiroir est ouvert
  (`.topbar:has(.band-slot.is-open)`, band.css).
- **Un tiroir du bandeau se déroule en grandissant** (sa vraie hauteur, une grille de `0fr` à `1fr`), jamais avec une
  découpe (`clip-path`) ni en fondu : c'est du verre, et il doit flouter dès son premier pixel. Quand on passe à une
  autre case, l'ancien tiroir disparaît d'un coup et seul le nouveau se déroule (sinon, en passant vite, plusieurs
  tiroirs à moitié roulés s'empilaient). L'histoire : [Apparence](./apparence.md), « Un verre ne floute que si… ».
- **Les tiroirs du bandeau s'alignent sur le bord DROIT de leur case** : le bandeau est à droite de l'écran, un tiroir
  aligné à gauche sortait de l'écran.
- ⚠️ **A dans le tiroir « Son » change la sortie du son de TOUT le PC** (comme le menu Son). Un test automatique ne
  doit jamais y appuyer sur A (le robot de test des étages n'appuie sur A que dans les étages).
- **Carrousel à une autre place que celle du début** (Paramètres → Apparence) : les cartes se replient en paquet
  serré et les infos du jeu attendent leur place à la remontée, voir
  [Le carrousel et le fond du hub](./carrousel-et-fond.md), « Les étages, à toutes les places ».
- **Le carrousel ne remonte pas plus haut** à chaque étage, il rapetisse seulement : sinon il passait sous les
  onglets des bibliothèques.
- ⚠️ **Le voile sombre sous les étages est À CÔTÉ de `.hub-floors`, pas dedans** (`.hub-floors-veil`,
  `HubFloors.tsx`). Il était son `::before` : quand une fenêtre s'ouvre, le hub rétrécit (`html.window-open`), le
  voile rétrécissait avec lui et laissait une **bande claire sur les bords** de l'écran (vu à l'ouverture du
  Lecteur, 18/12/2026). À part, il reste sur toute la largeur et s'assombrit seulement.
- **Les ronds avec une pile derrière** (tuile « Mes applis ») : la pile d'icônes est découpée par un masque rond
  (`mask-image`) juste à la taille du rond (`--disc-size`). Avant, le rond de la pile se voyait à l'intérieur du
  rond de la tuile : un double cercle.
- ⚠️ **Le bandeau n'est jamais à moitié transparent** (`opacity` < 1) : seulement ses icônes et ses noms. Un parent
  pas tout à fait opaque empêche le verre de son tiroir de flouter : le tiroir paraissait « très transparent, puis
  flouté ». Le tiroir s'ouvre en se déroulant (sa hauteur grandit), sans fondu, pour la même raison (voir
  [Apparence](./apparence.md), le verre).
- ⚠️ **Un tiroir du bandeau se replie en ACCÉLÉRANT et disparaît à l'instant même où il est plié** (`band.css`,
  `--band-fold`, `visibility` au bout des 0,2 s). Il se repliait en ralentissant (la courbe douce des ouvertures) : plié
  en 0,1 s, il restait encore 0,2 s à l'écran réduit à son bord et à son reflet, **un trait clair sous le bandeau**.
  En passant vite la souris sur le bandeau, ce trait « popait et restait un peu » (vidéo d'Isaac du 21/12/2026). À
  l'ouverture, pareil : il n'apparaît qu'au moment où il commence à se dérouler. Et la petite marge qui laisse
  dépasser l'anneau du premier élément (`overflow-clip-margin`) n'existe que tiroir ouvert : en se repliant, rien ne
  dépasse sous le verre.
- ⚠️ **La souris ouvre un tiroir du bandeau en s'y POSANT, pas en passant** (`HubBand.tsx`) : toutes les 80 ms, on
  regarde si elle a bougé de moins de 14 px. Avant, chaque case survolée déroulait son tiroir, et un passage rapide
  laissait des tiroirs à moitié déroulés. Un tiroir déjà ouvert, glisser le long du bandeau change de case tout de
  suite (comme les menus d'un ordinateur), SAUF si la souris descend (vers le tiroir, qui s'étend sous les cases
  voisines) : là aussi elle doit se poser.
- ⚠️ **La souris sortie, le tiroir attend 320 ms avant de se replier** (`LEAVE_GRACE_MS`). Il y a un espace entre une
  case et son tiroir : en le traversant, la souris « sortait » du bandeau et le tiroir se refermait sous elle, on ne
  pouvait pas descendre cliquer dedans (Isaac, 21/12/2026). Les minuteries appellent toujours la dernière version de
  `onHover` (une `ref`), sinon elles décideraient avec l'état d'il y a 320 ms.
- ⚠️ **La poignée « MENU » est À CÔTÉ de `.hub-floors`, au-dessus du nom du jeu** (`.hub-floors-peek`, z-index 6). Le
  nom du jeu et ses boutons (`.details`, z-index 5) ont une grande marge transparente en bas de l'écran : posée dans
  les étages (z-index 4), la poignée était dessous et ne recevait aucun clic. Elle n'est là qu'au clavier et à la
  souris (à la manette, le stick), carrousel seul à l'écran (`floorsReachable`, `App.tsx`).
- **Étages ouverts, `.hub-floors` prend la souris sur tout l'écran** (`pointer-events: auto`) : la molette n'y marchait
  qu'au-dessus d'une rangée, entre deux elle ne faisait rien. Rien de cliquable n'est dessous (le carrousel et le nom
  du jeu ne prennent plus la souris pendant les étages).
- **Le coup de souris vers le haut** (`useDragScroll.ts`, `onSwipeUp`) : dès que la souris part plus vers le haut ou
  le bas que de côté, ce n'est plus un glisser de l'étagère (elle ne défile pas) ; à 8 % de la hauteur de l'écran vers
  le haut, les étages arrivent. Le clic qui suit est annulé. Il marche même si le glisser est coupé dans les
  Paramètres.
- **Chaque étage se souvient de sa tuile**, et le bandeau de sa case : en y revenant, on retrouve l'endroit où l'on
  était (comme sur une console). En changeant d'étage, on ressort du tiroir.
- **Essayé à la manette sans manette** : une fausse manette « standard » branchée dans la page (`navigator.getGamepads`
  remplacé par le protocole DevTools) a suivi tout le parcours : stick et croix, A / B, Menu ☰, LB / RB, LT / RT, L3,
  stick maintenu (répétition), puis le bandeau et les tiroirs (17/12/2026). Le hub la lit exactement comme une
  vraie (`useGamepad.ts`).

## Idées pour plus tard

- Dans le tiroir Amis : la jaquette du jeu auquel joue chaque ami.
- Dans l'étage du jeu : temps de jeu, succès, dernière partie, en tuiles.
- Garder l'étage où l'on était d'une ouverture du hub à l'autre.

Pourquoi des étages plutôt qu'un menu en liste : [décision 0032](../decisions/0032-hub-en-etages.md). Pourquoi la
croix, le bandeau et les tiroirs : [décision 0035](../decisions/0035-hub-en-croix.md). Pourquoi le Magasin et le
Carnet en sont sortis : [décision 0043](../decisions/0043-magasin-et-carnet-en-pages.md).
