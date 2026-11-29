# 0001. L'étagère est dessinée en WebGL, pas en 3D CSS

- **Date :** 27/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Les boîtes de l'étagère étaient faites de `<div>` en 3D CSS (`preserve-3d`, `box-reflect`, ombres, reflets…).
Chromium recalculait tout **avec le processeur** à chaque image : environ 500 éléments. Sur un écran 174 Hz,
l'interface prenait jusqu'à 1,75 cœur du processeur et l'appli ramait.

## Décision

L'étagère est une scène **WebGL** dessinée par la carte graphique, avec la bibliothèque **three.js**, comme le fait
BoxShelf. Le rendu reproduit l'ancien CSS (mêmes tailles, même perspective, mêmes animations).

## Alternatives écartées

- **Optimiser le CSS** (moins d'effets, `will-change`…) : le problème venait du principe même (beaucoup d'éléments
  en 3D recalculés à chaque image), pas d'un réglage.
- **Une étagère en 2D** : on perdait l'effet « console » qui fait l'identité de Gamer Room.

## Conséquences

- ✅ Le processeur ne calcule plus que quelques positions par image ; l'appli est fluide même à 174 Hz.
- ⚠️ Les jaquettes deviennent des **textures** : le protocole `cover://` doit envoyer `Access-Control-Allow-Origin`,
  sinon WebGL refuse les images.
- ⚠️ Sur les PC à deux cartes graphiques, il faut demander la plus puissante (`force_high_performance_gpu`).
- ⚠️ **Ne jamais revenir** aux boîtes en 3D CSS.

## Liens

- Fichiers : `src/renderer/src/shelf3d/`, `src/main/covers.ts`, `src/main/index.ts`
- Page : [L'étagère 3D](../fonctionnalites/etagere-3d.md)
