// Le bouton sur lequel le joueur vient de cliquer : fait-il AVANCER (« Installer », « Accepter »…) ou annule-t-il ?
//
// Pourquoi : quand la petite fenêtre « Installer » de Steam se ferme, une autre va peut-être suivre (le contrat à
// accepter), et le panneau l'attend. Mais après « Annuler », rien ne viendra : le panneau doit se fermer tout de suite.
// Avant, « Ouverture de Steam… » restait 2 secondes à l'écran pour rien (vu par Isaac).
//
// Il faut le savoir à l'instant du clic, sans attendre une lecture de la fenêtre. Gamer Room regarde donc la COULEUR sous le
// curseur : le bouton qui fait avancer est coloré (bleu), « Annuler » est gris. Ça marche dans toutes les langues.
//
// Ce fichier ne dépend ni d'Electron ni de Windows : il travaille sur des pixels (comme snapTargets.ts).

/** Ce qu'on regarde autour du curseur (pixels « à 100 % ») : plus petit qu'un bouton, moins large que l'espace entre deux */
export const LOOK_WIDTH = 24
export const LOOK_HEIGHT = 12
/** Les boutons sont en bas de la fenêtre : dans cette bande (pixels « à 100 % ») */
export const BUTTONS_HEIGHT = 84

/**
 * Écart (sur 255) entre le rouge, le vert et le bleu d'un bouton coloré. Mesuré partout sur les vrais boutons de Steam :
 * « Annuler » (gris un peu bleuté) 17 au plus, « Installer » 48 au moins, même tout au bord.
 */
const COLORFUL = 32
/** Plus sombre que ça en moyenne (sur 255), ce n'est pas un bouton gris : la fenêtre, toute noire, n'est pas encore dessinée */
const UNDRAWN = 12

/**
 * Un bouton gris (« Annuler », « Refuser »), donc pas celui qui fait avancer ?
 *
 * `image` : ce qu'il y a sous le curseur, 4 octets par pixel (bleu, vert, rouge, -), voir wm.captureScreenRect.
 * On regarde la couleur MOYENNE, jamais pixel par pixel : Windows dessine les lettres avec des bords colorés (ClearType),
 * le mot « Annuler » comptait comme un bouton coloré. En moyenne, ces bords s'annulent.
 */
export function isGreyButton(image: { width: number; height: number; pixels: Buffer }): boolean {
  const total = image.width * image.height
  const sums = [0, 0, 0]
  for (let i = 0; i < total * 4; i++) if (i % 4 < 3) sums[i % 4] += image.pixels[i]
  const colorful = (Math.max(...sums) - Math.min(...sums)) / total >= COLORFUL
  const drawn = Math.max(...sums) / total >= UNDRAWN
  return drawn && !colorful
}
