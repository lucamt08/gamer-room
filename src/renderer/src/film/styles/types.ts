// Ce que chaque animation de lancement sait jouer. Le hub et le rideau sont deux fenêtres : chaque scène est donc coupée
// en deux à une image FIXE, que les deux savent dessiner exactement pareil. Une fois la moitié d'avant finie, on échange
// les fenêtres (ça ne se voit pas), et l'autre joue la suite, dès qu'elle est prête.
//
//   hub                                  rideau (au-dessus de tout)
//   launch : de l'avant-lancement        …attente du jeu, puis
//            à l'image du chargement  →  open : s'ouvre sur le jeu
//   cancel : revient à l'avant-lanc.  ←  (l'image du chargement)
//   arrive : le hub s'installe        ←  cover : couvre le jeu (bouton Xbox / PS)
//   leave : « Reprendre »             →  reopen : s'ouvre sur le jeu
//   home : tout rentre sur l'étagère  ←  close : couvre le jeu (« Quitter »), attend sa fermeture
//   wake : le hub sort du noir (le jeu s'est fermé tout seul)
import type { Score } from '../score'

/** Écrit une scène, et rend sa durée (ms) : le moment où l'image suivante peut prendre la suite. */
export type Scene = (s: Score) => number
export interface StyleScenes {
  launch: Scene
  open: Scene
  cancel: Scene
  cover: Scene
  arrive: Scene
  leave: Scene
  reopen: Scene
  close: Scene
  home: Scene
  wake: Scene
}
