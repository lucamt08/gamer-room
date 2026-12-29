# Plein écran sans bordure

**Mots-clés :** borderless, plein écran fenêtré, fullscreen, bordure, barre de titre, Win32, koffi, HWND,
SetWindowPos, jeu figé, plein écran exclusif, remettre en plein écran, option par jeu, jeu qui ne répond pas, résolution
bizarre, 640 × 480

**Fichiers :**
[windowManager.ts](../../src/main/windowManager.ts) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[GameSettings.tsx](../../src/renderer/src/panels/GameSettings.tsx) (l'interrupteur d'un jeu) ·
[GameEditor.tsx](../../src/renderer/src/components/GameEditor.tsx) (le même, dans les DA de test)

## En une phrase

La fonction clé de Gamer Room : quand la fenêtre du jeu est trouvée, on demande à Windows d'enlever sa bordure et sa
barre de titre et de l'étirer sur **tout** l'écran. Le jeu a l'air en plein écran, tout en restant une fenêtre.

## Pourquoi « sans bordure » et pas le vrai plein écran ?

| | Plein écran **exclusif** | Plein écran **sans bordure** |
| --- | --- | --- |
| Qui contrôle l'écran | Le jeu, tout seul | Windows, comme pour toute fenêtre |
| Passer à une autre fenêtre | Écran noir, clignotement | Instantané |
| Menu en jeu de Gamer Room par-dessus | Le jeu doit d'abord **rendre l'écran** | ✅ Tout de suite |

Le menu en jeu et le rideau sont faits pour le plein écran sans bordure. Quand un jeu prend quand même l'écran pour lui, Gamer
Room s'adapte :
[Les jeux qui tiennent l'écran](./bouton-xbox-ps-et-menu-en-jeu.md#les-jeux-qui-tiennent-l-ecran-a-eux-tout-seuls-gamescreen-ts).

## Comment ça marche

Tout le code qui parle à Windows est dans [windowManager.ts](../../src/main/windowManager.ts). Il utilise
**koffi** pour appeler les fonctions de `user32.dll` (les fenêtres) depuis JavaScript
(voir [koffi dans le glossaire](../glossaire.md#koffi-ffi)).

`makeBorderlessFullscreen(hwnd)` fait 4 étapes :

1. **Restaurer** la fenêtre si elle est réduite ou agrandie ;
2. **Retirer** la bordure, la barre de titre et les boutons (en changeant le « style » de la fenêtre) ;
3. **Redimensionner** à la taille complète de l'écran où elle se trouve, barre des tâches comprise ;
4. la mettre **au premier plan**.

::: tip Dans un autre fil
Changer la taille de la fenêtre d'un autre programme oblige Windows à **attendre sa réponse**. Un jeu occupé à
charger (Resident Evil Requiem : 3-4 s) ne répond pas : Gamer Room restait figé (manette plus lue, étagère visible).
Ces étapes se font donc dans un autre fil (`.async` de koffi). Pendant ce temps, l'écran de chargement reste
devant (15 s maximum).
:::

::: warning Demander seulement à un jeu qui répond
Une demande faite à un jeu occupé n'est pas perdue : elle **attend** chez lui, et tombe plus tard, au pire moment. Baldur's
Gate 3 avait pris l'écran tout seul en chargeant ; l'ordre, arrivé 10 secondes après, l'en a fait sortir à moitié, et tout
l'écran de Windows a fini en 640 × 480 (27/12/2026). Gamer Room demande donc d'abord « tu réponds ? » (`untilItListens`), puis
regarde si c'est encore utile : le jeu qui remplit déjà son écran, à sa façon ou à la nôtre, est laissé tranquille
(`fillsItsScreen`).
:::

### Après le lancement

- Le jeu continue d'être surveillé 5 s : s'il remet sa bordure, on recommence. Jamais pendant qu'il n'est pas devant (réduit,
  menu ouvert, joueur dans un autre programme : `isGameAside`) : il est peut-être en train de ranger sa fenêtre.
- Pour les jeux qui se redimensionnent plus tard, le [menu en jeu](./menu-en-jeu.md) sait les remettre à la bonne taille :
  **« Plein écran »** dans « Le volet » (« Remettre en plein écran » dans les DA de test).

### Laisser le jeu poser sa fenêtre d'abord

Beaucoup de jeux ouvrent une fenêtre **provisoire** (petite, avec un bord), puis passent **eux-mêmes** en plein
écran une ou deux secondes après. Gamer Room ne touche donc à la fenêtre d'un jeu qu'une fois qu'elle n'a **plus
bougé** (place, taille, style) depuis 2,5 s (`WINDOW_SETTLE_MS`, [gameLauncher.ts](../../src/main/gameLauncher.ts) ;
12 s au plus pour une fenêtre qui bouge sans arrêt). Pendant ce temps, l'écran de chargement reste devant.

- Le jeu s'est mis en plein écran tout seul : il n'y a rien à faire, Gamer Room ne lui change rien.
- Il est resté dans sa fenêtre : le plein écran sans bordure est appliqué, comme avant.

::: warning Pourquoi (Metro 2033 Redux)
Avant, le style de la fenêtre était changé dès son arrivée, en plein pendant que le jeu préparait son propre plein
écran. Metro 2033 Redux plantait 10 à 20 secondes plus tard, à **chaque** lancement (erreur de `metro.exe` dans
le journal de Windows), alors qu'il tournait bien lancé depuis Epic. Essai fait : l'option « Plein écran » de ce jeu
éteinte, plus de plantage. Et le joueur voyait la fenêtre provisoire grandir, avec un bord blanc en haut.
:::

## Pièges et choses à savoir

- **Ça dépend des jeux** : plein écran exclusif, anti-triche, jeux qui se redimensionnent eux-mêmes… Chaque jeu
  a son interrupteur **« Plein écran »**, dans ses [réglages](./gerer-la-bibliotheque.md) : à éteindre si ça se passe mal.
- **koffi 3** : un `HWND` (le numéro d'une fenêtre) est un `bigint` (ex. `103483298n`), et un pointeur nul vaut `null`.
- [windowManager.ts](../../src/main/windowManager.ts) **n'importe rien d'Electron** : on peut le tester avec Node seul.
  Tout nouveau code Win32 va dans ce fichier.

## Pour aller plus loin

- [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md)
