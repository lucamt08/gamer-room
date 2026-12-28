# 0074. Les places du carrousel : celui qui a la voie libre part le premier, et une taille de jaquettes par place

- **Date :** 28/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac (avec Claude)

## Contexte

Quand on choisit un jeu, sa boîte et ses infos (le logo, « Jouer », la ligne d'infos) voyagent jusqu'à l'avant-lancement
([décision 0065](./0065-animations-de-lancement-au-choix.md)). Carrousel en bas à gauche, Isaac trouvait ça parfait : les infos
partent, la boîte suit, rien ne se croise.

Mais le carrousel a **cinq places**, et l'ordre de départ était le même presque partout. En haut au milieu, la boîte et les infos
échangent leurs côtés : le logo et « Jouer » **passaient derrière la jaquette**. Isaac, avec une vidéo : « c'est pas très beau »,
il faut que ce soit « vraiment clean et dans le bon ordre » à chaque place.

Il voulait aussi pouvoir régler la taille des jaquettes à chaque place : en haut, elles étaient plus petites qu'en bas.

Une maquette (`maquettes/places-du-carrousel`) a servi à essayer les cinq places, à l'aller et au retour, et à régler les tailles
sur son écran.

## Décision

1. **Celui qui a la voie libre part le premier**, et l'autre prend la place qu'il laisse. À l'aller comme au retour, ils ne passent
   jamais l'un derrière l'autre.
2. **C'est calculé juste avant de partir** : le hub déroule le trajet sans le montrer, et fait attendre celui qui suit, juste ce
   qu'il faut pour que rien ne se touche.
3. **Les autres cartes sortent du côté où il n'y a pas les infos.** Avant, c'était par le bord de l'écran le plus proche.
4. **Une taille de jaquettes par place**, celles qu'Isaac a choisies : 1,25 fois plus grandes en haut à gauche, 1,2 fois en bas au
   milieu, 1,5 fois en haut au milieu. En bas à gauche et au milieu en grand, elles n'ont pas changé.
5. **La carte et le logo du jeu se partagent la hauteur de l'écran.** Sur un petit écran, le logo rétrécit d'abord, puis la carte.

## Alternatives écartées

- **Faire passer les infos derrière la boîte** (ce que faisait l'appli) : un texte coupé par la jaquette, qui ressort de l'autre
  côté. C'est ce qu'Isaac a vu.
- **Les faire passer devant** : on lirait deux titres mêlés, celui du jeu et celui qui est dessiné sur sa jaquette.
- **Effacer les infos, puis les faire revenir à côté de la boîte** : plus rien à croiser, mais plus de voyage non plus. C'est ce
  que fait déjà L'originale.
- **Des temps écrits à la main pour chaque place** : il y a cinq places, deux styles, tous les écrans, tous les noms de jeux, et le
  joueur qui change d'avis en route. Un nom un peu plus long suffit à les mettre en défaut.
- **Un réglage de taille dans les Paramètres** : Isaac a demandé que l'appli prenne les tailles qu'il a mises dans la maquette. À
  revoir si un joueur le demande.

## Conséquences

- ✅ La même règle partout, aussi quand le joueur change d'avis en route. Mesuré dans la maquette (cinq places, en 3D et à plat,
  trois tailles d'écran, noms très longs) puis dans la vraie appli : la boîte et les infos ne se touchent jamais, à une
  exception près.
- ⚠️ L'exception, laissée exprès : avec Le trait et le carrousel au milieu, annuler dans le premier tiers de seconde après un
  clic direct sur « Jouer ». La boîte passe encore un instant sur les infos. Lui faire finir le trajet, comme les deux autres
  animations, était pire : elle est déjà partie vers le milieu de l'écran, à travers leur place.
- ✅ Carrousel en bas à gauche, l'animation qu'Isaac aimait est restée la même.
- ✅ La taille des jaquettes n'est plus écrite qu'à un seul endroit (`CARD_HEIGHT`), au lieu de deux qu'il fallait garder égaux.
- ⚠️ Carrousel au milieu, le trajet dure un peu plus longtemps : jusqu'à 0,15 s de plus à l'aller, 0,1 s au retour.
- ⚠️ Changer la place ou la hauteur du logo, de « Jouer » ou de la ligne d'infos : le partage de la hauteur et ces trajets en
  dépendent. Regarder les cinq places, dans les deux sens.
- ⚠️ Sur un petit écran, les plus grandes jaquettes ne tiennent pas en entier : elles s'arrêtent à la taille qui tient.

## Liens

- Fichiers concernés : `src/renderer/src/film/passage.ts`, `src/renderer/src/film/box.ts`, `src/renderer/src/film/common.ts`,
  `src/renderer/src/film/styles/drape.ts`, `src/renderer/src/film/styles/title.ts`,
  `src/renderer/src/shelf3d/carouselLayout.ts`, `src/renderer/src/components/Shelf.tsx`,
  `src/renderer/src/components/carouselPlaces.css`
- Pages de la doc : [Les animations de lancement](../fonctionnalites/animations-de-lancement.md#qui-passe-d-abord) ·
  [Le carrousel et le fond du hub](../fonctionnalites/carrousel-et-fond.md#la-taille-des-jaquettes)
- Fiches voisines : [0065, les animations de lancement](./0065-animations-de-lancement-au-choix.md) ·
  [0039, le fond derrière le carrousel](./0039-fond-du-hub-en-retrait.md)
