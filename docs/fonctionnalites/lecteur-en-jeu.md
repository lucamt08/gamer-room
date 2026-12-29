# Le lecteur de musique

**Mots-clés :** lecteur, page Musique, musique en jeu, playlists, morceaux, tous les titres, playlists proposées, Pour toi, Tes
playlists, En ce moment, Les tops, Ambiances, Pour jouer, Radios, radio en jeu, mix, Apple Music, MusicKit, En écoute, En pause,
Ensuite, file d'attente, cœur, j'aime, aléatoire, répéter, avancer dans un morceau, rechercher, Service, Choisir mon service, Voir
en grand, l'entre-deux, plein écran, réduire, appui long, volet, un seul trait, pochette, gamemenu/player, PlayerBox, cqh

**Fichiers :**
**ce qu'on demande à Apple Music** (processus principal) : [appleMusicLists.ts](../../src/main/appleMusicLists.ts) (les playlists par famille, les morceaux, les gestes) ·
[appleMusicPage.ts](../../src/main/appleMusicPage.ts) (les textes exécutés dans sa page) · [appleMusicWeb.ts](../../src/main/appleMusicWeb.ts) (ce qui joue, les boutons) ·
**les données, côté menu** : [useMusic.ts](../../src/renderer/src/gamemenu/data/useMusic.ts) · [useShelves.ts](../../src/renderer/src/gamemenu/data/useShelves.ts) · [useTracks.ts](../../src/renderer/src/gamemenu/data/useTracks.ts) ·
[useRadio.ts](../../src/renderer/src/gamemenu/data/useRadio.ts) (les radios) ·
**le lecteur** : [Player.tsx](../../src/renderer/src/gamemenu/player/Player.tsx) (ce qu'on peut y faire) · [movement.ts](../../src/renderer/src/gamemenu/player/movement.ts) (le mouvement) ·
[PlayerBox.tsx](../../src/renderer/src/gamemenu/player/PlayerBox.tsx) (le même, posé dans la page « Musique » du hub) · [stageSize.ts](../../src/renderer/src/gamemenu/player/stageSize.ts) (la taille de sa place) ·
[where.ts](../../src/renderer/src/gamemenu/player/where.ts) (où on en est) · [keys.ts](../../src/renderer/src/gamemenu/player/keys.ts) (les touches) ·
[geometry.ts](../../src/renderer/src/gamemenu/player/geometry.ts) · [places.ts](../../src/renderer/src/gamemenu/player/places.ts) (les mesures) ·
**ses pièces** : [Song.tsx](../../src/renderer/src/gamemenu/player/Song.tsx) (ce qui joue) · [queue.ts](../../src/renderer/src/gamemenu/player/queue.ts) · [Seek.tsx](../../src/renderer/src/gamemenu/player/Seek.tsx) (la barre) ·
[Shelves.tsx](../../src/renderer/src/gamemenu/player/Shelves.tsx) (les familles) · [ListHead.tsx](../../src/renderer/src/gamemenu/player/ListHead.tsx) · [TrackList.tsx](../../src/renderer/src/gamemenu/player/TrackList.tsx) (une playlist ouverte) ·
[UpNext.tsx](../../src/renderer/src/gamemenu/player/UpNext.tsx) (« Ensuite ») · [Search.tsx](../../src/renderer/src/gamemenu/player/Search.tsx) · [Corner.tsx](../../src/renderer/src/gamemenu/player/Corner.tsx) (les petits mots) ·
[pointer.ts](../../src/renderer/src/gamemenu/player/pointer.ts) (la souris) ·
[player.css](../../src/renderer/src/gamemenu/player/player.css) · [lists.css](../../src/renderer/src/gamemenu/player/lists.css) · [left.css](../../src/renderer/src/gamemenu/player/left.css) (dans « Le volet ») ·
**en grand** (la page du hub, et le plein écran en jeu) : [Full.tsx](../../src/renderer/src/gamemenu/player/full/Full.tsx) · [Fan.tsx](../../src/renderer/src/gamemenu/player/full/Fan.tsx) (la rangée de pochettes) · [Words.tsx](../../src/renderer/src/gamemenu/player/full/Words.tsx) ·
[Backdrop.tsx](../../src/renderer/src/gamemenu/player/full/Backdrop.tsx) (le fond animé) · [keys.ts](../../src/renderer/src/gamemenu/player/full/keys.ts) · [measures.ts](../../src/renderer/src/gamemenu/player/full/measures.ts) · [full.css](../../src/renderer/src/gamemenu/player/full/full.css)

## En une phrase

**Un seul lecteur, à deux endroits** : ses playlists, celles qu'Apple Music propose, **tous** les morceaux de chacune, et les
radios. Il est **petit** dans le [menu sur le côté](./menu-en-jeu.md), à côté du jeu, et **en grand** dans la page « Musique » du
hub.

## Ce que voit le joueur

| Où | Comment on y va | Comment il est |
| --- | --- | --- |
| La page **Musique** du hub | « Musique », en haut de l'écran, ou un clic sur la pochette de la ligne « Musique » du [menu sous le hub](./etages-du-hub.md) | en grand, tout de suite |
| Le menu sur le côté, en jeu ou par-dessus le hub | « Musique », dans ce menu | petit ; « Plein écran » n'est qu'une option |

Pourquoi petit en jeu ? Pour changer de morceau **sans perdre la partie de vue**. Dans le hub, rien à surveiller : autant
prendre toute la place.

(Tout cela, dans la DA principale. Les DA de test gardent leur « Lecteur audio », une fenêtre du hub :
[Musique et vocal](./musique-et-vocal.md).)

### En petit

En haut, ce qui joue : la pochette, le titre, l'artiste, un cœur, la barre du morceau et ses commandes (aléatoire,
précédent, pause, suivant, répéter). En dessous, les playlists, une rangée par famille. En descendant, le haut se replie en
une petite barre pour leur laisser la place.

