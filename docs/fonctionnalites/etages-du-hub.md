# Le menu sous le hub et le bandeau : la croix du hub

**Mots-clés :** menu sous le hub, étages, lignes, Personnaliser, Ton menu, ajouter une ligne, retirer une ligne, changer l'ordre,
Comme au départ, `hubMenu`, bandeau, croix, tiroirs, tambour, rotation, pile de jaquettes, sous le carrousel, au-dessus du
carrousel, stick vers le bas, stick vers le haut, poignée, molette, glisser vers le haut, souris, repères, attraper une rangée,
Ta partie, Reprendre, Fermer le jeu, Ce jeu, Succès, anneau, Clips, Sauvegardes, Faire une copie maintenant, Mon avis, Amis sur ce
jeu, Actus du jeu, Fiche du jeu, Réglages, Sans launcher, Musique, playlists, la radio, pochettes, Amis, Appeler un ami, Ajouter un
ami, Nouveautés, Jeux gratuits, Promos Steam, Actus, Sorties, Bibliothèques, éventail, Ajouter un jeu, Ce PC, place libre, volume,
manettes, Rechercher, Son, Paramètres, Téléchargements, anneau qui se remplit, animations, ressort, focus, menu console, menu sous le
carrousel (ancien nom), raccourcis (ancien), menu rapide (ancien), tuiles rondes (anciennes)

