# Les pages du hub : Carnet ← Jeux → Magasin

**Mots-clés :** pages, plein écran, gâchettes, LT, RT, L2, R2, Ctrl + flèche, onglets de la barre du haut, glisser,
horizontal, à gauche des jeux, à droite des jeux, page Magasin, page Carnet, grande image, rangées de cartes,
catégories, ma carte, Noter un jeu, retour aux jeux

**Fichiers :**
[hubPages.ts](../../src/renderer/src/pages/hubPages.ts) ·
[PageTabs.tsx](../../src/renderer/src/pages/PageTabs.tsx) ·
[pages.css](../../src/renderer/src/pages/pages.css) ·
[ShopPage.tsx](../../src/renderer/src/pages/ShopPage.tsx) ·
[ShopHero.tsx](../../src/renderer/src/pages/ShopHero.tsx) ·
[ShopSpotlight.tsx](../../src/renderer/src/pages/ShopSpotlight.tsx) ·
[ShopRows.tsx](../../src/renderer/src/pages/ShopRows.tsx) ·
[shopPage.css](../../src/renderer/src/pages/shopPage.css) ·
[CarnetPage.tsx](../../src/renderer/src/pages/CarnetPage.tsx) ·
[carnetPage.css](../../src/renderer/src/pages/carnetPage.css) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[actions.ts](../../src/renderer/src/input/actions.ts) ·
[padRemap.ts](../../src/renderer/src/input/padRemap.ts) ·
[useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts)

## En une phrase

Dans la DA principale, le hub a **trois grands écrans posés côte à côte** : le **Carnet** à gauche, les **Jeux** (le
carrousel) au milieu, le **Magasin** à droite. Une **gâchette** suffit pour glisser de l'un à l'autre.

```
   Carnet   ←   Jeux   →   Magasin
    (LT)    (le carrousel)    (RT)
```

## Ce que voit le joueur

### Passer d'une page à l'autre

