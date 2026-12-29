# Les pages du hub : Carnet ← Jeux → Magasin

**Mots-clés :** pages, plein écran, gâchettes, LT, RT, L2, R2, Ctrl + flèche, onglets de la barre du haut, glisser,
horizontal, à gauche des jeux, à droite des jeux, page Magasin, page Carnet, grande image, rangées de cartes,
catégories, ma carte, Noter un jeu, retour aux jeux, fond des pages, fond animé net, fond sombre, Nuit, voile, flou
teinté, bande verticale, masque, ombre du texte, lisible, Pénombre, point du nouveau, rail

**Fichiers :**
[hubPages.ts](../../src/renderer/src/pages/hubPages.ts) ·
[PageTabs.tsx](../../src/renderer/src/pages/PageTabs.tsx) ·
[pages.css](../../src/renderer/src/pages/pages.css) ·
[ShopPage.tsx](../../src/renderer/src/pages/ShopPage.tsx) (ses autres fichiers : [Magasin](./magasin.md)) ·
[shopPage.css](../../src/renderer/src/pages/shopPage.css) ·
[WordTabs.tsx](../../src/renderer/src/components/wordTabs/WordTabs.tsx) (les catégories du Magasin),
[WordRow.ts](../../src/renderer/src/components/wordTabs/WordRow.ts),
[rowLayout.ts](../../src/renderer/src/components/wordTabs/rowLayout.ts),
[spring.ts](../../src/renderer/src/components/wordTabs/spring.ts),
[wordTabs.css](../../src/renderer/src/components/wordTabs/wordTabs.css) ·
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

(À ne pas confondre avec Musique, Amis, Son et Paramètres : ce sont des [pages en plein écran](./pages-en-plein-ecran.md), qui
s'ouvrent **par-dessus** ces trois-là et se referment.)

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
| Monter dans le bandeau (Rechercher, Musique, Amis…) | `↑` tout en haut de la page | Haut tout en haut de la page |

- **Les onglets « Carnet · Jeux · Magasin »** sont dans la barre du haut, à côté du logo : de simples mots, la page où
  l'on est en clair. Pas de trait dessous : il n'y en a qu'un en haut du hub, sous la
  [bibliothèque](./bibliotheques.md) affichée ([décision 0058](../decisions/0058-haut-du-hub-en-quatre-mots.md)). À la
  manette, de chaque côté, un petit dessin montre la gâchette qui mène à la page voisine ; il s'efface au bout de la
  rangée. Il est posé dans la marge : rien ne se décale quand on prend la manette.
- **On ne fait pas le tour** : sur le Magasin, RT ne fait rien (un petit son de refus). On sait toujours où l'on est.
- **Toute la page des jeux glisse** (onglets des bibliothèques, carrousel, nom du jeu) pendant que la nouvelle page
  arrive de l'autre côté, d'un seul mouvement. Le fond animé, lui, ne bouge pas.
- **Le Carnet et le Magasin sont posés directement sur le fond animé**, net : pas de voile ni de surface teintée
  entre les deux. Il continue de bouger, mais il passe tout seul aux couleurs de **« Nuit »** (presque noir), pour que les
  petits textes se lisent ; il reprend les siennes en revenant sur les jeux
  ([décision 0064](../decisions/0064-fond-nuit-derriere-les-pages.md)).
- **« Carnet » porte un point** de la couleur de la palette quand il y a du nouveau dans son fil depuis notre
  dernière visite (un ami a noté un jeu, publié un clip, aimé un de nos avis). Il s'efface quand on y est.
- Les gâchettes marchent aussi depuis le menu sous le hub, le bandeau, le mur de jaquettes et une page en plein écran (elle se
  ferme). Elles ne font rien pendant l'avant-lancement, dans la fiche d'un jeu, dans une fenêtre (Rechercher, Mes manettes…),
  pendant qu'on coche des jeux sur l'étagère, ni pendant un lancement.
- Lancer un jeu, ou choisir un jeu dans la recherche, ramène aux jeux.

### La page Magasin (à droite)

Refaite le 23/12/2026 ([décision 0057](../decisions/0057-magasin-lignes-et-tout-voir.md)) :

- **La grande image du jeu regardé** remplit le haut de l'écran et s'efface dans le fond animé. **À gauche, ce jeu en
  grand** : son nom, son prix, sa réduction, son ancien prix barré, où et jusqu'à quand, et « Voir les prix ».
- **En dessous, les catégories** (Meilleurs prix, Clés en promo, Promos, Populaires, À venir, Gratuits, Genres) et la
  recherche.
- **Puis des lignes de cartes**, une par famille de jeux, l'une sous l'autre : la molette passe à la suivante, et la
  catégorie suit toute seule. On attrape une ligne à la souris pour la faire glisser. « Tout voir » (Y) la déploie sur
  tout l'écran.
- **A sur une carte** ouvre la fiche du jeu : tous les endroits où l'acheter, le moins cher d'abord.

Toutes ses commandes, la suite des listes et le chargement : [Magasin](./magasin.md).

### La page Carnet (à gauche)

Refaite le 20/12/2026 « façon réseau social » :

- **À gauche, le rail** (LB / RB) : **Fil** (le premier : ce que font les amis, et « Tout le monde »), Profil,
  À jouer, Activité, et le bouton « Noter un jeu ».
- **Au milieu, l'écran du rail** ; dans le Fil, une colonne à droite (« Tu en as pensé quoi ? », nos clips à publier,
  nos amis).