### En grand

Trois coins, pour tout voir à la fois :

- **En haut à gauche, ce qui joue** : la pochette, le titre, la barre du morceau, précédent, **un gros « Pause »**, suivant. Il
  n'en bouge jamais, même quand on ouvre une playlist ou qu'on cherche : on peut toujours couper la musique d'un seul geste.
- **Dessous, les playlists** : celle qu'on regarde, en grand, avec son nom, « Écouter » et « Aléatoire » ; les autres attendent à
  sa droite, avec les noms des familles juste au-dessus (un clic y va).
- **À droite, ses morceaux** : on en voit le début dès qu'on s'arrête sur une playlist, et tous une fois qu'on l'a ouverte.

**La grande vue** : un clic sur la pochette de ce qui joue (« Voir en grand », ou A) la montre sur toute la page, avec **toutes**
ses commandes (aléatoire, répéter, le cœur), le volume de la musique et « Ensuite ». Un autre clic, ou B, ramène aux playlists.

C'est « l'entre-deux » demandé par Isaac : ce qui joue en très grand tout le temps poussait les playlists et les morceaux hors de
l'écran ([décision 0075](../decisions/0075-un-volet-et-des-pages.md)).

Derrière, un [fond animé](./apparence.md) prend les couleurs de la playlist qu'on regarde (du morceau, dans la grande vue). Dans
le hub, la page commence sous le bandeau ; « Plein écran » lui donne tout l'écran, bandeau compris. « Réduire » ramène **au même
endroit** : même playlist, même ligne.

### Les familles de playlists

| Famille | D'où elle vient |
| --- | --- |
| **Pour toi** | Ce qu'Apple a préparé pour ce joueur (ses mix…), comme sur sa page d'accueil |
| **Tes playlists** | Sa bibliothèque |
| **En ce moment** | Les playlists les plus écoutées dans son pays |
| **Les tops** | Les classements : son pays, le monde, quelques grandes villes |
| **Ambiances** | Une ou deux playlists d'Apple par humeur : détente, concentration, motivation… |
| **Pour jouer** | La rubrique « Jeux vidéo » d'Apple |
| **Radios** | Des radios en direct, **sans aucun compte** : ses favorites, puis les plus écoutées de son pays |

Une famille qu'Apple ne donne pas n'est pas montrée : jamais de rangée vide.

### Ce qu'on peut faire

- **Ouvrir une playlist** : sa pochette, son nom, combien de titres et combien de temps, « Écouter », « Aléatoire », puis
  **tous ses morceaux**, qu'il y en ait 19 ou 2 000. Celui qui joue est marqué, et la liste s'ouvre dessus. En choisir un
  joue la playlist à partir de là.
