// Le VOL de l'image d'un jeu, entre la page Magasin et sa fiche (ShopSheet.tsx) : l'image de la carte (ou la grande
// image du haut) grandit et devient celle de la fiche ; au retour, elle reprend sa place exacte. C'est la même image du
// début à la fin : celle de la carte est cachée pendant ce temps (`is-away`), on n'en voit jamais deux.
import { isCalm } from './shopMotion'

const IN_MS = 640
const OUT_MS = 560
/** Part doucement, arrive doucement */
const EASING = 'cubic-bezier(0.45, 0, 0.12, 1)'

/** L'endroit d'où part la fiche. */
export interface FlightSource {
  /** La carte, et son image */
  card: HTMLElement
  image: HTMLElement
}

/** La place d'un élément, telle qu'elle s'écrit pour une image posée dans la page. */
function placeOf(el: HTMLElement, page: HTMLElement): Keyframe {
  const box = el.getBoundingClientRect()
  const inside = page.getBoundingClientRect()
  return {
    left: `${box.left - inside.left}px`,
    top: `${box.top - inside.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`
  }
}
/** Ses bords : 1 = nets (une carte), 0 = fondus dans la page (shopPage.css, --shp-net). */
const netOf = (el: HTMLElement): string => getComputedStyle(el).getPropertyValue('--shp-net') || '1'

/** À l'ouverture. Sans carte de départ (jeu ouvert depuis un autre endroit du hub) : un simple fondu. */
export function flyIn(picture: HTMLElement, source: FlightSource | null, page: HTMLElement): void {
  if (isCalm()) return
  if (!source?.image.isConnected) {
    picture.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-in-out' })
    return
  }
  const net = netOf(source.image)
  picture.animate([placeOf(source.image, page), placeOf(picture, page)], { duration: IN_MS, easing: EASING })
  // (elle quitte son cadre : ses bords ne se fondent qu'en arrivant)
  picture.animate([{ '--shp-net': net }, { '--shp-net': net, offset: 0.25 }, { '--shp-net': netOf(picture) }], { duration: IN_MS, easing: 'ease-in-out' })
}

/** Au retour ; `done` : l'image est de nouveau à sa place dans la page. */
export function flyOut(picture: HTMLElement, source: FlightSource | null, page: HTMLElement, done: () => void): Animation | null {
  if (isCalm()) {
    done()
    return null
  }
  // (en plein vol, elle repart d'où elle est ; si la fiche a défilé, l'image s'était effacée : elle revient en chemin)
  const start = placeOf(picture, page)
  const net = netOf(picture)
  const { opacity } = getComputedStyle(picture)
  for (const animation of picture.getAnimations()) animation.cancel()
  if (!source?.image.isConnected) {
    const out = picture.animate([{ opacity }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' })
    out.onfinish = done
    return out
  }
  const end = netOf(source.image)
  // (son cadre redevient net en chemin, avant qu'elle passe sur les autres cartes)
  picture.animate([{ '--shp-net': net }, { '--shp-net': end, offset: 0.5 }, { '--shp-net': end }], { duration: OUT_MS, easing: 'ease-in-out', fill: 'forwards' })
  const back = picture.animate([{ ...start, opacity }, { ...placeOf(source.image, page), opacity: 1 }], { duration: OUT_MS, easing: EASING, fill: 'forwards' })
  back.onfinish = done
  return back
}