- **Par-dessus s'ouvrent des écrans** : la fiche d'un jeu (« Mon avis »), le profil d'un ami ou d'un inconnu, un
  [clip](./clips.md) en grand (haut / bas passent au clip voisin) ; et au-dessus de tout, des calques (« Ton avis »,
  « Noter un jeu », « Conseiller »). B revient d'un cran ; quand il n'y a plus rien à refermer, il ramène aux jeux.
- Clic du stick gauche (L3) ou `Ctrl+F` : « Noter un jeu ».
- **« Mon avis »** et **« Clips »**, dans la ligne du jeu du [menu sous le hub](./etages-du-hub.md), et **« Voir son carnet »**, sur un
  ami de la page Amis, mènent à cette page, déjà sur le bon écran. Venu de la page Amis, on y revient en quittant le Carnet. Ce
  qu'on y fait est décrit dans [Carnet de jeux](./carnet.md).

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
- **Le fond des pages, c'est le fond animé du hub**, aux couleurs de « Nuit » (pareil derrière une page en plein écran ou une
  fenêtre du hub). Aucun voile ne glisse avec une page :
  - **c'est le moteur du fond qui change de couleurs** (`nightBackground` dans `App.tsx` → `night` dans
    [LavaBackground.tsx](../../src/renderer/src/lava/LavaBackground.tsx)) : elles glissent pendant que la page glisse,
    sans bord qui traverse l'écran. Avec une image du jeu derrière le carrousel, le fond est en pause dessous : ses
    couleurs sont posées d'un coup, cachées, et au retour aux jeux il attend 1,1 s que l'image soit revenue par-dessus
    lui (sinon un éclat de couleur se verrait) ;
  - ce qui doit **s'effacer sur un bord** le fait avec un **masque** (`mask-image`) posé sur lui : la grande image du
    Magasin (`.shp-big .shp-card-image`, `.shp-fading` : à gauche, en bas, un peu en haut), le haut et le bas des lignes
    et de la fiche d'un jeu (`shopPage.css`, `.shps-scroll`), le bas du Carnet (`.cn-page`). Un masque ne pose aucune
    couleur ;
  - **le texte se lit** grâce à une ombre portée douce sous les lettres (`--page-text-shadow`, sur `.hub-page` dans
    `pages.css`, transmise à tout ce qui est dans la page) ;
  - fiche d'un jeu ouverte dans le Magasin : les lignes s'effacent, et l'image de la fiche s'efface quand on descend.
- **Les boutons** : dans `App.tsx`, les gâchettes sont regardées **avant** le menu sous le hub et le bandeau (actions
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
  la connaît pas, elle est cherchée sur Steam par le nom du jeu ([Magasin](./magasin.md)) ; à défaut : la bannière du magasin,
  **floutée** (elle est petite ; agrandie telle quelle, elle serait toute pixellisée).
- **Dans les lignes du Magasin, rien n'est choisi par le focus du navigateur** : la carte choisie est un simple numéro,
  tenu par [shopStage.ts](../../src/renderer/src/pages/shopStage.ts). Dans le Carnet, c'est la navigation « à l'écran »
  des fenêtres ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)).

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
- **Pas de verre (`backdrop-filter`) dans une page** : elle couvre tout l'écran, flouter tout l'écran pendant un
  glissement est lourd.
