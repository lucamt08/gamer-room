// L'état des amis et de la partie vocale, tenu à jour par le main (main/social/friends.ts).
// Utilisé par le menu sur le côté (party/PartyPanel.tsx), la carte du hub (VoiceBadge.tsx) et App.tsx.
import { useEffect, useState } from 'react'
import type { SocialState } from '@shared/types'

/** Dernier état connu (gardé d'une ouverture à l'autre) : l'affichage est tout de suite complet. */
let lastState: SocialState | null = null

export function useSocialState(): SocialState | null {
  const [state, setState] = useState<SocialState | null>(lastState)
  useEffect(() => {
    const apply = (next: SocialState): void => {
      lastState = next
      setState(next)
    }
    const stop = window.api.onSocialState(apply)
    void window.api.socialState().then(apply)
    return stop
  }, [])
  return state
}