**Fichiers :**
*Le menu :*
[HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) (le menu et sa navigation) ·
[hubLines.ts](../../src/renderer/src/floors/hubLines.ts) (ses lignes : leur nom, et celles qu'on voit) ·
[hubMenu.ts](../../src/shared/hubMenu.ts) (le choix du joueur) ·
[ArrangeLines.tsx](../../src/renderer/src/floors/ArrangeLines.tsx) (« Personnaliser ») ·
[MenuLine.tsx](../../src/renderer/src/floors/MenuLine.tsx) (une ligne, le tambour) ·
[Choice.tsx](../../src/renderer/src/floors/Choice.tsx) (ce qu'on peut choisir) ·
[menuContent.ts](../../src/renderer/src/floors/menuContent.ts) (ce que toutes les lignes savent) ·
[menuHints.ts](../../src/renderer/src/floors/menuHints.ts) (la légende de la manette) ·
[motion.ts](../../src/renderer/src/floors/motion.ts) (les ressorts) ·
[pile.ts](../../src/renderer/src/shelf3d/pile.ts) (la petite pile de jaquettes) ·
[FloorMarks.tsx](../../src/renderer/src/floors/FloorMarks.tsx) (les repères, à droite) ·
[GameTitle.tsx](../../src/renderer/src/floors/GameTitle.tsx) (le logo du jeu) ·
[Swap.tsx](../../src/renderer/src/floors/Swap.tsx) ·
[Picture.tsx](../../src/renderer/src/floors/Picture.tsx) ·
[floors.css](../../src/renderer/src/floors/floors.css) ·
[hubMenu.css](../../src/renderer/src/floors/hubMenu.css) ·
[floorLines.css](../../src/renderer/src/floors/floorLines.css) ·
[floorCards.css](../../src/renderer/src/floors/floorCards.css) ·
[floorDrawings.css](../../src/renderer/src/floors/floorDrawings.css)<br>
*La ligne du jeu :*
[GameRow.tsx](../../src/renderer/src/floors/GameRow.tsx) (la rangée et ses tiroirs) ·
[gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx) (ce qu'elle montre) ·
[floorTypes.ts](../../src/renderer/src/floors/floorTypes.ts) (de quoi elle est faite) ·
[gameDrawings.tsx](../../src/renderer/src/floors/gameDrawings.tsx) (ses dessins) ·
[useGameData.ts](../../src/renderer/src/floors/useGameData.ts) ·
[Rail.tsx](../../src/renderer/src/floors/Rail.tsx) (une rangée qui glisse) ·
[FloorCard.tsx](../../src/renderer/src/floors/FloorCard.tsx) ·
[Caption.tsx](../../src/renderer/src/floors/Caption.tsx) ·
[PieceName.tsx](../../src/renderer/src/floors/PieceName.tsx) ·
[Stars.tsx](../../src/renderer/src/floors/Stars.tsx) ·
[fitText.ts](../../src/renderer/src/floors/fitText.ts) ·
[friendCall.ts](../../src/renderer/src/floors/friendCall.ts)<br>
*Les autres lignes (un fichier chacune) :*
[PlayingRow.tsx](../../src/renderer/src/floors/PlayingRow.tsx) (« Ta partie ») ·
[MusicRow.tsx](../../src/renderer/src/floors/MusicRow.tsx) ·
[FriendsRow.tsx](../../src/renderer/src/floors/FriendsRow.tsx) ·
[friendDrawings.tsx](../../src/renderer/src/floors/friendDrawings.tsx) ·
[NewsRow.tsx](../../src/renderer/src/floors/NewsRow.tsx) ·
[FloorPoster.tsx](../../src/renderer/src/floors/FloorPoster.tsx) ·
[LibrariesRow.tsx](../../src/renderer/src/floors/LibrariesRow.tsx) ·
[libraryDrawings.tsx](../../src/renderer/src/floors/libraryDrawings.tsx) ·
[PcRow.tsx](../../src/renderer/src/floors/PcRow.tsx) ·
[usePcData.ts](../../src/renderer/src/floors/usePcData.ts) ·
[diskSpace.ts](../../src/main/diskSpace.ts)<br>
*Le bandeau :*
[bandList.ts](../../src/renderer/src/floors/bandList.ts) (ses mots) ·
[HubBand.tsx](../../src/renderer/src/floors/HubBand.tsx) (son affichage) ·
[band.css](../../src/renderer/src/floors/band.css) ·
[FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) ·
[downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts) (la case des téléchargements)<br>
*Autour :*
[App.tsx](../../src/renderer/src/App.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[useDragScroll.ts](../../src/renderer/src/input/useDragScroll.ts) ·
[TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx) ·
[sections.ts](../../src/renderer/src/home/sections.ts) ·
[uiSounds.ts](../../src/renderer/src/uiSounds.ts)

## En une phrase

Dans la DA principale (l'étagère en carrousel), le hub est une **croix** : au milieu le carrousel (gauche / droite
choisissent un jeu), **en haut un bandeau** pour « toi et l'appli » (Rechercher, Musique, Amis, Son, Paramètres : chaque mot
ouvre sa page), **en bas un menu** pour ce qu'il y a autour du jeu. Ce menu est fait de **lignes** posées sur un **tambour** qui
tourne, et c'est le joueur qui choisit lesquelles. Au départ, il y en a trois : **Ce jeu, Musique, Amis**.

Les lignes s'appellent aussi les **étages** du hub : c'est leur premier nom, resté dans le code (`floors/`) et dans les fiches de
décision. À ne pas confondre avec [le volet](./menu-en-jeu.md), à gauche de l'écran (bouton ☰, touche `M`) : lui, c'est le menu de
ce qui se fait à la volée.

## Ce que voit le joueur

### En bas : le menu

Un coup de stick vers le bas, et le carrousel **se range** : ses jaquettes se rassemblent en une **petite pile**, en haut à
gauche de l'écran, et la première ligne du menu arrive en dessous. **À la souris**, deux chemins :

- **la poignée**, tout en bas au milieu de l'écran, avec une petite flèche : un clic, ou la molette vers le bas dessus. Elle
  écrit ce qu'on va trouver, « CE JEU, MUSIQUE, AMIS » : on sait à quoi s'attendre avant de descendre ;
- **un coup de souris vers le haut** sur le carrousel (bouton enfoncé, comme on tire un tiroir).

| Ligne | Ce qu'on y trouve | Sa forme |
| --- | --- | --- |
| **Ta partie** | Seulement pendant une partie (hub ouvert avec le bouton Xbox / PS), devant toutes les autres : « Reprendre », « Fermer le jeu » | Deux grands mots |
| **Ce jeu** | Tout ce que Gamer Room sait du jeu choisi (voir juste en dessous) | Un objet par sujet |
| **Musique** | Ce qui joue, avec ses boutons ; tes playlists ; la radio | Une grande pochette, et des petites |
| **Amis** | Un panneau par ami, « Appeler un ami », « Ajouter un ami » | Des panneaux penchés, avec l'image du jeu où est l'ami |
| **Nouveautés** (à ajouter) | Jeux gratuits, Promos Steam, Actus, Sorties | De grandes cartes avec une image |
| **Bibliothèques** (à ajouter) | Une par bibliothèque affichée, puis « Ajouter un jeu » | Des éventails de jaquettes |
| **Ce PC** (à ajouter) | La place libre, le volume, les manettes branchées | Trois grands chiffres, et une phrase |

**Pourquoi seulement trois lignes au départ ?** Les nouveautés sont déjà dans le Magasin, et les bibliothèques en haut du hub : une
ligne qui répète ce qu'on voit ailleurs ne fait qu'allonger le chemin. Elles s'ajoutent en un clic, pour qui en a envie
([décision 0075](../decisions/0075-un-volet-et-des-pages.md)).

Le **Magasin** et le **Carnet de jeux** n'y sont pas : ils ont chacun leur page en plein écran, à côté des jeux, à une
gâchette du carrousel. Voir [Les pages du hub](./pages-du-hub.md).

**Rien n'est inventé ni vide** : ce qui n'a rien à montrer n'est pas là (pas de clip : pas de « Clips » ; pas d'actu : pas
d'« Actus du jeu »).

#### La ligne du jeu choisi

C'est la seule, avec « Ta partie », où le **logo du jeu** est écrit en haut, à côté de la pile de jaquettes : les autres lignes ne
parlent pas de lui. Chaque sujet est un **objet**, dessiné avec ce qu'il contient vraiment :

| Élément | Son dessin | Dans son tiroir |
| --- | --- | --- |
| **Succès** (jeux Steam) | Un anneau : un petit trait par succès, ceux qu'on a sont allumés | Les 4 derniers débloqués, puis les plus faciles à avoir |
| **[Clips](./clips.md)** | Trois photos étalées ; le dernier clip joue dans la première quand on est dessus, sans le son | Les clips : A mène au carnet |
| **[Sauvegardes](./sauvegardes.md)** | Les copies en pile, avec l'heure de la dernière | « Faire une copie maintenant », puis les copies |
| **Avis / Mon avis** | Quelques mots et les étoiles : mon avis, sinon le meilleur d'un ami, sinon 5 étoiles éteintes | Le mien, et ceux des amis ([carnet](./carnet.md)). Aucun ami n'a écrit : pas de tiroir, A ouvre la fiche du carnet |
| **Amis sur ce jeu** | Leurs noms et leur temps de jeu ; celui qui y joue en ce moment est allumé | Un par ami : le rejoindre, l'inviter, voir son carnet |
| **Actus du jeu** | La une : l'image, la date et le titre du dernier article | Les articles, ouverts dans Gamer Room |
| **Fiche du jeu** | Les heures jouées, en très grand | (pas de tiroir : A ouvre la [fiche](./panneau-de-details.md) par-dessus le menu) |
| **Réglages** | Deux interrupteurs, comme ils sont mis en ce moment : « Plein écran », et « Sans launcher » pour les jeux qui en ont un | Les deux mêmes, la jaquette, « Tous les réglages de ce jeu » (la page [« Réglages du jeu »](./gerer-la-bibliotheque.md)) |

#### Musique

À gauche, toujours au même endroit : **ce qui joue**, avec ses boutons (précédent, pause, suivant ; un cœur avec Apple Music). Un
clic sur la pochette ouvre la page [Musique](./lecteur-en-jeu.md), la même que le mot du bandeau. À droite, de quoi changer **sans
rien ouvrir** : quelques playlists, puis « La radio », qui marche sans compte. Dessous, « Tu écoutes sur Spotify » sert à changer de
service. Aucun service relié et rien ne joue : « Tu écoutes ta musique sur… », et on choisit le sien ici même.

#### Amis

Un panneau par ami, autant qu'il en tient : d'abord ceux qui jouent, puis ceux qui sont en vocal, en ligne, et les autres.
L'image est celle du jeu où est l'ami, sinon du dernier jeu de son carnet ; sinon, son initiale. Un clic ouvre la page
[Amis](./amis-et-partie-vocale.md) sur cette personne. À côté, deux choses : **« Appeler un ami »** (il devient « En vocal » quand on
se parle, et « Luca t'appelle » quand ça sonne) et **« Ajouter un ami »**, là même quand on n'a encore personne. Plus d'amis que de
place : « Tous mes amis », à la fin.

#### Les trois lignes qu'on ajoute

- **Nouveautés** : chaque carte ouvre la fenêtre [Nouveautés](./nouveautes.md).
- **Bibliothèques** : un clic sur un éventail, et cette [bibliothèque](./bibliotheques.md) s'affiche dans le carrousel, où l'on
  remonte. Une bibliothèque vide n'a pas d'éventail.
- **Ce PC** : le chiffre qu'on vise est expliqué dessous, en une phrase (« Tes jeux les plus lourds : … »), et A mène là où ça se
  règle : [« Retirer des jeux »](./gerer-la-bibliotheque.md), la page [Son](./sortie-du-son.md), [Mes manettes](./mes-manettes.md).

### Choisir ses lignes : « Personnaliser »

**« Personnaliser »**, en bas à droite du menu (`Y` / Triangle à la manette, `E` au clavier), fait sortir un volet à droite, « Ton
menu » : les lignes qu'on a, puis « À ajouter ». Une phrase dit ce que montre celle qu'on vise. On y va aussi depuis **Paramètres →
Menus → « Le menu sous le hub »**.

| Pour… | Souris | Clavier | Manette |
| --- | --- | --- | --- |
| Changer l'ordre | attraper une ligne et la glisser | `Entrée`, `↑` / `↓`, `Entrée` | A, haut / bas, A |
| Retirer une ligne | son « − » | `C`, ou `Suppr` | X / Carré |
| En ajouter une | un clic dessus | `Entrée` | A |
| Finir | « Terminé », ou un clic en haut de l'écran | `Échap`, ou `E` | B / Rond, ou Y / Triangle |

**Il n'y a rien à enregistrer** : le menu change en direct, juste à côté. « Comme au départ » (écrit seulement si on a changé
quelque chose) remet les trois lignes. La dernière ligne ne se retire pas : un menu vide serait un cul-de-sac. Et « Ta partie » n'est
pas dans la liste : elle vient et s'en va avec la partie.

### Comment ça se présente

- **La ligne où l'on est** est au milieu, avec son nom au-dessus. **Celle d'après se devine** dessous, penchée et plus pâle : on
  sait qu'il y a encore quelque chose plus bas.
- **UN trait de couleur sous ce qui est choisi**, jamais de boîte autour
  ([décision 0055](../decisions/0055-boutons-sans-boite.md)). Rien ne grossit… sauf dans la ligne du jeu : l'élément choisi y
  grandit, ses voisins s'écartent, et son dessin s'anime (l'anneau se remplit, les étoiles s'allument une par une).
- **Ce que fait A est écrit** dans la légende de la manette, en bas de l'écran : « Écouter », « Voir dedans », « Ajouter un ami ».
- **Changer de ligne fait tourner le tambour** : celle qu'on quitte bascule vers le haut et s'efface, la suivante se
  redresse en montant. La petite pile de jaquettes s'éloigne un peu à chaque ligne.
- **La souris choisit dans la ligne où l'on est, et ne fait jamais défiler** : pour changer de ligne, il faut la molette ou un
  clic.
- **Un repère par ligne** sur la droite, celui de la ligne où l'on est s'allonge ; leurs noms se lisent en passant la
  souris dessus, et un clic y mène.
- **Chaque ligne se souvient de l'endroit où l'on était**, tant que le menu reste ouvert. Refermé puis rouvert, il repart du
  début : la première ligne, sur sa première chose.
- **Un petit son** à chaque ligne : un « fwip » qui descend quand on descend, qui monte quand on remonte.

### Les tiroirs

Un **tiroir**, ce sont les cartes rangées sous un élément de la ligne du jeu : les succès sous « Succès », les copies sous
« Sauvegardes ». C'est la seule ligne qui en a.

- Quand on **s'arrête** sur un élément, son tiroir **se montre juste en dessous**, un peu pâle, sans rien valider : on voit ce
  qu'il y a dedans avant d'y entrer.
- **A** (ou un clic) **y entre** : ses cartes s'allument, gauche / droite les choisissent, et une ligne dit le nom de la
  carte, ce que fait A, et quelques mots (« Débloqué hier », « 12 % des joueurs »).
- **Haut, B**, ou **gauche** sur la première carte **ressortent** ; à la souris, un clic sur l'élément.
- **Bas va TOUJOURS à la ligne suivante**, même sur un tiroir, même dedans : un tiroir ne bloque jamais la descente.
- Chaque tiroir se rouvre sur la carte où on l'avait laissé, tant que le menu reste ouvert.

### En haut : le bandeau

En haut à droite, dans la barre du haut, cinq mots. **Chacun ouvre SA page**, sur tout l'écran, et **un deuxième clic la
referme** ([Les pages en plein écran](./pages-en-plein-ecran.md)). Rien ne se déroule en passant dessus.

| Mot | Ce qu'il montre déjà | Ce qu'il ouvre |
| --- | --- | --- |
| **Rechercher** | | La fenêtre [« Rechercher un jeu »](./recherche-et-clavier-virtuel.md) |
| **Musique** | Ce qui joue : la pochette, le titre, et sa pause juste à côté | La page [Musique](./lecteur-en-jeu.md) |
| **Amis** | « 2 en ligne », ou « Invitation » ; quand on se parle, les visages et les noms | La page [Amis](./amis-et-partie-vocale.md) |
| **Son** | | La page [Son](./sortie-du-son.md) |
| **Paramètres** | | La page [Paramètres](./parametres.md) |

- **Un sixième, seulement pendant que des jeux [s'installent](./installations.md)** : le premier à gauche. Une flèche
  dans un **anneau qui se remplit**, avec « 42 % » : on voit où ça en est, même en regardant un autre jeu. L'anneau
  **respire** quand le magasin se prépare, et perd sa couleur en pause. Plusieurs jeux à la fois : leur nombre est à côté. Il
  ouvre la page « Téléchargements ». Tout est arrivé : il s'efface.
- **Stick (ou croix) vers le haut** depuis le carrousel : le bandeau **s'allume**, le carrousel recule un peu, et le mot où
  l'on était la dernière fois (la première fois : Musique) prend son trait. **Gauche / droite** changent de mot, **A** ouvre sa page,
  **bas** ou **B** ramènent d'où l'on venait.
- **Au repos, à la manette**, le bandeau n'est qu'une petite rangée d'icônes discrètes, avec un point de couleur s'il y a du neuf ;
  les mots se déplient quand il s'allume. Au clavier et à la souris, ils sont toujours écrits.
- **Jamais un mot coupé** : dans une petite fenêtre, certains ne gardent que leur icône (leur nom se lit en posant la souris).
- Dans le menu, le bandeau s'efface : on regarde en bas.

« Plein écran » n'y est pas : c'est la touche `F11`, ou Paramètres → Appli.

### Les commandes

| Action | Clavier / souris | Manette |
| --- | --- | --- |
| Descendre dans le menu | `↓`, un clic (ou la molette vers le bas) sur la poignée en bas de l'écran, un coup de souris vers le haut sur le carrousel | Stick gauche ou croix vers le bas |
| Changer de ligne | `↑` / `↓`, molette (n'importe où), clic sur un repère à droite ou sur la ligne du dessous | Haut / bas |
| Pareil, sans jamais remonter jusqu'aux jeux | `Maj+Tab` / `Tab`, ou `Page↑` / `Page↓` | LB / RB |
| Choisir dans la ligne | `←` / `→`, ou passer la souris dessus. Dans la ligne du jeu, on peut aussi attraper la rangée et la lancer | Gauche / droite |
| Agir, ou entrer dans un tiroir | `Entrée`, ou clic | A / Croix |
| Ressortir d'un tiroir | `Échap`, `↑` | B / Rond, haut |
| Choisir ses lignes | `E`, ou « Personnaliser » en bas à droite | Y / Triangle |
| Revenir aux jeux | `Échap`, `↑` tout en haut, molette vers le haut, clic en haut de l'écran (la pile de jaquettes) | B / Rond, haut tout en haut |
| Allumer le bandeau | `↑` depuis le carrousel ; à la souris, il suffit de cliquer sur un mot | Stick gauche ou croix vers le haut |
| Dans le bandeau | `←` / `→`, `Entrée`, `↓` ou `Échap` | Gauche / droite, A, bas ou B |

Le bouton ☰ (de l'écran ou de la manette) et la touche `M` ouvrent [le volet](./menu-en-jeu.md), à gauche, pas ce menu-ci.
Rechercher (`Ctrl+F`, L3), Paramètres (`P`) et LT / RT (les [pages](./pages-du-hub.md) Carnet et Magasin) marchent aussi depuis le
menu et le bandeau.

## Comment ça marche

### Le menu

- **Une ligne = un composant**, dans son fichier ([MusicRow.tsx](../../src/renderer/src/floors/MusicRow.tsx),
  [FriendsRow.tsx](../../src/renderer/src/floors/FriendsRow.tsx)…). La liste est `ROWS`, dans
  [HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx). Chacune prend ce qu'il lui faut dans `useMenuContent`
  ([menuContent.ts](../../src/renderer/src/floors/menuContent.ts)) : le jeu choisi, les amis, la musique… sont lus une fois pour
  toutes les lignes.
- **Lesquelles, et dans quel ordre** : le réglage `hubMenu` ([hubMenu.ts](../../src/shared/hubMenu.ts), rangé dans
  `settings.json`). `useMenuLines` ([hubLines.ts](../../src/renderer/src/floors/hubLines.ts)) en fait la liste du moment : « Ta
  partie » devant pendant une partie, pas de « Ce jeu » quand la bibliothèque est vide. La poignée lit la même liste (`underTheHub`).
- **Ajouter une ligne** : son nom dans `HubLineId` et `HUB_LINES` (`hubMenu.ts`) ; son icône, son titre et sa phrase dans
  `hubLines.ts` ; son fichier, et son entrée dans `ROWS`. Elle apparaît alors toute seule dans « À ajouter ». (Un oubli ?
  `npm run typecheck` le dit.)
- **Ce que Gamer Room demande, et quand** (rien n'est demandé pour rien) :
  - le jeu choisi (images, succès, copies) : une fois le carrousel arrêté, pour que sa ligne arrive toute prête ; ses actus viennent
    d'Internet : seulement menu ouvert. Tout est gardé, et ce qui a plus d'une minute est relu derrière
    ([useGameData.ts](../../src/renderer/src/floors/useGameData.ts)) ;
  - les Nouveautés : à l'ouverture du menu, et seulement si leur ligne y est (elles sont gardées un moment, voir
    [Nouveautés](./nouveautes.md)) ;
  - ce qui joue : tant que le hub est à l'écran, puisque le bandeau le montre ; les playlists, à l'ouverture du menu ;
  - ce PC : à l'ouverture du menu (on a pu brancher un casque) ; les manettes, toutes les 3 s. La place libre vient du
    processus principal ([diskSpace.ts](../../src/main/diskSpace.ts)), qui ne regarde que les disques où un jeu est installé.
- **La navigation** est dans `actionRef`, [HubFloors.tsx](../../src/renderer/src/floors/HubFloors.tsx) : `App.tsx` lui passe chaque
  bouton (`floorsActionRef`) et ne garde que la ligne où l'on est (`floor`, 0 = le carrousel). HubFloors lui dit en retour où
  l'on est (`onPlace`), pour la légende de la manette ([menuHints.ts](../../src/renderer/src/floors/menuHints.ts)).

#### Ce qui est choisi, c'est ce qui a le focus

Le **focus**, c'est l'élément que la page considère comme actif : celui à qui va la touche `Entrée`. Dans le menu, tout ce qu'on peut
choisir est un vrai bouton (`Choice`, [Choice.tsx](../../src/renderer/src/floors/Choice.tsx)), et **le choix n'est noté nulle part
ailleurs que dans le focus**. La souris, le clavier et la manette passent donc par le même chemin, et ne peuvent pas se
contredire. Un bouton dit seulement :

- `k` : son nom à lui. C'est par lui qu'on le retrouve en revenant sur sa ligne (`last`), pas par son rang : une pochette ou un
  ami qui arrive devant ne change pas le choix ;
- `first` : c'est lui qu'on prend la première fois ;
- `verb` : ce que fait A, écrit dans la légende (« Pause », « Ajouter un ami ») ;
- `role` : à quoi il sert, donc la couleur de son trait (`theme/roles.css`).

**La ligne du jeu fait exception.** Sa rangée glisse et grossit toute seule ([Rail.tsx](../../src/renderer/src/floors/Rail.tsx)) :
elle retient donc son choix elle-même ([GameRow.tsx](../../src/renderer/src/floors/GameRow.tsx)), et HubFloors lui passe les touches
(`hold`). Ce qu'elle montre est dans [gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx) : une fonction par élément, qui dit sa
largeur, son nom, comment il **se dessine** (`draw`, les dessins sont dans
[gameDrawings.tsx](../../src/renderer/src/floors/gameDrawings.tsx)), ce que fait A (`run`) ou ses cartes (`drawer`), et qui rend
`null` quand elle n'a rien à montrer. **Ajouter un élément**, c'est ajouter une de ces fonctions.

### Le tambour et les ressorts

- **Tout est compté en % de la hauteur de l'écran** (`vh`), et aligné à gauche sur 6 % de la largeur, comme le carrousel et le nom
  du jeu : le menu est le même sur tous les écrans, 21/9 compris. Un écran étroit serre les lignes (`lineSize`) : moins de
  pochettes, moins de cartes.
- **Chaque ligne** a sa place par rapport à celle où l'on est (`away` : 0 = elle, 1 = la suivante, -1 = celle du dessus). D'après
  elle, [MenuLine.tsx](../../src/renderer/src/floors/MenuLine.tsx) calcule sa bascule (`TURN` : 24° vers le haut pour celle qu'on
  quitte, 9° en arrière pour la suivante), sa taille et sa pâleur. Sa hauteur est **mesurée** (`ResizeObserver`), et `lineTops` en
  déduit où commence la suivante : une ligne qui s'allonge, comme un tiroir qui s'ouvre, repousse celle d'après.
- **Ce qui avance, ce sont des ressorts** ([motion.ts](../../src/renderer/src/floors/motion.ts)) : un ressort repart toujours de
  là où il est, avec sa vitesse. On peut donc changer d'avis en plein mouvement (bas, bas, haut…) sans aucun à-coup. Celui des
  lignes dépasse sa cible de 4,5 % avant de s'y poser ; les autres se posent sans dépasser.
- **Une seule boucle pour tout le menu**, qui s'arrête dès que plus rien ne bouge : menu immobile = rien à calculer. La carte
  graphique déplace des dessins déjà faits (`will-change`, seulement pendant le mouvement) ; à l'arrêt, chaque élément est
  redessiné une fois, bien net.
- **Un contenu à la place d'un autre** (le tiroir d'à côté) : l'ancien part d'abord, vite (0,14 s), le nouveau arrive ensuite
  ([Swap.tsx](../../src/renderer/src/floors/Swap.tsx)). Jamais deux textes l'un sur l'autre.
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

- **Ses mots** : [bandList.ts](../../src/renderer/src/floors/bandList.ts) (`useHubBand`). Chacun a un nom, une icône, et `run`, qui
  ouvre sa page (`openPage`). `WORD_OF_PAGE` et `WORD_OF_WINDOW` disent l'inverse : quel mot garde son trait pendant que telle page,
  ou telle fenêtre, est ouverte. La case des téléchargements vient de
  [downloadsBand.ts](../../src/renderer/src/downloads/downloadsBand.ts).
- **L'affichage** : [HubBand.tsx](../../src/renderer/src/floors/HubBand.tsx), posé dans la barre du haut par
  [TopBar.tsx](../../src/renderer/src/components/TopBar.tsx). Il **mesure** la place qui reste (`foldFor`) : trop peu, et des mots ne
  gardent que leur icône, dans cet ordre (`FOLD`) : Rechercher, Son et Paramètres ; puis Amis ; puis Musique et les
  téléchargements. Ce qui change (le titre, les amis) cède en dernier.
- **La navigation** est dans `onAction` d'[App.tsx](../../src/renderer/src/App.tsx) : `bandFocus` (le mot, `null` = il dort). Allumé,
  il pose la classe `band-open` sur `.app` : c'est elle qui fait reculer le carrousel. Les autres boutons (LB / RB, Rechercher,
  View…) éteignent le bandeau et gardent leur effet.
- **Les courbes « ressort »** (`--floor-ease`, `--floor-ease-soft`, `--floor-ease-pop`, en haut de
  [floors.css](../../src/renderer/src/floors/floors.css)) : la fonction CSS `linear()` reprend les points d'un vrai ressort amorti,
  calculés une fois pour toutes. Le bandeau s'en sert, et tout ce qui bouge autour du menu (la pile, le nom du jeu).
- **Les icônes** : [FloorIcon.tsx](../../src/renderer/src/floors/FloorIcon.tsx) reprend les dessins au trait de
  [TileIcon.tsx](../../src/renderer/src/home/TileIcon.tsx), dessinés pour Gamer Room (aucun logo de marque).

Le menu et le bandeau font leurs actions par **une seule liste** (`FloorActions`, remplie dans `App.tsx`) : ouvrir la fiche, la
recherche, changer un réglage du jeu…

## Pièges et cas particuliers

### Dans le menu

- ⚠️ **La souris ne fait JAMAIS défiler le menu.** Une première version descendait quand on passait sur la ligne d'en dessous :
  souris posée en bas de l'écran, le menu défilait tout seul (Isaac, 28/12/2026). `onMove` ne choisit donc que dans la ligne où
  l'on est ; changer de ligne demande la molette ou un clic. Et quand c'est la souris qui a changé de ligne, rien n'y est choisi
  d'avance (`byMouse`) : la moindre touche reprend la main.
- ⚠️ **Le focus se perd facilement**, et le perdre, c'est perdre le choix. Trois cas sont prévus : une ligne arrive à peine et n'a pas
  encore de quoi être choisi (`take` réessaie pendant 3 s) ; une ligne s'ajoute, s'en va ou change de rang (`stay` : on reste sur la
  sienne, sans bruit, par exemple quand « Ta partie » arrive devant) ; une page ou une fenêtre s'ouvre par-dessus (`covered` : le
  choix est repris quand elle s'en va).
- ⚠️ **Bas ne s'arrête jamais dans un tiroir.** Sur la première maquette, bas entrait dans le tiroir de l'élément choisi : Isaac
  l'a refusé, « ça bloque la fluidité ». On y entre avec A ; bas passe toujours à la ligne suivante.
- ⚠️ **Le logo du jeu n'est écrit que sur la ligne qui parle de lui** ([GameTitle.tsx](../../src/renderer/src/floors/GameTitle.tsx)).
  Ailleurs, il laissait croire que la musique ou les amis étaient ceux du jeu (demande d'Isaac).
- ⚠️ **Rien d'inventé** : un élément montre ce que Gamer Room sait vraiment, ou n'est pas là. La maquette avait des idées sans données
  derrière (« Plus que 3 objets », « Joue depuis 40 min », la batterie de la manette…) : elles ne sont pas dans l'appli.
- **Une image qui n'arrive pas** (adresse qui n'existe plus, plus d'Internet) : [Picture.tsx](../../src/renderer/src/floors/Picture.tsx)
  montre autre chose à la place (un petit trophée, une carte vide), jamais le dessin « image cassée » du navigateur. Pour la musique,
  quand Windows ne donne pas de pochette, le titre prend sa place.
- **La fiche du jeu s'ouvre PAR-DESSUS le menu**, sans revenir au carrousel : la jaquette de la pile y va, et en revient. En la
  fermant, on retrouve l'élément où l'on était. Une page ou une fenêtre (Amis, Réglages du jeu, la jaquette…) pareil.
- **« Reprendre » depuis le menu** : le menu se referme et le jeu revient en même temps. Le trajet de la jaquette est calculé depuis sa
  place **au repos** (`restRect`), pas depuis la petite pile qui est en train de se déplier.
- **Un jeu qui se lance** ramène d'abord sur le carrousel, bandeau éteint, pages et fenêtres fermées : la carte du jeu part de sa
  vraie place.
- **En remontant, les mots du menu partent d'abord** ; le nom du jeu et les bibliothèques ne reviennent que sur une place libre.
  `leaveMenuSoftly` pose la classe `hm-leaving` **avant** que l'écran soit redessiné : posée après, le retour avait déjà commencé.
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
  quand la fiche du jeu s'ouvre, le hub rétrécit un peu (`html.window-open`), le voile rétrécissait avec lui et laissait une **bande
  claire sur les bords** de l'écran (vu le 18/12/2026). Et il est **sous les jaquettes** (`z-index: -1`) : la petite pile garde ses
  couleurs. Avec une image du jeu en fond, il couvre aussi la gauche (une image peut être très claire, là où sont écrits les textes).
- **Les onglets des bibliothèques s'effacent dans le menu** : ils ne parlent que du carrousel.
- **Pas de flou sur les éléments** (`backdrop-filter`) : une vingtaine d'éléments floutés par-dessus la lave, qui bougent en même
  temps, coûteraient trop cher à la carte graphique. Le voile suffit pour lire. Au lancement d'un jeu, le menu n'est pas flouté non
  plus (le flou sur tout l'écran pendant une animation est lourd, voir `floors.css`).
- **La lave ne bouge pas avec le carrousel** : seul le carrousel se range (ou recule, pour le bandeau). Faire bouger la lave avec
  l'étagère a déjà été essayé et refusé (ça donnait mal à la tête).
- ⚠️ **La souris ne choisit un élément que si elle BOUGE** (`onPointerMove` avec `moved`, dans `motion.ts` : `movementX` ou
  `movementY`), dans le menu, les tiroirs et « Personnaliser ». Avant, une souris posée immobile au milieu de l'écran « volait »
  le choix de la manette : quand une rangée glisse sous la flèche, le navigateur envoie de faux mouvements de souris (sans
  déplacement), et l'élément passé dessous devenait l'élément choisi.
- **Menu ouvert, `.hub-floors` prend la souris sur tout l'écran** (`pointer-events: auto`) : la molette n'y marchait qu'au-dessus
  d'une rangée, entre deux elle ne faisait rien. Une seule ligne par coup de molette (0,38 s entre deux), et une seule par geste sur un
  pavé tactile, qui envoie une rafale de petits crans.
- ⚠️ **La poignée est À CÔTÉ de `.hub-floors`, au-dessus du nom du jeu** (`.hub-floors-peek`, z-index 6). Le nom du jeu et ses
  boutons (`.details`, z-index 5) ont une grande marge transparente en bas de l'écran : posée dans le menu (z-index 4), la poignée
  était dessous et ne recevait aucun clic. Elle n'est là qu'au clavier et à la souris (à la manette, le stick), carrousel seul à
  l'écran (`floorsReachable`, `App.tsx`).
- **Le coup de souris vers le haut** (`useDragScroll.ts`, `onSwipeUp`) : dès que la souris part plus vers le haut ou le bas que de
  côté, ce n'est plus un glisser de l'étagère (elle ne défile pas) ; à 8 % de la hauteur de l'écran vers le haut, le menu arrive. Le
  clic qui suit est annulé. Il marche même si le glisser est coupé dans les Paramètres.
- ⚠️ **Dans ce menu, A agit pour de vrai** : il met en pause la vraie musique, invite un vrai ami en vocal, ferme le jeu en cours. Un
  test automatique ne doit jamais y appuyer. Pareil derrière le mot « Son » du bandeau : dans sa page, A change la sortie du son de
  **tout** le PC.
- **« Ce PC » ne montre que la place d'un disque** : le premier, dans l'ordre des lettres, où un jeu est installé.
- Le menu et le bandeau n'existent que dans la DA principale (`App.tsx`). Les DA de test (Nouvelle DA, Cinéma, Pop,
  `AppConsole.tsx`) ont leur propre accueil, avec leurs sections ([L'accueil](./accueil.md)).

### Dans le bandeau

- ⚠️ **Deux fichiers ne doivent pas avoir le même nom à la casse près** : `HubBand.tsx` (l'affichage) et la liste de ses mots
  s'appelleraient volontiers `hubBand.ts`. Windows ne fait pas la différence entre majuscules et minuscules : TypeScript confond
  les deux (arrivé avec `HubFloors.tsx` / `hubFloors.ts`). D'où le nom `bandList.ts`.
- **Un deuxième clic ferme la page, mais pas le deuxième clic d'un double-clic** : pendant 0,45 s après l'ouverture, il ne compte pas
  (`DOUBLE_CLICK_MS`). Sinon, un double-clic ouvrait et refermait la page aussitôt.
- **Au repos, les mots ne se plient qu'à la manette** : à la souris, des cases qui changent de largeur sous la flèche
  la feraient passer d'une case à l'autre toute seule. Seul cas : le tout premier mouvement de souris après la
  manette déplie les mots, et la case visée peut glisser un peu.
- **La case des téléchargements arrive à gauche de toutes les autres** : les rangs changent. Le mot choisi est donc
  décalé d'un cran en même temps (`App.tsx`), sinon on se retrouverait sur son voisin.

## Idées pour plus tard

- Dans « Clips » : voir le clip en grand, avec le son, sans aller au carnet.
- Dans « Ce PC » : la place de chaque disque.

Pourquoi trois lignes au départ, « Personnaliser », et un bandeau sans tiroirs :
[décision 0075](../decisions/0075-un-volet-et-des-pages.md). Pourquoi des lignes, leurs formes et le tambour :
[décision 0068](../decisions/0068-menu-sous-le-carrousel-en-lignes.md). Pourquoi des étages plutôt qu'un menu en liste :
[décision 0032](../decisions/0032-hub-en-etages.md). Pourquoi la croix et le bandeau :
[décision 0035](../decisions/0035-hub-en-croix.md). Pourquoi le Magasin et le Carnet en sont sortis :
[décision 0043](../decisions/0043-magasin-et-carnet-en-pages.md). La souris dans le hub :
[décision 0053](../decisions/0053-la-souris-dans-le-hub.md).
