# 0033. Un avant-lancement avant de jouer (A, puis A)

- **Date :** 16/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Dans l'accueil principal (l'étagère), **A** (ou `Entrée`) sur le carrousel lançait le jeu du centre tout de suite.
Un appui de trop en naviguant suffisait à lancer un jeu par erreur : le hub disparaît, l'écran de chargement arrive,
et il faut ensuite quitter le jeu. Isaac a d'abord cru que c'était le bouton View qui lançait les jeux (la fiche du
jeu ouvre sa bande-annonce en plein écran). Le bouton View a été retiré un moment, puis remis : il n'était pas en
cause, et sa fiche est appréciée.

## Décision

**A sur le carrousel ouvre l'avant-lancement**, et c'est un **2e A** qui lance le jeu. On « monte » vers le jeu :

- la vraie boîte 3D du jeu se décale à gauche, monte un peu et se tourne vers ses infos ; les autres cartes
  s'écartent et sortent de l'écran ; la barre du haut et les onglets descendent et s'effacent ;
- les infos du jeu (launcher, temps de jeu, dernière partie, taille) **descendent d'en haut** à droite de la boîte,
  avec trois boutons : Jouer, Infos, Retour, choisis à la manette (gauche / droite) ;
- c'est l'inverse des étages du hub, qui arrivent par le bas ;
- un 2e A arrivé moins de **450 ms** après l'ouverture ne compte pas (double appui), et `Entrée` gardée enfoncée
  (répétée par Windows) ne compte qu'une fois.

Le même jour, la jaquette qui tournait en volant (ouverture et fermeture de la grande fiche) a été retirée : la
jaquette de la fiche monte simplement à sa place. (Puis, le même jour encore : la boîte de l'étagère devient
la jaquette de la fiche, [décision 0034](./0034-la-boite-devient-la-jaquette.md).)

## Alternatives écartées

- **Une petite fenêtre « Lancer ce jeu ? »** au milieu de l'écran, avec la jaquette qui arrivait de l'étagère en
  faisant une pirouette (essayée le 16/12/2026, refusée par Isaac) :
  - on voyait une **coupure** au moment où la copie de la jaquette (un élément de la page) laissait la place à la
    boîte 3D de l'étagère : deux images pas tout à fait pareilles ;
  - ses boutons ne se choisissaient pas à la manette ;
  - « pas très belle », et une fenêtre de plus au milieu de l'écran.
- **Retirer le bouton View** (essayé le 16/12/2026) : le problème n'était pas lui, et on perdait un accès rapide à
  la fiche du jeu.
- **Appui long sur A pour lancer** : rien ne montre qu'il faut garder le bouton enfoncé, et tous les menus de
  consoles lancent avec un appui simple.
- **Lancer directement depuis la grande fiche** (A ouvre la fiche, un 2e A lance) : la bande-annonce démarre en
  plein écran avec le son à chaque fois, c'est lourd quand on veut juste jouer.

## Conséquences

- ✅ Plus de jeu lancé par erreur, et un coup d'œil sur le jeu (temps de jeu, taille) avant de jouer.
- ✅ Aucune copie de la jaquette : c'est la boîte 3D qui bouge, il n'y a jamais deux images à raccorder.
- ⚠️ Un appui de plus pour lancer un jeu à la manette et au clavier. La souris, elle, lance toujours d'un clic
  sur « Jouer » (sous le jeu), et A dans la grande fiche lance aussi directement.
- ⚠️ Hub ouvert pendant une partie (bouton Xbox / PS) : A reprend le jeu sans avant-lancement, comme avant.
- ⚠️ Seulement dans l'accueil principal : les DA de test (`AppConsole.tsx`) ne l'ont pas (A y ouvre la carte du jeu, avec « Jouer »).

## Liens

- Fichiers concernés : `src/renderer/src/components/LaunchStage.tsx`, `src/renderer/src/shelf3d/ShelfScene.ts`
  (`setStaged`), `src/renderer/src/App.tsx`
- Page de la doc : [L'avant-lancement](../fonctionnalites/avant-lancement.md)