- **En écoute** (en petit : choisir le morceau qui joue déjà, ou ce qui joue en haut d'une playlist ; en grand : la grande vue) :
  ses commandes, le volume de la musique, et **« Ensuite »**, ce qui vient après. Le choisir y va tout droit.
- **Écouter une radio** : elle démarre tout de suite, sans s'ouvrir (elle n'a pas de morceaux). « Morceau suivant » passe à la
  radio d'à côté. Du direct ne se met pas en pause : « Pause » l'arrête, « Lecture » relance la même. Toutes les autres, et ses
  favorites : « Service », puis « Toutes les radios ».
- **« Lecture » quand rien n'a encore joué** (avec Apple Music) : la playlist choisie démarre. Un bouton qui ne ferait rien aurait
  l'air cassé.
- **Rechercher** (avec Apple Music) : dans tout son catalogue. Un titre se lance ; une playlist ou un album s'ouvre, avec tous ses
  morceaux.
- **Service** : changer de service de musique, ou en relier un ([Musique et vocal](./musique-et-vocal.md)). « Retour » ramène au
  lecteur.

### Dans les deux menus en jeu

C'est le même lecteur, avec l'allure de chaque [menu](./menu-en-jeu.md) :

| | **Le volet** | **Un seul trait** |
| --- | --- | --- |
| Il sort… | du bouton « Musique », et prend la place d'une page | de la pochette posée sur le trait, dans un panneau de verre |
| La barre du morceau | la sienne | **le trait** lui-même |
| Ce qu'on choisit | devient clair (plaque claire, texte foncé), comme dans tout ce menu | s'éclaire, le reste baisse d'un ton |
| LB / RB | l'autre page du menu | une famille plus loin, ou une page de morceaux |

En plein écran, il n'y a plus de différence : c'est l'écran décrit plus haut, et LB / RB vont de famille en famille.

### Les commandes

| Pour… | Manette | Clavier / souris |
| --- | --- | --- |
| Ouvrir, choisir, jouer | A | `Entrée`, un clic |
| Pause / lecture, de partout | X | `C` |
| Morceau d'avant, morceau suivant | LT / RT | `Ctrl` + `←` `→` |
| Écouter la playlist choisie ; dans une playlist ouverte, l'écouter mélangée | Y | `E` |
| Passer au plein écran, et en revenir | Menu (☰) | `F`, ou « Plein écran » / « Réduire » |
| Voir en grand ce qui joue (en plein écran) | A sur sa pochette | un clic sur sa pochette |
| Rechercher | clic du stick gauche, ou « Rechercher » | `Ctrl` + `F` |
| Changer de famille (en plein écran) | stick droit | un clic sur son nom |
| Aller vite dans une longue liste | stick droit | la molette (plus on la tourne vite, plus elle va loin), ou attraper la liste et la lancer |
| Avancer dans le morceau | | tirer la barre |
| Revenir | B | `Échap`, « Retour » |

**Dans la page du hub**, quelques boutons gardent le rôle qu'ils ont sur [toutes les pages](./pages-en-plein-ecran.md#se-deplacer) :
LB / RB (`Tab`) changent de page, LT / RT (`Ctrl` + `←` `→`) vont au Carnet et au Magasin, ☰ (`M`) ouvre le volet.

### Sans Apple Music

Apple Music est le seul à donner ses playlists et leurs morceaux. Sans lui, le lecteur montre ce que Windows dit de la musique du
PC, qu'elle vienne de Spotify, de Deezer ou d'un site (titre, artiste, pause, suivant, précédent), et les **radios**.

Rien n'est relié, et rien ne joue ? « Musique » dit **« Choisir mon service »**, et ouvre cette page à la place du lecteur, même en
pleine partie. La radio démarre tout de suite, sans quitter le jeu. Pour se connecter à un service, le hub revient d'abord, le jeu
attend en pause, et la fenêtre du service s'ouvre dans Gamer Room ([Musique et vocal](./musique-et-vocal.md)).

## Comment ça marche

```mermaid
flowchart LR
  M["Le menu sur le côté"] --> A["Player.tsx<br/>le lecteur"]
  H["La page « Musique » du hub<br/>(PlayerBox.tsx)"] --> A
  A --> B["data/<br/>useMusic, useShelves,<br/>useTracks, useRadio"]
  B -->|"window.api.appleWeb…"| C["main/appleMusicLists.ts"]
  C -->|"un texte de appleMusicPage.ts,<br/>par le tuyau"| D["La page d'Apple Music<br/>(navigateur à part)"]
  D -->|"playlists, morceaux"| C
  B -->|"window.api.playRadio"| R["main/radio.ts"]
```

