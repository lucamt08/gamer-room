# Le menu sous le carrousel et le bandeau : la croix du hub

**Mots-clés :** menu sous le carrousel, étages, lignes, bandeau, croix, tiroirs, tambour, rotation, pile de jaquettes,
sous le carrousel, au-dessus du carrousel, stick vers le bas, stick vers le haut, bouton Menu, Ce jeu, Succès, anneau,
Clips, Sauvegardes, Faire une copie maintenant, Mon avis, Amis sur ce jeu, Actus du jeu, Fiche du jeu, Réglages, Sans bordure,
Sans launcher, Nouveautés, Jeux gratuits, Promos, Sorties, Amis, Partie vocale, Leurs avis, Musique, playlists, radios, pochettes,
Applis, Bibliothèques, éventail, À reprendre, Jamais lancés, Ajouter des jeux, Ce PC, téléchargements, disque dur, place libre,
mises à jour, manettes, Rechercher, Son, Paramètres, Plein écran, Jeu en cours, animations, ressort,
menu console, raccourcis (ancien), menu rapide (ancien), tuiles rondes (anciennes), souris, poignée « Menu », glisser vers le
haut, molette, attraper une rangée, repères, tiroir qui se referme, ligne sous le bandeau, case « Téléchargements », anneau qui
se remplit

