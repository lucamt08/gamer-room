# 0061. Un voile pour passer en plein écran en douceur

- **Date :** 22/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Passer le hub de la fenêtre au plein écran (`F11`) était saccadé. Isaac : « il y a une sorte de lag, c'est pas très
beau », il voulait que ce soit « vraiment smooth ». Sur sa vidéo : la fenêtre saute d'un coup, l'ancienne image reste
dans un coin avec du noir autour, les cartes disparaissent, et la bonne image n'arrive que 3,7 secondes plus tard.

Deux problèmes différents : le hub mettait beaucoup trop de temps à se redessiner, et ce moment se voyait.

## Décision

- **Le hub se redessine vite** : l'étagère ne refait que les cartes visibles, une par image, et le reste plus tard.
- **Ce moment ne se voit plus** : un voile transparent posé sur tout l'écran montre une photo du hub qui grandit (ou qui
  rétrécit), pendant que le vrai hub change de taille dessous. Sa nouvelle image arrive en fondu en plein mouvement.
- La carte et les infos du jeu **glissent** d'une place à l'autre : on ne voit jamais deux cartes.

## Alternatives écartées

- **Agrandir la vraie fenêtre petit à petit** : le hub devrait se redessiner à chaque image, ce qui est justement ce
  qui est lent.
- **Un fondu au noir, comme le rideau** : simple, mais un écran noir à chaque `F11` se remarquerait plus que le changement
  lui-même.
- **Superposer les deux photos par leur milieu** (première version) : avec le carrousel à gauche, on voyait deux cartes
  et deux fois « Jouer ».
- **Attendre que le hub soit prêt avant de bouger** : rien ne se passerait pendant 0,3 à 0,6 s après l'appui.

## Conséquences

- ✅ Le mouvement part tout de suite, et il est le même dans les deux sens.
- ✅ Changer la taille de la fenêtre à la souris ne bloque plus le hub non plus.
- ⚠️ Une fenêtre de plus existe tant que le hub est à l'écran (invisible, elle ne dessine rien au repos).
- ⚠️ Les textes de la barre du haut passent par un flou : ils n'ont pas la même taille dans les deux modes.
- ⚠️ Tout ce qui ralentit le redessin du hub se verra dans ce mouvement : lire les lignes « [plein écran] » du Terminal.

## Liens

- Fichiers concernés : `src/main/hubZoom.ts`, `src/renderer/src/hubZoom/`, `src/renderer/src/shelf3d/ShelfScene.ts`
- Page de la doc : [Le hub et la barre des tâches](../fonctionnalites/hub-et-barre-des-taches.md)
- Fiche voisine : [0017, le plein écran « fait maison »](./0017-plein-ecran-du-hub-fait-maison.md)