| Pour… | Clavier / souris | Manette |
| --- | --- | --- |
| Aller à la page de droite | `Ctrl` + `→`, ou clic sur son nom en haut | RT / R2 |
| Aller à la page de gauche | `Ctrl` + `←`, ou clic sur son nom en haut | LT / L2 |
| Revenir aux jeux | `Échap` (quand il n'y a plus rien à refermer), ou clic sur « Jeux » | B / Rond |
| Monter dans le bandeau (Rechercher, Amis, Son…) | `↑` tout en haut de la page | Haut tout en haut de la page |

- **Les onglets « Carnet · Jeux · Magasin »** sont dans la barre du haut, à côté du logo. La page où l'on est est
  soulignée. De chaque côté, un petit dessin montre la gâchette (ou la touche) qui mène à la page voisine ; il
  s'efface au bout de la rangée.
- **On ne fait pas le tour** : sur le Magasin, RT ne fait rien (un petit son de refus). On sait toujours où l'on est.
- **Toute la page des jeux glisse** (onglets des bibliothèques, carrousel, nom du jeu) pendant que la nouvelle page
  arrive de l'autre côté, d'un seul mouvement. Le fond animé, lui, ne bouge pas.
- Les gâchettes marchent aussi depuis les étages, le bandeau et le mur de jaquettes. Elles ne font rien pendant
  l'avant-lancement, dans la fiche d'un jeu, pendant qu'on coche des jeux sur l'étagère, ni pendant un lancement.
- Lancer un jeu, ou choisir un jeu dans la recherche, ramène aux jeux.

### La page Magasin (à droite)

- **En haut à droite, la grande image du jeu choisi**, qui s'efface dans le fond animé. **À gauche, ce jeu en
  grand** : son nom, sa réduction, son prix, où il est à ce prix, et « Voir les prix ».
- **En dessous, les catégories** (Meilleurs prix, Clés en promo, Promos, Populaires, À venir, Gratuits) et la
  recherche.
- **Puis des rangées de cartes**, une par famille de jeux, toutes à la suite : on descend de l'une à l'autre sans
  changer d'écran, et la catégorie suit toute seule. La rangée du dessous se devine, plus pâle.
- **A sur une carte** ouvre la fiche du jeu (ses infos et tous les endroits où l'acheter, le moins cher d'abord).
  C'est la même fiche que dans la fenêtre des autres DA, voir [Magasin](./magasin.md).

| Manette | Clavier / souris | Dans la page Magasin |
| --- | --- | --- |
| Croix / stick gauche | Flèches, souris, molette | Changer de carte (gauche / droite) et de rangée (haut / bas) |
| LB / RB | `Maj+Tab` / `Tab` (ou `Page↑` / `Page↓`), clic sur une catégorie | Catégorie précédente / suivante |
| Clic du stick gauche (L3) | `Ctrl+F` | Rechercher un jeu |
| A | `Entrée`, clic | Ouvrir la fiche du jeu |
| B | `Échap` | Refermer la fiche, effacer la recherche, puis retour aux jeux |

### La page Carnet (à gauche)

- **À gauche, notre carte**, toujours là : pseudo, nos chiffres (jeux notés, moyenne, coups de cœur…), nos notes en
  barres, nos humeurs de joueur, le bouton « Noter un jeu » et le partage avec les amis.
- **À droite, les quatre onglets en grand** (LB / RB) : Mon profil (jeux de chevet, derniers jeux notés, trophées),
  Journal, Amis, À jouer.
- **Par-dessus s'ouvrent des écrans** sur toute la largeur : la fiche d'un jeu (« Mon avis »), le carnet d'un ami,
  « Noter un jeu ». B revient d'un cran ; quand il n'y a plus rien à refermer, il ramène aux jeux.
- Clic du stick gauche (L3) ou `Ctrl+F` : « Noter un jeu ».
- La tuile **« Mon avis »** de l'étage du jeu choisi, et **« Leurs avis »** du tiroir Amis, mènent à cette page, déjà
  sur le bon écran. Ce qu'on y fait est décrit dans [Carnet de jeux](./carnet.md).

## Comment ça marche

- **Quelle page est affichée** : `App.tsx` la retient (`page` : `'carnet'`, `'games'` ou `'shop'`,
  [hubPages.ts](../../src/renderer/src/pages/hubPages.ts)). Il pose sur `.app` la classe `page-…` et la variable CSS
  `--page-at` (-1, 0 ou 1).
- **Le glissement est entièrement en CSS** ([pages.css](../../src/renderer/src/pages/pages.css)) : chaque page a sa
  place (`--page-place` : -1 à gauche, 1 à droite) et se décale de `(place − page affichée) × la largeur de l'écran`
  (propriété `translate`). La page des jeux se décale du même mouvement, dans l'autre sens. Aucun calcul en
  JavaScript pendant l'animation : la carte graphique l'anime seule.
- **Une page rangée n'est plus dessinée** (`visibility: hidden`), mais seulement **une fois partie** (un délai égal
  à la durée du glissement).
- **Les boutons** : dans `App.tsx`, les gâchettes sont regardées **avant** les étages et le bandeau (actions
  `pagePrev` et `pageNext`). Sur une autre page que les jeux, tous les autres boutons vont d'abord à la page, par son
  `actionRef` (une fonction qui répond `true` si elle a pris le bouton). Ce qu'elle ne prend pas revient à `App.tsx` :
  Haut tout en haut = le bandeau, B = retour aux jeux.
- **Le Magasin et le Carnet ont deux habillages pour un seul contenu** : la page en plein écran (DA principale) et
  la fenêtre (Nouvelle DA, Cinéma, Pop). Ce qui s'y passe est écrit **une seule fois** :
  [useShop.ts](../../src/renderer/src/components/useShop.ts) et
  [shopSheetNav.ts](../../src/renderer/src/components/shopSheetNav.ts) pour le Magasin,
  [useCarnetBook.ts](../../src/renderer/src/carnet/useCarnetBook.ts) et
  [CarnetSheets.tsx](../../src/renderer/src/carnet/CarnetSheets.tsx) pour le Carnet. Seule la mise en page change.
- **La grande image du Magasin** ([ShopHero.tsx](../../src/renderer/src/pages/ShopHero.tsx)) est la très grande image
  Steam du jeu (`library_hero`, sans titre dessus), envoyée par le processus principal (`NewsGame.hero`). Quand on ne
  la connaît pas : la bannière du magasin, **floutée** (elle est petite ; agrandie telle quelle, elle serait toute
  pixellisée).
