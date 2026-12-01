# 0010. Apprendre le vrai jeu plutôt que le deviner (ou cliquer « Jouer » à la place du joueur)

- **Date :** 29/11/2026
- **Statut :** Acceptée ; « cliquer Jouer à la place du joueur » est revu par la
  [0012](./0012-lire-les-fenetres-et-cliquer-a-la-place-du-joueur.md) (en lisant ce qui est écrit, pas à un endroit fixe)
- **Qui :** Isaac (avec Claude), ticket #44

## Contexte

Divinity: Original Sin 2 (Steam) ouvre d'abord le launcher de Larian (`bin\SupportTool.exe`, fenêtre
« LariLauncher ») : il faut y cliquer sur « Jouer ». Gamer Room ne le reconnaissait pas comme un launcher (son nom ne
contient pas « launch ») : il le prenait pour le jeu en train de charger et attendait sans fin derrière l'écran de
chargement.

Une fois le launcher reconnu, Gamer Room a essayé de le **sauter dès le premier lancement** en devinant le vrai jeu
dans le dossier (le plus gros `.exe` le moins profond). Il a lancé… l'installateur de .NET
(`DotNetCore\windowsdesktop-runtime-3.1.8-win-x64.exe`). Et même sans lui, le dossier contient deux éditions du jeu
(`Classic\EoCApp.exe` et `DefEd\bin\EoCApp.exe`) : impossible de savoir laquelle lancer.

## Décision

Gamer Room ne **devine** le vrai jeu que s'il n'y a **aucun doute** (`findSureMainExe` : un seul `.exe` possible à sa
profondeur, aucun autre du même nom). Sinon, le premier lancement passe **par le launcher**, montré dans le panneau de
l'écran de chargement ; le joueur clique « Jouer » une fois, et Gamer Room **apprend** le vrai `.exe` en voyant la
fenêtre du jeu. Les fois suivantes, il le lance directement, sans launcher.

Les installateurs (.NET, Visual C++, setup…) ne sont jamais le jeu : ni devinés, ni appris, ni pris pour sa fenêtre.

## Alternatives écartées

- **Deviner quand même** (le plus gros `.exe`) : ici ça aurait marché, mais ailleurs le plus gros peut être un
  éditeur de niveaux, un outil ou une autre version. Un mauvais choix lance autre chose que le jeu, sans prévenir.
- **Cliquer « Jouer » à la place du joueur** : le bouton est dans une page web intégrée au launcher, illisible pour
  Windows (testé : seuls la liste des jeux et un lien sont lisibles). Cliquer à un endroit fixe casse au premier
  changement de mise en page ou de langue, et chaque launcher est différent.
- **Ajouter Divinity à une liste** : une solution pour un seul jeu (règle du projet : toujours une solution générale).

## Conséquences

- ✅ Jamais de mauvais programme lancé à la place du jeu.
- ✅ Marche pour tous les launchers d'éditeurs, sans rien de propre à un jeu.
- ⚠️ Un clic sur « Jouer » au **premier** lancement d'un jeu dont le vrai `.exe` est ambigu (ex. The Witcher 3, qui a
  `bin\x64` et `bin\x64_dx12`), là où l'ancienne devinette le sautait peut-être déjà.

## Liens

- Fichiers concernés : `src/main/pcGames/mainExe.ts`, `src/main/steamLauncherSkip.ts`, `src/main/knownLaunchers.ts`,
  `src/main/launchLearning.ts`, `src/main/gameLauncher.ts`
- Page de la doc : [Lancement d'un jeu](../fonctionnalites/lancement-d-un-jeu.md)
