# 0045. Pendant une partie, le hub revient toujours sur l'avant-lancement du jeu

- **Date :** 20/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Depuis l'[avant-lancement](../fonctionnalites/avant-lancement.md) ([décision 0033](./0033-confirmer-avant-de-lancer.md)),
un jeu lancé garde sa boîte « décalée » pendant toute la partie. Le 19/12/2026, Isaac joue à Zelda et fait un **appui
court** sur le bouton PS : le hub revient sur l'écran « Jouer / Infos / Retour »… qui **ne répondait à rien**. Ni la
manette ni le clavier : il était bloqué devant.

Cet écran était resté affiché par accident (l'avant-lancement en mode « le jeu se lance », donc sourd). Il fallait
choisir ce que le hub montre quand on y revient en pleine partie.

Après la première correction, Isaac a réessayé (20/12/2026) : l'avant-lancement revenait bien, mais **une seule
fois**. Refermé avec « Retour », il ne revenait plus aux appuis suivants.

## Décision

**Pendant une partie, le hub revient toujours sur l'avant-lancement du jeu en cours**, et il répond :

- le bouton s'appelle **« Reprendre le jeu »** (au lieu de « Jouer »), et l'étiquette dit **« Partie en cours »** ;
- il revient **à chaque appui court**, même si on l'avait refermé, et même si le jeu avait été lancé sans lui
  (bouton « Jouer » sous le jeu, ou depuis sa fiche) ;
- **valider sur le jeu en cours dans le carrousel** rouvre cet écran, au lieu de reprendre le jeu directement ;
- « Retour » le referme : on peut se promener dans le hub. Retour sur le carrousel ramène au jeu, comme avant.

Mots d'Isaac : « ça peut être bien que ça remette sur l'écran de pré-lancement, mais il faut que ce soit maniable à
la manette […] et qu'il y ait écrit retourner sur le jeu au lieu de lancer ».

## Alternatives écartées

- **Revenir sur le carrousel normal** (comme avant l'avant-lancement) : c'était le comportement d'origine. Isaac
  préfère retrouver l'écran du jeu en cours : on voit tout de suite à quoi on joue, et « Reprendre le jeu » est déjà
  choisi.
- **L'avant-lancement une seule fois** (seulement si le jeu avait été lancé par lui) : c'est ce que donnait la
  première correction. Le hub ne se comportait pas pareil d'un appui à l'autre, sans raison visible pour le joueur.
- **Dans le carrousel, valider reprend le jeu directement** : deux gestes différents pour la même chose selon
  l'endroit. Avec l'avant-lancement partout, la règle est la même qu'hors partie : un appui ouvre, le suivant lance
  (ou reprend).

## Conséquences

- ✅ Un seul comportement : pendant une partie, le bouton Xbox / PS mène toujours au même écran.
- ✅ Plus d'écran sourd : tant que le hub est à l'écran, l'avant-lancement répond.
- ⚠️ Reprendre le jeu depuis le carrousel demande un appui de plus (valider, puis valider). Retour, lui, reprend
  toujours le jeu tout de suite.
- ⚠️ Dans l'étagère 3D, l'avant-lancement doit pouvoir **s'installer pendant que les cartes sont parties** (le hub
  n'est pas encore revenu) : la boîte ne peut pas être mesurée à ce moment-là, sa place est recalculée (`raiseStage`
  dans `ShelfScene.ts`, voir la page de l'avant-lancement).

## Liens

- Fichiers concernés : `src/renderer/src/App.tsx` (`openStageInGame`, `stageLive`),
  `src/renderer/src/shelf3d/ShelfScene.ts` (`raiseStage`, `setLaunching` avec `keepStage`),
  `src/renderer/src/components/LaunchStage.tsx`, `scripts/robot/scenarios.mjs`
- Pages de la doc : [L'avant-lancement](../fonctionnalites/avant-lancement.md) ·
  [Bouton Xbox / PS et menu en jeu](../fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md)
