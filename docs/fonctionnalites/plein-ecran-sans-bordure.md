# Plein écran sans bordure

**Mots-clés :** borderless, plein écran fenêtré, fullscreen, bordure, barre de titre, Win32, koffi, HWND,
SetWindowPos, jeu figé, plein écran exclusif, remettre en plein écran, option par jeu

**Fichiers :**
[windowManager.ts](../../src/main/windowManager.ts) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[GameEditor.tsx](../../src/renderer/src/components/GameEditor.tsx)

## En une phrase

La fonction clé de Gamer Room : quand la fenêtre du jeu est trouvée, on demande à Windows d'enlever sa bordure et sa
barre de titre et de l'étirer sur **tout** l'écran. Le jeu a l'air en plein écran, tout en restant une fenêtre.

## Pourquoi « sans bordure » et pas le vrai plein écran ?

| | Plein écran **exclusif** | Plein écran **sans bordure** |
| --- | --- | --- |
| Qui contrôle l'écran | Le jeu, tout seul | Windows, comme pour toute fenêtre |
| Passer à une autre fenêtre | Écran noir, clignotement | Instantané |
| Menu en jeu de Gamer Room par-dessus | ❌ Impossible | ✅ Possible |

Le menu en jeu et le rideau n'ont de sens qu'avec le plein écran sans bordure.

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

### Après le lancement

- Le jeu continue d'être surveillé 5 s : s'il remet sa bordure, on recommence.
- Le menu en jeu a un bouton **« Remettre en plein écran »** pour les jeux qui se redimensionnent plus tard.

## Pièges et choses à savoir

- **Ça dépend des jeux** : plein écran exclusif, anti-triche, jeux qui se redimensionnent eux-mêmes… Chaque jeu
  a une option **« plein écran forcé »** dans « Modifier », à décocher si ça se passe mal.
- **koffi 3** : un `HWND` (le numéro d'une fenêtre) est un `bigint` (ex. `103483298n`), et un pointeur nul vaut `null`.
- [windowManager.ts](../../src/main/windowManager.ts) **n'importe rien d'Electron** : on peut le tester avec Node seul.
  Tout nouveau code Win32 va dans ce fichier.

## Pour aller plus loin

- [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md)
