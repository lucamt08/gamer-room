# 0058. Le haut du hub en quatre mots, et plus de touches écrites à la souris

- **Date :** 22/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Au-dessus du carrousel, les bibliothèques étaient dans une longue pilule de verre : « `Maj+Tab` Tous les jeux 240 ·
Joués récemment 20 · Installés 32 · Steam 73 · Epic Games 144… `Tab` ». Huit noms, huit nombres et deux touches, tous
lisibles en même temps. En haut à côté du logo, « CARNET · JEUX · MAGASIN » avait encore ses propres touches
(`Ctrl ←`, `Ctrl →`) et son propre trait.

Isaac voulait la même allure que le bouton « Jouer » ([0055](./0055-boutons-sans-boite.md)), « vraiment minimaliste,
épurée ». Et pour les touches : « c'est assez intuitif à la souris. On peut les laisser quand on est à la manette, on
peut enlever ceux de la souris. »

## Décision

Choisi dans une maquette cliquable (la version « Quatre mots »), puis codé dans l'appli :

- **La rangée des bibliothèques est faite de simples mots**, sans boîte, avec **un seul trait** qui glisse sous celle
  qui est affichée. Le nombre de jeux ne se voit que sur elle, ou sous la souris.
- **Les launchers tiennent dans un seul mot, « Launchers »**, qui se déplie quand la souris s'y pose ou quand on y
  arrive avec Tab ou LB / RB, puis se replie tout seul. Quatre mots au lieu de huit.
- **La rangée commence là où est le carrousel** : au bord des jaquettes s'il est à gauche, au milieu sinon.
- **Carnet, Jeux, Magasin** sont assortis : des mots en minuscules, sans trait. Il n'y a qu'un trait en haut du hub.
- **Plus aucune touche n'est écrite à la souris et au clavier.** À la manette, les icônes de boutons restent.

Les touches marchent toujours : elles ne sont juste plus écrites. Quelques-unes le restent, là où le joueur serait
bloqué sans elles (`Échap` pour fermer la fenêtre d'un launcher, `Entrée` pour « Afficher le launcher » ou
pour chercher une radio) et dans les explications des Paramètres.

La rangée est un composant à part (`components/wordTabs/`), qui ne connaît pas les bibliothèques : elle peut servir
ailleurs.

## Alternatives écartées

Deux autres dessins étaient dans la maquette :

- **« Un titre »** : un seul mot à l'écran, le nom de la bibliothèque affichée ; un clic montre les autres. C'était la
  plus vide, mais il fallait un clic de plus à chaque changement à la souris.
- **« Le fil »** : la rangée défile comme les jaquettes, et les bibliothèques suivantes s'effacent peu à peu. On ne
  voyait jamais toute la liste d'un coup.

Et deux idées plus petites :

- **Garder les touches, en plus petit** : elles prenaient de la place pour rien, on clique sur ce qu'on voit.
- **Ranger les launchers ensemble de force** : l'ordre des bibliothèques est choisi par le joueur (Paramètres →
  Bibliothèques), il ne doit pas changer tout seul. Le groupe ne se fait donc que s'ils se suivent, à partir de trois.

## Conséquences

- ✅ Un haut d'écran calme, du même dessin que « Jouer », et le même quel que soit le nombre de bibliothèques.
- ⚠️ Aller sur Steam à la souris demande un geste de plus : poser la souris sur « Launchers », puis cliquer.
- ⚠️ On n'apprend plus les touches du clavier en regardant l'écran : elles sont dans
  [Navigation](../fonctionnalites/navigation.md).
- ⚠️ Les mots bougent beaucoup plus qu'avant : la règle « jamais deux mots l'un sur l'autre » est à revérifier en
  filmant la rangée à chaque changement ([Bibliothèques](../fonctionnalites/bibliotheques.md), « Pièges »).
- ⚠️ La Nouvelle DA et Cinéma gardent leurs onglets à elles (`TabStrip.tsx`), sans touches écrites non plus.

## Liens

- Fichiers concernés : `src/renderer/src/components/wordTabs/`, `ControlHints.tsx`,
  `src/renderer/src/pages/PageTabs.tsx`, `src/renderer/src/home/TabStrip.tsx`
- Pages de la doc : [Bibliothèques](../fonctionnalites/bibliotheques.md),
  [Navigation](../fonctionnalites/navigation.md), [Les pages du hub](../fonctionnalites/pages-du-hub.md)
