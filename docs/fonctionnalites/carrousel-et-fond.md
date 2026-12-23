# Le carrousel et le fond du hub

**Mots-clés :** carrousel, place du carrousel, en bas à gauche, en haut, au milieu, en grand, 3D, à plat, fond du hub,
derrière le carrousel, image animée, hero animé, extrait de vidéo, SteamGridDB, bande-annonce, trailer, image du jeu, jaquette floutée,
fond animé aux couleurs du jeu, retrait, défilement sans clignotement, logo du jeu, maquette carrousel-fond

**Fichiers :**
[carousel.ts](../../src/shared/carousel.ts) ·
[carouselLayout.ts](../../src/renderer/src/shelf3d/carouselLayout.ts) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[carouselPlaces.css](../../src/renderer/src/components/carouselPlaces.css) ·
[HubBackdrop.tsx](../../src/renderer/src/components/HubBackdrop.tsx) ·
[hubBackdrop.css](../../src/renderer/src/components/hubBackdrop.css) ·
[backdropLight.ts](../../src/renderer/src/components/backdropLight.ts) ·
[animatedHero.ts](../../src/main/animatedHero.ts) ·
[animationCheck.ts](../../src/renderer/src/components/animationCheck.ts) ·
[covers.ts](../../src/main/covers.ts) ·
[coverPalette.ts](../../src/renderer/src/lava/coverPalette.ts) ·
[LavaBackground.tsx](../../src/renderer/src/lava/LavaBackground.tsx) ·
[lavaColors.ts](../../src/renderer/src/lava/lavaColors.ts) ·
[LavaRenderer.ts](../../src/renderer/src/lava/LavaRenderer.ts) ·
[cardLight.ts](../../src/renderer/src/shelf3d/cardLight.ts) ·
[CarouselSettings.tsx](../../src/renderer/src/components/CarouselSettings.tsx) ·
[carouselSettings.css](../../src/renderer/src/components/carouselSettings.css) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

Dans la DA principale, on choisit où est le carrousel (en grand au milieu, ou plus petit en bas ou en haut), s'il est
en 3D ou à plat, et ce qu'il y a derrière lui : une image du jeu choisi (animée, sa bande-annonce, sa grande image,
sa jaquette floutée) ou le fond animé, aux couleurs du jeu ou d'une couleur fixe.

## Ce que voit le joueur

Tout se règle dans **Paramètres → Apparence** (seulement avec le style « Gamer Room (original) ») :

| Ligne | Choix |
| --- | --- |
| **Carrousel** | **En 3D** (cartes tournées, en profondeur, comme au début) ou **À plat** (en ligne). Puis sa **place** : au milieu en grand (celle du début), en bas à gauche, en haut à gauche, en bas au milieu, en haut au milieu |
| **Derrière le carrousel** | **Image animée** (les images animées faites par la communauté de SteamGridDB ; un extrait de vidéo est écarté, l'image fixe reste) · **Bande-annonce** (Steam, sans le son, 3 s après s'être arrêté sur le jeu) · **Image du jeu** (sa grande image, fixe) · **Jaquette floutée** (marche pour tous les jeux) · **Fond animé** (la lampe à lave, les ondes… choisis dans « Fond animé », de la couleur choisie dans « Couleurs ») |

- Hors du milieu, le carrousel est plus petit et laisse voir le fond. Les infos du jeu (son **logo** quand il en a
  un, son bouton « Jouer » et sa ligne d'infos) se placent à côté.
- **En faisant défiler les jeux, rien ne clignote** : l'image du jeu **se met en retrait** (elle s'assombrit), et
  celle du nouveau jeu n'arrive qu'une fois qu'on s'est arrêté dessus, en fondu. C'est vrai pour tous les choix avec
  une image, sans réglage. Le **fond animé**, lui, reste tel quel (pas de retrait) : seules ses couleurs glissent
  doucement vers celles du nouveau jeu.
- Les cartes prennent la **lumière** du fond : celle de la lave, ou celle de l'image du jeu.
- Au **lancement** d'un jeu, l'image s'efface et la lave prend la suite comme d'habitude (elle s'embrase puis finit
  au noir). Au retour au hub, l'image revient en fondu.

