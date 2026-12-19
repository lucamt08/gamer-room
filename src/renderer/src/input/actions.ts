// Les "actions" de navigation, communes au clavier et à la manette.
// Le reste de l'interface ne réagit qu'à ces actions : il ne sait pas si
// elles viennent d'une touche ou d'un bouton de manette.

export type NavAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm' // Entrée / bouton A (croix sur PlayStation)
  | 'back' // Échap / bouton B (rond sur PlayStation)
  | 'edit' // touche E / bouton Y (triangle)
  | 'cover' // touche C / bouton X (carré)
  | 'settings' // touche P : Paramètres
  | 'menu' // bouton Menu ☰ (Start / Options) : étages du hub (floors/), ou « OK » dans le clavier virtuel
  | 'add' // touche A / bouton Select (Share)
  | 'details' // touche I / bouton View (Share) : panneau de détails du jeu (succès, fiche Steam…)
  | 'prevLibrary' // Maj+Tab / bouton LB (L1) : bibliothèque précédente (voir shared/libraries.ts)
  | 'nextLibrary' // Tab / bouton RB (R1) : bibliothèque suivante
  | 'zoom' // touche Z : mur de jaquettes (vue d'ensemble) ↔ carrousel
  | 'pagePrev' // gâchette LT (L2) / Ctrl+← : page de gauche du hub (Carnet ← Jeux → Magasin, voir pages/hubPages.ts)
  | 'pageNext' // gâchette RT (R2) / Ctrl+→ : page de droite du hub
  | 'prevLetter' // stick droit vers le haut : lettre précédente (mur de jaquettes)
  | 'nextLetter' // stick droit vers le bas : lettre suivante (mur de jaquettes)
  | 'letter' // une lettre ou un chiffre tapé au clavier (mur de jaquettes : aller à cette lettre)
  | 'search' // Ctrl+F / clic du stick gauche (L3) : fenêtre « Rechercher un jeu » (SearchPanel.tsx)