1. **Tout vient de la page d'Apple Music** que Gamer Room pilote déjà ([Musique et vocal](./musique-et-vocal.md), points 11
   à 13). Ce qu'on lui demande, mot pour mot, est dans `appleMusicPage.ts` : rien que des textes de JavaScript, que la page
   exécute avec son outil à elle, [MusicKit](../glossaire.md). Un numéro reçu de l'interface est vérifié (`APPLE_ID`) avant
   d'entrer dans la page.
2. **Les familles** (`readShelves`) sont lues 3 s après la connexion, chacune à part : si Apple en refuse une, les autres
   sont là. Elles restent en mémoire, jamais sur le disque : en jeu, le lecteur s'ouvre déjà rempli. Au bout de 10 min, elles
   sont relues derrière, sans faire attendre.
3. **Les morceaux** (`useTracks`) arrivent par centaines : les 100 premiers s'affichent tout de suite, les autres suivent
   tout seuls. Seules les lignes visibles sont dessinées (`TrackList.tsx`, une [liste virtuelle](../glossaire.md)).
4. **Ce qu'on demande se voit tout de suite** (`Guess`, `useMusic.ts`) : la pochette et le titre changent sans attendre
   Apple, qui met jusqu'à une seconde. Sa réponse remplace ce qu'on a montré d'avance dès qu'elle dit la même chose ; s'il
   refuse, tout revient comme avant, avec un message.
5. **Où on en est** (`where.ts` : la page, la playlist ouverte, la ligne choisie) est partagé par les deux tailles. C'est ce
   qui permet d'agrandir et de réduire sans rien perdre.
6. **Ce qu'on peut faire** est dans `Player.tsx`, **le mouvement** dans `movement.ts`. Le menu donne le rythme : à chaque
   image, il dit d'où sort le lecteur (la ligne du trait, ou le bouton du volet), et tout se pose à sa place.
7. **Le même dans la page du hub** : `PlayerBox.tsx` pose `Player.tsx` dans une boîte, et il s'y ouvre tout de suite en grand.
   Toutes ses mesures sont en **1 % de la hauteur de sa place** (`cqh`). Sa place, c'est tout l'écran dans le menu, et cette
   boîte dans le hub : `stageSize.ts` le lui dit. Il y tient donc toujours en entier, à la bonne taille, sous le bandeau
   comme en plein écran.
8. **Les radios** (`useRadio.ts`) se présentent comme des playlists (une pochette, un nom, une adresse en `radio:`) : le reste du
   lecteur n'a presque rien à savoir d'elles. 24 au plus : ses favorites, puis les plus écoutées du pays. L'annuaire n'est lu
   qu'une fois, et seulement quand on va montrer la liste.
9. **Une seule musique à la fois** : lancer une playlist arrête la radio, et une radio met Apple Music en pause
   ([Musique et vocal](./musique-et-vocal.md)).

### Les mouvements

