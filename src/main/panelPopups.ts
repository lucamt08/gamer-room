// Les listes et les menus de la fenêtre que le joueur a sous les yeux dans le panneau (« Langue ▾ », « Résolution ▾ »…).
//
// Le problème (réglages de la démo d'Attack on Titan 2, le 25/12/2026) : pour Windows, une liste ouverte est une petite
// FENÊTRE à part, sans bords, « toujours au-dessus ». C'est exactement l'allure d'un écran d'accueil, que splashGuard.ts
// range derrière l'écran de chargement dès qu'il apparaît : la liste disparaissait à peine ouverte, à la souris comme à la
// manette, et on ne pouvait rien changer.
//
// CE FICHIER NE MONTRE JAMAIS UNE FENÊTRE DE PLUS. Quelle fenêtre proposer au joueur se décide ailleurs (launchDialogs.ts :
// seulement celle sans laquelle le jeu ne peut pas continuer). Ici, on répond à une seule question : cette petite fenêtre
// est-elle un MORCEAU de celle qui est déjà à l'écran ? Oui seulement si, tout à la fois (voir wm.isPopupOf) :
//  - la fenêtre du panneau est à l'écran, prête, et la petite fenêtre vient du même programme ;
//  - elle a un style de menu, et elle est posée contre la fenêtre ;
//  - elle ne prend pas la main (un écran d'accueil ou un launcher, eux, la prennent).
// Dans tous les autres cas, rien ne change : écrans d'accueil et launchers restent derrière.
//
// La réponse est revérifiée tant que la petite fenêtre est ouverte : dès que ce n'est plus vrai (la fenêtre s'est fermée, le
// jeu démarre…), elle est traitée comme n'importe quelle autre.

import * as wm from './windowManager'
import { isKnownLauncherExe } from './knownLaunchers'

/** On revérifie les listes ouvertes toutes les … ms */
const CHECK_EVERY = 50

interface Popup {
  hwnd: wm.Hwnd
  /** La fenêtre du panneau qui l'a ouverte */
  parent: wm.Hwnd
  kind: ReturnType<typeof wm.popupKind>
  obeysKeys: boolean
}

/**
 * Une liste ouverte. `obeysKeys` : elle se pilote au clavier (flèches, Entrée, Échap), comme toutes les listes de Windows et les
 * menus des programmes classiques. Pas ceux que les magasins dessinent eux-mêmes (Steam ignore le clavier).
 */
export interface PanelList {
  hwnd: wm.Hwnd
  rect: wm.Rect
  obeysKeys: boolean
}

/** Les petites fenêtres reconnues, de la plus ancienne à la plus récente (un menu peut en ouvrir un autre) */
let popups: Popup[] = []
let timer: NodeJS.Timeout | null = null
let shownWindow: () => wm.Hwnd | null = () => null
let lost: (hwnd: wm.Hwnd) => void = () => {}

/**
 * À appeler une fois au démarrage (splashGuard.ts). `shown` : la fenêtre que le joueur voit en ce moment dans le panneau.
 * `onLost` : cette petite fenêtre n'est plus un morceau de la fenêtre du panneau, à traiter comme les autres.
 */
export function startPanelPopups(shown: () => wm.Hwnd | null, onLost: (hwnd: wm.Hwnd) => void): void {
  shownWindow = shown
  lost = onLost
}

/** Une fenêtre vient d'apparaître : est-ce une liste de celle du panneau ? (alors on n'y touche pas) */
export function adoptPopup(hwnd: wm.Hwnd): boolean {
  const parent = shownWindow()
  if (!parent || !wm.isPopupOf(hwnd, parent)) return false
  popups = popups.filter((p) => BigInt(p.hwnd) !== BigInt(hwnd))
  const kind = wm.popupKind(hwnd)
  popups.push({ hwnd, parent, kind, obeysKeys: kind === 'list' || !isKnownLauncherExe(wm.getProcessPath(wm.getWindowPid(hwnd))) })
  timer ??= setInterval(check, CHECK_EVERY)
  return true
}

function check(): void {
  try {
    const parent = shownWindow()
    const now = popups
    popups = now.filter((p) => parent !== null && BigInt(parent) === BigInt(p.parent) && wm.isPopupOf(p.hwnd, p.parent))
    for (const p of now) if (!popups.includes(p) && wm.isWindowShown(p.hwnd)) lost(p.hwnd)
  } catch (error) {
    console.error('[launcher-panel] Erreur en suivant une liste ouverte', error)
    popups = []
  }
  if (popups.length > 0 || !timer) return
  clearInterval(timer)
  timer = null
}

/** Cette fenêtre est-elle une liste (ou un menu) ouverte par celle du panneau ? */
export function isPanelPopup(hwnd: wm.Hwnd): boolean {
  return popups.some((p) => BigInt(p.hwnd) === BigInt(hwnd))
}

/** La liste (ou le menu) ouverte en ce moment dans la fenêtre du panneau, ou null. Jamais une ombre ni une bulle d'aide. */
export function openPanelList(): PanelList | null {
  const list = popups.findLast((p) => p.kind !== 'decor' && wm.isWindowShown(p.hwnd))
  return list ? { hwnd: list.hwnd, rect: wm.getWindowScreenRect(list.hwnd), obeysKeys: list.obeysKeys } : null
}
