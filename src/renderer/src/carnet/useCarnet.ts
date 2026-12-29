// L'état du carnet de jeux, tenu à jour par le main (main/carnet/carnet.ts) : notre carnet et celui de nos amis.
// Utilisé par la fenêtre du carnet (CarnetPanel.tsx), le hub (App.tsx, qui le donne au menu sous le carrousel : avis, clips,
// amis), le bandeau et la fiche d'un jeu (GameDetails.tsx).
import { useEffect, useState } from 'react'
import type { CarnetState } from '@shared/carnet'

/** Dernier état connu (gardé d'une ouverture à l'autre) : l'affichage est tout de suite complet. */
let lastState: CarnetState | null = null
const listeners = new Set<(state: CarnetState) => void>()
let started = false

/** Un nouvel état (reçu du main, ou réponse à une action) : tous ceux qui l'affichent sont prévenus. */
export function applyCarnetState(state: CarnetState): void {
  lastState = state
  for (const listener of listeners) listener(state)
}

function start(): void {
  if (started) return
  started = true
  window.api.onCarnetState(applyCarnetState)
  void window.api.carnetState().then(applyCarnetState)
}

export function useCarnet(): CarnetState | null {
  const [state, setState] = useState<CarnetState | null>(lastState)
  useEffect(() => {
    start()
    listeners.add(setState)
    if (lastState) setState(lastState)
    return () => {
      listeners.delete(setState)
    }
  }, [])
  return state
}
