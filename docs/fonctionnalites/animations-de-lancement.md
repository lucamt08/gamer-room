# Les animations de lancement, au choix

**Mots-clés :** animation de lancement, Le trait, Lever de rideau, Le titre, L'originale, cartouche, fente, rideau de
théâtre, entrer dans les lettres, choisir l'animation, retour au hub, Reprendre, Quitter, partition, valise, film,
image fixe, deux fenêtres, rideau transparent, launchAnimation, dav-la, metteur en scène, voile, répétition,
qui passe d'abord, ordre de passage, croisement, passer derrière la jaquette

**Fichiers :**
[launchAnimations.ts](../../src/shared/launchAnimations.ts) ·
[film.ts](../../src/shared/film.ts) ·
[filmChoice.ts](../../src/main/film/filmChoice.ts) ·
[filmCurtain.ts](../../src/main/film/filmCurtain.ts) ·
[askFilm.ts](../../src/main/film/askFilm.ts) ·
[filmKit.ts](../../src/main/film/filmKit.ts) ·
[groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) ·
[OneSetting.tsx](../../src/renderer/src/panels/settings/OneSetting.tsx) (le réglage, dans la page Paramètres) ·
[launchAnimationSettings.css](../../src/renderer/src/components/launchAnimationSettings.css) ·
[launchPreviewArt.ts](../../src/renderer/src/components/launchPreviewArt.ts) (ses petits films, et leurs images) ·
[LaunchAnimationSettings.tsx](../../src/renderer/src/components/LaunchAnimationSettings.tsx) (la même chose dans la fenêtre
Paramètres des DA de test, quand « Gamer Room (original) » y est choisi) ·
[engine.ts](../../src/renderer/src/film/engine.ts) ·
[clock.ts](../../src/renderer/src/film/clock.ts) ·
[waits.ts](../../src/renderer/src/film/waits.ts) ·
[idle.ts](../../src/renderer/src/film/idle.ts) ·
[score.ts](../../src/renderer/src/film/score.ts) ·
[places.ts](../../src/renderer/src/film/places.ts) ·
[rest.ts](../../src/renderer/src/film/rest.ts) ·
[common.ts](../../src/renderer/src/film/common.ts) ·
[passage.ts](../../src/renderer/src/film/passage.ts) ·
[play.ts](../../src/renderer/src/film/play.ts) ·
[run.ts](../../src/renderer/src/film/run.ts) ·
[choice.ts](../../src/renderer/src/film/choice.ts) ·
[styles/types.ts](../../src/renderer/src/film/styles/types.ts) ·
[styles/index.ts](../../src/renderer/src/film/styles/index.ts) ·
[styles/line.ts](../../src/renderer/src/film/styles/line.ts) ·
[styles/drape.ts](../../src/renderer/src/film/styles/drape.ts) ·
[styles/title.ts](../../src/renderer/src/film/styles/title.ts) ·
[FilmLayer.tsx](../../src/renderer/src/film/FilmLayer.tsx) ·
[layer.css](../../src/renderer/src/film/layer.css) ·
[draw.ts](../../src/renderer/src/film/draw.ts) ·
[paint.ts](../../src/renderer/src/film/paint.ts) ·
[box.ts](../../src/renderer/src/film/box.ts) ·
[back.ts](../../src/renderer/src/film/back.ts) ·
[colors.ts](../../src/renderer/src/film/colors.ts) ·
[art.ts](../../src/renderer/src/film/art.ts) ·
[letters.ts](../../src/renderer/src/film/letters.ts) ·
[veil.ts](../../src/renderer/src/film/veil.ts) ·
[rehearse.ts](../../src/renderer/src/film/rehearse.ts) ·
[hub/director.ts](../../src/renderer/src/film/hub/director.ts) ·
[hub/useHubFilm.ts](../../src/renderer/src/film/hub/useHubFilm.ts) ·
[hub/orders.ts](../../src/renderer/src/film/hub/orders.ts) ·
[hub/measure.ts](../../src/renderer/src/film/hub/measure.ts) ·
[hub/move.ts](../../src/renderer/src/film/hub/move.ts) ·
[hub/kit.ts](../../src/renderer/src/film/hub/kit.ts) ·
[hub/StageWords.tsx](../../src/renderer/src/film/hub/StageWords.tsx) ·
[hub/hub.css](../../src/renderer/src/film/hub/hub.css) ·
[curtain/director.ts](../../src/renderer/src/film/curtain/director.ts) ·
[curtain/CurtainFilm.tsx](../../src/renderer/src/film/curtain/CurtainFilm.tsx) ·
[curtain/curtain.css](../../src/renderer/src/film/curtain/curtain.css)