**Fichiers :**
*Le menu :*
[HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) (le menu et sa navigation) ·
[useFloorLines.tsx](../../src/renderer/src/floors/useFloorLines.tsx) (ses lignes, dans l'ordre) ·
[floorTypes.ts](../../src/renderer/src/floors/floorTypes.ts) (de quoi une ligne est faite) ·
[FloorLine.tsx](../../src/renderer/src/floors/FloorLine.tsx) (une ligne, le tambour, le tiroir) ·
[Rail.tsx](../../src/renderer/src/floors/Rail.tsx) (une rangée) ·
[motion.ts](../../src/renderer/src/floors/motion.ts) (les ressorts) ·
[pile.ts](../../src/renderer/src/shelf3d/pile.ts) (la petite pile de jaquettes) ·
[Swap.tsx](../../src/renderer/src/floors/Swap.tsx) ·
[PieceName.tsx](../../src/renderer/src/floors/PieceName.tsx) ·
[Caption.tsx](../../src/renderer/src/floors/Caption.tsx) ·
[FloorCard.tsx](../../src/renderer/src/floors/FloorCard.tsx) ·
[FloorPoster.tsx](../../src/renderer/src/floors/FloorPoster.tsx) ·
[FloorMarks.tsx](../../src/renderer/src/floors/FloorMarks.tsx) ·
[GameTitle.tsx](../../src/renderer/src/floors/GameTitle.tsx) ·
[Picture.tsx](../../src/renderer/src/floors/Picture.tsx) ·
[Stars.tsx](../../src/renderer/src/floors/Stars.tsx) ·
[fitText.ts](../../src/renderer/src/floors/fitText.ts) ·
[floors.css](../../src/renderer/src/floors/floors.css) ·
[floorLines.css](../../src/renderer/src/floors/floorLines.css) ·
[floorCards.css](../../src/renderer/src/floors/floorCards.css) ·
[floorDrawings.css](../../src/renderer/src/floors/floorDrawings.css)<br>
*Ses lignes (un fichier chacune, et ses dessins) :*
[gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx) ·
[gameDrawings.tsx](../../src/renderer/src/floors/gameDrawings.tsx) ·
[useGameData.ts](../../src/renderer/src/floors/useGameData.ts) ·
[newsLine.tsx](../../src/renderer/src/floors/newsLine.tsx) ·
[friendsLine.tsx](../../src/renderer/src/floors/friendsLine.tsx) ·
[friendDrawings.tsx](../../src/renderer/src/floors/friendDrawings.tsx) ·
[friendCall.ts](../../src/renderer/src/floors/friendCall.ts) ·
[musicLine.tsx](../../src/renderer/src/floors/musicLine.tsx) ·
[musicDrawings.tsx](../../src/renderer/src/floors/musicDrawings.tsx) ·
[useFloorMusic.tsx](../../src/renderer/src/floors/useFloorMusic.tsx) ·
[libraryLine.tsx](../../src/renderer/src/floors/libraryLine.tsx) ·
[libraryDrawings.tsx](../../src/renderer/src/floors/libraryDrawings.tsx) ·
[pcLine.tsx](../../src/renderer/src/floors/pcLine.tsx) ·
[pcDrawings.tsx](../../src/renderer/src/floors/pcDrawings.tsx) ·
[usePcData.ts](../../src/renderer/src/floors/usePcData.ts) ·
[diskSpace.ts](../../src/main/diskSpace.ts) ·
[playingLine.tsx](../../src/renderer/src/floors/playingLine.tsx)<br>
*Le bandeau :*
[bandList.ts](../../src/renderer/src/floors/bandList.ts) ·
[HubBand.tsx](../../src/renderer/src/floors/HubBand.tsx) ·
[band.css](../../src/renderer/src/floors/band.css) ·
[FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) ·
[downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts) ·
[sections.ts](../../src/renderer/src/home/sections.ts)<br>
*Autour :*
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
**en bas un menu** pour ce qu'il y a à voir et à jouer : le jeu choisi, les nouveautés, les amis, la musique, les
bibliothèques, ce PC. Ce sont des **lignes** posées sur un **tambour** qui tourne, et **chacune a sa propre forme**.

Les lignes s'appellent aussi les **étages** du hub (leur premier nom, resté dans les autres pages de la doc).

## Ce que voit le joueur

### En bas : le menu

Un coup de stick vers le bas, et le carrousel **se range** : ses jaquettes se rassemblent en une **petite pile**, en haut à
gauche de l'écran, et la première ligne du menu arrive en dessous. **À la souris**, une petite poignée discrète, **« MENU »**
et une flèche vers le bas, y mène aussi, tout en bas au milieu de l'écran (un clic, ou la molette vers le bas dessus) ; de
même qu'un coup de souris **vers le haut** sur le carrousel (bouton enfoncé, comme on tire un tiroir), et le bouton « ☰ Menu »
en haut à gauche, dont les trois barres se croisent alors en ✕.

| Ligne | Ce qu'elle contient | Sa forme |
| --- | --- | --- |
| **Jeu en cours** | Seulement pendant une partie (hub ouvert avec le bouton Xbox / PS), devant les autres : Reprendre, Copier la sauvegarde, Forcer la fermeture | De grandes cartes avec l'image du jeu |
| **Ce jeu** | Tout ce que Gamer Room sait du jeu choisi (voir juste en dessous) | Un objet par sujet |
| **Nouveautés** | Jeux gratuits (Epic), Promos Steam, Actus, Sorties, puis « Toutes les nouveautés » | De grandes cartes avec une image |
| **Amis** | Un panneau par ami (ceux qui jouent d'abord), Partie vocale, Leurs avis ; sans ami : « Ajouter un ami » | Des panneaux penchés, l'image du jeu où est l'ami |
| **Musique** | Ce qu'on entend, tes playlists, des radios, Applis | Des pochettes, avec leur disque qui sort |
| **Bibliothèques** | Une par bibliothèque affichée, « À reprendre », « Jamais lancés », Ajouter des jeux | Des éventails de jaquettes |
| **Ce PC** | Ce qui se télécharge, les disques, les mises à jour en attente, les manettes, les sorties du son | Le disque dur, avec chaque jeu à sa vraie taille ; la manette dessinée ; les appareils |

Le **Magasin** et le **Carnet de jeux** n'y sont pas : ils ont chacun leur page en plein écran, à côté des jeux, à une
gâchette du carrousel. Voir [Les pages du hub](./pages-du-hub.md).

**Rien n'est inventé ni vide** : un élément qui n'a rien à montrer n'est pas là (pas de clip : pas de « Clips » ; pas
d'actu : pas d'« Actus du jeu »).

#### La ligne du jeu choisi

C'est la seule où le **logo du jeu** est écrit en haut, à côté de la pile de jaquettes : les autres lignes ne parlent pas de
lui. Chaque sujet est un **objet**, dessiné avec ce qu'il contient vraiment :

| Élément | Son dessin | Dans son tiroir |
| --- | --- | --- |
| **Succès** (jeux Steam) | Un anneau : un petit trait par succès, ceux qu'on a sont allumés | Les 4 derniers débloqués, puis les plus faciles à avoir |
| **[Clips](./clips.md)** | Trois photos étalées ; le dernier clip joue dans la première quand on est dessus, sans le son | Les clips : A mène au carnet |
| **[Sauvegardes](./sauvegardes.md)** | Les copies en pile, avec l'heure de la dernière | « Faire une copie maintenant », puis les copies |
| **Avis / Mon avis** | Quelques mots et les étoiles : mon avis, sinon le meilleur d'un ami, sinon 5 étoiles éteintes | Le mien, et ceux des amis ([carnet](./carnet.md)) |
| **Amis sur ce jeu** | Leurs noms et leur temps de jeu ; celui qui y joue en ce moment est allumé | Un par ami : le rejoindre, l'inviter, lire son carnet |
| **Actus du jeu** | La une : l'image, la date et le titre du dernier article | Les articles, ouverts dans Gamer Room |
| **Fiche du jeu** | Les heures jouées, en très grand | (pas de tiroir : A ouvre la [fiche](./panneau-de-details.md) par-dessus le menu) |
| **Réglages** | Deux interrupteurs, comme ils sont mis en ce moment | Sans bordure, Sans launcher, la jaquette, « Modifier » |

#### Comment ça se présente

- **La ligne où l'on est** est au milieu. **Celle d'après se devine** dessous, penchée et plus pâle : on sait qu'il y a encore
  quelque chose plus bas.
- **L'élément choisi grandit**, ses voisins s'écartent, et **un trait de couleur** se pose sous son nom (jamais de boîte
  autour, [décision 0055](../decisions/0055-boutons-sans-boite.md)). Son dessin s'anime : l'anneau se remplit, les étoiles
  s'allument une par une, l'éventail s'ouvre, le disque sort de sa pochette (et tourne si on l'entend).
