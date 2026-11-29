# Filets de sécurité

**Mots-clés :** plantage, crash, interface figée, écran blanc, rechargement, fermeture forcée, Ctrl+Alt+F4,
fichier corrompu, écriture atomique, barre des tâches disparue, sécurité Electron, contextIsolation, sandbox,
appli figée, processus principal occupé

**Fichiers :**
[rendererWatch.ts](../../src/main/rendererWatch.ts) ·
[shortcuts.ts](../../src/main/shortcuts.ts) ·
[jsonStore.ts](../../src/main/jsonStore.ts) ·
[taskbar.ts](../../src/main/taskbar.ts) ·
[hub.ts](../../src/main/hub.ts) ·
[preload/index.ts](../../src/preload/index.ts) ·
[registry.ts](../../src/main/pcGames/registry.ts)

## En une phrase

Tout ce que Gamer Room prévoit pour que rien de grave n'arrive quand quelque chose se passe mal : une interface qui
plante, un jeu figé, une coupure de courant pendant une sauvegarde, une faille de sécurité.

## Les filets, un par un

| Problème | Filet | Fichier |
| --- | --- | --- |
| L'interface d'une fenêtre plante (manque de mémoire…) et reste figée sur sa dernière image | Le plantage est noté dans les logs et l'interface est **rechargée** automatiquement | [rendererWatch.ts](../../src/main/rendererWatch.ts) |
| Un jeu est figé et ne répond plus | Raccourci global **`Ctrl+Alt+F4`** : fermeture forcée du jeu en cours | [shortcuts.ts](../../src/main/shortcuts.ts) |
| Plantage ou coupure de courant pendant l'écriture de `library.json` | Écriture **atomique** : fichier temporaire, puis renommage. L'ancien fichier reste intact | [jsonStore.ts](../../src/main/jsonStore.ts) |
| Fichier JSON illisible | On repart des valeurs par défaut au lieu de planter | [jsonStore.ts](../../src/main/jsonStore.ts) |
| Gamer Room plante avec la barre des tâches cachée | Elle est remontrée au démarrage suivant et à chaque fermeture, même sur une erreur | [taskbar.ts](../../src/main/taskbar.ts) |
| Un lancement bloqué par une fenêtre invisible | 6 s sans signe de vie → « Afficher le launcher » | Voir [Quand le lancement attend le joueur](./lancement-bloque.md) |
| Le jeu ne répond pas au plein écran | Fait dans un autre fil : Gamer Room ne se fige pas | Voir [Plein écran sans bordure](./plein-ecran-sans-bordure.md) |
| Gamer Room plante pendant une partie | Le jeu est lancé « détaché » : il continue de tourner | [gameLauncher.ts](../../src/main/gameLauncher.ts) |

## La sécurité d'Electron

Trois réglages, sur **toutes** les fenêtres, à ne jamais changer :

- `contextIsolation: true` : le code de l'interface et celui du pont (preload) sont séparés ;
- `nodeIntegration: false` : l'interface n'a pas accès à Node.js (donc ni aux fichiers, ni aux programmes) ;
- `sandbox: true` : l'interface tourne dans un « bac à sable », comme une page web.

L'interface ne peut faire que les demandes listées dans [preload/index.ts](../../src/preload/index.ts)
(`window.api.xxx()`). On n'expose **jamais** `ipcRenderer` ou Node directement. Et l'interface n'envoie jamais de
chemins de fichiers, seulement des identifiants : le processus principal retrouve lui-même les chemins.

## La règle « processus principal = souris et clavier »

Le processus principal gère aussi la souris et le clavier de l'interface. **Tant qu'il est occupé, l'interface ne
reçoit plus rien** (« ça coupe puis ça reprend »).

Dans tout ce qui tourne en boucle (suivis toutes les 5-10 s), jamais de commande **bloquante** (`execFileSync`,
`reg query … /s` sur un gros arbre) : utiliser les versions `…Async` de [registry.ts](../../src/main/pcGames/registry.ts).

## Pour aller plus loin

- [Vue d'ensemble](../vue-d-ensemble.md) · [Le hub et la barre des tâches](./hub-et-barre-des-taches.md)
