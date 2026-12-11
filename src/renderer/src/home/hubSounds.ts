// Les sons d'une DA (« Cinéma », « Pop ») : chaque DA a sa propre « voix », mais toutes jouent un son aux mêmes
// moments. Ce fichier dit QUAND (useHubSounds) ; le son lui-même est dans cinema/cinemaSounds.ts et
// pop/popSounds.ts. La « Nouvelle DA » n'a que le clic de défilement (sound.ts), comme avant.
//
// On ne regarde pas les boutons mais ce qui CHANGE à l'écran : le son est le même à la manette, au clavier et à
// la souris, et une action qui ne fait rien ne fait pas de bruit.

import { useEffect, useRef } from 'react'

export interface HubSounds {
  /** Le cadre passe à l'élément voisin. `fast` : on défile vite (le son se fait plus discret). */
  move: (volume: number, fast: boolean) => void
  /** On passe de la rangée de jeux au menu du dessous, ou l'inverse. */
  shift: (volume: number) => void
  /** Quelque chose s'ouvre (fiche du jeu, fenêtre, page « Tous les jeux »). */
  open: (volume: number) => void
  /** Quelque chose se ferme (retour). */
  back: (volume: number) => void
  /** On bute contre le bout de la rangée. */
  edge: (volume: number) => void
  /** Un jeu se lance. */
  launch: (volume: number) => void
}

/** Ce que le hub montre en ce moment (voir AppConsole.tsx). */
export interface HubSoundState {
  /** Change à chaque déplacement du cadre. */
  cursor: string
  /** La rangée de jeux ou le menu du dessous. */
  zone: string
  /** « Profondeur » : 0 = accueil, 1 = page des jeux, 2 = fiche, 3 = fiche complète, 4 = fenêtre. */
  level: number
  /** Un jeu se lance (ou reprend). */
  launching: boolean
}

/** Deux déplacements à moins de ça d'écart (ms) = on défile vite. */
const FAST_MS = 110

/** Joue les sons de la DA quand l'écran change. `sounds` absent ou volume 0 : silence. */
export function useHubSounds(sounds: HubSounds | null, volume: number, state: HubSoundState): void {
  const last = useRef(state)
  const lastMove = useRef(0)
  const { cursor, zone, level, launching } = state

  useEffect(() => {
    const before = last.current
    last.current = { cursor, zone, level, launching }
    if (!sounds || volume <= 0) return
    // Un seul son par changement, le plus « important » d'abord
    if (launching) {
      if (!before.launching) sounds.launch(volume)
    } else if (level > before.level) sounds.open(volume)
    else if (level < before.level) sounds.back(volume)
    else if (zone !== before.zone) sounds.shift(volume)
    else if (cursor !== before.cursor) {
      const now = performance.now()
      sounds.move(volume, now - lastMove.current < FAST_MS)
      lastMove.current = now
    }
  }, [cursor, zone, level, launching, sounds, volume])
}