- **Dans les rangées du Magasin, rien n'est choisi par le focus du navigateur** : la carte choisie est un simple
  numéro (rangée, carte) tenu par `ShopPage.tsx`. Dans le Carnet, c'est la navigation « à l'écran » des fenêtres
  ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)).

## Pièges et choses à savoir

- ⚠️ **Rien ne doit jamais défiler sur le côté.** Une page rangée dépasse de l'écran. Donner le focus à un élément
  d'une page encore en train d'arriver faisait défiler **tout le hub** sur le côté, pour de bon. D'où
  `overflow: clip` sur `#root` (`pages.css`). Sur `#root` et pas sur `.app` : des voiles dépassent exprès du hub quand
  il rétrécit (`floors.css`).
- ⚠️ **La liste de transitions du carrousel, des onglets et du nom du jeu est recopiée dans `pages.css`** (avec
  `translate` en plus). En CSS, une liste de transitions ne se complète pas : il faut la réécrire en entier. Si on
  change une durée dans `floors.css`, `band.css`, `launchStage.css` ou `carouselPlaces.css`, il faut la changer ici
  aussi.
- **Pas de boîte autour de la page des jeux** pour la faire glisser d'un bloc : le lancement d'un jeu efface « chaque
  enfant de `.app` » un par un (`styles.css`), une boîte de plus casserait cette animation.
- **Pas de verre (`backdrop-filter`) dans une page** : elle couvre tout l'écran par-dessus le fond animé, flouter
  tout l'écran pendant un glissement est lourd.
- **Un clic sur un onglet de page ne lui donne pas le focus** (`tabIndex={-1}` et `preventDefault` sur l'appui de la
  souris) : sinon les flèches du clavier restaient « dans l'onglet » au lieu d'aller dans la page.
- **La grande image du Magasin ne change jamais d'un coup** : la nouvelle est d'abord chargée, cachée, puis posée en
  fondu par-dessus l'ancienne. Et elle attend qu'on s'arrête de défiler (`SETTLE_MS`), sinon tout clignote.
- **La souris ne choisit une carte que si elle BOUGE** (`movementX`), comme dans les étages : une souris immobile
  volait le choix de la manette dès que la rangée glissait sous elle.
- **Carnet : un écran ouvert se referme une fois la page rangée** (`LEAVE_MS`, un peu plus long que le glissement).
  Avant, en revenant sur le Carnet, on retombait sur une vieille fiche « Mon avis », onglets cachés.
- **Carnet : Bas depuis un onglet va au contenu**, pas sur notre carte à gauche (ses blocs ne prennent pas le focus,
  `ProfileView` avec `parts="stats"`).
- **Les anciens réglages de « Mes manettes »** qui parlaient de `zoomOut` / `zoomIn` sont lus comme page de gauche /
  page de droite (`LEGACY_ACTIONS`, `padRemap.ts`).
- **Le mur de jaquettes n'est plus sur les gâchettes** : touche `Z`, `Ctrl` + molette, ou le bouton « Vue
  d'ensemble ». On peut le remettre sur un bouton dans [Mes manettes](./mes-manettes.md) (« Vue d'ensemble »).
- Les pages n'existent que dans la DA principale. Dans les autres DA, LT ouvre toujours « Tous les jeux », et le
  Magasin et le Carnet restent des fenêtres.
- Vérifié le 19/12/2026 dans une copie d'essai, au clavier, à la souris et avec une fausse manette (protocole
  DevTools). Les fenêtres du Magasin et du Carnet revérifiées dans la DA Pop
  seulement (Nouvelle DA et Cinéma : même code, pas essayées).

## Pour aller plus loin

- [Magasin](./magasin.md) · [Carnet de jeux](./carnet.md) ·
  [Les étages et le bandeau du hub](./etages-du-hub.md) · [Navigation](./navigation.md) ·
  [Mes manettes](./mes-manettes.md)
- Pourquoi des pages plutôt que deux étages :
  [décision 0043](../decisions/0043-magasin-et-carnet-en-pages.md).
