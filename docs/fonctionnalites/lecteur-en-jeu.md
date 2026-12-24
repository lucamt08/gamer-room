# Le lecteur de musique en jeu

**Mots-clés :** lecteur, musique en jeu, playlists, morceaux, tous les titres, playlists proposées, Pour toi, Tes playlists,
En ce moment, Les tops, Ambiances, Pour jouer, mix, Apple Music, MusicKit, En écoute, Ensuite, file d'attente, cœur, j'aime,
aléatoire, répéter, avancer dans un morceau, rechercher, plein écran, réduire, appui long, volet, un seul trait, pochette,
gamemenu/player

**Fichiers :**
**ce qu'on demande à Apple Music** (processus principal) : [appleMusicLists.ts](../../src/main/appleMusicLists.ts) (les playlists par famille, les morceaux, les gestes) ·
[appleMusicPage.ts](../../src/main/appleMusicPage.ts) (les textes exécutés dans sa page) · [appleMusicWeb.ts](../../src/main/appleMusicWeb.ts) (ce qui joue, les boutons) ·
**les données, côté menu** : [useMusic.ts](../../src/renderer/src/gamemenu/data/useMusic.ts) · [useShelves.ts](../../src/renderer/src/gamemenu/data/useShelves.ts) · [useTracks.ts](../../src/renderer/src/gamemenu/data/useTracks.ts) ·
**le petit lecteur** : [Player.tsx](../../src/renderer/src/gamemenu/player/Player.tsx) (ce qu'on peut y faire) · [movement.ts](../../src/renderer/src/gamemenu/player/movement.ts) (le mouvement) ·
[where.ts](../../src/renderer/src/gamemenu/player/where.ts) (où on en est) · [keys.ts](../../src/renderer/src/gamemenu/player/keys.ts) (les touches) ·
[geometry.ts](../../src/renderer/src/gamemenu/player/geometry.ts) · [places.ts](../../src/renderer/src/gamemenu/player/places.ts) (les mesures) ·
**ses pièces** : [Song.tsx](../../src/renderer/src/gamemenu/player/Song.tsx) (ce qui joue) · [queue.ts](../../src/renderer/src/gamemenu/player/queue.ts) · [Seek.tsx](../../src/renderer/src/gamemenu/player/Seek.tsx) (la barre) ·
[Shelves.tsx](../../src/renderer/src/gamemenu/player/Shelves.tsx) (les familles) · [ListHead.tsx](../../src/renderer/src/gamemenu/player/ListHead.tsx) · [TrackList.tsx](../../src/renderer/src/gamemenu/player/TrackList.tsx) (une playlist ouverte) ·
[UpNext.tsx](../../src/renderer/src/gamemenu/player/UpNext.tsx) (« Ensuite ») · [Search.tsx](../../src/renderer/src/gamemenu/player/Search.tsx) · [Corner.tsx](../../src/renderer/src/gamemenu/player/Corner.tsx) (les petits mots) ·
[pointer.ts](../../src/renderer/src/gamemenu/player/pointer.ts) (la souris) ·
[player.css](../../src/renderer/src/gamemenu/player/player.css) · [lists.css](../../src/renderer/src/gamemenu/player/lists.css) · [left.css](../../src/renderer/src/gamemenu/player/left.css) (dans « Le volet ») ·
**le plein écran** : [Full.tsx](../../src/renderer/src/gamemenu/player/full/Full.tsx) · [Fan.tsx](../../src/renderer/src/gamemenu/player/full/Fan.tsx) (la rangée de pochettes) · [Words.tsx](../../src/renderer/src/gamemenu/player/full/Words.tsx) ·
[Backdrop.tsx](../../src/renderer/src/gamemenu/player/full/Backdrop.tsx) (le fond animé) · [keys.ts](../../src/renderer/src/gamemenu/player/full/keys.ts) · [measures.ts](../../src/renderer/src/gamemenu/player/full/measures.ts) · [full.css](../../src/renderer/src/gamemenu/player/full/full.css)

## En une phrase

Dans le [menu en jeu](./menu-en-jeu.md) (appui long sur le bouton Xbox / PS), **« Musique »** s'ouvre en un vrai lecteur :
ses playlists, celles qu'Apple Music propose, et **tous** les morceaux de chacune. Il est **petit**, à côté du jeu ; le plein
écran n'est qu'une option.

## Ce que voit le joueur

En haut, ce qui joue : la pochette, le titre, l'artiste, un cœur, la barre du morceau et ses commandes (aléatoire,
précédent, pause, suivant, répéter). En dessous, les playlists, une rangée par famille. En descendant, le haut se replie en
une petite barre pour leur laisser la place.

### Les familles de playlists

