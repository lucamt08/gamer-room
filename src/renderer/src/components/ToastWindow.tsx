// La fenêtre des notifications par-dessus un jeu (« #toast », main/toastWindow.ts) : une carte à la fois, en haut à droite,
// qui ne prend jamais la main au jeu. Deux sortes : la partie vocale, et un jeu prêt (installé, ou à jour).
import { useEffect, useState } from 'react'
import type { ToastContent } from '@shared/types'
import InstalledToast from '../downloads/InstalledToast'
import { playInviteChime } from '../party/chime'
import PartyToast from './PartyToast'

/** La dernière invitation annoncée par son petit son (la même carte peut être envoyée deux fois). */
let chimed = 0

export default function ToastWindow() {
  const [content, setContent] = useState<ToastContent | null>(null)
  useEffect(() => {
    const stop = window.api.onToast((next) => {
      setContent(next)
      if (next.kind !== 'invite' || next.leaving || next.id === chimed) return
      chimed = next.id
      playInviteChime()
    })
    // Le main attend ce signal pour envoyer la carte : envoyée plus tôt, elle se perdait, et rien ne s'affichait
    window.api.toastReady()
    return stop
  }, [])
  if (!content) return null
  // (la clé change à chaque nouvelle carte : l'animation d'arrivée rejoue)
  return content.kind === 'ready' ? (
    <InstalledToast key={content.id} game={content.game} update={content.update} leaving={content.leaving} onClick={window.api.toastClick} />
  ) : (
    <PartyToast key={content.id} content={content} onClick={window.api.toastClick} />
  )
}