- **Ce que fait A est écrit** à côté, quand ça se fait tout de suite : « Écouter », « Pause », « Inviter ». Quand A ouvre le tiroir
  qu'on voit déjà dessous, il n'y a rien à lire.
- **Changer de ligne fait tourner le tambour** : celle qu'on quitte bascule vers le haut et s'efface, la suivante se
  redresse en montant. La petite pile de jaquettes s'éloigne un peu à chaque ligne.
- **Un repère par ligne** sur la droite, celui de la ligne où l'on est s'allonge ; leurs noms se lisent en passant la
  souris dessus, et un clic y mène.
- **Chaque ligne se souvient de l'endroit où l'on était**, même menu refermé.
- **Un petit son** à chaque ligne : un « fwip » qui descend quand on descend, qui monte quand on remonte.

### Les tiroirs

Un **tiroir**, ce sont les cartes rangées sous un élément : les succès sous « Succès », les jeux offerts sous « Jeux gratuits »,
Spotify et Discord sous « Applis ».

- Quand on **s'arrête** sur un élément, son tiroir **se montre juste en dessous**, un peu pâle, sans rien valider : on voit ce
  qu'il y a dedans avant d'y entrer.
- **A** (ou un clic) **y entre** : ses cartes s'allument, gauche / droite les choisissent, et une ligne dit le nom de la
  carte, ce que fait A, et quelques mots (« débloqué hier », « 12 % des joueurs »).
