// Ce que Gamer Room dit à un jeu en le démarrant (ses « variables d'environnement »).
//
// Beaucoup de jeux confient leur fenêtre à une bibliothèque très répandue, SDL (Baldur's Gate 3…). En plein écran, elle RÉDUIT la
// fenêtre dès que le jeu perd la main, et la remet « toujours au-dessus » de tout quand il la reprend : à chaque ouverture du menu en
// jeu, la fenêtre partait puis revenait, et ça se voyait. SDL a des réglages officiels pour ne plus le faire, lus au démarrage : le jeu
// reste à sa place, comme un jeu en plein écran sans bordure. Un jeu qui n'utilise pas SDL ne les regarde même pas.
//
// Seulement quand Gamer Room démarre le programme du jeu LUI-MÊME. Donnés à un magasin (Steam…), ils vaudraient ensuite pour tous les
// jeux qu'il démarre, même ceux que le joueur lance sans Gamer Room.

/** Une fenêtre qui reste où elle est (0 : non). */
const CALM_WINDOW = {
  SDL_VIDEO_MINIMIZE_ON_FOCUS_LOSS: '0', // ne se réduit pas en perdant la main
  SDL_ALLOW_TOPMOST: '0', // ne se met pas « toujours au-dessus » (SDL 2)
  SDL_WINDOW_ALLOW_TOPMOST: '0' // la même chose (SDL 3)
}

/** Les variables d'un jeu démarré par son propre programme. Celles que le joueur a réglées lui-même sur son PC passent avant. */
export function gameEnvironment(): NodeJS.ProcessEnv {
  return { ...CALM_WINDOW, ...process.env }
}