## En une phrase

Dans la DA principale, le joueur choisit **comment un jeu se lance** : Le trait, Lever de rideau, Le titre, ou
L'originale (Paramètres → Allure → « Quand un jeu se lance »). Son choix vaut pour **tout le voyage** entre le hub
et le jeu : lancer, revenir au hub, reprendre, quitter.

## Ce que voit le joueur

### Les quatre choix

| Animation | L'idée |
| --- | --- |
| **Le trait** | La jaquette est une **cartouche**, et le trait de couleur sous « Jouer » est la **fente** : elle s'y enfonce. Quand le jeu est prêt, l'écran s'ouvre en deux le long de ce trait |
| **Lever de rideau** | La grande image du jeu tombe comme un **rideau de théâtre**, puis se lève sur le jeu |
| **Le titre** | Comme au cinéma : tout s'éteint, le **nom du jeu** s'avance seul dans le noir. Ses lettres deviennent des fenêtres, et on entre dans le jeu à travers l'une d'elles |
| **L'originale** (au départ) | Celle qui existait avant : la jaquette s'envole, un écran de chargement, puis des fondus. Elle est expliquée dans [Le rideau](./rideau.md) |

Dans les Paramètres, chaque choix est un petit **film** de l'animation, avec les images du jeu choisi dans le carrousel : celui
qui est choisi et celui qu'on vise rejouent en boucle. Le changement vaut dès le lancement suivant : rien à redémarrer.

### Tout le voyage