- **Haut, B**, ou **gauche** sur la première carte **ressortent**.
- **Bas va TOUJOURS à la ligne suivante**, même sur un tiroir, même dedans : un tiroir ne bloque jamais la descente.
- Le tiroir d'un autre jeu repart de sa première carte ; le même tiroir, lui, se rouvre où on l'avait laissé.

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
- Dans le menu, le bandeau s'efface : on regarde en bas.

### Les commandes

| Action | Clavier / souris | Manette |
| --- | --- | --- |
| Descendre dans le menu | `↓`, clic (ou molette vers le bas) sur la poignée « MENU » en bas de l'écran, coup de souris vers le haut sur le carrousel, clic sur « ☰ Menu » | Stick gauche ou croix vers le bas, ou bouton Menu ☰ |
| Changer de ligne | `↑` / `↓`, molette (n'importe où), clic sur un repère à droite ou sur la ligne du dessous | Haut / bas |
| Choisir un élément | `←` / `→`, ou passer la souris dessus ; attraper la rangée et la lancer pour la faire défiler | Gauche / droite |
| Sauter au groupe suivant (des playlists aux radios…) | `Tab` / `Maj+Tab` | LB / RB |
| Agir, ou entrer dans un tiroir | `Entrée`, ou clic | A / Croix |
| Ressortir d'un tiroir | `Échap`, `↑` | B / Rond, haut |
| Revenir aux jeux | `Échap`, `↑` tout en haut, molette vers le haut, clic en haut de l'écran (la pile de jaquettes) ou sur ✕ | B / Rond, bouton Menu ☰, haut tout en haut |
| Allumer le bandeau | `↑` depuis le carrousel, ou poser la souris sur une case | Stick gauche ou croix vers le haut |
| Dans le bandeau | `←` / `→` (cases), `↓` / `↑` (tiroir), `Entrée`, `Échap` | Gauche / droite, bas / haut, A, B |

Le bouton Menu ☰ mène directement à la première ligne (pendant une partie, « Jeu en cours » ; sinon le jeu choisi).
Rechercher (`Ctrl+F`, L3) et LT / RT (les [pages](./pages-du-hub.md) Carnet et Magasin) marchent aussi depuis le menu et le
bandeau. LB / RB changent de bibliothèque sur le carrousel et dans le bandeau ; dans le menu, elles sautent de groupe.

## Comment ça marche

### Le menu

- **Une ligne = un fichier.** Chaque ligne est préparée dans le sien ([gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx),
  [newsLine.tsx](../../src/renderer/src/floors/newsLine.tsx)…) et rend une petite fiche de description
  (`FloorLineData`, [floorTypes.ts](../../src/renderer/src/floors/floorTypes.ts)) : son nom et ses **éléments**. Un élément
  (`FloorPiece`) dit sa largeur, son nom, ce que fait A (`run`, ou un `drawer` de cartes), et surtout **comment il se
  dessine** (`draw`). C'est pour ça qu'aucune ligne ne ressemble à une autre : les dessins sont dans `gameDrawings.tsx`,
  `musicDrawings.tsx`, etc.
- **L'ordre des lignes** est dans [useFloorLines.tsx](../../src/renderer/src/floors/useFloorLines.tsx) (`lines`). **Ajouter un
  élément** : une fonction de plus dans le fichier de la ligne, qui rend `null` quand elle n'a rien à montrer. **Ajouter une
  ligne** : un fichier, et une entrée dans cette liste.
- **Une ligne n'est refaite que si ce qu'elle montre a changé** (`useMemo`, et `memo` sur `FloorLine`) : un téléchargement
  qui avance ne redessine que « Ce PC ».
- **Ce que Gamer Room demande, et quand** (rien n'est demandé pour rien) :
  - le jeu choisi (images, succès, copies) : quand le carrousel s'est arrêté depuis 0,9 s, pour que sa ligne arrive toute prête ;
    ses actus viennent d'Internet : seulement menu ouvert. Tout est gardé, et relu derrière au bout d'une minute
    ([useGameData.ts](../../src/renderer/src/floors/useGameData.ts)) ;
  - les Nouveautés : à l'ouverture du menu, jamais au démarrage (elles sont gardées un moment, voir
    [Nouveautés](./nouveautes.md)) ;
  - la musique : suivre ce qui joue coûte (Windows, Spotify et Apple Music sont interrogés sans arrêt), donc seulement à une ligne
    près de « Musique » (`NEAR`), et jusqu'à la fermeture du menu ;
  - ce PC : à l'ouverture du menu (on a pu brancher un casque) ; les manettes toutes les 3 s quand la ligne est proche. La place
    libre vient du processus principal ([diskSpace.ts](../../src/main/diskSpace.ts)), qui ne regarde que les disques où un jeu
    est installé.
- **La navigation** est dans `act`, [HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) : `App.tsx` lui passe chaque
  bouton (`floorsActionRef`) et ne garde que la ligne où l'on est (`floor`, 0 = le carrousel). HubFloors lui dit en retour où il
  en est (`onPlace`), pour la légende de la manette.
- **Un élément choisi est retenu par son nom** (`id`), pas par son rang : une pochette ou un téléchargement qui arrive devant
  lui ne change pas le choix.

### Le tambour et les ressorts

- **Tout est compté en % de la hauteur de l'écran** (`vh`), et aligné à gauche sur 6 % de la largeur, comme le carrousel et le nom
  du jeu : le menu est le même sur tous les écrans, 21/9 compris (un peu plus grand).
- **Chaque ligne** a sa place par rapport à celle où l'on est (`away` : 0 = elle, 1 = la suivante, -1 = celle du dessus). D'après
  elle, [FloorLine.tsx](../../src/renderer/src/floors/FloorLine.tsx) calcule sa hauteur, sa bascule (`TURN` : 24° vers le haut pour
  celle qu'on quitte, 9° en arrière pour la suivante), sa taille et sa pâleur.
- **Ce qui avance, ce sont des ressorts** ([motion.ts](../../src/renderer/src/floors/motion.ts)) : un ressort repart toujours de
  là où il est, avec sa vitesse. On peut donc changer d'avis en plein mouvement (bas, bas, haut…) sans aucun à-coup. Celui des
  lignes dépasse sa cible de 4,5 % avant de s'y poser ; les autres se posent sans dépasser.
- **Une seule boucle pour tout le menu**, qui s'arrête dès que plus rien ne bouge : menu immobile = rien à calculer. La carte
  graphique déplace des dessins déjà faits (`will-change`, seulement pendant le mouvement) ; à l'arrêt, chaque élément est
  redessiné une fois, bien net.
- **Un contenu à la place d'un autre** (le morceau suivant, le tiroir d'à côté) : l'ancien part d'abord, vite (0,14 s), le
  nouveau arrive ensuite ([Swap.tsx](../../src/renderer/src/floors/Swap.tsx)). Jamais deux textes l'un sur l'autre.
- **Un élément qui arrive au milieu des autres** (une actu qu'Internet vient de donner) attend que ses voisins se soient écartés
  (0,3 s), puis arrive en fondu ([Rail.tsx](../../src/renderer/src/floors/Rail.tsx), `coming`).
- **Animations réduites** (réglage de Windows) : rien ne voyage, le menu arrive en fondu.

### Le carrousel qui se range en pile

Deux mouvements en même temps, qui arrivent ensemble :

- **les cartes se rassemblent** derrière celle du jeu choisi (`ShelfScene.setDimmed`) : les deux suivantes dépassent à droite, de
  plus en plus pâles, toutes les autres s'effacent. C'est une **vague** (`FOLD_IN`, `FOLD_OUT`) : chaque carte va de sa valeur
  ACTUELLE à sa cible, avec un petit retard d'autant plus grand qu'elle est loin de la carte choisie ;
- **toute la zone de l'étagère rapetisse et va en haut à gauche** (une transformation CSS de `.shelf-scroll`). Le calcul est dans
  [pile.ts](../../src/renderer/src/shelf3d/pile.ts) (`foldToPile`) : d'où que parte le carrousel (au milieu, en bas, en haut, en 3D
  ou à plat, [Le carrousel et le fond du hub](./carrousel-et-fond.md)), la carte du jeu choisi arrive **toujours au même endroit, à
  la même taille**. À chaque ligne, la pile s'éloigne un peu (`--pile-far`, de 0 à 5).

La lueur du jeu choisi, accrochée à sa carte, la suit toute seule.

### Le bandeau

- **Ce qu'il contient** : [bandList.ts](../../src/renderer/src/floors/bandList.ts) (`useHubBand`). Les onglets des Paramètres et
  la Partie vocale viennent des sections de l'accueil ([sections.ts](../../src/renderer/src/home/sections.ts), voir
  [L'accueil](./accueil.md)), plus les amis en ligne et les sorties du son, demandées au processus principal (`audioOutputs`,
  `audioVolume`) seulement quand le bandeau s'allume, et relues après un changement de sortie. La case des téléchargements
  vient de [downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts).
- **L'affichage** : [HubBand.tsx](../../src/renderer/src/floors/HubBand.tsx), posé dans la barre du haut par
  [TopBar.tsx](../../src/renderer/src/components/TopBar.tsx).
- **La navigation** est dans `onAction` d'[App.tsx](../../src/renderer/src/App.tsx) : `bandFocus` (la case, `null` = il dort),
  `bandItem` (l'élément du tiroir) et `bandAwake` (allumé au clavier / à la manette, et pas seulement survolé : c'est lui qui fait
  reculer le carrousel, classe `band-open` sur `.app`). Les autres boutons (LB / RB, Rechercher, Menu…) éteignent le bandeau et
  gardent leur effet.
- **Les courbes « ressort »** (`--floor-ease`, `--floor-ease-soft`, `--floor-ease-pop`, en haut de
  [floors.css](../../src/renderer/src/floors/floors.css)) : la fonction CSS `linear()` reprend les points d'un vrai ressort amorti,
  calculés une fois pour toutes. Le bandeau s'en sert, et tout ce qui bouge autour du menu (la pile, le nom du jeu).
- **Les icônes** : [FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) reprend les dessins au trait de
  [TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) (dessinés pour Gamer Room, aucun logo de marque) et pose par-dessus le
  même trait en dégradé de la palette. `pathLength="1"` permet d'animer le trait « qui se dessine » sans connaître sa vraie
  longueur.

Le menu et le bandeau font leurs actions par **une seule liste** (`FloorActions`, remplie dans `App.tsx`) : ouvrir le Lecteur, la
fiche, changer la sortie du son…

## Pièges et cas particuliers

### Dans le menu

- ⚠️ **Bas ne s'arrête jamais dans un tiroir.** Sur la première maquette, bas entrait dans le tiroir de l'élément choisi : Isaac
  l'a refusé, « ça bloque la fluidité ». On y entre avec A ; bas passe toujours à la ligne suivante. Le bandeau, lui, garde bas
  pour descendre dans son tiroir (c'est une liste verticale, et rien n'est en dessous à part les jeux).
- ⚠️ **Le logo du jeu n'est écrit que sur la ligne qui parle de lui** (`aboutGame`). Ailleurs, il laissait croire que les
  nouveautés ou la musique étaient celles du jeu (demande d'Isaac).
- ⚠️ **Rien d'inventé** : un élément montre ce que Gamer Room sait vraiment, ou n'est pas là. La maquette avait des idées sans données
  derrière (« Plus que 3 objets », « Joue depuis 40 min », la batterie de la manette…) : elles ne sont pas dans l'appli.
- **Une mise à jour en attente n'est pas un téléchargement.** Steam garde des jeux « à mettre à jour, 0 % » pendant des jours :
  montrés comme des téléchargements, ils remplissaient le début de « Ce PC » de jauges vides. Ils sont dans un seul élément,
  « Mises à jour » (`updates`, `pcLine.tsx`), avec la taille de chacune ; en tête, seulement ce qui avance pour de vrai. « Voir »
  ouvre la carte de la mise à jour (la faire, plus tard… : [Les mises à jour](./installations.md#les-mises-a-jour)), et la case
  « Téléchargements » du bandeau aussi, pour les jeux Steam.
- **Une image qui n'arrive pas** (adresse qui n'existe plus, plus d'Internet) : [Picture.tsx](../../src/renderer/src/floors/Picture.tsx)
  montre autre chose à la place (un petit trophée, le nom du jeu, une carte vide), jamais le dessin « image cassée » du
  navigateur.
- **La fiche du jeu s'ouvre PAR-DESSUS le menu**, sans revenir au carrousel : la jaquette de la pile y va, et en revient. En la
  fermant, on retrouve l'élément où l'on était. Une fenêtre (Lecteur, Paramètres…) pareil.
- **« Reprendre » depuis le menu** : le menu se referme et le jeu revient en même temps. Le trajet de la jaquette est calculé depuis sa
  place **au repos** (`restRect`), pas depuis la petite pile qui est en train de se déplier.
- **Un jeu qui se lance** ramène d'abord sur le carrousel, bandeau éteint : la carte du jeu part de sa vraie place.
- ⚠️ **À l'ÉCRAN, chaque carte va tout droit** jusqu'à la pile (`go`, dans `ShelfScene.ts`). En 3D, une carte qui recule glisse aussi
  vers le milieu de l'écran (le point de fuite) : calculé en 3D, son trajet faisait un **zigzag**. On calcule donc à l'écran, puis on
  revient à la profondeur de la carte.
- **Repli et dépli partent de l'arrêt** (`SETTLE`, un ressort sans rebond) : avec une courbe qui démarre à pleine vitesse, les
  cartes « sautaient » ; avec un rebond par carte, décalées l'une après l'autre, tout **tremblait** (16 et 19/12/2026).
- ⚠️ **La règle CSS de la pile doit être plus forte que celle des pages** : `.app.app.app.floors-open .shelf-scroll` (floors.css).
  `pages.css` pose aussi une place sur `.shelf-scroll`, et il est chargé après.
- ⚠️ **Les listes de transitions de `.shelf-scroll`, `.library-tabs` et `.details` sont RECOPIÉES dans `pages.css`** : une durée
  changée ici se change aussi là-bas ([Les pages du hub](./pages-du-hub.md)).
- ⚠️ **Le voile sombre sous les lignes est À CÔTÉ de `.hub-floors`, pas dedans** (`.hub-floors-veil`). Il était son `::before` :
  quand une fenêtre s'ouvre, le hub rétrécit (`html.window-open`), le voile rétrécissait avec lui et laissait une **bande claire
  sur les bords** de l'écran (vu à l'ouverture du Lecteur, 18/12/2026). Et il est **sous les jaquettes** (`z-index: -1`) : la petite
  pile garde ses couleurs. Avec une image du jeu en fond, il couvre aussi la gauche (une image peut être très claire, là où sont
  écrits les textes).
- **Les onglets des bibliothèques s'effacent dans le menu** : ils ne parlent que du carrousel, et les Bibliothèques ont leur ligne.
- **Pas de flou sur les éléments** (`backdrop-filter`) : une vingtaine d'éléments floutés par-dessus la lave, qui bougent en même
  temps, coûteraient trop cher à la carte graphique. Le voile suffit pour lire. Au lancement d'un jeu, le menu n'est pas flouté non
  plus (le flou sur tout l'écran pendant une animation est lourd, voir `floors.css`).
- **La lave ne bouge pas avec le carrousel** : seul le carrousel se range (ou recule, pour le bandeau). Faire bouger la lave avec
  l'étagère a déjà été essayé et refusé (ça donnait mal à la tête).
- ⚠️ **La souris ne choisit un élément que si elle BOUGE** (`onMouseMove` avec `movementX` / `movementY`, pas `onMouseEnter`), dans le
  menu, les tiroirs et le bandeau. Avant, une souris posée immobile au milieu de l'écran « volait » le choix de la manette : quand
  une rangée glisse sous la flèche, le navigateur envoie de faux mouvements de souris (sans déplacement), et l'élément passé
  dessous devenait l'élément choisi.
- **Menu ouvert, `.hub-floors` prend la souris sur tout l'écran** (`pointer-events: auto`) : la molette n'y marchait qu'au-dessus
  d'une rangée, entre deux elle ne faisait rien. Une seule ligne par coup de molette (0,38 s entre deux : une molette envoie plein de
  petits crans).
- ⚠️ **La poignée « MENU » est À CÔTÉ de `.hub-floors`, au-dessus du nom du jeu** (`.hub-floors-peek`, z-index 6). Le nom du jeu et ses
  boutons (`.details`, z-index 5) ont une grande marge transparente en bas de l'écran : posée dans le menu (z-index 4), la poignée
  était dessous et ne recevait aucun clic. Elle n'est là qu'au clavier et à la souris (à la manette, le stick), carrousel seul à
  l'écran (`floorsReachable`, `App.tsx`).
- **Le coup de souris vers le haut** (`useDragScroll.ts`, `onSwipeUp`) : dès que la souris part plus vers le haut ou le bas que de
  côté, ce n'est plus un glisser de l'étagère (elle ne défile pas) ; à 8 % de la hauteur de l'écran vers le haut, le menu arrive. Le
  clic qui suit est annulé. Il marche même si le glisser est coupé dans les Paramètres.
- ⚠️ **A sur ce qu'on entend met en pause la vraie musique, et A sur une sortie du son change celle de TOUT le PC** : un test
  automatique ne doit jamais y appuyer.
- Le menu et le bandeau n'existent que dans la DA principale (`App.tsx`). Les DA de test (Nouvelle DA, Cinéma, Pop,
  `AppConsole.tsx`) ont leur propre accueil, avec leurs sections.

### Dans le bandeau

- ⚠️ **Deux fichiers ne doivent pas avoir le même nom à la casse près** : `HubBand.tsx` (l'affichage) et la liste de ses cases
  s'appelleraient volontiers `hubBand.ts`. Windows ne fait pas la différence entre majuscules et minuscules : TypeScript confond
  les deux (arrivé avec `HubFloors.tsx` / `hubFloors.ts`). D'où le nom `bandList.ts`.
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
- ⚠️ **A dans le tiroir « Son » change la sortie du son de TOUT le PC** (comme le menu Son) : jamais dans un test automatique.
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

## Idées pour plus tard

- Dans « Clips » : voir le clip en grand, avec le son, sans aller au carnet.
- Garder la ligne où l'on était d'une ouverture du hub à l'autre.

Pourquoi ces lignes, leurs formes et le tambour : [décision 0068](../decisions/0068-menu-sous-le-carrousel-en-lignes.md).
Pourquoi des étages plutôt qu'un menu en liste : [décision 0032](../decisions/0032-hub-en-etages.md). Pourquoi la croix, le
bandeau et les tiroirs : [décision 0035](../decisions/0035-hub-en-croix.md). Pourquoi le Magasin et le Carnet en sont sortis :
[décision 0043](../decisions/0043-magasin-et-carnet-en-pages.md).