## Comment ça marche

### Qui fait quoi

| Fichier | Rôle |
| --- | --- |
| [carousel.ts](../../src/shared/carousel.ts) | Les trois réglages (`carouselStyle`, `carouselPlace`, `hubBackdrop`), leurs valeurs et celles du départ |
| [carouselLayout.ts](../../src/renderer/src/shelf3d/carouselLayout.ts) | Où va chaque carte, pour chaque place, en 3D ou à plat |
| [ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) | Dessine les cartes à ces places (le carrousel du début, au milieu en 3D, n'a pas changé) |
| [Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) | Hors du milieu, la zone de dessin couvre tout l'écran |
| [carouselPlaces.css](../../src/renderer/src/components/carouselPlaces.css) | La place des infos du jeu et de son logo, selon la place du carrousel (classes `cp-…` sur `.app`) |
| [HubBackdrop.tsx](../../src/renderer/src/components/HubBackdrop.tsx) | L'image du jeu derrière le carrousel, ses fondus, le retrait pendant le défilement |
| [animatedHero.ts](../../src/main/animatedHero.ts) | Trouve les images animées d'un jeu sur SteamGridDB (les plus légères qui restent nettes d'abord), retient lesquelles sont des extraits de vidéo |
| [animationCheck.ts](../../src/renderer/src/components/animationCheck.ts) | Regarde une image animée : vraie image animée, ou extrait de vidéo ? |
| [covers.ts](../../src/main/covers.ts) | `cover://sgdb/…` : relaie une image animée pour que la page puisse la regarder |
| [backdropLight.ts](../../src/renderer/src/components/backdropLight.ts) | La petite photo de l'image en fond, pour éclairer les cartes |
| [coverPalette.ts](../../src/renderer/src/lava/coverPalette.ts) | Les 4 couleurs principales d'une jaquette, pour le fond animé |
| [lavaColors.ts](../../src/renderer/src/lava/lavaColors.ts) | En fait les couleurs du fond animé, jamais trop claires |
| [LavaRenderer.ts](../../src/renderer/src/lava/LavaRenderer.ts) | Le fond animé glisse vers ces couleurs (`setPalette`) |
| [CarouselSettings.tsx](../../src/renderer/src/components/CarouselSettings.tsx) | Les deux pages des Paramètres, avec leurs petits aperçus |

### Les places du carrousel

Le carrousel du début (au milieu, en grand, en 3D) est dessiné comme avant. Pour les autres places, la zone de dessin
de l'étagère couvre tout l'écran et `carouselLayout.ts` calcule la place de chaque carte : plus petite, en bas ou en
haut, à gauche ou au milieu. À gauche, le jeu choisi est le premier : ceux d'avant s'effacent sur sa gauche. Le calcul
est **continu** : pendant un défilement, une carte glisse d'une place à l'autre sans saut. Les étages, le mur de
jaquettes et l'avant-lancement marchent à toutes les places.

La hauteur de la carte du jeu choisi est écrite à **deux endroits qui doivent rester égaux** : `freeCardHeight`
(`carouselLayout.ts`, pour dessiner les cartes) et `--free-card-h` (`carouselPlaces.css`, pour poser les infos du jeu
juste à côté). En 3D : 38 % de la hauteur de l'écran en bas, 30 % en haut ; à plat : 31 % et 24 %.

### Les étages, à toutes les places

Quand on descend dans les [étages](./etages-du-hub.md), le carrousel remonte en petit en haut de l'écran et ses cartes
se replient. Aux autres places que celle du début, trois choses changent :

- **Les cartes repliées forment un paquet serré** derrière la carte choisie (`FOLD_REACH`, `FOLD_DEPTH_POSED`,
  `FOLD_STACK` dans `ShelfScene.ts`). Une rangée à plat fait toute la largeur de l'écran : seulement rapprochée du
  centre, comme dans le carrousel du début, elle restait une longue bande de cartes entassées. Plus une carte est
  loin, plus elle se rapproche, et l'ordre des cartes ne change jamais.