**A sur un jeu** ouvre l'[avant-lancement](./avant-lancement.md), le même pour les trois : la boîte, le logo, « Jouer » et
la ligne d'infos du hub **voyagent** jusqu'à leur nouvelle place, les autres cartes sortent de l'écran du côté où il n'y a
pas ces infos, « Infos » et « Retour » arrivent à côté de « Jouer ». La boîte et les infos **ne se croisent jamais**, aux cinq
places du carrousel, à l'aller comme au retour ([qui passe d'abord](#qui-passe-d-abord)). Puis chacune a son geste :

| Moment | Le trait | Lever de rideau | Le titre |
| --- | --- | --- | --- |
| **« Jouer »** | La boîte descend dans la fente, le fond se rassemble dans le trait | La grande image tombe ; la boîte et le logo se rangent en bas à gauche, comme sur une affiche | Tout s'éteint, sauf le nom du jeu, qui s'avance |
| **On attend le jeu** | Le trait respire (ou se remplit, pendant une mise à jour) | Pareil, sur l'affiche | Une lumière passe derrière les lettres |
| **Le jeu est prêt** | Le trait traverse l'écran, qui s'ouvre en deux | Le rideau se lève | On entre dans une lettre |
| **Bouton Xbox / PS** | Les deux moitiés se referment, puis le hub se déplie depuis le trait | Le rideau redescend avec tout ce qui est accroché à lui | Le noir se referme autour du nom, puis la lumière revient |

- **« Reprendre »** : le même geste à l'envers.
- **« Quitter »** : l'écran se referme sur le jeu, « Fermeture de Zelda… » s'affiche, puis tout rentre sur l'étagère.
- **Le jeu s'est fermé tout seul** : le hub sort du noir. Si ses programmes mettent du temps à finir, « Zelda s'est
  fermé » s'affiche en attendant.
- **Sous l'attente** : ce qui se passe (« Steam démarre le jeu… »), puis, au bout d'une seconde environ, « Annuler » et
  « Afficher le launcher ». Un jeu qui démarre vite ne les montre jamais.
- **Changer d'avis** marche à tout moment, même en plein mouvement : rien ne saute, tout repart de là où c'est. **B**
  pendant le départ annule le lancement.
- **Menu en jeu** (appui long) : il garde sa propre arrivée, la même avec toutes les animations. « Quitter » referme le
  rideau par-dessus lui.
- **Lancé d'ailleurs que du carrousel** (la recherche, une tuile…) : l'écran passe au noir, puis l'image de l'attente
  s'allume. Tout le reste est pareil.

### Quand c'est toujours L'originale

- dans les DA de test (« Nouvelle DA », « Cinéma », « Pop »), qui ont [leurs propres mises en scène](./da-cinema-et-pop.md) ;
- quand Windows demande de **réduire les animations** (L'originale a déjà sa version calme) ;
- le temps d'un passage, quand il manque quelque chose (voir « Le filet » plus bas).

## Comment ça marche

### Le problème : deux fenêtres pour une seule image

Le **hub** et le **rideau** sont deux fenêtres de Windows. Le hub ne peut pas rester à l'écran pendant que le jeu
démarre (il doit se cacher), et le rideau ne peut pas être là avant. Au milieu de l'animation, il faut donc **changer de
fenêtre**. L'originale règle ça en passant par le noir absolu
([décision 0015](../decisions/0015-lancement-qui-passe-par-le-noir.md)) : deux écrans noirs sont forcément pareils. Mais
la jaquette doit alors disparaître, puis réapparaître.

### La solution : un seul film, deux projecteurs

- **L'image ne dépend que d'une liste de nombres** ([engine.ts](../../src/renderer/src/film/engine.ts)) : la place de la
  boîte, la largeur du trait, la présence du logo… Il y en a une soixantaine.
- Chaque nombre suit une **partition** écrite d'avance : « va de 0 à 1 entre telle et telle heure, avec telle courbe ».
  À une heure donnée, l'image est donc **toujours exactement la même**, quelle que soit la fenêtre qui la dessine.
- Le hub et le rideau ont le **même dessin** ([draw.ts](../../src/renderer/src/film/draw.ts)) et la **même heure**
  ([clock.ts](../../src/renderer/src/film/clock.ts)).
- On change de fenêtre sur une **image fixe** : celle qui a fini donne sa partition, l'autre dessine la même image sans
  qu'on la voie, le dit, et seulement alors on échange. Mesuré : au plus 2 / 255 d'écart sur quelques points.

Le choix, et ce qui a été écarté : [décision 0065](../decisions/0065-animations-de-lancement-au-choix.md).

```mermaid
sequenceDiagram
    actor J as Joueur
    participant H as Hub
    participant M as main/film/
    participant R as Rideau (invisible)
    J->>H: « Jouer »
    H->>H: joue « launch »
    M->>R: prépare-toi, au-dessus de tout
    H-->>M: arrivé à l'image fixe, voici ma partition
    M->>R: montre cette image
    R-->>M: c'est dessiné
    Note over H,R: Échange : personne ne voit rien
    Note over R: On attend le jeu
    M->>R: le jeu est prêt, joue « open »
    Note over R: Il s'ouvre sur le vrai jeu,<br/>puis se range derrière lui
```

### Les images fixes et les scènes

Une **scène** va d'une image fixe à une autre, et finit **exactement** dessus
([rest.ts](../../src/renderer/src/film/rest.ts) les décrit, [styles/types.ts](../../src/renderer/src/film/styles/types.ts)
les liste).

| Scène | Qui la joue | De → à |
| --- | --- | --- |
| `pre`, `preOut` | Hub | Le carrousel ↔ l'avant-lancement (les mêmes pour les trois) |
| `launch` | Hub | L'avant-lancement → l'image de l'attente |
| `open` | Rideau | L'image de l'attente → le jeu |
| `cancel` | Hub | Lancement annulé : retour à l'avant-lancement |
| `cover`, puis `arrive` | Rideau, puis hub | Bouton Xbox / PS : le jeu → « Reprendre » |
| `leave`, puis `reopen` | Hub, puis rideau | « Reprendre » → le jeu |
| `close`, puis `home` | Rideau, puis hub | « Quitter » → l'étagère |
| `wake` | Hub | Le jeu a disparu tout seul : le hub sort du noir |

**`cover` et `reopen` se jouent sur la photo du jeu**, pas sur le vrai jeu : il est figé dessous
([pourquoi](./bouton-xbox-ps-et-menu-en-jeu.md#le-principe-le-jeu-se-fige-sa-photo-prend-sa-place)). L'animation a toute la carte
graphique pour elle, et rien de ce que fait le jeu ne peut la gêner. Le rideau reçoit donc quelques ordres de plus que « joue
cette scène » ([film.ts](../../src/shared/film.ts)) :

| Ordre | Ce que fait le rideau |
| --- | --- |
| `photo` | Lit la photo d'avance, pendant que le hub joue son départ : elle est prête à l'arrivée |
| `pose`, `empty` | Se montrent avec elle au fond (`photo`), si le jeu est figé |
| `reveal` | Le jeu est revenu dessous : la photo s'efface sur lui (0,18 s) |
| `black` | Devient noir : d'un coup derrière le jeu, en douceur (`slowly`, 0,26 s) s'il doit s'écarter devant nos yeux |

**Changer d'avis** : un nombre repart de sa valeur **et de sa vitesse** du moment, jamais d'un arrêt net. Ce dont la
nouvelle scène ne parle pas (un logo pas encore revenu…) rentre à sa place tout seul
([play.ts](../../src/renderer/src/film/play.ts)).

### Qui fait quoi

| Où | Rôle |
| --- | --- |
| `film/styles/` | **Les trois animations** : un fichier chacune, une fonction par scène |
| `film/` (le reste) | Le moteur : les nombres, l'heure, les places, le dessin commun aux deux fenêtres |
| `film/hub/` | **Le metteur en scène du hub** ([director.ts](../../src/renderer/src/film/hub/director.ts)) : il mesure où sont les vrais éléments du hub, les déplace, et rend le hub comme il l'a trouvé |
| `film/curtain/` | **Le metteur en scène du rideau** ([director.ts](../../src/renderer/src/film/curtain/director.ts)) : l'attente, l'ouverture et la fermeture sur le jeu |
| `main/film/` | **Le chef d'orchestre** ([filmCurtain.ts](../../src/main/film/filmCurtain.ts)) : il donne les ordres un par un et échange les fenêtres. `gameLauncher.ts` l'appelle à chaque passage |

**Jamais deux copies.** Dans le hub, ce sont ses vrais éléments qui voyagent : la boîte 3D, le logo, « Jouer », la ligne
d'infos. Pendant ce temps, l'avant-lancement d'origine (`LaunchStage.tsx`) ne sert pas ; seuls « Prêt à jouer »,
« Infos » et « Retour » sont ajoutés ([StageWords.tsx](../../src/renderer/src/film/hub/StageWords.tsx)).

### Qui passe d'abord

Entre l'étagère et l'avant-lancement, la boîte et les infos du jeu (son logo, « Jouer », la ligne d'infos) changent de place
**en même temps**. Une seule règle, à l'aller et au retour : **celui qui a la voie libre part le premier**, et l'autre prend
la place qu'il laisse. Ils ne passent donc jamais l'un derrière l'autre
([passage.ts](../../src/renderer/src/film/passage.ts)).

| Carrousel | À l'aller | Au retour |
| --- | --- | --- |
| **À gauche**, en bas ou en haut | Tout va vers la droite. Les infos sont devant : elles partent, la boîte suit | La boîte est devant : elle part, les infos suivent |
| **Au milieu**, en bas ou en haut | Elles échangent leurs côtés. Chacune glisse d'abord sur le côté en restant à sa hauteur, puis elles se rejoignent, comme une porte qui tourne | Pareil, à l'envers : chacune retrouve sa hauteur, puis son côté |
| **Au milieu, en grand** | La boîte est à la place des infos : elle s'écarte, elles montent à côté d'elle | Elles descendent d'abord, la boîte revient au-dessus d'elles |

- **C'est calculé avant chaque départ.** Les temps écrits dans le fichier sont les plus jolis, mais un nom très long, une grande
  jaquette, un petit écran ou un joueur qui change d'avis en route peuvent les mettre en défaut. Le hub déroule donc d'abord
  tout le trajet « pour de faux », sans rien montrer : si les deux devaient se toucher, celui qui suit attend juste ce qu'il
  faut (0,5 s au plus). Ce calcul prend environ 1 ms : aucune image n'est perdue.
- **Les autres cartes suivent la même idée** (`rowUp`, [box.ts](../../src/renderer/src/film/box.ts)) : infos en dessous, elles
  sortent par le haut ; infos au-dessus, par le bas. Celles de gauche s'écartent avec la boîte, qui part de leur côté.
- **« Prêt à jouer », « Infos » et « Retour »** font la route avec le logo et « Jouer » quand le carrousel est au milieu, le
  temps d'arriver ou de s'effacer : personne ne leur passe dessus.
- **« Jouer » choisi directement dans le hub** (un clic), sans s'arrêter à l'avant-lancement : la boîte et le nom du jeu
  changent de place aussi, et le nom la laisse s'éloigner 0,14 s (`nameWaits`, `common.ts`).
- **Annulé à peine parti** (B juste après ce clic), avec Lever de rideau et Le titre : la boîte et le nom sont encore en train
  de changer de place. Ils finissent ce trajet-là, dans le bon ordre, au lieu de rentrer tout droit (`swapping`, `common.ts`).

Ce qui a été écarté : [décision 0074](../decisions/0074-places-du-carrousel.md).

### La valise du rideau

Le rideau n'a ni étagère ni infos du jeu. Dès que l'avant-lancement est posé, le hub lui prépare donc une **valise**
([kit.ts](../../src/renderer/src/film/hub/kit.ts)) : ses mesures, le logo et son style, les couleurs du jeu, et des
**photos de la boîte 3D** dans les poses où le rideau la montre. Des photos, et pas une deuxième étagère : le rideau n'a
presque rien à calculer pendant que le jeu démarre.

### Un rideau transparent

Pour s'ouvrir vraiment sur le jeu, la fenêtre du rideau doit laisser voir derrière elle. Une fenêtre ne peut pas changer
d'avis après sa création : [curtain.ts](../../src/main/curtain.ts) la **refait**, cachée, quand le réglage change
(`refreshCurtain`). L'originale garde son rideau opaque.

Le bureau, lui, ne se voit jamais : la [doublure noire](./rideau.md#la-doublure-noire-derriere-le-rideau-curtainbacking-ts)
reste juste derrière le jeu tant que le rideau s'ouvre ou se referme.

### Le filet

Chaque fonction de `main/film/` rend **faux** quand elle ne peut pas faire son passage : valise pas prête, logo
illisible, fenêtre trop lente, réglage changé à l'instant… `gameLauncher.ts` fait alors **comme toujours**, avec les
fondus de L'originale. Une animation ratée ne doit jamais empêcher de jouer.

### Tout est prêt d'avance

Rien ne doit se charger pendant que ça bouge. Dès que le carrousel est arrêté depuis une demi-seconde, le hub prépare le
jeu choisi **dans les temps morts** entre deux images ([idle.ts](../../src/renderer/src/film/idle.ts)) : sa grande image,
ou la forme de ses lettres. Puis il **répète** l'animation une fois, invisible
([rehearse.ts](../../src/renderer/src/film/rehearse.ts)) : la toute première fois qu'une forme est dessinée, la carte
graphique met jusqu'à 80 ms à fabriquer son programme, et l'image sautait en plein lancement.

### Ajouter une animation

1. Son nom dans [launchAnimations.ts](../../src/shared/launchAnimations.ts) (`LAUNCH_ANIMATIONS`).
2. Un fichier dans `film/styles/`, avec ses dix scènes, déclaré dans `styles/index.ts` ; ses images fixes dans
   `rest.ts` et `places.ts` ; les photos de la boîte dont le rideau a besoin dans `kit.ts` (`SHOTS`).
3. Son choix dans le réglage `launch` de [groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) (et dans
   [LaunchAnimationSettings.tsx](../../src/renderer/src/components/LaunchAnimationSettings.tsx)), son petit film dans
   [launchAnimationSettings.css](../../src/renderer/src/components/launchAnimationSettings.css), puis ses textes dans
   les 11 langues ([Les langues](./langues.md)).

TypeScript signale ce qui manque. Pour en retirer une, le même chemin à l'envers : un réglage inconnu redevient tout seul
L'originale (`settings.ts`).

## Pièges et choses à savoir

::: danger Les règles de ces animations
- **Une scène finit pile sur son image fixe**, sinon l'échange de fenêtres se voit (`checkEnd` l'écrit dans la console).
- **Un élément n'arrive que quand sa place est libre**, et un texte ne passe jamais sur la boîte, ni derrière elle, ni sur un
  autre texte.
- **Rien ne part à pleine vitesse** depuis une place visible.
- Pas de transition CSS sur ce que `film/` déplace : elle ne suit pas son horloge, et traîne derrière.
:::

- **Le carrousel a cinq places : les regarder toutes, dans les deux sens.** Ces animations avaient été réglées avec le carrousel
  en bas à gauche. En haut au milieu, la boîte et les infos échangent leurs côtés : avec les mêmes temps, le logo et « Jouer »
  passaient derrière la jaquette (vu par Isaac le 28/12/2026). Essayer aussi avec un nom très long, et dans une petite fenêtre.
- **Une fenêtre qui vient d'apparaître n'est pas tout de suite à l'écran.** Compter sur elle trop tôt montrait le bureau. Le
  rideau est donc affiché **en avance**, invisible, dès le clic sur « Jouer » (`prepare`, `APPEAR_MS`). C'était pire avant :
  Chromium faisait apparaître toute fenêtre transparente en fondu, un quart de seconde, même animations de Windows coupées. C'est
  coupé pour toute l'appli (`wm-window-animations-disabled`, `main/index.ts`).
- **Écran réglé à 125, 150 ou 175 %** dans Windows : une place arrondie de travers décale tout d'un pixel à l'échange. Les
  places sont posées sur les pixels de l'écran, et le rideau prend exactement la place du hub (`curtainTools.fit`).
- **Hub dans une fenêtre** (pas en plein écran) : le rideau montre la même image en plus grand, et le passage se fait par un
  court fondu.
- **Les logos de SteamGridDB ne se laissent pas lire** : on peut les montrer, pas en découper les lettres. L'appli les
  relaie (`cover://sgdb/logo/…`, voir [Jaquettes](./jaquettes.md)). Un jeu sans logo : son nom, écrit comme dans le hub.
- **Une règle CSS trop large fait sauter une image** : `[class*='…'] > span`, ou « tout sauf… », oblige Chromium à
  recalculer la page entière dès que `<html>` change de classe, donc au départ de chaque animation.
- **En développement**, React monte tout deux fois sur le même canvas : ne jamais lui faire « perdre » son dessin
  (`loseContext`), et essayer les animations dans ce mode aussi.
- **Le fond animé** : seules les « Ondes » savent se rassembler en un trait. Pour les autres fonds et les images, le noir se
  referme sur eux, comme au cinéma (`back.ts`).
- **Les vérifier** : le [robot testeur](../robot-testeur.md) rejoue ses scénarios avec l'une d'elles
  (`--animation=line --avant-lancement`), et l'espion cherche les flashs image par image.

## Pour aller plus loin

- [La décision : pourquoi un film et deux projecteurs](../decisions/0065-animations-de-lancement-au-choix.md)
- [La décision : qui passe d'abord, et la taille des jaquettes](../decisions/0074-places-du-carrousel.md)
- [Le carrousel et le fond du hub](./carrousel-et-fond.md) : ses cinq places.
- [Le rideau des transitions](./rideau.md) : L'originale, et les règles communes à toutes.
- [L'avant-lancement](./avant-lancement.md)
- [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md)
