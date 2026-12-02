# 0013. La lampe à lave en vraie 3D (raymarching), pas en taches floues

- **Date :** 01/12/2026
- **Statut :** Acceptée
- **Qui :** Luca

## Contexte

La nouvelle direction artistique voulait un fond « lampe à lave » : des gouttes moelleuses, de couleurs de la
palette, qui flottent avec une lumière tamisée. Une première maquette dessinait les gouttes en 2D : des taches
rondes et floues qui se mélangent (« metaballs »). Verdict de Luca : trop circulaire, on dirait des lucioles floues.
Il voulait de la lave **modélisée en 3D et nette**, qui se déforme, devient des fils qui se tordent et se séparent
(inspiration : des formes de verre brillantes et irisées).

## Décision

La lave est dessinée en **3D par la carte graphique, par raymarching** (un shader WebGL2,
[lavaShader.ts](../../src/renderer/src/lava/lavaShader.ts)). Chaque goutte est un amas de boules de cire qui
bougent et gonflent, fusionnées en douceur (« smooth min ») : une masse molle et irrégulière qui ne fait que monter.
(Un essai avec des gouttes effilées qui montaient et redescendaient faisait trop « goutte d'eau ».)
Comme dans une vraie lampe, la couleur d'une goutte dépend de sa
**position par rapport à l'ampoule** (fixe, en bas) : chaude et claire près d'elle, plus froide en haut. Un essai
donnait une couleur fixe à chaque goutte : Luca trouvait que les couleurs variaient mal. Elles sont
**émissives** : ce sont elles qui éclairent l'écran (cœur très chaud et clair, bords saturés, fine lueur autour, fond presque noir). Un premier
essai les éclairait de l'extérieur (lumière douce et reflets irisés de verre), mais Luca le trouvait terne : ce
n'était pas « vraiment de la lave ».

## Alternatives écartées

- **Taches floues en 2D (metaballs)** : légères pour la carte graphique, mais plates et rondes. C'est ce que Luca a refusé.
- **De vrais modèles 3D avec three.js** (déjà utilisé pour l'étagère) : des maillages ne savent pas fusionner,
  s'étirer en fils ni se séparer. Il faudrait recalculer leur forme à chaque image, ce qui est bien plus lourd et
  compliqué qu'une formule de distance.
- **Une vidéo de lave en boucle** : pas de couleurs de la palette, pas de réaction au jeu choisi, et un fichier lourd.

## Conséquences

- ✅ Des formes nettes, brillantes, qui fusionnent et s'étirent vraiment, aux couleurs de la palette, avec des
  réactions douces (jeu choisi, lancement ; le glissement au défilement a été retiré : il donnait mal à la tête).
- ✅ Tout tient dans une formule : changer le nombre de gouttes, leur taille ou leur vitesse = changer un nombre.
- ⚠️ Plus coûteux qu'un fond fixe. D'où la résolution qui baisse toute seule si la carte graphique ne suit pas, l'arrêt quand le hub n'est pas à l'écran,
  et le réglage « Fond lampe à lave : Ralenti / Fixe » pour les PC moins puissants.
- ⚠️ Pas de lave dans le rideau (une autre fenêtre) : on ne fait jamais tourner deux lampes à lave en même temps.

## Liens

- Fichiers concernés : `src/renderer/src/lava/`, `src/renderer/src/theme/`
- Page de la doc : [Apparence : lampe à lave, verre et palettes](../fonctionnalites/apparence.md)
