# 0052. Les sauvegardes : seulement des copies, Gamer Room n'écrit plus jamais dans un jeu

- **Date :** 21/12/2026
- **Statut :** Acceptée (remplace les points 2 et 3 de la fiche [0048](./0048-sauvegardes-facon-ludusavi.md))
- **Qui :** Isaac

## Contexte

La première version des sauvegardes (fiche 0048, PR #98) faisait trois choses : une **copie** des parties à la fin
de chaque partie, **revenir à un point** (remettre une copie dans le jeu), et des **joueurs** qui ont chacun leurs
parties (« Qui joue ? » : Gamer Room range la partie du dernier joueur et met celle du joueur choisi juste avant de
lancer le jeu).

Les deux dernières obligent Gamer Room à **écrire, remplacer et effacer** des fichiers de sauvegarde dans les dossiers
des jeux. Tout était vérifié, mais une erreur (un jeu qui range ses parties autrement que ce que dit la liste de
Ludusavi, un Cloud qui remet sa copie, un jeu lancé sans Gamer Room…) pouvait coûter une partie à un joueur. Le
21/12, en essayant « changer de joueur » sur Cyberpunk 2077, la partie du 2e joueur (« violette ») s'est retrouvée
seulement dans la copie de Gamer Room : rien n'était perdu, mais c'était exactement ce genre de situation.
Les mots d'Isaac : « c'est trop risqué pour les sauvegardes des joueurs ; juste garde le fait de les copier ».

## Décision

**Gamer Room ne fait plus que copier** les sauvegardes dans `Documents\Gamer Room\Sauvegardes`, au cas où : à la fin
de chaque partie (si elles ont changé) et avec « Copier tous les jeux maintenant ». Il ne fait que LIRE les fichiers
d'un jeu, il n'y écrit plus jamais rien.

Retirés : revenir à un point (`saveReturn.ts`, `saveRestore.ts`, la liste sous les boutons de l'avant-lancement),
les joueurs (`players.ts`, `inPlace.ts`, « Qui joue ? », la case du joueur dans le bandeau, `savesAskWho`,
`readyForPlayer` avant le lancement) et la vérification du Cloud au lancement (`checkRestoredFiles`), qui ne servait
qu'après un retour.

## Alternatives écartées

- **Garder le retour en arrière, mais caché** (dans les Paramètres seulement) : le risque reste le même, il est
  seulement plus rare. Isaac voulait que les parties ne risquent plus rien du tout.
- **Garder les joueurs sans échange au lancement** (juste des dossiers de copies par joueur) : sans échange, un jeu
  ne lit que la partie qui est dans ses dossiers, donc les joueurs ne servaient plus à rien.
- **Effacer aussi ce que l'ancienne version avait laissé** (copies `compte-2`, fichiers des joueurs) : ce sont
  peut-être les seules copies d'une partie. Elles restent sur le disque, jamais effacées par le ménage.

## Conséquences

- ✅ Une partie ne peut plus être abîmée par Gamer Room : il ne fait que la lire.
- ✅ Bien moins de code, et plus rien à faire au lancement d'un jeu.
- ⚠️ Pour remettre une copie, il faut la recopier soi-même, jeu fermé (le dossier `fichiers\` reprend les vrais
  chemins du PC).
- ⚠️ Les copies des autres joueurs de l'ancienne version restent dans `compte-2`… sans bouton pour les remettre. Chez
  Isaac, la partie de violette (Cyberpunk 2077) a été remise à la main dans le jeu, à côté de la sienne, le 21/12.
- 💡 Idée pour plus tard : retrouver ses copies sur un autre PC (Drive, OneDrive…). Rien n'est décidé.

## Liens

- Fichiers concernés : `src/main/saves/`, `src/renderer/src/components/saves/`, `src/shared/saves.ts`,
  `src/main/gameLauncher.ts`, `src/renderer/src/components/LaunchStage.tsx`, `src/renderer/src/floors/bandList.ts`
- Page de la doc : [Sauvegardes](../fonctionnalites/sauvegardes.md)
