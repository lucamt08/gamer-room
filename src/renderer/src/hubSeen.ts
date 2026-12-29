// Le hub est-il à l'écran ? Quand il a la main, oui ; et aussi quand le menu sur le côté est ouvert par-dessus lui : c'est une autre
// fenêtre (main/gameOverlay.ts), mais on voit le hub derrière, il continue de bouger. Pendant une partie, il est caché derrière le jeu.
import { useEffect, useRef, useState, type MutableRefObject } from 'react'

/** Le menu refermé, la main revient au hub un instant après. Au bout de ce temps (ms), c'est qu'on est allé ailleurs. */
const HAND_BACK_MS = 700

const hasHand = (): boolean => document.visibilityState === 'visible' && document.hasFocus()

/**
 * `onScreen` : sa fenêtre n'est pas cachée. Vrai même si un autre programme est passé devant (se connecter à sa musique, choisir un
 * fichier, Alt+Tab) : il n'a plus la main, mais il doit rester tel quel.
 * `wasHidden` : elle l'a été (derrière un jeu, près de l'horloge) depuis qu'App.tsx l'a remis à faux.
 */
export function useHubSeen(): { seen: boolean; onScreen: boolean; wasHidden: MutableRefObject<boolean> } {
  const [hand, setHand] = useState(hasHand)
  const [onScreen, setOnScreen] = useState(() => document.visibilityState === 'visible')
  const [underMenu, setUnderMenu] = useState(false)
  const wasHidden = useRef(true)
  useEffect(() => {
    /** Le menu vient de se fermer : on attend la main (sinon, le hub se croirait caché un instant). */
    let waiting = 0
    const uncover = (): void => {
      window.clearTimeout(waiting)
      waiting = 0
      setUnderMenu(false)
    }
    const look = (): void => {
      if (document.visibilityState === 'hidden') wasHidden.current = true
      setOnScreen(document.visibilityState === 'visible')
      setHand(hasHand())
      if (waiting && hasHand()) uncover()
    }
    const stopMenu = window.api.onMenuOverHub((open) => {
      // (la légende de la manette du hub laisse sa place à celle du menu : fullPage.css)
      document.documentElement.classList.toggle('under-menu', open)
      window.clearTimeout(waiting)
      waiting = 0
      if (open) setUnderMenu(true)
      else if (hasHand()) uncover()
      else waiting = window.setTimeout(uncover, HAND_BACK_MS)
    })
    // La fenêtre a pu prendre le focus entre le premier affichage et ce moment (aucun événement ne le dira) :
    // on vérifie tout de suite
    look()
    document.addEventListener('visibilitychange', look)
    window.addEventListener('focus', look)
    window.addEventListener('blur', look)
    return () => {
      window.clearTimeout(waiting)
      stopMenu()
      document.removeEventListener('visibilitychange', look)
      window.removeEventListener('focus', look)
      window.removeEventListener('blur', look)
    }
  }, [])
  return { seen: hand || underMenu, onScreen, wasHidden }
}
