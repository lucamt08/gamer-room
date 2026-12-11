// Le petit son d'une invitation en partie vocale : deux notes douces, fabriquées sur place (aucun fichier son).
// Joué par la fenêtre que le joueur regarde : la notification par-dessus le jeu (PartyToast.tsx), le hub ou le
// menu sur le côté (useInviteChime).
import { useEffect, useRef } from 'react'
import type { PartyInvite } from '@shared/types'

let context: AudioContext | null = null

export function playInviteChime(): void {
  try {
    context ??= new AudioContext()
    const audio = context
    void audio.resume()
    const start = audio.currentTime + 0.02
    // Deux notes qui montent (ré puis la), chacune s'éteint doucement
    ;[587.33, 880].forEach((frequency, index) => {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const at = start + index * 0.16
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.16, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.5)
      oscillator.connect(gain).connect(audio.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.55)
    })
  } catch {
    // (pas de sortie du son : tant pis pour la petite musique)
  }
}

/** Joue le son quand une NOUVELLE invitation arrive, seulement si cette fenêtre a la main (sinon une autre le joue). */
export function useInviteChime(invite: PartyInvite | null | undefined): void {
  const last = useRef<string | null>(null)
  const key = invite ? `${invite.partyId}/${invite.fromId}` : null
  useEffect(() => {
    if (key && key !== last.current && document.hasFocus()) playInviteChime()
    last.current = key
  }, [key])
}
