// La manette (et les flèches) dans la FICHE d'un jeu du Magasin, pour ses deux habillages : celle de la page en plein
// écran (pages/ShopSheet.tsx) et celle de la fenêtre des DA de test (ShopGameView.tsx). Une offre se reconnaît à son
// numéro (`data-offer-id`) ; la moins chère est la première dans la page, `.shop-offer-best` dans la fenêtre.
//  - le stick droit fait défiler la fiche, sans changer ce qui est choisi ;
//  - Haut / Bas passent d'une offre à l'autre, dans l'ordre de la liste ; tout en haut : le bouton Retour ;
//  - Droite va lire le texte du jeu, Gauche en revient sur l'offre d'où l'on venait (fenêtre seulement : dans la page,
//    le stick droit suffit).
import { useRef, type MutableRefObject } from 'react'
import type { NavAction } from '../input/actions'
import { focusElement } from '../input/focusNav'

/** Une offre, dans la page comme dans la fenêtre */
const OFFER = '[data-offer-id]'
/** Stick droit (et Haut / Bas sur le texte de la fiche) : la fiche défile de ce nombre de pixels à chaque cran */
export const SCROLL_STEP = 260
/** Deux crans plus proches que ça (ms) s'additionnent (le défilement doux du précédent n'est pas encore fini) */
const SCROLL_CHAIN_MS = 450

/**
 * Fait défiler un élément de `step` pixels, en douceur. La fonction renvoyée répond false s'il ne peut pas aller
 * plus loin. (Les crans rapprochés s'additionnent : sinon chaque cran repartait de la position du défilement en
 * cours.)
 */
export function useStepScroll(getScroller: () => HTMLElement | null | undefined): (step: number) => boolean {
  const target = useRef({ top: 0, at: 0 })
  return (step: number): boolean => {
    const scroller = getScroller()
    if (!scroller) return false
    const chained = Date.now() - target.current.at < SCROLL_CHAIN_MS
    const from = chained ? target.current.top : scroller.scrollTop
    const top = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, from + step))
    if (Math.abs(top - from) < 1) return false
    target.current = { top, at: Date.now() }
    scroller.scrollTo({ top, behavior: 'smooth' })
    return true
  }
}

/**
 * Une action dans la fiche ouverte. Renvoie true si elle est prise ; false : la navigation ordinaire s'en occupe.
 * @param sheet     la fiche
 * @param scroll    fait défiler la fiche (useStepScroll)
 * @param lastOffer l'offre choisie avant d'aller lire le texte (Gauche y revient)
 */
export function shopSheetNav(
  action: NavAction,
  sheet: HTMLElement | null,
  scroll: (step: number) => boolean,
  lastOffer: MutableRefObject<HTMLElement | null>
): boolean {
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  if (!sheet || !focused) return false
  const onAbout = focused.classList.contains('shop-about')
  const onOffer = focused.matches(OFFER)
  // Sur le texte de la fiche : Haut / Bas le font défiler (tout en haut, Haut remonte au bouton Retour)
  if (onAbout && (action === 'down' || action === 'up')) {
    if (scroll(action === 'down' ? SCROLL_STEP : -SCROLL_STEP) || action === 'down') return true
  }
  // Gauche depuis le texte : retour à l'offre d'où l'on venait
  if (onAbout && action === 'left' && lastOffer.current?.isConnected) {
    focusElement(lastOffer.current)
    return true
  }
  // Sur une offre : Droite va au texte (on retient l'offre) ; Gauche ne mène nulle part (pas d'offre à gauche)
  if (onOffer && action === 'right') lastOffer.current = focused
  if (onOffer && action === 'left') return true
  // Haut / Bas passent d'une offre à l'autre, dans l'ordre de la liste. (La navigation « à l'écran » prenait
  // parfois le grand bloc de texte d'à côté : il est à la fois au-dessus et en dessous des offres du milieu.)
  // Tout en haut : le bouton Retour ; tout en bas : la fiche défile pour montrer la fin.
  const offers = [...sheet.querySelectorAll<HTMLElement>(OFFER)]
  const back = sheet.querySelector<HTMLElement>('.shop-back')
  if (onOffer && (action === 'up' || action === 'down')) {
    const next = offers[offers.indexOf(focused) + (action === 'down' ? 1 : -1)] ?? (action === 'up' ? back : null)
    if (next) focusElement(next)
    else scroll(SCROLL_STEP)
    return true
  }
  // Bouton Retour : Bas va à la première offre
  if (focused === back && action === 'down' && offers[0]) {
    focusElement(offers[0])
    return true
  }
  return false
}

/**
 * La fiche vient de s'ouvrir, ou ses prix d'arriver : le focus va sur le meilleur prix (sinon la 1re offre, sinon
 * « Retour »), sauf si le joueur a déjà choisi autre chose dans la fiche.
 */
export function focusSheetStart(sheet: HTMLElement | null): void {
  if (!sheet) return
  const back = sheet.querySelector<HTMLElement>('.shop-back')
  const firstOffer = sheet.querySelector<HTMLElement>('.shop-offer-best') ?? sheet.querySelector<HTMLElement>(OFFER)
  const focused = document.activeElement
  const free = !focused || focused === document.body || focused === back || !sheet.contains(focused)
  if (free) focusElement(firstOffer ?? back ?? sheet)
}