Ils suivent les règles du [menu en jeu](./menu-en-jeu.md#les-mouvements) (des ressorts, une seule boucle d'images), et une de
plus : **une chose reste la même chose**. Il n'y a jamais deux pochettes ni deux titres.

- La pochette du menu EST celle du lecteur : elle grandit, se replie, et retourne d'où elle vient.
- La pochette d'une playlist vole de sa rangée au haut de sa liste ; en passant en plein écran, c'est encore elle qui part.
- En grand, ce qui joue glisse de son coin à la grande vue, et retour : la même pochette, le même titre. Les autres commandes
  n'arrivent qu'une fois la place libre.
- Un morceau garde son rang en passant d'« Ensuite » à « ce qui joue » (`queue.ts`) : la même pochette glisse, au lieu d'une
  qui disparaît et d'une autre qui apparaît.
- Rien n'arrive avant que sa place soit libre : la recherche attend que le lecteur se soit effacé, « Retour » attend que la
  grande pochette se soit repliée.

### Ajouter une famille

1. Son nom dans `MusicShelfId` ([types.ts](../../src/shared/types.ts)) et le texte qui la lit dans `SHELVES`
   (`appleMusicPage.ts`) : l'ordre de `SHELVES` est celui du lecteur.
2. Son nom affiché dans `shelfName` (`useShelves.ts`), puis `npm run langues` ([Les langues](./langues.md)).

`appleMusicPage.ts` n'importe pas Electron, exprès : ses textes s'essaient tels quels dans la console de la vraie page
d'Apple Music, sans lancer Gamer Room.

## Pièges et choses à savoir

- **Ne jamais démarrer Apple Music depuis un jeu.** Il démarre caché DERRIÈRE le hub, et le hub passe devant tout le temps
  qu'il faut (`startWebPlayerHidden`) : le jeu serait recouvert. C'est pour ça que relier un service en pleine partie **ramène
  d'abord au hub** ([Ce que le menu demande au hub](./menu-en-jeu.md#ce-que-le-menu-demande-au-hub)).
- **Jamais la taille de la fenêtre dans une mesure du lecteur** (`window.innerHeight`) : dans le hub, il n'a que sa boîte. C'est
  `stage` (`geometry.ts`) qui donne sa place. Seule exception, voulue : sa marge de gauche, la même que celle des autres pages.
- **Une pochette peut ne pas arriver**, surtout le logo d'une radio (il change de place, ou il est en `http`, que l'interface
  refuse) : une note de musique prend sa place, jamais le petit dessin « image cassée » du navigateur
  ([Picture.tsx](../../src/renderer/src/floors/Picture.tsx), la même brique que le menu sous le hub).
- **Une radio ne doit pas être là deux fois** : Windows l'annonce aussi, comme n'importe quelle musique du PC. `isRadioItself`
  (`useRadio.ts`) la reconnaît.
- **Le hub et le menu sont deux fenêtres** : un lecteur qui s'ouvre ne sait rien de ce que l'autre a déjà appris. Le main lui redit
  donc tout (`watchAppleWebPlayback`). Sinon, un morceau en pause ne lui arrivait jamais, et il écrivait « Rien ne joue ».
- **Ce n'est pas une façon « officielle »** de piloter Apple Music. Si Apple change son site, une famille ou le cœur peut
  disparaître ; le reste marche toujours (chaque demande est à part, et aucune n'attend sans fin).
- **Mélanger ET partir d'un morceau** : en mélangeant, MusicKit range le morceau choisi en premier, mais reste à son ancien
  numéro. Un autre partait. La file est donc d'abord rangée dans l'ordre, puis mélangée, puis on retrouve le bon morceau
  (`playListText`).
- **Le cœur a trois réponses** : aimé, pas aimé, et « Apple ne le dit pas ». Dans le dernier cas, il n'est pas montré, plutôt
  qu'un cœur vide qui serait faux.
- **Une ligne de texte trop longue se coupe avec `overflow-x: clip`**, jamais `overflow: hidden` : la boîte rognait le haut
  des « É » et le bas des « g » (encore plus en russe et en chinois : une autre police, dont les lettres descendent plus bas).
- **React et `setStyle` n'écrivent jamais la même propriété** : `setStyle` retient ce qu'il a écrit pour ne pas le refaire.
  Si React change la même chose, l'écran garde l'ancienne valeur.
- **Une souris immobile ne choisit rien** (`hasMoved`) : une liste qui défile dessous volait le choix de la manette.
- **Les lettres tapées dès l'ouverture de la recherche** se perdaient : un champ encore invisible ne peut pas recevoir le
  clavier. Il est donc là tout de suite, à peine visible.
- **Le plein écran se prépare d'avance**, une seconde après l'ouverture du petit : la carte graphique met un instant à
  préparer le fond animé, et l'agrandissement l'aurait montré. Il ne tourne que quand on le voit.

## Pour aller plus loin

- Pourquoi petit d'abord en jeu, et ce qui a été écarté : [décision 0069](../decisions/0069-lecteur-en-jeu-petit-d-abord.md).
  Pourquoi le même dans le hub, et « l'entre-deux » : [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
- Ce qu'il y a autour : [Le menu en jeu, et le volet du hub](./menu-en-jeu.md) et [Les pages en plein
  écran](./pages-en-plein-ecran.md). Se connecter, le volume, les autres sources : [Musique et vocal](./musique-et-vocal.md).
- Idées : les playlists de Spotify (son site n'a pas d'outil comme MusicKit), ranger « Ensuite », ajouter un morceau à une
  playlist.
