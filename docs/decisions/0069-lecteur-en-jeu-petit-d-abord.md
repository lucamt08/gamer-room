# 0069. Le lecteur de musique en jeu : petit d'abord, le même dans les deux menus

- **Date :** 24/12/2026
- **Statut :** Acceptée · complétée par [0075](./0075-un-volet-et-des-pages.md) (le même lecteur est aussi la page « Musique » du hub)
- **Qui :** Isaac

## Contexte

Le [menu en jeu](./0067-deux-menus-en-jeu-au-choix.md) savait mettre la musique en pause et lancer une playlist. On ne voyait
pas les morceaux qu'elle contient, et on n'avait que ses propres playlists.

Isaac voulait trois choses : ouvrir une playlist et **faire défiler tous ses morceaux**, choisir aussi parmi **les playlists
que l'appli propose** (« donc pas forcément des bibliothèques »), et « une interface claire qui permet de faire beaucoup de
choses ».

Une maquette a montré plusieurs lecteurs, presque tous en plein écran. C'était le problème : on ouvre ce menu au milieu d'une
partie. « Il faut qu'il soit accessible en petit écran » ; le plein écran, « pourquoi pas », mais seulement en option.

## Décision

- **Petit d'abord** : le lecteur s'ouvre dans le menu, à côté du jeu. Le **plein écran est une option** (le bouton ☰, la
  touche F, ou « Plein écran »), et on revient au même endroit.
- **Un seul lecteur pour les deux menus.** Dans « Le volet », il prend la place d'une page ; dans « Un seul trait », il sort
  de la ligne « Musique », et le trait devient la barre du morceau. Mêmes pièces, mêmes gestes : seule l'allure change.
- **Des rangées par famille** : « Pour toi », « Tes playlists », « En ce moment », « Les tops », « Ambiances », « Pour jouer ».
- **Tout passe par la page d'Apple Music**, déjà pilotée par Gamer Room ([0037](./0037-musique-sur-le-web-dans-un-navigateur-a-part.md),
  [0040](./0040-apple-music-en-arriere-plan-et-recherche.md)) : aucune clé, aucun compte de développeur.

## Alternatives écartées

- **Un lecteur toujours en plein écran** : on perd le jeu de vue pour changer de morceau.
- **« Les pochettes »** (une rangée de grandes pochettes, l'autre lecteur aimé dans la maquette) : il allait bien avec le
  menu, mais on y fait moins de choses. Isaac n'a gardé que celui-ci. Sa rangée sert quand même : c'est celle du plein écran.
- **Un lecteur différent par menu** : tout à écrire et à corriger deux fois, et on se perdrait en changeant de menu.
- **« D'où vient la musique »** (choisir Spotify, une radio… dans le lecteur, présent dans la maquette) : seul Apple Music
  donne ses playlists et leurs morceaux. Les autres n'auraient montré que des pages vides. Le choix reste dans le Lecteur du
  hub.
- **Démarrer Apple Music depuis le jeu** : il lui faut le hub devant lui pour démarrer caché. Le jeu aurait disparu.
- **Attendre la réponse d'Apple avant de changer l'écran** : jusqu'à une seconde sans rien voir après un appui. Ce qu'on
  demande se voit tout de suite, puis Apple confirme.

## Conséquences

- ✅ On change de playlist, on cherche un titre ou on aime un morceau sans quitter la partie.
- ✅ Une pièce corrigée l'est dans les deux menus et dans les deux tailles.
- ⚠️ **Seulement avec Apple Music** connecté dans le hub avant de jouer. Sinon : ce qui joue sur le PC, et ses boutons.
- ⚠️ Pas une façon « officielle » : si Apple change son site, une famille peut manquer.
- ⚠️ Un nouveau geste demande deux dessins de touches : `player/keys.ts` (petit) et `player/full/keys.ts` (plein écran), car
  les choses n'y sont pas au même endroit.

## Liens

- Fichiers concernés : `src/renderer/src/gamemenu/player/`, `src/main/appleMusicLists.ts`, `src/main/appleMusicPage.ts`
- Pages de la doc : [Le lecteur de musique en jeu](../fonctionnalites/lecteur-en-jeu.md) ·
  [Le menu en jeu](../fonctionnalites/menu-en-jeu.md) · [Musique et vocal](../fonctionnalites/musique-et-vocal.md)
