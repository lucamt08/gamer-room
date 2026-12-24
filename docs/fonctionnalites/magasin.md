# Magasin : acheter un jeu au meilleur prix

**Mots-clés :** magasin, acheter, boutique, prix, meilleur prix, promos, soldes, réductions, clés, clé Steam, sites de
clés, Instant Gaming, G2A, Kinguin, Eneba, K4G, Gameseal, Difmark, HRK, places de marché, revendeurs, DLCompare,
CheapShark, comparateur de prix, GOG, Epic, Ubisoft, Steam, frais de paiement, code promo, fiche d'un jeu, où
l'acheter, monnaie, euros, dollars, ≈, stick droit, défiler, tri, filtre, jeux pour adultes, jeux trolls, jeux
politiques, cacher un jeu, Tout voir, Replier, déployer, suite d'une liste, sans fin, genres, action, horreur, RPG,
chargement, place vide, lumière, attraper une ligne, glisser à la souris, molette, grande image, image floue

**Fichiers :**
[shop.ts](../../src/main/shop/shop.ts) ·
[steamShop.ts](../../src/main/shop/steamShop.ts) ·
[gogShop.ts](../../src/main/shop/gogShop.ts) ·
[cheapShark.ts](../../src/main/shop/cheapShark.ts) ·
[instantGaming.ts](../../src/main/shop/instantGaming.ts) ·
[dlCompare.ts](../../src/main/shop/dlCompare.ts) ·
[shopMoney.ts](../../src/main/shop/shopMoney.ts) ·
[gameFilter.ts](../../src/main/shop/gameFilter.ts) (les jeux qu'on ne propose pas) ·
[steamLists.ts](../../src/main/shop/steamLists.ts) (les longues listes de Steam, les genres) ·
[shopMore.ts](../../src/main/shop/shopMore.ts) (la suite d'une liste) ·
[steamPictures.ts](../../src/main/shop/steamPictures.ts) (la grande image des jeux d'un autre magasin) ·
[ShopPage.tsx](../../src/renderer/src/pages/ShopPage.tsx) (la page en plein écran, DA principale) ·
[ShopRows.tsx](../../src/renderer/src/pages/ShopRows.tsx) (ses cartes) ·
[ShopHero.tsx](../../src/renderer/src/pages/ShopHero.tsx) (la grande image) ·
[shopPictures.ts](../../src/renderer/src/pages/shopPictures.ts) (la demande à l'avance) ·
[ShopSpotlight.tsx](../../src/renderer/src/pages/ShopSpotlight.tsx) (le jeu regardé) ·
[ShopPrice.tsx](../../src/renderer/src/pages/ShopPrice.tsx) (comment un prix s'écrit) ·
[ShopSheet.tsx](../../src/renderer/src/pages/ShopSheet.tsx) (la fiche dans la page) ·
[shopStage.ts](../../src/renderer/src/pages/shopStage.ts) (tout ce qui bouge) ·
[shopLayout.ts](../../src/renderer/src/pages/shopLayout.ts) (les places) ·
[shopMotion.ts](../../src/renderer/src/pages/shopMotion.ts) (les ressorts) ·
[shopPointer.ts](../../src/renderer/src/pages/shopPointer.ts) (la souris) ·
[shopUnderline.ts](../../src/renderer/src/pages/shopUnderline.ts) (le trait) ·
[shopFlight.ts](../../src/renderer/src/pages/shopFlight.ts) (l'image qui s'envole vers la fiche) ·
[useShopMore.ts](../../src/renderer/src/pages/useShopMore.ts) (demande la suite) ·
[shopGhosts.ts](../../src/renderer/src/pages/shopGhosts.ts) (les places vides) ·
[shopLight.ts](../../src/renderer/src/pages/shopLight.ts) et
[ShopVeil.tsx](../../src/renderer/src/pages/ShopVeil.tsx) (la lumière du chargement) ·
[shopPage.css](../../src/renderer/src/pages/shopPage.css) ·
[shopSheet.css](../../src/renderer/src/pages/shopSheet.css) ·
[shopLoading.css](../../src/renderer/src/pages/shopLoading.css) ·
[ShopPanel.tsx](../../src/renderer/src/components/ShopPanel.tsx) (la fenêtre, autres DA) ·
[useShop.ts](../../src/renderer/src/components/useShop.ts) ·
[shopSheetNav.ts](../../src/renderer/src/components/shopSheetNav.ts) ·
[ShopGameView.tsx](../../src/renderer/src/components/ShopGameView.tsx) ·
[ShopCards.tsx](../../src/renderer/src/components/ShopCards.tsx) ·
[shop.css](../../src/renderer/src/components/shop.css) ·
[floorList.ts](../../src/renderer/src/floors/floorList.ts) ·
[sections.ts](../../src/renderer/src/home/sections.ts)

## En une phrase

Le **Magasin** montre les jeux à acheter (les meilleures promos du moment, des clés moins chères, la recherche de
n'importe quel jeu), et pour chaque jeu **tous les endroits où l'acheter, le moins cher d'abord** : le magasin d'un
launcher (Steam, GOG, Epic…) ou un site de clés (Instant Gaming, G2A, Kinguin, K4G…).

## Ce que voit le joueur

**Dans la DA principale**, le Magasin est une **page en plein écran**, à droite des jeux : gâchette **RT**
(`Ctrl+→`, ou « Magasin » dans la barre du haut). Refaite le 23/12/2026
([décision 0057](../decisions/0057-magasin-lignes-et-tout-voir.md)) :

- **En haut, le jeu regardé, en grand** : son image, son nom, son prix, et un seul mot à presser, « Voir les prix ».
- **Les catégories et la recherche**, puis **des lignes de cartes**, une par famille de jeux. La catégorie suit toute
  seule la ligne où l'on est.
- **« Tout voir »**, à côté du nom d'une ligne, la **déploie** sur tout l'écran : le jeu regardé dans une grande case, les
  autres autour. En descendant, **la suite arrive toute seule**, jusqu'à 1 000 jeux. « Replier » revient aux lignes.
- **Pendant que ça charge, la place de chaque chose est déjà dessinée.** Une lumière la traverse, et c'est elle qui
  dévoile le jeu quand il est arrivé : à l'ouverture, dans la recherche, au bout d'une ligne et dans la fiche.

| Manette | Clavier | Souris | Dans la page |
| --- | --- | --- | --- |
| Croix / stick gauche | Flèches | Passer sur une carte | Choisir un jeu (haut / bas : la ligne d'avant / d'après) |
| | | Molette | La ligne suivante ; ligne déployée ou recherche : la page défile |
| | | Attraper une ligne et la tirer | La faire glisser, avec son élan |
| Y / Triangle | `E` | « Tout voir », « Replier » | Déployer la ligne, la replier |
| LB / RB | `Maj+Tab` / `Tab` | Clic sur une catégorie | Catégorie précédente / suivante (la ligne reste déployée) |
| Clic du stick gauche (L3) | `Ctrl+F` | « Rechercher » | Rechercher un jeu |
| A | `Entrée` | Clic | Ouvrir la fiche |
| B | `Échap` | « Magasin » (dans la fiche), « Replier » | Fermer la fiche, effacer la recherche ou replier, puis revenir aux jeux |

**Dans les autres DA** (Nouvelle DA, Cinéma, Pop), c'est une **fenêtre** : une section **Magasin** dans l'accueil, et
dans Pop un bouton rond **Magasin** dans la barre.

La page et la fenêtre montrent **les mêmes jeux**, rangés dans les mêmes catégories (**LB / RB** à la manette), avec une
recherche. Seule la page a la suite des listes (« Tout voir ») : la fenêtre s'arrête à 24 jeux par ligne.

| Onglet | Contenu |
| --- | --- |
| Meilleurs prix | Les grosses réductions du moment, tous magasins confondus (d'après CheapShark) |
| Clés en promo | Les jeux populaires dont une clé coûte au moins 10 % de moins que sur Steam (d'après DLCompare), puis les promos d'Instant Gaming |
| Promos | Celles de Steam, puis celles de GOG |
| Populaires | Les meilleures ventes de Steam et les sorties récentes populaires |
| À venir | Les jeux les plus attendus : les 24 premiers du classement de Steam, puis sa page « à venir » |
| Gratuits | Les jeux offerts par Epic Games |
| Genres | 14 lignes (Action, Aventure, RPG, FPS, Horreur, Course…), les plus vendus sur Steam d'abord |

La recherche (2 lettres au moins) cherche dans Steam, puis dans GOG pour les jeux qui n'y sont pas. Une carte d'un jeu
qu'on a déjà porte « Dans ta bibliothèque ».

**La fiche d'un jeu, dans la page** : l'image de la carte grandit et devient celle de la fiche. À gauche, le meilleur
prix et un seul mot à presser (« Acheter chez Steam »), puis « Ailleurs » : les autres magasins, du moins cher au plus
cher, une ligne chacun. À droite, la description, trois images, et ce qu'il faut savoir avant de payer.

**La fiche d'un jeu, dans la fenêtre** (A sur une carte), montre en haut son image, son nom, ses genres, les avis des
joueurs Steam et le meilleur prix ; à droite sa description, ses captures d'écran et ses infos ; à gauche **Où
l'acheter**, en deux familles :

- **Dans le magasin d'un launcher** : Steam, GOG, Epic Games, Ubisoft Store… Le jeu s'y achète directement.
- **Sites de clés** : on achète un **code** à entrer dans le launcher (Steam le plus souvent). Chaque ligne dit ce
  qu'on achète (« Clé Steam »), « place de marché » si c'en est une, et sous le prix le **code promo** à taper sur
  le site et « frais compris ». La moins chère porte « Meilleur prix ».

Dans la fiche d'un jeu (et, pour la fenêtre, dans la liste) :

| Manette | Clavier | Dans le Magasin |
| --- | --- | --- |
| Croix / stick gauche | Flèches | Choisir une carte, une offre (haut / bas : l'offre d'avant / d'après) |
| Stick droit | Molette | Faire défiler la fenêtre |
| A | Entrée | Ouvrir la fiche ; sur une offre, **Acheter ici** |
| B | Échap | Revenir à la liste (ou effacer la recherche), puis fermer |

**Acheter ici** (« Acheter chez… » dans la page) ouvre l'offre dans le [panneau des fenêtres](./panneau-des-fenetres.md) : un jeu Steam dans le
client Steam (sa page du magasin), le reste dans le **navigateur du joueur** (déjà connecté à ses comptes). C'est là
qu'on paie, avec son compte : **Gamer Room n'achète rien et ne voit aucun paiement.**

## Comment ça marche

- **Les prix** viennent d'adresses publiques, sans clé ni compte :

  | Source | Ce qu'elle donne | Prix |
  | --- | --- | --- |
  | Steam ([steamShop.ts](../../src/main/shop/steamShop.ts)) | Les listes, la recherche, la fiche, le prix Steam | Exact, dans la monnaie du joueur |
  | GOG ([gogShop.ts](../../src/main/shop/gogShop.ts)) | Ses promos, la recherche, le prix GOG, la fiche d'un jeu qui n'est que sur GOG | Exact |
  | DLCompare ([dlCompare.ts](../../src/main/shop/dlCompare.ts)) | Plus de 40 sites de clés, places de marché comprises (G2A, Kinguin, Eneba, K4G, Gameseal…) | En euros, frais de paiement et code promo compris |
  | Instant Gaming ([instantGaming.ts](../../src/main/shop/instantGaming.ts)) | Ses clés, lues sur sa page de recherche | En euros |
  | CheapShark ([cheapShark.ts](../../src/main/shop/cheapShark.ts)) | Les meilleurs prix du moment ; Epic, Ubisoft, Battle.net, et des sites de clés officiels | Prix américains : approché, écrit « ≈ » |

- **Un seul paquet par fiche** : [shop.ts](../../src/main/shop/shop.ts) demande tout en même temps et range les
  offres du moins cher au plus cher. Un même site vu par deux sources (Instant Gaming lu chez lui et chez DLCompare)
  n'a qu'**une ligne** : le prix exact passe avant le prix approché, puis le moins cher gagne (`oneLinePerShop`). Une
  source qui ne répond pas donne une liste vide : le reste s'affiche quand même.
- **Gardé** : 15 minutes pour les onglets, 1 heure pour une fiche et pour les genres, 10 minutes pour une recherche,
  3 heures pour les « Clés en promo » de DLCompare (une demande par jeu populaire). « Actualiser » (fenêtre) redemande
  tout.
- **La suite d'une liste** (« Tout voir ») : [shopMore.ts](../../src/main/shop/shopMore.ts) garde une **réserve** par
  liste. Quand on approche du bout, la page demande le morceau suivant (60 jeux, `window.api.shopMore`) ; la réserve
  télécharge ce qui manque, retire les jeux déjà dans la ligne, et répond. Rien n'est demandé tant qu'on ne descend pas.
  Pas de réponse : redemandé 4 secondes plus tard.
- **Les longues listes de Steam** ([steamLists.ts](../../src/main/shop/steamLists.ts)) viennent d'une autre adresse que
  les premières lignes (`IStoreQueryService`, publique, sans clé) : 100 jeux par demande, prix et mots-clés compris. Elle
  sert aussi de **secours** quand la recherche du site de Steam refuse de répondre. Un **genre** est un mot-clé de Steam ;
  il ne compte que s'il est parmi les 5 premiers du jeu.
- **Les clés de DLCompare** : on ne garde que ce qu'un joueur peut vraiment utiliser, une **clé pour PC** (Steam,
  Epic…) de l'**édition normale** du jeu, qui marche dans son pays (« Global », « Europe » pour l'Europe). Le prix
  montré compte les **frais** du moyen de paiement le moins cher : c'est ce qu'on paie vraiment. Un site = une ligne.
- **Les jeux qu'on ne propose pas** ([gameFilter.ts](../../src/main/shop/gameFilter.ts)) : jeux sexuels, jeux trolls ou
  politiques sur de vraies personnes, jeux faits pour choquer. Un jeu **interdit** n'est jamais montré, même dans la
  recherche ; un jeu **douteux** (peu connu) n'est pas proposé dans une liste, mais on le trouve en tapant son nom. Le
  tri lit l'étiquette « pour adultes » de Steam, les mots-clés du jeu (Steam, GOG) et son nom
  ([décision 0056](../decisions/0056-tri-des-jeux-proposes.md)).
- **La grande image des jeux d'un autre magasin** : les cartes d'Instant Gaming et de GOG arrivent sans numéro Steam, avec
  une petite image seulement. [steamPictures.ts](../../src/main/shop/steamPictures.ts) cherche le jeu sur Steam par son nom
  (réponse gardée 7 jours), puis sa grande image. L'interface le demande **à l'avance**, 6 jeux par demande, dès que les
  lignes arrivent ([shopPictures.ts](../../src/renderer/src/pages/shopPictures.ts)) ; le jeu regardé passe devant les
  autres. Après « Tout voir », la suite d'une ligne n'est cherchée que quand on s'arrête sur un jeu, pour ne pas envoyer
  trop de demandes à Steam. Une édition spéciale (« Commander Edition ») prend l'image du jeu de base ; ce numéro ne sert
  qu'à l'image, jamais au prix ni à « Déjà à toi ». Rien trouvé : la petite image reste, floutée.
- **La monnaie** est celle du pays de Windows ([shopMoney.ts](../../src/main/shop/shopMoney.ts), taux de la Banque
  centrale européenne). Un prix en dollars n'est pas simplement converti : on garde la **réduction** du magasin et on
  l'applique au prix plein du jeu chez le joueur (un jeu à 59,99 $ coûte 59,99 € en France, pas 56 €).
- **L'interface ne reçoit jamais d'adresse** : seulement un numéro d'offre. Le processus principal retrouve l'adresse
  (`buyShopOffer`) : une page ne peut pas faire ouvrir n'importe quel site.
- **Deux habillages, un seul contenu** : la page (`pages/ShopPage.tsx`) et la fenêtre (`ShopPanel.tsx`) prennent
  leurs données au même endroit, [useShop.ts](../../src/renderer/src/components/useShop.ts) (l'accueil du magasin, la
  recherche, la fiche ouverte, « Acheter »), et la manette dans la fiche est écrite une seule fois
  ([shopSheetNav.ts](../../src/renderer/src/components/shopSheetNav.ts)). Un changement se vérifie dans les deux.
- **Le chemin d'un clic** : interface (`window.api.shopHome`, `shopMore`, `shopSearch`, `shopPage`, `shopBuy`) →
  [preload](../../src/preload/index.ts) → canaux `shop:…` ([ipc.ts](../../src/main/ipc.ts)) → `main/shop/`.

### Comment la page bouge

- **React pose les cartes une fois ; [shopStage.ts](../../src/renderer/src/pages/shopStage.ts) les place**, image par
  image. Trois **ressorts** disent où l'on en est (la ligne regardée, le déploiement, le défilement), plus un par ligne
  (de combien elle a glissé). Toutes les places en sont déduites : rien n'est minuté, donc on peut faire demi-tour en
  plein mouvement sans à-coup.
- **Une place vide est une vraie carte, sans jeu** ([shopGhosts.ts](../../src/renderer/src/pages/shopGhosts.ts)) : elle a
  déjà sa taille et sa place. Quand la suite arrive, la place vide n° 40 **devient** le 40e jeu, et rien d'autre ne bouge.
- **Une seule lumière pour toute la page** ([shopLight.ts](../../src/renderer/src/pages/shopLight.ts)) : elle traverse
  l'écran de gauche à droite, chaque carte la reçoit à son heure. Le contenu est découvert par un **masque** qui avance
  avec elle : on ne voit jamais la place vide disparaître, puis le jeu arriver. Ce qui arrive tout de suite s'affiche
  sans cérémonie.
- **Une image n'est demandée que quand elle va se voir** : une ligne peut avoir mille jeux.

## Pièges et choses à savoir

- **Tous les prix s'écrivent pareil** (`tidyPrice` dans `ShopCards.tsx`) : Steam écrit « 20,23€ », les autres
  « 20,23 € ». Sans ça, deux prix voisins ne s'alignaient pas. Un ancien prix qui vaut zéro n'est jamais barré
  (`oldPriceLabel` : certains jeux offerts arrivent avec « 0 »). Les grands nombres (« 121 135 avis ») : l'espace fine
  que met `toLocaleString` n'est pas dessinée par la police de l'appli (on lisait « 121135 »), elle est remplacée par
  une espace ordinaire qui ne se coupe pas.
- **L'étiquette « pour adultes » de Steam ne suffit pas** : c'est le créateur du jeu qui la coche. « Love Love
  Netanyahu » n'en avait aucune et était 5e dans « À venir » ; ses mots-clés, eux, disaient « Hentai » et « Sexual
  Content ». Mais ces mots-clés sont aussi sur Cyberpunk 2077 ou GTA V : leur **place** compte (le plus fort d'abord),
  et un jeu connu (5 000 avis) n'est jamais « douteux ». Tout à la fin de la liste, ce sont souvent des blagues de
  joueurs (« Hentai » sur NBA 2K27).
- **Un jeu gênant passe encore ?** Ajouter son nom dans `HIDDEN_NAMES`
  ([gameFilter.ts](../../src/main/shop/gameFilter.ts)). Surtout utile pour Instant Gaming, qui ne donne aucune étiquette.
- **Steam bloque les demandes trop nombreuses** (erreur 429 après une trentaine de pages de recherche d'affilée) : ne
  pas aspirer ses listes pour faire un essai. La suite des listes passe par `steamLists.ts`, qui n'a pas eu ce problème.
- ⚠️ **La molette ne transforme jamais la page.** La première maquette déployait une ligne en défilant : refusé par Isaac
  (« pas très naturel »). Seul « Tout voir » (ou Y) déploie.
- ⚠️ **Une carte placée par `shopStage.ts` ne se déplace jamais en CSS**, et React ne doit pas la recréer : elle
  perdrait sa place. À l'inverse, React **garde** la carte d'un jeu déjà là (recherche précisée, nouveaux prix) : son
  image ne se recharge pas, donc `onload` ne revient jamais. La scène regarde si l'image est déjà complète, sinon la
  lumière tournait sans fin sur une image pourtant arrivée.
- ⚠️ **Jamais deux images mêlées dans la grande case** ([ShopHero.tsx](../../src/renderer/src/pages/ShopHero.tsx)) : la
  nouvelle est chargée cachée, puis passe par-dessus l'ancienne, retirée une fois couverte.
- **Les durées de la lumière sont écrites deux fois** : `PASS_MS` et `PERIOD_MS` (`shopLight.ts`), et `shopLoading.css`.
  Changer l'une, c'est changer l'autre.
- **A est ignoré dans la fiche tant que les prix chargent** : le seul bouton était alors « Magasin », et un deuxième appui
  trop rapide refermait la fiche.
- **Une nouvelle liste avec une suite** : l'ajouter à `SOURCES` (`shopMore.ts`), avec le même `id` que sa ligne dans
  `shop.ts`. Elle passe par le tri des jeux gênants comme les autres (`toListedGame`).
- **Classe `.pad-mode`** (sur `<html>`) : elle veut dire « flèche de la souris cachée », et reste au clavier. Pour montrer
  une icône de manette, suivre `useInputMode()`.
- **Toute la ligne d'Instant Gaming avait une grande image floue** (24/12/2026), alors que la fiche du même jeu était nette :
  la fiche cherchait le numéro Steam, pas la ligne. Une nouvelle liste sans numéro Steam n'a rien à faire de plus : ses
  images sont cherchées toutes seules.
- **Chercher un nom sur Steam** (`findSteamAppIdByName`) : `gameKey` lit « ™ » comme les lettres « tm », donc
  « HELLDIVERS™ 2 » n'était pas « Helldivers 2 » : les ™ ® © sont retirés avant. Et un tiret isolé (« Probably Stolen -
  Cyberpunk… ») fait répondre « rien » à Steam : il est retiré de la recherche.
- **Un jeu n'est reconnu qu'à son nom identique** (`gameKey`) : mieux vaut pas de prix qu'un autre jeu. DLCompare
  écrit les numéros en chiffres romains (« Baldur's Gate III ») : `nameKey` les change en chiffres.
- **Steam traduit le nom de certains jeux** (presque tous en chinois), les autres magasins non : dans une autre
  [langue](./langues.md) que le français, on demande à Steam le nom anglais, et c'est lui qu'on cherche ailleurs.
- **Fiche ouverte pendant un changement de langue** : elle est redemandée, l'ancienne reste affichée en attendant.
- **DLCompare range les DLC dans la même liste que le jeu** : Crimson Desert apparaissait à 2,65 €… prix d'un
  bouclier en bonus. Seules les offres du jeu lui-même comptent (`objectType: 'game'`, sans `extraId`).
- **Écartés exprès** : les « ventes de compte » (le compte de quelqu'un d'autre, interdit par Steam), les « cadeaux
  Steam » (un lien envoyé par le vendeur, souvent limité à une région : Hades n'a donc pas de clé), les clés « Rest of
  World » (elles ne marchent pas en Europe) et les autres éditions (Deluxe…).
- **Places de marché** (G2A, Kinguin, Eneba, K4G, Difmark, Gameseal, HRK…) : des particuliers y revendent leurs clés.
  Souvent moins cher, mais sans la garantie de l'éditeur : la fiche le dit. La liste est `MARKETPLACES`.
- **Instant Gaming et DLCompare n'ont pas d'interface officielle** : on lit ce que leurs pages téléchargent. Si le
  site change, la liste est simplement vide (rien ne plante). G2A, Kinguin, Gameseal, Difmark refusent les
  programmes (protection anti-robot) : c'est pour ça qu'on passe par un comparateur
  ([décision 0042](../decisions/0042-magasin-prix-par-des-comparateurs.md)).
- **Steam ouvert près de l'horloge** montre d'abord une fenêtre, puis la remplace par sa page du magasin. Le panneau
  se fermait (« la fenêtre a disparu ») : maintenant, si une fenêtre toute neuve (moins de 5 s) du même programme
  est là, le panneau la suit (`HANDOFF_MS`, [panneau des fenêtres](./panneau-des-fenetres.md)).
- **Dans la fenêtre, les cartes se soulèvent un peu** quand on les choisit (`translateY`). La navigation à la manette
  prenait la carte soulevée pour la référence et allait à gauche au lieu d'en bas : elle compare maintenant les places
  « au repos » (`restingRect`, [navigation](./navigation.md)). Dans la page, une carte choisie s'éclaire sur place.
- Vérifié le 23/12/2026 en fenêtre cachée, avec de faux jeux (1366 × 768, 1920 × 1080, 3440 × 1440 : souris, clavier,
  fausse manette, coupure d'Internet, mille jeux dans une ligne, fenêtres Cinéma, Pop et Nouvelle DA), et les vraies
  listes à part. Pas encore essayé avec une vraie manette.
- Les fenêtres d'autres programmes (Steam, le navigateur) vont toujours dans le panneau, jamais « à l'ancienne ».

## Pour aller plus loin

- [Nouveautés](./nouveautes.md) (mêmes listes Steam) · [Panneau des fenêtres](./panneau-des-fenetres.md) ·
  [Étages du hub](./etages-du-hub.md) ·
  [Décision 0042 : les prix par des comparateurs](../decisions/0042-magasin-prix-par-des-comparateurs.md) ·
  [Décision 0056 : les jeux qu'on ne propose pas](../decisions/0056-tri-des-jeux-proposes.md) ·
  [Décision 0057 : les lignes et « Tout voir »](../decisions/0057-magasin-lignes-et-tout-voir.md)
