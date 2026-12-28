# 0032. Des étages sous le carrousel au lieu du menu rapide en liste

- **Date :** 16/12/2026
- **Statut :** Acceptée · complétée par [0035](./0035-hub-en-croix.md) (bandeau en haut, tiroirs ; plus d'étages Raccourcis ni Paramètres)
  et par [0068](./0068-menu-sous-le-carrousel-en-lignes.md) (des lignes toutes différentes à la place des tuiles)
- **Qui :** Luca, Isaac

## Contexte

Dans la DA principale (l'étagère en carrousel), tout ce qui n'était pas un jeu passait par le **menu rapide**
([0018](./0018-menu-rapide-a-la-manette.md), [0019](./0019-menu-unique-a-la-souris.md)) : une liste de lignes qui
s'ouvrait sur la gauche. Ça marchait, mais ça faisait « pauvre » : une simple liste, sans images, sans rien de neuf
dessus, et à la manette le haut et le bas du stick ne faisaient rien sur le carrousel.

Isaac voulait un hub qui se développe en hauteur et en largeur, avec de la profondeur, « qui fait vraiment menu
console » : un coup de stick vers le bas qui fait remonter le carrousel et montre d'autres menus, avec de belles
icônes.

## Décision

Sous le carrousel, des **étages** : des rangées de tuiles empilées (Raccourcis, Nouveautés, Bibliothèques,
Musique et vocal, Paramètres, et « Jeu en cours » pendant une partie). Bas / haut changent d'étage, gauche / droite
de tuile. Le carrousel remonte en petit en haut de l'écran ; l'étage du dessous se devine. Le menu rapide est
retiré : le bouton Menu ☰ (manette) et « ☰ Menu » (barre du haut) mènent aux Raccourcis.

Le contenu des étages est celui des **sections de la Nouvelle DA** (`home/sections.ts`) : une seule liste pour les
deux accueils.

Complément (16/12/2026, retours d'Isaac) :
- un étage du **jeu choisi** (sa fiche, Modifier, Jaquette). Le bouton View, retiré un moment parce qu'on croyait
  qu'il lançait des jeux, a été remis : c'était A sur le carrousel le problème (fiche
  [0033](./0033-confirmer-avant-de-lancer.md)) ;
- des tuiles **rondes, en éventail de jaquettes ou en carte avec image**, plus de grands carrés vides ;
- beaucoup plus de **mouvement** : cartes du carrousel qui se replient et se redéploient, rangées en tambour, courbes
  « ressort ».

## Alternatives écartées

- **Garder le menu rapide et le rendre plus joli** (icônes plus grandes, animations) : ça reste une liste à part,
  ouverte par-dessus le hub ; le stick vers le bas ne ferait toujours rien.
- **Reprendre tel quel l'accueil de la Nouvelle DA** (une rangée de jaquettes plates et des onglets LB / RB) : on
  perdait l'étagère en 3D, qui est l'identité de la DA principale, et LB / RB servent déjà aux bibliothèques.
- **Faire bouger la lave avec le carrousel** (le fond « défile » vers le haut) : déjà essayé pour l'étagère,
  refusé (mal à la tête). Seul le carrousel bouge.
- **Des tuiles en verre flouté** (`backdrop-filter`) : trop cher pour la carte graphique avec une vingtaine de
  tuiles qui bougent par-dessus la lave. Verre teinté sans flou, et un voile sous les rangées.

## Conséquences

- ✅ Tout est à un geste du carrousel, avec des nouvelles dessus (jeux gratuits, amis en ligne).
- ✅ Une tuile ajoutée dans `sections.ts` apparaît dans les deux accueils.
- ✅ Le haut et le bas de la manette ont enfin un rôle sur le carrousel.
- ⚠️ Au clavier, `↓` va d'abord sur les boutons sous le jeu, puis dans les étages (deux appuis). (Plus depuis le
  22/12/2026 : un seul appui, [0055](./0055-boutons-sans-boite.md).)
- ⚠️ Remplace 0018 et 0019 pour le menu rapide (les icônes de boutons et la légende de 0018 restent).

## Liens

- Fichiers concernés : `src/renderer/src/floors/` (`floorList.ts`, `HubFloors.tsx`, `FloorIcon.tsx`, `floors.css`),
  `App.tsx`, `TopBar.tsx`, `Shelf.tsx`, `shelf3d/ShelfScene.ts`
- Page de la doc : [Les étages du hub](../fonctionnalites/etages-du-hub.md)
