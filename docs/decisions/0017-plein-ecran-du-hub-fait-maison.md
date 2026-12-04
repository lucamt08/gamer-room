# 0017. Le plein écran du hub est « fait maison », pas celui d'Electron

- **Date :** 04/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Au clic sur « Installer », un **petit flash noir** traversait tout l'écran, avec un à-coup, comme si on quittait
Gamer Room une milliseconde. En mesurant (journal), on a vu que le hub changeait de taille à ce moment-là :
quand la fenêtre de Steam prend la main, Chromium (le moteur d'Electron) raccourcit d'**1 pixel** une fenêtre en
plein écran, si la barre des tâches de Windows est en masquage automatique. `keepHubFullSize` lui redonnait sa
taille 4 ms plus tard. Chaque changement de taille d'une fenêtre qui couvre tout l'écran = une image noire.

## Décision

Le hub n'utilise plus le plein écran d'Electron (`setFullScreen`). En plein écran, Gamer Room retire lui-même les
bords de sa fenêtre (barre de titre, bordure) et lui donne exactement la taille de son écran (`setHubFullscreen`
dans `hub.ts`, `makeOwnWindowBorderless` dans `windowManager.ts`). Il retient ses bords et sa place d'avant pour
la remettre en fenêtre.

Testé à part, avec un Bloc-notes qui prend la main : la fenêtre en plein écran d'Electron passe à 1439 pixels de
haut, la fenêtre sans bords à la taille de l'écran ne bouge pas.

## Alternatives écartées

- **Corriger la taille juste après** (`keepHubFullSize`, ce qui se faisait) : deux changements de taille au lieu
  d'un, d'où le flash.
- **Ne pas corriger pendant le panneau** (essayé) : il restait un changement de taille, et le flash avec.
- **Annuler la demande de Windows avant qu'elle soit faite** (`WM_WINDOWPOSCHANGING` avec `hookWindowMessage`) :
  lire la mémoire du message faisait planter Gamer Room net (et la barre des tâches restait cachée). Testé à part,
  même avec une copie sûre de la mémoire, ce n'est pas fiable avec Electron.
- **Retirer « toujours au-dessus » à la barre des tâches cachée** (idée : Chromium ne vérifierait que celle-là) :
  testé, le hub rétrécissait quand même.

## Conséquences

- ✅ Plus de flash ni d'à-coup quand un autre programme prend la main (Steam, Epic, un launcher…).
- ✅ Plus de « bande d'1 pixel » en bas de l'écran.
- ⚠️ `isFullScreen()` d'Electron répond toujours « non » pour le hub : utiliser `isHubFullscreen` et
  `setHubFullscreen`. Ne jamais remettre `setFullScreen` sur le hub.
- ⚠️ Plus d'événement `enter-full-screen` : le passage en plein écran se fait d'un coup, avant l'affichage.

## Liens

- Fichiers concernés : `src/main/hub.ts`, `src/main/windowManager.ts`, `src/main/ipc.ts`
- Page de la doc : [Le hub et la barre des tâches](../fonctionnalites/hub-et-barre-des-taches.md)
