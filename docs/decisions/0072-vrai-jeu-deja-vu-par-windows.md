# 0072. Le vrai jeu dès la première fois, si Windows l'a déjà vu tourner

- **Date :** 25/12/2026
- **Statut :** Acceptée (complète la fiche [0010](./0010-apprendre-le-vrai-jeu-plutot-que-deviner.md), qui reste valable)
- **Qui :** Isaac (avec Claude)

## Contexte

La première fois qu'on lance Baldur's Gate 3 depuis Gamer Room, le launcher de Larian s'ouvre : il faut y cliquer sur « Jouer ».
Ensuite, Gamer Room connaît le vrai `.exe` et saute le launcher. Isaac a demandé si on pouvait être sûr du bon fichier **dès la
première fois**, sans refaire l'erreur de Divinity: Original Sin 2, où une devinette avait lancé un installateur à la place du
jeu.

Baldur's Gate 3 est justement un cas où l'on ne peut pas deviner : il a **deux** `.exe` (`bg3.exe` et `bg3_dx11.exe`), au choix
du joueur dans son launcher.

## Décision

On ne devine toujours pas : on **demande à Windows**. Pour sa Game Bar, il garde la liste des jeux qu'il a vus tourner sur ce PC,
avec leur `.exe` et l'heure de la dernière partie. Si le jeu a déjà été joué, son vrai `.exe` est celui de sa dernière partie, et
Gamer Room le lance directement dès la première fois.

Sinon, rien ne change : premier lancement par le launcher, et Gamer Room apprend.

**Jamais si le jeu a un anti-triche** : c'est parfois son launcher qui le démarre. Gamer Room le cherche dans le dossier du jeu,
et dans le doute il répond « oui ».

## Alternatives écartées

- **Deviner d'après le nom ou la taille des fichiers** : c'est ce qui s'était trompé (fiche 0010).
- **Une liste des jeux et de leurs `.exe`**, à nous : elle ne serait jamais complète, et fausse à la première mise à jour (règle du
  projet : toujours une solution générale).
- **Prendre un des deux `.exe` au hasard** : le joueur a peut-être choisi l'autre exprès, parce que le premier plante chez lui.

## Conséquences

- ✅ Un jeu déjà joué sur ce PC part directement, même s'il n'a jamais été lancé depuis Gamer Room.
- ✅ Son dernier choix est respecté (DirectX 11 ou Vulkan, par exemple).
- ⚠️ Un jeu **jamais joué** sur ce PC passe encore une fois par son launcher.
- ⚠️ Windows abîme les accents dans cette liste, et le jeu a pu changer de disque : on compare à partir du nom du dossier, et on
  vérifie que le fichier existe.

## Liens

- Fichiers concernés : `src/main/pcGames/windowsGames.ts`, `src/main/pcGames/antiCheatFiles.ts`, `src/main/steamLauncherSkip.ts`,
  `src/main/gameLauncher.ts`
- Page de la doc : [Lancement d'un jeu](../fonctionnalites/lancement-d-un-jeu.md#sauter-le-launcher)
