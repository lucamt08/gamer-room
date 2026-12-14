# 0028. Tester les lancements avec un robot et de faux jeux

- **Date :** 13/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Les bugs de lancement se corrigeaient **au cas par cas**, quand un vrai jeu les montrait : un jeu annulé qui
démarrait quand même et surgissait par-dessus le hub, le bureau aperçu une fraction de seconde, une fenêtre du hub
(Radios) qui s'ouvrait petite puis grandissait. Il fallait le bon jeu, le bon moment, quelqu'un devant l'écran pour
le voir, et rien ne garantissait que le bug ne reviendrait pas à la correction suivante. Chaque jeu et chaque
launcher invente sa propre situation : on ne peut pas les essayer tous à la main.

## Décision

Un **robot testeur** (`scripts/robot/`) joue à la place du joueur, avec de **faux jeux** dont on règle le
comportement (lent, launcher, question, plantage, magasin qui démarre le jeu plus tard…), pendant qu'un **espion**
lit l'écran 58 fois par seconde. Un fond vert rangé derrière Gamer Room sert de témoin : du vert à l'écran = on a vu
« le bureau ». Après chaque scénario, les mêmes règles sont vérifiées (jamais le bureau, jamais la barre des tâches,
le hub revient, plus aucun programme du jeu, aucune erreur).

Règle de travail : un bug de lancement trouvé avec un vrai jeu se **reproduit d'abord avec un faux jeu**, puis se
corrige. Le scénario reste : le bug ne peut plus revenir sans qu'on le voie.

## Alternatives écartées

- **Tester avec les vrais jeux et les vrais magasins** : impossible à rejouer à l'identique (une mise à jour Steam
  ou un compte déconnecté ne se provoquent pas sur commande), long, et le robot n'a pas à toucher aux comptes du
  joueur. Les faux jeux imitent le **principe** de chaque situation.
- **Regarder seulement l'ordre des fenêtres** (sans lire l'écran) : une fenêtre vide ou transparente « couvre »
  l'écran pour Windows alors qu'on voit à travers. Les flashs ne se mesurent que sur l'image.
- **Des tests unitaires du code** : les bugs visés naissent entre Gamer Room, Windows et un autre programme, pas
  dans une fonction isolée.
- **Animer en douceur toute fenêtre du hub qui change de taille** (une seule correction pour toutes) : pendant
  l'animation, le contenu déborde (barre de défilement qui clignote) ou le bord de verre est coupé. À la place, la
  place est réservée fenêtre par fenêtre, et le robot (`menus`) signale toute fenêtre qui change de taille.

## Conséquences

- ✅ 27 scénarios de lancement et les 8 fenêtres du hub se rejouent tout seuls en un quart d'heure.
- ✅ Dès sa première utilisation, il a trouvé une douzaine de défauts, dont plusieurs que personne n'avait vus
  (voir [Le robot testeur](../robot-testeur.md#ce-qu-il-a-trouve-a-sa-premiere-utilisation)).
- ⚠️ Pendant la série, le robot prend tout l'écran : on ne peut pas utiliser le PC.
- ⚠️ Deux petites « portes » existent dans l'appli pour lui (`testProfile.ts`, `testBridge.ts`). Elles ne s'ouvrent
  que si des variables d'environnement sont posées par `lancer-appli.cmd` : jamais dans l'appli installée.
- ⚠️ Le robot ne remplace pas un essai avec un vrai jeu Steam / Epic de temps en temps : il n'imite pas les détails
  de chaque magasin.

## Liens

- Fichiers concernés : `scripts/robot/`, `src/main/testBridge.ts`, `src/main/testProfile.ts`, `src/main/cancelGuard.ts`
- Page de la doc : [Le robot testeur](../robot-testeur.md) · [Lancement d'un jeu](../fonctionnalites/lancement-d-un-jeu.md)
