// Quelle animation de lancement est choisie, vue par l'interface. null : celle d'origine (rien de film/ ne sert).
// (« Réduire les animations » dans Windows : toujours celle d'origine, qui a déjà sa version calme.)
import { useEffect, useState } from 'react'
import type { StageStyle } from '@shared/launchAnimations'
import { useLook } from '../theme/look'

export function useFilmStyle(): StageStyle | null {
  const { style, launchAnimation } = useLook()
  const [calm, setCalm] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const changed = (): void => setCalm(query.matches)
    query.addEventListener('change', changed)
    return () => query.removeEventListener('change', changed)
  }, [])
  return calm || style !== 'classic' || !launchAnimation || launchAnimation === 'classic' ? null : launchAnimation
}
