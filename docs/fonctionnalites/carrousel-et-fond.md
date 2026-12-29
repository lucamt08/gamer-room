# Le carrousel et le fond du hub

**Mots-clés :** carrousel, place du carrousel, en bas à gauche, en haut, au milieu, en grand, 3D, en relief, à plat, fond du hub,
derrière les jeux, derrière le carrousel, image animée, hero animé, extrait de vidéo, SteamGridDB, bande-annonce, trailer,
image du jeu, jaquette floutée, fond animé aux couleurs du jeu, retrait, défilement sans clignotement, logo du jeu, taille des
jaquettes, jaquettes plus grandes, petit écran, écran bas, nom sur la jaquette, maquette carrousel-fond, maquette
places-du-carrousel

**Fichiers :**
[carousel.ts](../../src/shared/carousel.ts) ·
[carouselLayout.ts](../../src/renderer/src/shelf3d/carouselLayout.ts) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[pile.ts](../../src/renderer/src/shelf3d/pile.ts) ·
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[carouselPlaces.css](../../src/renderer/src/components/carouselPlaces.css) ·
[HubBackdrop.tsx](../../src/renderer/src/components/HubBackdrop.tsx) ·
[hubBackdrop.css](../../src/renderer/src/components/hubBackdrop.css) ·
[animatedHero.ts](../../src/main/animatedHero.ts) ·
[animationCheck.ts](../../src/renderer/src/components/animationCheck.ts) ·
[covers.ts](../../src/main/covers.ts) ·
[coverPalette.ts](../../src/renderer/src/lava/coverPalette.ts) ·
[LavaBackground.tsx](../../src/renderer/src/lava/LavaBackground.tsx) ·
[lavaColors.ts](../../src/renderer/src/lava/lavaColors.ts) ·
[LavaRenderer.ts](../../src/renderer/src/lava/LavaRenderer.ts) ·
[groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) (ses lignes dans les Paramètres) ·
[carouselSettings.css](../../src/renderer/src/components/carouselSettings.css) (leurs petites vignettes) ·
[CarouselSettings.tsx](../../src/renderer/src/components/CarouselSettings.tsx) (les mêmes choix, dans la fenêtre des DA de test) ·
[styles.css](../../src/renderer/src/styles.css) (`--box-width`, la carte au milieu en grand) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

Dans la DA principale, on choisit où est le carrousel (en grand au milieu, ou plus petit en bas ou en haut), s'il est
en relief ou à plat, et ce qu'il y a derrière lui : une image du jeu choisi (animée, sa bande-annonce, sa grande image,
sa jaquette floutée) ou le fond animé, aux couleurs du jeu ou d'une couleur fixe.

## Ce que voit le joueur

Tout se règle dans **Paramètres → Allure**, et se voit tout de suite (**« Voir mon hub »** efface la page un instant, pour regarder) :

