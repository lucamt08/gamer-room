# 0071. Une mise à jour est proposée avant de jouer, jamais imposée

- **Date :** 25/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac (avec Claude)

## Contexte

Isaac lance un jeu, et l'écran de chargement lui annonce que Steam doit d'abord installer une mise à jour. Trois choses
n'allaient pas :

- rien ne l'avait **prévenu** avant de cliquer ;
- on ne lui avait pas **demandé** s'il voulait la faire maintenant ;
- à la manette, il ne pouvait pas **revenir au hub** en la laissant se faire : il a dû prendre la souris.

Il aurait aussi voulu la **mettre en pause** depuis Gamer Room.

## Décision

1. **C'est dit avant.** Sous le jeu : « Mise à jour à faire (1,2 Go) ».
2. **C'est proposé.** « Jouer » ouvre une carte : la mettre à jour puis jouer, jouer sans attendre quand c'est possible, ou plus
   tard. Une fois en route, elle se met en pause de là.
3. **B ramène au hub**, et la mise à jour continue. Une notification dit quand le jeu est prêt.
4. Pour la mettre en route ou en pause, Gamer Room **appuie sur le bouton de Steam** à la place du joueur, derrière lui, puis
   vérifie dans le journal de Steam que c'est fait. Sinon, il montre la vraie page.

## Alternatives écartées

- **La laisser se faire sans rien dire** (comme avant) : le joueur croit lancer son jeu, et attend.
- **Le dire seulement sur l'écran de chargement** : trop tard, il a déjà cliqué.
- **La montrer avec les téléchargements** : Steam garde souvent une dizaine de jeux « à mettre à jour » pour plus tard. Le hub se
  remplissait de jauges vides.
- **Un lien `steam://`** pour la lancer ou la mettre en pause : Steam n'en a pas. Seul le bouton de la page du jeu le fait.
- **Toujours montrer la page de Steam** : une fenêtre de plus, à la souris, pour un simple bouton. Elle reste là en secours.

## Conséquences

- ✅ Le joueur sait avant de cliquer, et c'est lui qui décide.
- ✅ Rien n'est figé : on peut revenir au hub, ou lancer un autre jeu pendant ce temps.
- ⚠️ Ça ne marche **que pour Steam**. Les autres magasins ne se laissent pas commander : leur fenêtre s'ouvre.
- ⚠️ Gamer Room reconnaît le bouton à ses mots, dans toutes les langues de Steam. Un mot changé par Steam ? Il ne trouve plus le
  bouton, et la vraie page s'ouvre. Il n'appuie jamais au hasard.
- ⚠️ Le magasin lancerait le jeu tout seul à la fin : la garde d'après annulation doit l'attendre, même des heures.

## Liens

- Fichiers concernés : `src/renderer/src/downloads/UpdateCard.tsx`, `src/renderer/src/downloads/useUpdateCard.ts`,
  `src/main/downloads/steamButton.ts`, `src/main/downloads/downloads.ts`, `src/main/gameLauncher.ts` (`updateBySteam`),
  `src/main/cancelGuard.ts`
- Page de la doc : [Installer un jeu et suivre les téléchargements](../fonctionnalites/installations.md#les-mises-a-jour)
