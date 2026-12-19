# 0043. Le Magasin et le Carnet deviennent des pages en plein écran, aux gâchettes

- **Date :** 19/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Le hub de la DA principale est une croix ([décision 0035](./0035-hub-en-croix.md)) : le carrousel au milieu, un
bandeau en haut, des étages en bas. Le **Magasin** et le **Carnet de jeux** étaient deux étages parmi d'autres, tout
en bas : il fallait plusieurs coups de stick pour les atteindre, et on n'y voyait que quelques tuiles, en petit, sous
le carrousel. Pour le reste, ils ouvraient une fenêtre.

Isaac voulait les **mettre en valeur** : les sortir du menu vertical, et développer l'horizontal, avec les gâchettes.
Les gâchettes servaient jusque-là à ouvrir et fermer le mur de jaquettes (« zoom / dézoom »).

## Décision

Le hub a **trois pages côte à côte** : Carnet ← Jeux → Magasin. **LT** glisse vers la gauche, **RT** vers la droite
(au clavier `Ctrl+←` / `Ctrl+→`, à la souris les onglets de la barre du haut). Le Magasin et le Carnet ont chacun une
vraie page en plein écran, dessinée pour ça, et n'ont plus d'étage.

Les gâchettes **ne servent plus au mur de jaquettes** (Isaac : « pour l'instant »). Il reste la touche `Z`, `Ctrl` +
molette et le bouton « Vue d'ensemble » ; on peut le remettre sur un bouton dans « Mes manettes ».

## Alternatives écartées

- **Garder deux étages, en les remontant dans la liste** : toujours en petit sous le carrousel, toujours une fenêtre
  pour voir le vrai contenu. Ce n'est pas « mettre en valeur ».
- **LB / RB pour changer de page** : ils changent déjà de bibliothèque, et c'est l'habitude de tout le hub.
- **Faire le tour** (RT sur le Magasin ramène au Carnet) : avec trois pages, on ne sait plus où l'on est. Au bout,
  la gâchette ne fait rien, avec un petit son de refus.
- **Faire glisser le fond animé avec les pages** : bouger la lave avec l'étagère a déjà été essayé pour les étages et
  refusé (ça donnait mal à la tête). Le fond reste en place, les pages glissent devant.

## Conséquences

- ✅ Le Magasin et le Carnet sont à **une gâchette** du carrousel, en plein écran.
- ✅ Les étages sont plus courts : Ce jeu, Nouveautés, Bibliothèques, Musique.
- ⚠️ À la manette, le mur de jaquettes n'a plus de bouton par défaut.
- ⚠️ Les pages n'existent que dans la DA principale. Les autres DA gardent les fenêtres : deux habillages pour un
  même contenu. Pour ne rien écrire deux fois, ce qui s'y passe est rangé dans des morceaux communs (`useShop.ts`,
  `shopSheetNav.ts`, `useCarnetBook.ts`, `CarnetSheets.tsx`). **Tout changement se vérifie dans les deux habillages.**
- ⚠️ `pages.css` recopie les listes de transitions du carrousel, des onglets et du nom du jeu : à tenir à jour.

## Liens

- Fichiers concernés : `src/renderer/src/pages/`, `src/renderer/src/App.tsx`, `src/renderer/src/input/padRemap.ts`,
  `src/renderer/src/floors/floorList.ts`
- Page de la doc : [Les pages du hub](../fonctionnalites/pages-du-hub.md)
