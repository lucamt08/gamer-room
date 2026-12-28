// « Installer » vient d'être cliqué : son bouton le dit tout de suite (« Ouverture de Steam… », PlayButton.tsx), le temps que
// la fenêtre du magasin arrive (LauncherPanel.tsx). Sans ça, on croyait que le clic n'avait pas marché, et on recliquait.
// Le même pour les deux accueils (App.tsx, AppConsole.tsx).
import { useCallback, useEffect, useState } from 'react'
import type { ShownPanel } from './useLauncherPanel'

/** Le panneau est là : le bouton reprend son mot après ce temps (ms), une fois le hub bien flou. Avant, on le voyait changer */
const HOLD_MS = 700

export function useInstall(panel: ShownPanel | null): {
  /** Le jeu dont la fenêtre s'ouvre (son numéro) : son bouton le dit. null : aucun */
  openingId: string | null
  /** Ouvre la fenêtre d'installation de ce jeu */
  install: (gameId: string) => Promise<void>
} {
  /** Cliqué à l'instant : le panneau n'est pas encore ouvert */
  const [asked, setAsked] = useState<string | null>(null)
  const install = useCallback(async (gameId: string) => {
    setAsked(gameId)
    try {
      await window.api.installGame(gameId)
    } finally {
      setAsked(null)
    }
  }, [])

  // (Panneau fermé : le bouton reprend son mot tout de suite, même annulé dans la première seconde)
  const open = panel && !panel.closing ? panel : null
  const seen = !!open && (open.state.ready || open.waiting)
  const opening = asked ?? (open && !seen ? (open.state.game?.id ?? null) : null)
  const [held, setHeld] = useState<string | null>(null)
  useEffect(() => {
    if (opening || !seen) return setHeld(opening)
    const timer = window.setTimeout(() => setHeld(null), HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [opening, seen])

  return { openingId: opening ?? (seen ? held : null), install }
}
