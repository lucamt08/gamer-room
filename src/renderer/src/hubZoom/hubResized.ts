// Côté hub : quand Gamer Room passe en plein écran (ou en fenêtre), le main demande « préviens-moi quand tu es redessiné
// à ta nouvelle taille » (main/hubZoom.ts). D'ici là, on ne voit que le voile qui grandit par-dessus.
// La réponse dit aussi où sont la carte du jeu choisi et ses infos : le voile les suit d'une taille à l'autre.
import type { HubMark } from '@shared/hubZoom'
import type { CardMark } from '../shelf3d/ShelfScene'

/** Images laissées à l'interface une fois l'étagère dessinée à sa nouvelle taille : le temps qu'elle soit à l'écran. */
const SETTLE_FRAMES = 3

let shelfDrawn: () => boolean = () => true
let cardMark: () => CardMark | null = () => null

/** L'étagère dit si la carte graphique a fini de la dessiner, et où est la carte du jeu choisi. Renvoie de quoi se retirer. */
export function registerShelfDrawn(check: () => boolean, mark: () => CardMark | null): () => void {
  shelfDrawn = check
  cardMark = mark
  return () => {
    if (shelfDrawn !== check) return
    shelfDrawn = () => true
    cardMark = () => null
  }
}

export function answerHubSizeRequests(): void {
  window.api.onHubSizeRequest(({ id, width, height }) => {
    let settled = 0
    const check = (): void => {
      // (1 pixel de marge : arrondis, si Windows agrandit l'affichage)
      const rightSize = Math.abs(window.innerWidth - width) <= 1 && Math.abs(window.innerHeight - height) <= 1
      // (« déjà la bonne taille » ne suffit pas : photographié trop tôt, le hub n'avait plus ses cartes)
      if (rightSize && shelfDrawn() && ++settled > SETTLE_FRAMES) return void window.api.hubRedrawn(id, marks())
      requestAnimationFrame(check) // (le main n'attend pas sans fin, quoi qu'il arrive)
    }
    requestAnimationFrame(check)
  })
}

/** La carte du jeu choisi et ses infos, si on les voit (page des jeux, sans mur de jaquettes ni étages ouverts). */
function marks(): HubMark[] {
  const app = document.querySelector('.app.page-games:not(.grid-open, .floors-open, .first-run-open)')
  const card = cardMark() // (x, y = son milieu)
  if (!app || !card) return []
  const found: HubMark[] = [{ name: 'card', x: card.x, top: card.y - card.height / 2, bottom: card.y + card.height / 2, reach: card.reach }]
  const details = app.querySelector('.details')?.getBoundingClientRect()
  if (details && details.height > 0) {
    // (au milieu de l'écran : c'est leur milieu qui compte ; à gauche : leur bord gauche)
    const centered = Math.abs(details.left + details.width / 2 - window.innerWidth / 2) < 2
    found.push({ name: 'details', x: centered ? window.innerWidth / 2 : details.left, top: details.top, bottom: details.bottom, reach: window.innerHeight })
  }
  return found.map((mark) => ({
    name: mark.name,
    x: mark.x / window.innerWidth,
    top: mark.top / window.innerHeight,
    bottom: mark.bottom / window.innerHeight,
    reach: mark.reach / window.innerHeight
  }))
}
