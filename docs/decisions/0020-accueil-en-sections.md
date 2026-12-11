# 0020. Un accueil en sections plutôt qu'un menu et des fenêtres

- **Date :** 05/12/2026
- **Statut :** Proposée (branche `accueil-en-sections`)
- **Qui :** Isaac

## Contexte

À la manette, tout ce qui n'était pas un jeu passait par le menu rapide (bouton Menu ☰), qui ouvrait une fenêtre :
Nouveautés, Musique, Paramètres, Jeux de ce PC… Plusieurs « pages de menu » à ouvrir et refermer. Isaac voulait un
écran qu'on parcourt d'un bout à l'autre, comme l'accueil d'une console, montré dans une vidéo d'exemple.

## Décision

Un seul écran : la rangée « Jeux récents » (jaquettes plates, grande image du jeu en fond) en haut, et dessous des
sections qu'on change avec LB / RB, chacune avec sa rangée de tuiles. Une page « Tous les jeux » (grille, onglets des
bibliothèques, recherche, tri, filtre) remplace le mur de jaquettes. La fiche d'un jeu devient une carte au milieu
de l'écran. On reprend la vidéo au plus près (fond dégradé sans lave, mêmes places et tailles), avec les couleurs de la
palette et nos propres icônes.

C'est une **DA de test** : elle vit à côté de l'ancienne (`AppConsole.tsx` à côté d'`App.tsx`), et un réglage
(Paramètres → Apparence → Style du hub) passe de l'une à l'autre. L'original reste le réglage de départ.

## Alternatives écartées

- **Garder l'étagère 3D en haut de l'accueil** : proposé, mais Isaac voulait des jaquettes plates comme dans la vidéo
  (plus lisibles à côté de la grande image du jeu).
- **Remplacer l'ancienne DA directement** : Isaac veut pouvoir comparer et revenir à l'original, d'où le réglage.
- **Garder la lampe à lave derrière la grande image** : quand l'accueil reculait (fenêtre ouverte), on voyait la lave
  tout autour de l'image ; la vidéo a un fond calme.
- **Garder le menu rapide et y ajouter des choses** : c'est justement les « pages de menu » qu'on voulait éviter.

## Conséquences

- ✅ Tout est à un geste de la rangée de jeux ; les Nouveautés se voient sans rien ouvrir.
- ✅ Les fenêtres existantes sont gardées : une tuile ouvre la bonne fenêtre, directement au bon endroit.
- ⚠️ Plus d'envol de la boîte 3D au lancement (l'interface s'efface en fondu, comme avant).
- ⚠️ Deux hubs à entretenir tant que la nouvelle DA est en test : une correction dans `App.tsx` peut devoir être refaite dans `AppConsole.tsx`.

## Liens

- Fichiers concernés : `src/renderer/src/home/`, `src/renderer/src/AppConsole.tsx`, `src/renderer/src/main.tsx`, `src/main/gameArt.ts`
- Page de la doc : [L'accueil](../fonctionnalites/accueil.md)
