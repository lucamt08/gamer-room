# 0065. Des animations de lancement au choix : un seul film, deux projecteurs

- **Date :** 24/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac voulait retravailler l'animation de lancement « vraiment de A à Z », et avec elle tout ce qui va autour : l'avant-
lancement, le retour au hub pendant une partie, la fermeture d'un jeu. Le but : que ce soit « vraiment très smooth et
professionnel ».

L'animation d'origine passe d'une fenêtre à l'autre (le hub, puis le rideau) sur du **noir absolu**
([décision 0015](./0015-lancement-qui-passe-par-le-noir.md)). C'est sûr, mais ça coupe l'histoire en deux : la jaquette
s'envole, écran noir, puis elle est de nouveau là sur l'écran de chargement. Et une fois le jeu prêt, il apparaît en fondu :
rien ne relie la jaquette au jeu.

Six idées ont été dessinées dans une maquette. Isaac a gardé les siennes, et a voulu pouvoir **choisir** dans les
Paramètres, sans perdre l'animation d'aujourd'hui.

## Décision

- **Trois animations au choix, plus L'originale** : Le trait, Lever de rideau, Le titre. Chacune raconte tout le voyage
  (lancer, revenir au hub, reprendre, quitter), pas seulement le lancement.
- **L'originale reste celle du départ**, et le **filet** des autres : dès qu'une animation ne peut pas se jouer, ce sont ses
  fondus qui font le passage. Son code n'a pas changé.
- **Un seul film, deux projecteurs** : le hub et le rideau ont le même dessin, calculé à partir des mêmes nombres et de la
  même heure. Ils se passent la main sur une **image fixe**, dessinée d'avance par celui qui arrive. L'échange ne se voit
  pas, et la boîte ne disparaît plus au milieu.
- **Le rideau est transparent** pour ces animations : il s'ouvre et se referme vraiment sur le jeu qui tourne.

## Alternatives écartées

- **Remplacer l'animation d'origine** : elle a été réglée pendant des semaines sur de vrais jeux. La garder à côté ne coûte
  rien, et elle sert de filet.
- **Tout jouer dans une seule fenêtre** : le hub doit se cacher pendant la partie, et le rideau doit être au-dessus des
  launchers. Aucune des deux fenêtres ne peut faire le travail de l'autre.
- **Synchroniser deux images qui bougent** : déjà essayé avec les deux lampes à lave, ça se voyait (décision 0015).
- **Une deuxième étagère 3D dans le rideau** : la carte graphique aurait travaillé deux fois, juste quand le jeu démarre.
  Le hub lui donne des photos de la boîte à la place.
- **Une vidéo toute faite** : elle ne pourrait ni prendre la jaquette et le logo de chaque jeu, ni s'arrêter en route quand
  on annule.
- **« La jaquette s'ouvre »** (comme une vraie boîte de jeu) : pas aimée par Isaac dans la maquette.
- **« L'ascenseur »** (tout le hub monte, et on descend dans le noir, éclairé par les étages qui passent) : écrite dans
  l'appli et essayée, puis retirée le 24/12/2026. Isaac : « on l'aime pas trop ».

## Conséquences

- ✅ La boîte, le logo et « Jouer » sont les vrais éléments du hub, du carrousel jusqu'au jeu : jamais deux copies.
- ✅ On peut changer d'avis à tout moment, même en plein mouvement.
- ✅ En ajouter une ou en retirer une touche peu de fichiers (L'ascenseur est parti sans rien changer aux autres).
- ⚠️ Beaucoup de code en plus (dossiers `film/`) : une animation est une suite de mouvements réglés au centième de seconde.
- ⚠️ Changer la place d'un élément du hub (logo, « Jouer », ligne d'infos) : vérifier ces animations aussi, elles la mesurent.
- ⚠️ Seulement dans la DA principale : les DA de test ont leurs propres transitions.

## Liens

- Fichiers concernés : `src/renderer/src/film/`, `src/main/film/`, `src/shared/film.ts`, `src/shared/launchAnimations.ts`
- Page de la doc : [Les animations de lancement](../fonctionnalites/animations-de-lancement.md)
- Fiches voisines : [0015, le lancement passe par le noir](./0015-lancement-qui-passe-par-le-noir.md) ·
  [0003, le rideau](./0003-rideau-des-transitions.md) · [0033, l'avant-lancement](./0033-confirmer-avant-de-lancer.md)
