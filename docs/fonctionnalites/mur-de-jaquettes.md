# Mur de jaquettes (vue d'ensemble)

> **Branche `accueil-en-sections` :** cet écran est remplacé par [l'accueil](./accueil.md) (jaquettes plates,
> sections, page « Tous les jeux »). Cette page décrit l'ancienne version.

**Mots-clés :** vue d'ensemble, grille, grid, dézoomer, zoomer, toutes les jaquettes, lettres A à Z, alphabet,
colonne des lettres, aller à une lettre, LT, RT, touche Z, Ctrl + molette, stick droit

**Fichiers :**
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[GridLetters.tsx](../../src/renderer/src/components/GridLetters.tsx) ·
[Shelf.tsx](../../src/renderer/src/components/Shelf.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[useGamepad.ts](../../src/renderer/src/input/useGamepad.ts) ·
[useKeyboard.ts](../../src/renderer/src/input/useKeyboard.ts) ·
[actions.ts](../../src/renderer/src/input/actions.ts)

## En une phrase

Le mur de jaquettes **dézoome** l'étagère : les mêmes boîtes quittent le carrousel et se rangent en **grille**, de
face et plus petites, pour voir beaucoup de jeux d'un coup. Une colonne de lettres à droite permet de sauter de A à Z.

## Ce que voit le joueur

| Pour… | Clavier / souris | Manette |
| --- | --- | --- |
| Ouvrir le mur | `Z`, `Ctrl` + molette vers soi, ou le bouton « ▦ Vue d'ensemble » | — (voir dessous) |
| Revenir au carrousel | `Z`, `Ctrl` + molette, `Entrée`, `Échap`, ou un clic sur une boîte | A, B |
| Se déplacer dans la grille | Flèches | Croix / stick gauche |
| Aller à une lettre | Taper la lettre (un chiffre = `#`), ou cliquer dans la colonne | Stick droit haut / bas |
| Faire défiler la grille | Molette | — |
| Détails du jeu choisi | — (`I` va à la lettre I) | View / Share |

- **Les gâchettes n'ouvrent plus le mur** (19/12/2026) : dans la DA principale, LT et RT changent de
  [page](./pages-du-hub.md) (Carnet, Magasin). À la manette, on peut remettre le mur sur un bouton dans
  [Mes manettes](./mes-manettes.md) (« Vue d'ensemble »).
- Le passage carrousel ↔ mur est **animé** : les boîtes glissent vers leur place (un peu plus d'une demi-seconde).
- Le mur s'ouvre directement sur la rangée du jeu choisi. Revenir au carrousel garde ce jeu au centre.
- Les lettres sans aucun jeu sont grisées.

## Comment ça marche

### Les mêmes boîtes, deux dispositions ([ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts))

Il n'y a **pas** de deuxième scène : ce sont exactement les mêmes boîtes 3D (de simples cartes depuis la
nouvelle DA, voir [L'étagère 3D](./etagere-3d.md)).

- Un nombre `zoom` glisse de **0** (carrousel) à **1** (mur), avec une animation (`setGridMode`).
- À chaque image, chaque boîte calcule sa place dans le carrousel **et** sa place dans la grille, puis prend un
  mélange des deux selon `zoom`. C'est ce qui donne l'effet de boîtes qui « s'envolent » vers la grille.
- Dans le mur, les boîtes font **la moitié** de leur taille ; celle choisie est un peu agrandie, sans voile, avec
  la même lueur que dans le carrousel.
- Seules les rangées visibles sont dessinées (performances).

### L'ordre des jeux

- Dans une bibliothèque **sans ordre particulier** (« Tous les jeux », « Steam »…), le mur range les jeux **de A à Z**
  (`setGridOrder`), avec la colonne des lettres ([GridLetters.tsx](../../src/renderer/src/components/GridLetters.tsx)).
- Dans une bibliothèque **rangée** (« Joués récemment », « Les plus joués »… : `keepOrder` dans
  [libraries.ts](../../src/shared/libraries.ts)), le mur garde cet ordre, et il n'y a **pas** de colonne des lettres.
- La lettre d'un jeu est la 1re lettre de son nom **sans accent** (« Émile » → E). Chiffres et symboles → `#`.

### Les nouvelles commandes de la manette ([useGamepad.ts](../../src/renderer/src/input/useGamepad.ts))

- **LT / RT** sont des **gâchettes progressives** (de 0 à 1). Chromium les dit « enfoncées » dès 12 % environ : une
  gâchette à moitié appuyée tremblait autour de ce seuil et comptait comme des dizaines d'appuis. Gamer Room demande
  donc **60 %** pour un appui, et attend qu'elle redescende sous **30 %** pour la relâcher. (Écrit pour le mur ;
  les gâchettes servent maintenant aux pages du hub, avec la même règle.)
- **Stick droit** haut / bas : lettre précédente / suivante. Seulement en disposition « standard » : sur d'autres
  manettes, ces axes peuvent être les gâchettes.
- Le stick droit se répète quand on le maintient, comme les directions.

## Pièges et choses à savoir

- Au clavier, dans le mur, **toutes les lettres** (sauf `Z`) servent à aller à une lettre : `E`, `C`, `P`, `A`, `I`…
  ne font plus Modifier, Jaquette, Paramètres, Ajouter, Détails tant que le mur est ouvert (dans une bibliothèque sans
  colonne des lettres, elles ne font rien). Hors du mur, une lettre sans rôle garde son effet normal.
- Le nombre de colonnes dépend de la taille de l'écran : haut / bas dans la grille sautent d'une rangée entière
  (`gridColumns`). « Haut » sur la première rangée allume le bandeau du haut (Rechercher, Amis, Son…), au clavier
  comme à la manette (voir [Le menu sous le carrousel et le bandeau](./etages-du-hub.md) ; [Navigation](./navigation.md)).
- **Le carrousel caché ne doit pas « défiler » pendant le mur.** Bug vu sur un écran large (13 colonnes) : en
  tournant vite la molette dans le mur, les boîtes se tassaient en UNE colonne, puis tout disparaissait (sélection
  sur le dernier jeu, plus aucune boîte). Pourquoi : chaque cran saute une rangée (13 jeux), et `setSelected` prenait
  ça pour un défilement très rapide (`stepRate` énorme). Le ressort du carrousel devenait si raide que son calcul
  par petits pas de 2 ms « explosait » : la position devenait un nombre invalide (`NaN`), et une boîte à une position
  invalide n'est pas dessinée. Correction : dans le mur, le carrousel se place directement sur le jeu choisi (pas de
  rythme mesuré), la raideur du ressort est plafonnée (`MAX_SPRING_SPEED`), et une position invalide est remise sur
  le jeu au lieu de tout faire disparaître.

## Pour aller plus loin

- [Bibliothèques](./bibliotheques.md) · [L'étagère 3D](./etagere-3d.md) · [Navigation](./navigation.md)
