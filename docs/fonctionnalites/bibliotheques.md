# Bibliothèques (onglets au-dessus de l'étagère)

**Mots-clés :** onglets, filtres, catégories, collections, Tous les jeux, Joués récemment, Ajoutés récemment,
Les plus joués, Jamais lancés, Oubliés, Installés, Non installés, Petits jeux, Gros jeux, par launcher, LB, RB,
Tab, trier, ranger

**Fichiers :**
[libraries.ts](../../src/shared/libraries.ts) ·
[LibrarySettings.tsx](../../src/renderer/src/components/LibrarySettings.tsx) ·
[SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[settings.ts](../../src/main/settings.ts) ·
[duplicates.ts](../../src/shared/duplicates.ts) ·
[playtime.ts](../../src/shared/playtime.ts)

## En une phrase

Les bibliothèques sont des **étagères qui ne montrent qu'une partie des jeux** (« Joués récemment », « Steam »,
« Non installés »…). Elles se remplissent toutes seules à partir de ce que Gamer Room sait déjà sur chaque jeu.

## Ce que voit le joueur

- Des **onglets** sous la barre du haut : « Tous les jeux · Joués récemment · Installés · Steam… », avec le nombre
  de jeux de chacun.
- On change d'onglet avec **LB / RB** (L1 / R1) à la manette, **Tab / Maj+Tab** (ou Page↑ / Page↓) au clavier, ou un clic.
- **Paramètres → Bibliothèques** : cocher celles à afficher, et changer leur ordre avec les flèches ↑ ↓.
- La bibliothèque affichée est **retenue** d'une fois sur l'autre.
- Un onglet vide (ex. « Riot Games » sans aucun jeu Riot) n'est pas affiché.

## Les bibliothèques possibles

| Bibliothèque | Ce qu'elle montre | Ordre |
| --- | --- | --- |
| **Tous les jeux** | Toute la bibliothèque | Celui de l'étagère |
| **Joués récemment** | Les 20 derniers jeux lancés | Du plus récent au plus ancien |
| Ajoutés récemment | Ajoutés ces 30 derniers jours | Du plus récent au plus ancien |
| Les plus joués | Au moins 1 minute de jeu | Du plus joué au moins joué |
| Jamais lancés | Jamais lancés et sans temps de jeu | — |
| Oubliés | Déjà joués, mais pas depuis plus de 6 mois | Du plus récent au plus ancien |
| **Installés** | Installés sur ce PC | — |
| Non installés | Possédés dans un magasin, pas installés | — |
| Petits jeux / Gros jeux | Moins de 10 Go / plus de 100 Go (taille connue seulement) | — |
| **Steam, Epic Games, Battle.net, Riot Games, GOG, Sans launcher** | Les jeux de chaque origine | — |

En **gras** : celles cochées sur une nouvelle installation (`DEFAULT_LIBRARIES`).

## Comment ça marche

Tout est dans [libraries.ts](../../src/shared/libraries.ts) : la liste `LIBRARIES`, où chaque bibliothèque a un
identifiant (écrit dans `settings.json`), un nom, une description, et une fonction `build` qui choisit ses jeux.

### Les doublons : deux façons de faire

Un même jeu peut être présent plusieurs fois (Rocket League sur Steam **et** sur Epic, voir
[Gérer la bibliothèque](./gerer-la-bibliotheque.md)). Selon la bibliothèque, on ne s'y prend pas pareil :

| Sorte | Exemples | Comment |
| --- | --- | --- |
| **Par exemplaire** (`byCopy`) | Steam, Epic, Installés, Gros jeux | On garde les **exemplaires** qui correspondent, **puis** on regroupe les doublons. La bibliothèque « Epic Games » montre bien l'exemplaire Epic de Rocket League |
| **Par jeu** (`byGame`) | Joués récemment, Les plus joués, Oubliés | On regroupe **d'abord** les doublons, puis on regarde tous les exemplaires ensemble : joué sur Steam **ou** sur Epic = joué |

Le temps de jeu d'un jeu est celui de son exemplaire **le plus joué** : on n'additionne jamais (voir
[Temps de jeu](./temps-de-jeu.md)).

### Changer de bibliothèque ([App.tsx](../../src/renderer/src/App.tsx))

- `visibleLibraries()` donne les onglets à afficher : ceux cochés, dans l'ordre choisi, sans les vides.
  « Tous les jeux » reste toujours s'il n'y a plus rien.
- `showLibrary()` : en changeant d'onglet, on **reste sur le même jeu** s'il est dans la nouvelle bibliothèque, sinon
  on va au premier.
- `goToGame()` : un jeu qu'on vient d'ajouter est absent de « Joués récemment » ; on bascule alors sur la première
  bibliothèque qui le contient.

### Ajouter une bibliothèque

1. Une entrée dans `LIBRARIES` ([libraries.ts](../../src/shared/libraries.ts)) : `id`, `label`, `description`, et
   `build` avec `byCopy(...)` ou `byGame(...)`.
2. `keepOrder: true` si son ordre a un sens (date, temps de jeu) : le mur de jaquettes le gardera au lieu de ranger
   de A à Z.
3. Si elle doit être cochée par défaut : l'ajouter à `DEFAULT_LIBRARIES`.

## Pièges et choses à savoir

- **Les boutons ont changé** avec les bibliothèques : RB ouvrait le panneau de détails, c'est maintenant le bouton
  **View / Share**. Le bouton View ajoutait un `.exe`, ce qui ne servait à rien sans souris.
- « Joués récemment » utilise la date de dernière partie (`lastPlayedAt`). Elle est notée quand Gamer Room lance le
  jeu, quand le compteur de temps de jeu le voit tourner (Gamer Room ouvert, même près de l'horloge), et pour les jeux
  Steam, d'après Steam. Un jeu lancé pendant que Gamer Room est **complètement fermé** (hors Steam) n'y apparaît pas.
- « Petits jeux » / « Gros jeux » ignorent les jeux dont la taille n'est pas encore connue (calculée en arrière-plan,
  voir [Installations](./installations.md)).

## Pour aller plus loin

- [Mur de jaquettes](./mur-de-jaquettes.md) · [Navigation](./navigation.md) · [Paramètres](./parametres.md)
