// La notification de la partie vocale par-dessus le jeu (« Luca t'invite en partie vocale », « Tom a rejoint la partie
// vocale »…), comme sur une console. Sa petite fenêtre : toastWindow.ts. Elle remplace la notification de Windows d'avant (qui
// sortait du jeu quand on cliquait dessus). Un clic dessus ouvre le menu sur le côté, directement sur la partie vocale.

import type { PartyToastContent } from '@shared/types'
import { onOverlayShown, showOverlay } from '../gameOverlay'
import { hideToast, initToastWindow, showToast } from '../toastWindow'

/** Temps d'affichage d'un message simple ; une invitation reste tant qu'elle attend une réponse. */
const INFO_MS = 4_500
const INVITE_MS = 35_000

/** Montre un message par-dessus tout (il remplace celui d'avant). */
export function showPartyToast(text: string, kind: PartyToastContent['kind']): void {
  showToast({ text, kind }, kind === 'invite' ? INVITE_MS : INFO_MS, { onClick: () => void showOverlay({ id: 'friends', detail: { voice: true } }) })
}

/** Fait partir la notification. `onlyInvite` : seulement si c'est une invitation. */
export function hidePartyToast(onlyInvite = false): void {
  hideToast((content) => content.kind === 'invite' || (!onlyInvite && content.kind === 'info'))
}

let ready = false

/** Branche le clic sur la notification, et la fait partir quand le menu s'ouvre (une seule fois, au démarrage). */
export function initPartyToast(): void {
  if (ready) return
  ready = true
  initToastWindow()
  onOverlayShown(() => hidePartyToast())
}
