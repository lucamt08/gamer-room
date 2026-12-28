// L'état du panneau des fenêtres (LauncherPanel.tsx), envoyé par le processus principal (main/launcherEmbed.ts), et le
// temps de son départ : un panneau fermé reste à l'écran, tel qu'il était, le temps de s'effacer.
import { useEffect, useState } from 'react'
import type { LauncherPanelState } from '@shared/types'

/** Durée du départ du panneau (ms) : les deux tiers de --panel-time (styles.css), avec un peu de marge */
export const LEAVE_MS = 380
/** Toujours pas de fenêtre après ce temps (ms) : on le dit en grand. Avant, le bouton cliqué suffit (Steam ouvert : 1,5 s) */
const SLOW_MS = 1_800
/** … sauf si elle est ouverte derrière le hub et se prépare : elle a encore ce temps (ms), le message ne ferait que clignoter */
const ALMOST_THERE_MS = 1_400

export interface ShownPanel {
  /** Le dernier état envoyé par le main */
  state: LauncherPanelState
  /** Fermé : il s'efface (il ne bloque déjà plus la navigation) */
  closing: boolean
  /** Le cadre d'une fenêtre partie, qui s'efface tel qu'il était pendant que la suivante se prépare (null : aucun) */
  leaving: LauncherPanelState | null
  /**
   * La première fenêtre n'est pas encore là, et ça va durer (le magasin démarre), ou ça dure déjà : le hub se floute et un
   * message le dit (PanelWaiting.tsx). La fenêtre arrivera par-dessus.
   */
  waiting: boolean
}

/** `saysWaiting` : false pour l'écran de chargement, qui dit déjà ce qu'il attend. */
export function useLauncherPanel(saysWaiting = true): ShownPanel | null {
  const [panel, setPanel] = useState<ShownPanel | null>(null)
  useEffect(() => {
    let shown: ShownPanel | null = null
    /** Un AUTRE panneau s'est ouvert pendant que celui-ci s'efface : il attend son tour */
    let next: LauncherPanelState | null = null
    let timer = 0
    let slowTimer = 0
    /** Le dernier panneau fermé (leurs numéros augmentent) : ce qui arrive encore de lui est en retard, il ne doit pas revenir */
    let closedId = 0

    const show = (value: ShownPanel | null): void => {
      shown = value
      setPanel(value)
    }
    /** Il a fini de s'effacer : la place est libre pour le suivant */
    const end = (): void => {
      const waiting = next
      next = null
      show(null)
      if (waiting) receive(waiting)
    }
    const sayWaiting = (patient = true): void => {
      if (!shown || shown.closing || shown.state.ready) return
      if (patient && shown.state.phase === 'embedded') slowTimer = window.setTimeout(() => sayWaiting(false), ALMOST_THERE_MS)
      else show({ ...shown, waiting: true })
    }
    const close = (before: ShownPanel): void => {
      window.clearTimeout(timer)
      window.clearTimeout(slowTimer)
      if (!before.state.ready && !before.waiting) return end() // (jamais vu : rien à effacer)
      show({ ...before, closing: true })
      timer = window.setTimeout(end, LEAVE_MS)
    }

    function receive(state: LauncherPanelState): void {
      if (!state.open) closedId = Math.max(closedId, state.id)
      else if (state.id <= closedId) return
      const before = shown
      if (before?.closing) {
        if (state.open) next = state
        else if (next?.id === state.id) next = null // (refermé avant d'avoir été vu)
        return
      }
      if (!state.open) {
        if (before) close(before)
        return
      }
      if (before && before.state.id !== state.id) {
        next = state
        return close(before)
      }
      // Un nouveau cadre remplace celui d'avant (LauncherPanelState.view) : l'ancien s'efface à côté du nouveau
      const replaced = before && before.state.view !== state.view ? before.state : null
      const waiting = saysWaiting && !state.ready && (state.starting || !!before?.waiting)
      show({ state, closing: false, leaving: replaced ? (replaced.framed ? replaced : null) : (before?.leaving ?? null), waiting })
      if (!before && saysWaiting && !waiting && !state.ready) slowTimer = window.setTimeout(() => sayWaiting(), SLOW_MS)
      if (!replaced) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => shown && !shown.closing && show({ ...shown, leaving: null }), LEAVE_MS)
    }

    const stop = window.api.onLauncherPanel(receive)
    return () => {
      stop()
      window.clearTimeout(timer)
      window.clearTimeout(slowTimer)
    }
  }, [saysWaiting])
  return panel
}