- **Une carte qui recule ne part pas vers le milieu de l'écran.** En perspective, tout ce qui recule glisse vers le
  point de fuite (le milieu). Carrousel dans un coin : la carte partait vers le milieu pendant que le repli la tirait
  vers la carte choisie, d'où un trajet en zigzag. Elle est repoussée d'autant : à l'écran, elle ne bouge que par le
  repli. La lueur derrière la carte choisie est recalée de la même façon (sinon, tache claire d'un seul côté).
- **Les infos du jeu attendent leur place** à la remontée (classe `floors-leaving`, posée 0,7 s sur `.app` par
  `App.tsx`) : carrousel en bas, il redescend en passant PAR elles ; carrousel en haut, elles sont là où les tuiles de
  l'étage finissent de s'effacer.

Autre différence avec le carrousel du début : les cartes de côté sont **côte à côte, toutes lisibles**. Leur voile ne
grandit donc presque pas avec la distance (`FAR_SHADE_POSED`), sinon les dernières étaient grises. Et la brume colorée
sur les cartes de côté n'existe que **devant la lave** (`hazeShare`) : devant une image du jeu, elle prenait la
couleur de l'image, et sur une image claire un voile blanc délavait les jaquettes.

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
lancement d'un jeu. Les cartes, qui prennent d'habitude la lumière de la lave (`cardLight.ts`), prennent alors celle
de l'image (`backdropLight.ts`). Les images de SteamGridDB ne peuvent pas être lues par la page : on prend alors la
jaquette.

### Le fond animé aux couleurs du jeu

C'est le choix « **Couleurs du jeu** » de Paramètres → Apparence → « Couleurs » (celui du départ). Avec un fond fixe
(Braise, Océan…), rien de ce qui suit : le fond garde ses couleurs quel que soit le jeu.

Le fond animé a 4 couleurs, de la plus sombre à la plus claire. `coverPalette.ts` réduit la jaquette du jeu choisi à
24 × 36 pixels et range ses pixels en 4 groupes de couleurs voisines (les pixels vifs comptent plus que les gris).
`lavaColors.ts` garde la **teinte** de chacune mais **plafonne sa clarté** : le fond reste assez sombre pour qu'on lise
« Jouer », quel que soit le jeu. Les couleurs glissent doucement, et ne sont calculées qu'une fois arrêté sur un jeu
(450 ms). Sans jeu choisi, ce sont celles du fond fixe le plus proche de la couleur des boutons (Braise avec
« Normal »).

### Vraie image animée ou extrait de vidéo ?

Les images de SteamGridDB ne peuvent pas être lues par la page (le site n'envoie pas l'autorisation CORS). Le main les
relaie donc par `cover://sgdb/hero/<image>.webp` (`covers.ts` : seulement les images animées du site, rien d'autre).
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
  est posé **tout le temps**, pas seulement pendant les étages. Avant (19/12/2026), il n'était posé que pendant les
  étages : à la remontée, il revenait d'un coup en haut au milieu de l'écran, et le carrousel, encore petit, **sautait
  tout en haut** avant de redescendre à sa place.
- **La classe `floors-leaving` est calculée pendant le rendu**, pas dans un effet (`App.tsx`) : elle doit être là à la
  MÊME image que le retour au carrousel, sinon la transition des infos du jeu est déjà partie sans son attente.
- **Le dépli des cartes part de l'arrêt** (`FOLD_OUT` avec `SETTLE`) : les cartes repliées sont à l'écran, et avec la
  courbe des cartes qui reviennent de HORS de l'écran (`RETURN_EASE`) elles repartaient d'un coup à pleine vitesse.
- **En bas à gauche, le logo du jeu rétrécit sur un petit écran** : les infos sont au-dessus du carrousel, elles
  doivent rester sous les onglets des bibliothèques.
- La maquette qui a servi à choisir est dans `maquettes/carrousel-fond`.

## Pour aller plus loin

- [Apparence](./apparence.md) · [L'étagère 3D](./etagere-3d.md) · [Paramètres](./parametres.md) ·
  [Les étages et le bandeau du hub](./etages-du-hub.md) · [Panneau de détails](./panneau-de-details.md) (bande-annonce)