| Ligne | Choix |
| --- | --- |
| **« Leur place à l'écran »** (celle des jaquettes) | **Au milieu, en grand** (celle du début) · **En bas à gauche** · **En haut à gauche** · **En bas, au milieu** · **En haut, au milieu** |
| **« Les jaquettes »** | **En relief** (tournées, en profondeur, comme au début : « en 3D » dans cette page) ou **À plat** (en ligne) |
| **« Derrière les jeux »** | **Le fond animé** (celui du début : la lampe à lave, les ondes… choisis dans « Fond animé », de la couleur choisie dans « Couleur du fond ») · **L'image animée du jeu** (faite par la communauté de SteamGridDB ; un extrait de vidéo est écarté, l'image fixe reste) · **La bande-annonce** (Steam, sans le son, 3 s après s'être arrêté sur le jeu) · **La grande image** (fixe) · **La jaquette floutée** (marche pour tous les jeux) |

- **À plat, la jaquette choisie ne bouge pas sous la souris** : ni inclinaison, ni reflet (demande d'Isaac). En 3D, elle
  penche un peu vers la souris.
- Hors du milieu en grand, le carrousel est plus petit et laisse voir le fond. Les infos du jeu (son **logo** quand il en a
  un, son bouton « Jouer » et sa ligne d'infos) se placent à côté. Chaque place a **sa taille de jaquettes** : plus grandes
  là où il y a de la place ([les tailles](#la-taille-des-jaquettes)).
- **En faisant défiler les jeux, rien ne clignote** : l'image du jeu **se met en retrait** (elle s'assombrit), et
  celle du nouveau jeu n'arrive qu'une fois qu'on s'est arrêté dessus, en fondu. C'est vrai pour tous les choix avec
  une image, sans réglage. Le **fond animé**, lui, reste tel quel (pas de retrait) : seules ses couleurs glissent
  doucement vers celles du nouveau jeu.
- Le fond ne change pas les cartes : les jaquettes gardent leurs couleurs, et la lueur du jeu choisi vient de sa jaquette
  (voir [L'étagère 3D](./etagere-3d.md#la-lueur-de-la-carte-choisie)). Elle est la même à toutes les places.
- Au **lancement** d'un jeu, l'image s'efface et la lave prend la suite comme d'habitude (elle s'embrase puis finit
  au noir). Au retour au hub, l'image revient en fondu.
- Dans le Carnet et le Magasin, et derrière une [page en plein écran](./pages-en-plein-ecran.md) ou une fenêtre du hub, l'image
  s'efface aussi : il ne reste que le fond animé, en « Nuit » ([Les pages du hub](./pages-du-hub.md)).

## Comment ça marche

### Qui fait quoi

| Fichier | Rôle |
| --- | --- |
| [carousel.ts](../../src/shared/carousel.ts) | Les trois réglages (`carouselStyle`, `carouselPlace`, `hubBackdrop`), leurs valeurs et celles du départ |
| [carouselLayout.ts](../../src/renderer/src/shelf3d/carouselLayout.ts) | Où va chaque carte, pour chaque place, en 3D ou à plat, et **la taille des jaquettes** |
| [ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) | Dessine les cartes à ces places (le carrousel du début, au milieu en 3D, n'a pas changé) |
| [Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) | Hors du milieu en grand, la zone de dessin couvre tout l'écran. Dit à la page la hauteur de la carte et la place qui reste au logo |
| [carouselPlaces.css](../../src/renderer/src/components/carouselPlaces.css) | La place des infos du jeu et de son logo, selon la place du carrousel (classes `cp-…` sur `.app`) |
| [HubBackdrop.tsx](../../src/renderer/src/components/HubBackdrop.tsx) | L'image du jeu derrière le carrousel, ses fondus, le retrait pendant le défilement |
| [animatedHero.ts](../../src/main/animatedHero.ts) | Trouve les images animées d'un jeu sur SteamGridDB (les plus légères qui restent nettes d'abord), retient lesquelles sont des extraits de vidéo |
| [animationCheck.ts](../../src/renderer/src/components/animationCheck.ts) | Regarde une image animée : vraie image animée, ou extrait de vidéo ? |
| [covers.ts](../../src/main/covers.ts) | `cover://sgdb/hero/…` : relaie une image animée pour que la page puisse la regarder |
| [coverPalette.ts](../../src/renderer/src/lava/coverPalette.ts) | Les 4 couleurs principales d'une jaquette, pour le fond animé |
| [lavaColors.ts](../../src/renderer/src/lava/lavaColors.ts) | En fait les couleurs du fond animé, jamais trop claires |
| [LavaRenderer.ts](../../src/renderer/src/lava/LavaRenderer.ts) | Le fond animé glisse vers ces couleurs (`setPalette`) |
| [groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) | Les lignes des Paramètres, et leurs vignettes. (Dans la fenêtre des DA de test : [CarouselSettings.tsx](../../src/renderer/src/components/CarouselSettings.tsx)) |

### Les places du carrousel

Le carrousel du début (au milieu, en grand, en 3D) est dessiné comme avant. Pour les autres places, la zone de dessin
de l'étagère couvre tout l'écran et `carouselLayout.ts` calcule la place de chaque carte : plus petite, en bas ou en
haut, à gauche ou au milieu. À gauche, le jeu choisi est le premier : ceux d'avant s'effacent sur sa gauche. Le calcul
est **continu** : pendant un défilement, une carte glisse d'une place à l'autre sans saut. Le menu sous le hub, le mur
de jaquettes et l'avant-lancement marchent à toutes les places.

### La taille des jaquettes

Hauteur de la carte du jeu choisi, en part de la hauteur de l'écran (les autres cartes suivent) :

| Place | En 3D | À plat | Avant le 28/12/2026 |
| --- | --- | --- | --- |
| En bas à gauche | 39 % | 36 % | Pareil |
| En haut à gauche | 38,75 % | 34,75 % | 1,25 fois plus petites |
| En bas, au milieu | 46,8 % | 43,2 % | 1,2 fois plus petites |
| En haut, au milieu | 46,5 % | 41,7 % | 1,5 fois plus petites |

Isaac les a choisies une par une dans une maquette, sur son écran ([décision 0074](../decisions/0074-places-du-carrousel.md)). Ce
n'est pas un réglage de l'appli. Pour les changer : le tableau `CARD_HEIGHT` de
[carouselLayout.ts](../../src/renderer/src/shelf3d/carouselLayout.ts), et rien d'autre. Au milieu en grand, la taille ne vient
pas de là : c'est `--box-width`, dans `styles.css` ([plus bas](#au-milieu-en-grand-sur-un-petit-ecran)).

**La carte et les infos se partagent la hauteur de l'écran** (`shareHeight`, dans le même fichier) : la carte prend la taille
choisie, et le logo du jeu ce qui reste. Sur un petit écran, le logo rétrécit d'abord ; quand il est déjà petit (9,5 % de la
hauteur), c'est la carte qui cède. Les deux ne se touchent donc jamais, et chacun reste à sa hauteur : c'est aussi ce qui leur
permet d'échanger leurs places sans se croiser quand on choisit un jeu
([qui passe d'abord](./animations-de-lancement.md#qui-passe-d-abord)).

| Écran | Tailles obtenues |
| --- | --- |
| 2560 × 1080, 2560 × 1440, 3440 × 1440, 4K | Celles du tableau |
| 1920 × 1080 | Celles du tableau, sauf « en haut, au milieu » en 3D : 45 % au lieu de 46,5 % |
| 1366 × 768 | Celles du tableau, sauf « en haut, au milieu » : environ 40 % (3D et à plat) |
| 900 × 600 (la plus petite fenêtre) | Entre celles d'avant et celles du tableau |

`Shelf.tsx` donne ces deux hauteurs à la page, en pixels : `--free-card-h` (la carte) et `--logo-room` (la place du logo) ;
`carouselPlaces.css` s'en sert pour poser les infos. Avant, la taille était écrite à deux endroits, dans le code et dans le
CSS, qu'il fallait garder égaux à la main.

### Au milieu en grand, sur un petit écran

À cette place, la largeur d'une carte suit la hauteur de l'écran (27 %, 380 points au plus), et la carte du jeu choisi est encore
agrandie. Mais la barre du haut et le nom du jeu, eux, ne rétrécissent presque plus sur un écran bas : le nom finissait par
**mordre sur la jaquette**. Sous 950 points de haut environ, la carte **rétrécit donc un peu plus vite que l'écran** et leur laisse
la place :

| Hauteur de l'écran | Exemple | Largeur d'une carte (avant → maintenant) |
| --- | --- | --- |
| 1080 points et plus | 1920 × 1080 à 100 % | La même : rien ne change |
| 864 points | 1920 × 1080 à 125 % | 233 → 225 |
| 768 points | 1366 × 768 | 207 → 190 |
| 720 points | 1920 × 1080 à 150 % | 194 → 173 |
| 600 points | La plus petite fenêtre | 162 → 130 (jamais moins) |

(Un **point**, c'est un pixel une fois compté l'agrandissement choisi dans les réglages d'affichage de Windows : à 125 %, un écran
de 1080 pixels de haut n'a plus que 864 points.) Tout tient en une ligne de `styles.css` :
`--box-width: clamp(130px, min(27vh, 36.5vh - 90px), 380px)`. La hauteur et l'épaisseur de la boîte en dépendent, et l'étagère la
relit toute seule. Aux quatre autres places, c'est `shareHeight` qui s'en occupe (juste au-dessus).

### Le menu sous le hub, à toutes les places

Quand on descend dans le [menu sous le hub](./etages-du-hub.md), le carrousel se range en une **petite pile de
jaquettes**, en haut à gauche, la même d'où qu'il parte :

- **La place et la taille de la pile sont calculées** ([pile.ts](../../src/renderer/src/shelf3d/pile.ts)) d'après la place
  du carrousel : la carte du jeu choisi arrive toujours au même endroit, à la même taille. Refait quand la fenêtre change de
  taille.
- **Les deux jeux suivants dépassent derrière elle**, de plus en plus pâles ; toutes les autres cartes s'effacent en
  chemin. Une rangée à plat fait toute la largeur de l'écran : seulement rapprochée, elle restait une longue bande de
  cartes entassées.
- **Une carte qui recule ne part pas vers le milieu de l'écran.** En perspective, tout ce qui recule glisse vers le
  point de fuite (le milieu). Carrousel dans un coin : la carte partait vers le milieu pendant que le repli la tirait
  vers la carte choisie, d'où un trajet en zigzag. Son trajet est donc calculé **à l'écran**, tout droit. (La lueur,
  accrochée à la carte choisie, la suit toute seule.)
- **Les infos du jeu attendent leur place** au retour (classe `floors-leaving`, posée 0,7 s sur `.app` par `App.tsx`) :
  carrousel en bas, il redescend en passant PAR elles ; carrousel en haut, elles sont là où la ligne du menu finit de
  s'effacer.

Autre différence avec le carrousel du début : les cartes de côté sont **côte à côte, toutes lisibles**. Leur voile
sombre ne grandit donc presque pas avec la distance (`VEIL_IN_LINE` dans `ShelfScene.ts`), sinon les dernières
étaient grises. Au milieu en 3D, elles s'empilent : il est un peu plus fort (`VEIL_STACKED`).

### L'image du jeu en fond

`HubBackdrop.tsx` empile les images : chaque nouvelle image arrive **au-dessus** de l'ancienne, en fondu, et celles
d'en dessous ne sont retirées qu'une fois cachées. Ce qu'elles chargeaient (image animée, bande-annonce) est alors
arrêté.

- **Image animée** : `animatedHero.ts` demande à SteamGridDB les images animées du jeu (des fichiers de 3 à 70 Mo), lit
  leur poids sans les télécharger, et les range des plus légères aux plus lourdes (celles qui font au plus 1920 de
  large d'abord). La liste est rangée dans `anim-hero-cache.json`, et redemandée **chaque semaine** (quelqu'un a
  pu ajouter une image animée sur SteamGridDB ; sans Internet, l'ancienne liste reste). En attendant, on voit la grande
  image fixe du jeu.
- **Les extraits de vidéo sont écartés** : certaines « images animées » sont en fait un morceau de vidéo, où la caméra
  bouge et les plans changent (les deux de Zelda Ocarina of Time, celle de Forza Horizon 6). Isaac préfère alors
  l'image fixe. La première fois, `animationCheck.ts` regarde l'image (voir plus bas) ; un extrait de vidéo n'est
  jamais montré, on essaie l'image suivante du jeu (3 au plus), sinon l'image fixe reste. Le verdict est rangé dans
  `anim-hero-checks.json` : chaque image n'est regardée qu'une fois.
- **Bande-annonce** : la même que celle de la fiche du jeu, sans le son, 3 s après s'être arrêté sur le jeu.
- Un jeu **sans grande image** : sa jaquette floutée.

Sous une image, la lave est **en pause** (elle ne se voit pas, inutile de la dessiner) : c'est elle qui reprend au
lancement d'un jeu, ou quand on va sur une autre page.

### Le fond animé aux couleurs du jeu

C'est le choix « **Couleurs du jeu** » de Paramètres → Allure → « Couleur du fond » (celui du départ). Avec un fond fixe
(Braise, Océan…), rien de ce qui suit : le fond garde ses couleurs quel que soit le jeu.

Le fond animé a 4 couleurs, de la plus sombre à la plus claire. `coverPalette.ts` réduit la jaquette du jeu choisi à
24 × 36 pixels et range ses pixels en 4 groupes de couleurs voisines (les pixels vifs comptent plus que les gris).
`lavaColors.ts` garde la **teinte** de chacune mais **plafonne sa clarté** : le fond reste assez sombre pour qu'on lise
« Jouer », quel que soit le jeu. Les couleurs glissent doucement, et ne sont calculées qu'une fois arrêté sur un jeu
(450 ms). Sans jeu choisi, ce sont celles du fond fixe le plus proche de la couleur des boutons (Braise avec
« Normal »).

### Vraie image animée ou extrait de vidéo ?

Les images de SteamGridDB ne peuvent pas être lues par la page (le site n'envoie pas l'autorisation CORS). Le main les
relaie donc par `cover://sgdb/hero/<image>.webp` (`covers.ts` : seulement ces images du site, et les logos des jeux pour
[les animations de lancement](./animations-de-lancement.md), rien d'autre).
`animationCheck.ts` lit **toute** l'animation (30 s au plus) avec `ImageDecoder` de Chromium, en garde une image
toutes les 0,5 s réduite à 64 × 21 pixels, et mesure de combien elle change d'une fois à l'autre (écart moyen des
couleurs, de 0 à 255), et aussi de la fin au début (la boucle).

| Mesuré le 17/12/2026 | Plus gros changement | Boucle (fin → début) |
| --- | --- | --- |
| Vraies images animées (Ghost of Tsushima, Cyberpunk, Baldur's Gate 3, Genshin, Horizon, Fortnite, Ghostrunner) | 1,2 à 5,2 | 1,4 à 2,6 |
| Extraits de vidéo (Zelda ×2, Forza) | 19 à 92 | 29 à 56 |

Un seul saut au-delà de **12** suffit : c'est un extrait. Une image de 40 Mo se lit en une vingtaine de secondes, une
seule fois.

## Pièges et choses à savoir

- **Regarder TOUTE l'animation**, pas seulement le début : la 2e image de Zelda commence par un plan lent (rien ne
  saute pendant 4 s), puis la plaine d'Hyrule devient le ranch. La première version, qui ne regardait que 2 s, l'avait
  laissée passer. Changer la façon de regarder = augmenter `CHECKS_VERSION` (`animatedHero.ts`) : tout est regardé de
  nouveau.
- **Pas de caméra qui glisse sur l'image fixe** : essayée dans la maquette, refusée par Isaac (ce n'est pas une vraie
  animation). Les vraies images animées viennent de SteamGridDB (clé du joueur, ou
  [serveur des jaquettes](./serveur-des-jaquettes.md)).
- **Pendant le défilement, pas de choix** : une image se met toujours en retrait. Changer l'image à chaque jeu
  faisait clignoter tout l'écran (voir la [fiche 0039](../decisions/0039-fond-du-hub-en-retrait.md)). Le fond animé,
  lui, ne se met **jamais** en retrait : il n'a pas d'image qui change, il prenait du recul pour rien (choix d'Isaac).
- La lave n'est mise en pause qu'**une fois le fondu de l'image fini**, et elle repart **dès** que l'image commence
  à s'effacer : sinon on verrait une lave figée.
- Une fenêtre d'essai qui n'a pas la main (pilotée par le protocole DevTools) a sa lave en pause : c'est voulu (le hub
  ne dessine que s'il est devant). Pour une photo, émuler le focus (`Emulation.setFocusEmulationEnabled`).
- ⚠️ **Le point autour duquel le carrousel rapetisse** (`transform-origin` de `.shelf-scroll`, `carouselPlaces.css`)
  est posé **tout le temps**, pas seulement dans le menu sous le hub. Avant (19/12/2026), il n'était posé que dans le
  menu : à la remontée, il revenait d'un coup en haut au milieu de l'écran, et le carrousel, encore petit, **sautait
  tout en haut** avant de redescendre à sa place.
- **La classe `floors-leaving` est calculée pendant le rendu**, pas dans un effet (`App.tsx`) : elle doit être là à la
  MÊME image que le retour au carrousel, sinon la transition des infos du jeu est déjà partie sans son attente.
- **Le dépli des cartes part de l'arrêt** (`FOLD_OUT` avec `SETTLE`) : les cartes repliées sont à l'écran, et avec la
  courbe des cartes qui reviennent de HORS de l'écran (`RETURN_EASE`) elles repartaient d'un coup à pleine vitesse.
- **Changer la taille d'une jaquette, la place des infos ou la hauteur de « Jouer »** (`action-row.css`) : `logoRoom`
  (`carouselLayout.ts`) sait combien prend chaque chose. Le tenir à jour, puis regarder les cinq places dans une petite fenêtre
  (900 × 600), avec un jeu au nom très long. En bas à gauche, les infos sont au-dessus du carrousel : là, seul le logo rétrécit.
- Les maquettes qui ont servi à choisir : `maquettes/carrousel-fond` (les places et le fond), puis
  `maquettes/places-du-carrousel` (les tailles, et l'animation quand on choisit un jeu).

## Pour aller plus loin

- [Apparence](./apparence.md) · [L'étagère 3D](./etagere-3d.md) · [Paramètres](./parametres.md) ·
  [Le menu sous le hub et le bandeau](./etages-du-hub.md) · [Panneau de détails](./panneau-de-details.md) (bande-annonce) ·
  [Les animations de lancement](./animations-de-lancement.md)
- Les décisions : [le fond en retrait](../decisions/0039-fond-du-hub-en-retrait.md) ·
  [les places du carrousel](../decisions/0074-places-du-carrousel.md)