- ⚠️ **Jamais de voile, de grande surface sombre ou teintée, ni d'ombre en dégradé sur toute la largeur dans une
  page.** Jusqu'au 20/12/2026, chaque page avait son voile (`.cnp-veil`, `.shp-veil`) posé sur le fond animé. Isaac y
  voyait un « flou bizarre », bleuté ou orangé, derrière le texte ; et pendant le glissement, le **bord** du voile
  dessinait une bande verticale qui traversait l'écran. Un fond uni et fixe sous les deux pages a été essayé puis
  refusé par Isaac (« un peu sombre » : il veut garder le fond animé). **Un fondu sur un bord = un masque**, jamais
  une ombre posée.
- **Un texte posé dans une page compte sur l'ombre portée de `.hub-page`** pour rester lisible sur une partie claire
  du fond animé : ne pas la retirer sans donner un fond à l'élément.
- **Fond animé net, mais sombre** : avec ses couleurs vives, Isaac trouvait le texte « peu lisible » (les fines lignes
  claires des Ondes brouillaient les petits textes gris). Un calque fixe l'a d'abord adouci ; depuis le 23/12/2026, il
  prend les couleurs de « Nuit ». Les Paramètres sont posés sur le même fond : une « Couleur du fond » qu'on y change ne se
  voit derrière eux qu'avec **« Voir mon hub »**, ou en revenant aux jeux.
- **Un clic sur un onglet de page ne lui donne pas le focus** (`tabIndex={-1}` et `preventDefault` sur l'appui de la
  souris) : sinon les flèches du clavier restaient « dans l'onglet » au lieu d'aller dans la page.
- **La grande image du Magasin ne change jamais d'un coup** : la nouvelle est d'abord chargée, cachée, puis elle arrive
  par-dessus l'ancienne, retirée une fois couverte. On ne voit jamais deux images mêlées.
- **La souris ne choisit une carte que si elle BOUGE** (`movementX`), comme dans le menu sous le hub : une souris immobile
  volait le choix de la manette dès que la rangée glissait sous elle.
- **Carnet : un écran ouvert se referme une fois la page rangée** (`LEAVE_MS`, un peu plus long que le glissement).
  Avant, en revenant sur le Carnet, on retombait sur une vieille fiche « Mon avis », onglets cachés.
- **Carnet : les touches passent toutes par `useCarnetBook.ts`** (`handleAction`), le même code que la fenêtre des
  DA de test.
- **Les anciens réglages de « Mes manettes »** qui parlaient de `zoomOut` / `zoomIn` sont lus comme page de gauche /
  page de droite (`LEGACY_ACTIONS`, `padRemap.ts`).
- **Le mur de jaquettes n'est plus sur les gâchettes** : touche `Z`, ou `Ctrl` + molette. On peut le remettre sur un
  bouton de la manette dans [Mes manettes](./mes-manettes.md) (« Vue d'ensemble »).
- Les pages n'existent que dans la DA principale. Dans les autres DA, LT ouvre toujours « Tous les jeux », et le
  Magasin et le Carnet restent des fenêtres.
- Vérifié le 19/12/2026 dans une copie d'essai, au clavier, à la souris et avec une fausse manette (protocole
  DevTools). Les fenêtres du Magasin et du Carnet revérifiées dans la DA Pop
  seulement (Nouvelle DA et Cinéma : même code, pas essayées).
- Les pages sans voile : vérifiées le 20/12/2026 dans une copie d'essai (films des quatre glissements, onglets du
  Carnet, fiche d'un jeu du Magasin). Puis les ondes adoucies : revérifiées pareil (photos, films des quatre
  glissements avec une bande-annonce derrière le carrousel), et gardées par Isaac.
- Le fond « Nuit » : vérifié le 23/12/2026 dans une copie d'essai (photos, fond « Ondes » seulement, avec et sans image du
  jeu derrière le carrousel). Les autres dessins : mêmes couleurs, pas essayés.

## Pour aller plus loin

- [Magasin](./magasin.md) · [Carnet de jeux](./carnet.md) ·
  [Le menu sous le hub et le bandeau](./etages-du-hub.md) · [Les pages en plein écran](./pages-en-plein-ecran.md) ·
  [Navigation](./navigation.md) · [Mes manettes](./mes-manettes.md)
- Pourquoi des pages plutôt que deux étages :
  [décision 0043](../decisions/0043-magasin-et-carnet-en-pages.md).
- Pourquoi le fond animé net plutôt qu'un voile par page :
  [décision 0046](../decisions/0046-pages-sur-le-fond-anime-sans-voile.md) ; pourquoi il y passe en « Nuit » :
  [décision 0064](../decisions/0064-fond-nuit-derriere-les-pages.md).
- Pourquoi des lignes à attraper et « Tout voir » dans le Magasin :
  [décision 0057](../decisions/0057-magasin-lignes-et-tout-voir.md).