| Famille | D'où elle vient |
| --- | --- |
| **Pour toi** | Ce qu'Apple a préparé pour ce joueur (ses mix…), comme sur sa page d'accueil |
| **Tes playlists** | Sa bibliothèque |
| **En ce moment** | Les playlists les plus écoutées dans son pays |
| **Les tops** | Les classements : son pays, le monde, quelques grandes villes |
| **Ambiances** | Une ou deux playlists d'Apple par humeur : détente, concentration, motivation… |
| **Pour jouer** | La rubrique « Jeux vidéo » d'Apple |

Une famille qu'Apple ne donne pas n'est pas montrée : jamais de rangée vide.

### Ce qu'on peut faire

- **Ouvrir une playlist** : sa pochette, son nom, combien de titres et combien de temps, « Écouter », « Aléatoire », puis
  **tous ses morceaux**, qu'il y en ait 19 ou 2 000. Celui qui joue est marqué, et la liste s'ouvre dessus. En choisir un
  joue la playlist à partir de là.
- **En écoute** (choisir le morceau qui joue déjà, ou ce qui joue en haut d'une playlist) : ses commandes, le volume de la
  musique, et **« Ensuite »**, les morceaux d'après. En choisir un y va tout droit.
- **Rechercher** : dans tout Apple Music. Un titre se lance ; une playlist ou un album s'ouvre, avec tous ses morceaux.
- **Plein écran** : le même lecteur, avec de la place. Une seule rangée de grandes pochettes, les morceaux de celle qu'on
  regarde à droite, ce qui joue en bas, et le [fond animé](./apparence.md) du joueur aux couleurs de la pochette. « Réduire »
  revient au petit, **au même endroit** : même playlist, même ligne.

### Dans les deux menus

C'est le même lecteur, avec l'allure de chaque menu :

| | **Le volet** | **Un seul trait** |
| --- | --- | --- |
| Il sort… | du bouton « Musique », et prend la place d'une page | de la pochette posée sur le trait, dans un panneau de verre |
| La barre du morceau | la sienne | **le trait** lui-même |
| Ce qu'on choisit | devient clair (plaque claire, texte foncé), comme dans tout ce menu | s'éclaire, le reste baisse d'un ton |
| LB / RB | l'autre page du menu | une famille plus loin, ou une page de morceaux |

En plein écran, il n'y a plus de différence : c'est le même écran, et LB / RB vont de famille en famille.

### Les commandes

| Pour… | Manette | Clavier / souris |
| --- | --- | --- |
| Ouvrir, choisir, jouer | A | `Entrée`, un clic |
| Pause / lecture, de partout | X | `C` |
| Morceau d'avant, morceau suivant | LT / RT | `Ctrl` + `←` `→` |
| Écouter la playlist choisie ; dans une playlist ouverte, l'écouter mélangée | Y | `E` |
| Passer au plein écran, et en revenir | Menu (☰) | `F`, ou « Plein écran » / « Réduire » |
| Rechercher | clic du stick gauche, ou « Rechercher » | `Ctrl` + `F` |
| Aller vite dans une longue liste | stick droit | la molette (plus on la tourne vite, plus elle va loin), ou attraper la liste et la lancer |
| Avancer dans le morceau | | tirer la barre |
| Revenir | B | `Échap`, « Retour » |

### Sans Apple Music

Rien n'est relié : le lecteur montre ce que Windows dit de la musique du PC (titre, artiste, pause, suivant, précédent) et
dit comment avoir ses playlists. Il se relie dans le **Lecteur du hub** ([Musique et vocal](./musique-et-vocal.md)), jamais
depuis un jeu (voir les pièges).

## Comment ça marche

```mermaid
flowchart LR
  A["Player.tsx<br/>le lecteur"] --> B["data/<br/>useMusic, useShelves, useTracks"]
  B -->|"window.api.appleWeb…"| C["main/appleMusicLists.ts"]
  C -->|"un texte de appleMusicPage.ts,<br/>par le tuyau"| D["La page d'Apple Music<br/>(navigateur à part)"]
  D -->|"playlists, morceaux"| C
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

### Les mouvements

Ils suivent les règles du [menu en jeu](./menu-en-jeu.md#les-mouvements) (des ressorts, une seule boucle d'images), et une de
plus : **une chose reste la même chose**. Il n'y a jamais deux pochettes ni deux titres.

- La pochette du menu EST celle du lecteur : elle grandit, se replie, et retourne d'où elle vient.
- La pochette d'une playlist vole de sa rangée au haut de sa liste ; en passant en plein écran, c'est encore elle qui part.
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
  qu'il faut (`startWebPlayerHidden`) : le jeu serait recouvert. Il démarre dans le Lecteur du hub, avant de jouer.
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

- Pourquoi petit d'abord, et ce qui a été écarté :
  [décision 0069](../decisions/0069-lecteur-en-jeu-petit-d-abord.md).
- Le menu autour : [Le menu en jeu](./menu-en-jeu.md). Se connecter, le volume, les autres sources :
  [Musique et vocal](./musique-et-vocal.md).
- Idées : les playlists de Spotify (son site n'a pas d'outil comme MusicKit), ranger « Ensuite », ajouter un morceau à une
  playlist.
