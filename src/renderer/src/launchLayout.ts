// Où se pose la jaquette du jeu qu'on lance : un peu à GAUCHE du centre de l'écran, pour laisser voir la lave qui bouge.
// L'étagère du hub (ShelfScene.setLaunching) y emmène la carte du jeu, et l'écran de chargement du rideau
// (.loading-content dans styles.css) l'affiche au même endroit : la carte du hub devient celle du rideau, sans saut.
/** Largeur de la jaquette (px), comme .loading-cover dans styles.css. */
export const LAUNCH_COVER_WIDTH = 220
/** Décalage vers la gauche, en part de la largeur de l'écran (14 vw dans styles.css, .loading-content). */
export const LAUNCH_OFFSET = 0.14
