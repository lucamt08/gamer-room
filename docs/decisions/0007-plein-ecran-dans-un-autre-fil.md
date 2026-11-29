# 0007. Le plein écran forcé se fait dans un autre fil

- **Date :** 28/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Pour passer un jeu en plein écran sans bordure, Gamer Room change le style et la taille de sa fenêtre. Windows doit
alors envoyer des messages au jeu et **attendre sa réponse**. Resident Evil Requiem, occupé à charger, ne répond pas
pendant 3-4 secondes : pendant ce temps, Gamer Room entier était figé (hub pas caché, étagère visible, manette plus lue).

## Décision

Les appels Windows qui attendent la réponse du jeu se font dans **un autre fil** (le `.async` de koffi). Gamer Room
continue de tourner pendant l'attente. L'écran de chargement reste devant tant que le jeu n'a pas répondu (15 s
maximum), pour qu'on ne voie pas le jeu dans sa petite fenêtre.

## Alternatives écartées

- **Attendre que le jeu ait fini de charger** avant de le passer en plein écran : impossible de savoir quand.
- **Appels sans attendre la réponse** (`SWP_ASYNCWINDOWPOS`…) : on ne sait plus si le plein écran a réussi.

## Conséquences

- ✅ Gamer Room ne se fige plus, même avec un jeu lent.
- ⚠️ Un seul passage à la fois par fenêtre : un 2e appel pendant que le 1er attend reçoit la même promesse.

## Liens

- Fichiers : `src/main/windowManager.ts` (`makeBorderlessFullscreen`), `src/main/gameLauncher.ts`
- Page : [Plein écran sans bordure](../fonctionnalites/plein-ecran-sans-bordure.md)
